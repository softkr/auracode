import { ThinkingLevel, type IAgentConfig, type IModelRef } from '@mavis/protocol';
import type { Api, Model } from '@earendil-works/pi-ai';
import type { ThinkingLevel as PiThinkingLevel } from '@earendil-works/pi-agent-core';
import type { LLMModelConfig } from '@mavis/agent-core/pi-turn-runner';
import { withOpenCodeGoHeaders, withOpenRouterAttributionHeaders } from '@mavis/shared';
import { logger } from '../common/logger.js';
import { resolveProviderAuthMode, type ProviderAuthMode } from '@mavis/config';
import type { LocalModelsConfig, LocalProviderOptions } from '../config/types.js';
import { parseProviderId } from '../config/model-key.js';
import {
  buildLocalProviderHeaders,
  normalizeMessagesBaseUrlForPi,
  providerRouteForAuthMode,
  readAgentHeaderId,
} from './model-resolver-helpers.js';
import {
  planCustomProviderResolution,
  readStringRecord,
  resolveByokResolutionPlan,
  type LocalByokProviderConfig,
} from './model-resolver-byok.js';
import { hasOpenPlatformThinkingVariants } from './openplatform-thinking-patcher.js';
import { LocalDynamicMaxTokensState } from './dynamic-max-tokens.js';
import { composeLocalModelStream } from './model-stream-composition.js';
import { resolveModelThinkingProtocol } from '../model-provider/thinking.js';
import type { ModelProviderApi } from '../model-provider/provider-request.js';
import type {
  LocalModelResolveInput,
  LocalModelResolverLike,
} from './model-resolver-contract.js';
import { lookupLocalCatalogModel, lookupLocalModelLimits } from './model-catalog.js';
import { readSelectedThinkingEffort } from '../model-provider/model-selection.js';
import { resolveLocalModelCompatibility } from './model-resolver-compat.js';

export type {
  LocalModelResolveInput,
  LocalModelResolverLike,
  LocalRuntimeAuthContext,
} from './model-resolver-contract.js';

export type { LocalByokProviderConfig } from './model-resolver-byok.js';

export { lookupLocalModelLimits } from './model-catalog.js';

export const DEFAULT_LOCAL_PI_API: Api = 'anthropic-messages';
const OPENAI_CODEX_PROVIDER = 'openai-codex';

const THINKING_LEVEL_TO_PI: Record<ThinkingLevel, PiThinkingLevel> = {
  [ThinkingLevel.OFF]: 'off',
  [ThinkingLevel.MINIMAL]: 'minimal',
  [ThinkingLevel.LOW]: 'low',
  [ThinkingLevel.MEDIUM]: 'medium',
  [ThinkingLevel.HIGH]: 'high',
  [ThinkingLevel.XHIGH]: 'xhigh',
};

export interface LocalModelResolverOptions {
  providerConfig?: LocalModelsConfig;
  providerConfigGetter?: () => LocalModelsConfig;
  /** BYOK tree (`custom_provider`) for source-aware model keys. */
  byokConfigGetter?: () => LocalByokProviderConfig | undefined;
  providerAuthGetter?: (provider: string) => Promise<string | undefined> | string | undefined;
  defaultApi?: Api;
  dynamicMaxTokensState?: LocalDynamicMaxTokensState;
  streamFn?: LLMModelConfig['streamFn'];
  fetchImpl?: LLMModelConfig['fetch'];
  /** Enables metadata-free custom-provider thinking only for the new TUI product. */
  implicitCustomProviderThinking?: boolean;
}

export function resolveLocalProviderCredentials(
  provider: string,
  modelRef: IModelRef,
  providerConfig?: LocalModelsConfig,
): {
  apiKey?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  rawProviderOptions?: LocalProviderOptions;
  authMode: ProviderAuthMode;
  warnings: string[];
} {
  const refKey = modelRef.api_key?.trim();
  const refBaseUrl = modelRef.base_url?.trim();
  const cfg = providerConfig?.[provider];
  const opts = cfg?.options;
  const baseUrl = refBaseUrl || opts?.baseURL;
  // Header config has two user-authored layers in config.yaml:
  // provider.options.headers are defaults for every model under the provider,
  // while provider.models.<model_id>.headers are per-model overrides.
  const optionHeaders = readStringRecord(opts?.headers);
  const modelHeaders = readStringRecord(cfg?.models?.[modelRef.model_id?.trim() ?? '']?.headers);
  const authModeResolution = resolveProviderAuthMode({ authMode: opts?.authMode });
  // Merge order is intentional:
  // 1. provider-level config defaults
  // 2. model-level config overrides
  // Runtime identity headers are added later by buildLocalProviderHeaders().
  return {
    apiKey:
      refKey ||
      (typeof opts?.apiKey === 'string' && opts.apiKey.length > 0
        ? opts.apiKey
        : undefined),
    baseUrl,
    ...(optionHeaders || modelHeaders
      ? { headers: { ...optionHeaders, ...modelHeaders } }
      : {}),
    ...(opts ? { rawProviderOptions: opts } : {}),
    authMode: authModeResolution.authMode,
    warnings: authModeResolution.warnings,
  };
}

export class LocalModelResolver implements LocalModelResolverLike {
  private readonly providerConfig: LocalModelsConfig | undefined;
  private readonly providerConfigGetter: (() => LocalModelsConfig) | undefined;
  private readonly byokConfigGetter: (() => LocalByokProviderConfig | undefined) | undefined;
  private readonly providerAuthGetter:
    | ((provider: string) => Promise<string | undefined> | string | undefined)
    | undefined;
  private readonly defaultApi: Api;
  private readonly dynamicMaxTokensState: LocalDynamicMaxTokensState | undefined;
  private readonly transport: Pick<LLMModelConfig, 'streamFn' | 'fetch'>;

  constructor(private readonly options: LocalModelResolverOptions = {}) {
    this.providerConfig = options.providerConfig;
    this.providerConfigGetter = options.providerConfigGetter;
    this.byokConfigGetter = options.byokConfigGetter;
    this.providerAuthGetter = options.providerAuthGetter;
    this.defaultApi = options.defaultApi ?? DEFAULT_LOCAL_PI_API;
    this.dynamicMaxTokensState = options.dynamicMaxTokensState;
    this.transport = { streamFn: options.streamFn, fetch: options.fetchImpl };
  }

  async resolveModel(input: LocalModelResolveInput): Promise<LLMModelConfig> {
    const modelRef = (input.agentConfig as IAgentConfig).model;
    if (!modelRef) {
      throw new Error('LocalModelResolver: agentConfig.model is required');
    }
    const provider = modelRef.provider?.trim() ?? '';
    const modelId = modelRef.model_id?.trim() ?? '';
    if (!provider) throw new Error('LocalModelResolver: ModelRef.provider is required');
    if (!modelId) throw new Error('LocalModelResolver: ModelRef.model_id is required');

    const providerConfig = this.providerConfigGetter?.() ?? this.providerConfig;
    const parsed = parseProviderId(provider);
    if (parsed && parsed.source !== 'provider') {
      const plan = planCustomProviderResolution({
        byok: this.byokConfigGetter?.(),
        provider,
        providerKey: parsed.providerKey,
        modelId,
      });
      if (plan) {
        const resolvedPlan = await resolveByokResolutionPlan(plan, this.providerAuthGetter);
        logger.info(
          { provider, modelId, route: parsed.source },
          `[model-resolve-route] ${parsed.source} — resolved via source-qualified key`,
        );
        return this.finishResolve({
          sessionId: input.sessionId,
          agentConfig: input.agentConfig,
          modelRef,
          modelId,
          byokProvider: true,
          customProvider: !plan.authProvider,
          ...(plan.runtimeProvider
            ? { catalogModel: lookupLocalCatalogModel(plan.runtimeProvider, modelId) }
            : {}),
          ...resolvedPlan,
        });
      }
      throw new Error(
        `LocalModelResolver: BYOK model configuration "${provider}/${modelId}" is unavailable or disabled.`,
      );
    }

    const credentials = resolveLocalProviderCredentials(provider, modelRef, providerConfig);
    const limits = lookupLocalModelLimits(provider, modelId);
    const isOpenAiCodex = provider === OPENAI_CODEX_PROVIDER;
    const providerAuthKey = isOpenAiCodex
      ? (await this.providerAuthGetter?.(provider))?.trim()
      : undefined;
    const apiKey = isOpenAiCodex ? providerAuthKey : credentials.apiKey;
    const baseUrl = credentials.baseUrl ?? (isOpenAiCodex ? limits.baseUrl : undefined);
    if (!apiKey) {
      if (provider === OPENAI_CODEX_PROVIDER) {
        throw new Error(
          `LocalModelResolver: openai-codex login required; no OAuth credentials found.`,
        );
      }
      throw new Error(`LocalModelResolver: api_key not configured for provider "${provider}".`);
    }
    if (!baseUrl) {
      throw new Error(`LocalModelResolver: base_url not configured for provider "${provider}".`);
    }
    const route = providerRouteForAuthMode(credentials.authMode);
    logger.info(
      { provider, modelId, route, authMode: credentials.authMode },
      `[model-resolve-route] ${route} — resolved via builtin provider credentials`,
    );
    return this.finishResolve({
      sessionId: input.sessionId,
      agentConfig: input.agentConfig,
      modelRef,
      provider,
      modelId,
      api: limits.api ?? this.defaultApi,
      apiKey,
      baseUrl,
      contextWindow: limits.contextWindow,
      maxTokens: limits.maxTokens,
      byokProvider: credentials.authMode === 'oauth',
      customProvider: false,
      configHeaders: credentials.headers,
      catalogModel: lookupLocalCatalogModel(provider, modelId),
    });
  }

  private finishResolve(input: {
    sessionId: string;
    agentConfig: IAgentConfig;
    modelRef: IModelRef;
    provider: string;
    modelId: string;
    api: Api;
    apiKey: string;
    baseUrl: string;
    contextWindow: number;
    maxTokens: number;
    byokProvider: boolean;
    customProvider: boolean;
    runtimeProvider?: string;
    configHeaders?: Record<string, string>;
    catalogModel?: Model<Api>;
  }): LLMModelConfig {
    const { modelRef } = input;
    const effectiveContextWindow =
      typeof modelRef.context_window === 'number' && modelRef.context_window > 0
        ? modelRef.context_window
        : input.contextWindow;
    const effectiveMaxTokens =
      typeof modelRef.max_tokens === 'number' && modelRef.max_tokens > 0
        ? modelRef.max_tokens
        : input.maxTokens;
    const supportImage = !!modelRef.capabilities?.support_image;
    const supportVideo = !!modelRef.capabilities?.support_video;
    const effectiveApi = input.api;
    const thinkingLevel = modelRef.thinking_level;
    const thinkingToggleOn = thinkingLevel !== undefined && thinkingLevel !== ThinkingLevel.OFF;
    const selectedEffort = readSelectedThinkingEffort(
      modelRef.capabilities as Record<string, unknown> | undefined,
    );
    const providerApi =
      effectiveApi === 'anthropic-messages' ||
      effectiveApi === 'openai-completions' ||
      effectiveApi === 'openai-responses'
        ? (effectiveApi as ModelProviderApi)
        : undefined;
    const protocolThinking =
      input.customProvider && providerApi && thinkingToggleOn
        ? resolveModelThinkingProtocol(providerApi, selectedEffort)
        : undefined;
    const hasOpenPlatformThinking = hasOpenPlatformThinkingVariants(modelRef);
    const isImplicitCustomProvider =
      this.options.implicitCustomProviderThinking === true &&
      parseProviderId(input.provider)?.source === 'custom_provider';
    const thinkingOn = input.customProvider
      ? hasOpenPlatformThinking
        ? thinkingToggleOn
        : protocolThinking
          ? true
          : isImplicitCustomProvider && thinkingToggleOn
      : thinkingToggleOn;
    const reasoningCapable = thinkingOn;
    const shouldPassThinkingLevel =
      thinkingOn &&
      (protocolThinking !== undefined ||
        effectiveApi !== 'anthropic-messages' ||
        hasOpenPlatformThinking ||
        isImplicitCustomProvider);
    const piThinkingLevel =
      protocolThinking?.piLevel ??
      (thinkingOn
        ? ((selectedEffort as PiThinkingLevel | undefined) ??
          (thinkingLevel !== undefined ? THINKING_LEVEL_TO_PI[thinkingLevel] : undefined))
        : undefined);
    const catalogMaxThinkingLevel =
      selectedEffort === 'max' && typeof input.catalogModel?.thinkingLevelMap?.max === 'string'
        ? input.catalogModel.thinkingLevelMap.max
        : undefined;
    const thinkingLevelMap = thinkingOn
      ? (protocolThinking?.thinkingLevelMap ??
        (catalogMaxThinkingLevel ? { max: catalogMaxThinkingLevel } : undefined))
      : undefined;
    const forceAdaptiveThinking =
      (thinkingOn && protocolThinking?.forceAdaptiveThinking === true) ||
      (effectiveApi === 'anthropic-messages' && hasOpenPlatformThinking && thinkingOn);
    const completionsThinkingCompat =
      thinkingOn && protocolThinking?.completionsThinkingFormat === 'openai'
        ? { thinkingFormat: 'openai' as const, supportsReasoningEffort: true }
        : undefined;
    const compat = resolveLocalModelCompatibility({
      forceAdaptiveThinking,
      completionsThinkingCompat,
    });

    const resolvedBaseUrl =
      effectiveApi === 'anthropic-messages'
        ? normalizeMessagesBaseUrlForPi(input.baseUrl)
        : input.baseUrl.replace(/\/+$/u, '');
    const headers = buildLocalProviderHeaders({
      headers: withOpenCodeGoHeaders(
        resolvedBaseUrl,
        withOpenRouterAttributionHeaders(resolvedBaseUrl, input.configHeaders),
        input.sessionId,
      ),
      sessionId: input.sessionId,
      agentId: readAgentHeaderId(input.agentConfig),
    });

    const maskedKey =
      input.apiKey.length > 10
        ? `${input.apiKey.slice(0, 5)}****${input.apiKey.slice(-4)}`
        : input.apiKey.length > 4
          ? `${input.apiKey.slice(0, 3)}****`
          : '****';
    logger.info(
      {
        sessionId: input.sessionId,
        provider: input.runtimeProvider ?? input.provider,
        modelId: input.modelId,
        api: effectiveApi,
        baseUrl: resolvedBaseUrl,
        maskedApiKey: maskedKey,
        contextWindow: effectiveContextWindow,
        maxTokens: effectiveMaxTokens,
        reasoning: thinkingOn,
      },
      `[model-resolve] provider=${input.provider} model=${input.modelId} api=${effectiveApi} baseUrl=${resolvedBaseUrl} key=${maskedKey}`,
    );

    const streamFn = composeLocalModelStream(
      this.transport.streamFn,
      this.dynamicMaxTokensState,
      input.sessionId,
      input.byokProvider ? input.provider : undefined,
      this.transport.fetch,
    );

    return {
      model: {
        id: input.modelId,
        name: input.modelId,
        api: effectiveApi,
        provider: input.runtimeProvider ?? input.provider,
        baseUrl: resolvedBaseUrl,
        reasoning: reasoningCapable,
        ...(thinkingLevelMap ? { thinkingLevelMap } : {}),
        input: supportVideo || supportImage ? ['text', 'image'] : ['text'],
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        contextWindow: effectiveContextWindow,
        maxTokens: effectiveMaxTokens,
        ...(compat ? { compat } : {}),
      } as Model<Api>,
      apiKey: input.apiKey,
      maxTokens: effectiveMaxTokens,
      streamFn,
      ...(this.transport.fetch ? { fetch: this.transport.fetch } : {}),
      headers,
      ...(shouldPassThinkingLevel ? { thinkingLevel: piThinkingLevel } : {}),
    };
  }
}
