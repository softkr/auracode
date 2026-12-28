import { firstConfiguredModelKey, getDataDir, withCatalogModels } from '@mavis/config';

import { parseProviderId, parseSourceQualifiedModelKey } from '../resolution/model-key.js';
import type {
  LocalByokConfigDraft,
  LocalCustomProviderConfig,
  LocalCustomProvidersConfig,
  LocalModelConfig,
  LocalModelProviderServiceDeps,
  LocalRuntimeConfig,
} from '../contracts.js';
import { cacheStatusView, type ModelCacheStatusView } from '../catalog/list-models.js';
import type { ModelCacheStatusEntry } from '../catalog/model-cache.js';
import type { CustomProviderViewOptions } from '../catalog/provider-views.js';
import { LocalModelProviderError } from '../contracts.js';

export function patchModelParameters(
  model: LocalModelConfig,
  normalizedPatch: LocalModelConfig,
): LocalModelConfig {
  return {
    ...model,
    limit: { ...model.limit, ...normalizedPatch.limit },
  };
}

export function removeLegacyCustomProviderNpm(provider: LocalCustomProviderConfig): void {
  delete provider.npm;
}

/**
 * Keep the global default callable after a custom Provider/model mutation.
 * The replacement is the first model any remaining provider offers.
 */
export function resetUnavailableCustomDefaultModel(
  draft: LocalByokConfigDraft,
  currentConfig?: Pick<LocalRuntimeConfig, 'provider'>,
): boolean {
  const selected = parseSourceQualifiedModelKey(draft.defaultModel);
  if (selected?.source !== 'custom_provider') return false;
  const providers = withCatalogModels(
    draft.custom_provider as LocalCustomProvidersConfig | undefined,
    getDataDir(),
  );
  const provider = providers?.[selected.providerKey];
  const model = provider?.models?.[selected.modelId];
  if (provider?.enabled !== false && model && model.enabled !== false) return false;

  draft.defaultModel = firstConfiguredModelKey({
    ...(currentConfig?.provider ? { provider: currentConfig.provider } : {}),
    custom_provider: providers,
  });
  draft.defaultModelVariant = undefined;
  return true;
}

export function nextDuplicateProviderName(input: {
  requestedName?: string;
  sourceName?: string;
  sourceProviderKey: string;
  providers: LocalCustomProvidersConfig;
}): string {
  const sourceDisplayName = input.sourceName?.trim() || input.sourceProviderKey;
  const baseName = input.requestedName?.trim() || `${sourceDisplayName} Copy`;
  const existingNames = new Set(
    Object.entries(input.providers).map(
      // A retired provider can survive in config as a null entry (e.g.
      // `oaii-oauth: null`); it still occupies its key as a display name.
      ([providerKey, provider]) => provider?.name?.trim() || providerKey,
    ),
  );
  if (!existingNames.has(baseName)) return baseName;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${baseName} ${suffix}`;
    if (!existingNames.has(candidate)) return candidate;
  }
}

export function modelParametersMatch(
  model: LocalModelConfig,
  expected: {
    expectedContextLimit: number;
    expectedMaxOutputTokens: number;
  },
): boolean {
  return (
    (model.limit?.context ?? 0) === expected.expectedContextLimit &&
    (model.limit?.output ?? 0) === expected.expectedMaxOutputTokens
  );
}

export function requireCacheStatusView(entry: ModelCacheStatusEntry): ModelCacheStatusView {
  const status = cacheStatusView(entry);
  if (!status) throw new Error('Model cache status entry is invalid');
  return status;
}

export function customProviderKeyFromId(providerId: string): string {
  const parsed = parseProviderId(providerId);
  const providerKey =
    parsed?.source === 'custom_provider' ? parsed.providerKey : providerId?.trim();
  if (!providerKey) {
    throw new LocalModelProviderError(400, 'Invalid model provider id', 'VALIDATION_ERROR');
  }
  return providerKey;
}

export function asLocalModelProviderError(error: unknown): LocalModelProviderError {
  if (error instanceof LocalModelProviderError) return error;
  return new LocalModelProviderError(
    500,
    error instanceof Error ? error.message : String(error),
    'MODEL_PROVIDER_INTERNAL_ERROR',
  );
}

export function customProviderViewOptions(
  deps: Pick<LocalModelProviderServiceDeps, 'byokKeyPool'>,
): CustomProviderViewOptions {
  return {
    ...(deps.byokKeyPool ? { byokKeyPool: deps.byokKeyPool } : {}),
  };
}
