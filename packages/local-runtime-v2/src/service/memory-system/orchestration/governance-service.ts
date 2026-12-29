import { isMemoryV2Enabled } from '@mavis/config';
import { logger } from '@mavis/shared/local-runtime-logging';
import { createHash } from 'node:crypto';

import type {
  AccessPolicy,
  AdHocNoteResult,
  GovernanceResult,
  GovernanceService,
  MemoryFileStore,
  MemoryStateRepository,
  MemoryV2Config,
  ModelGateway,
  ResetResult,
  RetentionResult,
  ScopeKey,
  ScopeMutationCoordinator,
  SessionMemorySource,
  SessionStateRow,
} from '../contracts.js';
import type { MemoryDiagnosticRecorder } from '../contracts/diagnostics.js';
import {
  editSummaryAndBaseline,
  fileFailure,
  noteFilePath,
  renderStateMirror,
  type SummaryEditOutcome,
} from './memory-files.js';
import {
  dropRequestLineEdit,
  insertSummaryRequestLine,
  removeEntriesBySource,
  removeLinesMatching,
} from './artifact-edit.js';
import { MIN_CONSOLIDATION_CONTEXT_WINDOW } from './consolidation-service.js';
import { computeOutputDigest, renderRulesMirror, renderSessionMirror } from './session-doc.js';

/** 세션 전체 망각 시 기록하는 제외 원인. 동시에 §2.3 자격 검사의 프로그램 수준 차단막이다. */
const USER_FORGOTTEN_REASON = 'user-forgotten';

export interface MemoryGovernanceServiceDeps {
  readonly accessPolicy: AccessPolicy;
  readonly repository: MemoryStateRepository;
  readonly fileStore: MemoryFileStore;
  readonly source: SessionMemorySource;
  readonly scopeMutation: ScopeMutationCoordinator;
  readonly config: () => MemoryV2Config;
  readonly model: ModelGateway;
  /**
   * (sessionId, turnId)가 루트 신원 검증을 마친 실제 사용자 입력 Turn인지 여부. 조립 단계에서 Turn 관찰자가 채운다.
   * 관찰자는 Reconciler에 의존하고 Reconciler는 이 서비스에 의존하므로, 생성 순환을 끊으려면 이 후치 주입점을 쓸 수밖에 없다.
   */
  readonly isRootInputTurn: (sessionId: string, turnId: string) => boolean;
  readonly nowMs: () => number;
  readonly diagnostics?: MemoryDiagnosticRecorder;
}

export class MemoryGovernanceService implements GovernanceService {
  constructor(private readonly deps: MemoryGovernanceServiceDeps) {}

  /** 명시적 요청은 독립적으로 영속화하고, 의미 처리는 이후 증분 정리에 맡긴다. */
  async addAdHocNote(input: {
    readonly requestSessionId: string;
    readonly toolCallId: string;
    readonly turnId: string;
    readonly note: string;
  }): Promise<AdHocNoteResult> {
    if (typeof input.note !== 'string' || !input.note.trim() || !input.toolCallId) {
      return fileFailure(
        'invalid-arguments',
        'Provide a non-empty note and a trusted tool call identity.',
      );
    }
    const config = this.deps.config();
    const content = renderNoteDocument('user-request', input.note);
    if (Buffer.byteLength(content, 'utf8') > config.maxSessionDocBytes)
      return fileFailure('invalid-arguments', 'This request exceeds the note size limit.');
    try {
      const ctx = await this.deps.source.readContext(input.requestSessionId);
      if (ctx.status !== 'found')
        return fileFailure('store-unavailable', 'The requesting session is unavailable.');
      const resolution = this.deps.accessPolicy.resolve({
        contextAvailable: true,
        agentName: ctx.canonicalAgentName,
        projectName: ctx.projectName,
        workspaceDir: ctx.workspaceDir,
      });
      if (resolution.status !== 'resolved')
        return fileFailure('store-unavailable', 'Memory scope is unavailable.');
      const scopeKey = resolution.scopeKey;
      return await this.deps.scopeMutation.withScopeMutation(
        scopeKey,
        async () => {
          const existingScope = await this.deps.repository.getScope(scopeKey);
          const requestState = await this.deps.repository.getSessionState(
            scopeKey,
            input.requestSessionId,
          );
          const access = this.deps.accessPolicy.evaluate({
            config: { ...config, recallEnabled: isMemoryV2Enabled({ v2: config }) },
            exclusionReason: requestState?.exclusionReason,
            rootConversation: ctx.rootConversation,
            sessionCreatedAtMs: ctx.createdAtMs,
            resetAtMs: existingScope?.resetAtMs ?? 0,
          });
          if (!access.canRecall || ctx.memoryPolicy?.recallEnabled === false)
            return fileFailure('disabled', 'Memory is disabled for this session.');
          const scope = existingScope ?? (await this.deps.repository.ensureScope(scopeKey));
          const noteSessionId = `note-${createHash('sha256')
            .update(
              JSON.stringify([
                scopeKey,
                scope.resetEpoch,
                input.requestSessionId,
                input.toolCallId,
              ]),
            )
            .digest('hex')}`;
          const meta = {
            sessionId: noteSessionId,
            sourceRevision: 'ad-hoc',
            sourceDigest: sha256Base64Url(input.note),
            capturedAtMs: this.deps.nowMs(),
            agentName: resolution.annotations.agentName,
            projectName: resolution.annotations.projectName,
            workspaceDir: resolution.annotations.workspaceDir,
          };
          const mirror = renderSessionMirror(meta, content);
          const commit = await this.deps.repository.createAdHocNote({
            scopeKey,
            sessionId: noteSessionId,
            expectedResetEpoch: scope.resetEpoch,
            expectedSourceRevision: undefined,
            sessionCreatedAtMs: meta.capturedAtMs,
            sourceRevision: meta.sourceRevision,
            sourceDigest: meta.sourceDigest,
            captureContractId: 'ad-hoc-note',
            outputDigest: computeOutputDigest(mirror),
            content,
            agentName: meta.agentName,
            projectName: meta.projectName,
            workspaceDir: meta.workspaceDir,
            capturedAtMs: meta.capturedAtMs,
          });
          if (commit === 'stale-epoch')
            return fileFailure('store-unavailable', 'Memory was reset during this request.');
          if (commit === 'conflicting-call')
            return fileFailure(
              'invalid-arguments',
              'This call identity already belongs to a different or removed request.',
            );
          await this.settleNoteCommit({
            scopeKey,
            noteSessionId,
            mirror,
            commit,
            note: input.note,
            projectLabel: ctx.projectName ?? ctx.workspaceDir,
            publishSummary: this.deps.isRootInputTurn(input.requestSessionId, input.turnId),
          });
          return {
            status: 'ok',
            result: { status: 'saved', path: noteFilePath(noteSessionId) },
          } as const;
        },
        { requestWakeOnComplete: true },
      );
    } catch {
      return fileFailure(
        'store-unavailable',
        'The memory request could not be saved. Try again later.',
      );
    }
  }

  /**
   * note를 DB에 저장한 뒤의 마무리: 미러를 보충해 쓰고 요청을 발행된 요약에 쓴다. 두 단계 모두 best-effort다.
   * note는 이미 영속화되었으므로 실패하면 진단 이벤트만 보내고, 조정기와 이후 정리가 수렴시킨다(§5.18).
   */
  private async settleNoteCommit(input: {
    readonly scopeKey: ScopeKey;
    readonly noteSessionId: string;
    readonly mirror: string;
    readonly commit: 'committed' | 'unchanged';
    readonly note: string;
    readonly projectLabel: string | undefined;
    readonly publishSummary: boolean;
  }): Promise<void> {
    try {
      const stored =
        input.commit === 'unchanged'
          ? await this.deps.repository.getSessionState(input.scopeKey, input.noteSessionId)
          : undefined;
      await this.deps.fileStore.writeAdHocNoteMirror(
        input.scopeKey,
        `${input.noteSessionId}.md`,
        stored ? renderStateMirror(stored) : input.mirror,
      );
    } catch {
      /* 영속화는 끝났으며 미러는 조정기가 복구한다. */
    }
    if (input.commit !== 'committed') return;
    try {
      await this.publishNoteRequest(input);
    } catch (error) {
      this.noteWarn(input.noteSessionId, 'note.summary-failed', String(error));
    }
  }

  /**
   * 이 기억 요청을 발행된 요약의 「## 기억 요청」 절에 쓰고, 기준선의 요약 줄에도 같은 삽입을 한다(§5.18).
   * 새로 연 세션은 요약만 읽어도 사용자의 요청을 볼 수 있다. 정리는 이를 기존 내용으로 취급하며, note를 배치한 뒤 prompt 규칙에 따라 줄을 삭제한다.
   * 기준선에는 디스크 내용을 베끼지 않고 같은 삽입을 해야, 지난 정리 후 사용자의 직접 수정이 "기준선 대비 수정"이라는 신원을 유지한다.
   *
   * 네 가지 전제 조건은 각각 "써도 아무도 보지 않거나" "쓰면 직접 수정으로 오인되는" 상황에 대응한다:
   * 실제 사용자 입력의 루트 세션 Turn이 아님(하위 agent와 순수 도구 체인이 일으킨 저장), 기억 쓰기 꺼짐,
   * 정리 모델 창 부족(정리가 돌지 못해 요청 줄이 요약에 계속 매달림), 아직 발행된 요약이 없음.
   * 하나라도 충족하지 못하면 note만 저장하고 이후 정리가 배치한다.
   */
  private async publishNoteRequest(input: {
    readonly scopeKey: ScopeKey;
    readonly noteSessionId: string;
    readonly note: string;
    readonly projectLabel: string | undefined;
    readonly publishSummary: boolean;
  }): Promise<void> {
    const { scopeKey, noteSessionId } = input;
    const blocked = await this.summaryWriteBlocker(input);
    if (blocked) return this.noteSkip(noteSessionId, blocked);
    const config = this.deps.config();

    // 회상은 발행된 요약이 있을 때만 요약을 읽는다. 완료된 뷰가 아직 없는 사용자는 첫 정리를 기다리면 되며, 이번 저장이 그것을 일으킨다.
    const scope = await this.deps.repository.getScope(scopeKey);
    if (scope?.consolidatedDigest === undefined)
      return this.noteSkip(noteSessionId, 'no-published-summary');

    const notePath = noteFilePath(noteSessionId);
    const outcome = await editSummaryAndBaseline(
      this.deps,
      scopeKey,
      (markdown) => {
        const inserted = insertSummaryRequestLine({
          summaryMarkdown: markdown,
          note: input.note,
          notePath,
          projectLabel: input.projectLabel,
          maxSummaryTokens: config.maxSummaryInjectionTokens,
        });
        if (inserted.status === 'inserted')
          return { status: 'changed', markdown: inserted.markdown };
        if (inserted.status === 'rejected') return inserted;
        return { status: 'unchanged' };
      },
      { requireBoth: true },
    );
    this.reportSummaryEdit(noteSessionId, outcome, {
      disk: 'note.summary-skipped',
      baseline: 'note.summary-baseline-rejected',
    });
  }

  /**
   * 요약 편집 결과는 일괄로 흔적을 남긴다: 전제 조건 누락은 info, 거부와 기준선 동시 수정은 warn으로 기록한다.
   * 디스크는 썼는데 기준선이 동기화되지 않으면, 이 줄은 정리 쪽에서 직접 수정으로 보이며 prompt 규칙 12에 따라 삭제한다.
   */
  private reportSummaryEdit(
    noteSessionId: string,
    outcome: SummaryEditOutcome,
    rejectedEvents: { readonly disk: string; readonly baseline: string },
  ): void {
    if (outcome.status === 'ok') return;
    if (outcome.status === 'missing') return this.noteSkip(noteSessionId, outcome.reason);
    if (outcome.status === 'rejected')
      return this.noteWarn(noteSessionId, rejectedEvents[outcome.side], outcome.reason);
    this.noteWarn(noteSessionId, 'note.summary-baseline-stale', outcome.reason);
  }

  /** 요약 쓰기의 전제 조건. undefined를 반환하면 쓸 수 있고, 그렇지 않으면 건너뛰는 이유다. */
  private async summaryWriteBlocker(input: {
    readonly publishSummary: boolean;
  }): Promise<string | undefined> {
    if (!input.publishSummary) return 'not-root-input-turn';
    const config = this.deps.config();
    // 저장 진입점은 V2 활성화 기준으로 note를 허용한다(회상이 꺼져도 대기열에 넣을 수 있음). 요약은 회상이 켜져 있을 때만 새 세션에 주입된다.
    if (!config.recallEnabled) return 'recall-disabled';
    if (!config.writeEnabled) return 'write-disabled';
    const contract = await this.deps.model.resolveContract('consolidation');
    return contract.contextWindow < MIN_CONSOLIDATION_CONTEXT_WINDOW
      ? 'model-context-too-small'
      : undefined;
  }

  /** 전제 조건 미충족: note는 저장되었고 요약 경로는 이번에 쓰지 않는다. 예상된 상태이므로 info로 남기고 경보하지 않는다. */
  private noteSkip(noteSessionId: string, reason: string): void {
    this.event('note.summary-skipped', { noteSessionId, reason });
    logger.info({ noteSessionId, reason }, '[memory-v2] note summary write skipped');
  }

  /** 요약 쓰기 경로가 실제로 실패했다: note는 남아 있지만 요약은 이 줄을 받지 못했다. 신원과 원인만 남기고 본문은 남기지 않는다. */
  private noteWarn(noteSessionId: string, event: string, reason: string): void {
    this.event(event, { noteSessionId, reason });
    logger.warn({ noteSessionId, event, reason }, '[memory-v2] note summary write failed');
  }

  /**
   * 세션 문서 미러를 삭제한다. note-*는 요약에서 이를 가리키는 요청 줄도 함께 거둔다. 망각, 제외, 보존 정리,
   * 세션 삭제가 모두 여기를 거치므로, note가 사라진 뒤 삭제된 파일을 가리키는 요청이 요약에 남지 않는다(§5.18).
   */
  private async deleteDocumentMirror(scopeKey: ScopeKey, sessionId: string): Promise<void> {
    if (sessionId.startsWith('note-')) {
      await this.deps.fileStore.deleteAdHocNoteMirror(scopeKey, `${sessionId}.md`);
      await this.dropSummaryRequestLines(scopeKey, sessionId);
    }
    await this.deps.fileStore.deleteSessionMemory(scopeKey, sessionId);
  }

  /**
   * 디스크 요약과 기준선 요약에서 같은 note의 요청 줄을 각각 한 번씩 삭제한다. best-effort: 실패하면 흔적만 남기고 호출자의
   * 이후 정리 단계를 끊지 않는다. 지우지 못한 줄은 다음 정리 회차가 규칙 12 「note가 제거됨」에 따라 삭제한다.
   */
  private async dropSummaryRequestLines(scopeKey: ScopeKey, noteSessionId: string): Promise<void> {
    try {
      const outcome = await editSummaryAndBaseline(this.deps, scopeKey, (markdown) =>
        dropRequestLineEdit(markdown, noteSessionId),
      );
      this.reportSummaryEdit(noteSessionId, outcome, {
        disk: 'note.summary-cleanup-rejected',
        baseline: 'note.summary-cleanup-rejected',
      });
    } catch (error) {
      this.noteWarn(noteSessionId, 'note.summary-cleanup-failed', String(error));
    }
  }

  async forgetContent(input: {
    readonly requestSessionId: string;
    readonly sourceSessionId?: string;
    readonly targetText: string;
  }): Promise<GovernanceResult> {
    const targetText = input.targetText.trim();
    if (targetText.length === 0) return { status: 'content-not-found' };
    try {
      const scopeKey = await this.resolveScopeKey(input.requestSessionId);
      if (!scopeKey) return { status: 'scope-unresolved' };

      return await this.deps.scopeMutation.withScopeMutation(
        scopeKey,
        async () => {
          const scope = await this.deps.repository.getScope(scopeKey);
          if (!scope) return { status: 'scope-unresolved' as const };
          const now = this.deps.nowMs();
          let hit = false;

          // 1) 출처 세션이 있으면: content를 편집하고 망각 규칙을 추가하며, 둘은 같은 트랜잭션이다(§5.8).
          if (input.sourceSessionId !== undefined) {
            hit = await this.forgetInSessionDoc({
              scopeKey,
              resetEpoch: scope.resetEpoch,
              sessionId: input.sourceSessionId,
              targetText,
              now,
            });
          }

          // 2) 프로그램이 두 뷰를 직접 편집해 글자 그대로의 대상을 즉시 제거한다(§5.8).
          hit = (await this.editArtifact(scopeKey, 'index', targetText)) || hit;
          hit = (await this.editArtifact(scopeKey, 'summary', targetText)) || hit;

          if (!hit) return { status: 'content-not-found' as const };
          return { status: 'accepted-for-rebuild' as const, scopeKey };
        },
        { requestWakeOnComplete: true },
      );
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  /**
   * 출처 세션 문서를 편집하고 망각 규칙을 추가하며 둘은 같은 트랜잭션이다. 이번 망각이 반영되었는지 반환한다.
   * sourceSessionId가 주어지면 본문 일치 여부와 관계없이 규칙을 추가한다. 망각 의도 자체가 기록할 가치가 있다(§5.8).
   */
  private async forgetInSessionDoc(edit: {
    readonly scopeKey: ScopeKey;
    readonly resetEpoch: number;
    readonly sessionId: string;
    readonly targetText: string;
    readonly now: number;
  }): Promise<boolean> {
    const state = await this.deps.repository.getSessionState(edit.scopeKey, edit.sessionId);
    if (!state) return false;
    const newContent = contentAfterRemoval(state.content, edit.targetText);
    const mirror =
      newContent === undefined ? undefined : renderSessionMirror(mirrorMeta(state), newContent);
    const rule = renderForgetRule(edit.targetText, edit.now);
    const commit = await this.deps.repository.applyContentEdit({
      scopeKey: edit.scopeKey,
      sessionId: edit.sessionId,
      expectedResetEpoch: edit.resetEpoch,
      expectedOutputDigest: state.outputDigest,
      newContent,
      newOutputDigest: computeOutputDigest(mirror),
      appendForgetRule: rule,
      exclusionReason: undefined,
      updatedAtMs: edit.now,
    });
    if (commit !== 'committed') return false;
    await this.materializeSession(edit.scopeKey, edit.sessionId, mirror, {
      ...state,
      forgetRules: appendRule(state.forgetRules, rule),
      updatedAtMs: edit.now,
    });
    return true;
  }

  async forgetSession(input: {
    readonly requestSessionId: string;
    readonly sourceSessionId: string;
  }): Promise<GovernanceResult> {
    try {
      const scopeKey = await this.resolveScopeKey(input.requestSessionId);
      if (!scopeKey) return { status: 'scope-unresolved' };

      return await this.deps.scopeMutation.withScopeMutation(
        scopeKey,
        async () => {
          const scope = await this.deps.repository.getScope(scopeKey);
          if (!scope) return { status: 'scope-unresolved' as const };
          const now = this.deps.nowMs();
          const rule = renderForgetSessionRule(now);

          const state = await this.deps.repository.getSessionState(scopeKey, input.sourceSessionId);
          if (state) {
            // 문서 비우기 + 규칙 추가 + 프로그램 수준 제외를 같은 트랜잭션으로 처리한다(§5.8).
            await this.deps.repository.applyContentEdit({
              scopeKey,
              sessionId: input.sourceSessionId,
              expectedResetEpoch: scope.resetEpoch,
              expectedOutputDigest: state.outputDigest,
              newContent: undefined,
              newOutputDigest: computeOutputDigest(undefined),
              appendForgetRule: rule,
              exclusionReason: USER_FORGOTTEN_REASON,
              updatedAtMs: now,
            });
          } else {
            // 상태 행이 없으면 제외 말뚝을 삽입해 이후 추출을 막는다(§5.12).
            await this.deps.repository.excludeSession({
              scopeKey,
              sessionId: input.sourceSessionId,
              expectedSourceRevision: undefined,
              reason: USER_FORGOTTEN_REASON,
              updatedAtMs: now,
            });
          }

          // 색인 직접 편집: 출처 표기가 해당 세션인 항목을 삭제한다. 요약은 재구축 수렴에 맡긴다(§5.8).
          const index = await this.deps.fileStore.readMemoryIndex(scopeKey);
          if (index !== undefined) {
            const edited = removeEntriesBySource(index, new Set([input.sourceSessionId]));
            if (edited.removed > 0) {
              await this.deps.fileStore.writeMemoryIndex(scopeKey, edited.markdown);
            }
          }

          try {
            await this.deleteDocumentMirror(scopeKey, input.sourceSessionId);
            const updated = await this.deps.repository.getSessionState(
              scopeKey,
              input.sourceSessionId,
            );
            if (updated?.forgetRules !== undefined) {
              await this.deps.fileStore.writeSessionRules(
                scopeKey,
                input.sourceSessionId,
                renderRulesMirror({
                  sessionId: input.sourceSessionId,
                  updatedAtMs: updated.updatedAtMs,
                  rules: updated.forgetRules,
                }),
              );
            }
          } catch {
            // 미러 수렴은 Reconciler가 폴백으로 처리한다(§6.4).
          }

          return { status: 'accepted-for-rebuild' as const, scopeKey };
        },
        { requestWakeOnComplete: true },
      );
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  async resetScope(input: {
    readonly requestSessionId: string;
    readonly confirmed: true;
  }): Promise<ResetResult> {
    try {
      const scopeKey = await this.resolveScopeKey(input.requestSessionId);
      if (!scopeKey) return { status: 'scope-unresolved' };
      return await this.resetScopeByKey(scopeKey, {
        deleteLegacySnapshot: true,
        requestWakeOnComplete: true,
      });
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  /**
   * 범위 상호 배제 구역에서 지정 범위를 Reset한다: 행을 만들고 시대를 전진시켜 상태를 비운 뒤 범위 파일을 삭제한다. 저장에 실패하면 오류를 던지며,
   * 보고 방법은 호출자가 정한다. 사용자가 시작한 Reset과 조용한 안내가 이 구간을 함께 쓰며 차이는 매개변수뿐이다:
   * - `deleteLegacySnapshot`: 이전 기억 마이그레이션용 사용자 프로필 사본도 함께 삭제한다. 사용자 Reset은 true를 전달하고, 조용한 안내는 이어서
   *   이전 기억을 마이그레이션해야 하므로 false를 전달한다.
   * - `requestWakeOnComplete`: 제출 후 유지보수 조정 한 회차를 신청한다. 조용한 안내는 자체가 조정 회차 안에서 실행되므로 false를 전달한다.
   */
  async resetScopeByKey(
    scopeKey: ScopeKey,
    options: { readonly deleteLegacySnapshot: boolean; readonly requestWakeOnComplete: boolean },
  ): Promise<Extract<ResetResult, { status: 'reset' }>> {
    return this.deps.scopeMutation.withScopeMutation(
      scopeKey,
      async () => {
        await this.deps.repository.ensureScope(scopeKey);
        const resetRow = await this.deps.repository.resetScope({
          scopeKey,
          requestedAtMs: this.deps.nowMs(),
        });
        let filesDeleted = false;
        try {
          await this.deps.fileStore.deleteScopeFiles(scopeKey);
          filesDeleted = true;
        } catch {
          // 비운 시대는 이미 제출되었으며, 파일 정리는 다음 조정 깨우기가 재시도한다.
        }
        if (options.deleteLegacySnapshot) await this.deleteLegacyUserSnapshot();
        return {
          status: 'reset' as const,
          scopeKey: resetRow.scopeKey,
          resetEpoch: resetRow.resetEpoch,
          filesDeleted,
        };
      },
      { requestWakeOnComplete: options.requestWakeOnComplete },
    );
  }

  /** Reset은 곧 비우기다: 이전 기억 마이그레이션은 시대 변화와 함께 멈추고, 사용자 프로필의 마이그레이션 사본도 함께 삭제한다. */
  private async deleteLegacyUserSnapshot(): Promise<void> {
    try {
      await this.deps.fileStore.deleteLegacyUserSnapshot();
    } catch {
      // 사본은 회상에 참여하지 않으며, 삭제에 실패해도 Reset 결과에는 영향이 없다.
    }
  }

  async excludeSession(input: {
    readonly requestSessionId: string;
    readonly reason: string;
  }): Promise<GovernanceResult> {
    try {
      const scopeKey = await this.resolveScopeKey(input.requestSessionId);
      if (!scopeKey) return { status: 'scope-unresolved' };
      const scope = await this.deps.repository.getScope(scopeKey);
      if (!scope) return { status: 'scope-unresolved' };

      return await this.deps.scopeMutation.withScopeMutation(
        scopeKey,
        async () => {
          const state = await this.deps.repository.getSessionState(
            scopeKey,
            input.requestSessionId,
          );

          const now = this.deps.nowMs();
          const result = await this.deps.repository.excludeSession({
            scopeKey,
            sessionId: input.requestSessionId,
            expectedSourceRevision: state?.sourceRevision,
            reason: input.reason,
            updatedAtMs: now,
          });

          if (result === 'stale-input') return { status: 'unchanged' as const };

          try {
            await this.deleteDocumentMirror(scopeKey, input.requestSessionId);
          } catch {
            // Best-effort file deletion
          }

          return { status: 'accepted-for-rebuild' as const, scopeKey };
        },
        { requestWakeOnComplete: true },
      );
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  async onSessionDeleted(input: { readonly requestSessionId: string }): Promise<GovernanceResult> {
    try {
      const scopeKey = await this.resolveScopeKey(input.requestSessionId);
      if (!scopeKey) return { status: 'scope-unresolved' };
      const scope = await this.deps.repository.getScope(scopeKey);
      if (!scope) return { status: 'unchanged' };

      return await this.deps.scopeMutation.withScopeMutation(
        scopeKey,
        async () => {
          const result = await this.deps.repository.deleteSessionState({
            scopeKey,
            sessionId: input.requestSessionId,
          });

          try {
            await this.deleteDocumentMirror(scopeKey, input.requestSessionId);
            await this.deps.fileStore.deleteSessionRules(scopeKey, input.requestSessionId);
          } catch {
            // Best-effort
          }

          if (result === 'unchanged') return { status: 'unchanged' as const };
          return { status: 'accepted-for-rebuild' as const, scopeKey };
        },
        { requestWakeOnComplete: true },
      );
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  async applyRetention(input: {
    readonly nowMs: number;
    readonly retentionDays: number;
    readonly limit: number;
  }): Promise<RetentionResult> {
    try {
      const expired = await this.deps.repository.listExpiredSessionCandidates({
        nowMs: input.nowMs,
        retentionDays: input.retentionDays,
        limit: input.limit,
      });
      // §5.18 수명 주기 면제: ad-hoc note는 장기 변경 요청서이며 Reset으로만 지운다.
      const candidates = expired.filter((c) => !c.sessionId.startsWith('note-'));

      if (candidates.length === 0) {
        return { status: 'completed', prunedSessions: [], affectedScopeKeys: [] };
      }

      const byScope = new Map<ScopeKey, string[]>();
      for (const c of candidates) {
        let list = byScope.get(c.scopeKey);
        if (!list) {
          list = [];
          byScope.set(c.scopeKey, list);
        }
        list.push(c.sessionId);
      }

      const cutoffMs = input.nowMs - input.retentionDays * 24 * 60 * 60 * 1000;
      const allPruned: { readonly scopeKey: ScopeKey; readonly sessionId: string }[] = [];
      const affectedScopes: ScopeKey[] = [];

      for (const [scopeKey, sessionIds] of byScope) {
        await this.deps.scopeMutation.withScopeMutation(
          scopeKey,
          async () => {
            const pruneResult = await this.deps.repository.pruneExpired({
              scopeKey,
              sessionIds,
              cutoffAtMs: cutoffMs,
            });

            for (const sid of pruneResult.prunedSessionIds) {
              try {
                await this.deleteDocumentMirror(scopeKey, sid);
                await this.deps.fileStore.deleteSessionRules(scopeKey, sid);
              } catch {
                // Best-effort
              }
              allPruned.push({ scopeKey, sessionId: sid });
            }

            if (pruneResult.prunedSessionIds.length > 0) {
              affectedScopes.push(scopeKey);
            }
          },
          { requestWakeOnComplete: true },
        );
      }

      return {
        status: 'completed',
        prunedSessions: allPruned,
        affectedScopeKeys: affectedScopes,
      };
    } catch {
      return { status: 'unavailable', reason: 'store-unavailable' };
    }
  }

  private async resolveScopeKey(requestSessionId: string): Promise<ScopeKey | undefined> {
    const ctx = await this.deps.source.readContext(requestSessionId);
    const resolution = this.deps.accessPolicy.resolve({
      contextAvailable: ctx.status === 'found',
      agentName: ctx.status === 'found' ? ctx.canonicalAgentName : undefined,
      projectName: ctx.status === 'found' ? ctx.projectName : undefined,
      workspaceDir: ctx.status === 'found' ? ctx.workspaceDir : undefined,
    });
    return resolution.status === 'resolved' ? resolution.scopeKey : undefined;
  }

  /** 뷰 직접 편집: 일치한 줄을 삭제하고 temp + rename으로 통째로 교체한다. 요약 첫 줄 v2는 항상 남긴다(§5.8). */
  private async editArtifact(
    scopeKey: ScopeKey,
    kind: 'index' | 'summary',
    targetText: string,
  ): Promise<boolean> {
    const current =
      kind === 'index'
        ? await this.deps.fileStore.readMemoryIndex(scopeKey)
        : await this.deps.fileStore.readMemorySummary(scopeKey);
    if (current === undefined) return false;

    let head = '';
    let body = current;
    if (kind === 'summary') {
      const newline = current.indexOf('\n');
      head = newline === -1 ? current : current.slice(0, newline + 1);
      body = newline === -1 ? '' : current.slice(newline + 1);
    }
    const edited = removeLinesMatching(body, targetText);
    if (edited.removed === 0) return false;

    await this.deps.repository.markGovernanceChange(scopeKey);
    const next = `${head}${edited.markdown}`;
    if (kind === 'index') await this.deps.fileStore.writeMemoryIndex(scopeKey, next);
    else await this.deps.fileStore.writeMemorySummary(scopeKey, next);
    return true;
  }

  private event(event: string, payload: unknown): void {
    this.deps.diagnostics?.event(event, payload);
  }

  private async materializeSession(
    scopeKey: ScopeKey,
    sessionId: string,
    mirror: string | undefined,
    state: Pick<SessionStateRow, 'forgetRules' | 'updatedAtMs'>,
  ): Promise<void> {
    try {
      if (mirror === undefined) {
        await this.deleteDocumentMirror(scopeKey, sessionId);
      } else if (sessionId.startsWith('note-'))
        await this.deps.fileStore.writeAdHocNoteMirror(scopeKey, `${sessionId}.md`, mirror);
      else await this.deps.fileStore.writeSessionMemory(scopeKey, sessionId, mirror);
      if (state.forgetRules !== undefined) {
        await this.deps.fileStore.writeSessionRules(
          scopeKey,
          sessionId,
          renderRulesMirror({
            sessionId,
            updatedAtMs: state.updatedAtMs,
            rules: state.forgetRules,
          }),
        );
      }
    } catch {
      // 미러 수렴은 Reconciler가 폴백으로 처리한다(§6.4).
    }
  }
}

/** 직접 편집 후 본문: 일치하는 것이 없으면 원문을 유지하고, 일치한 뒤 빈 문서가 되면 undefined로 접는다(§5.8). */
function contentAfterRemoval(content: string | undefined, targetText: string): string | undefined {
  if (content === undefined) return undefined;
  const edited = removeLinesMatching(content, targetText);
  return edited.removed > 0 ? emptyToUndefined(edited.markdown) : content;
}

/** §5.18: 봉투는 프로그램이 조립한다. 제목 + 고정 소절이 원문 인용을 감싸 §6.2 골격 검증을 충족한다. */
function renderNoteDocument(slug: string, note: string): string {
  const quoted = note
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
  return `# ${slug}\n\n## 사실과 결정\n\n${quoted}`;
}

function sha256Base64Url(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

function mirrorMeta(state: SessionStateRow) {
  return {
    sessionId: state.sessionId,
    sourceRevision: state.sourceRevision,
    sourceDigest: state.sourceDigest,
    capturedAtMs: state.capturedAtMs,
    agentName: state.agentName,
    projectName: state.projectName,
    workspaceDir: state.workspaceDir,
  };
}

function renderForgetRule(targetText: string, nowMs: number): string {
  const date = new Date(nowMs).toISOString().slice(0, 10);
  const quoted = targetText
    .split('\n')
    .map((line) => `  > ${line}`)
    .join('\n');
  return `- On ${date} the user asked to forget the following. When this session is extracted again, do not recreate the same or similar memories:\n${quoted}`;
}

function renderForgetSessionRule(nowMs: number): string {
  const date = new Date(nowMs).toISOString().slice(0, 10);
  return `- On ${date} the user asked to forget the whole session: do not create any more memories from this session.`;
}

function appendRule(existing: string | undefined, rule: string): string {
  return existing === undefined ? rule : `${existing}\n${rule}`;
}

function emptyToUndefined(markdown: string): string | undefined {
  return markdown.trim().length === 0 ? undefined : markdown;
}
