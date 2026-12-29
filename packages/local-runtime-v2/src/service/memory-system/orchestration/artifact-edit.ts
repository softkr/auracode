/**
 * MEMORY.md / memory_summary.md의 프로그램 수준 해석과 직접 편집 도구(§5.6, §5.8).
 *
 * 산출물 항목의 계약 형태(§6.2): `- `로 시작하는 목록 항목 + 들여쓴 이어지는 줄이며, 그중 한 줄은 반드시
 * `출처: `로 시작해 출처 Session을 나열한다. 프로그램은 이 접두사에 의존해 결정적으로 제외하고 직접 편집한다.
 */

import { formatProductTime } from '@mavis/shared/product-time';
import { countTokens as countO200kBaseTokens } from 'gpt-tokenizer/encoding/o200k_base';

import { REDACTION_MARK, redactMemorySecrets } from '../secret-redactor.js';
import { noteFilePath, type SummaryEdit } from './memory-files.js';

interface ArtifactEntry {
  /** 항목의 모든 줄(bullet 줄과 들여쓴 이어지는 줄 포함). */
  readonly lines: readonly string[];
  /** "출처:" 표기 줄에서 해석한 출처 Session. 표기가 없으면 빈 배열. */
  readonly sourceSessionIds: readonly string[];
}

const SOURCE_LINE_RE = /^\s*(?:출처|来源):\s*(.+)$/u;

/** 산출물을 줄 단위로 「항목 블록 / 그 밖의 줄」 순서열로 자른다. 삭제, 재구성, 채택 검증에 쓴다. */
function splitEntries(markdown: string): (ArtifactEntry | string)[] {
  const lines = markdown.split('\n');
  const parts: (ArtifactEntry | string)[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    if (!/^- /u.test(line)) {
      parts.push(line);
      index += 1;
      continue;
    }
    const block: string[] = [line];
    index += 1;
    while (index < lines.length && /^\s+\S/u.test(lines[index]!)) {
      block.push(lines[index]!);
      index += 1;
    }
    parts.push({ lines: block, sourceSessionIds: parseSourceIds(block) });
  }
  return parts;
}

function parseSourceIds(block: readonly string[]): readonly string[] {
  for (const line of block) {
    const match = SOURCE_LINE_RE.exec(line);
    if (!match) continue;
    const meta = match[1]!;
    // "출처: <id>[, <id>…] · <project?> · <date> · keywords: …" —— 첫 번째 `·` 앞이 id 목록이다.
    const idsPart = meta.split('·')[0] ?? '';
    return idsPart
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return [];
}

/** 산출물에 나타난 모든 출처 Session(§5.6 changes 합성의 removed 근거). */
export function listArtifactSourceIds(markdown: string): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const part of splitEntries(markdown)) {
    if (typeof part === 'string') continue;
    for (const id of part.sourceSessionIds) ids.add(id);
  }
  return ids;
}

/** 출처 시간은 수집 기록을 따르며, 모델이 남긴 밀리초 필드와 이전 날짜는 발행 전에 일괄 렌더링한다. */
export function formatArtifactSourceDates(
  markdown: string,
  capturedAtBySession: ReadonlyMap<string, number>,
  timeZone?: string,
): string {
  return splitEntries(markdown)
    .flatMap((part) => {
      if (typeof part === 'string') return [part];
      const timestamps = part.sourceSessionIds
        .map((id) => capturedAtBySession.get(id))
        .filter((value): value is number => value !== undefined);
      if (timestamps.length === 0) return part.lines;
      const date = formatProductTime(Math.max(...timestamps), {
        preset: 'audit-date',
        locale: 'ko-KR',
        timeZone,
      });
      if (!date) return part.lines;
      return part.lines.map((line) => {
        if (!SOURCE_LINE_RE.test(line)) return line;
        const [source = '', ...fields] = line.split('·');
        const metadata = fields.map((field) => field.trim());
        const withoutDate = metadata.filter(
          (field) => !/^(?:captured_at_ms:\s*\d+|\d{4}-\d{2}-\d{2})$/u.test(field),
        );
        const keywordsIndex = withoutDate.findIndex((field) => field.startsWith('keywords:'));
        withoutDate.splice(keywordsIndex < 0 ? withoutDate.length : keywordsIndex, 0, date);
        return `${source.trimEnd()} · ${withoutDate.join(' · ')}`;
      });
    })
    .join('\n');
}

/** 출처 표기가 주어진 집합에 걸리는 항목 블록을 삭제한다(제외 정리와 세션 전체 망각이 함께 쓴다, §5.8). */
export function removeEntriesBySource(
  markdown: string,
  sessionIds: ReadonlySet<string>,
): { readonly markdown: string; readonly removed: number } {
  if (sessionIds.size === 0) return { markdown, removed: 0 };
  let removed = 0;
  const out: string[] = [];
  for (const part of splitEntries(markdown)) {
    if (typeof part === 'string') {
      out.push(part);
      continue;
    }
    if (part.sourceSessionIds.some((id) => sessionIds.has(id))) {
      removed += 1;
      continue;
    }
    out.push(...part.lines);
  }
  return { markdown: collapseBlankRuns(out).join('\n'), removed };
}

/** 줄 단위 글자 그대로 일치 삭제(일부 내용 망각의 직접 편집, §5.8). 일치한 줄은 들여쓴 이어지는 줄과 함께 삭제한다. */
export function removeLinesMatching(
  markdown: string,
  targetText: string,
): { readonly markdown: string; readonly removed: number } {
  const needle = targetText.trim();
  if (needle.length === 0) return { markdown, removed: 0 };
  let removed = 0;
  const out: string[] = [];
  for (const part of splitEntries(markdown)) {
    if (typeof part === 'string') {
      if (part.trim() === needle || part.includes(needle)) {
        removed += 1;
        continue;
      }
      out.push(part);
      continue;
    }
    if (part.lines.some((line) => line.includes(needle))) {
      removed += 1;
      continue;
    }
    out.push(...part.lines);
  }
  return { markdown: collapseBlankRuns(out).join('\n'), removed };
}

/** 간단한 줄 단위 diff(공통 접두/접미 잘라내기). changes.md 표시용이며 같은 입력은 같은 출력을 만든다. */
export function simpleLineDiff(oldText: string, newText: string): string {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  let start = 0;
  while (
    start < oldLines.length &&
    start < newLines.length &&
    oldLines[start] === newLines[start]
  ) {
    start += 1;
  }
  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  const parts: string[] = [];
  for (const line of oldLines.slice(start, oldEnd)) parts.push(`- ${line}`);
  for (const line of newLines.slice(start, newEnd)) parts.push(`+ ${line}`);
  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// 요약 「사용자 선호」 구역의 결정적 출처 검증(§5.6)
//
// 선호가 성립하는지와 적용 범위가 무엇인지는 모델이 판단한다: 추출은 사용자 원문에 따라 채택 강도와 `적용:`을 표기하고,
// 정리는 이 표기를 모으며 세션 간 증거에 따라 범위를 조정할 수 있다. 이 관문은 출처만 검증한다: 요약의 모든 전역 선호는
// MEMORY.md의 `적용: 전역`인 현재 항목 하나에 대응해야 하고, 그 항목의 따옴표 속 원문이 출처 세션
// 문서의 「사용자 선호」 항목(표기 범위와 무관)이나 출처 note 본문에서 글자 그대로 발견되어야 한다. 검증에 실패하면 줄을 삭제한다.
// V1 마이그레이션 문서(legacy-*)의 선호는 검증할 사용자 원문이 없어 근거로 삼지 않는다. 사용자가 직접 고친 줄은 그대로 둔다.
// ---------------------------------------------------------------------------

export interface SummaryPreferenceGateInput {
  readonly summaryMarkdown: string;
  readonly indexMarkdown: string;
  /** 선택 집합 세션 문서 전문. sessionId로 색인한다. */
  readonly sessionDocs: ReadonlyMap<string, string>;
  /** note 문서 전문. note의 sessionId로 색인한다. note는 사용자가 명시적으로 낸 기억 요청을 기록한다. */
  readonly noteDocs: ReadonlyMap<string, string>;
  /** 사용자가 직접 고쳤거나 거버넌스 직접 편집으로 요약에 쓴 줄. 글자 그대로 보존한다(§5.6 규칙 8). */
  readonly protectedLines: ReadonlySet<string>;
}

const PREFERENCE_HEADING = '## 사용자 선호';
/** Headings of artifacts and session documents written before the move from Chinese to Korean. */
const LEGACY_HEADINGS: Readonly<Record<string, string>> = {
  '## 사용자 선호': '## 用户偏好',
  '## 기억 요청': '## 记忆请求',
};
const SEARCH_KEY_RE = /\[(?:검색|搜):([^\]]+)\]/gu;
const GLOBAL_SCOPE_RE = /적용[:：]\s*전역|适用[:：]\s*全局/u;
const QUOTE_RE = /["“「]([^"”」\n]{4,})["”」]/gu;
const SUPERSEDED_RE = /^-\s*~~/u;
const SECTION_BOUNDARY_RE = /^#{1,2} /u;
/** V1 기억 마이그레이션이 만든 세션 문서 ID 접두사(legacy-migration-service `deriveLegacySessionId`). */
const LEGACY_SOURCE_PREFIX = 'legacy-';

export function pruneUnverifiedSummaryPreferences(input: SummaryPreferenceGateInput): {
  readonly markdown: string;
  readonly removed: number;
} {
  const lines = input.summaryMarkdown.split('\n');
  const section = findSection(lines, PREFERENCE_HEADING);
  if (!section) return { markdown: input.summaryMarkdown, removed: 0 };

  const entries = currentIndexEntries(input.indexMarkdown);
  const kept: string[] = [];
  let removed = 0;
  for (const part of splitEntries(lines.slice(section.start + 1, section.end).join('\n'))) {
    if (typeof part === 'string') {
      kept.push(part);
    } else if (
      part.lines.every((line) => input.protectedLines.has(line)) ||
      isVerified(part.lines.join('\n'), entries, input)
    ) {
      kept.push(...part.lines);
    } else {
      removed += 1;
    }
  }
  if (removed === 0) return { markdown: input.summaryMarkdown, removed };
  const markdown = [
    ...lines.slice(0, section.start + 1),
    ...kept,
    ...lines.slice(section.end),
  ].join('\n');
  return { markdown, removed };
}

/** 요약 「사용자 선호」 구역의 본문 줄(제목 제외). 줄바꿈은 먼저 LF로 통일한다. */
export function summaryPreferenceLines(summaryMarkdown: string): readonly string[] {
  const lines = summaryMarkdown.replace(/\r\n?/gu, '\n').split('\n');
  const section = findSection(lines, PREFERENCE_HEADING);
  return section ? lines.slice(section.start + 1, section.end) : [];
}

type PreferenceEvidence = Pick<SummaryPreferenceGateInput, 'sessionDocs' | 'noteDocs'>;

/** 검색 키마다 현재 유효한 항목 하나에만 일치해야 하며, 그 항목은 원문 출처가 있는 전역 선호여야 한다. */
function isVerified(
  line: string,
  entries: readonly ArtifactEntry[],
  evidence: PreferenceEvidence,
): boolean {
  const keys = [...line.matchAll(SEARCH_KEY_RE)].map((match) => match[1]!);
  if (keys.length === 0) return false;
  return keys.every((key) => {
    const matched = entries.filter((entry) => entry.lines.some((text) => text.includes(key)));
    return matched.length === 1 && isSourcedGlobalPreference(matched[0]!, evidence);
  });
}

function isSourcedGlobalPreference(entry: ArtifactEntry, evidence: PreferenceEvidence): boolean {
  const text = entry.lines.join('\n');
  if (!GLOBAL_SCOPE_RE.test(text)) return false;
  const quotes = extractQuotes(text);
  return entry.sourceSessionIds.some((id) => {
    const passages = evidencePassages(id, evidence);
    return quotes.some((quote) => passages.some((passage) => passage.includes(quote)));
  });
}

/** 출처에서 원문 근거로 삼을 수 있는 본문: 세션 문서는 「사용자 선호」 항목을, note는 인용 기호를 뗀 전문을 쓴다. */
function evidencePassages(sourceId: string, evidence: PreferenceEvidence): readonly string[] {
  if (sourceId.startsWith(LEGACY_SOURCE_PREFIX)) return [];
  const note = evidence.noteDocs.get(sourceId);
  if (note !== undefined) return [normalize(note.replace(/^>\s?/gmu, ''))];
  const doc = evidence.sessionDocs.get(sourceId);
  return doc === undefined ? [] : preferenceItems(doc);
}

/** 현재 유효한 항목: 출처 표기가 있고 대체됨으로 표시되지 않았다. */
function currentIndexEntries(indexMarkdown: string): readonly ArtifactEntry[] {
  return splitEntries(indexMarkdown).filter(
    (part): part is ArtifactEntry =>
      typeof part !== 'string' &&
      part.sourceSessionIds.length > 0 &&
      !SUPERSEDED_RE.test(part.lines[0] ?? ''),
  );
}

/** 세션 문서 「사용자 선호」 소절의 모든 항목(범위는 모델이 판단하므로 여기서 거르지 않음). 정규화했다. */
function preferenceItems(doc: string): readonly string[] {
  const lines = doc.split('\n');
  const section = findSection(lines, PREFERENCE_HEADING);
  if (!section) return [];
  return splitEntries(lines.slice(section.start + 1, section.end).join('\n'))
    .filter((part): part is ArtifactEntry => typeof part !== 'string')
    .map((part) => normalize(part.lines.join('\n')));
}

/** 제목 줄 첨자와 소절 끝 첨자(다음 1, 2단계 제목 또는 문서 끝). 제목이 없으면 undefined를 반환한다. */
function findSection(
  lines: readonly string[],
  heading: string,
): { readonly start: number; readonly end: number } | undefined {
  const start = lines.findIndex(
    (line) => line.trim() === heading || line.trim() === LEGACY_HEADINGS[heading],
  );
  if (start < 0) return undefined;
  const next = lines.findIndex((line, index) => index > start && SECTION_BOUNDARY_RE.test(line));
  return { start, end: next < 0 ? lines.length : next };
}

/** 소절의 마지막 비어 있지 않은 줄 다음 위치. 소절에 제목만 있으면 제목 바로 뒤다. start가 -1이면 파일 전체를 뜻한다. */
function sectionInsertAt(
  lines: readonly string[],
  section: { readonly start: number; readonly end: number },
): number {
  let at = section.end;
  while (at > section.start + 1 && lines[at - 1]?.trim() === '') at -= 1;
  return at;
}

/**
 * 이전 색인에서 출처에 누락 세션이 포함된 항목 블록을 새 색인에 그대로 되돌린다(§5.6 INIT 보충). 항목 블록은 이전 색인 순서대로
 * 새 색인의 같은 이름 분절 끝에 넣는다(분절 범위는 findSection과 같음). 새 색인에 그 분절이 없으면 파일 끝에 분절 제목을 보충한다.
 * 한 항목 블록에 누락 출처가 여러 개면 블록 전체를 한 번만 되돌린다. 블록의 모든 출처가 restorable에 있을 때만 되돌린다: 망각 규칙이 있거나
 * 이미 채택 집합에서 빠진 출처를 포함하면 건너뛰어, 잊었거나 삭제했거나 제외한 세션의 내용을 되살리지 않는다.
 * restored / skipped는 누락 세션마다 되돌린 항목 블록 수와 건너뛴 블록 수를 기록한다.
 */
export function restoreEntriesBySource(
  previousMarkdown: string,
  markdown: string,
  sources: { readonly missing: ReadonlySet<string>; readonly restorable: ReadonlySet<string> },
): {
  readonly markdown: string;
  readonly restored: ReadonlyMap<string, number>;
  readonly skipped: ReadonlyMap<string, number>;
} {
  const { sections, restored, skipped } = collectRestoreBlocks(previousMarkdown, sources);
  let lines = markdown.split('\n');
  for (const [name, blocks] of sections) lines = insertIntoSection(lines, name, blocks);
  return { markdown: lines.join('\n'), restored, skipped };
}

/** 되돌릴 수 있는 항목 블록을 이전 색인 순서대로 모으고 소속 분절 제목별로 묶는다. 분절 밖 항목은 undefined에 넣는다. */
function collectRestoreBlocks(
  previousMarkdown: string,
  sources: { readonly missing: ReadonlySet<string>; readonly restorable: ReadonlySet<string> },
) {
  const restored = new Map([...sources.missing].map((id) => [id, 0]));
  const skipped = new Map([...sources.missing].map((id) => [id, 0]));
  const sections = new Map<string | undefined, string[]>();
  let heading: string | undefined;
  for (const part of splitEntries(previousMarkdown)) {
    if (typeof part === 'string') {
      if (SECTION_BOUNDARY_RE.test(part)) heading = part.trim();
      continue;
    }
    const hits = part.sourceSessionIds.filter((id) => sources.missing.has(id));
    const allowed = part.sourceSessionIds.every((id) => sources.restorable.has(id));
    const counts = allowed ? restored : skipped;
    for (const id of hits) counts.set(id, (counts.get(id) ?? 0) + 1);
    if (allowed && hits.length > 0)
      sections.set(heading, [...(sections.get(heading) ?? []), ...part.lines]);
  }
  return { sections, restored, skipped };
}

/** 같은 이름 분절의 마지막 비어 있지 않은 줄 뒤에 넣는다. 같은 이름 분절이 없거나 항목이 원래 어느 분절에도 없었으면 파일 끝에 덧붙인다. */
function insertIntoSection(
  lines: readonly string[],
  heading: string | undefined,
  blocks: readonly string[],
): string[] {
  const section = heading === undefined ? undefined : findSection(lines, heading);
  if (section) {
    const at = sectionInsertAt(lines, section);
    return [...lines.slice(0, at), ...blocks, ...lines.slice(at)];
  }
  const end = sectionInsertAt(lines, { start: -1, end: lines.length });
  const body = heading === undefined ? blocks : ['', heading, ...blocks];
  return [...lines.slice(0, end), ...body, ...lines.slice(end)];
}

function extractQuotes(text: string): readonly string[] {
  return [...text.matchAll(QUOTE_RE)].map((match) => normalize(match[1]!)).filter(Boolean);
}

function normalize(text: string): string {
  return text.normalize('NFKC').replace(/\s+/gu, ' ').trim();
}

// ---------------------------------------------------------------------------
// 요약 「## 기억 요청」 절(§5.18)
//
// 사용자가 명시적으로 기억해 달라고 한 내용은 note를 저장할 때 프로그램이 발행된 요약에 바로 써서, 새로 연 세션이 요약만 읽어도 볼 수 있다.
// 이 절은 「## 사용자 선호」에 속하지 않는다: 채택 관문의 검증도 직접 수정 보호도 받지 않는다. 정리가 해당 note를
// 정식 기억에 배치한 뒤 이 줄을 삭제한다.
// ---------------------------------------------------------------------------

const REQUEST_HEADING = '## 기억 요청';

/**
 * 발행된 요약의 최소 계약(§5.6): 첫 줄이 정확히 `v2`여야 한다.
 * 정리 발행과 프로그램 직접 편집이 이 판단 하나를 함께 써서 두 곳의 기준이 어긋나지 않게 한다.
 */
export function isPublishedSummary(markdown: string): boolean {
  return markdown.replace(/\r\n?/gu, '\n').split('\n')[0]?.trim() === 'v2';
}

/** 요약 주입 예산과 같은 계수 기준(§2.3 `maxSummaryInjectionTokens`). */
export function exceedsSummaryBudget(markdown: string, maxSummaryTokens: number): boolean {
  return countO200kBaseTokens(markdown, { disallowedSpecial: new Set() }) > maxSummaryTokens;
}

/**
 * 한 줄 요청 본문의 문자 상한. 요약 전체 예산은 기본 2,500 token뿐이며 요청 하나는 그중 작은 부분만 차지한다.
 * 긴 부분은 자르고, 모델은 줄 끝의 note 경로로 `memories_read`를 써서 전문을 읽는다.
 */
const MAX_REQUEST_BODY_CHARS = 200;

export type SummaryRequestInsertion =
  | { readonly status: 'inserted'; readonly markdown: string; readonly line: string }
  /** 같은 note가 이미 요약에 있어 다시 삽입하지 않는다. */
  | { readonly status: 'already-present' }
  | {
      readonly status: 'rejected';
      /** `summary-not-v2`는 디스크의 요약이 발행된 뷰가 아님을, `summary-budget-exceeded`는 삽입하면 예산을 넘음을 뜻한다. */
      readonly reason: 'summary-not-v2' | 'summary-budget-exceeded';
    };

/**
 * 기억 요청 하나를 요약의 「## 기억 요청」 절에 삽입한다: 본문을 한 줄로 눌러 민감정보를 제거한 뒤 자르고, 줄 끝에 note 경로를 붙인다.
 * 프로젝트 범위 표기는 note frontmatter나 workspace 경로에서 가져오며, 사용자가 말한 내용이 아니므로 민감정보 제거 대상이 아니다.
 * 절이 없으면 첫 줄 `v2` 바로 뒤에 새로 만들어 자연히 첫 2단계 제목 앞에 온다. 이미 있으면 절 끝에 덧붙인다.
 * note 경로로 중복을 확인하므로 같은 저장을 재생해도 두 번째 줄을 쓰지 않는다.
 */
export function insertSummaryRequestLine(input: {
  readonly summaryMarkdown: string;
  readonly note: string;
  /** note의 논리 경로. 멱등 키이자 모델이 전문을 읽는 진입점이다. */
  readonly notePath: string;
  /** 요청이 속한 프로젝트. 없으면 범위 표기를 쓰지 않는다. */
  readonly projectLabel?: string;
  readonly maxSummaryTokens: number;
}): SummaryRequestInsertion {
  if (!isPublishedSummary(input.summaryMarkdown))
    return { status: 'rejected', reason: 'summary-not-v2' };
  const lines = input.summaryMarkdown.replace(/\r\n?/gu, '\n').split('\n');
  if (lines.some((line) => line.includes(input.notePath))) return { status: 'already-present' };

  const line = renderSummaryRequestLine(input.note, input.notePath, input.projectLabel);
  const markdown = appendRequestLine(lines, line);
  if (exceedsSummaryBudget(markdown, input.maxSummaryTokens))
    return { status: 'rejected', reason: 'summary-budget-exceeded' };
  return { status: 'inserted', markdown, line };
}

/** 요청 한 줄을 「## 기억 요청」 절 끝에 둔다. 절이 없으면 첫 줄 `v2` 바로 뒤에 새로 만든다. */
function appendRequestLine(lines: readonly string[], line: string): string {
  const out = [...lines];
  const section = findSection(lines, REQUEST_HEADING);
  if (section) {
    out.splice(sectionInsertAt(out, section), 0, line);
  } else {
    out.splice(1, 0, '', REQUEST_HEADING, line, '');
  }
  return collapseBlankRuns(out).join('\n');
}

/** 요청 줄 끝의 note 경로. */
const REQUEST_LINE_NOTE_RE = /（note: ([^）]+)）$/u;

/** 요약 「## 기억 요청」 절에서 note 경로가 있는 요청 줄. */
function listSummaryRequestLines(markdown: string): string[] {
  const lines = markdown.replace(/\r\n?/gu, '\n').split('\n');
  const section = findSection(lines, REQUEST_HEADING);
  if (!section) return [];
  return lines
    .slice(section.start + 1, section.end)
    .filter((line) => REQUEST_LINE_NOTE_RE.test(line.trim()));
}

/**
 * 요약이 before에서 after로 바뀔 때 유일한 차이가 「## 기억 요청」 절에 새로 생긴 요청 줄(note를 저장할 때 프로그램이 직접
 * 씀)이면 그 새 줄들을 반환한다. 차이가 없으면 빈 배열을, 다른 차이(예: 사용자의 직접 수정)가 있으면 undefined를 반환한다.
 * 정리 이어 실행은 이에 따라 요청 줄을 초안에 보충할지, 다른 곳의 수정을 덮어쓰지 않도록 초안을 버릴지 결정한다.
 */
export function addedSummaryRequestLines(
  before: string,
  after: string,
): readonly string[] | undefined {
  if (before === after) return [];
  const existing = new Set(listSummaryRequestLines(before));
  const added = listSummaryRequestLines(after).filter((line) => !existing.has(line));
  if (added.length === 0) return undefined;
  // 나머지 내용을 줄 단위로 비교한다: 요청 줄을 삽입하면 그 줄들과, 원래 이 절이 없었을 때의 절 제목과 빈 줄만 늘어난다.
  const removed = new Set(added.map((line) => line.trimEnd()));
  const beforeLines = contentLines(before);
  const hadSection = beforeLines.some((line) => line.trim() === REQUEST_HEADING);
  const rest = contentLines(after).filter(
    (line) => !removed.has(line) && (hadSection || line.trim() !== REQUEST_HEADING),
  );
  return JSON.stringify(rest) === JSON.stringify(beforeLines) ? added : undefined;
}

/** 줄 끝 공백을 제거한 비어 있지 않은 줄. 빈 줄은 내용이 없어 비교에 참여하지 않는다. */
function contentLines(markdown: string): string[] {
  return markdown
    .replace(/\r\n?/gu, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line !== '');
}

/**
 * 요청 줄을 그대로 요약의 「## 기억 요청」 절에 보충한다. 같은 note의 요청 줄이 이미 있으면 건너뛰고, 보충하면 요약 예산을 넘는 줄은
 * 보충하지 않는다(dropped). note를 저장할 때 예산을 넘으면 요약에 쓰지 않는 것과 같으며, note 자체는 이미 저장되어 다음 정리 회차가 배치한다.
 */
export function carrySummaryRequestLines(
  summaryMarkdown: string,
  requestLines: readonly string[],
  maxSummaryTokens: number,
): { readonly markdown: string; readonly carried: number; readonly dropped: number } {
  let markdown = summaryMarkdown;
  let carried = 0;
  let dropped = 0;
  for (const line of requestLines) {
    const notePath = REQUEST_LINE_NOTE_RE.exec(line.trim())?.[1];
    const lines = markdown.replace(/\r\n?/gu, '\n').split('\n');
    if (!notePath || lines.some((existing) => existing.includes(`（note: ${notePath}）`))) continue;
    const next = appendRequestLine(lines, line);
    if (exceedsSummaryBudget(next, maxSummaryTokens)) {
      dropped += 1;
      continue;
    }
    markdown = next;
    carried += 1;
  }
  return { markdown, carried, dropped };
}

/** 한 줄 요청: 프로젝트 범위 표기 + 본문을 한 줄로 만들어 민감정보 제거 후 자르고, 모델이 전문을 읽도록 줄 끝에 note 경로를 붙인다. */
function renderSummaryRequestLine(
  note: string,
  notePath: string,
  projectLabel: string | undefined,
): string {
  const oneLine = note.replace(/\s+/gu, ' ').trim();
  // 민감정보를 먼저 제거하고 자른다. 반대로 하면 비밀값이 규칙에 맞지 않는 조각으로 잘려 불완전한 비밀값이 남는다.
  const body = truncateRequestBody(redactMemorySecrets(oneLine).content);
  const scope = projectLabel ? `[프로젝트: ${projectLabel}] ` : '';
  return `- ${scope}${body}（note: ${notePath}）`;
}

/**
 * 요약의 「## 기억 요청」 절에서 지정한 note를 가리키는 줄을 삭제한다. 삭제 후 절이 비면 제목도 함께 없앤다.
 * 망각, 제외, 세션 삭제가 모두 여기를 거치므로, note가 사라진 뒤 요청 줄이 요약에 남지 않는다(§5.18).
 */
function removeSummaryRequestLines(
  markdown: string,
  notePaths: ReadonlySet<string>,
): { readonly markdown: string; readonly removed: number } {
  if (notePaths.size === 0) return { markdown, removed: 0 };
  const lines = markdown.replace(/\r\n?/gu, '\n').split('\n');
  const section = findSection(lines, REQUEST_HEADING);
  if (!section) return { markdown, removed: 0 };
  let removed = 0;
  const kept: string[] = [];
  for (const line of lines.slice(section.start + 1, section.end)) {
    const matches = [...notePaths].some((path) => line.includes(`（note: ${path}）`));
    if (matches) removed += 1;
    else kept.push(line);
  }
  if (removed === 0) return { markdown, removed };
  const body = kept
    .filter((line, index) => line.trim() !== '' || index > 0)
    .join('\n')
    .trim();
  const head = body.length > 0 ? [REQUEST_HEADING, ...body.split('\n'), ''] : [];
  return {
    markdown: collapseBlankRuns([
      ...lines.slice(0, section.start),
      ...head,
      ...lines.slice(section.end),
    ]).join('\n'),
    removed,
  };
}

/** 특정 note를 가리키는 요청 줄을 삭제한다. editSummaryAndBaseline의 편집 콜백이다. */
export function dropRequestLineEdit(markdown: string, noteSessionId: string): SummaryEdit {
  const edited = removeSummaryRequestLines(markdown, new Set([noteFilePath(noteSessionId)]));
  return edited.removed > 0
    ? { status: 'changed', markdown: edited.markdown }
    : { status: 'unchanged' };
}

/** 코드 포인트 단위로 자른다. 자르는 위치가 민감정보 제거 마커 중간이면 마커를 통째로 버려 반쪽 `[REDACTED`가 남지 않게 한다. */
function truncateRequestBody(body: string): string {
  const chars = Array.from(body);
  if (chars.length <= MAX_REQUEST_BODY_CHARS) return body;
  const cut = chars.slice(0, MAX_REQUEST_BODY_CHARS).join('');
  for (let length = REDACTION_MARK.length - 1; length > 0; length -= 1) {
    const prefix = REDACTION_MARK.slice(0, length);
    if (cut.endsWith(prefix)) return `${cut.slice(0, -length)}…`;
  }
  return `${cut}…`;
}

/** 연속된 빈 줄을 한 줄로 접어, 직접 편집 후 빈 구멍이 남지 않게 한다. */
function collapseBlankRuns(lines: readonly string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (line.trim() === '' && out[out.length - 1]?.trim() === '') continue;
    out.push(line);
  }
  return out;
}
