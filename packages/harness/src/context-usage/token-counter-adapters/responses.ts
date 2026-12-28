import {
  buildResponsesInputTokensRequestBody,
  responsesInputTokensBodyHasImages,
} from '../token-counting/responses-input-tokens-body.js';
import {
  type RemoteTokenCountContext,
  type RemoteTokenCounterAdapter,
  type RemoteTokenCounterHttpRequest,
} from './types.js';
import { parseTopLevelInputTokens } from './parse.js';

export const genericResponsesTokenCounterAdapter: RemoteTokenCounterAdapter = {
  id: 'generic-responses',
  counterKind: 'responses',
  matches: (ctx) => ctx.model.api === 'openai-completions' || ctx.model.api === 'openai-responses',
  buildRequest: buildResponsesCounterRequest,
  parseTokens: parseTopLevelInputTokens,
};

function buildResponsesCounterRequest(
  ctx: RemoteTokenCountContext,
): RemoteTokenCounterHttpRequest {
  const body = buildResponsesInputTokensRequestBody(
    ctx.messages,
    ctx.systemPrompt,
    ctx.model,
    ctx.tools,
  );
  const apiKey = ctx.apiKey ?? '';
  const baseUrl = ctx.model.baseUrl;
  return {
    url: buildResponsesInputTokensUrl(baseUrl),
    unsupportedCacheKey: `responses:${baseUrl}`,
    body,
    headers: {
      authorization: `Bearer ${apiKey}`,
      ...(ctx.headers ?? {}),
      'Content-Type': 'application/json',
    },
    hasImages: responsesInputTokensBodyHasImages(body),
  };
}

/** @internal Exported only for focused tests. */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}

export function buildResponsesInputTokensUrl(baseUrl: string): string {
  const trimmed = trimTrailingSlashes(baseUrl.trim());
  if (!trimmed) return '/v1/responses/input_tokens';
  try {
    const url = new URL(trimmed);
    url.pathname = buildResponsesInputTokensPath(url.pathname);
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return buildResponsesInputTokensFallback(trimmed);
  }
}

function stripEndpointSuffix(root: string): string {
  if (root.endsWith('/chat/completions')) return root.slice(0, -'/chat/completions'.length);
  if (root.endsWith('/responses')) return root.slice(0, -'/responses'.length);
  return root;
}

function buildResponsesInputTokensPath(pathname: string): string {
  const currentPath = trimTrailingSlashes(pathname);
  if (currentPath.endsWith('/responses/input_tokens')) return currentPath;
  let root = stripEndpointSuffix(currentPath);
  if (!endsWithVersionSegment(root)) root = `${root}/v1`;
  return `${root}/responses/input_tokens`.replace(/\/{2,}/gu, '/');
}

function buildResponsesInputTokensFallback(baseUrl: string): string {
  if (baseUrl.endsWith('/responses/input_tokens')) return baseUrl;
  let root = stripEndpointSuffix(baseUrl);
  if (!endsWithVersionSegment(root)) root = `${root}/v1`;
  return `${root}/responses/input_tokens`;
}

/**
 * Base URLs of OpenAI-compatible gateways are often already versioned
 * (`/v1`, but also `/api/paas/v4`, `/api/coding/paas/v4`, ...). Appending
 * `/v1` after an existing version segment can only produce a path that no
 * gateway serves, so treat any trailing `/v<digits>` as the API root.
 */
function endsWithVersionSegment(root: string): boolean {
  return /\/v\d+$/u.test(root);
}
