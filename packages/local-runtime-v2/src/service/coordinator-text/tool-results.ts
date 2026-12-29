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
  sendQueued: '이 작업은 아직 대기 중입니다. 시작한 뒤에 보충하세요. 내용을 바꾸려면 먼저 assignment_cancel을 호출한 다음 다시 배정하세요',
  sendCancelled:
    '이 작업은 이미 취소되어 이어서 배정할 수 없습니다. 계속하려면 assignment_create로 새 작업을 배정하고, 원래 작업이 어디까지 했는지와 남긴 파일과 결론을 작업 설명에 쓰세요',
  cancelPending: '작업을 아직 중지하는 중입니다. 잠시 뒤에 취소하세요',
  takeoverNotOwned: 'takes_over는 Bunny 자신이 배정한 작업만 인수할 수 있습니다',
  takeoverPending: '원래 작업을 아직 중지하는 중입니다. 잠시 뒤에 인수하세요',
  stopNotOwned: 'Bunny 자신이 배정한 작업만 중지할 수 있습니다',
  stopClosed: '이 작업은 이미 종료되어 중지할 필요가 없습니다',
  stopQueued: '이 작업은 아직 대기 중이며 실행되고 있지 않습니다. 더 필요 없으면 assignment_cancel을 쓰세요',
  stopNotRunning: '이 작업은 지금 실행되고 있지 않아 중지할 필요가 없습니다',
  projectPathNotFound:
    '경로가 등록된 프로젝트나 그 아래의 기존 디렉터리가 아닙니다. 후보 프로젝트에서 고르거나, 후보 프로젝트 아래의 디렉터리를 전달하세요.',
  projectNotMatched: '프로젝트가 하나로 일치하지 않습니다. 후보 프로젝트에서 이름이나 경로를 고르세요.',
} as const;

export function assignmentTakenOver(successorSessionId: string | undefined): string {
  return `이 작업은 새 작업(${successorSessionId ?? '알 수 없음'})이 이미 인수하여 이어서 배정할 수 없습니다. 보충할 내용은 인수한 작업에 보내세요`;
}

/** A completed task carries on through assignment_send; a cancelled or taken-over one cannot. */
export function takeoverClosed(state: 'completed' | 'cancelled' | 'taken_over'): string {
  return state === 'completed'
    ? '원래 작업은 이미 완료되어 인수할 필요가 없습니다. 계속하려면 assignment_send로 바로 보내세요'
    : '원래 작업은 이미 취소되었거나 인수되어 인수할 필요가 없습니다. 바로 새 작업을 배정하고, 원래 작업의 결론을 설명에 쓰세요';
}

export function assignmentModelUnavailable(modelKey: string, reason: string): string {
  return `작업 모델 ${modelKey}을(를) 사용할 수 없어 작업을 만들지 않았습니다: ${reason}`;
}

type SpaceChoice = { readonly id: string; readonly name: string };

function spaceChoices(spaces: readonly SpaceChoice[]): string {
  return spaces.length
    ? `이미 있는 업무: ${spaces.map((item) => `${item.name}(${item.id})`).join(', ')}.`
    : '아직 업무가 없습니다.';
}

export function assignmentSpaceNotFound(wanted: string, spaces: readonly SpaceChoice[]): string {
  return `업무 「${wanted}」을(를) 찾을 수 없어 작업을 배정하지 않았습니다. ${spaceChoices(spaces)} 맞는 업무가 없으면 먼저 bunny_task_space_create로 새 업무를 만든 다음 작업을 배정하세요.`;
}

export function assignmentSpaceRequired(spaces: readonly SpaceChoice[]): string {
  return `space를 채우지 않아 작업을 배정하지 않았습니다. ${spaceChoices(spaces)} space에는 이 작업이 진전시키는 업무의 ID를 쓰세요. 맞는 업무가 없으면 먼저 bunny_task_space_create로 새 업무를 만든 다음 작업을 배정하세요.`;
}

/** Where a task runs, as the create result and its reports name it. */
export function executionLocationText(location: {
  readonly project?: string;
  readonly worktree: boolean;
}): string {
  if (location.project === undefined) return '업무 디렉터리';
  return `${location.project}${location.worktree ? '(워크트리)' : ''}`;
}

/** A project sub-directory the task's new worktree does not have yet. */
export function worktreeSubPathMissing(subPath: string): string {
  return `${subPath}이(가) 워크트리에 없습니다(아직 커밋하지 않았을 수 있음). 작업은 워크트리 루트 디렉터리에서 시작합니다`;
}

// Space commands (application/session/bunny-composition.ts).

export const SPACE_CONTEXT_NOTICE_HINT =
  'context.md가 갱신되었지만 호스트가 대신 알려 주지는 않습니다. openTasks에서 이번 변경의 영향을 받는 작업마다 assignment_send를 호출하고, reason은 decision으로 채우세요';

// context.md writes (session-system/files/library/space-context.ts).

/**
 * A revision the caller passed, cut so a wrong value cannot flood the tool result. A
 * revision is a hash of the summary, never the summary itself.
 */
export function spaceContextRevisionEcho(revision: string): string {
  return revision.length > 64 ? `${revision.slice(0, 64)}…(잘림)` : revision;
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
    `context.md가 이미 수정되어 이번에는 쓰지 않았습니다. 당신이 전달한 revision은 ${spaceContextRevisionEcho(providedRevision)}이고, ` +
    `현재 revision은 ${currentRevision}입니다. 고치려는 부분의 현재 내용에 들어 있는 변경을 이번에 쓸 내용에 합친 뒤, ` +
    `현재 revision으로 다시 한 번 쓰세요.`
  );
}

/** The write as it would land: `current` is the summary before the write, when it was read. */
export function spaceContextTooLong(length: number, limit: number, current?: number): string {
  const now = current === undefined ? '' : `(현재 ${current}자)`;
  return `summary를 수정하면 ${length}자가 됩니다${now}. 상한은 ${limit}이며, 최소 ${length - limit}자를 삭제해야 합니다`;
}

/** A background tidy may not touch a section whose entries only Bunny or the user retires. */
export function spaceContextLockedSectionChanged(heading: string): string {
  return `정리할 때 「${heading}」 절은 바꿀 수 없습니다. 그 안의 항목은 Bunny만 지우거나 고칠 수 있고, 정리는 「결정 사항」「진행 상황」「다음 단계」만 압축합니다`;
}

/** A background tidy that did not shrink the summary leaves it as it was. */
export function spaceContextTidyDidNotShrink(before: number, after: number): string {
  return `정리한 summary는 ${after}자로 원래의 ${before}자보다 짧지 않아 원문을 유지합니다`;
}

export const SPACE_CONTEXT_SUMMARY_TAG = 'summary에는 </summary> 태그가 나올 수 없습니다';

// Session commands (session-system/session-send/mavis-tool-adapters.ts).

export const SESSION_FOREIGN_TARGET =
  'Bunny는 자신이 배정한 작업만 중지하거나 수정하거나 메시지를 보낼 수 있습니다. 다른 대화는 읽기 전용입니다. 계속하려면 assignment_create로 새 작업을 배정하고, 그 대화의 진행 상황을 작업 설명에 쓰세요.';

/**
 * 섀도 Bunny(가벼운 분기)에서 분기 전부터 있던 작업은 사용자의 실제 대화에 속하며 이번 비교 대상이 아니다.
 * service/bunny-shadow/pre-fork-tasks.ts를 참고한다.
 */
export const SHADOW_PRE_FORK_TASK =
  '이 작업은 분기 전부터 있던 것으로 사용자의 실제 대화에 속하며, 이번 섀도 비교에 포함되지 않습니다. 여기서는 중지, 취소, 수정, 인수를 할 수 없고 읽을 수만 있습니다.';

// File writes the permission layer refuses (assignment/permission/).

export const PERMISSION_RUNTIME_DIRECTORY =
  '여기서는 사용할 수 없습니다: Bunny의 데이터베이스 디렉터리 data/와 휴지통 .trash/는 런타임만 관리하며, 직접 쓰거나 삭제할 수 없습니다.';

export const PERMISSION_SPACE_CONTEXT_ARCHIVE =
  '여기서는 사용할 수 없습니다: 업무의 context-archive.md는 시스템이 context.md를 정리할 때 남긴 원문 보관본으로, 읽기만 할 수 있고 쓰거나 삭제할 수 없습니다. 정리되어 빠진 내용을 되찾으려면, 읽어 낸 다음 bunny_task_space_context_write로 context.md에 다시 쓰세요.';

export const PERMISSION_SPACE_CONTEXT_FILE =
  '여기서는 사용할 수 없습니다: 업무의 context.md는 파일 도구나 bash로 직접 쓸 수 없습니다. 브리프를 수정하려면 bunny_task_space_context_write를 쓰고(먼저 bunny_task_space_context_read로 revision을 얻으세요), 목표를 바꾸려면 bunny_task_space_update의 goal을 쓰세요.';

/** Asks the user instead of passing automatically: the task owning the session is unknown. */
export const PERMISSION_UNKNOWN_OWNER =
  '이 세션이 어떤 작업에 속하는지 읽을 수 없어 자동 통과로 처리할 수 없습니다. 이번에는 직접 확인해 주세요';

// Conversation search (bunny/conversation-search/, session-system/messages/search-index/).

export const SEARCH_ERROR = {
  scope: '원문 검색은 Bunny의 현재 메인 대화에만 쓸 수 있습니다',
  cursor: 'cursor가 이번 query 및 필터 조건과 맞지 않습니다. 조건을 바꿨으면 cursor 없이 다시 조회하세요',
} as const;

export function searchDateInvalid(key: string): string {
  return `${key}에는 ISO 날짜나 시간을 쓰세요. 예: 2026-10-01`;
}

export function searchMessageNotFound(messageId: string): string {
  return `이 메시지를 찾을 수 없습니다: ${messageId}. message_id에는 conversation_search 결과의 값을 쓰세요`;
}

// The command-line runtime (session-handoff/hosted/hosted-agent-capability-restrictions.ts).

export const CLI_REFUSAL = {
  cron: '여기서는 사용할 수 없습니다: 명령줄 버전은 아직 예약 작업을 지원하지 않습니다. 데스크톱 앱에서 설정하세요.',
  miniapp: '여기서는 사용할 수 없습니다: 명령줄 버전은 아직 Mini App을 지원하지 않습니다. 데스크톱 앱에서 여세요.',
} as const;
