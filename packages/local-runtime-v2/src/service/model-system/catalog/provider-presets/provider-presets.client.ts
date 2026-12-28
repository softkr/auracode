import { MODELS_DEV_CATALOG_SOURCE_URL } from '@mavis/shared/models-dev';

export const MODELS_DEV_URL = MODELS_DEV_CATALOG_SOURCE_URL;

const MODELS_DEV_TIMEOUT_MS = 8_000;

export type ModelsDevCatalogFetchResult =
  | { readonly kind: 'not_modified' }
  | {
      readonly kind: 'updated';
      readonly catalog: Record<string, unknown>;
      readonly etag?: string;
    };

export async function fetchModelsDevCatalog(options: {
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly etag?: string;
}): Promise<ModelsDevCatalogFetchResult> {
  const response = await (options.fetchImpl ?? fetch)(MODELS_DEV_URL, {
    headers: {
      accept: 'application/json',
      ...(options.etag ? { 'if-none-match': options.etag } : {}),
    },
    signal: AbortSignal.timeout(options.timeoutMs ?? MODELS_DEV_TIMEOUT_MS),
  });
  if (response.status === 304) return { kind: 'not_modified' };
  if (!response.ok) throw new Error(`models.dev returned HTTP ${response.status}`);
  const catalog = await response.json();
  if (!isRecord(catalog)) throw new Error('models.dev returned an invalid catalog');
  const etag = response.headers.get('etag')?.trim();
  return { kind: 'updated', catalog, ...(etag ? { etag } : {}) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
