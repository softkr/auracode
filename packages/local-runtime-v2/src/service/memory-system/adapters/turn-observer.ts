import type { MemoryDiagnosticRecorder } from '../contracts/diagnostics.js';
import type {
  MemoryTurnObserver,
  MemoryWakeSignal,
  Reconciler,
  SessionMemorySource,
} from '../contracts.js';

/** 같은 Turn의 중복 시작 알림을 turnId로 걸러내는 용량 상한. */
const MAX_SEEN_TURNS = 512;

/**
 * §5.10의 깨우기 관찰자: Turn 시작 사실을 소비해 루트 세션 신원을 검증하고, turnId로 중복을 제거한 뒤
 * `task-start`를 보낸다. 실행 복구, 비정상 종료 재생, steer는 트리거 이벤트가 아니며(§2.3) Turn 소유자가
 * 상류에서 보장한다. 하위 작업은 여기의 루트 신원 검증으로 제외하고, 중복 turnId는 폴백으로 걸러낸다. 사용자가 작성하지 않은
 * 입력(다른 Agent의 session send, cron, 백그라운드 작업)도 평소대로 깨우지만 요약 쓰기 자격은 얻지 못한다.
 */
export class MemoryTurnObserverAdapter implements MemoryTurnObserver {
  private readonly seenTurns = new Set<string>();
  /** 일반 입력과 루트 세션 신원 검증을 통과한 Turn. 요약 쓰기를 이에 따라 판정하며 용량은 중복 제거 집합과 같다. */
  private readonly rootInputTurns = new Set<string>();

  constructor(
    private readonly reconciler: Reconciler,
    private readonly source?: SessionMemorySource,
    private readonly diagnostics?: Pick<MemoryDiagnosticRecorder, 'event'>,
  ) {}

  async observeTurnStart(input: {
    readonly sessionId: string;
    readonly turnId: string;
    readonly isOrdinaryInputTurn: boolean;
    readonly isUserAuthoredInput: boolean;
    readonly startedAtMs: number;
  }): Promise<void> {
    if (!input.isOrdinaryInputTurn) {
      this.skipped('non-ordinary-input', input);
      return;
    }

    const key = `${input.sessionId}\0${input.turnId}`;
    if (this.seenTurns.has(key)) {
      this.skipped('duplicate-turn', input);
      return;
    }
    this.seenTurns.add(key);
    this.trimSeenTurns();

    // §5.10 루트 세션 신원 검증: turn_start는 모든 Turn에 발생하므로 하위 작업은 여기에서 제외한다.
    // 신원 읽기 실패는 루트가 아닌 것으로 처리한다. 놓친 깨우기는 다음 루트 Turn이 보충하며 위로 올리지 않는다.
    if (this.source) {
      try {
        const ctx = await this.source.readContext(input.sessionId);
        if (ctx.status !== 'found' || !ctx.rootConversation) {
          this.skipped('non-root-or-missing-session', input);
          return;
        }
      } catch (error) {
        this.diagnostics?.event('turn.source-failed', { input, error });
        return;
      }
    }
    // 요약 쓰기는 사용자 본인이 작성한 입력만 인정한다. 다른 Agent의 session send, cron, 백그라운드 작업은
    // 평소대로 깨우기 흐름을 끝까지 거치지만 rootInputTurns에 들어가지 않으므로, 저장한 note는 요약에 쓰지 않는다.
    if (input.isUserAuthoredInput) {
      this.rootInputTurns.add(key);
      this.trim(this.rootInputTurns);
    }

    const signal: MemoryWakeSignal = {
      kind: 'task-start',
      triggerSessionId: input.sessionId,
      turnId: input.turnId,
      createdBeforeMs: input.startedAtMs,
    };
    try {
      this.reconciler.kick(signal);
    } catch (error) {
      this.diagnostics?.event('turn.wake-failed', { signal, error });
    }
  }

  isRootInputTurn(sessionId: string, turnId: string): boolean {
    return this.rootInputTurns.has(`${sessionId}\0${turnId}`);
  }

  private skipped(reason: string, input: unknown): void {
    this.diagnostics?.event('turn.skipped', { reason, input });
  }

  private trimSeenTurns(): void {
    this.trim(this.seenTurns);
  }

  private trim(set: Set<string>): void {
    while (set.size > MAX_SEEN_TURNS) {
      const oldest = set.values().next().value;
      if (oldest === undefined) return;
      set.delete(oldest);
    }
  }
}
