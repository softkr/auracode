import { parseProviderId } from '../resolution/model-key.js';
import type { DiscoveredModel } from '../connectivity/discover-models.js';
import { customProviderKind } from '../catalog/list-models.js';
import { ModelProviderServiceContext } from './service-context.js';
import {
  LocalModelProviderError,
  type ModelProviderTestOutcome,
} from '../contracts.js';
import { requireCacheStatusView } from './service-helpers.js';
import { savedProviderKeyLabel } from '../byok-keys/operations.js';

export async function testProvider(
  context: ModelProviderServiceContext,
  providerId: string,
  opts?: { apiKeyOverride?: string },
): Promise<ModelProviderTestOutcome> {
  const target = context.resolveTestTarget(providerId, undefined, {
    ...(opts?.apiKeyOverride ? { apiKeyOverride: opts.apiKeyOverride } : {}),
  });
  const result = await context.testResolvedTarget(target);
  const entry = context.toCacheEntry(result, target.fingerprint);
  await context.deps.cache.setProviderStatus(target.cacheKey, entry);
  const keyLabel = opts?.apiKeyOverride ? undefined : savedProviderKeyLabel(context, providerId);
  return {
    ok: result.ok,
    status: requireCacheStatusView(entry),
    ...(keyLabel ? { keyLabel } : {}),
  };
}

export async function testModel(
  context: ModelProviderServiceContext,
  providerId: string,
  modelId: string,
): Promise<ModelProviderTestOutcome> {
  const target = context.resolveTestTarget(providerId, modelId);
  const result = await context.testResolvedTarget(target);
  const entry = context.toCacheEntry(result, target.fingerprint);
  await context.deps.cache.setModelStatus(target.cacheKey, entry);
  const keyLabel = savedProviderKeyLabel(context, providerId);
  return {
    ok: result.ok,
    status: requireCacheStatusView(entry),
    ...(keyLabel ? { keyLabel } : {}),
  };
}

export async function discoverModels(
  context: ModelProviderServiceContext,
  providerId: string,
): Promise<DiscoveredModel[]> {
  const discoverer = context.deps.discoverer;
  if (!discoverer) {
    throw new LocalModelProviderError(
      503,
      'Model discovery is not configured',
      'MODEL_DISCOVERY_UNAVAILABLE',
    );
  }
  const target = context.resolveDiscoveryTarget(providerId);
  const result = await discoverer.discover(target);
  if (!result.ok) {
    throw new LocalModelProviderError(502, result.errorMessage, result.errorCode);
  }
  return result.models;
}

export function assertModelSelectable(
  context: ModelProviderServiceContext,
  providerId: string,
  modelId: string,
): void {
  const config = context.deps.configGetter();
  const parsed = parseProviderId(providerId);
  if (parsed?.source !== 'custom_provider') return;
  const provider = config.custom_provider?.[parsed.providerKey];
  if (provider && customProviderKind(provider) === 'oauth') return;
  context.resolveTestTarget(providerId, modelId);
}
