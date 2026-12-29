import { formatBunnyLink } from '@mavis/shared/bunny-links';
/**
 * Reader: Bunny's main conversation model.
 * Injected: as the event message that wakes a Turn (a delivery of `<task-report>`s when task
 * rounds end; the text of a Bunny schedule), and inside a Turn as the round-budget reminder
 * steered in on the third counted round, or the refusal once the budget is spent.
 * Cache: the event message and a steered reminder are written into canonical history, so later
 * requests read them from the cached prefix; a refusal is the result of the refused call.
 */
import {
  TASK_REPORT_DONE_STATUS,
  TASK_REPORT_FIELDS,
  TASK_REPORT_STOPPED_STATUS,
  TASK_REPORT_USER_STOPPED_STATUS,
  taskReportHeader,
} from './contracts.js';
import { taskReportBlock, wrapSystemReminder } from './initialize.js';

// Task reports (assignment/orchestration/report.service.ts).

/** A final reply up to this size enters a review task's turn whole. */
export const FULL_REPLY_TOKENS = 4_000;
/** Each end of a longer reply's preview. */
export const PREVIEW_EDGE_TOKENS = 800;

/**
 * A final reply up to this size enters the task report whole; a longer one keeps only its
 * opening paragraph, cut to this size, and the full text stays in the task session.
 *
 * Sized on 64 real reports (Oct–Dec 2026): the opening paragraph of a final reply ran 93
 * characters at the median, 219 at p90 and 303 at most, and half the replies were short
 * enough to fit whole. So one opening paragraph is never cut in practice, and what is cut is
 * the long body that cost most of a report — the review reads that from the task session.
 */
export const REPORT_REPLY_TOKENS = 300;

/**
 * When a task delivers no local files, the reply text itself is the result (such as a briefing
 * or lookup answer). Keep up to this size whole in the task report so Bunny does not spend extra
 * `session_messages` turns just to read a text-only result.
 */
export const REPORT_TEXT_ONLY_REPLY_TOKENS = 2_000;

const ROUND_INITIATOR = {
  assigner: 'you (a Turn you dispatched)',
  user: 'the user, in the task session. This does not count as an approval and needs no verification; if the Turn ended normally, the task is already “closed (completed by the user)”',
} as const;

/** One finished round as its report shows it; every text comes escaped. */
export interface TaskReportText {
  readonly title: string;
  /** Absent when the task's space was deleted. */
  readonly spaceName?: string;
  readonly projectName: string;
  readonly sessionId: string;
  readonly initiator: keyof typeof ROUND_INITIATOR;
  readonly markedCompleteByUser?: boolean;
  /** The error of a failed round; absent for one that ended normally. */
  readonly error?: string;
  /**
   * The round was stopped before it finished; it has no result to call done. `user` when the
   * user stopped it, `other` when no user stop was recorded.
   */
  readonly stopped?: 'user' | 'other';
  /**
   * The user's own words for the latest assignment; absent when none were recorded. Kept in
   * the report because a review checks the work against them, and after the main
   * conversation is compacted Bunny may no longer have them; they are usually short.
   */
  readonly userWords?: string;
  readonly criteria: readonly string[];
  /** The final reply, whole or as its opening paragraph and where the rest is. */
  readonly finalReply: readonly string[];
  /**
   * Files the round listed. When `deliverables` or `evidence` is given, these are the files the
   * task left without a role; otherwise they are all the round's files, shown under the old label.
   */
  readonly files: readonly string[];
  /** Files and links the task marked role="deliverable"; listed first. */
  readonly deliverables?: readonly string[];
  /** Files the task marked role="evidence". */
  readonly evidence?: readonly string[];
}

export function renderTaskReport(report: TaskReportText): {
  content: string;
  displayContent: string;
} {
  const field = TASK_REPORT_FIELDS;
  const taskUrl = formatBunnyLink({ kind: 'task', id: report.sessionId });
  const location = report.spaceName ? `${report.spaceName} · ${report.projectName}` : report.projectName;
  const body = taskReportBlock([
    taskReportHeader(report.title, location, report.sessionId),
    `${field.link}${taskUrl}`,
    `${field.initiator}${ROUND_INITIATOR[report.initiator]}`,
    ...(report.markedCompleteByUser
      ? ['The user has already marked this task complete. This report was produced before the task was closed and only syncs the delivered results; no re-check or new dispatch is needed.']
      : []),
    report.error === undefined
      ? `${field.status}${roundStatus(report.stopped)}`
      : `${field.status}Error: ${report.error}`,
    // Quoted line by line, like the task's first message, so no line of the user's words can
    // start a field of its own.
    ...(report.userWords
      ? [field.userWords, ...report.userWords.split('\n').map((line) => `> ${line}`.trimEnd())]
      : []),
    // The task description is not repeated: Bunny wrote it when it dispatched, and it opens the
    // task session for a later read.
    ...(report.criteria.length
      ? [field.criteria, ...report.criteria.map((criterion) => `- ${criterion}`)]
      : []),
    field.finalReply,
    ...report.finalReply,
    ...reportFiles(report),
  ]);
  const reminder = wrapSystemReminder(
    'If you report this task to the user, write the report as the <task_report> section of the system prompt describes, and apply what the user has asked for about reports.',
  );
  return { content: `${body}\n${reminder}`, displayContent: body };
}

/** Grouped by role once the round carries roles; a round without them keeps the single list. */
function reportFiles(report: TaskReportText): string[] {
  const field = TASK_REPORT_FIELDS;
  const list = (label: string, paths: readonly string[] | undefined): string[] =>
    paths?.length ? [label, ...paths.map((path) => `- ${path}`)] : [];
  if (report.deliverables === undefined && report.evidence === undefined) {
    return list(field.files, report.files);
  }
  return [
    ...list(field.deliverables, report.deliverables),
    ...list(field.evidence, report.evidence),
    ...list(field.unlabeled, report.files),
  ];
}

function roundStatus(stopped: TaskReportText['stopped']): string {
  if (stopped === 'user') return TASK_REPORT_USER_STOPPED_STATUS;
  return stopped ? TASK_REPORT_STOPPED_STATUS : TASK_REPORT_DONE_STATUS;
}

/** The line between the head and the tail of a long final reply's preview. */
export function replyOmissionLine(omittedTokens: number): string {
  return `…… (about ${String(omittedTokens)} tokens omitted in the middle) ……`;
}

/**
 * The note after a cut reply: where the full reply is and how to read it, on a Turn with
 * run_code (its `tools.session_messages` child) and on one without (`mcp_invoke`). A review
 * task sees the reply's head and tail (`edges`); a task report keeps its opening paragraph.
 */
export function replyPreviewNote(
  totalTokens: number,
  sessionId: string,
  shown: 'edges' | 'opening' = 'edges',
): string {
  const kept = shown === 'edges' ? 'only a preview of its beginning and end is shown here' : 'only its opening paragraph is shown here; the full text is in the task session';
  return `(The final reply is about ${String(totalTokens)} tokens; ${kept}. To read the full text, use session_id: ${sessionId}. In a Turn that has run_code, call await tools.session_messages(...) inside run_code; in any other Turn, call session_messages through mcp_invoke (tool_name is session_messages). If the reply is too long, read it in parts to the end, following the returned offset. Verify only after reading the full text.)`;
}

/**
 * Why a task's round failed when the app's restart cut it off: its status shows it, and Bunny
 * gets the round back with it as a failed round.
 */
export const ROUND_INTERRUPTED_BY_RESTART = 'this Turn was cut off by an app restart';

/**
 * Why a task's round failed, for a failure the model service reported. A task report and the
 * state block show this instead of the provider's words, so Bunny's context does not fill with
 * long English errors on Turns no user message started. Each reason keeps
 * what Bunny's retry rules need: temporary or not, and whether the user has to act.
 */
export const TASK_ERROR_REASON = {
  refusal: 'the model service refused to process this Turn\'s request (blocked by its safety policy); retrying it unchanged is usually refused again',
  refusalCooldown: 'the model service paused accepting requests after its last refusal; a retry is possible only after a while',
  busy: 'the model service is busy or rate limiting; this is a temporary failure',
  quota: 'the model usage quota is used up; the user has to resolve it',
  auth: 'model service authentication failed; the user has to check their sign-in or model key',
  network: 'the connection to the model service timed out or the network dropped; this is a temporary failure',
  server: 'internal error in the model service; this is a temporary failure',
  tooLong: 'the conversation is too long for the model to continue this Turn',
  outputLimit: 'the model output reached its length limit, so this Turn was not finished',
  notFound: 'the selected model or service was not found',
  badRequest: 'the model service does not accept the format or parameters of this request',
  aborted: 'this Turn was aborted',
} as const;

/** Why a review gave up; the first line of the reason, written for the user. */
export const REVIEW_STOPPED = '검증이 중지됨';

export const REVIEW_FAILURE_CAUSE = {
  restart: '앱 재시작으로 검증이 중단됨',
  timeout: '검증 시간 초과',
  failed: '검증 중 모델이나 서비스에 오류가 발생함',
} as const;

/**
 * Why a dispatched review stopped holding a task's conclusion. Each is one line written for
 * the user, and each is followed by REVIEW_GAVE_UP_WAY_OUT so the way out is always said.
 */
export const VERDICT_REVIEW_GAVE_UP = {
  missing: '검증 작업이 더 이상 존재하지 않음',
  closed: '검증 작업이 이미 닫힘',
  failed: '검증 작업에 오류가 발생해 결론을 내지 못함',
  stopped: '검증 작업이 중지됨, 결론을 내지 못함',
  switchedOff: '검증 대기 기능이 꺼져, 이 작업은 더 이상 검증 결론을 기다리지 않음',
} as const;

/** The same, for a review that ran past its deadline without reporting. */
export function verdictReviewTimedOut(minutes: number): string {
  return `검증 작업이 ${String(minutes)}분 넘게 결론을 내지 않음`;
}

/**
 * The same, for a review that did report and whose verdict no coordinator turn ever read.
 *
 * The verdict is not thrown away and the task is not concluded by it: closing a task takes
 * Bunny's confirmation, and that stays true on this path too. The gate opens so the user is
 * not left waiting behind it, with the verdict kept as the evidence of what the review found.
 */
export function verdictUnreadTimedOut(minutes: number): string {
  return `검증 결론은 저장되었지만 ${String(minutes)}분 넘게 아무도 읽지 않음`;
}

/**
 * What can still happen to a task whose dispatched review gave up; appended to the reason on the
 * same line, on both the report path and the verdict path.
 *
 * Same line on purpose: the task card and the panel row show only the first line of
 * `errorMessage`, so a way out on a line of its own would be stored and never shown.
 *
 * Written for both of its readers, because both act on it. Bunny re-checking the delivered work
 * is the review that was owed — the dispatched one never produced a conclusion — so it may
 * conclude the task from that; the user can still close it from the panel, and either of them
 * can send it more work instead. Kept to one short clause each: it rides on a card line that
 * already leads with why the review failed, and names no tool, because the user reads it
 * verbatim.
 *
 * This used to say only the user could close it, which is what left Bunny reporting a batch as
 * finished while the panel still counted every one of those tasks as waiting.
 */
export const REVIEW_GAVE_UP_WAY_OUT = 'Bunny가 다시 검증해 종결할 수 있고, 사용자가 완료로 표시하거나 재작업을 보낼 수도 있습니다.';

/**
 * The same, for a review the user stopped themselves.
 *
 * Deliberately does not offer Bunny the re-check: the user stopped it, so whether it runs again
 * is theirs to say, and the prompt already tells Bunny not to redo it unasked. Kept as short as
 * the one above, and it rides on the same first line.
 */
export const REVIEW_STOPPED_WAY_OUT = '사용자가 요청해야만 다시 검증하며, 완료로 표시하거나 재작업을 보낼 수도 있습니다.';

export function reviewGaveUp(cause: string, retries: number): string {
  return `${cause}, 자동으로 ${String(retries)}회 재시도했지만 완료하지 못함`;
}

// The round budget and review delivery follow-up (bunny/round-budget.ts).

const TURN_ONLY_REMINDER =
  'This reminder applies only to the current Turn. Do not save or generalize it.';

const FREE_CALLS =
  'Dispatching a task (assignment_create, including calls inside run_code), follow-up dispatch and rework (assignment_send), closing (assignment_summary), send_to_user, creating a matter, and the write commands themselves for memory, the ledger, schedules, settings and context.md do not count as rounds';

export function roundBudgetReminder(rounds: number, blockAt: number | undefined): string {
  const limit = blockAt === undefined ? '' : `From round ${blockAt} on, counted tool calls are refused.`;
  return wrapSystemReminder([
    `Rounds of counted tool calls already used in this Turn's conversation: ${rounds} (counted as in <dispatch>). Under <dispatch>, the next step must be dispatching a task (assignment_create); stop investigating yourself. “One more investigation step and it will be clear” also counts as exceeding the limit. ${FREE_CALLS}. ${limit}`,
    TURN_ONLY_REMINDER,
  ]);
}

export function reviewRoundBudgetReminder(rounds: number, blockAt: number | undefined): string {
  const limit = blockAt === undefined ? '' : `From round ${blockAt} on, counted tool calls are refused.`;
  return wrapSystemReminder([
    `Rounds of counted tool calls already used in this Turn's verification: ${rounds} (counted as in <dispatch>; the limit in <results> is 3 rounds). If verification passed, record the conclusion with assignment_summary and deliver it to the user with send_to_user. If it did not pass or evidence is missing, send it back to the original task with assignment_send (or dispatch a verifier sub-Agent to verify it), and stop checking yourself in the main conversation. ${FREE_CALLS}. ${limit}`,
    TURN_ONLY_REMINDER,
  ]);
}

export function roundBudgetRefusal(rounds: number, blockAt: number): string {
  return `Rounds of counted tool calls already used in this Turn's conversation: ${rounds}. From round ${blockAt} on you can no longer investigate yourself. Dispatch a task (assignment_create), send it back to the original task (assignment_send), close it (assignment_summary), or tell the user the current situation with send_to_user. ${FREE_CALLS}, and this limit does not apply to them.`;
}

/**
 * Asked once when a coordinator Turn concludes a reviewed task (explicitly via
 * `assignment_summary`, or implicitly by leaving an open review to auto-close on finish)
 * without delivering anything through `send_to_user`.
 */
export const REVIEW_CONCLUDED_WITHOUT_DELIVERY_FOLLOW_UP = wrapSystemReminder([
  'In this Turn you have verified and closed a task (or a task you did not send back will be marked done automatically when this Turn ends), but you have not called send_to_user yet, so the user cannot see any conclusion. Send the conclusion to the user with send_to_user. The deliverables of the tasks closed in this Turn are shown with that reply automatically, so do not attach them again; use <deliver-assets> only for files that are not among them and that the user needs. The last message may carry end_turn=true (if context.md is already written, there is no need to write it again). If the task has not passed verification yet, send it back to the original task with assignment_send instead. Only for a purely background event that the user really does not need to know about, end silently by calling send_to_user({ end_turn: true }) (omit content). A new message, an interjection or a questionnaire answer from the user always needs a visible reply.',
  TURN_ONLY_REMINDER,
]);

// A Bunny schedule (bunny/orchestration/schedule-space-label.ts).

/** The line naming the space a schedule belongs to, before the schedule's own text. */
export function scheduleSpacePrefix(spaceName: string): string {
  return `Matter：${spaceName}\n\n`;
}

/** A schedule whose space was deleted names it so instead of by its raw ID. */
export function deletedScheduleSpace(spaceId: string): string {
  return `deleted (${spaceId})`;
}
