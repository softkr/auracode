import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';
import {
  MEMORY_TYPES,
  type ForgottenMemory,
  type MemoryEntry,
  type MemoryFiles,
  type MemoryType,
} from './contracts.js';
import { memoryDiskName } from './disk-layout.js';
import {
  bunnyMemoryBlock,
  DAILY_MEMORY_ERROR,
  FORGOTTEN_MEMORY_ERROR,
  MAIN_MEMORY_ERROR,
  MEMORY_FILE_ERROR,
  MEMORY_INJECTION_TAIL,
  memoryFormatError,
  memoryInjectionGroup,
  memoryInjectionLine,
} from '../../coordinator-text/index.js';

/** Upper bound of the main memory: the whole `memory.md`, and the injected block. */
export const MAX_MEMORY_TOKENS = 5000;
export const EMPTY_MEMORY = '# Bunny가 기억하는 것\n';
export const EMPTY_FORGOTTEN = '# 사용자가 삭제한 기억\n';

/** Fixed text of memory files written before the format moved from Chinese to Korean. */
const LEGACY_MEMORY_LINES: Readonly<Record<string, string>> = {
  '# Bunny 记得的事': '# Bunny가 기억하는 것',
  '# 用户删除的记忆': '# 사용자가 삭제한 기억',
  '# 超出上限移出的记忆': '# 한도를 넘어 옮긴 기억',
  '## 画像': '## 프로필',
  '## 倾向': '## 성향',
  '## 做法': '## 방식',
  '## 去处': '## 위치',
  '## 记录': '## 기록',
  '## 整理记录': '## 정리 기록',
};
const LEGACY_MEMORY_FIELDS: readonly (readonly [RegExp, string])[] = [
  [/用户原话/gu, '사용자 원문'],
  [/用户确认/gu, '사용자 확인'],
  [/AI ?推断/gu, 'AI 추론'],
  [/(?<=^|· )依据：/gu, '근거：'],
  [/(?<=^|· )出处：/gu, '출처：'],
  [/(?<=^|· )状态：/gu, '상태：'],
  [/(?<=^|· )分类：/gu, '분류：'],
  [/(?<=상태：)有效/gu, '유효'],
  [/(?<=상태：)待整理/gu, '정리 대기'],
  [/(?<=상태：)待确认/gu, '확인 대기'],
  [/(?<=· )支持 (\d+) 次/gu, '지지 $1 회'],
  [/(?<=· )支持 (?=m-)/gu, '지지 '],
  [/(?<=· )反对 (?=m-)/gu, '반대 '],
  [/(?<=· )已晋升 (?=m-)/gu, '승격됨 '],
  [/(?<=· )待观察/gu, '관찰 중'],
  [/(?<=· )不再成立/gu, '무효'],
  [/(?<=· )首次 (?=\d)/gu, '최초 '],
  [/(?<=· )更新 (?=\d)/gu, '갱신 '],
  [/(?<=· )删除于 (?=\d)/gu, '삭제 '],
  [/(?<=· )移出于 (?=\d)/gu, '제외 '],
  [/(?<=\] )画像(?= · )/gu, '프로필'],
  [/(?<=\] )倾向(?= · )/gu, '성향'],
  [/(?<=\] )做法(?= · )/gu, '방식'],
  [/(?<=\] )去处(?= · )/gu, '위치'],
];
const LEGACY_MEMORY_LABELS: readonly (readonly [string, string])[] = [
  ['例：', '예：'],
  ['现象：', '현상：'],
  ['触发：', '계기：'],
  ['期待：', '기대：'],
];

/** Rewrites the markers of a Chinese-format memory file; what the entries say is untouched. */
export function upgradeLegacyMemory(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      const fixed = LEGACY_MEMORY_LINES[trimmed];
      if (fixed) return fixed;
      const indent = line.slice(0, line.length - line.trimStart().length);
      const label = LEGACY_MEMORY_LABELS.find(([old]) => trimmed.startsWith(old));
      if (label) return `${indent}${label[1]}${line.trimStart().slice(label[0].length)}`;
      // Only a record's header and its field line hold markers; other lines are the user's words.
      if (!/^(?:- \[d-\d{4}-\d+\] |依据：|出处：|分类：)/u.test(trimmed)) return line;
      return `${indent}${LEGACY_MEMORY_FIELDS.reduce((value, [old, next]) => value.replace(old, next), line.trimStart())}`;
    })
    .join('\n');
}

const isMemoryFile = (name: string) =>
  name === 'MEMORY.md' || name === 'forgotten.md' || /^daily\/\d{4}-\d{2}-\d{2}\.md$/u.test(name);
export const dateKey = (ms: number) => {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
export const sourcesIn = (text: string): string[] => [
  ...new Set(text.match(/mvs_[\w-]+\/[\w-]+/gu) ?? []),
];
export const oneLine = (text: string) => text.replace(/[\r\n]+/gu, ' ').trim();

const TYPE_LIST = MEMORY_TYPES.map((value) => `## ${value}`).join('、');

/**
 * The one token count of Bunny's memory: the eviction after a write and the consolidator's check
 * count the whole `memory.md`, the injection counts its `<bunny-memory>` block.
 */
export function memoryTokens(text: string): number {
  return countTokens(text, { disallowedSpecial: new Set() });
}

/** Whether a main memory file, or an injected block, is over the limit. */
export const overMemoryLimit = (text: string) => memoryTokens(text) > MAX_MEMORY_TOKENS;

/** Tokens of an entry alone: the smallest main memory that holds it. */
export const entryTokens = (entry: MemoryEntry) => memoryTokens(serializeMemory([entry]));

/** Oldest first: by update date, then by entry number. The order eviction takes entries in. */
function oldestFirst<T extends Pick<MemoryEntry, 'id' | 'updated'>>(entries: readonly T[]): T[] {
  const date = (a: T, b: T) => Number(a.updated > b.updated) - Number(a.updated < b.updated);
  return [...entries].sort((a, b) => date(a, b) || Number(a.id.slice(2)) - Number(b.id.slice(2)));
}

/**
 * The main memory within the limit: the oldest entries leave first until the whole file fits,
 * whatever their type or basis. Entries keep their file order.
 */
export function fitMemory(entries: readonly MemoryEntry[]): {
  kept: MemoryEntry[];
  evicted: MemoryEntry[];
} {
  const evicted: MemoryEntry[] = [];
  const queue = oldestFirst(entries);
  let kept = [...entries];
  while (kept.length && overMemoryLimit(serializeMemory(kept))) {
    const oldest = queue.shift()!;
    evicted.push(oldest);
    kept = kept.filter((entry) => entry !== oldest);
  }
  return { kept, evicted };
}

/**
 * Parses the main memory. A format error says, in Korean, which line or entry is wrong and
 * how to fix it: every entry needs a type heading, an ID, a basis, a status and a source.
 */
export function parseMemory(text: string): MemoryEntry[] {
  if (!text.trim()) return [];
  const entries: MemoryEntry[] = [];
  let type: MemoryType | undefined;
  let current: { id: string; content: string; example?: string; meta?: string } | undefined;
  let currentLine = 0;
  const flush = () => {
    if (!current) return;
    const id = current.id;
    const meta = current.meta;
    if (!type) throw new Error(MAIN_MEMORY_ERROR.noType(currentLine, id, TYPE_LIST));
    if (!meta) throw new Error(MAIN_MEMORY_ERROR.noMeta(currentLine, id));
    const basis = meta.match(/^근거：(사용자 원문|사용자 확인|AI 추론)/u)?.[1] as MemoryEntry['basis'];
    if (!basis) throw new Error(MAIN_MEMORY_ERROR.badBasis(currentLine, id));
    const status = meta.match(/상태：(유효|정리 대기|확인 대기)/u)?.[1] as MemoryEntry['status'];
    if (!status) throw new Error(MAIN_MEMORY_ERROR.noStatus(currentLine, id));
    const sources = sourcesIn(meta);
    if (!sources.length) throw new Error(MAIN_MEMORY_ERROR.noSource(currentLine, id));
    if (entries.some((entry) => entry.id === id))
      throw new Error(MAIN_MEMORY_ERROR.duplicateId(currentLine, id));
    entries.push({
      ...current,
      type,
      basis,
      status,
      sources,
      first: meta.match(/최초 ([\d-]+)/u)?.[1] ?? '',
      updated: meta.match(/갱신 ([\d-]+)/u)?.[1] ?? '',
    });
    current = undefined;
  };
  const continuation = (line: string, number: number) => {
    if (line.startsWith('- ')) throw new Error(MAIN_MEMORY_ERROR.noId(number, line));
    if (!current) throw new Error(MAIN_MEMORY_ERROR.orphan(number, line));
    if (line.startsWith('예：')) {
      if (current.example !== undefined)
        throw new Error(MAIN_MEMORY_ERROR.secondExample(number, line, current.id));
      current.example = line.slice(2);
    } else if (line.startsWith('근거：')) {
      if (current.meta !== undefined)
        throw new Error(MAIN_MEMORY_ERROR.secondMeta(number, line, current.id));
      current.meta = line;
    } else {
      throw new Error(MAIN_MEMORY_ERROR.badLine(number, line));
    }
  };
  for (const [index, raw] of text.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    const number = index + 1;
    if (!line || line === EMPTY_MEMORY.trim()) continue;
    if (line.startsWith('## ')) {
      flush();
      type = MEMORY_TYPES.find((value) => line === `## ${value}`);
      if (!type) throw new Error(MAIN_MEMORY_ERROR.badType(number, line, TYPE_LIST));
    } else if (/^- \[m-\d+\] .+/u.test(line)) {
      flush();
      const match = line.match(/^- \[(m-\d+)\] (.+)$/u)!;
      current = { id: match[1]!, content: match[2]! };
      currentLine = number;
    } else continuation(line, number);
  }
  flush();
  return entries;
}

export function serializeMemory(entries: readonly MemoryEntry[]): string {
  return (
    EMPTY_MEMORY +
    MEMORY_TYPES.map((type) => {
      const group = entries.filter((entry) => entry.type === type);
      if (!group.length) return '';
      const records = group
        .map((entry) =>
          [
            `- [${entry.id}] ${oneLine(entry.content)}\n`,
            entry.example ? `  예：${oneLine(entry.example)}\n` : '',
            `  근거：${entry.basis} · 출처：${entry.sources.join('；')} · 지지 ${entry.sources.length} 회 · 상태：${entry.status} · 최초 ${entry.first} · 갱신 ${entry.updated}\n`,
          ].join(''),
        )
        .join('');
      return `\n## ${type}\n${records}`;
    }).join('')
  );
}

const EMPTY_ARCHIVE = '# 한도를 넘어 옮긴 기억\n';

/**
 * The archive with these evicted entries appended as they were in the main memory (ID, text,
 * example, basis, sources, dates), each followed by its type and the local time it left.
 */
export function appendArchive(
  archive: string,
  entries: readonly MemoryEntry[],
  atMs: number,
): string {
  const at = new Date(atMs);
  const time = `${dateKey(atMs)} ${[at.getHours(), at.getMinutes(), at.getSeconds()]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')}`;
  const records = entries.map((entry) => {
    const lines = serializeMemory([entry]).split('\n');
    // The entry's own lines, without the file title and its type heading.
    const own = lines.slice(lines.findIndex((line) => line.startsWith('- [')));
    return `${own.join('\n').trimEnd()}\n  분류：${entry.type} · 제외 ${time}\n`;
  });
  return `${(archive || EMPTY_ARCHIVE).trimEnd()}\n\n${records.join('')}`;
}

/** Entry numbers the archive holds, for the ID high-water mark. */
export function archivedEntryNumbers(archive: string): number[] {
  return [...archive.matchAll(/^- \[m-(\d+)\] /gmu)].map((match) => Number(match[1]));
}

/**
 * A memory file whose content cannot be parsed; the user can repair it from settings.
 * The message names the file as it is on disk, below Bunny's home (`memory/memory.md`),
 * and says in Korean what is wrong and how to fix it.
 */
export class BunnyMemoryFormatError extends Error {
  constructor(
    readonly file: string,
    cause: unknown,
  ) {
    super(
      memoryFormatError(
        memoryDiskName(file),
        cause instanceof Error ? cause.message : String(cause),
      ),
      { cause },
    );
    this.name = 'BunnyMemoryFormatError';
  }
}

export function validateFiles(files: MemoryFiles): void {
  for (const [name, text] of Object.entries(files)) {
    try {
      if (!isMemoryFile(name)) throw new Error(MEMORY_FILE_ERROR.notMemory);
      if (Buffer.byteLength(text) > 2 * 1024 * 1024) throw new Error(MEMORY_FILE_ERROR.tooLarge);
      if (name === 'MEMORY.md') parseMemory(text);
      if (name === 'forgotten.md') parseForgotten(text);
      if (name.startsWith('daily/')) validateDaily(name, text);
    } catch (error) {
      throw new BunnyMemoryFormatError(name, error);
    }
  }
}

/**
 * Parses the deleted memories. Each is written like a main-memory entry: `- [m-02] 내용`,
 * then `  출처：<세션>/<메시지> · 삭제 <날짜>`. A format error says, in Korean, which line
 * is wrong and how to fix it.
 */
export function parseForgotten(text: string): ForgottenMemory[] {
  const rules: ForgottenMemory[] = [];
  let current: { id: string; content: string; source?: string; line: number } | undefined;
  const flush = () => {
    if (!current) return;
    if (current.source === undefined)
      throw new Error(FORGOTTEN_MEMORY_ERROR.noSource(current.line, current.id));
    const sources = sourcesIn(current.source);
    if (!sources.length)
      throw new Error(FORGOTTEN_MEMORY_ERROR.badSource(current.line, current.id));
    rules.push({
      id: current.id,
      content: current.content,
      sources,
      deletedOn: current.source.match(/삭제 (\d{4}-\d{2}-\d{2})/u)?.[1] ?? '',
    });
    current = undefined;
  };
  for (const [index, raw] of text.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    if (!line || line === EMPTY_FORGOTTEN.trim()) continue;
    const number = index + 1;
    const entry = line.match(/^- \[(m-\d+)\] (.+)$/u);
    if (entry) {
      flush();
      current = { id: entry[1]!, content: entry[2]!, line: number };
    } else if (line.startsWith('- '))
      throw new Error(FORGOTTEN_MEMORY_ERROR.badStart(number, line));
    else if (!current)
      throw new Error(FORGOTTEN_MEMORY_ERROR.orphan(number, line, EMPTY_FORGOTTEN.trim()));
    else if (!line.startsWith('출처：'))
      throw new Error(FORGOTTEN_MEMORY_ERROR.badLine(number, line));
    else if (current.source !== undefined)
      throw new Error(FORGOTTEN_MEMORY_ERROR.secondSource(number, line, current.id));
    else current.source = line;
  }
  flush();
  return rules;
}

export function serializeForgotten(rules: readonly ForgottenMemory[]): string {
  if (!rules.length) return EMPTY_FORGOTTEN;
  const entries = rules.map(
    (rule) =>
      `- [${rule.id}] ${oneLine(rule.content)}\n  출처：${rule.sources.join('；')}${rule.deletedOn ? ` · 삭제 ${rule.deletedOn}` : ''}\n`,
  );
  return `${EMPTY_FORGOTTEN}\n${entries.join('')}`;
}
const DAILY_HEADER =
  /^- \[(d-\d{4}-\d+)\] (프로필|성향|방식|위치) · (사용자 원문|사용자 확인|AI ?추론) · (관찰 중|(?:지지|반대|승격됨) m-\d+|무효)/u;
const DAILY_FIELDS = ['현상：', '계기：', '기대：', '출처：'];

/**
 * A daily record written with `AI추론` means `AI 추론`: header lines are written back with the
 * space, the one form the memory files use.
 */
export function normalizeDailyBasis(text: string): string {
  return text.replace(
    /^(- \[d-\d{4}-\d+\] (?:프로필|성향|방식|위치) · )AI추론(?= · |$)/gmu,
    '$1AI 추론',
  );
}

/** What is wrong with a record's first line: the part that is wrong, and what it may be. */
function dailyHeaderError(line: number, header: string): string {
  const parts = /^- \[(d-\d{4}-\d+)\] (.*)$/u.exec(header);
  if (!parts) return DAILY_MEMORY_ERROR.badStart(line, header);
  const id = parts[1]!;
  const [type = '', basis = '', status = ''] = parts[2]!.split(' · ');
  if (!(MEMORY_TYPES as readonly string[]).includes(type))
    return DAILY_MEMORY_ERROR.badType(line, id, type);
  if (!/^(?:사용자 원문|사용자 확인|AI ?추론)$/u.test(basis))
    return DAILY_MEMORY_ERROR.badBasis(line, id, basis);
  if (!/^(?:관찰 중|(?:지지|반대|승격됨) m-\d+|무효)/u.test(status))
    return DAILY_MEMORY_ERROR.badStatus(line, id, status);
  return DAILY_MEMORY_ERROR.badStart(line, header);
}

function validateDaily(name: string, text: string): void {
  const date = name.slice(6, -3);
  if (!text.startsWith(`# ${date}\n`)) throw new Error(DAILY_MEMORY_ERROR.badTitle(date));
  const ids = new Set<string>();
  let offset = 0;
  for (const [index, block] of text.split(/(?=^- \[d-)/mu).entries()) {
    const line = text.slice(0, offset).split('\n').length;
    offset += block.length;
    if (index === 0) continue;
    const record = block.split('\n## 정리 기록')[0]!;
    const id = record.match(DAILY_HEADER)?.[1];
    if (!id) throw new Error(dailyHeaderError(line, record.split('\n')[0]!));
    if (ids.has(id)) throw new Error(DAILY_MEMORY_ERROR.duplicateId(line, id));
    const missing = DAILY_FIELDS.filter((field) => !record.includes(`  ${field}`));
    if (missing.length) throw new Error(DAILY_MEMORY_ERROR.missingFields(line, id, missing));
    if (!sourcesIn(record).length) throw new Error(DAILY_MEMORY_ERROR.noSource(line, id));
    ids.add(id);
  }
}

export function appendDaily(files: MemoryFiles, date: string, record: string): void {
  const name = `daily/${date}.md`;
  const current = files[name] ?? `# ${date}\n\n## 기록\n`;
  const index = current.indexOf('\n## 정리 기록');
  files[name] =
    index < 0
      ? `${current.trimEnd()}\n${record}\n`
      : `${current.slice(0, index).trimEnd()}\n${record}\n${current.slice(index)}`;
}

/**
 * The `<bunny-memory>` block. Only entries in effect are injected: an entry the recorder
 * added (정리 대기) or one with counter-evidence or unverified provenance (확인 대기) waits in
 * memory.md until the consolidator settles it, so a wrong note never reaches every Turn.
 * A block over the limit (memory.md changed outside the app) leaves out the oldest entries,
 * never the newest.
 */
export function memoryInjection(all: readonly MemoryEntry[]): string {
  let entries = all.filter((entry) => entry.status === '유효');
  const queue = oldestFirst(entries);
  let block = renderInjection(entries);
  while (block && overMemoryLimit(block)) {
    const oldest = queue.shift();
    entries = entries.filter((entry) => entry !== oldest);
    block = renderInjection(entries);
  }
  return block;
}
function renderInjection(entries: readonly MemoryEntry[]): string {
  if (!entries.length) return '';
  const groups: string[] = [];
  for (const type of ['방식', '프로필', '성향', '위치'] as const) {
    const lines = entries
      .filter((value) => value.type === type)
      .map((entry) =>
        memoryInjectionLine({
          content: entry.content,
          ...(entry.example ? { example: entry.example } : {}),
          basis: entry.basis,
          repeated: entry.sources.length > 1,
        }),
      );
    if (lines.length) groups.push(memoryInjectionGroup(type, lines));
  }
  const content = groups.join('\n').replace(/</gu, '&lt;').replace(/>/gu, '&gt;');
  const updated =
    entries
      .map((entry) => entry.updated)
      .sort()
      .at(-1)
      ?.replace(/[^\d-]/gu, '') ?? '';
  return bunnyMemoryBlock(updated, [content, MEMORY_INJECTION_TAIL]);
}
