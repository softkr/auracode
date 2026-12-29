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
  tasks: 'Tasks：',
  ledger: 'Recent agreements：',
  contexts: 'Matter brief context.md：',
  spaces: 'Matters：',
  projects: 'Recent projects：',
} as const;

/** An empty list. */
export const STATE_NONE = 'none';

/** The line a block carries when the view read took longer than its cap. */
export const STALE_STATE_LINE = 'State may be out of date';

/** The line a part of the block that could not be read writes in its place. */
const STATE_UNREADABLE_LINE = {
  task_view: 'Tasks：not readable this Turn; will be added once readable',
  previous_turn_start: 'Previous Turn start time：not readable this Turn',
  space_list: 'Matter list：not readable this Turn; will be added once readable',
  ledger: 'Recent agreements：the ledger is not readable right now; will be added once readable. If needed, read the current entries with working_state list',
  overview: 'Matters and recent projects：not readable this Turn; will be added once readable',
  ui_view: 'Screen：not readable this Turn',
  recall_precheck: 'Possibly related earlier conversation：not readable this Turn; if needed, search with conversation_search',
  space_context: 'Matter brief context.md：not readable this Turn; will be added once readable',
  reminders: 'Notices：not readable this Turn; will be added once readable',
  memory: 'Memory：not readable this Turn; will be added once readable',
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
    previousStartMs === undefined ? '' : `, ${stateAge(nowMs - previousStartMs)} since the previous Turn`;
  return `Now：${stateLocalTime(nowMs)}${since}`;
}

/** What the Bunny panel shows; the space name comes escaped. */
export interface PanelViewText {
  readonly reportedAtMs: number;
  readonly panelOpen: boolean;
  readonly spaceName?: string;
}

export function panelViewLine(view: PanelViewText | undefined, nowMs: number): string {
  if (!view) return 'Screen：unknown';
  const prefix = `Screen (reported ${stateAge(nowMs - view.reportedAtMs)} ago)：`;
  if (!view.panelOpen) return `${prefix}the Bunny panel is not open`;
  const space = view.spaceName ?? 'all';
  return `${prefix}the Bunny panel is open, matter shown: ${space}`;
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
  const open = space.openTasks === undefined ? '' : ` Open tasks: ${String(space.openTasks)}`;
  return `- ${space.name}（${space.id}）：${spaceDetail(space)}${open}`;
}

function spaceDetail(space: SpaceOverviewText): string {
  const goal = space.goal ? `Goal: ${space.goal}.` : 'No goal.';
  const projects = space.projects.length ? space.projects.join(', ') : STATE_NONE;
  return `${goal} Related projects: ${projects}.`;
}

export function recentProjectLine(name: string, dir: string, idleMs: number): string {
  return `- ${name}  ${dir}  ${stateAge(idleMs)} ago`;
}

function stateAge(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 60) return `${String(minutes)} min`;
  if (minutes < 1440) return `${String(Math.floor(minutes / 60))} h`;
  return `${String(Math.floor(minutes / 1440))} d`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function stateLocalTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${WEEKDAYS[d.getDay()]!} ${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Task rows (assignment/state/task-delta.ts, assignment/orchestration/snapshot.service.ts).

/** A task row: its label, then its escaped parts. */
export function taskRow(label: string, parts: readonly string[]): string {
  return `- [${label}] ${parts.join(' · ')}`;
}

export const TASK_STOPPED_DETAIL = 'stopped';
/** A task whose last round the user stopped; going on is theirs to ask for. */
export const TASK_STOPPED_BY_USER_DETAIL = 'stopped (the user stopped it themselves; dispatch again only when the user says to continue)';

export function taskTakenOverDetail(successorSessionId: string): string {
  return `taken over by task ${successorSessionId}`;
}

/** How a row names each way a task closes. */
export const TASK_CLOSURE_LABEL = {
  review_passed: 'closed (after verification)',
  /** Bunny reached this one by re-checking the work itself, after the dispatched review gave up. */
  reReviewed: 'closed (after Bunny re-verified it)',
  user_marked: 'closed (marked complete by the user)',
  user_round: 'closed (completed by the user)',
  cancelled: 'cancelled',
  taken_over: 'closed (taken over)',
  /** The runtime closed a round that made no progress; the user decides how it ends. */
  stalled: 'interrupted (no progress for a long time; waiting for the user to retry it, mark it complete or cancel it)',
} as const;

export const TASK_CLOSED_LABEL = 'closed';

export const TASK_CATEGORY_LABEL = {
  attention: 'waiting for the user',
  error: 'error',
  ended: 'just ended',
  running: 'in progress',
} as const;

/** A row for a task leaving a state, and the label of each state a task can be in. */
export const TASK_STATE_LABEL = {
  recovered: 'handled, in progress again',
  unstalled: 'new progress, no longer stalled',
  waitingApproval: "waiting for the user's approval",
  failed: 'error',
  reviewFailed: 'verification error',
  attention: 'waiting for the user',
  queued: 'queued',
  running: 'in progress',
  stalled: 'in progress · stalled',
  reviewing: 'being verified',
  /**
   * A round that was stopped and is still open; the row's detail says who stopped it. Not `Ended`,
   * which a task report uses for a round that ran to its end (TASK_REPORT_DONE_STATUS).
   */
  stopped: 'stopped',
} as const;

export function taskRemovedRow(sessionId: string): string {
  return `- [${TASK_CLOSED_LABEL}] ${sessionId} (the task was archived or deleted)`;
}

/** The changed tasks a block only counts, by category label. */
export function taskCountLine(
  total: number,
  categories: readonly { readonly label: string; readonly count: number }[],
): string {
  const parts = categories.map(({ label, count }) => `${label}: ${String(count)}`);
  return `Other task changes not listed: ${String(total)} (${parts.join(', ')}); they will be added over the next few Turns`;
}

/** Why a running task counts as stalled (assignment/orchestration/activity.service.ts). */
export function stallRepeatedError(firstLine: string): string {
  return `the same error occurred 3 times in a row: ${firstLine}`;
}

export const STALL_NO_PROGRESS = 'no progress for 10 minutes';

/** The round's own work never came back and the task was closed for it. */
export function stallHungWork(minutes: number): string {
  return `a tool call or background task did not return for over ${minutes} min; the task was closed and what it had already produced was kept`;
}

// The user's context.md edits (assignment/state/context-delta.ts); every text comes escaped.

/** The heading a change before the first `## ` section is named by. */
export const CONTEXT_PREAMBLE_HEADING = 'Beginning';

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
    `- context.md of matter ${contextSpaceName(space)} was edited ` +
    `(new version prefix ${revision.slice(0, 8)}, not a revision you can write with; call bunny_task_space_context_read before writing)`;
  return changedSections.length ? `${head}, changed sections: ${changedSections.join(', ')}` : head;
}

export function contextGoalLine(space: ContextSpaceText, goal: string): string {
  return `- Goal of matter ${contextSpaceName(space)} changed to: ${goal || STATE_NONE}`;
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
  correction: 'Correction',
  constraint: 'Constraint',
  open_question: 'Open question',
  context_gap: 'Decision to write into context.md',
};
const CLOSE_LABEL: Record<LedgerCloseReason, string> = {
  done: 'done',
  answered: 'answered',
  withdrawn: 'withdrawn',
  expired: 'expired',
};
/** Header sections in injection order. */
const SECTIONS: readonly { title: string; kinds: readonly LedgerKind[] }[] = [
  { title: 'Corrections and constraints', kinds: ['correction', 'constraint'] },
  { title: 'Open questions', kinds: ['open_question'] },
  { title: 'Decisions to write into context.md', kinds: ['context_gap'] },
];
/** What the closing note is, by close reason. */
const NOTE_LABEL: Record<LedgerCloseReason, string> = {
  done: 'Note',
  answered: 'Answer',
  withdrawn: 'Reason for withdrawal',
  expired: 'Note',
};
const CLOSED_BY: Record<LedgerEntryText['updatedBy'], string> = {
  user: 'closed by the user',
  system: 'expired and closed automatically',
  compactor: 'closed when the conversation was compacted',
  front: 'closed by you',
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
    ? `【closed: ${entry.closeReason ? CLOSE_LABEL[entry.closeReason] : CLOSE_LABEL.done}】`
    : '';
}

/** One entry as the model reads it: ID, kind, text and the fields that change how to act. */
function formatLedgerEntry(entry: LedgerEntryText): string {
  const details = [
    closeNote(entry),
    entry.scope === 'global' ? '' : `matter ${entry.scope.slice('space:'.length)}`,
    entry.replaces ? `no longer do: ${entry.replaces}` : '',
    entry.expiresAtMs === undefined ? '' : `expires ${ledgerLocalTime(entry.expiresAtMs)}`,
    entry.inferred ? 'inferred' : '',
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
  if (!entries.length && !truncated) return 'Recent agreements：none.';
  return [
    'Recent agreements (working-state ledger; act on the current versions)：',
    ...sectionLines(entries),
    ...(truncated ? [ledgerOmittedLine(truncated)] : []),
  ].join('\n');
}

/** The line that stands for ledger entries cut for length, in a header or a full block. */
export function ledgerOmittedLine(count: number): string {
  return `Entries not listed because of length: ${count}. Read them all with working_state list.`;
}

/**
 * A compactor entry withdrawn after a late review refusal. Its text is what the review refused,
 * so the line names only its ID.
 */
export function ledgerWithdrawnLine(id: string): string {
  return `- [${id}] This agreement, written when the conversation was compacted, has been withdrawn (it failed content review after it was written). Do not act on it any more.`;
}

/** An entry's line in a state block; a full block lists it as it stands. */
export function ledgerDeltaLine(entry: LedgerEntryText, full: boolean): string | undefined {
  if (entry.status === 'superseded') return undefined;
  if (full) return `- ${formatLedgerEntry(entry)}`;
  if (entry.status === 'done') {
    const note = closeNote(entry);
    return `- [${entry.id}] ${CLOSED_BY[entry.updatedBy]}（${entry.closeReason ? CLOSE_LABEL[entry.closeReason] : CLOSE_LABEL.done}）：${entry.text}${note ? `（${note}）` : ''}`;
  }
  if (entry.updatedBy === 'compactor') return `- written when the conversation was compacted ${formatLedgerEntry(entry)}`;
  const verb = entry.supersedes ? `edited by the user (replaces ${entry.supersedes})` : 'added by the user';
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
  return `- ${entry.content}${entry.example ? ` Example: ${entry.example}` : ''} (${entry.basis}${entry.repeated ? ', multiple times' : ''})`;
}

export function memoryInjectionGroup(type: string, lines: readonly string[]): string {
  return `${type}\n${lines.join('\n')}`;
}

/** Where the details behind the injected memory are. */
export const MEMORY_INJECTION_TAIL =
  'Only confirmed entries are listed here. Entries not yet confirmed, details and sources are in memory/memory.md and memory/daily/YYYY/MM/DD.md; look them up with grep and read when needed.';
