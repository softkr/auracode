/**
 * Reader: Bunny's main conversation model.
 * Injected: the state block opening every Turn, right after the `<wake>` line: the full state
 * when the session has no delivered baseline (the first Turn, after every compaction), else
 * only what changed outside Bunny's own actions. The compaction handoff header reuses the task
 * rows and the ledger section.
 * Cache: written into canonical history as a hidden message before the Turn's user or event
 * message, so later requests read it from the cached prefix.
 *
 * Bunny's memory (the last section) is read at the end of the system prompt instead, rebuilt
 * when the memory files change, so it is part of the cached system prefix.
 */

// The block's sections and its own lines.

export const STATE_SECTIONS = {
  tasks: '작업：',
  ledger: '최근 합의：',
  contexts: '업무 브리프 context.md：',
  spaces: '업무：',
  projects: '최근 프로젝트：',
} as const;

/** An empty list. */
export const STATE_NONE = '없음';

/** The line a block carries when the view read took longer than its cap. */
export const STALE_STATE_LINE = '상태가 늦게 반영되었을 수 있음';

/** The line a part of the block that could not be read writes in its place. */
const STATE_UNREADABLE_LINE = {
  task_view: '작업：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
  previous_turn_start: '지난 턴 시작 시간：이번 턴에는 읽을 수 없음',
  space_list: '업무 목록：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
  ledger: '최근 합의：장부를 지금 읽을 수 없음, 읽을 수 있게 되면 보충함. 필요하면 working_state list로 현행 항목을 읽으세요',
  overview: '업무와 최근 프로젝트：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
  ui_view: '화면：이번 턴에는 읽을 수 없음',
  recall_precheck: '관련 있을 수 있는 이전 대화：이번 턴에는 읽을 수 없음, 필요하면 conversation_search로 찾으세요',
  space_context: '업무 브리프 context.md：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
  reminders: '알림：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
  memory: '기억：이번 턴에는 읽을 수 없음, 읽을 수 있게 되면 보충함',
} as const;

/** That line, naming the entries of the part that could not be read when `detail` is given. */
export function stateUnreadableLine(
  item: keyof typeof STATE_UNREADABLE_LINE,
  detail?: string,
): string {
  const line = STATE_UNREADABLE_LINE[item];
  return detail ? line.replace('：', `：${detail} `) : line;
}

export function stateTimeLine(nowMs: number, previousStartMs: number | undefined): string {
  const since =
    previousStartMs === undefined ? '' : `, 지난 턴 이후 ${stateAge(nowMs - previousStartMs)} 경과`;
  return `현재：${stateLocalTime(nowMs)}${since}`;
}

/** What the Bunny panel shows; the space name comes escaped. */
export interface PanelViewText {
  readonly reportedAtMs: number;
  readonly panelOpen: boolean;
  readonly spaceName?: string;
}

export function panelViewLine(view: PanelViewText | undefined, nowMs: number): string {
  if (!view) return '화면：알 수 없음';
  const prefix = `화면(${stateAge(nowMs - view.reportedAtMs)} 전 보고)：`;
  if (!view.panelOpen) return `${prefix}Bunny 패널이 열려 있지 않음`;
  const space = view.spaceName === undefined ? ' 전체' : ` ${view.spaceName}`;
  return `${prefix}Bunny 패널이 열려 있음, 열려 있는 업무:${space}`;
}

/** One space of the full block's overview; every text comes escaped. */
export interface SpaceOverviewText {
  readonly name: string;
  readonly id: string;
  /** `''` when the space has no goal. */
  readonly goal: string;
  readonly projects: readonly string[];
  /** Absent when the task view could not be read. */
  readonly openTasks?: number;
}

export function spaceOverviewLine(space: SpaceOverviewText): string {
  const open = space.openTasks === undefined ? '' : ` 종료되지 않은 작업 ${String(space.openTasks)}개`;
  return `- ${space.name}（${space.id}）：${spaceDetail(space)}${open}`;
}

function spaceDetail(space: SpaceOverviewText): string {
  const goal = space.goal ? `목표: ${space.goal}.` : '목표 없음.';
  const projects = space.projects.length ? space.projects.join('、') : STATE_NONE;
  return `${goal} 관련 프로젝트: ${projects}.`;
}

export function recentProjectLine(name: string, dir: string, idleMs: number): string {
  return `- ${name}  ${dir}  ${stateAge(idleMs)} 전`;
}

function stateAge(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 60) return `${String(minutes)}분`;
  if (minutes < 1440) return `${String(Math.floor(minutes / 60))}시간`;
  return `${String(Math.floor(minutes / 1440))}일`;
}

function stateLocalTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${'일월화수목금토'[d.getDay()]!}요일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Task rows (assignment/state/task-delta.ts, assignment/orchestration/snapshot.service.ts).

/** A task row: its label, then its escaped parts. */
export function taskRow(label: string, parts: readonly string[]): string {
  return `- [${label}] ${parts.join(' · ')}`;
}

export const TASK_STOPPED_DETAIL = '중지됨';
/** A task whose last round the user stopped; going on is theirs to ask for. */
export const TASK_STOPPED_BY_USER_DETAIL = '중지됨(사용자가 직접 중지함, 사용자가 계속하라고 하면 다시 배정)';

export function taskTakenOverDetail(successorSessionId: string): string {
  return `작업 ${successorSessionId}이(가) 인수함`;
}

/** How a row names each way a task closes. */
export const TASK_CLOSURE_LABEL = {
  review_passed: '닫힘(검증 후 종결)',
  /** Bunny reached this one by re-checking the work itself, after the dispatched review gave up. */
  reReviewed: '닫힘(Bunny 재검증 후 종결)',
  user_marked: '닫힘(사용자가 완료로 표시)',
  user_round: '닫힘(사용자 완료)',
  cancelled: '취소됨',
  taken_over: '닫힘(인수됨)',
  /** The runtime closed a round that made no progress; the user decides how it ends. */
  stalled: '실행 중단(오랫동안 진행 없음, 사용자의 재시도, 완료 표시 또는 취소를 기다림)',
} as const;

export const TASK_CLOSED_LABEL = '닫힘';

export const TASK_CATEGORY_LABEL = {
  attention: '사용자 처리 대기',
  error: '오류',
  ended: '방금 종료됨',
  running: '진행 중',
} as const;

/** A row for a task leaving a state, and the label of each state a task can be in. */
export const TASK_STATE_LABEL = {
  recovered: '처리됨, 다시 진행 중',
  unstalled: '새 진행 있음, 더 이상 정체 아님',
  waitingApproval: '사용자 승인 대기',
  failed: '오류',
  reviewFailed: '검증 오류',
  attention: '사용자 처리 대기',
  queued: '대기 중',
  running: '진행 중',
  stalled: '진행 중 · 정체',
  reviewing: '검증 중',
  /**
   * A round that was stopped and is still open; the row's detail says who stopped it. Not 종료됨,
   * which a task report uses for a round that ran to its end (TASK_REPORT_DONE_STATUS).
   */
  stopped: '중단됨',
} as const;

export function taskRemovedRow(sessionId: string): string {
  return `- [${TASK_CLOSED_LABEL}] ${sessionId}(작업이 보관되었거나 삭제됨)`;
}

/** The changed tasks a block only counts, by category label. */
export function taskCountLine(
  total: number,
  categories: readonly { readonly label: string; readonly count: number }[],
): string {
  const parts = categories.map(({ label, count }) => `${label} ${String(count)}개`);
  return `그 밖에 나열하지 않은 작업 변화 ${String(total)}개(${parts.join(', ')}), 이후 몇 턴에 걸쳐 보충함`;
}

/** Why a running task counts as stalled (assignment/orchestration/activity.service.ts). */
export function stallRepeatedError(firstLine: string): string {
  return `같은 오류가 3회 연속 발생함: ${firstLine}`;
}

export const STALL_NO_PROGRESS = '10분 동안 진행 없음';

/** The round's own work never came back and the task was closed for it. */
export function stallHungWork(minutes: number): string {
  return `도구 호출이나 백그라운드 작업이 ${minutes}분 넘게 반환되지 않아, 작업을 마무리하고 이미 나온 내용을 유지함`;
}

// The user's context.md edits (assignment/state/context-delta.ts); every text comes escaped.

/** The heading a change before the first `## ` section is named by. */
export const CONTEXT_PREAMBLE_HEADING = '시작 부분';

export interface ContextSpaceText {
  readonly name: string;
  readonly id: string;
}

export function contextRevisionLine(
  space: ContextSpaceText,
  revision: string,
  changedSections: readonly string[],
): string {
  // Only a prefix, and said to be one: a caller that splices it onto a remembered suffix
  // writes a revision that never matches. A write needs the full one, which a read returns.
  const head =
    `- 업무 ${contextSpaceName(space)}의 context.md가 수정됨` +
    `(새 버전 접두사 ${revision.slice(0, 8)}, 쓰기에 사용할 수 있는 revision이 아님. 쓰기 전에 먼저 bunny_task_space_context_read)`;
  return changedSections.length ? `${head}, 바뀐 부분: ${changedSections.join(', ')}` : head;
}

export function contextGoalLine(space: ContextSpaceText, goal: string): string {
  return `- 업무 ${contextSpaceName(space)}의 목표 변경: ${goal || STATE_NONE}`;
}

function contextSpaceName(space: ContextSpaceText): string {
  return `${space.name}（${space.id}）`;
}

// The working-state ledger (working-state/render.ts): delta lines here, the section in the
// handoff header.

type LedgerKind = 'correction' | 'constraint' | 'open_question' | 'context_gap';
type LedgerCloseReason = 'done' | 'answered' | 'withdrawn' | 'expired';

/** The fields of a ledger entry the model reads. */
export interface LedgerEntryText {
  readonly id: string;
  readonly kind: LedgerKind;
  /** `global`, or `space:<id>`. */
  readonly scope: string;
  readonly text: string;
  readonly replaces?: string;
  readonly expiresAtMs?: number;
  readonly supersedes?: string;
  readonly status: 'active' | 'superseded' | 'done';
  readonly closeReason?: LedgerCloseReason;
  readonly closeNote?: string;
  readonly inferred: boolean;
  readonly updatedBy: 'front' | 'compactor' | 'user' | 'system';
}

const KIND_LABEL: Record<LedgerKind, string> = {
  correction: '정정',
  constraint: '제약',
  open_question: '답변 대기 질문',
  context_gap: 'context.md에 적을 결정',
};
const CLOSE_LABEL: Record<LedgerCloseReason, string> = {
  done: '완료됨',
  answered: '답변됨',
  withdrawn: '철회됨',
  expired: '만료됨',
};
/** Header sections in injection order. */
const SECTIONS: readonly { title: string; kinds: readonly LedgerKind[] }[] = [
  { title: '정정과 제약', kinds: ['correction', 'constraint'] },
  { title: '답변 대기 질문', kinds: ['open_question'] },
  { title: 'context.md에 적을 결정', kinds: ['context_gap'] },
];
/** What the closing note is, by close reason. */
const NOTE_LABEL: Record<LedgerCloseReason, string> = {
  done: '설명',
  answered: '답변',
  withdrawn: '철회 이유',
  expired: '설명',
};
const CLOSED_BY: Record<LedgerEntryText['updatedBy'], string> = {
  user: '사용자가 닫음',
  system: '만료되어 자동으로 닫힘',
  compactor: '대화를 정리할 때 닫힘',
  front: '당신이 닫음',
};

export function ledgerLocalTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function closeNote(entry: LedgerEntryText): string {
  return entry.status === 'done' && entry.closeNote
    ? `${NOTE_LABEL[entry.closeReason ?? 'done']}：${entry.closeNote}`
    : '';
}

function closedMark(entry: LedgerEntryText): string {
  return entry.status === 'done'
    ? `【닫힘: ${entry.closeReason ? CLOSE_LABEL[entry.closeReason] : CLOSE_LABEL.done}】`
    : '';
}

/** One entry as the model reads it: ID, kind, text and the fields that change how to act. */
function formatLedgerEntry(entry: LedgerEntryText): string {
  const details = [
    closeNote(entry),
    entry.scope === 'global' ? '' : `업무 ${entry.scope.slice('space:'.length)}`,
    entry.replaces ? `더는 하지 말 것: ${entry.replaces}` : '',
    entry.expiresAtMs === undefined ? '' : `만료 ${ledgerLocalTime(entry.expiresAtMs)}`,
    entry.inferred ? '추론' : '',
  ].filter(Boolean);
  return `[${entry.id}] ${closedMark(entry)}${KIND_LABEL[entry.kind]}：${entry.text}${details.length ? `（${details.join('；')}）` : ''}`;
}

function sectionLines(entries: readonly LedgerEntryText[]): string[] {
  const lines: string[] = [];
  for (const section of SECTIONS) {
    const items = entries.filter((entry) => section.kinds.includes(entry.kind));
    if (!items.length) continue;
    lines.push(`${section.title}：`, ...items.map((entry) => `- ${formatLedgerEntry(entry)}`));
  }
  return lines;
}

/** The ledger section of a handoff header, with the count of entries cut for its share. */
export function ledgerHeaderText(entries: readonly LedgerEntryText[], truncated: number): string {
  if (!entries.length && !truncated) return '최근 합의：없음.';
  return [
    '최근 합의(작업 상태 장부, 현행 버전에 따라 실행)：',
    ...sectionLines(entries),
    ...(truncated ? [ledgerOmittedLine(truncated)] : []),
  ].join('\n');
}

/** The line that stands for ledger entries cut for length, in a header or a full block. */
export function ledgerOmittedLine(count: number): string {
  return `그 밖에 ${count}개는 분량 때문에 나열하지 않았습니다. working_state list로 모두 읽으세요.`;
}

/**
 * A compactor entry withdrawn after a late review refusal. Its text is what the review refused,
 * so the line names only its ID.
 */
export function ledgerWithdrawnLine(id: string): string {
  return `- [${id}] 대화를 정리할 때 쓴 이 합의 사항은 철회되었습니다(쓴 뒤 내용 심사를 통과하지 못함). 더는 이에 따라 행동하지 마세요.`;
}

/** An entry's line in a state block; a full block lists it as it stands. */
export function ledgerDeltaLine(entry: LedgerEntryText, full: boolean): string | undefined {
  if (entry.status === 'superseded') return undefined;
  if (full) return `- ${formatLedgerEntry(entry)}`;
  if (entry.status === 'done') {
    const note = closeNote(entry);
    return `- [${entry.id}] ${CLOSED_BY[entry.updatedBy]}（${entry.closeReason ? CLOSE_LABEL[entry.closeReason] : CLOSE_LABEL.done}）：${entry.text}${note ? `（${note}）` : ''}`;
  }
  if (entry.updatedBy === 'compactor') return `- 대화를 정리할 때 씀 ${formatLedgerEntry(entry)}`;
  const verb = entry.supersedes ? `사용자가 수정(${entry.supersedes} 대체)` : '사용자가 추가';
  return `- ${verb} ${formatLedgerEntry(entry)}`;
}

// Recall pointers (bunny/conversation-search/precheck.ts); the heading stays with the
// AgentHost, which writes and recognises the pointer message.

export function recallPointerLine(pointer: {
  readonly messageId: string;
  readonly time: string;
  readonly snippet: string;
}): string {
  return `- [${pointer.messageId}] ${pointer.time} ${pointer.snippet}`;
}

// Bunny's memory at the end of the system prompt (bunny/memory/format.ts).

/** One remembered entry; `basis` says how it was learned. */
export function memoryInjectionLine(entry: {
  readonly content: string;
  readonly example?: string;
  readonly basis: string;
  readonly repeated: boolean;
}): string {
  return `- ${entry.content}${entry.example ? ` 예：${entry.example}` : ''}(${entry.basis}${entry.repeated ? ', 여러 번' : ''})`;
}

export function memoryInjectionGroup(type: string, lines: readonly string[]): string {
  return `${type}\n${lines.join('\n')}`;
}

/** Where the details behind the injected memory are. */
export const MEMORY_INJECTION_TAIL =
  '여기에는 확인된 항목만 있습니다. 아직 확인되지 않은 항목, 세부 내용과 출처는 memory/memory.md와 memory/daily/YYYY/MM/DD.md에 있으니, 필요할 때 grep과 read로 찾으세요.';
