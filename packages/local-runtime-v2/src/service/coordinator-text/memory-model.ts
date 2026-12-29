/**
 * Reader: Bunny's memory model, the recorder and the consolidator that edit the memory files in
 * a work directory; the format errors also come back to Bunny's main conversation from the
 * remember tool, and to the user from memory settings.
 * Injected: the briefing is the memory model's first user message and the conversation input is
 * a file it reads, both when a capture or consolidation run starts; a format error is the result
 * of the tool call or settings save that wrote the bad file.
 * Cache: each run is a fresh request with no shared prefix; a format error in the main
 * conversation is written into its history after the call.
 */

// A memory run's input (bunny/memory/memory.service.ts, session-source.ts).

export function memoryBriefing(input: {
  readonly today: string;
  readonly nextEntryNumber: number;
  readonly writable: readonly string[];
  readonly maxMemoryTokens: number;
}): string {
  return `오늘은 ${input.today}입니다. 새 주 항목 ID는 m-${String(input.nextEntryNumber).padStart(2, '0')}부터 시작하며, 이전 ID를 재사용해서는 안 됩니다. 먼저 모든 입력을 끝까지 읽고 프롬프트에 따라 파일을 편집하세요. 쓸 수 있는 파일: ${input.writable.join(', ')}. 주 memory는 최대 ${input.maxMemoryTokens} token입니다. 완료하면 도구 호출을 멈추세요. 최종 답변은 산출물로 취급하지 않습니다.`;
}

/** One message of `conversation.md`; a processed one is there only for understanding. */
export function conversationInputMessage(message: {
  readonly sessionId: string;
  readonly messageId: string;
  readonly at: string;
  readonly role: string;
  readonly processed: boolean;
  readonly text: string;
}): string {
  return `## ${message.sessionId}/${message.messageId} ${message.at} ${message.role}${message.processed ? ' 처리됨, 이해하는 데만 사용' : ''}\n${message.text}\n`;
}

/** A tool event of the conversation, cut to a line. */
export function conversationToolEvent(toolName: string, text: string): string {
  return `[도구 호출] ${toolName} ${text}`;
}

// Memory file format errors (bunny/memory/format.ts, file-store.ts).

export function memoryFormatError(diskName: string, reason: string): string {
  return `기억 파일 memory/${diskName}의 형식이 올바르지 않습니다: ${reason}`;
}

export const MEMORY_STATE_BROKEN =
  'Bunny의 기억 상태 파일 .memory-state.json이 손상되어 당분간 새 내용을 기억할 수 없습니다. Bunny 설정 > 기억을 열고 “기억 복구” 옆의 “복구”를 누르세요. memory/memory.md를 바탕으로 다시 만들며, 기억 내용은 바뀌지 않습니다.';

const META_EXAMPLE =
  '“  근거：사용자 원문 · 출처：mvs_main/msg_1 · 지지 1 회 · 상태：유효 · 최초 2026-10-20 · 갱신 2026-10-20”';
const ENTRY_EXAMPLE = '“- [m-12] 답변은 결론부터 제시”';
const FORGOTTEN_ENTRY_EXAMPLE = '“- [m-02] 회의록은 그룹 채팅에 보내기”';
const FORGOTTEN_SOURCE_EXAMPLE = '“  출처：mvs_main/msg_1 · 삭제 2026-10-31”';

/** The start of a line, short enough to quote in a message. */
function quote(line: string): string {
  return `“${line.length > 40 ? `${line.slice(0, 40)}…` : line}”`;
}

/** An entry, by the line it starts on. */
function entryAt(line: number, id: string): string {
  return `${line}행의 기억 [${id}] `;
}

/** A line, with its start quoted. */
function lineAt(line: number, text: string): string {
  return `${line}행 ${quote(text)}`;
}

/** What is wrong with `memory.md` and how to fix it; the type list is `## 프로필, ## …`. */
export const MAIN_MEMORY_ERROR = {
  noType: (line: number, id: string, types: string) =>
    `${entryAt(line, id)}위에 분류 제목이 없습니다. 그 위에 “## 성향” 같은 분류 제목 줄을 추가하세요. 분류는 ${types}만 쓸 수 있습니다.`,
  noMeta: (line: number, id: string) =>
    `${entryAt(line, id)}아래에 “근거” 줄이 없습니다. 이 기억 아래에 다음 줄을 추가하세요: ${META_EXAMPLE}.`,
  badBasis: (line: number, id: string) =>
    `${entryAt(line, id)}근거가 올바르지 않습니다. “근거：” 뒤에는 사용자 원문, 사용자 확인, AI 추론만 쓸 수 있습니다.`,
  noStatus: (line: number, id: string) =>
    `${entryAt(line, id)}상태가 없습니다. 근거 줄에 “상태：유효”를 쓰세요. 상태는 유효, 정리 대기, 확인 대기만 쓸 수 있습니다.`,
  noSource: (line: number, id: string) =>
    `${entryAt(line, id)}출처가 없습니다. 근거 줄에 “출처：세션 ID/메시지 ID”를 쓰세요. 예: “출처：mvs_main/msg_1”.`,
  duplicateId: (line: number, id: string) =>
    `${entryAt(line, id)}번호가 앞의 기억과 중복됩니다. 기억마다 번호가 고유해야 하니, 쓰지 않은 번호로 바꾸세요.`,
  noId: (line: number, text: string) =>
    `${lineAt(line, text)}에 번호가 없습니다. 각 기억은 “- [m-번호] 내용”으로 시작합니다. 예: ${ENTRY_EXAMPLE}. 번호는 쓰지 않은 숫자로 하세요.`,
  orphan: (line: number, text: string) =>
    `${lineAt(line, text)}은(는) 어떤 기억에도 속하지 않습니다. 각 기억은 “- [m-번호] 내용”으로 시작합니다. 이 줄을 어느 기억에 합치거나 삭제하세요.`,
  secondExample: (line: number, text: string, id: string) =>
    `${lineAt(line, text)}: 기억 [${id}]에 이미 “예：” 줄이 있습니다. 기억마다 예시는 최대 한 줄입니다.`,
  secondMeta: (line: number, text: string, id: string) =>
    `${lineAt(line, text)}: 기억 [${id}]에 이미 “근거：” 줄이 있습니다. 남는 한 줄을 삭제하세요.`,
  badLine: (line: number, text: string) =>
    `${lineAt(line, text)}은(는) 기억의 형식이 아닙니다. 기억 하나에는 세 종류의 줄만 있습니다: “- [m-번호] 내용”, 선택 사항인 “예：……”, “근거：……”. 이 중 하나로 고치거나 삭제하세요.`,
  badType: (line: number, text: string, types: string) =>
    `${line}행의 분류 ${quote(text)}은(는) 알 수 없는 분류입니다. 분류는 ${types}만 쓸 수 있습니다.`,
} as const;

/** What is wrong with `forgotten.md`; `title` is the file's own heading. */
export const FORGOTTEN_MEMORY_ERROR = {
  noSource: (line: number, id: string) =>
    `${entryAt(line, id)}아래에 “출처” 줄이 없습니다. 그 아래에 다음 줄을 추가하세요: ${FORGOTTEN_SOURCE_EXAMPLE}.`,
  badSource: (line: number, id: string) =>
    `${entryAt(line, id)}출처가 없습니다. “출처：” 뒤에 세션 ID/메시지 ID를 쓰세요. 예: “출처：mvs_main/msg_1”.`,
  badStart: (line: number, text: string) =>
    `${lineAt(line, text)}의 시작이 올바르지 않습니다. 삭제한 기억은 각각 “- [m-번호] 내용”으로 시작하고(예: ${FORGOTTEN_ENTRY_EXAMPLE}), 다음 줄에 ${FORGOTTEN_SOURCE_EXAMPLE}을(를) 씁니다. 이 형식으로 고치거나 줄 전체를 삭제하세요.`,
  orphan: (line: number, text: string, title: string) =>
    `${lineAt(line, text)}은(는) 삭제한 어떤 기억에도 속하지 않습니다. 이 파일에는 제목 “${title}”과 삭제한 기억들만 있으며, 각 기억은 “- [m-번호] 내용”으로 시작합니다. 이 줄을 어느 기억에 합치거나 삭제하세요.`,
  badLine: (line: number, text: string) =>
    `${lineAt(line, text)}은(는) 이 파일의 형식이 아닙니다. 삭제한 기억 하나에는 두 줄만 있습니다: “- [m-번호] 내용”과 다음 줄의 “출처：……”. 이 중 하나로 고치거나 삭제하세요.`,
  secondSource: (line: number, text: string, id: string) =>
    `${lineAt(line, text)}: 기억 [${id}]에 이미 “출처：” 줄이 있습니다. 남는 한 줄을 삭제하세요.`,
} as const;

/** What is wrong with a daily record file. */
export const DAILY_MEMORY_ERROR = {
  badTitle: (date: string) => `1행은 이 기록의 날짜인 “# ${date}”이어야 합니다.`,
  badStart: (line: number, text: string) =>
    `${lineAt(line, text)}의 시작이 올바르지 않습니다. 각 기록은 “- [d-월일-순번] 분류 · 근거 · 상태”로 시작합니다. 예: “- [d-1021-01] 방식 · 사용자 원문 · 관찰 중”.`,
  badType: (line: number, id: string, type: string) =>
    `${line}행의 기록 [${id}] 분류 ${quote(type)}이(가) 올바르지 않습니다. 분류는 프로필, 성향, 방식, 위치만 쓸 수 있습니다.`,
  badBasis: (line: number, id: string, basis: string) =>
    `${line}행의 기록 [${id}] 근거 ${quote(basis)}이(가) 올바르지 않습니다. 근거는 사용자 원문, 사용자 확인, AI 추론만 쓸 수 있으며 뒤에 설명을 붙이지 않습니다.`,
  badStatus: (line: number, id: string, status: string) =>
    `${line}행의 기록 [${id}] 상태 ${quote(status)}이(가) 올바르지 않습니다. 일일 기록의 상태는 관찰 중, 지지 m-xx, 반대 m-xx, 승격됨 m-xx, 무효만 쓸 수 있습니다. “유효” “정리 대기” “확인 대기”는 주 기억 항목의 상태이며 일일 기록에는 쓰지 않습니다.`,
  duplicateId: (line: number, id: string) =>
    `${line}행의 기록 [${id}] 번호가 중복됩니다. 쓰지 않은 순번으로 바꾸세요.`,
  missingFields: (line: number, id: string, fields: readonly string[]) =>
    `${line}행의 기록 [${id}]에 ${fields.map((field) => `“${field}”`).join(', ')} 줄이 없습니다. 각 기록 아래에는 “현상：” “계기：” “기대：” “출처：” 네 줄이 있어야 하며, 각 줄 앞에 공백 두 칸을 둡니다.`,
  noSource: (line: number, id: string) =>
    `${line}행의 기록 [${id}]에 출처가 없습니다. “출처：” 뒤에 세션 ID/메시지 ID를 쓰세요. 예: “출처：mvs_main/msg_1”.`,
} as const;

/** One entry alone does not fit the main memory, whatever is evicted; the write is refused. */
export function memoryEntryTooLarge(input: {
  readonly id: string;
  readonly tokens: number;
  readonly limit: number;
}): string {
  return `기억 [${input.id}] 하나만으로 ${input.tokens} token이라 주 기억의 상한 ${input.limit} token을 넘어 이번에는 쓰지 않았습니다. ${input.limit} token 이내로 줄인 뒤 다시 쓰세요.`;
}

/**
 * A memory model's file write that broke the format or a rule: the file is saved as written,
 * and the run is discarded unless the model fixes it before it ends.
 */
export function memoryWriteInvalid(path: string, reason: string): string {
  return `${path}에 썼지만 검사를 통과하지 못했습니다: ${reason}\n이번 작업 안에서 바로잡으세요. 작업이 끝날 때까지 통과하지 못하면 이번 변경은 모두 무효가 됩니다.`;
}

/**
 * The consolidator's MEMORY.md is over the limit after a write: it can still merge; whatever is
 * over at the end leaves oldest first.
 */
export function memoryOverLimitNotice(path: string, tokens: number, limit: number): string {
  return `${path}에 썼습니다. MEMORY.md는 지금 ${tokens} token으로 상한 ${limit} token을 넘었습니다. 먼저 같은 종류의 항목을 합치세요. 작업이 끝날 때도 넘으면 시스템이 갱신 날짜가 가장 오래된 항목부터 주 기억에서 옮깁니다.`;
}

/** A file the memory directory does not hold, or one too large to keep. */
export const MEMORY_FILE_ERROR = {
  notMemory:
    '이것은 Bunny의 기억 파일이 아닙니다. 기억 디렉터리에는 memory.md, forgotten.md와 daily/년/월/일.md만 있습니다.',
  tooLarge: '파일이 2 MB를 넘습니다. 내용을 일부 삭제한 뒤 저장하세요.',
} as const;
