/**
 * `PiTurnRunner` — assemble pi-coding-agent's runtime for a single turn
 * and bridge its event stream into canonical `RuntimeEvent`s.
 *
 * `PiTurnRunner` is reusable across sessions, but every call to
 * {@link runTurn} constructs a fresh Agent, EventBridge, event queue and
 * history cursor. Per-turn state stays inside the turn object created by
 * `newTurn(...)`; the class only owns process-level defaults.
 *
 * @see packages/agent-core/ARCHITECTURE.md
 */

import type { AgentEvent } from '@earendil-works/pi-agent-core';
import type { MetricsClient } from '@mavis/shared/metrics-proxy';
import type { TurnTerminationReason } from '../event-bridge/types.js';
import { newAgent, runAgent } from './agent.js';
import { defaultMessageIdAllocator, defaultNowMs, noopLogger } from './defaults.js';
import { emitRunning, emitTerminal, subscribeEvents } from './events.js';
import { newHistory } from './history.js';
import { setLLMHook, wrapStreamFnWithTimeout } from './llm.js';
import {
  newPiTurnMetrics,
  type PiTurnMetrics,
  type PiLLMRequestFailureHook,
  type PiLLMRequestObserver,
} from './metrics.js';
import { _computeFailureTerminationReasonForTest } from './terminal.js';
import { turnConversation } from './turn-conversation.js';
import {
  newTurn,
  type LlmCaptureAgentEventSource,
  type LlmCaptureRecorder,
  type messageIDAllocator,
} from './turn.js';
import { setToolHooks } from './tools.js';
import { createPtcToolExecutor } from './ptc-tool-executor.js';
import type { PtcToolExecutor, ToolExecutionContext } from '../tools/index.js';
import type { ToolContextSizeEstimator } from './tool-context-size.js';
import {
  isRunYieldAbort,
  type PiTurnRunnerLogger,
  type RunTurnInput as PiRunTurnInput,
  type RunTurnResult,
} from './types.js';

export { LLM_REQUEST_TIMEOUT_MS } from './defaults.js';
export { _computeFailureTerminationReasonForTest, wrapStreamFnWithTimeout };

/** Optional message-id allocator (defaults to `crypto.randomUUID()`). */
export interface PiMessageIdAllocator extends messageIDAllocator {
  /**
   * Allocate a globally-unique assistant `message_id` for the supplied
   * turn. Callers that route through archon_server's `BeginAssistantMessage`
   * RPC can return its assigned id; local callers can use a UUID.
   */
  allocateAssistantMessageId(sessionId: string, turnId: string): Promise<string>;
}

export interface PiTurnRunnerOptions {
  messageIdAllocator?: PiMessageIdAllocator;
  nowMs?: () => number;
  metricsClient?: MetricsClient;
  logger?: PiTurnRunnerLogger;
  toolContextSizeEstimator?: ToolContextSizeEstimator;
  /**
   * 선택적 호스트 콜백. LLM provider 물리 요청 실패가 확인될 때마다 호출되며 사용자 취소는 제외한다.
   * 호스트는 이를 이용해 별도 경로로 오류 로그를 보고한다. agent-core는 실패를 분류하고 원본 오류를 넘기기만 한다.
   * 자세한 내용은 {@link PiLLMRequestFailureHook} 참고.
   */
  onLLMRequestFailure?: PiLLMRequestFailureHook;
  /** Optional host-owned observer for each physical LLM request lifecycle. */
  observeLLMRequest?: PiLLMRequestObserver;
  /**
   * The host reports Pi metrics with the Desktop metric registry
   * (packages/shared/src/local-runtime-logging/metric-registry.ts): busy time
   * instead of the active-turn gauge, `route` on the request metrics, the
   * first-output, preparation, response-header and transport metrics, and
   * local resource error kinds. Omitted (the cloud runtime), the runner keeps
   * the Pi metrics it shipped before the registry.
   */
  registryMetrics?: boolean;
  /**
   * 선택적 per-turn LLM context capture recorder 팩토리. provider
   * 컨텍스트를 관측해야 하는 호스트(개발 중 desktop Inspector)만 주입한다. 생략하면 turn 조립은 주입 전과
   * 완전히 같고 capture 코드는 요청 경로에 나타나지 않는다.
   *
   * metrics recorder처럼 turn마다 만든다: capture 상태는 turn 간에 재사용할 수 없다.
   */
  llmCaptureFactory?: (input: {
    readonly sessionId: string;
    readonly turnId: string;
  }) => LlmCaptureRecorder | undefined;
}

/**
 * Pi assembly layer. Runtime adapters construct one instance and call
 * {@link runTurn} for every LLM turn.
 */
export class PiTurnRunner {
  private readonly messageIdAllocator: PiMessageIdAllocator;
  private readonly now: () => number;
  private readonly logger: Required<PiTurnRunnerLogger>;
  private readonly metrics: PiTurnMetrics;
  private readonly toolContextSizeEstimator?: ToolContextSizeEstimator;
  private readonly llmCaptureFactory?: PiTurnRunnerOptions['llmCaptureFactory'];
  readonly metricsClient?: MetricsClient;

  constructor(options: PiTurnRunnerOptions = {}) {
    this.messageIdAllocator = options.messageIdAllocator ?? defaultMessageIdAllocator;
    this.now = options.nowMs ?? defaultNowMs;
    this.metricsClient = options.metricsClient;
    this.metrics = newPiTurnMetrics(
      options.metricsClient,
      this.now,
      options.onLLMRequestFailure,
      options.observeLLMRequest,
      options.registryMetrics,
    );
    this.logger = { ...noopLogger, ...(options.logger ?? {}) };
    this.toolContextSizeEstimator = options.toolContextSizeEstimator;
    this.llmCaptureFactory = options.llmCaptureFactory;
  }

  /**
   * Run a single LLM turn end-to-end:
   * - build tools and Agent
   * - bridge pi AgentEvents into RuntimeEvents
   * - notify history hooks as pi state changes
   * - emit the terminal session.status frame
   *
   * 반환값은 이번 턴이 게이트웨이 content_error로 끝났을 때만 `contentReview` 결과를 담고, 그 외에는 빈 객체다.
   */
  async runTurn<TCtx extends ToolExecutionContext = ToolExecutionContext>(
    input: PiRunTurnInput<TCtx>,
  ): Promise<RunTurnResult> {
    // Metrics recorder spans the whole turn; `finish` runs in the outer
    // `finally` so turn totals and busy time stay balanced on every exit path
    // (completed / failed / aborted / thrown). `termination` staying
    // undefined means runTurn threw before reaching a terminal frame.
    const recorder = this.metrics.beginTurn(
      input.caller,
      input.llm.model,
      {
        sessionId: input.sessionId,
        turnId: input.turnId,
        logger: this.logger,
        ...(this.toolContextSizeEstimator ? { estimator: this.toolContextSizeEstimator } : {}),
      },
      {
        route: input.llm.route,
        timing: input.turnTiming,
        agentKind: input.agentKind,
        wake: input.wake,
        conversation: turnConversation(input.history),
        visibleText: input.turnVisibleText,
        // A run stopped at its tail settles as aborted; only the abort reason tells it yielded.
        isYielded: () => input.isYieldStopped?.() === true || isRunYieldAbort(input.signal?.reason),
      },
    );
    let termination: TurnTerminationReason | undefined;
    let thrown: unknown;
    let llmCapture: LlmCaptureRecorder | undefined;
    let unsubscribeCaptureRelay: (() => void) | undefined;
    // Set only when an Inspector capture recorder exists for this Turn.
    let relayToCapture: ((event: AgentEvent) => void) | undefined;
    let ptcExecutor: PtcToolExecutor | undefined;
    // Takes the abort forwarding off the caller's signal: it closes over the Agent and, through it, the whole Turn.
    let detachAbort: (() => void) | undefined;
    try {
      // 1단계 —— 단일 turn의 상태를 구성한다. `newTurn`은 model config를 해석하고
      // turn 간에 재사용할 수 없는 모든 객체를 만든다: tool 목록, 조합된 streamFn, EventBridge
      // (AgentEvent를 RuntimeEvent로 번역), per-turn event-id / seq
      // 카운터. PiTurnRunner 인스턴스 자체는 프로세스 수준 기본값만 가진다.
      llmCapture = this.llmCaptureFactory?.({
        sessionId: input.sessionId,
        turnId: input.turnId,
      });
      const turn = newTurn(input, {
        allocator: this.messageIdAllocator,
        nowMs: this.now,
        logger: this.logger,
        metrics: recorder,
        ...(llmCapture ? { llmCapture } : {}),
      });

      // 2단계 —— turn이 running에 들어갔음을 알린다. 첫 `session.status`
      // RuntimeEvent 프레임을 써서, LLM / tool 출력이 도착하기 전에 구독자가 turn 시작을 볼 수 있게 한다.
      await emitRunning(turn);
      recorder.markRunning();

      // 3단계 —— pi Agent를 구성하고(system prompt, model, tools, 과거 메시지 주입),
      // `agent.state.messages`를 onHistoryChanged hook에 어디까지 알렸는지
      // 기록하는 history cursor를 만든다.
      const agent = newAgent(turn);
      if (llmCapture) {
        type CaptureListener = Parameters<LlmCaptureAgentEventSource['subscribe']>[0];
        const captureListeners = new Set<CaptureListener>();
        relayToCapture = (event) => {
          for (const listener of captureListeners) {
            try {
              listener(event);
            } catch {
              // Capture observation is best-effort and cannot affect Agent delivery.
            }
          }
        };
        unsubscribeCaptureRelay = agent.subscribe(relayToCapture);
        llmCapture.observeAgentEvents({
          subscribe(listener) {
            captureListeners.add(listener);
            return () => captureListeners.delete(listener);
          },
        });
      }
      recorder.observeAgent(agent, input.toolConfig.tools);
      const history = newHistory(turn, agent);

      // 4단계 —— Agent에 hook을 설치한다. tool hook은 tool 실행 전후를 감싸고, LLM hook은
      // 모델 호출마다 감싸며 compaction / 메시지 재작성을 history cursor를 통해 되돌려 넣는다.
      setToolHooks(agent, turn);
      setLLMHook(agent, turn, history);

      // 5단계 —— Agent의 이벤트 스트림을 구독한다. pi의 병렬 tool call은 서로 다른 promise
      // 분기에서 끝날 수 있으므로 `subscribeEvents`가 모든 AgentEvent를 하나의 직렬 큐로 모은다:
      // bridge로 이벤트를 번역하고, 나온 RuntimeEvent를 writer에 flush하고, message /
      // tool 경계에서 history.flushTail()을 구동하고, onStepEnd hook을 실행한다. 단일 큐 덕분에
      // RuntimeEvent 순서가 이전 단일체 runner와 완전히 같다. 뒤의 `events.drain()`이
      // 기다리는 것이 바로 이 큐다.
      const events = subscribeEvents(agent, turn, history, this.now);
      ptcExecutor = createPtcToolExecutor({
        agent,
        turn,
        emit: events.dispatch,
        nowMs: this.now,
        // PTC child events go through the serialized dispatch, not
        // agent.subscribe, so the capture relay needs them separately.
        ...(relayToCapture ? { observeChildLifecycle: relayToCapture } : {}),
        // Host hook over the child display copy only; the program's own value
        // and the model-visible result never pass through it.
        ...(input.toolConfig.context.shapePtcChildDisplayResult
          ? { shapePtcChildDisplayResult: input.toolConfig.context.shapePtcChildDisplayResult }
          : {}),
      });
      input.toolConfig.context.ptcExecutor = ptcExecutor;

      // 6단계 —— 취소 로직을 연결한다. caller의 signal이 이미 aborted이면 Agent를 아예 시작하지
      // 않는다: 바로 구독을 해제하고, 큐에 들어온 이벤트를 drain한 뒤 `aborted` 종료 프레임을 보낸다. 그렇지 않으면
      // 이후의 abort를 `agent.abort()`로 전달해 `runAgent`가 빨리 수렴하게 한다.
      if (input.signal) {
        if (input.signal.aborted) {
          events.unsubscribe();
          await events.drain();
          termination = { kind: 'aborted' };
          // A yielded run leaves no terminal frame; the resuming run owns it.
          if (input.isYieldStopped?.() !== true) await emitTerminal(turn, termination);
          return {};
        }
        const signal = input.signal;
        const onAbort = (): void => {
          agent.abort();
        };
        signal.addEventListener('abort', onAbort, { once: true });
        detachAbort = () => signal.removeEventListener('abort', onAbort);
      }

      // 7단계 —— turn을 구동한다. `runAgent`는 user message로 Agent를 prompt하거나 기존
      // history에서 네이티브 continue하고 idle을 기다린다.
      // abort / error일 때만 undefined가 아닌 TurnTerminationReason을 반환하고, 정상 완료하면
      // undefined를 반환한다. 오류 여부와 관계없이 `finally`에서 unsubscribe해 listener가
      // 반드시 해제되게 한다.
      let reason: Awaited<ReturnType<typeof runAgent>>;
      const unbindPreemption = input.llmPreemption?.bind({
        preempt: () => (turn.preemption.active?.preempt() ? 'preempted' : 'not-streaming'),
      });
      try {
        reason = await runAgent(agent, turn, events.convergeAtIdle, events.dispatch);
      } finally {
        unbindPreemption?.();
        events.unsubscribe();
      }

      // 8단계 —— Agent가 더 이상 이벤트를 내지 않으면 마무리한다:
      //   a) drain() —— 직렬 이벤트 큐가 완전히 flush될 때까지 기다린다.
      //   b) flushTail() —— 마지막으로 history를 한 번 더 훑어, pi가 추가했지만 짝이 되는
      //      message_end / tool_execution_end 콜백이 없는 메시지를 잡아낸다.
      //   c) emitTerminal() —— 최종 `session.status` 프레임을 쓴다. `runAgent`가
      //      abort / error reason을 반환하지 않으면 기본적으로 `completed`로 처리한다.
      await events.drain();
      await history.flushTail();
      if (input.isYieldStopped?.() === true) {
        // A yielded run leaves no terminal frame; the resuming run owns it.
        termination = { kind: 'aborted' };
        return {};
      }
      termination = reason ?? events.forcedTermination() ?? { kind: 'completed' };
      await emitTerminal(turn, termination);
      const contentReview = turn.contentReview.outcome;
      return contentReview ? { contentReview } : {};
    } catch (error) {
      thrown = error;
      throw error;
    } finally {
      detachAbort?.();
      if (input.toolConfig.context.ptcExecutor === ptcExecutor) {
        delete input.toolConfig.context.ptcExecutor;
      }
      unsubscribeCaptureRelay?.();
      unsubscribeCaptureRelay = undefined;
      if (llmCapture?.drain) {
        try {
          await llmCapture.drain();
        } catch (error) {
          this.logger.warn(
            { error, sessionId: input.sessionId, turnId: input.turnId },
            'LLM capture drain failed',
          );
        }
      }
      await recorder.settle();
      recorder.finish(termination, input.signal?.reason, thrown);
    }
  }
}
