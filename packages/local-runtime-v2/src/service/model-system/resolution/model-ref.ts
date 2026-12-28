import {
  isDefaultThinkingModelId,
  rejectsDisabledThinking,
  type Api,
  type ThinkingLevelMap,
} from '@earendil-works/pi-ai';
import type { ThinkingLevel as PiThinkingLevel } from '@earendil-works/pi-agent-core';
import { normalizeMaxImagesPerRequest } from '@mavis/agent-core/pi-turn-runner';
import {
  ThinkingLevel,
  ThinkingMode,
  type IModelCapabilities,
  type IModelRef,
} from '@mavis/protocol';
import type { ConversationModelThinkingSelection } from '@mavis/conversation-contract';
import {
  normalizeThinkingEffortList,
  sortThinkingEffortOptions,
} from '@mavis/shared/thinking-effort';

import type { LocalModelConfig } from '../contracts.js';
import {
  OPENPLATFORM_THINKING_VARIANTS_CAPABILITY,
  type OpenPlatformThinkingVariants,
} from './openplatform-thinking.js';
import { normalizeLocalMultimodalLimitCapabilities } from './multimodal-limits.js';

const THINKING_VARIANT = 'thinking';
const NONE_THINKING_VARIANT = '';
const APOLLO_NONE_THINKING_VARIANT = 'none-thinking';
const PI_THINKING_LEVELS = new Set<string>(['minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
/**
 * `models.dev` lists `minimal` on several Gemini 3 models whose upstream endpoints
 * reject `MINIMAL` with HTTP 400; strip it from built-in catalog presets while
 * keeping user-authored BYOK efforts unrestricted so connectivity tests validate downstream.
 */
const GEMINI_CATALOG_OMITTED_EFFORT = 'minimal';

export function isGeminiRejectedEffort(api: string | undefined, effort: string): boolean {
  return (
    api === 'google-generative-ai' && effort.trim().toLowerCase() === GEMINI_CATALOG_OMITTED_EFFORT
  );
}

const SELECTED_THINKING_EFFORT_CAPABILITY = 'selected_thinking_effort';
const SUPPORT_JSON_OBJECT_OUTPUT_CAPABILITY = 'support_json_object_output';

/** Process-local extensions carried alongside generated protocol model capabilities. */
export interface LocalModelRefCapabilities extends IModelCapabilities {
  readonly [SUPPORT_JSON_OBJECT_OUTPUT_CAPABILITY]?: boolean;
  /** Most images one provider request may carry; older history images become placeholders. */
  max_images_per_request?: number | string;
  /** Inline audio input; set only for transports that carry audio natively. */
  support_audio?: boolean;
  /** Inline PDF input; set only for transports that carry PDF natively. */
  support_pdf?: boolean;
  /** Whether signed thinking is bound to the exact preceding conversation; unset = inferred. */
  thinking_prefix_binding?: boolean;
}

export interface ByokThinkingProtocol {
  readonly effort: string;
  readonly enabled?: boolean;
  readonly piLevel: PiThinkingLevel;
  readonly thinkingLevelMap: ThinkingLevelMap;
  readonly requestPatch: Record<string, unknown>;
  readonly forceAdaptiveThinking?: true;
  readonly completionsThinkingFormat?: 'openai';
}

export interface ModelThinkingProtocolConfig extends ByokThinkingProtocol {
  readonly requestPatch: Record<string, unknown>;
}

export interface ModelRefOverride {
  readonly variant?: string;
  readonly thinking?: ConversationModelThinkingSelection;
  readonly implicitCustomProviderThinking?: boolean;
}

export function modelRefForModel(
  provider: string,
  modelId: string,
  modelConfig: LocalModelConfig | undefined,
  variantOrOptions?: string | ModelRefOverride,
): IModelRef {
  const options: ModelRefOverride =
    typeof variantOrOptions === 'string' ? { variant: variantOrOptions } : (variantOrOptions ?? {});
  const selectedEffort = resolveEffectiveThinkingEffort(modelConfig, options);
  const capabilities = capabilitiesFromModelConfig(modelConfig) ?? {};
  if (selectedEffort) {
    Reflect.set(capabilities, SELECTED_THINKING_EFFORT_CAPABILITY, selectedEffort);
  }
  const thinkingLevel = selectedEffort
    ? thinkingLevelForEffort(selectedEffort)
    : resolveThinkingLevel(
        modelConfig,
        options.variant,
        options.implicitCustomProviderThinking === true,
      );
  return {
    provider,
    model_id: modelId,
    thinking_level: thinkingLevel,
    capabilities,
    ...modelLimitsFromConfig(modelConfig),
  };
}

function thinkingLevelForEffort(effort: string): ThinkingLevel {
  return isThinkingEffortDisabled(effort) ? ThinkingLevel.OFF : ThinkingLevel.MEDIUM;
}

/**
 * Explicit effort wins over a legacy variant. Without a valid effort, thinking
 * that is on (no variant, or the thinking variant) runs at the default effort;
 * any other variant remains authoritative for that selection.
 */
function resolveEffectiveThinkingEffort(
  modelConfig: LocalModelConfig | undefined,
  selection: ModelRefOverride,
): string | undefined {
  const selected = normalizeModelThinkingEffort(selection.thinking?.effort);
  const thinkingMode = modelConfig?.thinking_config?.mode;
  if (thinkingMode === 'forced_off') return 'off';
  if (thinkingMode === 'forced_on') return resolveForcedOnThinkingEffort(modelConfig, selected);
  if (normalizeThinkingVariant(selection.variant) === NONE_THINKING_VARIANT) return undefined;
  if (
    thinkingMode === 'switchable' &&
    resolveThinkingLevel(modelConfig, selection.variant) === ThinkingLevel.OFF
  ) {
    return undefined;
  }
  return resolveConfiguredThinkingEffort(modelConfig, selected, selection.variant);
}

function resolveForcedOnThinkingEffort(
  modelConfig: LocalModelConfig | undefined,
  selected: string | undefined,
): string | undefined {
  const options = normalizeModelThinkingEffortOptions(modelConfig?.thinking?.effortOptions);
  if (selected && !isThinkingEffortDisabled(selected) && options?.includes(selected))
    return selected;
  return resolveDefaultThinkingEffort(options, modelConfig?.thinking?.defaultEffort);
}

function resolveConfiguredThinkingEffort(
  modelConfig: LocalModelConfig | undefined,
  selected: string | undefined,
  variant: string | undefined,
): string | undefined {
  if (normalizeThinkingVariant(variant) === NONE_THINKING_VARIANT) return undefined;
  if (isThinkingEffortDisabled(selected)) return selected;
  const options = normalizeModelThinkingEffortOptions(modelConfig?.thinking?.effortOptions);
  if (selected && options?.includes(selected)) return selected;
  if (variant !== undefined && normalizeThinkingVariant(variant) !== THINKING_VARIANT)
    return undefined;
  return resolveDefaultThinkingEffort(options, modelConfig?.thinking?.defaultEffort);
}

export function readSelectedThinkingEffort(
  capabilities: IModelRef['capabilities'],
): string | undefined {
  return normalizeModelThinkingEffort(
    Reflect.get(capabilities ?? {}, SELECTED_THINKING_EFFORT_CAPABILITY),
  );
}

/**
 * Converts the user-authored provider effort string into Pi's internal
 * reasoning level while preserving the original value in `thinkingLevelMap`.
 */
export function resolveByokThinkingProtocol(
  api: Api,
  value: unknown,
  modelId?: unknown,
): ByokThinkingProtocol | undefined {
  const protocol = resolveModelThinkingProtocol(api, value, modelId);
  if (!protocol) return undefined;
  return {
    effort: protocol.effort,
    piLevel: protocol.piLevel,
    thinkingLevelMap: protocol.thinkingLevelMap,
    requestPatch: protocol.requestPatch,
    ...(protocol.enabled !== undefined ? { enabled: protocol.enabled } : {}),
    ...(protocol.forceAdaptiveThinking ? { forceAdaptiveThinking: true } : {}),
    ...(protocol.completionsThinkingFormat
      ? { completionsThinkingFormat: protocol.completionsThinkingFormat }
      : {}),
  };
}

/**
 * The effort a model runs at while thinking is on and no valid effort is chosen: the catalog
 * default when it is one of the options, else the middle option (the higher one of an even
 * count), whatever it is.
 */
export function resolveDefaultThinkingEffort(
  effortOptions: readonly string[] | undefined,
  defaultEffort: unknown,
): string | undefined {
  const configured = normalizeModelThinkingEffort(defaultEffort);
  if (configured && effortOptions?.includes(configured)) return configured;
  return effortOptions?.[Math.floor(effortOptions.length / 2)];
}

function resolveDisabledThinkingProtocol(
  api: Api,
  effort: string,
  modelId: unknown,
): ModelThinkingProtocolConfig | undefined {
  if (!isThinkingEffortDisabled(effort)) return undefined;
  const piLevel: PiThinkingLevel = 'high';
  const base = {
    effort,
    enabled: false,
    piLevel,
    thinkingLevelMap: { [piLevel]: effort },
  } satisfies Omit<
    ModelThinkingProtocolConfig,
    'requestPatch' | 'forceAdaptiveThinking' | 'completionsThinkingFormat'
  >;
  if (api === 'anthropic-messages') {
    return {
      ...base,
      requestPatch: {
        thinking: rejectsDisabledThinking(modelId) ? undefined : { type: 'disabled' },
        output_config: undefined,
      },
    };
  }
  if (api === 'openai-completions') {
    return {
      ...base,
      requestPatch: { reasoning_effort: 'none' },
      completionsThinkingFormat: 'openai',
    };
  }
  // Pi's Google transport sends the disabled thinkingConfig for a reasoning model
  // with no level: `thinkingBudget: 0` on Gemini 2.x, the lowest level on 3+.
  if (api === 'google-generative-ai') return { ...base, requestPatch: {} };
  return { ...base, requestPatch: { reasoning: { effort: 'none' } } };
}

export function resolveModelThinkingProtocol(
  api: Api,
  value: unknown,
  modelId?: unknown,
): ModelThinkingProtocolConfig | undefined {
  const effort = normalizeModelThinkingEffort(value);
  if (!effort) return undefined;

  const disabledProtocol = resolveDisabledThinkingProtocol(api, effort, modelId);
  if (disabledProtocol) return disabledProtocol;

  // Level names are case-insensitive (`LOW` is `low`); `effort` keeps the authored text.
  const level = effort.toLowerCase();
  const piLevel = PI_THINKING_LEVELS.has(level) ? (level as PiThinkingLevel) : 'high';
  const base = {
    effort,
    piLevel,
    thinkingLevelMap: { [piLevel]: effort },
  } satisfies Omit<ModelThinkingProtocolConfig, 'requestPatch'>;

  if (api === 'google-generative-ai') {
    // Forward the user's configured effort verbatim (no silent clamping to `high`)
    // so downstream gateways and models validate it directly during connectivity tests.
    return { ...base, requestPatch: {} };
  }

  if (api === 'anthropic-messages') {
    const usesDefaultThinking = isDefaultThinkingModelId(modelId);
    return {
      ...base,
      forceAdaptiveThinking: true,
      requestPatch: {
        ...(usesDefaultThinking ? { thinking: undefined } : { thinking: { type: 'adaptive' } }),
        output_config: { effort },
      },
    };
  }
  if (api === 'openai-completions') {
    return {
      ...base,
      requestPatch: { reasoning_effort: effort },
      completionsThinkingFormat: 'openai',
    };
  }
  return {
    ...base,
    requestPatch: { reasoning: { effort } },
  };
}

export function capabilitiesFromModelConfig(
  modelConfig: LocalModelConfig | undefined,
): LocalModelRefCapabilities {
  const modalities = modelConfig?.modalities?.input ?? [];
  const capabilities: LocalModelRefCapabilities = {
    support_image:
      modalities.includes('image') || modelConfig?.capabilities?.support_image === true,
    support_video:
      modalities.includes('video') || modelConfig?.capabilities?.support_video === true,
    ...normalizeLocalMultimodalLimitCapabilities(modelConfig?.capabilities),
    ...maxImagesPerRequestCapability(modelConfig?.capabilities?.max_images_per_request),
    ...(typeof modelConfig?.capabilities?.thinking_prefix_binding === 'boolean'
      ? { thinking_prefix_binding: modelConfig.capabilities.thinking_prefix_binding }
      : {}),
    ...(modelConfig?.capabilities?.support_json_object_output === true
      ? { [SUPPORT_JSON_OBJECT_OUTPUT_CAPABILITY]: true }
      : {}),
  };
  const mode = modelConfig?.thinking_config?.mode;
  if (mode === 'forced_on') capabilities.thinking_mode = ThinkingMode.FORCED_ON;
  if (mode === 'switchable') capabilities.thinking_mode = ThinkingMode.SWITCHABLE;
  const variants = openPlatformThinkingVariants(modelConfig);
  if (variants) {
    Reflect.set(capabilities, OPENPLATFORM_THINKING_VARIANTS_CAPABILITY, variants);
  }
  return capabilities;
}

/** Per-request image ceiling (#425); absent unless the model config declares a positive integer. */
function maxImagesPerRequestCapability(
  value: unknown,
): Pick<LocalModelRefCapabilities, 'max_images_per_request'> {
  const maxImages = normalizeMaxImagesPerRequest(value);
  return maxImages === undefined ? {} : { max_images_per_request: maxImages };
}

export function supportsJsonObjectOutput(modelRef: IModelRef): boolean {
  const capabilities: LocalModelRefCapabilities | undefined = modelRef.capabilities;
  return capabilities?.[SUPPORT_JSON_OBJECT_OUTPUT_CAPABILITY] === true;
}

export function modelLimitsFromConfig(
  modelConfig: LocalModelConfig | undefined,
): Pick<IModelRef, 'context_window' | 'max_tokens'> {
  return {
    ...(typeof modelConfig?.limit?.context === 'number'
      ? { context_window: modelConfig.limit.context }
      : {}),
    ...(typeof modelConfig?.limit?.output === 'number'
      ? { max_tokens: modelConfig.limit.output }
      : {}),
  };
}

export function resolveThinkingLevel(
  modelConfig: LocalModelConfig | undefined,
  variant: string | undefined,
  implicitCustomProviderThinking = false,
): ThinkingLevel {
  const mode = modelConfig?.thinking_config?.mode;
  if (!mode) {
    if (implicitCustomProviderThinking) {
      const explicitVariant = normalizeThinkingVariant(variant);
      if (explicitVariant !== undefined) {
        return explicitVariant === THINKING_VARIANT ? ThinkingLevel.MEDIUM : ThinkingLevel.OFF;
      }
    }
    return modelConfig?.reasoning ? ThinkingLevel.MEDIUM : ThinkingLevel.OFF;
  }
  if (mode === 'forced_on') return ThinkingLevel.MEDIUM;
  if (mode === 'forced_off') return ThinkingLevel.OFF;
  if (mode === 'switchable') return resolveSwitchableThinkingLevel(modelConfig, variant);
  return modelConfig.reasoning ? ThinkingLevel.MEDIUM : ThinkingLevel.OFF;
}

function resolveSwitchableThinkingLevel(
  modelConfig: LocalModelConfig,
  variant: string | undefined,
): ThinkingLevel {
  const configured = normalizeThinkingVariant(variant);
  const catalogDefault = normalizeThinkingVariant(modelConfig.defaultVariant);
  const rawDefault = readSwitchableDefaultValue(modelConfig);
  const normalized =
    configured ??
    catalogDefault ??
    (rawDefault === 'true' ? THINKING_VARIANT : NONE_THINKING_VARIANT);
  return normalized === THINKING_VARIANT ? ThinkingLevel.MEDIUM : ThinkingLevel.OFF;
}

function openPlatformThinkingVariants(
  modelConfig: LocalModelConfig | undefined,
): OpenPlatformThinkingVariants | undefined {
  const thinking = readThinkingPayload(modelConfig?.variants?.[THINKING_VARIANT]);
  const noneThinking = readThinkingPayload(modelConfig?.variants?.[APOLLO_NONE_THINKING_VARIANT]);
  if (!thinking && !noneThinking) return undefined;
  return {
    ...(thinking ? { thinking } : {}),
    ...(noneThinking ? { 'none-thinking': noneThinking } : {}),
  };
}

function readThinkingPayload(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  if (Reflect.get(value, 'disabled') === true) return undefined;
  const thinking = Reflect.get(value, 'thinking');
  return thinking && typeof thinking === 'object' && !Array.isArray(thinking)
    ? { ...(thinking as Record<string, unknown>) }
    : undefined;
}

function normalizeThinkingVariant(value: string | undefined): string | undefined {
  if (value === THINKING_VARIANT) return THINKING_VARIANT;
  return value === NONE_THINKING_VARIANT || value === APOLLO_NONE_THINKING_VARIANT
    ? NONE_THINKING_VARIANT
    : undefined;
}

function readSwitchableDefaultValue(modelConfig: LocalModelConfig): string | undefined {
  const config = modelConfig.thinking_config as
    | { readonly default_value?: unknown; readonly defaultValue?: unknown }
    | undefined;
  const raw = config?.default_value ?? config?.defaultValue;
  return raw === 'true' || raw === 'false' ? raw : undefined;
}

export function normalizeModelThinkingEffort(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function isThinkingEffortDisabled(value: unknown): boolean {
  const effort = normalizeModelThinkingEffort(value)?.toLowerCase();
  return effort === 'none' || effort === 'off';
}

/** Request-local auxiliary policy; never changes the saved conversation selection. */
export function withMinimumModelThinking(
  model: IModelRef,
  config: LocalModelConfig | undefined,
): IModelRef {
  const effort = minimumModelThinkingEffort(model, config);
  const capabilities = { ...model.capabilities };
  Reflect.deleteProperty(capabilities, SELECTED_THINKING_EFFORT_CAPABILITY);
  if (effort) Reflect.set(capabilities, SELECTED_THINKING_EFFORT_CAPABILITY, effort);
  const result = { ...model, capabilities };
  delete result.thinking_budgets;
  delete result.thinking_effort;
  return {
    ...result,
    thinking_level: minimumModelThinkingBudget(model, config, effort),
    ...(effort ? { thinking_effort: effort } : {}),
  };
}

function minimumModelThinkingEffort(model: IModelRef, config: LocalModelConfig | undefined) {
  const options = normalizeModelThinkingEffortOptions(config?.thinking?.effortOptions) ?? [];
  const fixedEffort =
    normalizeModelThinkingEffort(config?.thinking?.defaultEffort) ??
    (options.length === 0
      ? (model.thinking_effort ?? readSelectedThinkingEffort(model.capabilities))
      : undefined);
  const disabled =
    options.find(isThinkingEffortDisabled) ??
    (isThinkingEffortDisabled(fixedEffort) ? fixedEffort : undefined);
  if (canDisableModelThinking(config, disabled)) return disabled ?? 'off';
  return minimumEnabledEffort(options, fixedEffort);
}

function canDisableModelThinking(
  config: LocalModelConfig | undefined,
  disabled: string | undefined,
) {
  const mode = config?.thinking_config?.mode;
  if (mode === 'forced_on') return false;
  return (
    mode === 'forced_off' ||
    mode === 'switchable' ||
    disabled !== undefined ||
    config?.reasoning === false
  );
}

function minimumEnabledEffort(options: readonly string[], fixedEffort: string | undefined) {
  const enabled = options.filter(
    (effort) => !isThinkingEffortDisabled(effort) && effort !== 'default',
  );
  const minimum = sortThinkingEffortOptions(enabled)[0];
  return minimum ?? (isThinkingEffortDisabled(fixedEffort) ? undefined : fixedEffort);
}

function minimumModelThinkingBudget(
  model: IModelRef,
  config: LocalModelConfig | undefined,
  effort: string | undefined,
) {
  if (isThinkingEffortDisabled(effort)) return ThinkingLevel.OFF;
  if (
    effort !== undefined ||
    config?.reasoning === true ||
    config?.thinking_config?.mode === 'forced_on'
  )
    return ThinkingLevel.MINIMAL;
  return model.thinking_level === undefined || model.thinking_level === ThinkingLevel.OFF
    ? ThinkingLevel.OFF
    : ThinkingLevel.MINIMAL;
}

export function normalizeModelThinkingEffortOptions(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const options = normalizeThinkingEffortList(value);
  return options.length > 0 ? options : undefined;
}
