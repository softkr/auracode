export type ProviderAuthMode = 'api-key' | 'oauth';

export interface ResolvedProviderAuthMode {
  authMode: ProviderAuthMode;
  warnings: string[];
}

export function resolveProviderAuthMode(
  input: { authMode?: unknown } | undefined,
): ResolvedProviderAuthMode {
  const authMode = input?.authMode;
  if (authMode === 'api-key' || authMode === 'oauth') return { authMode, warnings: [] };
  return {
    authMode: 'api-key',
    warnings:
      typeof authMode === 'string'
        ? [`Unknown provider authMode "${authMode}"; using an API key.`]
        : [],
  };
}
