import { countTokens as countO200kBaseTokens } from 'gpt-tokenizer/encoding/o200k_base';

import type {
  BaselineFile,
  ConsolidationCommitInput,
  ConsolidationEditInputV1,
  ConsolidationEditOutputV1,
  ConsolidationResult,
  ConsolidationService,
  MemoryFileStore,
  MemoryInspection,
  MemoryModelResult,
  MemoryScopeRow,
  MemoryStateRepository,
  MemoryV2Config,
  ModelGateway,
  ScopeKey,
  ScopeMutationCoordinator,
  SessionStateRow,
} from '../contracts.js';
import { noteFilePath, renderStateMirror } from './memory-files.js';
import {
  buildBaselineFiles,
  buildConsolidationWorkdirFiles,
  computeContentChanges,
  finalizeArtifacts,
  finalizeEditedArtifacts,
  initialContentChanges,
  keptSources,
  matchesBaselineContract,
  notesChangedSinceBaseline,
  needsInitialBaseline,
  userEditedSummaryLines,
  type ConsolidationJob,
  type PublishableArtifacts,
} from './consolidation/artifacts.js';
import { buildSelectionInputs, computeInputDigest } from './consolidation/plan.js';
import { readPublishedArtifacts, restoreArtifacts } from './consolidation/publication.js';
import {
  carrySummaryRequestLines,
  listArtifactSourceIds,
  restoreEntriesBySource,
} from './artifact-edit.js';
import {
  ConsolidationCheckpoints,
  isResumableFailure,
  publishedDrift,
  type FrozenConsolidationRound,
} from './consolidation/checkpoint.js';
import type { MemoryDiagnosticRecorder } from '../contracts/diagnostics.js';

/**
 * 정리 모델 창의 하한. 정리 agent는 전체 선택 집합, 기존 산출물, changes.md를 함께 컨텍스트에 읽은 뒤 파일별로
 * 편집하므로, 창이 부족하면 모델이 산출물을 다 쓰기 전에 예산을 소진해 반쪽 결과를 낸다. 창은 모델 등록값
 * (`resolveModel`이 반환하는 `contextWindow`)을 쓰며, 입력 예산에 출력 상한을 더해 역산하지 않는다. 그렇게 하면 과대 추정한다.
 * 빈 선택 집합 정리는 모델이 필요 없으므로 이 문턱보다 먼저 실행한다.
 */
export const MIN_CONSOLIDATION_CONTEXT_WINDOW = 250_000;

export interface MemoryConsolidationServiceDeps {
  readonly repository: MemoryStateRepository;
  readonly fileStore: MemoryFileStore;
  readonly model: ModelGateway;
  readonly scopeMutation: ScopeMutationCoordinator;
  readonly config: () => MemoryV2Config;
  readonly nowMs?: () => number;
  readonly diagnostics?: MemoryDiagnosticRecorder;
}

/** 정리 한 회차의 실행 시한. 만료되면 환경 장애로 처리하고 초안은 다음 이어 실행까지 남긴다. */
const CONSOLIDATION_RUN_TIMEOUT_MS = 60 * 60 * 1000;

type EditOutcome = PublishableArtifacts | Extract<ConsolidationResult, { status: 'deferred' }>;

export class MemoryConsolidationService implements ConsolidationService {
  private readonly checkpoints: ConsolidationCheckpoints;

  constructor(private readonly deps: MemoryConsolidationServiceDeps) {
    this.checkpoints = new ConsolidationCheckpoints({
      fileStore: deps.fileStore,
      repository: deps.repository,
      ...(deps.diagnostics ? { diagnostics: deps.diagnostics } : {}),
      nowMs: () => this.now(),
    });
  }

  dropStaleCheckpoints(): Promise<void> {
    return this.checkpoints.dropStale();
  }

  discardCheckpoints(): Promise<void> {
    return this.checkpoints.dropAll('write-disabled');
  }

  async inspect(scopeKey: ScopeKey): Promise<MemoryInspection['consolidation']> {
    const config = this.deps.config();
    const scope = await this.deps.repository.getScope(scopeKey);
    if (!scope) return { cooldownUntilMs: 0, documents: [], notes: [] };
    const all = await this.deps.repository.selectCurrentSessions({
      scopeKey,
      createdAfterMs: scope.resetAtMs,
      maxSessions: Number.MAX_SAFE_INTEGER,
    });
    const selection = all.slice(0, config.maxSelectedSessions);
    const contract = await this.deps.model.resolveContract('consolidation');
    const { selected } = buildSelectionInputs(
      selection,
      Math.min(config.maxConsolidationInputTokens, contract.maxInputTokens),
    );
    const selectedIds = new Set(selected.map((state) => state.sessionId));
    const baseline = new Map(
      (await this.deps.repository.listBaselineFiles(scopeKey)).map((file) => [
        file.fileName,
        file.content,
      ]),
    );
    const notes = await this.deps.repository.listAdHocNotes(scopeKey);
    return {
      cooldownUntilMs: (scope.lastConsolidatedAtMs ?? 0) + config.publicationCooldownMs,
      documents: all.map((state, index) => {
        const isSelected = selectedIds.has(state.sessionId);
        let reason: 'selected' | 'selection-limit' | 'input-budget' = 'selected';
        if (!isSelected)
          reason = index >= config.maxSelectedSessions ? 'selection-limit' : 'input-budget';
        return {
          sessionId: state.sessionId,
          selected: isSelected,
          reason,
          changed: baseline.get(`sessions/${state.sessionId}.md`) !== renderStateMirror(state),
          tokens: countO200kBaseTokens(renderStateMirror(state)),
        };
      }),
      notes: notes.map((state) => ({
        sessionId: state.sessionId,
        changed: baseline.get(noteFilePath(state.sessionId)) !== renderStateMirror(state),
        tokens: countO200kBaseTokens(renderStateMirror(state)),
      })),
    };
  }

  async rebuild(
    scopeKey: ScopeKey,
    options?: { readonly reason?: 'routine' | 'governance' },
  ): Promise<ConsolidationResult> {
    const config = this.deps.config();
    const scope = await this.deps.repository.getScope(scopeKey);
    if (!scope) return { status: 'unchanged' };

    const early = await this.resumeOrCooldown(scope, options?.reason ?? 'routine');
    if (early) return early;

    const selection = await this.deps.repository.selectCurrentSessions({
      scopeKey,
      createdAfterMs: scope.resetAtMs,
      maxSessions: config.maxSelectedSessions,
    });

    const notes = await this.deps.repository.listAdHocNotes(scopeKey);
    if (selection.length + notes.length === 0) {
      return this.publishEmpty(scopeKey, scope.resetEpoch, config);
    }

    const contract = await this.deps.model.resolveContract('consolidation');
    if (contract.contextWindow < MIN_CONSOLIDATION_CONTEXT_WINDOW) {
      return {
        status: 'skipped',
        reason: 'model-context-too-small',
        contextWindow: contract.contextWindow,
      };
    }

    // 선택 집합 입력은 모두 DB content에서 오며, 정리 내내 미러 파일을 읽지 않는다(§5.6).
    const { docs, selected } = buildSelectionInputs(
      selection,
      Math.min(config.maxConsolidationInputTokens, contract.maxInputTokens),
    );
    if (selected.length + notes.length === 0)
      return { status: 'deferred', reason: 'size-limit-exceeded' };

    const inputDigest = computeInputDigest(scopeKey, scope.resetEpoch, [...selected, ...notes], {
      governanceRevision: scope.governanceRevision,
      contractId: contract.artifactContractId,
      config,
      admitted: selection,
    });
    const baseline = await this.deps.repository.listBaselineFiles(scopeKey);
    if (
      await this.canReuseConsolidation(scope, inputDigest, baseline, contract.artifactContractId)
    ) {
      return { status: 'unchanged' };
    }

    const artifacts = await this.produceArtifacts(
      {
        scopeKey,
        resetEpoch: scope.resetEpoch,
        consolidatedDigest: scope.consolidatedDigest,
        baseline,
        config,
        contract,
        docs,
        selected,
        admitted: selection,
        notes,
      },
      { inputDigest, governanceRevision: scope.governanceRevision },
    );
    if ('status' in artifacts) return artifacts;

    return this.deps.scopeMutation.withScopeMutation(scopeKey, async () => {
      const currentScope = await this.deps.repository.getScope(scopeKey);
      if (
        !currentScope ||
        currentScope.resetEpoch !== scope.resetEpoch ||
        currentScope.governanceRevision !== scope.governanceRevision
      ) {
        return { status: 'stale-input' as const };
      }

      const currentSelection = await this.deps.repository.selectCurrentSessions({
        scopeKey,
        createdAfterMs: scope.resetAtMs,
        maxSessions: config.maxSelectedSessions,
      });
      const { selected: currentEligible } = buildSelectionInputs(
        currentSelection,
        Math.min(config.maxConsolidationInputTokens, contract.maxInputTokens),
      );
      const currentNotes = await this.deps.repository.listAdHocNotes(scopeKey);
      const currentInputDigest = computeInputDigest(
        scopeKey,
        scope.resetEpoch,
        [...currentEligible, ...currentNotes],
        {
          governanceRevision: currentScope.governanceRevision,
          contractId: contract.artifactContractId,
          config,
          admitted: currentSelection,
        },
      );
      if (currentInputDigest !== inputDigest) {
        return { status: 'stale-input' as const };
      }

      return this.writeAndCommit(scope, artifacts, currentEligible, {
        expectedSelection: [...currentEligible, ...currentNotes].map((s) => ({
          sessionId: s.sessionId,
          outputDigest: s.outputDigest,
        })),
        inputDigest,
        baselineFiles: buildBaselineFiles(
          artifacts,
          {
            selected: currentEligible,
            admitted: currentSelection,
            notes: currentNotes,
            baseline,
          },
          contract.artifactContractId,
        ),
      });
    });
  }

  /**
   * 선택 집합을 읽기 전의 두 출구. 지난 회차가 모델 서비스 장애로 중단되었으면 그 초안을 먼저 이어서 끝낸다. 이미 시작한 것이므로 성공
   * 냉각의 제약을 받지 않는다. 그렇지 않은 일반 갱신은 지난 성공 후 냉각 기간이 지나지 않았으면 선택 집합을 읽지 않고 바로 건너뛴다(§5.6).
   */
  private async resumeOrCooldown(
    scope: MemoryScopeRow,
    reason: 'routine' | 'governance',
  ): Promise<ConsolidationResult | undefined> {
    const resumed = await this.resumeCheckpoint(scope);
    if (resumed) return resumed;
    return reason === 'routine' && inSuccessCooldown(scope, this.deps.config(), this.now())
      ? { status: 'cooldown' }
      : undefined;
  }

  /**
   * 이어 실행할 수 있는 초안이 있으면 지난 진행 상황에서 정리를 이어 가고 고정된 입력으로 발행한다. 초안이 없거나 무효가 되었으면
   * undefined를 반환해 호출자가 일반 정리를 하게 한다. 모델 창이 부족하면 초안을 남기고 창이 회복되기를 기다린다.
   */
  private async resumeCheckpoint(scope: MemoryScopeRow): Promise<ConsolidationResult | undefined> {
    if (!(await this.checkpoints.has(scope.scopeKey))) return undefined;
    const contract = await this.deps.model.resolveContract('consolidation');
    if (contract.contextWindow < MIN_CONSOLIDATION_CONTEXT_WINDOW) {
      return {
        status: 'skipped',
        reason: 'model-context-too-small',
        contextWindow: contract.contextWindow,
      };
    }
    const round = await this.checkpoints.load(scope, contract.contractId);
    if (!round) return undefined;
    const workDir = await this.checkpoints.take(scope.scopeKey);
    this.deps.diagnostics?.event('consolidation.checkpoint-resumed', {
      scopeKey: scope.scopeKey,
      resumeCount: round.resumeCount,
      ageMs: this.now() - round.frozenAtMs,
    });
    const artifacts = await this.editInWorkdir(round, workDir, true);
    if ('status' in artifacts) return artifacts;
    return this.publishFrozen(round, artifacts);
  }

  /**
   * 고정된 입력으로 이어 실행 결과를 발행한다: 시대, 거버넌스 버전, 발행된 산출물이 바뀌지 않았기만을 요구하며 선택 집합의 현재 상태는 검증하지 않는다.
   * 고정 후에 새로 생긴 「## 기억 요청」 줄은 요약에 보충한다. 기준선과 지문은 모두 고정 시점의 입력을 쓰고, 새 변화는 다음 증분이 보충한다.
   */
  private publishFrozen(
    round: FrozenConsolidationRound,
    artifacts: PublishableArtifacts,
  ): Promise<ConsolidationResult> {
    const { job } = round;
    return this.deps.scopeMutation.withScopeMutation(job.scopeKey, async () => {
      const scope = await this.deps.repository.getScope(job.scopeKey);
      const stale = frozenScopeChange(round, scope);
      if (stale) {
        this.checkpoints.discarded(job.scopeKey, stale);
        return { status: 'stale-input' as const };
      }
      const requestLines = publishedDrift(round, await this.checkpoints.published(job.scopeKey));
      if (requestLines === undefined) {
        this.checkpoints.discarded(job.scopeKey, 'artifacts-changed');
        return { status: 'stale-input' as const };
      }
      const published = this.withRequestLines(job, artifacts, requestLines);
      return this.writeAndCommit(job, published, job.selected, {
        expectedSelection: [],
        frozenGovernanceRevision: round.governanceRevision,
        inputDigest: round.inputDigest,
        baselineFiles: buildBaselineFiles(published, job, job.contract.artifactContractId),
      });
    });
  }

  /** 고정 후에 note를 저장하며 요약에 쓴 요청 줄을 초안 요약에 보충한다. 요약 예산을 넘는 줄은 보충하지 않고 다음 정리 회차가 배치한다. */
  private withRequestLines(
    job: ConsolidationJob,
    artifacts: PublishableArtifacts,
    requestLines: readonly string[],
  ): PublishableArtifacts {
    if (requestLines.length === 0) return artifacts;
    const carried = carrySummaryRequestLines(
      artifacts.summaryMarkdown,
      requestLines,
      job.config.maxSummaryInjectionTokens,
    );
    this.deps.diagnostics?.event('consolidation.request-lines-carried', {
      scopeKey: job.scopeKey,
      carried: carried.carried,
      dropped: carried.dropped,
    });
    return { ...artifacts, summaryMarkdown: carried.markdown };
  }

  /** 산출물 두 개를 쓰고 기준선 스냅샷과 완료 표시를 같은 트랜잭션으로 통째로 교체한다(§5.6/§6.1). 제출에 실패하면 원래 산출물을 되쓴다. */
  private async writeAndCommit(
    scope: Pick<ConsolidationJob, 'scopeKey' | 'resetEpoch'>,
    artifacts: PublishableArtifacts,
    eligible: readonly SessionStateRow[],
    commit: Pick<
      ConsolidationCommitInput,
      'expectedSelection' | 'inputDigest' | 'baselineFiles' | 'frozenGovernanceRevision'
    >,
  ): Promise<ConsolidationResult> {
    const { scopeKey } = scope;
    await this.deleteOrphanFiles(scopeKey, eligible);

    const prior = await readPublishedArtifacts(this.deps.fileStore, scopeKey);
    await this.deps.fileStore.writeMemoryIndex(scopeKey, artifacts.indexMarkdown);
    await this.deps.fileStore.writeMemorySummary(scopeKey, artifacts.summaryMarkdown);

    const rereadScope = await this.deps.repository.getScope(scopeKey);
    if (!rereadScope || rereadScope.resetEpoch !== scope.resetEpoch) {
      return { status: 'stale-input' };
    }

    const commitResult = await this.deps.repository.commitConsolidation({
      scopeKey,
      expectedResetEpoch: scope.resetEpoch,
      ...commit,
      consolidatedAtMs: this.now(),
    });
    if (commitResult === 'stale-input') {
      // 산출물은 디스크에 썼지만 기준선은 제출되지 않았다: 이전 기준선과 일치하는 내용으로 롤백해, 이번 회차에 모델이 쓴 요약 줄이 다음 회차에 직접 수정으로 취급되지 않게 한다.
      await restoreArtifacts(this.deps.fileStore, scopeKey, prior);
      return { status: 'stale-input' };
    }
    return { status: 'published', inputDigest: commit.inputDigest, sessionCount: eligible.length };
  }

  /** 산출물과 기준선에 따라 작업 모드를 고른다. 두 모드는 파일 편집과 발행 프로토콜을 함께 쓴다. */
  private async produceArtifacts(
    job: ConsolidationJob,
    identity: { readonly inputDigest: string; readonly governanceRevision: number },
  ): Promise<EditOutcome> {
    const previousIndex = await this.deps.fileStore.readMemoryIndex(job.scopeKey);
    const previousSummary = await this.deps.fileStore.readMemorySummary(job.scopeKey);
    const previous = { previousIndex, previousSummary };
    const baseline = job.baseline;
    const init = needsInitialBaseline(job, baseline, previous);
    const index = previousIndex ?? '';
    const summary = previousSummary ?? '';
    const previousArtifacts = { indexMarkdown: index, summaryMarkdown: summary };
    const changes = init
      ? initialContentChanges(job, previousArtifacts)
      : computeContentChanges(baseline, previousArtifacts, job);
    const mode = init ? 'INIT' : 'INCREMENTAL';
    const protectedLines = userEditedSummaryLines(baseline, summary);
    if (!changes) {
      return (
        finalizeArtifacts(index, summary, job, protectedLines) ?? {
          status: 'deferred',
          reason: 'model-invalid-output',
        }
      );
    }
    const kept = keptSources(index, job);
    const files = buildConsolidationWorkdirFiles(
      previousArtifacts,
      changes,
      { ...job, kept },
      protectedLines,
    );
    const round: FrozenConsolidationRound = {
      job,
      ...identity,
      mode,
      changes,
      protectedLines,
      kept,
      initialIndex: files.find((file) => file.fileName === 'MEMORY.md')?.markdown ?? '',
      publishedIndex: previousIndex,
      publishedSummary: previousSummary,
      frozenAtMs: this.now(),
      resumeCount: 0,
    };
    let workDir: string;
    try {
      workDir = await this.deps.fileStore.createConsolidationWorkdir(job.scopeKey, files);
    } catch {
      return { status: 'deferred', reason: 'store-unavailable' };
    }
    return this.editInWorkdir(round, workDir, false);
  }

  /**
   * 작업 디렉터리에서 정리 Agent를 실행하고, 성공하면 두 초안을 다시 읽어 검증한 뒤 호출자가 조건부로 제출한다. 모델 서비스 장애면
   * 작업 디렉터리를 초안으로 남겨 다음에 이어 실행한다. 그 밖의 실패는 작업 디렉터리를 삭제하고 발행하지 않는다.
   */
  private async editInWorkdir(
    round: FrozenConsolidationRound,
    workDir: string,
    resumed: boolean,
  ): Promise<EditOutcome> {
    let saved = false;
    try {
      const before = resumed
        ? await this.deps.fileStore.readConsolidationWorkdir(workDir)
        : undefined;
      const timeout = AbortSignal.timeout(CONSOLIDATION_RUN_TIMEOUT_MS);
      const result = await this.deps.model.consolidateInPlace(
        consolidationInput(round, workDir, resumed, timeout),
      );
      if (result.status === 'ok') return await this.readDrafts(round, workDir);
      saved =
        isResumableFailure(result, timeout.aborted) &&
        (await this.saveCheckpoint(round, workDir, result, before));
      return {
        status: 'deferred',
        reason: result.status === 'failed' ? result.reason : 'model-unavailable',
      };
    } catch {
      return { status: 'deferred', reason: 'store-unavailable' };
    } finally {
      if (!saved) await this.deleteWorkdir(workDir);
    }
  }

  /** 두 초안을 다시 읽어 검증한다. */
  private async readDrafts(round: FrozenConsolidationRound, workDir: string): Promise<EditOutcome> {
    const { job } = round;
    const edited = await this.deps.fileStore.readConsolidationWorkdir(workDir);
    // INIT은 이번 회차 입력에서 색인을 재구축하므로 이번 회차 밖 출처의 항목이 빠질 수 있어, 프로그램이 검증 전에 보충한다. note가 지난 발행
    // 기준선 대비 추가, 수정, 삭제되었으면 보충하지 않는다: 새 note가 이 출처들의 내용을 잊으라고 요구할 수 있으므로 모델의 판단에 맡긴다.
    // 망각 규칙이 있는 출처도 마찬가지다.
    const checked =
      round.mode === 'INIT' && !notesChangedSinceBaseline(job.baseline, job.notes)
        ? this.restoreKeptSources(job, edited, round.initialIndex, round.kept)
        : edited;
    return (
      finalizeEditedArtifacts(checked, job, round.protectedLines) ?? {
        status: 'deferred',
        reason: 'model-invalid-output',
      }
    );
  }

  /**
   * 초안을 남겨 이어 실행한다. 이번 이어 실행에서 초안이 바뀐 경우에만 이어 실행 횟수에 넣는다. 할당량이 아직 회복되지 않으면 이어 실행은 첫 요청에서 실패하므로
   * 횟수를 소모해서는 안 된다.
   */
  private async saveCheckpoint(
    round: FrozenConsolidationRound,
    workDir: string,
    result: Exclude<MemoryModelResult<ConsolidationEditOutputV1>, { status: 'ok' }>,
    before: readonly { readonly fileName: string; readonly markdown: string }[] | undefined,
  ): Promise<boolean> {
    const progressed =
      before !== undefined &&
      JSON.stringify(before) !==
        JSON.stringify(await this.deps.fileStore.readConsolidationWorkdir(workDir));
    return this.checkpoints.save(
      { ...round, resumeCount: round.resumeCount + (progressed ? 1 : 0) },
      workDir,
      result.status === 'failed'
        ? { reason: result.reason, ...(result.errorKind ? { errorKind: result.errorKind } : {}) }
        : { reason: result.status },
    );
  }

  private async deleteWorkdir(workDir: string): Promise<void> {
    try {
      await this.deps.fileStore.deleteConsolidationWorkdir(workDir);
    } catch {
      // 잔여물은 tmp 정리가 폴백으로 처리한다.
    }
  }

  /**
   * 이번 회차 밖의 출처(망각 규칙이 있는 것은 제외)가 새 MEMORY.md에 항목이 하나도 없으면, 작업 디렉터리의 초기
   * MEMORY.md에서 그 항목 블록을 꺼내 통째로 되돌린다. 이후에는 평소대로 날짜, 바이트, 채택 검증을 한다. INIT은 removed
   * 전처리를 하지 않아 초기 색인에 이미 채택 집합에서 빠진 출처가 남아 있으므로, 모든 출처가 채택 집합 안에 있고
   * 망각 규칙이 없는 항목 블록만 되돌린다.
   */
  private restoreKeptSources(
    job: Pick<ConsolidationJob, 'admitted'>,
    edited: readonly { readonly fileName: string; readonly markdown: string }[],
    initialIndex: string,
    kept: readonly SessionStateRow[],
  ): readonly { readonly fileName: string; readonly markdown: string }[] {
    const index = edited.find((file) => file.fileName === 'MEMORY.md')?.markdown ?? '';
    const present = listArtifactSourceIds(index);
    const missing = new Set(
      kept
        .filter(
          ({ sessionId, forgetRules }) => forgetRules === undefined && !present.has(sessionId),
        )
        .map((state) => state.sessionId),
    );
    if (missing.size === 0) return edited;
    const previous = initialIndex;
    const restorable = new Set(
      job.admitted.filter((state) => state.forgetRules === undefined).map((s) => s.sessionId),
    );
    const result = restoreEntriesBySource(previous, index, { missing, restorable });
    this.deps.diagnostics?.event('consolidation.kept-sources-restored', {
      sources: [...missing].map((sessionId) => ({
        sessionId,
        restored: result.restored.get(sessionId) ?? 0,
        skipped: result.skipped.get(sessionId) ?? 0,
      })),
    });
    return [
      ...edited.filter((file) => file.fileName !== 'MEMORY.md'),
      { fileName: 'MEMORY.md', markdown: result.markdown },
    ];
  }

  private async publishEmpty(
    scopeKey: ScopeKey,
    resetEpoch: number,
    config: MemoryV2Config,
  ): Promise<ConsolidationResult> {
    return this.deps.scopeMutation.withScopeMutation(scopeKey, async () => {
      const currentScope = await this.deps.repository.getScope(scopeKey);
      if (!currentScope || currentScope.resetEpoch !== resetEpoch) {
        return { status: 'stale-input' as const };
      }
      const current = await this.deps.repository.selectCurrentSessions({
        scopeKey,
        createdAfterMs: currentScope.resetAtMs,
        maxSessions: config.maxSelectedSessions,
      });
      if (current.length > 0 || (await this.deps.repository.listAdHocNotes(scopeKey)).length > 0) {
        return { status: 'stale-input' as const };
      }
      await this.deps.fileStore.deleteScopeFiles(scopeKey);
      const emptyDigest = computeInputDigest(scopeKey, resetEpoch, []);
      const commitResult = await this.deps.repository.commitConsolidation({
        scopeKey,
        expectedResetEpoch: resetEpoch,
        expectedSelection: [],
        inputDigest: emptyDigest,
        baselineFiles: [],
        consolidatedAtMs: this.now(),
      });
      if (commitResult === 'stale-input') return { status: 'stale-input' as const };
      return { status: 'empty' as const };
    });
  }

  private async deleteOrphanFiles(
    scopeKey: ScopeKey,
    currentEligible: readonly SessionStateRow[],
  ): Promise<void> {
    const currentSessionIds = new Set(currentEligible.map((s) => s.sessionId));
    const existingFiles = await this.deps.fileStore.listSessionMemoryFiles(scopeKey);
    for (const fileSessionId of existingFiles) {
      if (
        !currentSessionIds.has(fileSessionId) &&
        !(await this.deps.repository.getSessionState(scopeKey, fileSessionId))
      ) {
        await this.deps.fileStore.deleteSessionMemory(scopeKey, fileSessionId);
        await this.deps.fileStore.deleteSessionRules(scopeKey, fileSessionId);
      }
    }
  }

  private async canReuseConsolidation(
    scope: MemoryScopeRow,
    inputDigest: string,
    baseline: readonly BaselineFile[],
    contractId: string,
  ): Promise<boolean> {
    return (
      scope.consolidatedDigest === inputDigest &&
      matchesBaselineContract(baseline, contractId) &&
      (await this.verifyMinimalFiles(scope.scopeKey))
    );
  }

  /** 최소 검증(§5.6): 산출물 두 개가 있고 요약 첫 줄이 v2다. 미러는 건너뜀 판단에 참여하지 않는다. */
  private async verifyMinimalFiles(scopeKey: ScopeKey): Promise<boolean> {
    const summary = await this.deps.fileStore.readMemorySummary(scopeKey);
    if (!summary) return false;
    if (summary.split('\n')[0]?.trim() !== 'v2') return false;
    const index = await this.deps.fileStore.readMemoryIndex(scopeKey);
    return Boolean(index?.trim());
  }

  private now(): number {
    return (this.deps.nowMs ?? Date.now)();
  }
}

/** 정리 Agent의 입력. 이어 실행할 때는 이어 실행 표시를 붙여 모델이 초안에서 이어서 하게 한다. */
function consolidationInput(
  round: FrozenConsolidationRound,
  workDir: string,
  resumed: boolean,
  signal: AbortSignal,
): ConsolidationEditInputV1 {
  const { job, changes } = round;
  return {
    contractId: job.contract.contractId,
    workDir,
    mode: round.mode,
    changes: {
      addedSessionIds: changes.addedSessionIds,
      updatedSessionIds: changes.updatedSessionIds,
      removedSessionIds: changes.removedSessionIds,
      artifactsModified: changes.artifactsModified,
      addedNotePaths: changes.addedNotePaths,
      updatedNotePaths: changes.updatedNotePaths,
      removedNotePaths: changes.removedNotePaths,
      forgetRuleSourceIds: changes.forgetRuleSourceIds,
    },
    maxIndexBytes: job.config.maxMemoryMarkdownBytes,
    maxSummaryTokens: job.config.maxSummaryInjectionTokens,
    maxRequests: job.config.maxConsolidationAgentTurns,
    ...(resumed ? { resumed: true } : {}),
    signal,
  };
}

/** 이어 실행 발행 전의 scope 변화: Reset이나 거버넌스 변경은 모두 고정된 초안을 무효로 만든다. */
function frozenScopeChange(
  round: FrozenConsolidationRound,
  scope: MemoryScopeRow | undefined,
): 'reset' | 'governance' | undefined {
  if (!scope || scope.resetEpoch !== round.job.resetEpoch) return 'reset';
  return scope.governanceRevision === round.governanceRevision ? undefined : 'governance';
}

/** 성공 냉각 기간 안의 일반 갱신은 바로 건너뛴다(§5.6). 거버넌스 사유는 냉각의 제약을 받지 않는다. */
function inSuccessCooldown(scope: MemoryScopeRow, config: MemoryV2Config, nowMs: number): boolean {
  return (
    scope.consolidatedDigest !== undefined &&
    scope.lastConsolidatedAtMs !== undefined &&
    nowMs - scope.lastConsolidatedAtMs < config.publicationCooldownMs
  );
}
