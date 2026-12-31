/** The storage prefix of a provider the user added; it means nothing outside the config file. */
const CUSTOM_PROVIDER_PREFIX = 'custom_provider:';

export function formatTuiProviderName(providerId: string): string {
  return providerId.startsWith(CUSTOM_PROVIDER_PREFIX) &&
    providerId.length > CUSTOM_PROVIDER_PREFIX.length
    ? providerId.slice(CUSTOM_PROVIDER_PREFIX.length)
    : providerId;
}

/** `provider/model` as a person writes it. */
export function formatTuiModelName(providerId: string, modelId: string): string {
  return `${formatTuiProviderName(providerId)}/${modelId}`;
}
