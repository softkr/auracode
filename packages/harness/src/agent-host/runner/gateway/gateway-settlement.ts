/**
 * 게이트웨이 모드의 마무리: 게이트웨이의 반려 결과에 따라 철회하거나, 고정 답변을 쓰거나, 차단된 한 건만 삭제하고 이번 턴 결과를 낸다.
 * 게이트웨이 모드의 단일 호출 핵심(`gateway-turn.ts`)에서 분리했으며, 로컬 심사 경로는 여기를 쓰지 않는다.
 */
import type {
  ContentReviewOutcome,
  ContentReviewRejection,
  PiTurnRunnerLogger,
} from '@mavis/agent-core/pi-turn-runner';

import type {
  LocalRuntimeTurnRunnerInput,
  LocalRuntimeTurnRunnerResult,
} from '../../execution/executor.js';
import { TurnVisibleTextWatch } from '../observability/turn-visible-text.js';
import { appendSafetyReplacement } from '../output/safety-replacement.js';
import { deriveLocalTurnRuntimeOutcome } from '../turn-outcome.js';
import {
  appendCancelledTurn,
  appendSyntheticCompleted,
  recallAttempt,
  type LocalAgentTurnRunnerResult,
} from '../turn-runner-support.js';
import type { GatewayOutputEventWriter } from './gateway-output-event-writer.js';

export interface GatewayRunnerState {
  /** 이번 턴의 사용자 원문이 수락됨(세션 제목을 이것으로 생성). */
  inputAccepted: boolean;
  activeWriter?: GatewayOutputEventWriter;
  retracted: boolean;
  networkStopped: boolean;
  ptcSafetyStopped: boolean;
  /** 출력이 차단되어 차단된 답변 한 건만 삭제함. */
  replyWithdrawn: boolean;
  /** 이번 턴에는 도중에 끼어든 메시지(사용자 끼어들기 등)가 모델 호출과 함께 들어왔다. */
  steeringJoined: boolean;
  /** 이번 턴에 화면 메시지를 철회한 횟수. 철회 경계마다 고유 순번을 주는 데 쓴다. */
  recallSequence: number;
  /** onRejected에서 단건 철회가 실패함. runTurn이 반환한 뒤 던진다. */
  recallFailure?: { readonly error: unknown };
  approvedPartial?: LocalRuntimeTurnRunnerResult['approvedPartial'];
  retractionVariant?: LocalRuntimeTurnRunnerResult['retractionVariant'];
  finalAttemptEventStart: number;
  /** 이번 턴에서 사용자에게 처음 보인 텍스트 구간. 첫 글자 계측에 쓴다. */
  readonly visibleText: TurnVisibleTextWatch;
  readonly eventIdGenerator: NonNullable<LocalRuntimeTurnRunnerInput['eventIdGenerator']>;
  readonly runtimeSeqGenerator: NonNullable<LocalRuntimeTurnRunnerInput['runtimeSeqGenerator']>;
}

export function createGatewayRunnerState(input: LocalRuntimeTurnRunnerInput): GatewayRunnerState {
  let eventIdentitySequence = 0;
  let runtimeSequence = 0;
  return {
    inputAccepted: false,
    retracted: false,
    networkStopped: false,
    ptcSafetyStopped: false,
    replyWithdrawn: false,
    steeringJoined: false,
    recallSequence: 0,
    finalAttemptEventStart: input.eventWriter.events.length,
    visibleText: new TurnVisibleTextWatch(input.turnTiming !== undefined),
    eventIdGenerator:
      input.eventIdGenerator ??
      ((kind: string) => `evt_${input.turnId}_${kind}_${++eventIdentitySequence}`),
    runtimeSeqGenerator: input.runtimeSeqGenerator ?? (() => ++runtimeSequence),
  };
}

/**
 * 게이트웨이의 반려 결과에 따라 마무리한다. 사용자 중단이 우선이다. 출력 차단(차단 판정이거나 안내 횟수 소진)은 차단된 한 건만 삭제하며,
 * PTC 턴과 비 PTC 턴이 같다. 사용자가 이 기기에서 입력한 턴에서 이 한 건을 거두면 아무것도 남지 않으면 턴 전체 철회로 바꾼다(참고
 * `settleWithdrawnReply`）；
 * 그 밖(입력 차단, 고정 답변)은 이번 턴에 PTC 하위 작업을 실행했으면 PTC 중지 흐름을 그대로 써서 실행 사실을 남기고, 아니면 결과에 따라 턴 전체 철회나 고정 답변으로 간다.
 */
export async function settleGatewayTurn(
  scope: {
    readonly input: LocalRuntimeTurnRunnerInput;
    readonly state: GatewayRunnerState;
    readonly writer: GatewayOutputEventWriter;
    readonly logger?: PiTurnRunnerLogger;
  },
  outcome: ContentReviewOutcome | undefined,
): Promise<void> {
  const { input, state, writer } = scope;
  if (input.signal?.aborted) {
    if (outcome) await recallRejectedMessage(input, state, writer, outcome.assistantMessageId);
    await appendCancelledTurn(input, state);
    return;
  }
  if (!outcome) {
    state.approvedPartial = writer.getApprovedPartial();
    return;
  }
  if (isWithdrawnReply(outcome, writer)) {
    await settleWithdrawnReply(scope, outcome);
    return;
  }
  if (writer.hasPtcChildCalls()) {
    await recallRejectedMessage(input, state, writer, outcome.assistantMessageId);
    state.ptcSafetyStopped = true;
    await settleOutputRetraction(input, state);
    return;
  }
  if (outcome.kind === 'replace' && outcome.suggestion?.trim()) {
    await settleReplacement(input, state, writer, outcome.suggestion);
    return;
  }
  // recall, exhausted, 그리고 고정 답변 텍스트가 없는 replace: 턴 전체 철회.
  await settleOutputRetraction(input, state);
}

/**
 * 게이트웨이가 어떤 답변을 반려했을 때의 처리(agent-core가 반환을 기다림):
 * - `regenerate`: 화면의 이 한 건만 철회하고, agent-core가 이어서 안내 문구와 함께 같은 모델 호출을 다시 보낸다.
 * - 종료형 결과: 이후 프레임(Pi의 종료 상태 프레임 포함)을 버리고 기존 중단 사유로 이번 턴을 끝내며,
 *   runTurn이 반환한 뒤 `settleGatewayTurn`이 결과에 따라 마무리한다.
 * 단건 철회에 실패해도 이번 턴을 끝내고, runTurn이 반환한 뒤 실패를 던진다.
 */
export async function onContentRejected(scope: {
  readonly input: LocalRuntimeTurnRunnerInput;
  readonly state: GatewayRunnerState;
  readonly writer: GatewayOutputEventWriter;
  readonly turnAbort: AbortController;
  readonly observation: { regenerations: number };
  readonly rejection: ContentReviewRejection;
}): Promise<void> {
  const { input, state, writer, turnAbort, observation, rejection } = scope;
  try {
    // 반려된 건 이전의 프레임을 먼저 전달해야 철회 경계가 그 뒤에 놓인다.
    await writer.drain();
    if (rejection.kind === 'regenerate') {
      observation.regenerations += 1;
      await recallRejectedMessage(input, state, writer, rejection.assistantMessageId);
      return;
    }
  } catch (error) {
    state.recallFailure ??= { error };
  }
  writer.block();
  turnAbort.abort('output_safety');
}

/**
 * 출력 차단: 차단된 건의 내용 프레임이 이미 내려갔고, 차단 판정이거나 안내 횟수를 다 썼다. 입력이 차단되면 게이트웨이가 요청을 모델에 넘기지 않아
 * 차단된 건의 프레임이 하나도 없으므로 기존 처리를 따른다. 이 한 건을 철회하기 전에 판단해야 한다.
 */
function isWithdrawnReply(
  outcome: ContentReviewOutcome,
  writer: GatewayOutputEventWriter,
): outcome is ContentReviewOutcome & { readonly assistantMessageId: string } {
  return (
    (outcome.kind === 'recall' || outcome.kind === 'exhausted') &&
    outcome.assistantMessageId !== undefined &&
    writer.hasMessage(outcome.assistantMessageId)
  );
}

/**
 * 출력 차단의 마무리: 차단된 이 건을 거둔 뒤에도 이번 턴에 다른 내용이 있으면 이 건만 거둔다. 사용자가 이 기기에서 입력한 턴에 아무것도 남지 않으면
 * (이번 턴의 첫 모델 호출에서 바로 차단되었거나 앞선 재생성이 모두 거둬짐) 답 없는 사용자 메시지만 남으므로, 입력
 * 차단과 똑같이 턴 전체를 철회한다: 사용자 메시지를 삭제하고 원문을 되돌려 놓으며, 이번 턴에 표시한 내용(차단된 이 건 포함)은 실행기가 reconcile에 따라
 * 함께 거둔다. 턴 전체 철회 전에는 단건 철회를 하지 않는다: rewind를 한 번 더 보내면 화면이 메시지를 한 번 더 가져오는데, 이 가져오기가 턴 전체 삭제보다 늦게 반환되면
 * 화면이 사용자 메시지를 찾지 못해, 원문을 되돌릴 때 첨부 파일이 사라진다.
 */
async function settleWithdrawnReply(
  scope: {
    readonly input: LocalRuntimeTurnRunnerInput;
    readonly state: GatewayRunnerState;
    readonly writer: GatewayOutputEventWriter;
    readonly logger?: PiTurnRunnerLogger;
  },
  outcome: ContentReviewOutcome & { readonly assistantMessageId: string },
): Promise<void> {
  const { input, state, writer } = scope;
  if (!keepsOtherContent(input, state, writer, outcome.assistantMessageId)) {
    await settleOutputRetraction(input, state);
    return;
  }
  await recallRejectedMessage(input, state, writer, outcome.assistantMessageId);
  await settleReplyWithdrawn(input, state, outcome, scope.logger);
}

/**
 * 이 건을 거둔 뒤 이번 턴에 남겨야 할 내용이 있는지 여부. 확실하지 않으면 모두 있다고 보고 이 건만 거둔다:
 * - 사용자가 이 기기에서 입력한 턴이 아님(호스트가 말하지 않은 경우도 포함): 백그라운드 작업 결과, IM 원문, 예약 작업, 하위 세션 작업 설명, 목표 이어 실행
 *   같은 트리거 메시지는 턴 전체를 철회하면 영영 사라지고 입력란에도 되돌릴 수 없다.
 * - 이어 실행한 턴: 이전 실행이 남긴 내용을 여기서는 볼 수 없어, 턴 전체 철회가 그것까지 함께 삭제한다.
 * - 끼어들기가 들어온 턴: 턴 전체 철회는 끼어든 말도 함께 삭제하며 입력란에 되돌릴 수 없다.
 */
function keepsOtherContent(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
  writer: GatewayOutputEventWriter,
  messageId: string,
): boolean {
  if (input.userTypedTurn !== true) return true;
  const continuation = input.startMode !== undefined && input.startMode !== 'prompt';
  return continuation || state.steeringJoined || writer.hasKeptMessageOtherThan(messageId);
}

/** 반려된 이 한 건만 화면에서 철회한다. 내려간 프레임이 없으면(게이트웨이가 상류 응답 전에 반려) 할 일이 없다. */
async function recallRejectedMessage(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
  writer: GatewayOutputEventWriter,
  messageId: string | undefined,
): Promise<void> {
  if (!messageId || !writer.hasMessage(messageId)) return;
  writer.forgetMessage(messageId);
  if (!input.onOutputRecall) {
    throw new Error('Output recall Display retraction is unavailable.');
  }
  state.recallSequence += 1;
  await input.onOutputRecall({
    attempt: state.recallSequence,
    messageIds: [messageId],
    messagesOnly: true,
  });
}

/**
 * 게이트웨이가 고정 답변을 요구: 기존 입력 고정 답변의 쓰기 파이프라인을 그대로 써서, 먼저 이번 턴에 출력한 내용(이번 턴의 첫 모델 호출에서 고정 답변이 되면
 * 반려된 바로 그 건)을 철회하고, 사용자 메시지와 고정 답변을 기록과 화면에 쓴 뒤 completed로 이번 턴을 끝낸다.
 */
async function settleReplacement(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
  writer: GatewayOutputEventWriter,
  text: string,
): Promise<void> {
  state.recallSequence += 1;
  await recallAttempt(input, writer, state.recallSequence);
  if (!(await appendSafetyReplacement(input, text, state))) {
    await appendCancelledTurn(input, state);
  }
}

/**
 * 출력 차단: 화면의 이 건은 이미 거뒀다. 사용자 메시지와 이번 턴의 이전 단계(도구 호출, 도구 결과, 이전 답변)는
 * 모두 남기고 원문을 입력란에 되돌리지 않으며, completed로 이번 턴을 끝내고 reconcile로 화면에 안내를 알린다.
 */
async function settleReplyWithdrawn(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
  outcome: ContentReviewOutcome,
  logger?: PiTurnRunnerLogger,
): Promise<void> {
  logger?.info?.(
    {
      sessionId: input.sessionId,
      turnId: input.turnId,
      reviewOutcome: outcome.kind,
      outputSuppressed: true,
      terminalStatus: 'completed',
    },
    '[content-safety] output review withdrew the reply',
  );
  state.replyWithdrawn = true;
  await appendSyntheticCompleted(input, `local-output-reply-withdrawn-${input.turnId}-status`);
}

async function settleOutputRetraction(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
): Promise<void> {
  state.retracted = true;
  state.retractionVariant = 'content';
  await appendSyntheticCompleted(input, `local-output-retracted-${input.turnId}-status`);
}

export function buildGatewayRunnerResult(
  input: LocalRuntimeTurnRunnerInput,
  state: GatewayRunnerState,
): LocalAgentTurnRunnerResult {
  const events = input.eventWriter.events;
  const outcome = deriveLocalTurnRuntimeOutcome(events);
  const reconcile = deriveReconcile(state, outcome.status);
  const hasRetractionVariant = (state.retracted || state.networkStopped) && state.retractionVariant;
  return {
    events,
    retracted: state.retracted,
    networkStopped: state.networkStopped,
    ...(state.replyWithdrawn ? { replyWithdrawn: true as const } : {}),
    outcome,
    ...(reconcile ? { reconcile } : {}),
    ...(hasRetractionVariant ? { retractionVariant: state.retractionVariant } : {}),
    ...(state.approvedPartial ? { approvedPartial: state.approvedPartial } : {}),
    ...(state.finalAttemptEventStart > 0
      ? { timingEventsStartIndex: state.finalAttemptEventStart }
      : {}),
  };
}

function deriveReconcile(
  state: GatewayRunnerState,
  status: LocalAgentTurnRunnerResult['outcome']['status'],
): LocalRuntimeTurnRunnerResult['reconcile'] {
  if (state.replyWithdrawn) return { kind: 'reply-reconcile' };
  if (state.ptcSafetyStopped) return { kind: 'safety-reconcile', approvedContent: '' };
  if (state.retracted) {
    return {
      kind: 'output-recall',
      source: 'output-review',
      variant: state.retractionVariant ?? 'content',
    };
  }
  if (state.networkStopped) {
    return { kind: 'network-reconcile', approvedContent: state.approvedPartial?.content };
  }
  if (status === 'aborted') {
    return { kind: 'abort-reconcile', approvedContent: state.approvedPartial?.content };
  }
  return undefined;
}
