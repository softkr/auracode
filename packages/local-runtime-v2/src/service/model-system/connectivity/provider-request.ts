import { withAuraCodeUserAgent, withOpenCodeGoHeaders } from '@mavis/shared';

import type { ModelProviderApi } from '../identity.js';

/** Strips trailing `char` repeats in linear time (no backtracking regex). */
function trimTrailingChar(value: string, char: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === char) end -= 1;
  return value.slice(0, end);
}

export type { ModelProviderApi } from '../identity.js';

const MESSAGES_VERSION_HEADER = 'anthropic-messages'.replace('-messages', '-version');
/** Gemini API version segment pi's Google transport expects inside the base URL. */
const GEMINI_DEFAULT_API_VERSION = 'v1beta';
/** Largest page the Gemini `models.list` endpoint accepts. */
const GEMINI_MODELS_PAGE_SIZE = 1000;

export function buildProviderHeaders(input: {
  api: ModelProviderApi;
  apiKey: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  /** Conversation identity; see `ModelConnectionTestTarget.sessionId`. */
  sessionId?: string;
}): Headers {
  const defaults = defaultProviderHeaders(input.api, input.apiKey);
  const headers = new Headers(defaults);
  const attributedHeaders = withAuraCodeUserAgent(
    withOpenCodeGoHeaders(input.baseUrl, input.headers, input.sessionId),
  );
  for (const [name, value] of Object.entries(attributedHeaders)) {
    headers.set(name, value);
  }
  return headers;
}

function defaultProviderHeaders(api: ModelProviderApi, apiKey: string): Record<string, string> {
  if (api === 'anthropic-messages') {
    return {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      [MESSAGES_VERSION_HEADER]: '2026-10-21',
    };
  }
  if (api === 'google-generative-ai') {
    return { 'content-type': 'application/json', 'x-goog-api-key': apiKey };
  }
  return { 'content-type': 'application/json', Authorization: `Bearer ${apiKey}` };
}

export function buildModelDiscoveryHeaders(input: {
  api: ModelProviderApi;
  apiKey: string;
  baseUrl?: string;
  headers?: Record<string, string>;
}): Headers {
  const headers = buildProviderHeaders(input);
  // Google rejects a non-OAuth bearer token even when an API key is present.
  if (input.api === 'google-generative-ai') return headers;
  if (!headers.has('authorization')) headers.set('authorization', `Bearer ${input.apiKey}`);
  if (!headers.has('x-api-key')) headers.set('x-api-key', input.apiKey);
  return headers;
}

export function providerCompletionUrl(
  api: ModelProviderApi,
  baseUrl: string,
  modelId: string,
): string {
  const base = normalizeProviderBaseUrl(api, baseUrl);
  if (api === 'anthropic-messages') return `${base}/v1/messages`;
  if (api === 'openai-responses') return `${base}/responses`;
  if (api === 'google-generative-ai') {
    return `${base}/${geminiModelPath(modelId)}:streamGenerateContent?alt=sse`;
  }
  return `${base}/chat/completions`;
}

/** Same non-Vertex resource naming as `@google/genai` (`tModel`), passing user model IDs downstream without local format restrictions. */
function geminiModelPath(modelId: string): string {
  return modelId.startsWith('models/') || modelId.startsWith('tunedModels/')
    ? modelId
    : `models/${modelId}`;
}

/**
 * 모델 목록 후보 주소를 시도 순서로 나열한 것이며, 첫 항목은 해당 프로토콜의 네이티브 엔드포인트다. Anthropic Messages
 * 호환 게이트웨이는 `/v1/messages`만 구현하는 경우가 많다: DeepSeek는 Messages 호환 인터페이스를
 * `https://api.deepseek.com`의 하위 경로에 두고 모델 목록은 사이트 루트 `/models`에 둔다. 그래서 네이티브 엔드포인트가
 * 없을 때는 같은 base와 접두사를 뗀 것, 두 가지 OpenAI 스타일 후보도 함께 제공해야 한다.
 */
export function providerModelsUrls(api: ModelProviderApi, baseUrl: string): [string, ...string[]] {
  const base = normalizeProviderBaseUrl(api, baseUrl);
  if (api === 'google-generative-ai') return [`${base}/models?pageSize=${GEMINI_MODELS_PAGE_SIZE}`];
  if (api !== 'anthropic-messages') return [`${base}/models`];
  const primary = `${base}/v1/models`;
  const fallbacks = [`${base}/models`, originModelsUrl(base)].filter((url): url is string =>
    Boolean(url),
  );
  return [primary, ...new Set(fallbacks)];
}

function originModelsUrl(base: string): string | undefined {
  try {
    return `${new URL(base).origin}/models`;
  } catch {
    return undefined;
  }
}

export function normalizeProviderBaseUrl(api: ModelProviderApi, baseUrl: string): string {
  let base = trimTrailingChar(baseUrl, '/');
  if (api === 'anthropic-messages') {
    if (base.endsWith('/v1/messages')) base = base.slice(0, -'/v1/messages'.length);
    else if (base.endsWith('/messages')) base = base.slice(0, -'/messages'.length);
    if (base.endsWith('/v1')) base = base.slice(0, -'/v1'.length);
    return base;
  }
  if (api === 'google-generative-ai') return normalizeGeminiBaseUrl(base);
  if (base.endsWith('/chat/completions')) base = base.slice(0, -'/chat/completions'.length);
  else if (base.endsWith('/responses')) base = base.slice(0, -'/responses'.length);
  return base;
}

/**
 * Pi's Google transport appends `/models/{id}:streamGenerateContent` to the base
 * as is, so the base keeps its version segment. A pasted method or models URL is
 * cut back to the version, and a bare origin gets Gemini's default version.
 */
function normalizeGeminiBaseUrl(baseUrl: string): string {
  const withoutQuery = (baseUrl.split('?')[0] ?? baseUrl).replace(/\/+$/u, '');
  const base = withoutQuery.replace(/\/models(?:\/[^/]+)?$/u, '');
  return URL.canParse(base) && new URL(base).pathname === '/'
    ? `${base}/${GEMINI_DEFAULT_API_VERSION}`
    : base;
}

export function mergeProviderHeaders(
  ...records: Array<Record<string, string> | undefined>
): Record<string, string> | undefined {
  const merged = new Map<string, { name: string; value: string }>();
  for (const record of records) {
    for (const [name, value] of Object.entries(record ?? {})) {
      merged.set(name.toLowerCase(), { name, value });
    }
  }
  return merged.size > 0
    ? Object.fromEntries([...merged.values()].map(({ name, value }) => [name, value]))
    : undefined;
}
