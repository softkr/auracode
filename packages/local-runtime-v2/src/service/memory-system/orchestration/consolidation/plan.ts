import { createHash } from 'node:crypto';

import type { MemoryV2Config, ScopeKey, SessionStateRow } from '../../contracts.js';
import { renderStateMirror } from '../memory-files.js';
import { CONSOLIDATION_INPUT_CONTRACT, type SessionDocInput } from './artifacts.js';

// 단어 분리 규칙이 바뀌면 기존 요약을 다시 정리해, 이전 규칙의 완료 표시를 계속 쓰지 않는다.
const SUMMARY_TOKENIZER_CONTRACT = 'gpt-tokenizer@3.4.0/o200k_base:ordinary-text';

export function buildSelectionInputs(
  selection: readonly SessionStateRow[],
  maxTokens: number,
): { readonly docs: SessionDocInput[]; readonly selected: SessionStateRow[] } {
  const docs: SessionDocInput[] = [];
  const selected: SessionStateRow[] = [];
  let inputTokens = 0;
  for (const state of selection) {
    if (!state.content) continue;
    const markdown = renderStateMirror(state);
    // contractId에 묶인 고정 추정 기준(§5.6).
    const tokens = Math.ceil(Buffer.byteLength(markdown, 'utf8') / 4);
    if (inputTokens + tokens > maxTokens) break;
    inputTokens += tokens;
    selected.push(state);
    docs.push({ sessionId: state.sessionId, markdown, forgetRules: state.forgetRules });
  }
  return { docs, selected };
}

export function computeInputDigest(
  scopeKey: ScopeKey,
  resetEpoch: number,
  selection: readonly SessionStateRow[],
  options?: {
    readonly contractId: string;
    readonly config: MemoryV2Config;
    readonly governanceRevision: number;
    /** 채택 집합. 그중 selection에 없는 세션은 ID만 세며, 채택 집합에서 빠지면 지문도 바뀐다. */
    readonly admitted?: readonly SessionStateRow[];
  },
): string {
  const hash = createHash('sha256');
  const config = options?.config;
  hash.update(
    JSON.stringify([
      options?.contractId ?? 'empty',
      options?.governanceRevision ?? 0,
      SUMMARY_TOKENIZER_CONTRACT,
      CONSOLIDATION_INPUT_CONTRACT,
      config?.maxSelectedSessions,
      config?.maxConsolidationInputTokens,
      config?.maxMemoryMarkdownBytes,
      config?.maxSummaryInjectionTokens,
    ]),
  );
  hash.update(scopeKey);
  hash.update(`\0${resetEpoch}\0`);
  for (const s of selection) {
    hash.update(JSON.stringify([s.sessionId, s.outputDigest, s.forgetRules ?? null]));
  }
  // 이번 회차 밖의 세션은 자료에 들어가지 않으므로 내용 변화가 이번 회차에 영향을 주지 않는다. 채택 집합에서 빠지면 removed가 바뀌므로 다시 정리해야 한다.
  // 채택 집합이 모두 이번 회차에 들어가면 덧붙이지 않아 기존 완료 표시가 계속 유효하다. 여기서는 채택 집합에서 이번 선택 집합을 뺀 값을 쓰고 색인으로 거르지 않으므로,
  // artifacts.ts의 keptSources 기준과 다르다: 항목이 없는 세션이 채택 집합에서 빠져도 산출물에는 영향이 없지만, 한 번 더 계산해도
  // 정리를 한 회차 더 돌릴 뿐이다. 망각 규칙이 바뀌면 governanceRevision이 이미 지문에 들어간다.
  const selectedIds = new Set(selection.map((s) => s.sessionId));
  const outside = (options?.admitted ?? [])
    .map((s) => s.sessionId)
    .filter((id) => !selectedIds.has(id))
    .sort();
  if (outside.length > 0) hash.update(JSON.stringify(['admitted-outside-round', ...outside]));
  return hash.digest('base64url');
}
