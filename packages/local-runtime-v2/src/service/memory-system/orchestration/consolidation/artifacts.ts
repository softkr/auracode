import { redactMemorySecrets } from '../../secret-redactor.js';
import { isCompatibleLegacyArtifactContract } from '../../policies/artifact-contract.js';

import type { BaselineFile, MemoryV2Config, ScopeKey, SessionStateRow } from '../../contracts.js';
import { MEMORY_SUMMARY_FILE } from '../../contracts.js';
import {
  exceedsSummaryBudget,
  formatArtifactSourceDates,
  isPublishedSummary,
  listArtifactSourceIds,
  pruneUnverifiedSummaryPreferences,
  removeEntriesBySource,
  summaryPreferenceLines,
  simpleLineDiff,
} from '../artifact-edit.js';
import { noteFilePath, renderStateMirror } from '../memory-files.js';

/** changes.md 본문 상한. 넘으면 줄 단위 diff를 잘라내고 목록은 남긴다(§5.6). */
const MAX_CHANGES_BYTES = 256 * 1024;
const CONSOLIDATION_BASELINE_CONTRACT = '.consolidation-contract';
/** 기준선 가상 파일: 요약에서 직접 수정 보호를 받는 줄. 발행할 때마다 이어진다(§5.6 규칙 8). */
const SUMMARY_MANUAL_LINES = '.summary-manual-lines';
export const CONSOLIDATION_INPUT_CONTRACT = 'file-agent-v1';
export interface SessionDocInput {
  readonly sessionId: string;
  readonly markdown: string;
  readonly forgetRules: string | undefined;
}

/** rebuild 한 번의 안정적인 컨텍스트: scope 위치, 설정과 계약 스냅샷, 잘라낸 선택 집합. */
export interface ConsolidationJob {
  readonly scopeKey: ScopeKey;
  readonly resetEpoch: number;
  readonly consolidatedDigest: string | undefined;
  readonly baseline: readonly BaselineFile[];
  readonly config: MemoryV2Config;
  readonly contract: { readonly contractId: string; readonly artifactContractId: string };
  readonly docs: readonly SessionDocInput[];
  readonly selected: readonly SessionStateRow[];
  /**
   * 채택 집합: 최근에 사용한 앞쪽 maxSelectedSessions개 세션. selected는 그중 입력 예산에 들어가는 접두 부분이다.
   * 나머지 세션은 이번 회차에 없지만 여전히 현재 출처이며 기존 항목을 남긴다(§5.6).
   */
  readonly admitted: readonly SessionStateRow[];
  readonly notes: readonly SessionStateRow[];
}

type ConsolidationArtifacts = {
  readonly indexMarkdown: string;
  readonly summaryMarkdown: string;
};

/** 발행 대기 산출물: 발행 후에도 계속 보호해야 하는 요약 수동 편집 줄을 함께 담는다. */
export type PublishableArtifacts = ConsolidationArtifacts & {
  readonly manualSummaryLines: readonly string[];
};

/** §5.6 changes.md의 내용 계층 차이. 차이가 전혀 없으면 전체가 undefined다. */
export interface ContentChanges {
  readonly addedSessionIds: readonly string[];
  readonly updatedSessionIds: readonly string[];
  readonly removedSessionIds: readonly string[];
  readonly addedNotePaths: readonly string[];
  readonly updatedNotePaths: readonly string[];
  readonly removedNotePaths: readonly string[];
  readonly artifactsModified: boolean;
  /** 이번 회차 밖의 출처 중 지난 발행 기록 대비 망각 규칙이 바뀐 세션. 모델은 규칙에 따라 걸리는 내용을 제거해야 한다. */
  readonly forgetRuleSourceIds: readonly string[];
  readonly diffs: readonly string[];
}

/** 기준선 가상 파일: 지난 발행 때 모델에 넘긴 이번 회차 밖 출처의 망각 규칙. 규칙 변화 여부를 판단하는 데 쓴다. */
function keptRulesBaselinePath(sessionId: string): string {
  return `sessions/${sessionId}.rules.md`;
}

export function initialContentChanges(
  job: ConsolidationJob,
  previous: ConsolidationArtifacts,
): ContentChanges {
  const notes = diffNotes(new Map(), job.notes);
  // INIT의 전체 입력 목록과 실제 산출물 수정은 별개이며, 빈 기준선으로는 사용자의 직접 수정을 증명할 수 없다.
  const artifacts = diffArtifacts(
    new Map(job.baseline.map((file) => [file.fileName, file.content])),
    previous,
  );
  return {
    addedSessionIds: job.selected.map((row) => row.sessionId),
    updatedSessionIds: [],
    removedSessionIds: [],
    ...notes,
    ...artifacts,
    // INIT은 이번 회차 밖 출처의 모든 망각 규칙을 작업 디렉터리에 넣으므로 변화를 따로 나열할 필요가 없다.
    forgetRuleSourceIds: [],
    diffs: [...notes.diffs, ...artifacts.diffs],
  };
}

/**
 * changes 합성(§5.6): added는 이번 회차 선택 집합에서 출처 표기를 뺀 것, removed는 출처 표기에서 채택 집합을 뺀 것,
 * updated와 산출물의 권위 있는 수정은 기준선과 비교한다. 예산 밖이지만 채택 집합에 남은 세션은 빠진 것으로 치지 않는다. 그 망각 규칙이
 * 지난 발행 기록 대비 바뀌면 이것도 변화로 본다. 그렇지 않으면 망각이 세션 문서만 고치고 모델은 실행되지 않는다.
 * 내용 계층에 변화가 전혀 없으면 undefined를 반환하고, 검증한 산출물을 재사용해 이번 회차 기준선을 전진시킨다.
 */
export function computeContentChanges(
  baseline: readonly BaselineFile[],
  previous: ConsolidationArtifacts,
  sources: Pick<ConsolidationJob, 'selected' | 'admitted' | 'notes'>,
): ContentChanges | undefined {
  const before = new Map(baseline.map((f) => [f.fileName, f.content]));
  const sessions = sessionChanges(before, previous.indexMarkdown, sources);
  const rules = keptRuleChanges(before, previous.indexMarkdown, sources);
  const noteChanges = diffNotes(before, sources.notes);
  const artifacts = diffArtifacts(before, previous);
  const groups = [
    sessions.addedSessionIds,
    sessions.removedSessionIds,
    sessions.updatedSessionIds,
    rules.forgetRuleSourceIds,
    noteChanges.addedNotePaths,
    noteChanges.updatedNotePaths,
    noteChanges.removedNotePaths,
  ];
  if (!groups.some((paths) => paths.length > 0) && !artifacts.artifactsModified) return undefined;
  return {
    ...sessions,
    ...noteChanges,
    ...artifacts,
    forgetRuleSourceIds: rules.forgetRuleSourceIds,
    diffs: [...sessions.diffs, ...rules.diffs, ...noteChanges.diffs, ...artifacts.diffs],
  };
}

/** 이번 회차 밖 출처의 망각 규칙을 지난 발행 기록과 비교한다. 기록이 없어도 변화로 본다. */
function keptRuleChanges(
  before: ReadonlyMap<string, string>,
  index: string,
  sources: Pick<ConsolidationJob, 'selected' | 'admitted'>,
) {
  const forgetRuleSourceIds: string[] = [];
  const diffs: string[] = [];
  for (const { sessionId, forgetRules } of keptSources(index, sources)) {
    if (forgetRules === undefined) continue;
    const old = before.get(keptRulesBaselinePath(sessionId));
    if (old === forgetRules) continue;
    forgetRuleSourceIds.push(sessionId);
    diffs.push(`## diff: ${sessionId}.rules.md\n${simpleLineDiff(old ?? '', forgetRules)}`);
  }
  return { forgetRuleSourceIds, diffs };
}

function sessionChanges(
  before: ReadonlyMap<string, string>,
  index: string,
  { selected, admitted }: Pick<ConsolidationJob, 'selected' | 'admitted'>,
) {
  const selectionIds = new Set(selected.map((s) => s.sessionId));
  const admittedIds = new Set(admitted.map((s) => s.sessionId));
  const annotatedIds = new Set(
    [...listArtifactSourceIds(index)].filter((id) => !id.startsWith('note-')),
  );
  const updatedSessionIds: string[] = [];
  const diffs: string[] = [];
  for (const state of selected) {
    const old = before.get(`sessions/${state.sessionId}.md`);
    const current = renderStateMirror(state);
    if (old === undefined || old === current) continue;
    updatedSessionIds.push(state.sessionId);
    diffs.push(`## diff: ${state.sessionId}\n${simpleLineDiff(old, current)}`);
  }
  return {
    addedSessionIds: [...selectionIds].filter((id) => !annotatedIds.has(id)).sort(),
    removedSessionIds: [...annotatedIds].filter((id) => !admittedIds.has(id)).sort(),
    updatedSessionIds,
    diffs,
  };
}

/**
 * 현재 note가 지난 발행 기준선의 note 사본과 비교해 추가, 수정, 삭제되었는지 여부. 기준선에 note 사본이 없으면
 * 현재 note는 모두 추가로 본다. INIT의 changes는 모든 note를 added로 나열하므로 note 변화 판단에 쓸 수 없다.
 */
export function notesChangedSinceBaseline(
  baseline: readonly BaselineFile[],
  notes: readonly SessionStateRow[],
): boolean {
  const changes = diffNotes(new Map(baseline.map((file) => [file.fileName, file.content])), notes);
  return [changes.addedNotePaths, changes.updatedNotePaths, changes.removedNotePaths].some(
    (paths) => paths.length > 0,
  );
}

function diffNotes(before: ReadonlyMap<string, string>, notes: readonly SessionStateRow[]) {
  const paths = new Set(notes.map((note) => noteFilePath(note.sessionId)));
  const removedNotePaths = [...before.keys()].filter(
    (path) => path.startsWith('extensions/ad_hoc/notes/') && !paths.has(path),
  );
  const diffs = removedNotePaths.map(
    (path) => `## diff: ${path}\n${simpleLineDiff(before.get(path) ?? '', '')}`,
  );
  const addedNotePaths: string[] = [];
  const updatedNotePaths: string[] = [];
  for (const note of notes) {
    const path = noteFilePath(note.sessionId);
    const old = before.get(path);
    const current = renderStateMirror(note);
    if (old === current) continue;
    if (old === undefined) addedNotePaths.push(path);
    else updatedNotePaths.push(path);
    diffs.push(`## diff: ${path}\n${simpleLineDiff(old ?? '', current)}`);
  }
  return { addedNotePaths, updatedNotePaths, removedNotePaths, diffs };
}

function diffArtifacts(before: ReadonlyMap<string, string>, artifacts: ConsolidationArtifacts) {
  const current = new Map([
    ['MEMORY.md', artifacts.indexMarkdown],
    [MEMORY_SUMMARY_FILE, artifacts.summaryMarkdown],
  ]);
  let artifactsModified = false;
  const diffs: string[] = [];
  for (const [path, content] of current) {
    const old = before.get(path);
    if (old === undefined || old === content) continue;
    artifactsModified = true;
    diffs.push(`## diff: ${path}\n${simpleLineDiff(old, content)}`);
  }
  return { artifactsModified, diffs };
}

export function needsInitialBaseline(
  job: ConsolidationJob,
  baseline: readonly BaselineFile[],
  previous: {
    readonly previousIndex: string | undefined;
    readonly previousSummary: string | undefined;
  },
): boolean {
  if (
    job.consolidatedDigest === undefined ||
    !previous.previousIndex?.trim() ||
    previous.previousSummary?.split('\n')[0]?.trim() !== 'v2' ||
    Buffer.byteLength(previous.previousIndex, 'utf8') > job.config.maxMemoryMarkdownBytes ||
    exceedsSummaryBudget(previous.previousSummary, job.config.maxSummaryInjectionTokens)
  )
    return true;
  if (!baseline.length) return true;
  return !matchesBaselineContract(baseline, job.contract.artifactContractId);
}

export function matchesBaselineContract(
  baseline: readonly BaselineFile[],
  artifactContractId: string,
): boolean {
  const stored = baseline.find(
    (file) => file.fileName === CONSOLIDATION_BASELINE_CONTRACT,
  )?.content;
  const prefix = `${CONSOLIDATION_INPUT_CONTRACT}:`;
  if (!stored?.startsWith(prefix)) return false;
  const storedContractId = stored.slice(prefix.length);
  return (
    storedContractId === artifactContractId ||
    isCompatibleLegacyArtifactContract(storedContractId, artifactContractId)
  );
}

export function finalizeEditedArtifacts(
  files: readonly { readonly fileName: string; readonly markdown: string }[],
  job: ConsolidationJob,
  protectedLines: ReadonlySet<string>,
) {
  const byName = new Map(files.map((file) => [file.fileName, file.markdown]));
  return finalizeArtifacts(
    byName.get('MEMORY.md') ?? '',
    byName.get(MEMORY_SUMMARY_FILE) ?? '',
    job,
    protectedLines,
  );
}

/**
 * 직접 수정 보호를 받는 요약 「사용자 선호」 구역의 줄(§5.6 규칙 8): 이번 회차에 기준선 대비 새로 생긴 줄(사용자의 직접 수정과 거버넌스 직접 편집은
 * 모양이 같다)에, 이전 발행들에서 이어져 여전히 이 구역에 있는 보호 기록을 더한다. 기준선 요약이 없으면 새 직접 수정을 증명할 수 없다.
 * 비교는 발행 기준(줄바꿈 통일과 민감정보 제거)으로 하므로, Windows에서 CRLF로 저장한 수동 편집 줄도 똑같이 보호된다.
 * 보호 집합은 관문의 삭제만 면제하며 회차마다 changes.md에 쓴다. 남길지는 정리 모델이 규칙 8에 따라 망각 규칙을 함께 보고 판단한다.
 */
export function userEditedSummaryLines(
  baseline: readonly BaselineFile[],
  summary: string,
): ReadonlySet<string> {
  const byName = new Map(baseline.map((file) => [file.fileName, file.content]));
  const base = byName.get(MEMORY_SUMMARY_FILE);
  const recorded = new Set(publishedForm(byName.get(SUMMARY_MANUAL_LINES) ?? '').split('\n'));
  const baseLines = new Set(base === undefined ? [] : publishedForm(base).split('\n'));
  return new Set(
    summaryPreferenceLines(publishedForm(summary)).filter(
      (line) => line.trim() && (recorded.has(line) || (base !== undefined && !baseLines.has(line))),
    ),
  );
}

/** 발행 전과 같은 기준: 줄바꿈을 통일하고 민감정보를 제거해, 보호 집합과 발행 결과를 글자 단위로 비교할 수 있고 비밀값이 보호 기록을 타고 되돌아오지 않는다. */
function publishedForm(markdown: string): string {
  return redactMemorySecrets(markdown.replace(/\r\n?/gu, '\n')).content;
}

/**
 * 이번 회차 밖의 출처: 이전 색인에 항목이 있고 채택 집합에 남아 있지만 이번 selected에 들지 못한 세션. ID로 정렬한다.
 * 이 문서들은 작업 디렉터리에 넣지 않으며 기존 항목은 모델이 그대로 남긴다. 망각 규칙이 있으면 규칙 파일을 작업 디렉터리에 넣고
 * 걸리는 내용은 평소대로 제거한다. changes.md, INIT 검증, 기준선 승계가 이 판정을 함께 쓴다.
 */
export function keptSources(
  indexMarkdown: string,
  { selected, admitted }: Pick<ConsolidationJob, 'selected' | 'admitted'>,
): readonly SessionStateRow[] {
  const selectedIds = new Set(selected.map((state) => state.sessionId));
  const indexed = listArtifactSourceIds(indexMarkdown);
  return admitted
    .filter((state) => indexed.has(state.sessionId) && !selectedIds.has(state.sessionId))
    .sort((a, b) => Number(a.sessionId > b.sessionId) - Number(a.sessionId < b.sessionId));
}

/**
 * 작업 디렉터리의 초기 파일: 전처리한 산출물 사본, changes.md, added/updated 세션 문서와 규칙,
 * 그리고 이번 회차 밖 출처의 망각 규칙.
 */
export function buildConsolidationWorkdirFiles(
  previous: ConsolidationArtifacts,
  changes: ContentChanges,
  {
    docs,
    notes,
    kept,
  }: Pick<ConsolidationJob, 'docs' | 'notes'> & { readonly kept: readonly SessionStateRow[] },
  protectedLines: ReadonlySet<string>,
): readonly { readonly fileName: string; readonly markdown: string }[] {
  // 프로그램의 결정적 전처리: removed 세션의 항목은 agent를 시작하기 전에 삭제한다(§5.6).
  const preprocessed = removeEntriesBySource(
    previous.indexMarkdown,
    new Set(changes.removedSessionIds),
  );
  const files: { fileName: string; markdown: string }[] = [
    { fileName: 'MEMORY.md', markdown: preprocessed.markdown },
    { fileName: MEMORY_SUMMARY_FILE, markdown: previous.summaryMarkdown },
    {
      fileName: 'changes.md',
      markdown: renderChangesMarkdown(changes, protectedLines, kept),
    },
  ];
  const involved = new Set([...changes.addedSessionIds, ...changes.updatedSessionIds]);
  for (const doc of docs) {
    if (!involved.has(doc.sessionId)) continue;
    files.push({ fileName: `${doc.sessionId}.md`, markdown: doc.markdown });
    if (doc.forgetRules !== undefined) {
      files.push({ fileName: `${doc.sessionId}.rules.md`, markdown: doc.forgetRules });
    }
  }
  // 이번 회차 밖의 출처에는 망각 규칙만 주고 문서는 주지 않는다: 기존 항목은 남기되, 망각 규칙에 걸리는 내용은 산출물에 남으면 안 된다(규칙 6).
  for (const state of kept) {
    if (state.forgetRules === undefined) continue;
    files.push({ fileName: `${state.sessionId}.rules.md`, markdown: state.forgetRules });
  }
  files.push(
    ...notes.map((note) => ({
      fileName: noteFilePath(note.sessionId),
      markdown: renderStateMirror(note),
    })),
  );
  return files;
}

/**
 * 이번 발행의 기준선: 산출물 두 개, 이번 회차 세션 문서와 note. 채택 집합 안이면서 이번 회차 밖이고 항목이 새 색인에 남아 있는 세션은
 * 이전 기준선의 문서 사본을 이어받는다. 그렇지 않으면 나중에 예산에 들어오고 내용이 바뀌어도 added도 updated도 아니게 된다.
 */
export function buildBaselineFiles(
  artifacts: PublishableArtifacts,
  {
    selected,
    admitted,
    notes,
    baseline,
  }: Pick<ConsolidationJob, 'selected' | 'admitted' | 'notes' | 'baseline'>,
  contractId: string,
): readonly BaselineFile[] {
  const previous = new Map(baseline.map((file) => [file.fileName, file.content]));
  const kept = keptSources(artifacts.indexMarkdown, { selected, admitted });
  const carried = kept.flatMap((state) => {
    const fileName = `sessions/${state.sessionId}.md`;
    const content = previous.get(fileName);
    return content === undefined ? [] : [{ fileName, content }];
  });
  // 이번에 모델에 넘긴 망각 규칙을 기록해, 이후 규칙이 다시 바뀔 때만 모델에 새로 넘긴다.
  const keptRules = kept.flatMap(({ sessionId, forgetRules }) =>
    forgetRules === undefined
      ? []
      : [{ fileName: keptRulesBaselinePath(sessionId), content: forgetRules }],
  );
  return [
    { fileName: 'MEMORY.md', content: artifacts.indexMarkdown },
    { fileName: MEMORY_SUMMARY_FILE, content: artifacts.summaryMarkdown },
    ...selected.map((state) => ({
      fileName: `sessions/${state.sessionId}.md`,
      content: renderStateMirror(state),
    })),
    ...carried,
    ...keptRules,
    ...notes.map((state) => ({
      fileName: noteFilePath(state.sessionId),
      content: renderStateMirror(state),
    })),
    {
      fileName: CONSOLIDATION_BASELINE_CONTRACT,
      content: `${CONSOLIDATION_INPUT_CONTRACT}:${contractId}`,
    },
    ...(artifacts.manualSummaryLines.length > 0
      ? [{ fileName: SUMMARY_MANUAL_LINES, content: artifacts.manualSummaryLines.join('\n') }]
      : []),
  ];
}

function renderChangesMarkdown(
  input: ContentChanges,
  protectedLines: ReadonlySet<string>,
  kept: readonly SessionStateRow[],
): string {
  const lines = ['# Change list', ''];
  const groups: readonly [string, readonly string[]][] = [
    ['added', input.addedSessionIds.map((id) => `${id}.md`)],
    ['updated', input.updatedSessionIds.map((id) => `${id}.md`)],
    ['removed (ordinary session items already removed)', input.removedSessionIds.map((id) => `${id}.md`)],
    ['note added', input.addedNotePaths],
    ['note updated', input.updatedNotePaths],
    ['note removed', input.removedNotePaths],
  ];
  for (const [name, paths] of groups)
    lines.push(`## ${name}`, ...paths.map((path) => `- ${path}`), '');
  // 예산 밖이지만 채택 집합에 남은 세션은 이번 회차 자료에 넣지 않고 기존 항목을 모델이 그대로 남긴다. 망각 규칙에 걸리는 내용은 평소대로 제거한다.
  lines.push(
    '## Sources outside this round (existing items stay as they are)',
    ...kept.map(({ sessionId, forgetRules }) => {
      if (forgetRules === undefined) return `- ${sessionId}`;
      const updated = input.forgetRuleSourceIds.includes(sessionId) ? ' updated' : '';
      return `- ${sessionId} (forgetting rules${updated}: ${sessionId}.rules.md)`;
    }),
    '',
  );
  // 수동 편집 줄은 기준선에 들어가면 diff에 다시 나타나지 않는다. 회차마다 나열해, 망각 규칙을 볼 수 있는 정리 모델이 보존을 책임지게 한다(규칙 8).
  lines.push('## Protected manual lines in the summary', ...[...protectedLines].map((line) => `    ${line}`), '');
  lines.push(`Artifacts modified externally: ${input.artifactsModified ? 'yes' : 'no'}`, '');
  let remaining = MAX_CHANGES_BYTES;
  let diffBody = '';
  for (const diff of input.diffs) {
    const bytes = Buffer.from(`${diff}\n`, 'utf8');
    if (bytes.length <= remaining) {
      diffBody += `${diff}\n`;
      remaining -= bytes.length;
      continue;
    }
    let end = remaining;
    while (end > 0 && (bytes[end]! & 0xc0) === 0x80) end--;
    diffBody += bytes.subarray(0, end).toString('utf8');
    lines.push('[diff truncated; read changed files by path]', '');
    break;
  }
  return lines.join('\n') + diffBody;
}

export function finalizeArtifacts(
  rawIndex: string,
  rawSummary: string,
  { config, admitted, notes }: ConsolidationJob,
  protectedLines: ReadonlySet<string>,
): PublishableArtifacts | undefined {
  // 날짜는 채택 집합(이번 회차 선택 집합 포함)과 note의 수집 시간을 쓴다: 이번 회차 밖 출처의 항목과 프로그램이 보충한 항목도 똑같이 수집 기록에 따라 렌더링한다.
  const timestamps = new Map<string, number>();
  for (const source of [...admitted, ...notes]) {
    if (source.capturedAtMs !== undefined) timestamps.set(source.sessionId, source.capturedAtMs);
  }
  const normalize = (raw: string) =>
    redactMemorySecrets(formatArtifactSourceDates(raw.replace(/\r\n?/gu, '\n'), timestamps))
      .content;
  const indexMarkdown = normalize(rawIndex);
  const summaryMarkdown = pruneUnverifiedSummaryPreferences({
    summaryMarkdown: normalize(rawSummary),
    indexMarkdown,
    // 이번 회차 밖 출처의 항목도 색인에 남으므로, 그 요약 선호 줄은 채택 집합의 현재 문서로 원문을 검증한다.
    sessionDocs: new Map(admitted.map((state) => [state.sessionId, renderStateMirror(state)])),
    noteDocs: new Map(notes.map((note) => [note.sessionId, renderStateMirror(note)])),
    protectedLines,
  }).markdown;
  if (indexMarkdown.trim().length === 0) return undefined;
  if (!isPublishedSummary(summaryMarkdown)) return undefined;
  if (Buffer.byteLength(indexMarkdown, 'utf8') > config.maxMemoryMarkdownBytes) return undefined;
  if (exceedsSummaryBudget(summaryMarkdown, config.maxSummaryInjectionTokens)) return undefined;
  const published = new Set(summaryPreferenceLines(summaryMarkdown));
  const manualSummaryLines = [...protectedLines].filter((line) => published.has(line));
  return { indexMarkdown, summaryMarkdown, manualSummaryLines };
}
