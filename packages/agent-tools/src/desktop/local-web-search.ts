import { bindTool, type ToolImpl, type ToolResult } from '@mavis/agent-core/tools';

import { WebSearchToolDef, type WebSearchInput } from '../shared/web-search.js';
import type { LocalRuntimeToolContext, LocalWebSearchAdapter } from './types.js';
import { withDesktopCompletenessReport } from './ptc-result-projection.js';

@bindTool(WebSearchToolDef)
export class LocalWebSearchTool implements ToolImpl<
  typeof WebSearchToolDef.schema,
  LocalRuntimeToolContext
> {
  constructor(private readonly adapter: LocalWebSearchAdapter) {}

  async execute(
    ctx: LocalRuntimeToolContext,
    input: WebSearchInput,
    signal?: AbortSignal,
  ): Promise<ToolResult> {
    try {
      if (signal?.aborted) throw new Error('Operation aborted');
      return finishSearch(await this.adapter.search(ctx, input, signal));
    } catch (error) {
      const text = `Web search failed: ${error instanceof Error ? error.message : String(error)}`;
      return {
        tool_name: WebSearchToolDef.name,
        text,
        content: [{ type: 'text', text }],
        isError: true,
      };
    }
  }
}

/** A failed request is an error, so its text is never taken for search results. */
function finishSearch(result: ToolResult): ToolResult {
  if (result.isError === true || result.details?.ok === false) {
    const { programmatic: _data, ...failed } = result;
    return { ...failed, isError: true };
  }
  // Search results are never cut by the host; state it for PTC (side channel only).
  return withDesktopCompletenessReport(WebSearchToolDef.name, { ...result, isError: false });
}
