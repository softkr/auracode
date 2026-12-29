/**
 * The tags, field labels and data escape of the coordinator's runtime text, shared by the
 * code that writes a block and the code that finds it again.
 *
 * Readers: Bunny's main conversation (state block, task reports, memory, handoff header), its
 * task sessions (execution reminder), its compaction model (five section headings) and the
 * conversation search index (task reports). The report envelope is shared with the chat UI.
 * The blocks themselves are put together in `initialize.ts`.
 */
import {
  TASK_REPORT_FIELDS,
  readTaskReportHeader,
  taskReportSessionId,
  unescapeAssignmentData,
  upgradeLegacyTaskReport,
} from '@mavis/shared/bunny-task-report';

/** The coordinator's state block, `full` or `delta`, opening every Turn. */
export const AURA_STATE_TAG = 'aura-state';

/** The handoff header at the start of a compacted main conversation. */
export const BUNNY_HANDOFF_OPEN = '<bunny-handoff>';
export const BUNNY_HANDOFF_CLOSE = '</bunny-handoff>';

/** Bunny's long-term memory at the end of its system prompt. */
export const BUNNY_MEMORY_TAG = 'bunny-memory';

export {
  SYSTEM_REMINDER_OPEN,
  SYSTEM_REMINDER_CLOSE,
  TASK_REPORT_FIELDS,
  TASK_REPORT_OPEN,
  TASK_REPORT_CLOSE,
  escapeAssignmentData,
  hasTaskReport,
  taskReportBodies,
  taskReportHeader,
} from '@mavis/shared/bunny-task-report';

/** The status of a round that ended normally. */
export const TASK_REPORT_DONE_STATUS = '종료됨';

/**
 * The status of a round that was stopped before it finished, with no record of the user
 * stopping it. Neutral on purpose: it does not claim nobody stopped it, only that no user stop
 * was recorded.
 */
export const TASK_REPORT_STOPPED_STATUS = '중단됨(이 턴은 끝나기 전에 중단되었고, 사용자가 직접 중지한 기록은 없음)';

/**
 * The status of a round the user stopped themselves, from any of their stop buttons or an IM
 * `/stop`. It says it is not a timeout, an error or a restart, and that the decision to go on is
 * the user's, because a bare "stopped" left Bunny guessing a time limit and sending the task out
 * again on its own.
 */
export const TASK_REPORT_USER_STOPPED_STATUS =
  '중단됨(사용자가 이 턴을 직접 중지했으며, 시간 초과, 오류, 앱 재시작이 아님). 이것은 사용자의 결정입니다. 이 작업을 임의로 이어서 배정하거나 다시 배정하지 말고, 사용자가 계속하라고 말할 때까지 기다리세요';

const REPORT_TITLE = new RegExp(`^${TASK_REPORT_FIELDS.task}(.+?)（`, 'mu');
const REPORT_STATUS = new RegExp(`^${TASK_REPORT_FIELDS.status}(.+)$`, 'mu');

/** The fields read back from one report body; a missing line leaves its field empty. */
export interface TaskReportFields {
  readonly sessionId?: string;
  readonly title?: string;
  readonly status?: string;
  /** The goal as the assigner wrote it, unescaped; `''` when the report has none. */
  readonly goal: string;
}

export function readTaskReport(stored: string): TaskReportFields {
  const body = upgradeLegacyTaskReport(stored);
  const header = readTaskReportHeader(body);
  const fields = header?.fields ?? body;
  const sessionId = header?.sessionId ?? taskReportSessionId(body);
  const title = (header?.title ?? REPORT_TITLE.exec(body)?.[1])?.trim();
  const status = REPORT_STATUS.exec(fields)?.[1]?.trim();
  return {
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(title === undefined ? {} : { title }),
    ...(status === undefined ? {} : { status }),
    goal: reportGoal(fields),
  };
}

/**
 * The goal field's label before it was renamed to `TASK_REPORT_FIELDS.goal`. Reports are stored
 * as written, and the search index re-reads them on every rebuild, so reports written before the
 * rename still carry this label.
 */
const LEGACY_TASK_REPORT_GOAL_FIELD = '목표：';

const GOAL_FIELDS = [TASK_REPORT_FIELDS.goal, LEGACY_TASK_REPORT_GOAL_FIELD] as const;

function reportGoal(body: string): string {
  const lines = body.split('\n');
  // The first line carrying either label is the goal field: it comes before the final reply,
  // whose text can itself start a line with either label.
  const start = lines.findIndex((line) => GOAL_FIELDS.some((field) => line.startsWith(field)));
  if (start < 0) return '';
  const label = GOAL_FIELDS.find((field) => lines[start]!.startsWith(field))!;
  const end = lines.findIndex(
    (line, index) => index > start && line.startsWith(TASK_REPORT_FIELDS.criteria),
  );
  const goal = lines
    .slice(start, end < 0 ? start + 1 : end)
    .join('\n')
    .slice(label.length);
  return unescapeAssignmentData(goal).trim();
}

/** Section headings of the compaction model's handoff summary, in protocol order. */
export const SEGMENT_SUMMARY_HEADINGS = [
  '목표와 현재 주제',
  '진행 중인 일과 다음 단계',
  '방금 끝낸 일',
  '기다리는 일',
  '검색 단서',
] as const;
