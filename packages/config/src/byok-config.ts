// Provider tree parsing, split out of config.ts (2000-line layout budget). Types stay in config.ts;
// the back edge here is type-only, so there is no runtime import cycle.

import { sortThinkingEffortOptions } from '@mavis/shared/thinking-effort';

import type { CustomProvidersConfig, ModelsConfig } from './config.js';

export function parseCustomProvidersConfig(raw: unknown): CustomProvidersConfig | undefined {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw as Record<string, unknown>).filter(
    ([, value]) => value != null && typeof value === 'object' && !Array.isArray(value),
  );
  if (entries.length === 0) return undefined;
  return Object.fromEntries(
    entries.map(([providerKey, provider]) => [
      providerKey,
      normalizeLegacyThinkingEffort(provider as Record<string, unknown>),
    ]),
  ) as CustomProvidersConfig;
}

/** Hand-configured `provider.*` entries. One without its own connection cannot be called. */
export function parseConfiguredProviders(raw: unknown): ModelsConfig {
  if (!isPlainRecord(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).flatMap(([providerKey, provider]) =>
      isPlainRecord(provider) && hasOwnConnection(provider.options)
        ? [[providerKey, normalizeLegacyThinkingEffort(provider)]]
        : [],
    ),
  ) as ModelsConfig;
}

function hasOwnConnection(options: unknown): boolean {
  return isPlainRecord(options) && options.authMode !== 'managed-login';
}

function normalizeLegacyThinkingEffort(provider: Record<string, unknown>): Record<string, unknown> {
  if (!isPlainRecord(provider.models)) return provider;
  let changed = false;
  const models = Object.fromEntries(
    Object.entries(provider.models).map(([modelId, value]) => {
      if (!isPlainRecord(value) || !isPlainRecord(value.thinking)) return [modelId, value];
      const legacyEffort =
        typeof value.thinking.effort === 'string' ? value.thinking.effort.trim() : '';
      const configuredDefaultEffort =
        typeof value.thinking.defaultEffort === 'string' ? value.thinking.defaultEffort.trim() : '';
      if (
        !Object.hasOwn(value.thinking, 'effort') &&
        !Object.hasOwn(value.thinking, 'defaultEffort')
      ) {
        return [modelId, value];
      }

      const effortOptions: string[] = [];
      const seen = new Set<string>();
      if (Array.isArray(value.thinking.effortOptions)) {
        for (const option of value.thinking.effortOptions) {
          if (typeof option !== 'string') continue;
          const normalized = option.trim();
          if (!normalized || seen.has(normalized)) continue;
          seen.add(normalized);
          effortOptions.push(normalized);
        }
      }
      if (legacyEffort && !seen.has(legacyEffort)) {
        seen.add(legacyEffort);
        effortOptions.push(legacyEffort);
      }
      if (configuredDefaultEffort && !seen.has(configuredDefaultEffort)) {
        seen.add(configuredDefaultEffort);
        effortOptions.push(configuredDefaultEffort);
      }

      const thinkingRest = { ...value.thinking };
      delete thinkingRest.effort;
      delete thinkingRest.effortOptions;
      delete thinkingRest.defaultEffort;
      const orderedEffortOptions = sortThinkingEffortOptions(effortOptions);
      const thinking = {
        ...thinkingRest,
        ...(orderedEffortOptions.length > 0 ? { effortOptions: orderedEffortOptions } : {}),
        ...(configuredDefaultEffort ? { defaultEffort: configuredDefaultEffort } : {}),
      };
      const model = { ...value };
      if (Object.keys(thinking).length > 0) model.thinking = thinking;
      else delete model.thinking;
      changed = true;
      return [modelId, model];
    }),
  );
  return changed ? { ...provider, models } : provider;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
