// The one answer to "may this provider call this model", so the local model list, the save entry
// (`selectModel`) and the Turn execution gate cannot disagree. A model that is not listed is never
// replaced here; its own upstream decides.
//
// Pure by contract: no fs, no process state, no runtime types. Callers pass a structured read-only
// view of the effective config.

export const CUSTOM_PROVIDER_ID_PREFIX = 'custom_provider:';

/** Which provider tree a selected model would actually be called through. */
export type ModelCallRoute = 'custom_provider' | 'configured_provider';

/** Where the selected model came from; decides the failure handling. */
export type ModelSelectionSource = 'explicit_request' | 'session_override' | 'config_default';

export type ModelAvailabilityErrorCode =
  | 'MODEL_NOT_AVAILABLE_FOR_ROUTE'
  | 'DEFAULT_MODEL_NOT_AVAILABLE_FOR_ROUTE';

export interface ModelAvailabilityProviderView {
  readonly options?: {
    readonly authMode?: unknown;
    readonly baseURL?: unknown;
    readonly [key: string]: unknown;
  };
  readonly models?: Readonly<Record<string, { readonly enabled?: unknown }>>;
}

export interface ModelAvailabilityCustomProviderView extends ModelAvailabilityProviderView {
  readonly enabled?: boolean;
}

/** Read-only projection of the effective config this module needs. */
export interface ModelAvailabilityConfigView {
  readonly provider?: Readonly<Record<string, ModelAvailabilityProviderView>>;
  readonly custom_provider?: Readonly<Record<string, ModelAvailabilityCustomProviderView>>;
}

export interface ModelAvailabilityInput {
  readonly config: ModelAvailabilityConfigView;
  readonly providerId: string;
  readonly modelId: string;
  readonly source: ModelSelectionSource;
}

export type ModelAvailability =
  | { readonly available: true; readonly route: ModelCallRoute }
  | {
      readonly available: false;
      readonly route: ModelCallRoute;
      readonly code: ModelAvailabilityErrorCode;
      readonly message: string;
    };

export function resolveModelCallRoute(providerId: string): ModelCallRoute {
  return providerId.startsWith(CUSTOM_PROVIDER_ID_PREFIX) ? 'custom_provider' : 'configured_provider';
}

/** Enabled model ids the given provider id may call right now, in configured order. */
export function listRouteModelIds(
  config: ModelAvailabilityConfigView,
  providerId: string,
): readonly string[] {
  if (resolveModelCallRoute(providerId) === 'configured_provider') {
    return enabledModelIds(config.provider?.[providerId]);
  }
  const provider = config.custom_provider?.[providerId.slice(CUSTOM_PROVIDER_ID_PREFIX.length)];
  return provider?.enabled === false ? [] : enabledModelIds(provider);
}

/** The single availability answer shared by list, save and Turn execution. */
export function resolveModelAvailability(input: ModelAvailabilityInput): ModelAvailability {
  const route = resolveModelCallRoute(input.providerId);
  const modelId = input.modelId.trim();
  if (modelId.length > 0 && listRouteModelIds(input.config, input.providerId).includes(modelId)) {
    return { available: true, route };
  }
  return {
    available: false,
    route,
    code:
      input.source === 'config_default'
        ? 'DEFAULT_MODEL_NOT_AVAILABLE_FOR_ROUTE'
        : 'MODEL_NOT_AVAILABLE_FOR_ROUTE',
    message: `Model "${input.providerId}/${input.modelId}" is not available for the "${route}" route.`,
  };
}

/** The first model any configured provider can call: custom providers first, in configured order. */
export function firstConfiguredModelKey(config: ModelAvailabilityConfigView): string | undefined {
  const providerIds = [
    ...Object.keys(config.custom_provider ?? {}).map((key) => `${CUSTOM_PROVIDER_ID_PREFIX}${key}`),
    ...Object.keys(config.provider ?? {}),
  ];
  for (const providerId of providerIds) {
    const [modelId] = listRouteModelIds(config, providerId);
    if (modelId) return `${providerId}/${modelId}`;
  }
  return undefined;
}

/**
 * The model new work starts on: `defaultModel` while its provider is still configured, otherwise
 * the first configured model. A configured provider that no longer lists the model keeps the
 * configured key, so the caller reports it instead of moving the conversation to another provider.
 */
export function resolveDefaultModelKey(
  config: ModelAvailabilityConfigView & { readonly defaultModel?: string },
): string | undefined {
  const configured = config.defaultModel?.trim();
  const slash = configured?.indexOf('/') ?? -1;
  if (configured && slash > 0 && isConfiguredProvider(config, configured.slice(0, slash))) {
    return configured;
  }
  return firstConfiguredModelKey(config) ?? configured;
}

function isConfiguredProvider(config: ModelAvailabilityConfigView, providerId: string): boolean {
  return resolveModelCallRoute(providerId) === 'custom_provider'
    ? Boolean(config.custom_provider?.[providerId.slice(CUSTOM_PROVIDER_ID_PREFIX.length)])
    : Boolean(config.provider?.[providerId]);
}

function enabledModelIds(provider: ModelAvailabilityProviderView | undefined): readonly string[] {
  return Object.entries(provider?.models ?? {})
    .filter(([, model]) => model?.enabled !== false)
    .map(([modelId]) => modelId);
}
