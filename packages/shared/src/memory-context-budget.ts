import { MEMORY_CONTEXT_CAP_CHARS } from './memory-limits.js';

const TRUNCATION_NOTICE = '[Content truncated; read or search the original memory file for more.]';

/** 같은 턴의 기억 조각은 호출 순서대로 예산을 공유한다. 전체 블록과 조각 모두 래퍼와 구분자를 포함해 계산한다. */
export function createMemoryContextBudget(maxChars = MEMORY_CONTEXT_CAP_CHARS) {
  let remaining = Math.max(0, Math.min(MEMORY_CONTEXT_CAP_CHARS, maxChars));
  return {
    take(
      content: string,
      render: (content: string) => string,
      keep: 'head' | 'tail' = 'tail',
      cap = MEMORY_CONTEXT_CAP_CHARS,
    ): string | undefined {
      const bodyBudget = Math.min(cap, remaining - render('').length - 2);
      if (!content || bodyBudget <= 0) return undefined;
      let shown = content;
      if (shown.length > bodyBudget) {
        const textBudget = bodyBudget - TRUNCATION_NOTICE.length - 1;
        if (textBudget <= 0) return undefined;
        shown =
          keep === 'head'
            ? `${content.slice(0, textBudget).replace(/[\uD800-\uDBFF]$/u, '')}\n${TRUNCATION_NOTICE}`
            : `${TRUNCATION_NOTICE}\n${content.slice(-textBudget).replace(/^[\uDC00-\uDFFF]/u, '')}`;
      }
      remaining -= render(shown).length + 2;
      return shown;
    },
    include(block: string): boolean {
      if (!block || block.length + 2 > remaining) return false;
      remaining -= block.length + 2;
      return true;
    },
  };
}

/** Prompt range는 조립기가 이미 표시했으며, 호스트는 이를 근거로 동적 기억에서 이번 턴의 정적 점유분을 뺀다. */
export function memoryContextCharsUsed(ranges: unknown): number {
  if (!Array.isArray(ranges)) return 0;
  return ranges.reduce((total, range: unknown) => {
    if (!range || typeof range !== 'object') return total;
    const { kind, startOffset, endOffset } = range as Record<string, unknown>;
    if (kind !== 'MEMORY' || typeof startOffset !== 'number' || typeof endOffset !== 'number') {
      return total;
    }
    return total + Math.max(0, endOffset - startOffset) + 2;
  }, 0);
}
