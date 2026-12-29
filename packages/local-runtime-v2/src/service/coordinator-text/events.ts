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
  assigner: '당신이 배정한 턴',
  user: '사용자가 작업 세션에서 시작한 턴. 승인으로 치지 않으며 검증할 필요가 없음. 정상적으로 종료된 경우 작업은 이미 “사용자 완료”로 닫힘',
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
      ? ['사용자가 이미 완료로 표시했습니다. 이것은 종결되기 전에 나온 회신으로 전달 결과만 동기화하며, 재검토하거나 다시 배정할 필요가 없습니다.']
      : []),
    report.error === undefined
      ? `${field.status}${roundStatus(report.stopped)}`
      : `${field.status}오류: ${report.error}`,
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
    '이 작업을 사용자에게 보고하려면 시스템 프롬프트의 <task_report> 절에 따라 쓰고, 사용자가 보고에 대해 요구했던 사항을 반영하세요.',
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
  return `……(중간 약 ${String(omittedTokens)} token 생략)……`;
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
  const kept = shown === 'edges' ? '여기에는 앞부분과 끝부분의 미리보기만 있습니다' : '여기에는 첫 단락만 있고 전문은 작업 세션에 있습니다';
  return `(최종 답변은 약 ${String(totalTokens)} token입니다. ${kept}. 전문을 읽을 때는 session_id: ${sessionId}을(를) 쓰세요. run_code가 있는 턴은 run_code 안에서 await tools.session_messages(...)로, 그 밖의 턴은 mcp_invoke로 session_messages를 호출해 읽으세요(tool_name에는 session_messages를 씀). 답변이 너무 길면 반환된 offset에 따라 끝까지 나누어 읽으세요. 전문을 다 읽은 뒤에 검증하세요.)`;
}

/**
 * Why a task's round failed when the app's restart cut it off: its status shows it, and Bunny
 * gets the round back with it as a failed round.
 */
export const ROUND_INTERRUPTED_BY_RESTART = '앱 재시작으로 이 턴이 중단됨';

/**
 * Why a task's round failed, for a failure the model service reported. A task report and the
 * state block show this instead of the provider's words, so Bunny's context does not fill with
 * long English errors on Turns no user message started. Each reason keeps
 * what Bunny's retry rules need: temporary or not, and whether the user has to act.
 */
export const TASK_ERROR_REASON = {
  refusal: '모델 서비스가 이 턴의 요청 처리를 거부함(안전 정책 차단). 그대로 다시 시도해도 보통 또 거부됨',
  refusalCooldown: '모델 서비스가 지난번 거부 후 접수를 일시 중지함. 잠시 뒤에야 다시 시도할 수 있음',
  busy: '모델 서비스가 혼잡하거나 요청을 제한 중임. 일시적 장애에 해당함',
  quota: '모델 사용 한도를 모두 소진함. 사용자가 처리해야 함',
  auth: '모델 서비스 인증에 실패함. 사용자가 로그인이나 모델 키를 확인해야 함',
  network: '모델 서비스 연결이 시간 초과되거나 네트워크가 끊김. 일시적 장애에 해당함',
  server: '모델 서비스 내부 오류. 일시적 장애에 해당함',
  tooLong: '대화 내용이 너무 많아 모델이 이 턴을 계속 처리할 수 없음',
  outputLimit: '모델 출력이 길이 상한에 도달해 이 턴을 끝까지 쓰지 못함',
  notFound: '선택한 모델이나 서비스를 찾을 수 없음',
  badRequest: '모델 서비스가 이번 요청의 형식이나 매개변수를 받아들이지 않음',
  aborted: '이 턴이 중단됨',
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
  '작업 배정(assignment_create, run_code 안에서 호출하는 경우 포함), 이어서 배정과 재작업(assignment_send), 종결(assignment_summary), send_to_user, 새 업무 만들기, 그리고 기억, 장부, 예약, 설정, context.md의 쓰기 명령 자체는 라운드에 넣지 않습니다';

export function roundBudgetReminder(rounds: number, blockAt: number | undefined): string {
  const limit = blockAt === undefined ? '' : `${blockAt}번째 라운드부터는 집계 대상 도구 호출이 거부됩니다.`;
  return wrapSystemReminder([
    `이번 턴의 대화에서 집계 대상 도구 호출을 이미 ${rounds}라운드 썼습니다(집계 방식은 <dispatch>와 같음). <dispatch>에 따라 다음 단계는 작업 배정(assignment_create)이어야 하며, 더는 직접 찾지 마세요. “한 번만 더 찾아보면 분명해진다”도 초과로 칩니다. ${FREE_CALLS}. ${limit}`,
    TURN_ONLY_REMINDER,
  ]);
}

export function reviewRoundBudgetReminder(rounds: number, blockAt: number | undefined): string {
  const limit = blockAt === undefined ? '' : `${blockAt}번째 라운드부터는 집계 대상 도구 호출이 거부됩니다.`;
  return wrapSystemReminder([
    `이번 턴의 검증에서 집계 대상 도구 호출을 이미 ${rounds}라운드 썼습니다(집계 방식은 <dispatch>와 같고, <results>의 상한은 3라운드). 검증을 통과했으면 assignment_summary로 결론을 기록하고 send_to_user로 사용자에게 전달하세요. 통과하지 못했거나 증거가 부족하면 assignment_send로 원래 작업에 돌려보내고(또는 verifier 하위 Agent에게 검증을 맡기고), 메인 대화에서 더는 직접 확인하지 마세요. ${FREE_CALLS}. ${limit}`,
    TURN_ONLY_REMINDER,
  ]);
}

export function roundBudgetRefusal(rounds: number, blockAt: number): string {
  return `이번 턴의 대화에서 집계 대상 도구 호출을 이미 ${rounds}라운드 썼으며, ${blockAt}번째 라운드부터는 더 이상 직접 찾을 수 없습니다. 작업을 배정하거나(assignment_create), 원래 작업에 돌려보내거나(assignment_send), 종결하거나(assignment_summary), send_to_user로 사용자에게 현재 상황을 알리세요. ${FREE_CALLS}. 이들은 이 제한을 받지 않습니다.`;
}

/**
 * Asked once when a coordinator Turn concludes a reviewed task (explicitly via
 * `assignment_summary`, or implicitly by leaving an open review to auto-close on finish)
 * without delivering anything through `send_to_user`.
 */
export const REVIEW_CONCLUDED_WITHOUT_DELIVERY_FOLLOW_UP = wrapSystemReminder([
  '이번 턴에 당신은 이미 작업을 검증하고 종결했지만(또는 이번 턴이 끝날 때 돌려보내지 않은 작업은 자동으로 완료됨으로 표시되지만) 아직 send_to_user를 호출하지 않아, 사용자는 어떤 결론도 볼 수 없습니다. send_to_user로 결론을 사용자에게 보내세요. 이번 턴에 종결한 작업의 산출물은 이 답변과 함께 자동으로 표시되므로 다시 첨부할 필요가 없습니다. 여기에 없으면서 사용자에게 전달해야 하는 파일만 <deliver-assets>로 첨부하세요. 마지막 메시지에는 end_turn=true를 붙일 수 있습니다(context.md를 이미 썼으면 다시 쓸 필요 없음). 작업이 아직 검증을 통과하지 못했으면 대신 assignment_send로 원래 작업에 돌려보내세요. 순수한 백그라운드 이벤트이고 사용자에게 알릴 필요가 정말로 없을 때만 send_to_user({ end_turn: true })를 호출해(content 생략) 조용히 끝내세요. 사용자가 보낸 새 메시지, 끼어든 말, 설문 답변에는 모두 보이는 답변이 필요합니다.',
  TURN_ONLY_REMINDER,
]);

// A Bunny schedule (bunny/orchestration/schedule-space-label.ts).

/** The line naming the space a schedule belongs to, before the schedule's own text. */
export function scheduleSpacePrefix(spaceName: string): string {
  return `업무：${spaceName}\n\n`;
}

/** A schedule whose space was deleted names it so instead of by its raw ID. */
export function deletedScheduleSpace(spaceId: string): string {
  return `삭제됨(${spaceId})`;
}
