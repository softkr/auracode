/**
 * Reader: the model of a task session Bunny assigned.
 * Injected: the task's first user message when Bunny dispatches it; the execution reminder on
 * every request of the task's Turns; a refusal as the result of a call the task may not make.
 * Cache: the first message is the start of the task's history and its cached prefix. The
 * execution reminder is request-only: it is added to each request and never written into
 * history, so it sits after the cached prefix. A refusal is written into history after the call.
 * The reminder points back to the first message for the goal and the user's words, and restates
 * only the criteria, which compaction may otherwise drop.
 */
import { wrapSystemReminder } from './initialize.js';
import { ledgerLocalTime } from './state-block.js';

// The first message (assignment/orchestration/assignment.service.ts).

/**
 * Below this many non-whitespace characters, finding the user's words inside the brief is
 * coincidence rather than a quotation of them (a bare "좋아." in prose, a test's "U"). Repeating
 * such a phrase costs nothing, while dropping the block would cost the task its labelled copy.
 */
const MIN_QUOTED_USER_WORDS = 4;

/** Bunny's instruction, the done-when criteria, then the user's own words quoted line by line. */
export function renderTaskFirstMessage(input: {
  readonly content: string;
  readonly criteria: readonly string[];
  readonly userWords: string;
}): string {
  const quoted = input.userWords
    .trim()
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n');
  const doneWhen = input.criteria.length
    ? `\n\nCompletion criteria：\n${input.criteria.map((item) => `- ${item}`).join('\n')}`
    : '';
  const brief = `${input.content}${doneWhen}`;
  // The prompt tells Bunny the words are appended and must not be quoted again in `content`
  // (<brief>), but a model that quotes them anyway used to hand the task the same sentence
  // twice. They are already in the message, so the block is dropped rather than added again:
  // the task reads the user's own words exactly once, whichever way Bunny wrote the brief.
  return alreadyQuotes(brief, input.userWords) ? brief : `${brief}\n\nUser words：\n${quoted}`;
}

/** Whether `text` already carries `userWords` in full, ignoring where the line breaks fall. */
function alreadyQuotes(text: string, userWords: string): boolean {
  const needle = withoutWhitespace(userWords);
  return needle.length >= MIN_QUOTED_USER_WORDS && withoutWhitespace(text).includes(needle);
}

function withoutWhitespace(value: string): string {
  return value.replace(/\s+/gu, '');
}

/**
 * Appended to a queued task's first message when some of the files it was dispatched with can no
 * longer be read by the time it starts (assignment/orchestration/assignment-queue.ts). Empty when
 * every file is there, so the message is then exactly the one an immediate start sends.
 */
export function missingTaskAttachments(paths: readonly string[]): string {
  if (!paths.length) return '';
  return `\n\nThese files were attached at dispatch but could no longer be read when the task started, so they are not attached:\n${paths
    .map((path) => `- ${path}`)
    .join('\n')}\nFor any part that cannot be done without them, state in your reply which file is missing.`;
}

// The execution reminder (assignment/execution-reminder.ts); every text comes escaped.

const TASK_BRIEF_POINTER =
  'The goal of this task and the user\'s own words are written verbatim in the first message of this session. When you need any of them, look back at that message; do not rephrase or omit anything from memory.';

/** Preserve completion criteria even after history compaction. */
function taskCriteriaBlock(criteria: readonly string[]): readonly string[] {
  const items = criteria.map((item) => item.trim()).filter(Boolean);
  if (!items.length) return [];
  return ['', 'Completion criteria (these are authoritative; check them one by one)：', ...items.map((item) => `- ${item}`)];
}

export interface ExecutionReminderText {
  /** Absent when the task's space was deleted. */
  readonly spaceName?: string;
  /** The space's goal; only a space of the user's with a goal has one. */
  readonly overallGoal?: string;
  readonly conventions?: string;
  /** The context.md excerpt. */
  readonly excerpt?: string;
  /** The user's active global constraints, title first. */
  readonly constraints: readonly string[];
  readonly spaceDir?: string;
  /** The task's done-when criteria, restated in full so compaction cannot drop them. */
  readonly criteria?: readonly string[];
  /** A project task's execution directory; absent when the task works in its own directory. */
  readonly workingDirectory?: { readonly dir: string; readonly worktree: boolean };
}

export function renderExecutionReminder(reminder: ExecutionReminderText): string {
  return wrapSystemReminder([
    'This task was dispatched by Bunny, the user\'s collaboration manager. Your result goes back to Bunny automatically for verification.',
    '',
    ...(reminder.spaceName ? [`Matter: ${reminder.spaceName}`] : []),
    ...(reminder.overallGoal ? [`Overall goal: ${reminder.overallGoal}`] : []),
    ...(reminder.conventions ? [`Matter agreements: ${reminder.conventions}`] : []),
    ...(reminder.excerpt ? ['', 'Matter brief (excerpt of context.md):', reminder.excerpt] : []),
    ...(reminder.constraints.length ? ['', ...reminder.constraints] : []),
    ...(reminder.spaceDir
      ? [
          `Matter directory: ${reminder.spaceDir}. context.md records the goal and current state, and artifacts/ holds each task's files. context.md and meta.json are read-only and maintained by Bunny.`,
        ]
      : []),
    '',
    TASK_BRIEF_POINTER,
    ...taskCriteriaBlock(reminder.criteria ?? []),
    '',
    'Execution rules:',
    workingDirectoryRule(reminder.workingDirectory),
    '- Pushing code, creating a PR or MR, sending messages or email to other people, writing or deleting files outside the working directory, deleting branches, sessions or data, publishing externally: stop before doing it and ask the user to decide with ask_user.',
    '- Signing in, paying, entering credentials or keys: ask the user to do it themselves; never ask for passwords, verification codes or keys.',
    '- Something you need is missing (a file, permission, account or interface): state in your reply what is missing, then stop. Do not substitute, simulate or guess.',
    '- You may use your own sub-Agents when needed.',
    '- When you finish, start your last reply with the conclusion; this reply goes back to Bunny. If it is long, the report carries only its opening paragraph, so put the conclusion first in that paragraph, together with the link or path of what the user asked for (document, page, MR, file). Then list the files with <deliver-assets>: mark results the user will use role="deliverable" and put them first; mark screenshots and snapshots used for checking, and replaced older versions, role="evidence"; do not list scripts, logs or temporary files. If the result is an online document or web page, write <media type="link" role="deliverable" src="https://…" name="…" />. End with how you verified it.',
  ]);
}

/**
 * Where the task's files go. A project task is told its execution directory, and whether that
 * is a worktree of its own or the user's project itself.
 */
function workingDirectoryRule(directory: ExecutionReminderText['workingDirectory']): string {
  if (!directory) return '- Keep files in your current working directory and follow the project\'s own rules.';
  if (directory.worktree)
    return `- Execution directory: ${directory.dir}. It is a separate worktree of this project made for you and does not affect the user's main working tree. Keep files here and follow the project's own rules.`;
  return `- Execution directory: ${directory.dir}. It is the user's project directory itself, with no separate worktree: your changes land directly on the user's project files. Keep files here and follow the project's own rules. A read-only task proceeds as usual. When you need to modify product code already tracked in this repository, first create a worktree yourself with git worktree add under the repository's .worktrees/ and make the changes there; do not modify the main directory directly. State the worktree path and branch name clearly in your last reply.`;
}

/** The global constraints of Bunny's ledger a task follows (working-state/render.ts). */
export const GLOBAL_CONSTRAINTS_TITLE = 'The user\'s current constraints (from Bunny\'s recent agreements)：';

export function globalConstraintLine(entry: {
  readonly text: string;
  readonly expiresAtMs?: number;
}): string {
  return `- ${entry.text}${entry.expiresAtMs === undefined ? '' : ` (expires ${ledgerLocalTime(entry.expiresAtMs)})`}`;
}

// Refusals.

/** A task asked to start more work beside it (session-system/assignment-tasks/). */
export const NESTED_TASK_REFUSAL =
  'A task session cannot dispatch further tasks. If the work needs splitting, complete it inside this session with sub-Agents (the task tool), or explain it in your result and let Bunny decide';

/** A task tried to message Bunny's conversation (session-system/session-send/). */
export const TASK_TO_COORDINATOR_REFUSAL =
  'A task session cannot send messages to Bunny\'s conversation. When this Turn ends, the result is reported to Bunny automatically; write what you want to pass on in your final reply.';

/** A task tried to write a space's own files (assignment/permission/protected-paths.ts). */
export const PERMISSION_TASK_SPACE_FILES =
  'Not available here: a matter\'s context.md, meta.json, data/ and .db/ are maintained by Bunny only; a task can only read them. Write decisions or results that need recording in your last reply; Bunny updates context.md after verifying them.';
