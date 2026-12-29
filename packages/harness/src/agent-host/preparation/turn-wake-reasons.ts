import { isSelfReminderId } from '@mavis/shared/cron-purpose';
import { isLocallyOriginatedUserSource } from '@mavis/shared/local-user-input';
import { isOrdinaryQuestionnaireResponseOrigin } from '@mavis/shared/questionnaire';

import { parseBackgroundTaskDeliveryOrigin, parsePeerSessionOrigin } from '../contracts.js';
import { WAKE_LINE_PREFIX } from '../execution/turn-state-layer/state-delta-message.js';
import type {
  AgentHostExecutionRequest,
  AgentHostQueuedUserInput,
  AgentHostTurnProvenance,
  TurnWakeReason,
} from './contracts.js';

export type { TurnWakeReason } from './contracts.js';

/** Rendering order of the `<wake reasons>` list. */
const WAKE_REASON_ORDER: readonly TurnWakeReason[] = [
  'user',
  'user_answer',
  'task_report',
  'cron',
  'self_reminder',
  'background_task',
  'peer',
];

/** System events a Turn may end on without saying anything. */
const SILENCEABLE_WAKE_REASONS: ReadonlySet<TurnWakeReason> = new Set([
  'task_report',
  'cron',
  'self_reminder',
  'background_task',
  'peer',
]);

/** Hidden canonical message that carries a `<wake>` line before steered user input. */
export const WAKE_LINE_CUSTOM_TYPE = 'wake_reasons';

interface WakeInput {
  readonly provenance: Pick<AgentHostTurnProvenance, 'source' | 'sourceContext'>;
  /** Input-level origin, used when the provenance carries none. */
  readonly origin?: unknown;
}

/** The reason one delivered input stands for, or undefined for an unknown producer. */
export function resolveInputWakeReason(input: WakeInput): TurnWakeReason | undefined {
  const { source } = input.provenance;
  const origin = input.provenance.sourceContext?.['origin'] ?? input.origin;
  const fromOrigin = originWakeReason(source, origin);
  if (fromOrigin) return fromOrigin;
  if (isUserSource(source)) return 'user';
  switch (source) {
    case 'questionnaire':
      return 'user_answer';
    case 'cron':
      return isSelfReminderId(readString(input.provenance.sourceContext?.['cronId']))
        ? 'self_reminder'
        : 'cron';
    case 'background-task':
      return 'background_task';
    // Another session's `mavis session send`.
    case 'communication':
      return 'peer';
    default:
      return undefined;
  }
}

/**
 * Wake reasons of a Turn from its starting batch. An immediate-send batch is
 * judged member by member (its own provenance is the merged envelope); merged
 * `queuedMessages` companions count as user input unless their origin says
 * otherwise.
 */
export function resolveTurnWakeReasons(
  request: Pick<AgentHostExecutionRequest, 'provenance' | 'immediateSendBatch' | 'input'>,
): readonly TurnWakeReason[] {
  const members = request.immediateSendBatch?.members ?? [];
  const reasons: (TurnWakeReason | undefined)[] =
    members.length > 0
      ? members.map((member) => resolveInputWakeReason({ provenance: member.provenance }))
      : [
          resolveInputWakeReason({
            // Direct test seams may omit provenance.
            provenance: request.provenance ?? { source: '' },
            origin: request.input?.origin,
          }),
        ];
  for (const companion of request.input?.queuedMessages ?? []) {
    reasons.push(companionWakeReason(companion));
  }
  return orderWakeReasons(reasons);
}

/**
 * Sources a person starts in a client that wake no user reason: an edited and
 * resent message, a Mini App action, `/review`. Only the `wake` metrics
 * label reads them. `USER_TYPED_SOURCES` of Bunny's round status
 * (assignment/orchestration/status.service.ts) lists api,
 * conversation-mutation and miniapp; the label takes api together with IM
 * and questionnaire answers through their wake reasons instead, and adds
 * code_review.
 */
const CLIENT_STARTED_SOURCES: ReadonlySet<string> = new Set([
  'conversation-mutation',
  'miniapp',
  'code_review',
]);

/**
 * The `wake` label of a Turn's first-output metrics: `user` when a person
 * started any input of its starting batch in a client, `system` otherwise.
 * An input counts when its wake reason is user or user_answer (composer, TUI,
 * ACP, IM, questionnaire answers; queued companions by their origin) or its
 * source is one of {@link CLIENT_STARTED_SOURCES}. Bunny's wake line and
 * silence keep reading {@link resolveTurnWakeReasons}.
 */
export function resolveTurnWakeLabel(
  request: Pick<AgentHostExecutionRequest, 'provenance' | 'immediateSendBatch' | 'input'>,
): 'user' | 'system' {
  const starters = startingInputs(request);
  const clientStarted =
    starters.some(
      (input) =>
        isUserSourcedWakeReason(resolveInputWakeReason(input)) ||
        CLIENT_STARTED_SOURCES.has(input.provenance.source),
    ) ||
    (request.input?.queuedMessages ?? []).some((companion) =>
      isUserSourcedWakeReason(companionWakeReason(companion)),
    );
  return clientStarted ? 'user' : 'system';
}

/**
 * 이번 턴의 트리거 입력이 모두 사용자가 이 기기에서 준 것인지 여부: 이 기기에서 입력한 글 또는 설문 답변. 턴 전체 철회는 이 두 가지만 되돌려 놓을 수 있다
 * (입력한 글은 입력란으로, 설문은 다시 열림). 게이트웨이 모드에서 출력이 반려되어 거두고 나면 아무것도 남지 않을 때 턴 전체를 철회할 수 있는지 이것으로 정한다.
 * 즉시 전송 묶음은 구성원 하나하나를, 병합된 queued 동료는 한 건씩 판단하며 하나라도 아니면 인정하지 않는다: 출처를 알 수 없는 입력(목표의
 * 첫 턴과 이어 실행 등), IM, 예약 작업, 백그라운드 작업, 세션 간 메시지는 모두 해당하지 않는다.
 */
export function isUserTypedTurn(
  request: Pick<AgentHostExecutionRequest, 'provenance' | 'immediateSendBatch' | 'input'>,
): boolean {
  if (request.input?.channelContext) return false;
  return (
    startingInputs(request).every((input) =>
      isTypedHere(resolveInputWakeReason(input), input.provenance.source),
    ) &&
    (request.input?.queuedMessages ?? []).every(
      (companion) =>
        !companion.channelContext && isUserSourcedWakeReason(companionWakeReason(companion)),
    )
  );
}

/** 설문 답변은 설문이 다시 열리면서 되돌아간다. 입력한 글은 출처가 이 기기 입력일 때만 입력란에 되돌릴 수 있다(철회 시 원문을 되돌리는 것과 같은 규칙). */
function isTypedHere(reason: TurnWakeReason | undefined, source: string): boolean {
  return reason === 'user_answer' || (reason === 'user' && isLocallyOriginatedUserSource(source));
}

/** 이번 턴 시작 묶음의 입력: 즉시 전송 묶음이면 구성원별, 아니면 요청 자체. */
function startingInputs(
  request: Pick<AgentHostExecutionRequest, 'provenance' | 'immediateSendBatch' | 'input'>,
): WakeInput[] {
  const members = request.immediateSendBatch?.members ?? [];
  return members.length > 0
    ? members.map((member) => ({ provenance: member.provenance }))
    : [{ provenance: request.provenance ?? { source: '' }, origin: request.input?.origin }];
}

/** True for input the person gave: a typed or steered message, or a questionnaire answer. */
export function isUserSourcedWakeReason(reason: TurnWakeReason | undefined): boolean {
  return reason === 'user' || reason === 'user_answer';
}

/** Spec 5.1 condition 1 (and 2, since the starting batch feeds the reasons). */
export function wakeReasonsAllowSilence(reasons: readonly TurnWakeReason[]): boolean {
  return reasons.length > 0 && reasons.every((reason) => SILENCEABLE_WAKE_REASONS.has(reason));
}

/**
 * A silent Turn: woken only by system events, never consumed user input,
 * finished normally and showed the user no text. Its finish event carries
 * `silent: true` so clients neither notify nor mark it unread.
 */
export function isSilentTurn(input: {
  readonly wakeReasons: readonly TurnWakeReason[] | undefined;
  readonly consumedUserInput: boolean;
  readonly status: 'completed' | 'failed' | 'aborted';
  readonly visibleText: boolean;
}): boolean {
  return (
    input.status === 'completed' &&
    !input.consumedUserInput &&
    !input.visibleText &&
    input.wakeReasons !== undefined &&
    wakeReasonsAllowSilence(input.wakeReasons)
  );
}

export function renderWakeLine(reasons: readonly TurnWakeReason[]): string {
  return `${WAKE_LINE_PREFIX}${orderWakeReasons(reasons).join(' ')}" />`;
}

/** Hidden, history-persisted `<wake>` line written right before a steered user message. */
export function createWakeLineMessage(reasons: readonly TurnWakeReason[], timestamp: number) {
  return {
    role: 'custom' as const,
    customType: WAKE_LINE_CUSTOM_TYPE,
    content: renderWakeLine(reasons),
    display: false as const,
    timestamp,
  };
}

function orderWakeReasons(reasons: readonly (TurnWakeReason | undefined)[]): TurnWakeReason[] {
  const present = new Set(reasons);
  return WAKE_REASON_ORDER.filter((reason) => present.has(reason));
}

/**
 * Origins are written by the runtime's own producers; each is trusted only
 * with the source that producer uses, so a forged origin on another source
 * cannot turn a user message into a silent system wake.
 */
function originWakeReason(source: string, origin: unknown): TurnWakeReason | undefined {
  if (!isRecord(origin)) return undefined;
  return ORIGIN_WAKE_RULES.find((rule) => rule.sources.has(source) && rule.matches(origin))?.reason;
}

const ORIGIN_WAKE_RULES: readonly {
  readonly reason: TurnWakeReason;
  readonly sources: ReadonlySet<string>;
  readonly matches: (origin: Readonly<Record<string, unknown>>) => boolean;
}[] = [
  {
    reason: 'task_report',
    sources: new Set(['communication']),
    matches: (origin) => 'assignmentReport' in origin,
  },
  {
    reason: 'peer',
    sources: new Set(['communication']),
    matches: (origin) => parsePeerSessionOrigin(origin) !== undefined,
  },
  // A questionnaire answer requeued after its Turn closed comes back as `api`.
  {
    reason: 'user_answer',
    sources: new Set(['api', 'questionnaire']),
    matches: isOrdinaryQuestionnaireResponseOrigin,
  },
];

function companionWakeReason(companion: AgentHostQueuedUserInput): TurnWakeReason {
  const origin = companion.origin as unknown;
  if (parseBackgroundTaskDeliveryOrigin(origin)) return 'background_task';
  if (parsePeerSessionOrigin(origin)) return 'peer';
  if (isOrdinaryQuestionnaireResponseOrigin(origin)) return 'user_answer';
  return 'user';
}

/** Composer and IM input; code review, Mini App and Goal Turns are their own producers. */
function isUserSource(source: string): boolean {
  return (
    source === 'api' ||
    source === 'user' ||
    source === 'chat' ||
    source === 'channel' ||
    source.startsWith('channel:')
  );
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
