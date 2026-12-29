/**
 * 로컬 심사와 게이트웨이 모드 두 runner 경로가 함께 쓰는 보조 함수: Pi 입력 매핑, 종료 상태 이벤트, 부수 이벤트 보고,
 * 철회와 중단 DB 저장. `local-agent-turn-runner.ts`에서 그대로 옮겼으며 동작은 같다.
 */
import {
  agentKindField,
  wakeField,
  type PiEventWriter,
  type RunTurnInput,
  type RunTurnResult,
} from '@mavis/agent-core/pi-turn-runner';
import {
  buildCompletedTerminalStatusEvent,
  buildAbortedTerminalStatusEvent,
} from '@mavis/agent-core/event-bridge';
import type { RuntimeTool } from '@mavis/agent-core/tools';
import { RespDataType } from '@mavis/agent-core/protocol/agent-message';
import { RUNTIME_EVENT_SCHEMA, RuntimeEventStatus, RuntimeEventType } from '@mavis/protocol';

import type {
  LocalRuntimeTurnRunnerInput,
  LocalRuntimeTurnRunnerResult,
  LocalRuntimeTurnToolContext,
} from '../execution/executor.js';
import { turnYieldRunOptions } from '../execution/turn-execution-policy.js';
import { forwardAbortSignals, type ForwardedAbortSignal } from '../turn-yield/abort-forwarding.js';
import { deriveLocalTurnRuntimeOutcome } from './turn-outcome.js';

export interface LocalPiTurnRunner {
  /** PiTurnRunner가 게이트웨이 반려 결과를 반환한다. 로컬 심사 경로는 읽지 않는다. */
  runTurn(input: RunTurnInput<LocalRuntimeTurnToolContext>): Promise<RunTurnResult | void>;
}

export interface LocalAgentTurnRunnerResult extends LocalRuntimeTurnRunnerResult {
  readonly events: LocalRuntimeTurnRunnerInput['eventWriter']['events'];
  readonly retracted: boolean;
  readonly networkStopped: boolean;
  /** 게이트웨이 모드에서 출력이 차단되어 차단된 답변 한 건만 삭제함. true일 때만 나타난다. */
  readonly replyWithdrawn?: true;
  readonly outcome: NonNullable<LocalRuntimeTurnRunnerResult['outcome']>;
}

/** 이벤트 id와 runtime 순번 생성기. 두 경로의 runner 상태가 모두 가지고 있다. */
interface TurnEventIdentity {
  readonly eventIdGenerator: NonNullable<LocalRuntimeTurnRunnerInput['eventIdGenerator']>;
  readonly runtimeSeqGenerator: NonNullable<LocalRuntimeTurnRunnerInput['runtimeSeqGenerator']>;
}

export function missingTurnToolMessage(
  toolName: string,
  childTools: readonly RuntimeTool[] | undefined,
): string | undefined {
  if (!childTools && toolName === 'run_code')
    return 'run_code is disabled for this turn. Use the current native tool catalog.';
  return undefined;
}

export function isTerminalStatus(event: Parameters<PiEventWriter['pushRuntime']>[0]): boolean {
  if (event.type !== RuntimeEventType.SESSION_STATUS) return false;
  const status = event.payload?.status;
  return (
    status === RuntimeEventStatus.COMPLETED ||
    status === RuntimeEventStatus.ABORTED ||
    status === RuntimeEventStatus.FAILED
  );
}

export function withTurnEventReporter(
  context: LocalRuntimeTurnToolContext,
  state: TurnEventIdentity & { readonly activeWriter?: Pick<PiEventWriter, 'appendEvents'> },
): LocalRuntimeTurnToolContext {
  return {
    ...context,
    reporter: {
      nextEventId: state.eventIdGenerator,
      nextRuntimeSeq: state.runtimeSeqGenerator,
      appendEvents: async (events) => {
        // Native side-events must share the attempt writer with Pi so safety buffering
        // cannot deliver a newer runtime sequence before an older buffered event.
        const writer = state.activeWriter;
        if (!writer) throw new Error('Turn event reporter requires an active safety writer.');
        await writer.appendEvents(events);
      },
    },
  };
}

export async function appendCancelledTurn(
  input: LocalRuntimeTurnRunnerInput,
  state: TurnEventIdentity & {
    readonly approvedPartial?: LocalRuntimeTurnRunnerResult['approvedPartial'];
  },
): Promise<void> {
  // Stopped at waiting tool calls: the continuation writes this output under the same Display id.
  if (input.isYieldStopped?.()) return;
  if (deriveLocalTurnRuntimeOutcome(input.eventWriter.events).status === 'aborted') return;
  const partial = state.approvedPartial;
  if (partial?.msgId && partial.content.trim()) {
    // Pi suppresses the final assistant frame on abort. Persist the released text
    // under its streaming identity before the terminal closes Display delivery.
    await input.eventWriter.appendEvents([
      {
        schema: RUNTIME_EVENT_SCHEMA,
        event_id: state.eventIdGenerator('aborted-partial'),
        runtime_seq: state.runtimeSeqGenerator(),
        session_id: input.sessionId,
        turn_id: input.turnId,
        type: RuntimeEventType.STREAM_RESP,
        payload: {
          stream_resp: JSON.stringify({
            type: RespDataType.AgentMessage,
            agent_message: {
              msg_id: partial.msgId,
              role: 'assistant',
              msg_content: partial.content,
              finish_reason: 'aborted',
            },
          }),
        },
      },
    ]);
  }
  await input.eventWriter.appendEvents([
    buildAbortedTerminalStatusEvent({
      sessionId: input.sessionId,
      turnId: input.turnId,
      statusEventId: state.eventIdGenerator('safety-review-aborted'),
    }),
  ]);
}

export async function recallAttempt(
  input: LocalRuntimeTurnRunnerInput,
  safetyWriter: { getAttemptMessageIds(): readonly string[] },
  attempt: number,
): Promise<void> {
  if (!input.onOutputRecall) {
    throw new Error('Output recall Display retraction is unavailable.');
  }
  if (!input.recallOutputAttemptHistory) {
    throw new Error('Output recall canonical history retraction is unavailable.');
  }
  await input.onOutputRecall({ attempt, messageIds: safetyWriter.getAttemptMessageIds() });
  await input.recallOutputAttemptHistory(attempt);
}

export async function appendSyntheticCompleted(
  input: LocalRuntimeTurnRunnerInput,
  statusEventId: string,
): Promise<void> {
  await input.eventWriter.appendEvents([
    buildCompletedTerminalStatusEvent({
      sessionId: input.sessionId,
      turnId: input.turnId,
      statusEventId,
    }),
  ]);
}

export function requireToolContext(input: LocalRuntimeTurnRunnerInput): LocalRuntimeTurnToolContext {
  if (!input.toolContext) {
    throw new Error('LocalAgentTurnRunner requires a v2 LocalRuntimeTurnToolContext.');
  }
  return input.toolContext;
}

export function toPiRunTurnInput(
  input: LocalRuntimeTurnRunnerInput,
): Omit<RunTurnInput<LocalRuntimeTurnToolContext>, 'eventWriter' | 'toolConfig'> {
  return {
    ...toPiCoreInput(input),
    ...toPiControlInput(input),
    ...(input.toolCallContent ? { toolCallContent: input.toolCallContent } : {}),
  };
}

function llmPreemptionField(
  llmPreemption: LocalRuntimeTurnRunnerInput['llmPreemption'],
): Pick<RunTurnInput<LocalRuntimeTurnToolContext>, 'llmPreemption'> {
  return llmPreemption ? { llmPreemption } : {};
}

function toPiCoreInput(
  input: LocalRuntimeTurnRunnerInput,
): Omit<
  RunTurnInput<LocalRuntimeTurnToolContext>,
  | 'eventWriter'
  | 'toolConfig'
  | 'eventIdGenerator'
  | 'runtimeSeqGenerator'
  | 'getSteeringMessages'
  | 'shouldStopAfterSteering'
  | 'shouldStopAfterTurn'
  | 'isWorkClosed'
  | 'tryBeginClose'
  | 'unexpectedToolCallFallback'
> {
  return {
    sessionId: input.sessionId,
    turnId: input.turnId,
    workspaceDir: input.workspaceDir,
    systemPrompt: input.systemPrompt,
    userMessage: input.userMessage,
    ...(input.beforeUserMessages ? { beforeUserMessages: input.beforeUserMessages } : {}),
    ...(input.startMode ? { startMode: input.startMode } : {}),
    llm: input.llm,
    ...(input.history ? { history: input.history } : {}),
    ...(input.signal ? { signal: input.signal } : {}),
    ...(input.hooks ? { hooks: input.hooks } : {}),
    ...(input.llmRetry ? { llmRetry: input.llmRetry } : {}),
    ...llmPreemptionField(input.llmPreemption),
    ...(input.captureToolTiming !== undefined
      ? { captureToolTiming: input.captureToolTiming }
      : {}),
    ...(input.includeDetailedUsage === true ? { includeDetailedUsage: true } : {}),
    ...(input.caller ? { caller: input.caller } : {}),
    ...agentKindField(input.agentKind),
    ...wakeField(input.wake),
  };
}

function toPiControlInput(
  input: LocalRuntimeTurnRunnerInput,
): Pick<
  RunTurnInput<LocalRuntimeTurnToolContext>,
  | 'eventIdGenerator'
  | 'runtimeSeqGenerator'
  | 'getSteeringMessages'
  | 'shouldStopAfterSteering'
  | 'shouldStopAfterTurn'
  | 'isWorkClosed'
  | 'tryBeginClose'
  | 'unexpectedToolCallFallback'
  | 'isYieldStopped'
  | 'resumeAssistantMessageId'
> {
  return {
    ...turnYieldRunOptions(input),
    ...(input.eventIdGenerator ? { eventIdGenerator: input.eventIdGenerator } : {}),
    ...(input.runtimeSeqGenerator ? { runtimeSeqGenerator: input.runtimeSeqGenerator } : {}),
    ...(input.getSteeringMessages ? { getSteeringMessages: input.getSteeringMessages } : {}),
    ...(input.shouldStopAfterSteering
      ? { shouldStopAfterSteering: input.shouldStopAfterSteering }
      : {}),
    ...(input.shouldStopAfterTurn ? { shouldStopAfterTurn: input.shouldStopAfterTurn } : {}),
    ...(input.isWorkClosed ? { isWorkClosed: input.isWorkClosed } : {}),
    ...(input.tryBeginClose ? { tryBeginClose: input.tryBeginClose } : {}),
    ...(input.unexpectedToolCallFallback
      ? { unexpectedToolCallFallback: input.unexpectedToolCallFallback }
      : {}),
  };
}

/**
 * Aborts with the first of `signals` that aborts. The caller calls `release`
 * once it is done with the signal, so no listener stays on the Turn signal
 * after the attempt that needed it.
 */
export function combineAbortSignals(
  ...signals: readonly (AbortSignal | undefined)[]
): ForwardedAbortSignal {
  return forwardAbortSignals(signals);
}
