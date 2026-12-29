/**
 * Reader: Bunny's main conversation model.
 * Injected: as the result of a tool call Bunny made: an assignment tool, a space or session
 * command, a file write the permission layer refused, a conversation search, or a command the
 * command-line runtime cannot run.
 * Cache: the result is written into canonical history after the call, so later requests read
 * it from the cached prefix.
 */

// Assignment tools (assignment/orchestration/assignment.service.ts).

export const ASSIGNMENT_ERROR = {
  sendQueued: 'This task is still queued. Add to it after it starts; to change its content, call assignment_cancel first and then dispatch it again',
  sendCancelled:
    'This task was cancelled and cannot take a follow-up dispatch. To continue the work, dispatch a new task with assignment_create and write into its description how far the original task got and which files and conclusions it left',
  cancelPending: 'The task is still stopping. Cancel it in a moment',
  takeoverNotOwned: 'takes_over can only take over a task Bunny dispatched itself',
  takeoverPending: 'The original task is still stopping. Take it over in a moment',
  stopNotOwned: 'Only a task Bunny dispatched itself can be stopped',
  stopClosed: 'This task has already ended; there is no need to stop it',
  stopQueued: 'This task is still queued and is not running. If it is no longer needed, use assignment_cancel',
  stopNotRunning: 'This task is not running now; there is no need to stop it',
  projectPathNotFound:
    'The path is not a registered project or an existing directory inside one. Choose from the candidate projects, or pass a directory inside a candidate project.',
  projectNotMatched: 'The project does not match exactly one candidate. Choose a name or path from the candidate projects.',
} as const;

export function assignmentTakenOver(successorSessionId: string | undefined): string {
  return `This task has already been taken over by a new task (${successorSessionId ?? 'unknown'}) and cannot take a follow-up dispatch. Send additions to the task that took it over`;
}

/** A completed task carries on through assignment_send; a cancelled or taken-over one cannot. */
export function takeoverClosed(state: 'completed' | 'cancelled' | 'taken_over'): string {
  return state === 'completed'
    ? 'The original task is already completed and does not need a takeover. To continue the work, send to it directly with assignment_send'
    : 'The original task was already cancelled or taken over and does not need a takeover. Dispatch a new task directly and write the original task\'s conclusions into the description';
}

export function assignmentModelUnavailable(modelKey: string, reason: string): string {
  return `Task model ${modelKey} is not available, so no task was created: ${reason}`;
}

type SpaceChoice = { readonly id: string; readonly name: string };

function spaceChoices(spaces: readonly SpaceChoice[]): string {
  return spaces.length
    ? `Existing matters: ${spaces.map((item) => `${item.name} (${item.id})`).join(', ')}.`
    : 'There are no matters yet.';
}

export function assignmentSpaceNotFound(wanted: string, spaces: readonly SpaceChoice[]): string {
  return `Matter 「${wanted}」 was not found, so the task was not dispatched. ${spaceChoices(spaces)} If none fits, create a new matter with bunny_task_space_create first, then dispatch the task.`;
}

export function assignmentSpaceRequired(spaces: readonly SpaceChoice[]): string {
  return `space was not given, so the task was not dispatched. ${spaceChoices(spaces)} Set space to the ID of the matter this task advances. If none fits, create a new matter with bunny_task_space_create first, then dispatch the task.`;
}

/** Where a task runs, as the create result and its reports name it. */
export function executionLocationText(location: {
  readonly project?: string;
  readonly worktree: boolean;
}): string {
  if (location.project === undefined) return 'matter directory';
  return `${location.project}${location.worktree ? ' (worktree)' : ''}`;
}

/** A project sub-directory the task's new worktree does not have yet. */
export function worktreeSubPathMissing(subPath: string): string {
  return `${subPath} does not exist in the worktree (it may not be committed yet); the task starts in the worktree root directory`;
}

// Space commands (application/session/bunny-composition.ts).

export const SPACE_CONTEXT_NOTICE_HINT =
  'context.md was updated, but the host does not notify tasks for you. Call assignment_send for every task in openTasks that this change affects, with reason set to decision';

// context.md writes (session-system/files/library/space-context.ts).

/**
 * A revision the caller passed, cut so a wrong value cannot flood the tool result. A
 * revision is a hash of the summary, never the summary itself.
 */
export function spaceContextRevisionEcho(revision: string): string {
  return revision.length > 64 ? `${revision.slice(0, 64)}… (truncated)` : revision;
}

/**
 * A write whose revision is no longer current. Both revisions are named: a caller that
 * mistyped one, or spliced a new prefix onto an old suffix, sees its own value next to the
 * current one instead of retrying the same wrong string. What the write would have replaced
 * travels in the error's model details, so the rewrite needs no second read. Nothing was
 * written.
 */
export function spaceContextConflict(providedRevision: string, currentRevision: string): string {
  return (
    `context.md has already been changed, so nothing was written this time. The revision you passed is ${spaceContextRevisionEcho(providedRevision)}; ` +
    `the current revision is ${currentRevision}. Merge the changes in the current text of the part you want to edit into what you are about to write, ` +
    `then write once more with the current revision.`
  );
}

/** The write as it would land: `current` is the summary before the write, when it was read. */
export function spaceContextTooLong(length: number, limit: number, current?: number): string {
  const now = current === undefined ? '' : ` (currently ${current})`;
  return `With this change summary would be ${length} characters${now}. The limit is ${limit}; remove at least ${length - limit} characters`;
}

/** A background tidy may not touch a section whose entries only Bunny or the user retires. */
export function spaceContextLockedSectionChanged(heading: string): string {
  return `Tidying may not change the section 「${heading}」: only Bunny may delete or edit its entries. Tidying condenses only 「결정 사항」 (decisions), 「진행 상황」 (progress) and 「다음 단계」 (next steps)`;
}

/** A background tidy that did not shrink the summary leaves it as it was. */
export function spaceContextTidyDidNotShrink(before: number, after: number): string {
  return `The tidied summary has ${after} characters, not fewer than the original ${before}, so the original text is kept`;
}

export const SPACE_CONTEXT_SUMMARY_TAG = 'summary must not contain a </summary> tag';

// Session commands (session-system/session-send/mavis-tool-adapters.ts).

export const SESSION_FOREIGN_TARGET =
  'Bunny can stop, modify or message only the tasks it dispatched itself; other conversations are read-only. To continue that work, dispatch a new task with assignment_create and write the conversation\'s progress into the task description.';

/**
 * 섀도 Bunny(가벼운 분기)에서 분기 전부터 있던 작업은 사용자의 실제 대화에 속하며 이번 비교 대상이 아니다.
 * service/bunny-shadow/pre-fork-tasks.ts를 참고한다.
 */
export const SHADOW_PRE_FORK_TASK =
  'This task existed before the fork: it belongs to the user\'s real conversation and is not part of this shadow comparison. Here it cannot be stopped, cancelled, modified or taken over; it can only be read.';

// File writes the permission layer refuses (assignment/permission/).

export const PERMISSION_RUNTIME_DIRECTORY =
  'Not available here: Bunny\'s database directory data/ and trash .trash/ are maintained by the runtime only and cannot be written or deleted directly.';

export const PERMISSION_SPACE_CONTEXT_ARCHIVE =
  'Not available here: a matter\'s context-archive.md is the archive of original text the system keeps when it tidies context.md. It can only be read, not written or deleted. To recover content that was tidied away, read it from there and write it back to context.md with bunny_task_space_context_write.';

export const PERMISSION_SPACE_CONTEXT_FILE =
  'Not available here: a matter\'s context.md cannot be written directly with file tools or bash. To edit the brief, use bunny_task_space_context_write (get the revision with bunny_task_space_context_read first); to change the goal, use goal of bunny_task_space_update.';

/** Asks the user instead of passing automatically: the task owning the session is unknown. */
export const PERMISSION_UNKNOWN_OWNER =
  '이 세션이 어떤 작업에 속하는지 읽을 수 없어 자동 통과로 처리할 수 없습니다. 이번에는 직접 확인해 주세요';

// Conversation search (bunny/conversation-search/, session-system/messages/search-index/).

export const SEARCH_ERROR = {
  scope: 'Searching the original messages works only in Bunny\'s current main conversation',
  cursor: 'cursor does not match this query and its filters. If you changed them, search again without cursor',
} as const;

export function searchDateInvalid(key: string): string {
  return `${key} must be an ISO date or time, for example 2026-10-01`;
}

export function searchMessageNotFound(messageId: string): string {
  return `Message not found: ${messageId}. For message_id, use a value from the conversation_search results`;
}

// The command-line runtime (session-handoff/hosted/hosted-agent-capability-restrictions.ts).

export const CLI_REFUSAL = {
  cron: 'Not available here: the command-line version does not support scheduled tasks yet. Set them up in the desktop app.',
  miniapp: 'Not available here: the command-line version does not support Mini Apps yet. Open them in the desktop app.',
} as const;
