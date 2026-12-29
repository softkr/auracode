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
  return `Today is ${input.today}. IDs of new main memory entries start at m-${String(input.nextEntryNumber).padStart(2, '0')}; never reuse an old ID. First read all the inputs to the end, then edit the files as the prompt says. Writable files: ${input.writable.join(', ')}. The main memory may hold at most ${input.maxMemoryTokens} tokens. Stop calling tools when you are done. The final reply does not count as output.`;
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
  return `## ${message.sessionId}/${message.messageId} ${message.at} ${message.role}${message.processed ? ' processed, for understanding only' : ''}\n${message.text}\n`;
}

/** A tool event of the conversation, cut to a line. */
export function conversationToolEvent(toolName: string, text: string): string {
  return `[tool call] ${toolName} ${text}`;
}

// Memory file format errors (bunny/memory/format.ts, file-store.ts).

export function memoryFormatError(diskName: string, reason: string): string {
  return `The memory file memory/${diskName} is not in the right format. ${reason}`;
}

export const MEMORY_STATE_BROKEN =
  'Bunny\'s memory state file .memory-state.json is damaged, so nothing new can be remembered for now. The user can repair it: open Bunny settings > 기억 (Memory) and press “복구” (Repair) next to “기억 복구” (Repair memory). The file is rebuilt from memory/memory.md, and the memories themselves do not change.';

const META_EXAMPLE =
  '“  근거：사용자 원문 · 출처：mvs_main/msg_1 · 지지 1 회 · 상태：유효 · 최초 2026-10-20 · 갱신 2026-10-20”';
const ENTRY_EXAMPLE = '“- [m-12] Give the conclusion first in replies”';
const FORGOTTEN_ENTRY_EXAMPLE = '“- [m-02] Send meeting minutes to the group chat”';
const FORGOTTEN_SOURCE_EXAMPLE = '“  출처：mvs_main/msg_1 · 삭제 2026-10-31”';
/** The Korean values the memory files use, each with its meaning. */
const BASIS_VALUES =
  '사용자 원문 (user\'s own words), 사용자 확인 (confirmed by the user) or AI 추론 (AI inference)';
const STATUS_VALUES =
  '유효 (active), 정리 대기 (waiting to be organized) or 확인 대기 (waiting for confirmation)';

/** The start of a line, short enough to quote in a message. */
function quote(line: string): string {
  return `“${line.length > 40 ? `${line.slice(0, 40)}…` : line}”`;
}

/** An entry, by the line it starts on. */
function entryAt(line: number, id: string): string {
  return `Line ${line}, memory [${id}]:`;
}

/** A daily record, by the line it starts on. */
function recordAt(line: number, id: string): string {
  return `Line ${line}, record [${id}]:`;
}

/** A line, with its start quoted. */
function lineAt(line: number, text: string): string {
  return `Line ${line} ${quote(text)}:`;
}

/** What is wrong with `memory.md` and how to fix it; the type list is `## 프로필, ## …`. */
export const MAIN_MEMORY_ERROR = {
  noType: (line: number, id: string, types: string) =>
    `${entryAt(line, id)} there is no type heading above it. Add a type heading line such as “## 성향” above it. The only types are ${types}.`,
  noMeta: (line: number, id: string) =>
    `${entryAt(line, id)} there is no “근거” (basis) line below it. Add this line below the memory: ${META_EXAMPLE}.`,
  badBasis: (line: number, id: string) =>
    `${entryAt(line, id)} the basis is wrong. Only ${BASIS_VALUES} may follow “근거：”.`,
  noStatus: (line: number, id: string) =>
    `${entryAt(line, id)} the status is missing. Write “상태：유효” in the 근거 line. The status may only be ${STATUS_VALUES}.`,
  noSource: (line: number, id: string) =>
    `${entryAt(line, id)} the source is missing. Write “출처：<session ID>/<message ID>” in the 근거 line, for example “출처：mvs_main/msg_1”.`,
  duplicateId: (line: number, id: string) =>
    `${entryAt(line, id)} an earlier memory already has this number. Each memory needs a number of its own; change it to an unused one.`,
  noId: (line: number, text: string) =>
    `${lineAt(line, text)} the number is missing. Each memory starts with “- [m-<number>] <content>”, for example ${ENTRY_EXAMPLE}. Use a number that is not taken.`,
  orphan: (line: number, text: string) =>
    `${lineAt(line, text)} this line belongs to no memory. Each memory starts with “- [m-<number>] <content>”. Merge this line into a memory or delete it.`,
  secondExample: (line: number, text: string, id: string) =>
    `${lineAt(line, text)} memory [${id}] already has an “예：” (example) line. A memory has at most one example line.`,
  secondMeta: (line: number, text: string, id: string) =>
    `${lineAt(line, text)} memory [${id}] already has a “근거：” (basis) line. Delete the extra one.`,
  badLine: (line: number, text: string) =>
    `${lineAt(line, text)} this is not in the format of a memory. A memory has only three kinds of lines: “- [m-<number>] <content>”, an optional “예：……”, and “근거：……”. Rewrite the line as one of these or delete it.`,
  badType: (line: number, text: string, types: string) =>
    `${lineAt(line, text)} unknown type heading. The only types are ${types}.`,
} as const;

/** What is wrong with `forgotten.md`; `title` is the file's own heading. */
export const FORGOTTEN_MEMORY_ERROR = {
  noSource: (line: number, id: string) =>
    `${entryAt(line, id)} there is no “출처” (source) line below it. Add this line below it: ${FORGOTTEN_SOURCE_EXAMPLE}.`,
  badSource: (line: number, id: string) =>
    `${entryAt(line, id)} the source is missing. Write <session ID>/<message ID> after “출처：”, for example “출처：mvs_main/msg_1”.`,
  badStart: (line: number, text: string) =>
    `${lineAt(line, text)} the start is wrong. Each deleted memory starts with “- [m-<number>] <content>” (for example ${FORGOTTEN_ENTRY_EXAMPLE}), and the next line is ${FORGOTTEN_SOURCE_EXAMPLE}. Rewrite it in this format or delete the whole line.`,
  orphan: (line: number, text: string, title: string) =>
    `${lineAt(line, text)} this line belongs to no deleted memory. This file holds only the title “${title}” and the deleted memories, each starting with “- [m-<number>] <content>”. Merge this line into a memory or delete it.`,
  badLine: (line: number, text: string) =>
    `${lineAt(line, text)} this is not in the format of this file. A deleted memory has only two lines: “- [m-<number>] <content>” and, on the next line, “출처：……”. Rewrite the line as one of these or delete it.`,
  secondSource: (line: number, text: string, id: string) =>
    `${lineAt(line, text)} memory [${id}] already has an “출처：” (source) line. Delete the extra one.`,
} as const;

/** What is wrong with a daily record file. */
export const DAILY_MEMORY_ERROR = {
  badTitle: (date: string) => `Line 1 must be the date of this record file: “# ${date}”.`,
  badStart: (line: number, text: string) =>
    `${lineAt(line, text)} the start is wrong. Each record starts with “- [d-<MMDD>-<sequence number>] <type> · <basis> · <status>”, for example “- [d-1021-01] 방식 · 사용자 원문 · 관찰 중”.`,
  badType: (line: number, id: string, type: string) =>
    `${recordAt(line, id)} the type ${quote(type)} is wrong. The type may only be 프로필 (profile), 성향 (tendencies), 방식 (ways of working) or 위치 (location).`,
  badBasis: (line: number, id: string, basis: string) =>
    `${recordAt(line, id)} the basis ${quote(basis)} is wrong. The basis may only be ${BASIS_VALUES}, written in Korean with no explanation after it.`,
  badStatus: (line: number, id: string, status: string) =>
    `${recordAt(line, id)} the status ${quote(status)} is wrong. The status of a daily record may only be 관찰 중 (under observation), 지지 m-xx (supports), 반대 m-xx (contradicts), 승격됨 m-xx (promoted) or 무효 (invalid). “유효”, “정리 대기” and “확인 대기” are statuses of main memory entries and are not used in daily records.`,
  duplicateId: (line: number, id: string) =>
    `${recordAt(line, id)} this number is already used. Change it to an unused sequence number.`,
  missingFields: (line: number, id: string, fields: readonly string[]) =>
    `${recordAt(line, id)} missing lines: ${fields.map((field) => `“${field}”`).join(', ')}. Below each record there must be four lines, “현상：” (phenomenon), “계기：” (trigger), “기대：” (expectation) and “출처：” (source), each indented by two spaces.`,
  noSource: (line: number, id: string) =>
    `${recordAt(line, id)} the source is missing. Write <session ID>/<message ID> after “출처：”, for example “출처：mvs_main/msg_1”.`,
} as const;

/** One entry alone does not fit the main memory, whatever is evicted; the write is refused. */
export function memoryEntryTooLarge(input: {
  readonly id: string;
  readonly tokens: number;
  readonly limit: number;
}): string {
  return `Memory [${input.id}] alone takes ${input.tokens} tokens, over the main memory limit of ${input.limit} tokens, so nothing was written this time. Shorten it to within ${input.limit} tokens and write it again.`;
}

/**
 * A memory model's file write that broke the format or a rule: the file is saved as written,
 * and the run is discarded unless the model fixes it before it ends.
 */
export function memoryWriteInvalid(path: string, reason: string): string {
  return `Wrote ${path}, but it did not pass the check: ${reason}\nFix it within this run. If it still does not pass when the run ends, all changes of this run are discarded.`;
}

/**
 * The consolidator's MEMORY.md is over the limit after a write: it can still merge; whatever is
 * over at the end leaves oldest first.
 */
export function memoryOverLimitNotice(path: string, tokens: number, limit: number): string {
  return `Wrote ${path}. MEMORY.md now takes ${tokens} tokens, over the limit of ${limit} tokens. Merge similar entries first. If it is still over when the run ends, the system moves entries out of the main memory, those with the oldest update date first.`;
}

/** A file the memory directory does not hold, or one too large to keep. */
export const MEMORY_FILE_ERROR = {
  notMemory:
    'This is not one of Bunny\'s memory files. The memory directory holds only memory.md, forgotten.md and daily/<YYYY>/<MM>/<DD>.md.',
  tooLarge: 'The file is over 2 MB. Delete some of its content, then save it.',
} as const;
