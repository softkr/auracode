/** Product identity sent as `User-Agent` on Aura Code third-party model requests. */
export const AURA_CODE_USER_AGENT = 'AuraCode';

/**
 * Adds the Aura Code `User-Agent` so providers can attribute traffic to the
 * product instead of the generic SDK default. A User-Agent the user configured
 * for the provider is kept, matched case-insensitively.
 */
export function withAuraCodeUserAgent(
  headers?: Readonly<Record<string, string>>,
): Record<string, string> {
  const merged: Record<string, string> = { ...headers };
  if (Object.keys(merged).some((name) => name.toLowerCase() === 'user-agent')) return merged;
  merged['User-Agent'] = AURA_CODE_USER_AGENT;
  return merged;
}
