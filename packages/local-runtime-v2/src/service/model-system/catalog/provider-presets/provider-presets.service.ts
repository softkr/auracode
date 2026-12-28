import { CATALOG_TRANSPORTS_BY_NPM, getRuntimeRegion } from '@mavis/config';
import { MODELS_DEV_CATALOG_SOURCE_URL } from '@mavis/shared/models-dev';

import type { ByokProviderPresetView, UserModelInputView } from '../../contracts.js';
import { normalizeProviderBaseUrl } from '../../connectivity/provider-request.js';
import type { ModelProviderApi } from '../../identity.js';
import { isGeminiRejectedEffort } from '../../resolution/model-ref.js';
import {
  readProviderPresetSnapshotCandidates,
  type ProviderPresetRepositoryOptions,
} from './provider-presets.repository.js';
import {
  buildModelRecencyIndex,
  rankModelIdsByRecency,
  type ModelRecencyIndex,
  type RankModelsByRecencyInput,
} from './model-recency.js';

const PROVIDER_ICON_BASE_URL = 'https://models.dev/logos';
/** Providers with this ID prefix are not offered; aggregators that list their models are. */
const EXCLUDED_PROVIDER_ID_PREFIX = 'minimax';
const REGION_PINNED_PROVIDER_IDS = {
  cn: ['zhipuai-coding-plan', 'zhipuai', 'deepseek', 'moonshotai-cn', 'openai', 'anthropic'],
  en: ['zai-coding-plan', 'zai', 'deepseek', 'moonshotai', 'openai', 'anthropic'],
} as const;
// These IDs belong to models.dev, not the bundled inference registry. Keep their
// URLs and IDs intact, and make the billing plan explicit at selection time.
const PROVIDER_PLAN_NAMES = new Map([
  ['zai', 'Z.AI API'],
  ['zai-coding-plan', 'Z.AI Coding Plan'],
  ['zhipuai', 'Zhipu AI API'],
  ['zhipuai-coding-plan', 'Zhipu AI Coding Plan'],
]);

export interface ProviderPresetCatalogOptions extends ProviderPresetRepositoryOptions {
  readonly regionGetter?: () => 'cn' | 'en';
}

interface ModelsDevCatalogSnapshot {
  readonly version: 1;
  readonly source: typeof MODELS_DEV_CATALOG_SOURCE_URL;
  readonly updatedAt: number;
  readonly catalog: Record<string, unknown>;
}

interface ParsedModelsDevCatalogSnapshot {
  readonly snapshot: ModelsDevCatalogSnapshot;
  readonly presets: readonly ByokProviderPresetView[];
}

export class ProviderPresetCatalog {
  private recency?: { readonly updatedAt: number; readonly index: ModelRecencyIndex };

  constructor(private readonly options: ProviderPresetCatalogOptions = {}) {}

  /**
   * Orders model ids newest first by the local models.dev snapshot's
   * `last_updated`. Never contacts models.dev.
   */
  async rankModelsByRecency(
    input: RankModelsByRecencyInput & { readonly signal?: AbortSignal },
  ): Promise<string[]> {
    const latest = await latestCatalogSnapshot(this.options);
    input.signal?.throwIfAborted();
    if (!latest) return [...new Set(input.modelIds)];
    if (this.recency?.updatedAt !== latest.snapshot.updatedAt) {
      this.recency = {
        updatedAt: latest.snapshot.updatedAt,
        index: buildModelRecencyIndex(latest.snapshot.catalog),
      };
    }
    return rankModelIdsByRecency(this.recency.index, input);
  }

  async listProviderPresets(): Promise<ByokProviderPresetView[]> {
    const latest = await latestCatalogSnapshot(this.options);
    if (!latest) throw new Error('No valid models.dev catalog snapshot is available');
    const pinnedProviderIds =
      REGION_PINNED_PROVIDER_IDS[(this.options.regionGetter ?? getRuntimeRegion)()];
    return orderProviderPresets(latest.presets, pinnedProviderIds);
  }
}

function parseModelsDevProviderPresets(value: unknown): ByokProviderPresetView[] {
  if (!isRecord(value)) throw new Error('models.dev returned an invalid catalog');
  const presets: ByokProviderPresetView[] = [];
  for (const [providerId, rawProvider] of Object.entries(value)) {
    const preset = parseProvider(providerId, rawProvider);
    if (preset) presets.push(preset);
  }
  return presets.sort((left, right) => left.name.localeCompare(right.name));
}

function parseProvider(providerId: string, value: unknown): ByokProviderPresetView | undefined {
  if (
    !providerId.trim() ||
    providerId.toLowerCase().startsWith(EXCLUDED_PROVIDER_ID_PREFIX) ||
    !isRecord(value) ||
    !isRecord(value.models)
  ) {
    return undefined;
  }
  const transport = resolveTransport(providerId, value);
  if (!transport) return undefined;
  const models = Object.entries(value.models)
    .map(([modelId, model]) => parseModel(modelId, model, transport.apiFormat))
    .filter((model): model is UserModelInputView => model !== undefined)
    .sort((left, right) =>
      (left.displayName ?? left.modelId).localeCompare(right.displayName ?? right.modelId),
    );
  if (models.length === 0) return undefined;
  return {
    providerId,
    name: PROVIDER_PLAN_NAMES.get(providerId) ?? stringValue(value.name) ?? providerId,
    ...transport,
    models,
    iconUrl: `${PROVIDER_ICON_BASE_URL}/${encodeURIComponent(providerId)}.svg`,
  };
}

function resolveTransport(
  providerId: string,
  provider: Record<string, unknown>,
): { baseUrl: string; apiFormat: ModelProviderApi } | undefined {
  const transport = CATALOG_TRANSPORTS_BY_NPM.get(stringValue(provider.npm) ?? '');
  if (!transport) return undefined;
  const { apiFormat, canonical } = transport;
  const baseUrl =
    canonical?.providerId === providerId && provider.api === undefined
      ? canonical.baseUrl
      : stringValue(provider.api);
  if (!baseUrl || !isHttpUrl(baseUrl)) return undefined;
  return { baseUrl: normalizeProviderBaseUrl(apiFormat, baseUrl), apiFormat };
}

function isUnsupportedGeminiRealtimeModel(modelId: string, apiFormat: ModelProviderApi): boolean {
  return apiFormat === 'google-generative-ai' && /-(?:live|tts)(?:-|$)/iu.test(modelId.trim());
}

function parseModel(
  modelId: string,
  value: unknown,
  apiFormat: ModelProviderApi,
): UserModelInputView | undefined {
  if (
    !modelId.trim() ||
    !isRecord(value) ||
    value.tool_call !== true ||
    isUnsupportedGeminiRealtimeModel(modelId, apiFormat)
  ) {
    return undefined;
  }
  return {
    modelId,
    displayName: stringValue(value.name) ?? modelId,
    ...parseModelCapabilities(value),
    ...parseModelEffortOptions(value, apiFormat),
    ...parseModelModalities(value),
    ...parseModelLimit(value),
  };
}

function parseModelCapabilities(value: Record<string, unknown>): Partial<UserModelInputView> {
  return {
    attachment: value.attachment === true,
    reasoning: value.reasoning === true,
    toolCall: true,
    temperature: value.temperature === true,
  };
}

/**
 * Reads the catalog's declared reasoning-effort levels. models.dev describes
 * reasoning controls as `reasoning_options` entries; only an explicit
 * `{ type: 'effort', values: [...] }` entry means the model accepts effort
 * selection. A bare `reasoning: true` or a `toggle` entry only means the model
 * can think, so neither one produces `effortOptions` here. Declared strings
 * are preserved as-is (trimmed, de-duplicated, in catalog order) so levels the
 * CLI does not know about still reach validation and the wire unchanged, except
 * levels the protocol rejects (Gemini has nothing below `low`).
 */
function parseModelEffortOptions(
  value: Record<string, unknown>,
  apiFormat: ModelProviderApi,
): Partial<UserModelInputView> {
  if (!Array.isArray(value.reasoning_options)) return {};
  for (const option of value.reasoning_options) {
    if (!isRecord(option) || option.type !== 'effort' || !Array.isArray(option.values)) continue;
    const effortOptions = [
      ...new Set(
        option.values
          .filter((candidate): candidate is string => typeof candidate === 'string')
          .map((candidate) => candidate.trim())
          .filter((candidate) => candidate && !isGeminiRejectedEffort(apiFormat, candidate)),
      ),
    ];
    if (effortOptions.length > 0) return { effortOptions };
  }
  return {};
}

function parseModelModalities(value: Record<string, unknown>): Partial<UserModelInputView> {
  const modalities = isRecord(value.modalities) ? value.modalities : undefined;
  const input = stringArray(modalities?.input);
  const output = stringArray(modalities?.output);
  if (!input && !output) return {};
  return { modalities: { ...(input ? { input } : {}), ...(output ? { output } : {}) } };
}

function parseModelLimit(value: Record<string, unknown>): Partial<UserModelInputView> {
  const limit = isRecord(value.limit) ? value.limit : undefined;
  const context = positiveInteger(limit?.context);
  const output = positiveInteger(limit?.output);
  if (!context && !output) return {};
  return { limit: { ...(context ? { context } : {}), ...(output ? { output } : {}) } };
}

function orderProviderPresets(
  presets: readonly ByokProviderPresetView[],
  pinnedProviderIds: readonly string[],
): ByokProviderPresetView[] {
  const byId = new Map(presets.map((preset) => [preset.providerId, preset]));
  const pinned = pinnedProviderIds.flatMap((providerId) => {
    const preset = byId.get(providerId);
    if (!preset) return [];
    byId.delete(providerId);
    return [preset];
  });
  return [
    ...pinned,
    ...[...byId.values()].sort((left, right) => left.name.localeCompare(right.name)),
  ];
}

async function latestCatalogSnapshot(
  options: ProviderPresetCatalogOptions,
): Promise<ParsedModelsDevCatalogSnapshot | undefined> {
  const parsed: ParsedModelsDevCatalogSnapshot[] = [];
  for (const candidate of await readProviderPresetSnapshotCandidates(options)) {
    try {
      parsed.push(parseCatalogSnapshot(candidate));
    } catch {
      // A corrupt candidate must not hide another valid local snapshot.
    }
  }
  return parsed.sort((left, right) => right.snapshot.updatedAt - left.snapshot.updatedAt)[0];
}

function parseCatalogSnapshot(value: unknown): ParsedModelsDevCatalogSnapshot {
  const updatedAt = isRecord(value) ? positiveInteger(value.updatedAt) : undefined;
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    value.source !== MODELS_DEV_CATALOG_SOURCE_URL ||
    !updatedAt ||
    !isRecord(value.catalog)
  ) {
    throw new Error('Invalid models.dev catalog snapshot');
  }
  const presets = parseModelsDevProviderPresets(value.catalog);
  if (presets.length === 0) {
    throw new Error('models.dev catalog snapshot has no supported providers');
  }
  return {
    snapshot: {
      version: 1,
      source: MODELS_DEV_CATALOG_SOURCE_URL,
      updatedAt,
      catalog: value.catalog,
    },
    presets,
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function stringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const strings = value.filter((item): item is string => typeof item === 'string' && Boolean(item));
  return strings.length > 0 ? strings : undefined;
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}
