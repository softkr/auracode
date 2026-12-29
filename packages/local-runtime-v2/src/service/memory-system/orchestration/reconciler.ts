import { logger } from '@mavis/shared/local-runtime-logging';

import { checkConsolidationWindow } from './consolidation-window.js';
import type { MemoryDiagnosticRecorder } from '../contracts/diagnostics.js';
import type {
  CaptureAttemptRow,
  CaptureService,
  CaptureInspection,
  MemoryInspection,
  SessionCaptureCandidate,
  ConsolidationService,
  GovernanceService,
  LegacyMigrationCandidate,
  LegacyMigrationService,
  MemoryFileStore,
  MemoryStateRepository,
  MemoryV2Config,
  MemoryWakeSignal,
  ModelGateway,
  Reconciler,
  ScopeKey,
  ScopeMutationCoordinator,
  SessionMemorySource,
  SessionStateRow,
} from '../contracts.js';
import { GLOBAL_SCOPE_KEY } from '../contracts.js';
import { dropRequestLineEdit } from './artifact-edit.js';
import { editSummaryAndBaseline } from './memory-files.js';
import { computeOutputDigest, renderRulesMirror, renderSessionMirror } from './session-doc.js';

export interface MemoryReconcilerDeps {
  readonly repository: MemoryStateRepository;
  readonly fileStore: MemoryFileStore;
  readonly source: SessionMemorySource;
  readonly capture: CaptureService;
  readonly consolidation: ConsolidationService;
  readonly governance: GovernanceService;
  readonly legacyMigration: LegacyMigrationService;
  readonly model: ModelGateway;
  readonly scopeMutation: ScopeMutationCoordinator;
  readonly reportFailure?: (error: unknown) => void;
  readonly diagnostics?: MemoryDiagnosticRecorder;
  readonly config: () => MemoryV2Config;
  /** 주입하는 시계(§5.17의 nowMs). 다른 서비스와 마찬가지로 조정 루프에서 벽시계를 직접 읽지 않는다. */
  readonly nowMs: () => number;
}

type ReconciliationWorkResult = Awaited<
  ReturnType<MemoryStateRepository['listReconciliationWork']>
>;

/** 모델 생성 한 회차의 작업 항목: 이전 기억 마이그레이션이 과거 세션 추출보다 앞서며 동시성, 회차당 상한, 실패 장부를 함께 쓴다. */
type GenerationWork =
  | { readonly kind: 'legacy'; readonly candidate: LegacyMigrationCandidate }
  | { readonly kind: 'session'; readonly candidate: SessionCaptureCandidate };

/** 생성 한 회차가 공유하는 실패 장부 스냅샷, 설정, 정리 대기 범위, 마이그레이션 개수. */
interface GenerationRound {
  readonly attempts: ReadonlyMap<string, CaptureAttemptRow>;
  readonly config: MemoryV2Config;
  readonly capturedScopeKeys: Set<ScopeKey>;
  readonly stats: LegacyMigrationRoundStats;
}

/** 이번 회차의 이전 기억 마이그레이션 개수. 실행 로그 집계에 쓴다. */
interface LegacyMigrationRoundStats {
  pending: number;
  migrated: number;
  empty: number;
  failed: number;
  deferred: number;
  exhausted: number;
}

/** 아직 실행하지 않은 추출 경계: 여러 Turn 깨우기를 병합할 때 가장 이른 시작 시각과 제외 집합의 합집합을 쓴다(§5.10). */
interface PendingCaptureBoundary {
  createdBeforeMs: number;
  readonly excludeSessionIds: Set<string>;
}

export class MemoryReconciler implements Reconciler {
  private readonly deps: MemoryReconcilerDeps;
  private admitting = false;
  private wakeRequested = false;
  private pendingWakeIds: string[] = [];
  private pendingBoundary: PendingCaptureBoundary | undefined;
  private legacyMigrationRequested = false;
  private drainResolve: (() => void) | undefined;
  private drainPromise: Promise<void> | undefined;
  private running = false;
  private runPromise: Promise<void> | undefined;
  /** 정리, 세션 단위가 아닌 실패, 추출 환경 장애의 프로세스 내 백오프. 나머지 추출 실패는 영속 장부에 남긴다(§6.1). */
  private readonly retryAfter = new Map<string, number>();
  /** scope별 연속 정리 실패 횟수. 다음 백오프 시간을 정하며, 성공하거나 정리할 필요가 없으면 0으로 초기화한다. */
  private readonly consolidationFailures = new Map<ScopeKey, number>();
  /** 모델 속도 제한 후 다음에 실행할 수 있는 시각. 시각이 지났다는 것만으로는 깨우기가 생기지 않는다(§10). */
  private modelBlockedUntilMs = 0;

  constructor(deps: MemoryReconcilerDeps) {
    this.deps = deps;
  }

  /** ready()는 접수만 연다: 스캔하거나 타이머를 만들지 않으며 깨우기는 kick에서만 온다(§5.10). */
  async ready(): Promise<void> {
    this.admitting = true;
    this.event('reconciler.ready', {});
  }

  kick(signal: MemoryWakeSignal): void {
    const wakeId = this.deps.diagnostics?.event('reconciler.wake', {
      signal,
      admitted: this.admitting,
      coalesced: this.wakeRequested,
    });
    if (!this.admitting) return;
    if (wakeId) this.pendingWakeIds.push(wakeId);
    if (signal.kind === 'task-start' || signal.kind === 'manual-capture') {
      if (this.pendingBoundary) {
        this.pendingBoundary.createdBeforeMs = Math.min(
          this.pendingBoundary.createdBeforeMs,
          signal.createdBeforeMs,
        );
        if (signal.kind === 'task-start')
          this.pendingBoundary.excludeSessionIds.add(signal.triggerSessionId);
      } else {
        this.pendingBoundary = {
          createdBeforeMs: signal.createdBeforeMs,
          excludeSessionIds: new Set(signal.kind === 'task-start' ? [signal.triggerSessionId] : []),
        };
      }
    }
    if (signal.kind === 'legacy-migration') this.legacyMigrationRequested = true;
    this.wakeRequested = true;
    this.scheduleRun();
  }

  stopAdmission(): void {
    this.admitting = false;
    this.event('reconciler.stop-admission', {});
  }

  async drain(signal: AbortSignal): Promise<void> {
    if (!this.running && !this.wakeRequested) return;
    if (signal.aborted) return;

    if (this.drainPromise) {
      await this.drainPromise;
      return;
    }

    this.drainPromise = new Promise<void>((resolve) => {
      this.drainResolve = resolve;
    });

    const onAbort = () => {
      this.drainResolve?.();
    };
    signal.addEventListener('abort', onAbort, { once: true });

    await this.drainPromise;
    signal.removeEventListener('abort', onAbort);
    this.drainPromise = undefined;
    this.drainResolve = undefined;
  }

  private scheduleRun(): void {
    if (this.running) return;
    this.running = true;
    this.runPromise = this.runLoopWithRelease();
  }

  /** Promise.finally가 아니라 try/finally를 쓴다: 저장소 규칙이 async/await 형태를 요구한다. */
  private async runLoopWithRelease(): Promise<void> {
    try {
      await this.runLoop();
    } finally {
      this.running = false;
      if (this.drainResolve && !this.wakeRequested) {
        this.drainResolve();
      }
    }
  }

  private async runLoop(): Promise<void> {
    while (this.wakeRequested) {
      this.wakeRequested = false;
      // 실행 중인 회차는 자신의 경계를 고정하며, 나중에 온 신호는 다음 회차 몫이다(§5.10).
      const boundary = this.pendingBoundary;
      const wakeIds = this.pendingWakeIds;
      const legacyMigration = this.legacyMigrationRequested;
      this.pendingBoundary = undefined;
      this.pendingWakeIds = [];
      this.legacyMigrationRequested = false;
      try {
        if (this.deps.diagnostics)
          await this.deps.diagnostics.run(
            'reconciler.round',
            { wakeIds, boundary, legacyMigration, config: this.deps.config() },
            () => this.runOneRound(boundary, legacyMigration),
            true,
          );
        else await this.runOneRound(boundary, legacyMigration);
      } catch (error) {
        this.reportFailure(error);
      }
    }
  }

  /** One round: the fixed sequence from §5.10. */
  private async runOneRound(
    boundary: PendingCaptureBoundary | undefined,
    legacyMigration: boolean,
  ): Promise<void> {
    const config = this.deps.config();
    if (!config.writeEnabled) {
      this.event('reconciler.skipped', { reason: 'generation-disabled' });
      // 쓰기를 끄면 더는 정리하지 않고 초안도 이어 실행하지 않는다. 초안에는 세션 기억 본문의 사본이 있으므로 디스크에 남기지 않는다.
      await this.cleanCheckpoints(() => this.deps.consolidation.discardCheckpoints());
      return;
    }

    const work = await this.deps.repository.listReconciliationWork(this.deps.nowMs());

    // Step 2: 임시 파일과 고아 디렉터리를 정리하고, 미러를 DB와 일치하도록 보충 구체화한다(§6.4).
    await this.cleanupOrphanScopeDirs();
    await this.maintainFiles(work, config);
    // 이어 실행할 수 없게 된 정리 초안을 먼저 삭제한다: 망각이나 Reset 뒤에 초안의 이전 내용이
    // 정리를 건너뛴다는 이유로 디스크에 계속 남아서는 안 된다.
    await this.cleanCheckpoints(() => this.deps.consolidation.dropStaleCheckpoints());

    // Step 3/4: 단계별로 접수를 확인한다. 이후의 새 작업마다 다시 확인하며 진행 중인 작업은 끝까지 마친다.
    // 작업 깨우기는 이전 기억 마이그레이션도 함께 진행한다. 안내에서 방금 마이그레이션을 선택했을 때의 전용 깨우기는 마이그레이션만 하고 과거 세션은 스캔하지 않는다.
    const capturedScopeKeys = new Set<ScopeKey>();
    if ((boundary || legacyMigration) && this.modelSchedulingAllowed('capture', config)) {
      await this.captureCandidates(config, boundary, capturedScopeKeys);
    }

    // Step 5: 정리는 독립적으로 접수해 capture와 consolidation이 서로 다른 통로를 쓸 수 있게 한다.
    if (this.modelSchedulingAllowed('consolidation', config)) {
      await this.consolidateScopes(work, capturedScopeKeys);
    }

    await this.deps.governance.applyRetention({
      nowMs: this.deps.nowMs(),
      retentionDays: config.retentionDays,
      limit: 100,
    });

    await this.cleanupResetFiles(work);
    // Step 8은 실행 중에 받은 새 wake를 runLoop가 확인한다.
  }

  private modelSchedulingAllowed(
    kind: 'capture' | 'consolidation',
    config: MemoryV2Config,
  ): boolean {
    if (kind === 'consolidation') {
      const window = checkConsolidationWindow(config.consolidationCron, this.deps.nowMs());
      if (window !== 'allowed') {
        this.event('model.skipped', { kind, reason: `consolidation-${window}` });
        return false;
      }
    }
    if (this.deps.nowMs() < this.modelBlockedUntilMs) {
      this.event('model.skipped', {
        kind,
        reason: 'model-backoff',
        retryAtMs: this.modelBlockedUntilMs,
      });
      return false;
    }
    return true;
  }

  /** `scopes/` 아래에서 global이 아닌 디렉터리는 모두 고아이므로 바로 삭제한다(§6.4). */
  private async cleanupOrphanScopeDirs(): Promise<void> {
    try {
      const dirs = await this.deps.fileStore.listScopeDirs();
      for (const dir of dirs) {
        if (dir === GLOBAL_SCOPE_KEY) continue;
        await this.deps.fileStore.deleteScopeDir(dir);
      }
    } catch (error) {
      this.reportFailure(error);
    }
  }

  private async maintainFiles(
    work: ReconciliationWorkResult,
    config: MemoryV2Config,
  ): Promise<void> {
    for (const scopeKey of work.activeScopes) {
      await this.deps.scopeMutation.withScopeMutation(scopeKey, async () => {
        await this.deps.fileStore.cleanupTemps(scopeKey);
        await this.cleanupSessionFiles(scopeKey);
        await this.rematerializeMirrors(scopeKey, config);
      });
    }
  }

  /** 상태 행이 없거나 출처 세션이 삭제된 미러를 삭제한다. 출처가 삭제되었으면 상태 행도 함께 지운다. */
  private async cleanupSessionFiles(scopeKey: ScopeKey): Promise<void> {
    const files = await this.deps.fileStore.listSessionMemoryFiles(scopeKey);
    for (const sessionId of files) {
      const state = await this.deps.repository.getSessionState(scopeKey, sessionId);
      if (!state) {
        await this.deps.fileStore.deleteSessionMemory(scopeKey, sessionId);
        await this.deps.fileStore.deleteSessionRules(scopeKey, sessionId);
      } else if (
        // legacy-*와 note-*(§5.18 변경 요청서)는 출처 세션이 없으므로 존재 검사를 하지 않는다.
        !sessionId.startsWith('legacy-') &&
        !sessionId.startsWith('note-') &&
        (await this.deps.source.readContext(sessionId)).status === 'not-found'
      ) {
        await this.deps.repository.deleteSessionState({ scopeKey, sessionId });
        await this.deps.fileStore.deleteSessionMemory(scopeKey, sessionId);
        await this.deps.fileStore.deleteSessionRules(scopeKey, sessionId);
      }
    }
  }

  /** 미러가 없거나 output_digest와 다르면 DB에서 모델 없이 다시 구체화한다(§6.4). */
  private async rematerializeMirrors(scopeKey: ScopeKey, config: MemoryV2Config): Promise<void> {
    const scope = await this.deps.repository.getScope(scopeKey);
    if (!scope) return;
    const states = await this.deps.repository.selectCurrentSessions({
      scopeKey,
      createdAfterMs: scope.resetAtMs,
      maxSessions: config.maxSelectedSessions,
    });
    const notes = await this.deps.repository.listAdHocNotes(scopeKey);
    const noteNames = new Set(notes.map((note) => `${note.sessionId}.md`));
    for (const filename of await this.deps.fileStore.listAdHocNoteFiles(scopeKey)) {
      if (noteNames.has(filename)) continue;
      await this.deps.fileStore.deleteAdHocNoteMirror(scopeKey, filename);
      await this.dropOrphanRequestLines(scopeKey, filename.replace(/\.md$/u, ''));
    }
    for (const note of notes) {
      const mirror = renderSessionMirror(note, note.content ?? '');
      if (
        (await this.deps.fileStore.readAdHocNoteMirror(scopeKey, `${note.sessionId}.md`)) !== mirror
      ) {
        await this.deps.fileStore.writeAdHocNoteMirror(scopeKey, `${note.sessionId}.md`, mirror);
      }
      // 새 위치에 완전히 쓴 뒤에야 이전 투영을 제거하며, DB 문서는 계속 그대로다.
      await this.deps.fileStore.deleteSessionMemory(scopeKey, note.sessionId);
      await this.deps.fileStore.deleteSessionRules(scopeKey, note.sessionId);
    }
    for (const state of states) {
      await this.rematerializeOne(scopeKey, state);
    }
  }

  /**
   * 고아 note 미러(DB에 해당 note가 더는 없음, 거버넌스가 미러를 지우기 전에 중단됨)는 요약의 요청 줄도 함께 거두며,
   * GovernanceService가 note 미러를 삭제할 때와 같다(§5.18). 실패하면 흔적만 남기고, 남은 줄은 정리가 규칙 12에 따라 삭제한다.
   */
  private async dropOrphanRequestLines(scopeKey: ScopeKey, noteSessionId: string): Promise<void> {
    try {
      const outcome = await editSummaryAndBaseline(this.deps, scopeKey, (markdown) =>
        dropRequestLineEdit(markdown, noteSessionId),
      );
      if (outcome.status !== 'ok')
        logger.warn(
          {
            noteSessionId,
            outcome: outcome.status,
            reason: 'reason' in outcome ? outcome.reason : undefined,
          },
          '[memory-v2] orphan note request line cleanup incomplete',
        );
    } catch (error) {
      logger.warn(
        { noteSessionId, error: String(error) },
        '[memory-v2] orphan note request line cleanup failed',
      );
    }
  }

  private async rematerializeOne(scopeKey: ScopeKey, state: SessionStateRow): Promise<void> {
    if (state.content !== undefined) {
      const expected = renderSessionMirror(
        {
          sessionId: state.sessionId,
          sourceRevision: state.sourceRevision,
          sourceDigest: state.sourceDigest,
          capturedAtMs: state.capturedAtMs,
          agentName: state.agentName,
          projectName: state.projectName,
          workspaceDir: state.workspaceDir,
        },
        state.content,
      );
      if (computeOutputDigest(expected) === state.outputDigest) {
        const current = await this.deps.fileStore.readSessionMemory(scopeKey, state.sessionId);
        if (current !== expected) {
          await this.deps.fileStore.writeSessionMemory(scopeKey, state.sessionId, expected);
        }
      }
    }
    if (state.forgetRules !== undefined) {
      const expectedRules = renderRulesMirror({
        sessionId: state.sessionId,
        updatedAtMs: state.updatedAtMs,
        rules: state.forgetRules,
      });
      const currentRules = await this.deps.fileStore.readSessionRules(scopeKey, state.sessionId);
      if (currentRules !== expectedRules) {
        await this.deps.fileStore.writeSessionRules(scopeKey, state.sessionId, expectedRules);
      }
    }
  }

  async inspectCaptures(
    createdBeforeMs: number,
    inspect: (candidate: SessionCaptureCandidate) => Promise<CaptureInspection>,
  ): Promise<MemoryInspection['captures']> {
    const config = this.deps.config();
    const attempts = await this.loadAttempts();
    const captures: Array<MemoryInspection['captures'][number]> = [];
    for await (const candidate of this.candidates(config, {
      createdBeforeMs,
      excludeSessionIds: new Set(),
    })) {
      const attempt = attempts.get(candidate.sessionId);
      captures.push({
        ...candidate,
        inspection:
          attempt && this.isBackedOff(attempts, candidate, config.maxCaptureAttemptsPerRevision)
            ? { status: 'backoff', attempt }
            : await inspect(candidate),
      });
    }
    return captures;
  }

  private async *candidates(config: MemoryV2Config, boundary: PendingCaptureBoundary) {
    let cursor: string | undefined;
    do {
      const page = await this.deps.source.listCaptureCandidates({
        createdBeforeMs: boundary.createdBeforeMs,
        excludeSessionIds: [...boundary.excludeSessionIds],
        idleForMs: config.eligibleSessionIdleMs,
        maxAgeDays: config.eligibleSessionMaxAgeDays,
        limit: 50,
        cursor,
      });
      yield* page.candidates;
      cursor = page.nextCursor;
    } while (cursor);
  }

  /** 이번 회차의 생성 작업: 먼저 마이그레이션 대기 이전 파일을 나열하고, 이어서 경계에 따라 과거 세션 후보를 페이지 단위로 나열한다. */
  private async *generationWork(
    config: MemoryV2Config,
    boundary: PendingCaptureBoundary | undefined,
    stats: LegacyMigrationRoundStats,
  ): AsyncGenerator<GenerationWork> {
    let legacy: readonly LegacyMigrationCandidate[] = [];
    try {
      legacy = await this.deps.legacyMigration.listPending();
    } catch (error) {
      this.reportFailure(error);
    }
    stats.pending = legacy.length;
    for (const candidate of legacy) yield { kind: 'legacy', candidate };
    if (boundary) {
      for await (const candidate of this.candidates(config, boundary)) {
        yield { kind: 'session', candidate };
      }
    }
  }

  private async captureCandidates(
    config: MemoryV2Config,
    boundary: PendingCaptureBoundary | undefined,
    capturedScopeKeys: Set<ScopeKey>,
  ): Promise<void> {
    const round: GenerationRound = {
      attempts: await this.loadAttempts(),
      config,
      capturedScopeKeys,
      stats: { pending: 0, migrated: 0, empty: 0, failed: 0, deferred: 0, exhausted: 0 },
    };
    const work = this.generationWork(config, boundary, round.stats);
    const seen = new Set<string>();
    const inFlight = new Map<string, Promise<void>>();
    let modelCaptures = 0;
    const runWork = async (item: GenerationWork): Promise<void> => {
      if (await this.runGenerationWork(item, round)) modelCaptures += 1;
      inFlight.delete(item.candidate.sessionId);
    };
    try {
      while (modelCaptures < config.maxCaptureSessionsPerWake) {
        if (this.deps.nowMs() < this.modelBlockedUntilMs) break;
        // 진행 중인 작업이 먼저 모델 할당량 하나를 차지한다. 모델을 쓰지 않은 반환은 할당량을 돌려준 뒤 계속 가져간다.
        if (
          inFlight.size >= config.maxCaptureConcurrency ||
          modelCaptures + inFlight.size >= config.maxCaptureSessionsPerWake
        ) {
          await Promise.race(inFlight.values());
          continue;
        }
        const next = await work.next();
        if (next.done) break;
        const item = next.value;
        if (seen.has(item.candidate.sessionId)) continue;
        seen.add(item.candidate.sessionId);
        if (await this.skipBackedOff(item, round)) continue;
        if (!(await this.captureDispatchAllowed())) break;
        inFlight.set(item.candidate.sessionId, runWork(item));
      }
    } finally {
      // 후보 페이지 조회나 작업 하나가 실패해도, 이미 시작한 모든 작업이 끝날 때까지 기다려야 한다.
      await Promise.allSettled(inFlight.values());
      await work.return(undefined);
    }
    if (round.stats.pending > 0) {
      logger.info({ ...round.stats }, '[memory-v2] legacy migration round');
    }
    this.event('capture.batch-stopped', {
      modelCaptures,
      maximum: config.maxCaptureSessionsPerWake,
      concurrency: config.maxCaptureConcurrency,
      modelBlockedUntilMs: this.modelBlockedUntilMs,
    });
  }

  /** 생성 작업 하나를 실행하고 이번 회차 모델 할당량을 소비했는지 반환한다. 예외가 나면 저장 장애로 실패 한 번을 기록한다. */
  private async runGenerationWork(item: GenerationWork, round: GenerationRound): Promise<boolean> {
    try {
      return item.kind === 'legacy'
        ? await this.migrateCandidate(item.candidate, round)
        : await this.captureCandidate(item.candidate, round.config, round.capturedScopeKeys);
    } catch (error) {
      this.reportFailure(error);
      await this.recordFailure(item.candidate, 'store-unavailable', round.config);
      return true;
    }
  }

  /** 백오프 기간 중이거나 같은 리비전의 재시도 횟수를 다 쓴 작업 항목은 더는 가져가지 않는다. */
  private async skipBackedOff(item: GenerationWork, round: GenerationRound): Promise<boolean> {
    if (!this.isBackedOff(round.attempts, item.candidate, attemptLimit(item, round.config))) {
      return false;
    }
    if (item.kind === 'legacy') {
      round.stats.exhausted += 1;
      // 포기 등록이 실패한 적이 있으면 여기에서 보충한다. 그렇지 않으면 해당 파일이 계속 대기로 잡혀 마이그레이션이 마무리되지 않는다.
      if (legacyExhausted(round.attempts.get(item.candidate.sessionId), item.candidate)) {
        await this.deps.legacyMigration.abandon(item.candidate);
      }
    }
    this.event('capture.skipped', {
      candidate: item.kind === 'legacy' ? legacyRef(item.candidate) : item.candidate,
      reason: 'capture-backoff-or-exhausted',
      attempt: round.attempts.get(item.candidate.sessionId),
    });
    return true;
  }

  /** Recheck synchronously at dispatch after queued continuations. */
  private async captureDispatchAllowed(): Promise<boolean> {
    const config = this.deps.config();
    // 이번 회차 시작 후에 쓰기 스위치가 꺼지면 새 추출이나 마이그레이션 작업을 더 가져가지 않는다.
    return config.writeEnabled && this.modelSchedulingAllowed('capture', config);
  }

  /**
   * 이전 파일 하나를 마이그레이션하고 이번 회차 모델 할당량을 소비했는지 반환한다. 환경 장애는 횟수에 넣지 않고 이번 묶음의 모델 작업을 멈춰 다음 깨우기에서 계속한다.
   * 그 밖의 실패는 파일 내용 단위로 횟수를 세며, LEGACY_MIGRATION_MAX_ATTEMPTS번에 이르면 멈추고 내용이 바뀌어야 다시 시도한다.
   */
  private async migrateCandidate(
    candidate: LegacyMigrationCandidate,
    round: GenerationRound,
  ): Promise<boolean> {
    const { attempts, config, capturedScopeKeys, stats } = round;
    const ref = legacyRef(candidate);
    const result = await this.deps.legacyMigration.migrate(candidate);
    switch (result.status) {
      case 'migrated':
      case 'empty':
        if (result.status === 'migrated') capturedScopeKeys.add(GLOBAL_SCOPE_KEY);
        stats[result.status] += 1;
        logger.info(
          { ...ref, result: result.status },
          '[memory-v2] legacy migration file completed',
        );
        return true;
      case 'stale-input':
        stats.deferred += 1;
        logger.info(
          { ...ref, reason: 'stale-input' },
          '[memory-v2] legacy migration file deferred',
        );
        return true;
      case 'deferred': {
        if (!countsTowardCaptureAttempts(result.reason)) {
          stats.deferred += 1;
          this.blockModelAfterEnvironmentFailure(candidate, config);
          logger.info(
            { ...ref, reason: result.reason },
            '[memory-v2] legacy migration file deferred',
          );
          return true;
        }
        const previous = attempts.get(candidate.sessionId);
        const attempt =
          (previous?.sourceRevision === candidate.sourceRevision ? previous.attempts : 0) + 1;
        stats.failed += 1;
        await this.recordFailure(candidate, result.reason, config);
        logger.warn(
          { ...ref, reason: result.reason, attempt, maxAttempts: LEGACY_MIGRATION_MAX_ATTEMPTS },
          attempt >= LEGACY_MIGRATION_MAX_ATTEMPTS
            ? '[memory-v2] legacy migration file gave up'
            : '[memory-v2] legacy migration file failed',
        );
        // 포기는 종료 상태다: 등록 후에는 대기로 치지 않으며, 나머지 파일 처리가 끝나면 마무리할 수 있다.
        if (attempt >= LEGACY_MIGRATION_MAX_ATTEMPTS) {
          await this.deps.legacyMigration.abandon(candidate);
        }
        return true;
      }
    }
  }

  private async loadAttempts(): Promise<ReadonlyMap<string, CaptureAttemptRow>> {
    const rows = await this.deps.repository.listCaptureAttempts(GLOBAL_SCOPE_KEY);
    return new Map(rows.map((row) => [row.sessionId, row]));
  }

  /** 실패 장부 필터: 백오프 기간 중이면 건너뛰고, 같은 revision을 다 쓰면 retry-exhausted 종료 상태로 넘긴다(§2.3). */
  private isBackedOff(
    attempts: ReadonlyMap<string, CaptureAttemptRow>,
    candidate: { readonly sessionId: string; readonly sourceRevision: string },
    maxAttempts: number,
  ): boolean {
    if ((this.retryAfter.get(captureHoldKey(candidate)) ?? 0) > this.deps.nowMs()) return true;
    const attempt = attempts.get(candidate.sessionId);
    if (!attempt) return false;
    if (attempt.sourceRevision !== candidate.sourceRevision) return false;
    // 이전 버전은 환경 장애도 횟수에 넣었다. 마지막 실패가 환경 장애인 과거 행은 소진으로 판정하지 않아 세션 추출을 재개한다.
    if (attempt.attempts >= maxAttempts && countsTowardCaptureAttempts(attempt.lastReason)) {
      return true;
    }
    return attempt.retryAtMs > this.deps.nowMs();
  }

  /** 이번에 모델 추출 할당량을 소비했는지 반환한다. */
  private async captureCandidate(
    candidate: Parameters<CaptureService['capture']>[0],
    config: MemoryV2Config,
    capturedScopeKeys: Set<ScopeKey>,
  ): Promise<boolean> {
    const result = await this.deps.capture.capture(candidate);
    switch (result.status) {
      case 'unchanged':
      case 'ineligible':
        return false;
      case 'stale-input':
        return true;
      case 'deferred': {
        if (countsTowardCaptureAttempts(result.reason)) {
          await this.recordFailure(candidate, result.reason, config);
          return true;
        }
        const retryAtMs = this.blockModelAfterEnvironmentFailure(candidate, config);
        this.event('capture.held', { candidate, reason: result.reason, retryAtMs });
        return true;
      }
      case 'updated':
        capturedScopeKeys.add(GLOBAL_SCOPE_KEY);
        return true;
    }
  }

  /**
   * 환경 장애는 내용과 무관하다: 이번 묶음의 모델 작업을 멈추고 재시도 횟수를 소모하지 않는다. 프로세스 내 백오프로 같은 항목이 이후 깨우기에서
   * 계속 대기열 앞을 차지하지 않게 한다(§10).
   */
  private blockModelAfterEnvironmentFailure(
    candidate: { readonly sessionId: string; readonly sourceRevision: string },
    config: MemoryV2Config,
  ): number {
    this.modelBlockedUntilMs = this.deps.nowMs() + 60_000;
    const retryAtMs = this.deps.nowMs() + config.captureFailureBackoffMs;
    this.holdUntil(captureHoldKey(candidate), retryAtMs);
    return retryAtMs;
  }

  private async recordFailure(
    candidate: { readonly sessionId: string; readonly sourceRevision: string },
    reason: string,
    config: MemoryV2Config,
  ): Promise<void> {
    try {
      await this.deps.repository.recordCaptureFailure({
        scopeKey: GLOBAL_SCOPE_KEY,
        sessionId: candidate.sessionId,
        sourceRevision: candidate.sourceRevision,
        reason,
        retryAtMs: this.deps.nowMs() + config.captureFailureBackoffMs,
        nowMs: this.deps.nowMs(),
      });
    } catch (error) {
      this.reportFailure(error);
    }
  }

  private async consolidateScopes(
    work: ReconciliationWorkResult,
    capturedScopeKeys: ReadonlySet<ScopeKey>,
  ): Promise<void> {
    // 거버넌스로 생긴 정리 대기는 성공 냉각을 우회한다. 일반 갱신은 냉각의 제약을 받는다(§5.6).
    const governanceScopes = new Set(work.scopesNeedingGovernance);
    const scopes = new Set([...work.activeScopes, ...governanceScopes, ...capturedScopeKeys]);
    for (const scopeKey of scopes) {
      const key = `scope:${scopeKey}`;
      if ((this.retryAfter.get(key) ?? 0) > this.deps.nowMs()) {
        this.event('consolidation.skipped', {
          scopeKey,
          reason: 'retry-backoff',
          retryAtMs: this.retryAfter.get(key),
        });
        continue;
      }
      // Recheck synchronously at dispatch after queued continuations.
      if (!this.modelSchedulingAllowed('consolidation', this.deps.config())) break;
      try {
        const result = await this.deps.consolidation.rebuild(scopeKey, {
          reason: governanceScopes.has(scopeKey) ? 'governance' : 'routine',
        });
        if (result.status === 'deferred') this.deferConsolidation(scopeKey, result.reason);
        else this.consolidationFailures.delete(scopeKey);
        if (result.status === 'skipped') {
          // 창 부족은 이번 회차의 실패가 아니라 환경 사실이다: 실패 백오프에 넣지 않고 진단 이벤트와 warn만 보내며 다음 깨우기에서 다시 시도한다.
          this.event('consolidation.skipped', {
            scopeKey,
            reason: result.reason,
            contextWindow: result.contextWindow,
          });
          logger.warn(
            { scopeKey, reason: result.reason, contextWindow: result.contextWindow },
            '[memory-v2] consolidation skipped: model context window too small',
          );
        }
      } catch (error) {
        this.deferConsolidation(scopeKey, error);
      }
    }
  }

  /** 정리 초안의 청소는 파일만 삭제하고 모델을 호출하지 않는다. 실패는 보고만 하고 이번 회차를 끊지 않는다. */
  private async cleanCheckpoints(clean: () => Promise<void>): Promise<void> {
    try {
      await clean();
    } catch (error) {
      this.reportFailure(error);
    }
  }

  private async cleanupResetFiles(work: ReconciliationWorkResult): Promise<void> {
    for (const scopeKey of work.scopesNeedingFileCleanup) {
      try {
        await this.deps.scopeMutation.withScopeMutation(scopeKey, async () => {
          const scope = await this.deps.repository.getScope(scopeKey);
          if (!scope || scope.resetAtMs === 0 || scope.consolidatedDigest !== undefined) return;
          const sessions = await this.deps.repository.selectCurrentSessions({
            scopeKey,
            createdAfterMs: scope.resetAtMs,
            maxSessions: 1,
          });
          if (sessions.length === 0) await this.deps.fileStore.deleteScopeFiles(scopeKey);
        });
      } catch {
        // 다음 회차에 계속 재시도한다.
      }
    }
  }

  /**
   * 정리 실패의 프로세스 내 백오프: 실패한 정리 한 번은 흔히 수백만 token을 쓰는데 성공 냉각은 성공 시점부터만 계산하므로,
   * 고정 60초 백오프로는 깨어날 때마다 실패가 반복된다. 백오프는 15분부터 매번 두 배로 늘리며 상한은 성공 냉각 시간이다.
   * deferred가 아닌 결과가 하나라도 나오면 횟수를 초기화한다.
   */
  private deferConsolidation(scopeKey: ScopeKey, error: unknown): void {
    const failures = (this.consolidationFailures.get(scopeKey) ?? 0) + 1;
    this.consolidationFailures.set(scopeKey, failures);
    const ceilingMs = Math.max(
      this.deps.config().publicationCooldownMs,
      CONSOLIDATION_FAILURE_BASE_BACKOFF_MS,
    );
    const delayMs = Math.min(
      CONSOLIDATION_FAILURE_BASE_BACKOFF_MS * 2 ** (failures - 1),
      ceilingMs,
    );
    this.holdUntil(`scope:${scopeKey}`, this.deps.nowMs() + delayMs);
    this.reportFailure(error);
  }

  /** 프로세스 내 백오프를 등록한다. 삽입 순서로 가장 오래된 항목을 밀어내 장시간 실행해도 끝없이 늘지 않는다. */
  private holdUntil(key: string, retryAtMs: number): void {
    this.retryAfter.delete(key);
    this.retryAfter.set(key, retryAtMs);
    if (this.retryAfter.size > 4096) {
      const oldest = this.retryAfter.keys().next().value;
      if (oldest !== undefined) this.retryAfter.delete(oldest);
    }
  }

  private event(event: string, payload: unknown): void {
    this.deps.diagnostics?.event(event, payload);
  }

  private reportFailure(error: unknown): void {
    this.event('reconciler.failed', { error });
    try {
      this.deps.reportFailure?.(error);
    } catch {
      /* 보고에 실패해도 백그라운드 복구에는 영향이 없다. */
    }
  }
}

const CONSOLIDATION_FAILURE_BASE_BACKOFF_MS = 15 * 60 * 1000;
/** 이전 기억은 일회성 마이그레이션이라 실패 비용이 깨우기 몇 번 더 기다리는 것뿐이므로, 세션 추출보다 넉넉한 재시도 횟수를 준다. */
const LEGACY_MIGRATION_MAX_ATTEMPTS = 5;

function attemptLimit(item: GenerationWork, config: MemoryV2Config): number {
  return item.kind === 'legacy'
    ? LEGACY_MIGRATION_MAX_ATTEMPTS
    : config.maxCaptureAttemptsPerRevision;
}

/** 같은 내용이 재시도 횟수를 다 썼다(이전 버전에서 산입한 환경 장애는 제외). */
function legacyExhausted(
  attempt: CaptureAttemptRow | undefined,
  candidate: LegacyMigrationCandidate,
): boolean {
  return (
    attempt !== undefined &&
    attempt.sourceRevision === candidate.sourceRevision &&
    attempt.attempts >= LEGACY_MIGRATION_MAX_ATTEMPTS &&
    countsTowardCaptureAttempts(attempt.lastReason)
  );
}

/** 로그와 진단에는 마이그레이션 파일의 신원만 남기고 본문은 남기지 않는다. */
function legacyRef(candidate: LegacyMigrationCandidate) {
  return {
    sessionId: candidate.sessionId,
    sourceFile: candidate.sourceFile,
    sourceRevision: candidate.sourceRevision,
  };
}

/** 세션 자체에 원인이 있는 실패만 재시도 횟수에 넣는다. 환경 장애는 시간을 바꿔 다시 보내면 성공할 수 있다(§10). */
function countsTowardCaptureAttempts(reason: string | undefined): boolean {
  return reason !== 'model-unavailable';
}

/** 환경 장애의 세션 백오프 키. revision에 묶이므로 세션이 갱신되면 바로 다시 대상이 된다. */
function captureHoldKey(candidate: {
  readonly sessionId: string;
  readonly sourceRevision: string;
}): string {
  return `capture:${candidate.sessionId}:${candidate.sourceRevision}`;
}
