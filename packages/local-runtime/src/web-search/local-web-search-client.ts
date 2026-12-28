import type { LocalWebSearchAdapter, WebSearchInput } from '@mavis/agent-tools/desktop';
import type { ToolResult } from '@mavis/agent-core/tools';

/** Exa's hosted MCP server (github.com/exa-labs/exa-mcp-server). Answers without an account, rate-limited. */
const EXA_MCP_URL = 'https://mcp.exa.ai/mcp';
const EXA_SEARCH_TOOL = 'web_search_exa';
const EXA_RATE_LIMITED_META = 'ai.exa/rateLimited';
const SEARCH_TIMEOUT_MS = 60_000;
const DEFAULT_RESULT_COUNT = 10;
const MAX_RESULT_COUNT = 25;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_CREDENTIAL_REJECTIONS: readonly number[] = [401, 403];

/** Fixed texts: nothing Exa sends on a failure reaches the model. */
const FAILURE_TEXT = {
  rate_limited:
    'Web search reached its Exa rate limit. Tell the user to wait, or to set EXA_API_KEY before starting Aura Code for a higher limit.',
  auth_rejected: 'Exa rejected EXA_API_KEY. Ask the user to check it.',
  request_failed: 'Web search failed: Exa rejected the request or could not be reached.',
  timeout: 'Web search timed out.',
  invalid_response: 'Web search failed: unexpected response from Exa.',
} as const;

type SearchFailure = keyof typeof FAILURE_TEXT;

export interface LocalWebSearchClientOptions {
  readonly fetchImpl?: typeof fetch;
  readonly apiKey?: string;
}

interface SearchResultEntry {
  readonly title: string;
  readonly link: string;
  readonly date?: string;
  readonly content: string;
}

export class LocalWebSearchClient implements LocalWebSearchAdapter {
  constructor(private readonly options: LocalWebSearchClientOptions = {}) {}

  async search(_ctx: unknown, input: WebSearchInput, signal?: AbortSignal): Promise<ToolResult> {
    const timeout = AbortSignal.timeout(SEARCH_TIMEOUT_MS);
    try {
      return await this.request(input, signal ? AbortSignal.any([signal, timeout]) : timeout);
    } catch (error) {
      if (signal?.aborted) throw error;
      return failure(timeout.aborted ? 'timeout' : 'request_failed');
    }
  }

  private async request(input: WebSearchInput, signal: AbortSignal): Promise<ToolResult> {
    const apiKey = (this.options.apiKey ?? process.env.EXA_API_KEY)?.trim();
    const response = await (this.options.fetchImpl ?? globalThis.fetch)(EXA_MCP_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(apiKey ? { 'x-api-key': apiKey } : {}),
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: EXA_SEARCH_TOOL,
          arguments: {
            query: input.query,
            objective: searchObjective(input),
            numResults: Math.min(
              Math.max(input.count ?? DEFAULT_RESULT_COUNT, 1),
              MAX_RESULT_COUNT,
            ),
          },
        },
      }),
      redirect: 'error',
      signal,
    });
    if (!response.ok) {
      if (response.status === HTTP_TOO_MANY_REQUESTS) return failure('rate_limited');
      const credentialRejected = apiKey && HTTP_CREDENTIAL_REJECTIONS.includes(response.status);
      return failure(credentialRejected ? 'auth_rejected' : 'request_failed');
    }
    return toToolResult(readRpcResult(await response.text()));
  }
}

/**
 * shortcut: Exa's MCP search takes no date or vertical filter, so both go into the ranking
 * objective and are not strict; upgrade when the hosted tool gains real filters.
 */
function searchObjective(input: WebSearchInput): string {
  const parts = [`Find pages that answer: ${input.query}`];
  if (input.freshness && input.freshness !== 'noLimit') {
    parts.push(`Only include pages published within the last ${input.freshness}.`);
  }
  if (input.search_type && input.search_type !== 'search') {
    parts.push(`Prefer ${input.search_type}.`);
  }
  return parts.join(' ');
}

/** The reply is one JSON-RPC message, either plain JSON or a single server-sent event. */
function readRpcResult(body: string): Record<string, unknown> | undefined {
  const event = body.split(/\r?\n/u).find((line) => line.startsWith('data:'));
  try {
    const message: unknown = JSON.parse(event ? event.slice('data:'.length) : body);
    return isRecord(message) && isRecord(message.result) ? message.result : undefined;
  } catch {
    return undefined;
  }
}

function toToolResult(result: Record<string, unknown> | undefined): ToolResult {
  if (!result || !Array.isArray(result.content)) return failure('invalid_response');
  if (isRecord(result._meta) && result._meta[EXA_RATE_LIMITED_META] === true) {
    return failure('rate_limited');
  }
  if (result.isError === true) return failure('request_failed');
  const text = result.content
    .flatMap((block) => (isRecord(block) && typeof block.text === 'string' ? [block.text] : []))
    .join('\n\n---\n\n');
  const results = parseResults(text);
  if (results.length === 0 && !text.startsWith('No search results')) {
    return failure('invalid_response');
  }
  // The shape every consumer of web_search reads: source references, output budget and PTC.
  const payload = { code: 0, results, total: results.length };
  const output = JSON.stringify(payload, null, 2);
  return {
    tool_name: 'web_search',
    text: output,
    content: [{ type: 'text', text: output }],
    details: { ok: true },
    programmatic: { data: payload },
  };
}

/** Exa renders each result as `Title:`/`URL:`/`Published:`/`Author:` lines followed by page text. */
function parseResults(text: string): SearchResultEntry[] {
  return text.split(/\n\n---\n\n(?=Title: )/u).flatMap((section) => {
    const match =
      /^Title: (.*)\nURL: (https?:\/\/\S+)\nPublished: (.*)\nAuthor: .*(?:\n(?:Highlights:\n|Text: )([\s\S]*))?/u.exec(
        section,
      );
    if (!match) return [];
    const [, title = '', link = '', published = '', content = ''] = match;
    return [
      { title, link, ...(published !== 'N/A' ? { date: published } : {}), content: content.trim() },
    ];
  });
}

function failure(cause: SearchFailure): ToolResult {
  const text = FAILURE_TEXT[cause];
  return {
    tool_name: 'web_search',
    text,
    content: [{ type: 'text', text }],
    details: { ok: false, failure_cause: cause },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
