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
    ? `\n\n완료 기준：\n${input.criteria.map((item) => `- ${item}`).join('\n')}`
    : '';
  const brief = `${input.content}${doneWhen}`;
  // The prompt tells Bunny the words are appended and must not be quoted again in `content`
  // (<brief>), but a model that quotes them anyway used to hand the task the same sentence
  // twice. They are already in the message, so the block is dropped rather than added again:
  // the task reads the user's own words exactly once, whichever way Bunny wrote the brief.
  return alreadyQuotes(brief, input.userWords) ? brief : `${brief}\n\n사용자 원문：\n${quoted}`;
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
  return `\n\n배정할 때 함께 붙인 다음 파일은 작업을 시작할 때 이미 읽을 수 없어 첨부하지 못했습니다:\n${paths
    .map((path) => `- ${path}`)
    .join('\n')}\n이 파일이 있어야만 할 수 있는 부분은 답변에 어떤 파일이 없는지 밝히세요.`;
}

// The execution reminder (assignment/execution-reminder.ts); every text comes escaped.

const TASK_BRIEF_POINTER =
  '이 작업의 목표와 사용자의 원문은 모두 이 세션의 첫 메시지에 글자 그대로 적혀 있습니다. 필요한 것이 있으면 그 메시지의 원문을 다시 보고, 기억에 의존해 고쳐 쓰거나 생략하지 마세요.';

/** Preserve completion criteria even after history compaction. */
function taskCriteriaBlock(criteria: readonly string[]): readonly string[] {
  const items = criteria.map((item) => item.trim()).filter(Boolean);
  if (!items.length) return [];
  return ['', '완료 기준(이것을 기준으로 하나씩 검증하세요)：', ...items.map((item) => `- ${item}`)];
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
    '이것은 Bunny가 배정한 작업입니다. Bunny는 사용자의 협업 매니저이며, 당신의 결과는 자동으로 Bunny에게 돌아가 검증을 받습니다.',
    '',
    ...(reminder.spaceName ? [`소속 업무: ${reminder.spaceName}`] : []),
    ...(reminder.overallGoal ? [`전체 목표: ${reminder.overallGoal}`] : []),
    ...(reminder.conventions ? [`업무 합의 사항: ${reminder.conventions}`] : []),
    ...(reminder.excerpt ? ['', '업무 브리프(context.md 발췌):', reminder.excerpt] : []),
    ...(reminder.constraints.length ? ['', ...reminder.constraints] : []),
    ...(reminder.spaceDir
      ? [
          `업무 디렉터리: ${reminder.spaceDir}. context.md에는 목표와 현황이 기록되고, artifacts/에는 각 작업의 파일을 둡니다. context.md와 meta.json은 읽기 전용이며 Bunny가 관리합니다.`,
        ]
      : []),
    '',
    TASK_BRIEF_POINTER,
    ...taskCriteriaBlock(reminder.criteria ?? []),
    '',
    '실행 합의 사항:',
    workingDirectoryRule(reminder.workingDirectory),
    '- 코드 푸시, PR이나 MR 생성, 다른 사람에게 메시지나 메일 보내기, 작업 디렉터리 밖의 파일 쓰기나 삭제, 브랜치, 세션, 데이터 삭제, 외부 공개: 하기 전에 멈추고 ask_user로 사용자에게 결정을 요청하세요.',
    '- 로그인, 결제, 자격 증명이나 키 입력: 사용자 본인이 직접 하도록 요청하고, 비밀번호, 인증 코드나 키를 요구하지 마세요.',
    '- 필요한 것(파일, 권한, 계정, 인터페이스)이 없음: 답변에 무엇이 없는지 밝힌 뒤 멈추세요. 대체하거나, 흉내 내거나, 추측하지 마세요.',
    '- 필요하면 당신 자신의 하위 Agent를 써도 됩니다.',
    '- 끝낼 때 마지막 답변은 결론부터 쓰세요. 이 답변은 Bunny에게 돌아갑니다. 답변이 길면 회신에는 첫 단락만 담기므로, 첫 단락에 결론을 먼저 쓰고 사용자가 원한 결과물(문서, 페이지, MR, 파일)의 링크나 경로도 쓰세요. 그다음 <deliver-assets>로 파일을 나열하세요. 사용자가 쓸 결과는 role="deliverable"로 쓰고 맨 앞에 두세요. 검증용 스크린샷, 스냅샷, 대체된 이전 버전은 role="evidence"로 쓰세요. 스크립트, 로그, 임시 파일은 나열하지 마세요. 결과가 온라인 문서나 웹페이지면 <media type="link" role="deliverable" src="https://…" name="…" />로 쓰세요. 마지막에는 어떻게 검증했는지 쓰세요.',
  ]);
}

/**
 * Where the task's files go. A project task is told its execution directory, and whether that
 * is a worktree of its own or the user's project itself.
 */
function workingDirectoryRule(directory: ExecutionReminderText['workingDirectory']): string {
  if (!directory) return '- 파일은 현재 작업 디렉터리에 두고, 프로젝트 자체의 규칙을 지키세요.';
  if (directory.worktree)
    return `- 실행 디렉터리: ${directory.dir}. 이 프로젝트가 당신에게 준 독립된 워크트리이며, 사용자의 주 작업 영역에 영향을 주지 않습니다. 파일은 여기에 두고, 프로젝트 자체의 규칙을 지키세요.`;
  return `- 실행 디렉터리: ${directory.dir}. 사용자의 프로젝트 디렉터리 그 자체이며 독립된 워크트리가 없습니다. 당신의 변경은 사용자의 프로젝트 파일에 바로 반영됩니다. 파일은 여기에 두고, 프로젝트 자체의 규칙을 지키세요. 읽기만 하는 작업은 그대로 진행하세요. 이 저장소에서 이미 추적 중인 제품 코드를 수정해야 할 때는, 먼저 저장소의 .worktrees/ 아래에 직접 git worktree add로 워크트리를 만들어 그 안에서 수정하고, 메인 디렉터리를 직접 수정하지 마세요. 마지막 답변에 워크트리 경로와 브랜치 이름을 분명히 쓰세요.`;
}

/** The global constraints of Bunny's ledger a task follows (working-state/render.ts). */
export const GLOBAL_CONSTRAINTS_TITLE = '사용자의 현행 제약(Bunny의 최근 합의)：';

export function globalConstraintLine(entry: {
  readonly text: string;
  readonly expiresAtMs?: number;
}): string {
  return `- ${entry.text}${entry.expiresAtMs === undefined ? '' : `(만료 ${ledgerLocalTime(entry.expiresAtMs)})`}`;
}

// Refusals.

/** A task asked to start more work beside it (session-system/assignment-tasks/). */
export const NESTED_TASK_REFUSAL =
  '작업 세션은 다시 작업을 배정할 수 없습니다. 나눠야 하면 하위 Agent(task 도구)로 이 세션 안에서 완료하거나, 결과에 설명해 Bunny가 결정하도록 하세요';

/** A task tried to message Bunny's conversation (session-system/session-send/). */
export const TASK_TO_COORDINATOR_REFUSAL =
  '작업 세션은 Bunny의 대화에 메시지를 보낼 수 없습니다. 이 턴이 끝나면 결과가 자동으로 Bunny에게 회신되니, 전할 내용은 최종 답변에 쓰세요.';

/** A task tried to write a space's own files (assignment/permission/protected-paths.ts). */
export const PERMISSION_TASK_SPACE_FILES =
  '여기서는 사용할 수 없습니다: 업무의 context.md, meta.json, data/와 .db/는 Bunny만 관리하며, 작업에서는 읽기만 할 수 있습니다. 기록해야 할 결정이나 결과는 마지막 답변에 쓰세요. Bunny가 검증한 뒤 context.md를 갱신합니다.';
