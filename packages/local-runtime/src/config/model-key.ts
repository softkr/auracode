// Source-aware model key parsing for BYOK provider sources.
//
// Model keys keep the legacy `providerId/modelId` shape; the providerId part
// encodes which config tree the provider lives in:
//
//   'acme/acme-large'                     -> config.provider
//   'custom_provider:openai-work/gpt-4.1' -> config.custom_provider['openai-work']

export const CUSTOM_PROVIDER_ID_PREFIX = 'custom_provider:';

export type ModelProviderSource = 'provider' | 'custom_provider';

export interface ParsedProviderId {
  source: ModelProviderSource;
  /** Full provider id as used in model keys (e.g. 'custom_provider:openai-work'). */
  providerId: string;
  /** Key into the source config tree (e.g. 'openai-work', 'acme'). */
  providerKey: string;
}

export interface ParsedModelKey extends ParsedProviderId {
  modelId: string;
}

export function parseProviderId(
  providerId: string | undefined | null,
): ParsedProviderId | undefined {
  if (typeof providerId !== 'string' || providerId.length === 0) return undefined;
  if (providerId.startsWith(CUSTOM_PROVIDER_ID_PREFIX)) {
    const providerKey = providerId.slice(CUSTOM_PROVIDER_ID_PREFIX.length);
    if (!providerKey) return undefined;
    return { source: 'custom_provider', providerId, providerKey };
  }
  return { source: 'provider', providerId, providerKey: providerId };
}

export function parseSourceQualifiedModelKey(
  raw: string | undefined | null,
): ParsedModelKey | undefined {
  if (typeof raw !== 'string') return undefined;
  const slash = raw.indexOf('/');
  if (slash <= 0 || slash === raw.length - 1) return undefined;
  const parsedProvider = parseProviderId(raw.slice(0, slash));
  if (!parsedProvider) return undefined;
  return { ...parsedProvider, modelId: raw.slice(slash + 1) };
}

export function formatModelKey(providerId: string, modelId: string): string {
  return `${providerId}/${modelId}`;
}
