import {
  buildModelEntry,
  configuredProviderKind,
  listByokRuntimeModels,
  routeModelEntries,
  type ModelProviderModelEntry,
} from './list-models.js';
import { modelCacheStatusFor, type ModelCacheData } from './model-cache.js';
import { readRuntimeDefaultModelSelection } from './model-selection.js';
import type { LocalRuntimeConfig } from '../contracts.js';

export interface LocalRuntimeModelSelection {
  readonly providerId?: string;
  readonly modelId?: string;
  readonly variant?: string | null;
}

export type LocalRuntimeModelKeyResolution =
  | { readonly kind: 'resolved'; readonly modelKey: string }
  | { readonly kind: 'ambiguous'; readonly candidates: readonly string[] }
  | { readonly kind: 'not_found' };

/** Build the route-aware model catalog consumed by desktop and local CLI surfaces. */
export function listLocalRuntimeModels(
  config: LocalRuntimeConfig,
  selection?: LocalRuntimeModelSelection,
  options?: { readonly cache?: ModelCacheData; readonly implicitCustomProviderThinking?: boolean },
): ModelProviderModelEntry[] {
  const runtimeDefault = readRuntimeDefaultModelSelection(config);
  const selectedProviderId = selection?.providerId ?? runtimeDefault?.providerId;
  const selectedModelId = selection?.modelId ?? runtimeDefault?.modelId;
  const selectionVariant = selection ? selection.variant : runtimeDefault?.variant;
  const hasSelectionVariant = selectionVariant !== undefined;
  const builtin = Object.entries(config.provider ?? {}).flatMap(([providerId, provider]) =>
    routeModelEntries(config, providerId, provider).map(([modelId, model]) =>
      buildModelEntry({
        providerId,
        modelId,
        model,
        selected: providerId === selectedProviderId && modelId === selectedModelId,
        selectionVariant,
        hasSelectionVariant,
        providerSource: 'provider',
        providerKind: configuredProviderKind(provider),
        providerName: provider.name ?? providerId,
        ...(typeof provider.api === 'string' ? { apiFormat: provider.api } : {}),
        status: options?.cache
          ? modelCacheStatusFor(options.cache, providerId, modelId)
          : undefined,
      }),
    ),
  );
  const byok = listByokRuntimeModels(
    config,
    {
      providerId: selectedProviderId,
      modelId: selectedModelId,
      variant: selectionVariant,
      hasVariant: hasSelectionVariant,
    },
    options?.cache,
    options?.implicitCustomProviderThinking === true
      ? { implicitCustomProviderThinking: true }
      : {},
  );
  return [...builtin, ...byok];
}

/**
 * Resolves user-authored model text against the same live catalog shown by the
 * Desktop selector. Exact keys and names win over shorthand matching; a
 * shorthand is accepted only when it identifies one model unambiguously.
 */
export function resolveLocalRuntimeModelKey(
  config: LocalRuntimeConfig,
  rawModel: string,
): LocalRuntimeModelKeyResolution {
  const input = rawModel.trim();
  if (!input) return { kind: 'not_found' };

  const catalog = listLocalRuntimeModels(config);
  const exactKey = uniqueModelMatches(
    catalog.filter((entry) => entry.modelConfigId.toLowerCase() === input.toLowerCase()),
  );
  if (exactKey) return exactKey;

  const exactName = uniqueModelMatches(
    catalog.filter(
      (entry) =>
        entry.modelId.toLowerCase() === input.toLowerCase() ||
        entry.displayName.toLowerCase() === input.toLowerCase(),
    ),
  );
  if (exactName) return exactName;

  const shorthand = normalizeModelSearchText(input);
  if (shorthand.length < 2) return { kind: 'not_found' };
  return (
    uniqueModelMatches(
      catalog.filter((entry) =>
        [entry.modelId, entry.displayName].some((value) =>
          normalizeModelSearchText(value).includes(shorthand),
        ),
      ),
    ) ?? { kind: 'not_found' }
  );
}

function uniqueModelMatches(
  entries: readonly ModelProviderModelEntry[],
): Exclude<LocalRuntimeModelKeyResolution, { readonly kind: 'not_found' }> | undefined {
  const candidates = [...new Set(entries.map((entry) => entry.modelConfigId))];
  const [candidate] = candidates;
  if (candidates.length === 1 && candidate !== undefined)
    return { kind: 'resolved', modelKey: candidate };
  if (candidates.length > 1) return { kind: 'ambiguous', candidates };
  return undefined;
}

function normalizeModelSearchText(value: string): string {
  return (
    value
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).join('');
}
