// Models of a custom provider configured with only a URL and a key. They come from the models.dev
// snapshot bundled with each release, or from a newer one that an earlier version downloaded.

import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

import { configFileSignature } from './config-file-signature.js';
import type { ModelConfig } from './config.js';

const SNAPSHOT_NAME = 'models-dev-catalog.json';
const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));
/** The built CLI, then the source tree. */
const BUNDLED_SNAPSHOT_DIRECTORIES = ['assets', '../../local-runtime-v2/assets'];

export interface CatalogTransport {
  readonly apiFormat:
    | 'anthropic-messages'
    | 'openai-completions'
    | 'openai-responses'
    | 'google-generative-ai';
  // Only the canonical Provider ID for this npm package may omit `api` and use
  // the official base URL; every other provider must declare a valid `api`.
  readonly canonical?: { readonly providerId: string; readonly baseUrl: string };
}

// OpenRouter ships its own SDK package in models.dev, but its wire protocol is
// the OpenAI chat-completions API.
export const CATALOG_TRANSPORTS_BY_NPM: ReadonlyMap<string, CatalogTransport> = new Map<
  string,
  CatalogTransport
>([
  [
    '@ai-sdk/openai',
    {
      apiFormat: 'openai-responses',
      canonical: { providerId: 'openai', baseUrl: 'https://api.openai.com/v1' },
    },
  ],
  ['@ai-sdk/openai-compatible', { apiFormat: 'openai-completions' }],
  [
    '@ai-sdk/anthropic',
    {
      apiFormat: 'anthropic-messages',
      canonical: { providerId: 'anthropic', baseUrl: 'https://api.anthropic.com' },
    },
  ],
  [
    '@openrouter/ai-sdk-provider',
    {
      apiFormat: 'openai-completions',
      canonical: { providerId: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' },
    },
  ],
  // `@ai-sdk/google-vertex` stays unmapped: Vertex uses project/location and
  // Google Cloud credentials, not a base URL plus API key.
  [
    '@ai-sdk/google',
    {
      apiFormat: 'google-generative-ai',
      canonical: {
        providerId: 'google',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      },
    },
  ],
]);

interface CatalogTarget {
  kind?: string;
  api?: string;
  options?: { baseURL?: unknown; authMode?: unknown };
  models?: Record<string, unknown>;
}

export function catalogSnapshotSignature(dataDir: string): string {
  return configFileSignature(cachedSnapshotPath(dataDir));
}

/**
 * Fills in the models, and the API format when it is absent, of every provider that lists no
 * models and whose URL the catalog knows. A provider with its own `models` is left alone.
 * shortcut: an unknown URL gets no models; import them in /provider, or query its model list here.
 */
export function withCatalogModels<Provider extends CatalogTarget>(
  providers: Record<string, Provider> | undefined,
  dataDir: string,
): Record<string, Provider> | undefined {
  const needsModels = Object.values(providers ?? {}).some(listsNoModels);
  const catalog = needsModels ? readNewestCatalog(dataDir) : undefined;
  if (!providers || !catalog) return providers;
  return Object.fromEntries(
    Object.entries(providers).map(([key, provider]) => {
      const match = listsNoModels(provider)
        ? findCatalogProvider(catalog, provider.options?.baseURL)
        : undefined;
      return [
        key,
        match
          ? {
              ...provider,
              api: provider.api ?? match.api,
              models: match.models,
              automaticModels: true,
            }
          : provider,
      ];
    }),
  );
}

function listsNoModels(provider: CatalogTarget): boolean {
  return (
    provider.kind !== 'oauth' &&
    provider.options?.authMode !== 'oauth' &&
    Object.keys(provider.models ?? {}).length === 0
  );
}

function findCatalogProvider(
  catalog: Record<string, unknown>,
  baseUrl: unknown,
): { api: string; models: Record<string, ModelConfig> } | undefined {
  if (typeof baseUrl !== 'string' || !baseUrl.trim()) return undefined;
  let match: { api: string; models: Record<string, unknown> } | undefined;
  for (const [providerId, provider] of Object.entries(catalog)) {
    if (!isRecord(provider) || !isRecord(provider.models)) continue;
    const transport = CATALOG_TRANSPORTS_BY_NPM.get(String(provider.npm));
    if (!transport) continue;
    const canonical = transport.canonical;
    const url =
      provider.api ?? (canonical?.providerId === providerId ? canonical.baseUrl : undefined);
    if (typeof url !== 'string' || comparableUrl(url) !== comparableUrl(baseUrl)) continue;
    // Two entries can share one URL; the larger one covers the models of both.
    if (match && Object.keys(match.models).length >= Object.keys(provider.models).length) continue;
    match = { api: transport.apiFormat, models: provider.models };
  }
  return match && { api: match.api, models: catalogModels(match.models) };
}

/** Newest first. Every model but the newest of its family is `superseded`: callable, not listed. */
function catalogModels(models: Record<string, unknown>): Record<string, ModelConfig> {
  const usable = Object.entries(models)
    .flatMap(([id, model]) =>
      isRecord(model) && model.tool_call === true
        ? [{ id, model, family: String(model.family ?? id), released: String(model.release_date) }]
        : [],
    )
    .sort((left, right) => right.released.localeCompare(left.released));
  const listedFamilies = new Set<string>();
  const entries = usable.map(({ id, model, family }): [string, ModelConfig] => {
    // `gpt-6-luna-healthcare` or a dated `claude-haiku-4-5-20251001` never stands for its family.
    const isVariant = usable.some(
      (other) =>
        other.family === family &&
        id.startsWith(`${other.id}-`) &&
        /^(?:[a-z]|\d{8}$)/iu.test(id.slice(other.id.length + 1)),
    );
    const listed = !isVariant && model.status !== 'deprecated' && !listedFamilies.has(family);
    if (listed) listedFamilies.add(family);
    return [id, { ...catalogModelConfig(model), ...(listed ? {} : { superseded: true }) }];
  });
  return Object.fromEntries([
    ...entries.filter(([, model]) => !model.superseded),
    ...entries.filter(([, model]) => model.superseded),
  ]);
}

function catalogModelConfig(model: Record<string, unknown>): ModelConfig {
  const limit = isRecord(model.limit) ? model.limit : {};
  const context = positiveInteger(limit.context);
  const output = positiveInteger(limit.output);
  const input = isRecord(model.modalities) ? model.modalities.input : undefined;
  const effortOptions = (Array.isArray(model.reasoning_options) ? model.reasoning_options : [])
    .filter(isRecord)
    .find((option) => option.type === 'effort' && Array.isArray(option.values))?.values as
    | unknown[]
    | undefined;
  const efforts = effortOptions?.filter((value): value is string => typeof value === 'string');
  return {
    ...(typeof model.name === 'string' ? { name: model.name } : {}),
    configuration_source: 'discovered',
    reasoning: model.reasoning === true,
    tool_call: true,
    ...(context || output
      ? { limit: { ...(context ? { context } : {}), ...(output ? { output } : {}) } }
      : {}),
    ...(Array.isArray(input) ? { modalities: { input } } : {}),
    ...(efforts?.length ? { thinking: { effortOptions: efforts } } : {}),
  } as ModelConfig;
}

function readNewestCatalog(dataDir: string): Record<string, unknown> | undefined {
  const bundledPaths = BUNDLED_SNAPSHOT_DIRECTORIES.map((directory) =>
    join(MODULE_DIRECTORY, directory, `${SNAPSHOT_NAME}.gz`),
  );
  return [cachedSnapshotPath(dataDir), ...bundledPaths]
    .flatMap((filePath) => readSnapshot(filePath) ?? [])
    .sort((left, right) => right.updatedAt - left.updatedAt)[0]?.catalog;
}

function readSnapshot(
  filePath: string,
): { updatedAt: number; catalog: Record<string, unknown> } | undefined {
  try {
    const bytes = fs.readFileSync(filePath);
    const value: unknown = JSON.parse(
      (filePath.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'),
    );
    return isRecord(value) && value.version === 1 && isRecord(value.catalog)
      ? { updatedAt: positiveInteger(value.updatedAt) ?? 0, catalog: value.catalog }
      : undefined;
  } catch {
    // A missing or damaged snapshot falls through to the next one.
    return undefined;
  }
}

function cachedSnapshotPath(dataDir: string): string {
  return join(dataDir, 'cache', SNAPSHOT_NAME);
}

function comparableUrl(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/\/+$/u, '')
    .replace(/\/v1(?:beta)?$/u, '');
}

function positiveInteger(value: unknown): number | undefined {
  return Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
