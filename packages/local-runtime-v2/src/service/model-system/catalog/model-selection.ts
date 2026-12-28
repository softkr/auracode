import { readOptionalString } from '../../../infra/conversation/model-selection.js';
import {
  isThinkingEffortDisabled,
  normalizeModelThinkingEffortOptions,
} from '../resolution/model-ref.js';
import type {
  ConversationModelThinkingSelection,
  ConversationModelSelection,
} from '@mavis/conversation-contract';
import { resolveDefaultModelKey } from '@mavis/config';
import { LocalModelProviderError, type LocalRuntimeConfig } from '../contracts.js';
import { parseSourceQualifiedModelKey } from '../resolution/model-key.js';
import { modelConfigForRef } from './list-models.js';

export { isThinkingEffortDisabled };

export const SELECTED_THINKING_EFFORT_CAPABILITY = 'selected_thinking_effort';

export function readSelectedThinkingEffort(
  capabilities: Record<string, unknown> | undefined,
): string | undefined {
  return readOptionalString(capabilities?.[SELECTED_THINKING_EFFORT_CAPABILITY]);
}

interface SessionSelection {
  readonly effectiveModel?: string | null;
  readonly effectiveModelVariant?: string | null;
  readonly effectiveModelContextWindow?: number | null;
  readonly effectiveModelThinking?: ConversationModelThinkingSelection | null;
  readonly effectiveModelMaxOutputTokens?: number | null;
}

/** Accepted execution choices; credentials and catalog metadata stay in Model System. */
type FrozenQueueSelection = {
  readonly providerId: string;
  readonly modelId: string;
  readonly variant?: string;
  readonly thinking?: ConversationModelThinkingSelection;
  readonly contextWindow?: number;
  readonly maxOutputTokens?: number;
};

function savedParameter<T>(value: T | null | undefined, historical: T | undefined): T | undefined {
  return value === undefined ? historical : (value ?? undefined);
}

/** Reads accepted Session columns; an existing historical model only fills missing values. */
export function savedSessionModel(
  session: SessionSelection,
  historical?: FrozenQueueSelection,
): FrozenQueueSelection | undefined {
  const identity = parseSourceQualifiedModelKey(session.effectiveModel ?? undefined);
  if (!identity) return undefined;
  const previous =
    historical?.providerId === identity.providerId && historical.modelId === identity.modelId
      ? historical
      : undefined;
  return {
    providerId: identity.providerId,
    modelId: identity.modelId,
    variant: savedParameter(session.effectiveModelVariant, previous?.variant),
    thinking: savedParameter(session.effectiveModelThinking, previous?.thinking),
    contextWindow: savedParameter(session.effectiveModelContextWindow, previous?.contextWindow),
    maxOutputTokens: savedParameter(
      session.effectiveModelMaxOutputTokens,
      previous?.maxOutputTokens,
    ),
  };
}

export interface StoredModelParametersInput {
  readonly variant?: string;
  readonly thinking?: ConversationModelThinkingSelection;
  readonly contextLimit?: number;
}

export interface RuntimeDefaultModelSelection extends StoredModelParametersInput {
  readonly providerId: string;
  readonly modelId: string;
  readonly replaced: boolean;
}

/**
 * Drops stored thinking effort or context window values that the
 * model's current catalog no longer accepts, falling back to catalog defaults.
 */
export function sanitizeStoredModelParameters(
  config: LocalRuntimeConfig,
  providerId: string,
  modelId: string,
  params: StoredModelParametersInput,
): StoredModelParametersInput {
  const modelConfig = modelConfigForRef(config, providerId, modelId);
  if (!modelConfig) {
    return {
      ...(params.variant === undefined ? {} : { variant: params.variant }),
      ...(params.thinking === undefined ? {} : { thinking: params.thinking }),
      ...(params.contextLimit === undefined ? {} : { contextLimit: params.contextLimit }),
    };
  }
  const thinking = sanitizeStoredThinking(modelConfig, params.thinking);
  const contextLimit = sanitizeStoredContextLimit(modelConfig, params.contextLimit);
  return {
    ...(params.variant === undefined ? {} : { variant: params.variant }),
    ...(thinking === undefined ? {} : { thinking }),
    ...(contextLimit === undefined ? {} : { contextLimit }),
  };
}

type ResolvedCatalogModelConfig = NonNullable<ReturnType<typeof modelConfigForRef>>;

const MAX_SAFE_CONTEXT_LIMIT = 2_147_483_647;

function isValidStoredEffortString(effort: unknown): effort is string {
  return typeof effort === 'string' && effort.trim().length > 0 && effort === effort.trim();
}

function isAcceptedStoredEffort(
  modelConfig: ResolvedCatalogModelConfig,
  effort: string,
): boolean {
  if (isThinkingEffortDisabled(effort)) {
    return modelConfig.thinking_config?.mode !== 'forced_on';
  }
  const options = normalizeModelThinkingEffortOptions(modelConfig.thinking?.effortOptions);
  return !options?.length || Boolean(matchEffortOption(options, effort));
}

function sanitizeStoredThinking(
  modelConfig: ResolvedCatalogModelConfig,
  thinking: ConversationModelThinkingSelection | undefined,
): ConversationModelThinkingSelection | undefined {
  if (!thinking || thinking.effort === undefined) return thinking;
  if (!isValidStoredEffortString(thinking.effort)) return undefined;
  return isAcceptedStoredEffort(modelConfig, thinking.effort) ? thinking : undefined;
}

function isPositiveContextWindow(value: number | undefined): value is number {
  return (
    value !== undefined &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= MAX_SAFE_CONTEXT_LIMIT
  );
}

function isAcceptedContextLimit(
  modelConfig: ResolvedCatalogModelConfig,
  contextLimit: number,
): boolean {
  const options = modelConfig.contextWindowOptions;
  const hasOptions = Array.isArray(options) && options.length > 0;
  if (hasOptions && options.includes(contextLimit)) return true;
  const maxContext = modelConfig.limit?.context;
  if (typeof maxContext === 'number' && Number.isFinite(maxContext) && maxContext > 0) {
    return contextLimit <= maxContext;
  }
  return !hasOptions;
}

function sanitizeStoredContextLimit(
  modelConfig: ResolvedCatalogModelConfig,
  contextLimit: number | undefined,
): number | undefined {
  if (!isPositiveContextWindow(contextLimit)) return undefined;
  return isAcceptedContextLimit(modelConfig, contextLimit) ? contextLimit : undefined;
}

/**
 * Single read boundary for `config.defaultModel` and its companion parameters: a default whose
 * provider is not configured falls back to the first configured model (dropping the parameters of
 * the old model), and any parameter the active model's catalog rejects is stripped.
 */
export function readRuntimeDefaultModelSelection(
  config: LocalRuntimeConfig,
): RuntimeDefaultModelSelection | undefined {
  const modelKey = resolveDefaultModelKey(config);
  const selected = parseSourceQualifiedModelKey(modelKey);
  if (!selected) return undefined;
  const { providerId, modelId } = selected;
  if (modelKey !== config.defaultModel?.trim()) return { providerId, modelId, replaced: true };
  return {
    providerId,
    modelId,
    replaced: false,
    ...sanitizeStoredModelParameters(config, providerId, modelId, {
      variant: config.defaultModelVariant,
      thinking: config.defaultModelThinking,
      contextLimit: config.defaultModelContextWindow,
    }),
  };
}

function hasExplicitCreateThinkingSwitch(input: ConversationModelSelection): boolean {
  const effort = input.thinking?.effort;
  return (
    input.reasoning !== undefined ||
    input.variant !== undefined ||
    effort === 'on' ||
    effort === 'off'
  );
}

function disablesCreateThinking(input: ConversationModelSelection): boolean {
  return (
    input.reasoning === false ||
    input.variant === '' ||
    input.variant === 'none-thinking' ||
    input.thinking?.effort === 'off'
  );
}

function conflictsWithDefaultThinking(
  input: ConversationModelSelection,
  defaultThinking: ConversationModelThinkingSelection | undefined,
): boolean {
  if (disablesCreateThinking(input)) return true;
  const enablesThinking =
    input.reasoning === true || input.variant === 'thinking' || input.thinking?.effort === 'on';
  return enablesThinking && isThinkingEffortDisabled(defaultThinking?.effort);
}

function applyRuntimeDefaultCreateParameters(
  input: ConversationModelSelection,
  runtimeDefault: RuntimeDefaultModelSelection | undefined,
): ConversationModelSelection {
  const variant = hasExplicitCreateThinkingSwitch(input)
    ? input.variant
    : (input.variant ?? runtimeDefault?.variant);
  const contextLimit = input.contextLimit ?? runtimeDefault?.contextLimit;
  const thinking = conflictsWithDefaultThinking(input, runtimeDefault?.thinking)
    ? input.thinking
    : (input.thinking ?? runtimeDefault?.thinking);
  return {
    ...input,
    ...(variant === undefined ? {} : { variant }),
    ...(contextLimit === undefined ? {} : { contextLimit }),
    ...(thinking === undefined ? {} : { thinking }),
  };
}

function resolveCreateModelIdentity(
  input: ConversationModelSelection,
  runtimeDefault: RuntimeDefaultModelSelection | undefined,
): {
  readonly providerId: string;
  readonly modelId: string;
  readonly usesRuntimeDefault: boolean;
} {
  const explicitProviderId = input.providerId?.trim();
  const explicitModelId = input.modelId?.trim();
  const providerId = explicitProviderId || runtimeDefault?.providerId;
  const modelId = explicitModelId || runtimeDefault?.modelId;
  if (!providerId || !modelId) {
    throw new LocalModelProviderError(400, 'Model selection is incomplete', 'VALIDATION_ERROR');
  }
  return { providerId, modelId, usesRuntimeDefault: !explicitProviderId && !explicitModelId };
}

/** Resolves explicit create input before any Session record is written. */
export function resolveRequestedSessionModel(
  config: LocalRuntimeConfig,
  input: ConversationModelSelection,
): ConversationModelSelection {
  const runtimeDefault = readRuntimeDefaultModelSelection(config);
  const { providerId, modelId, usesRuntimeDefault } = resolveCreateModelIdentity(
    input,
    runtimeDefault,
  );
  const requested = usesRuntimeDefault
    ? applyRuntimeDefaultCreateParameters(input, runtimeDefault)
    : input;
  let variant = requested.variant;
  if (requested.reasoning !== undefined) variant = requested.reasoning ? 'thinking' : '';
  return {
    providerId,
    modelId,
    variant,
    contextLimit: requested.contextLimit,
    thinking: requested.thinking,
  };
}

function matchEffortOption(
  options: readonly string[] | undefined,
  requested: string,
): string | undefined {
  if (!options) return undefined;
  const normalized = requested.trim().toLowerCase();
  return options.find((opt) => opt.trim().toLowerCase() === normalized);
}

export type { LocalModelThinkingBudgets } from '../../../infra/conversation/model-selection.js';
export type { LocalModelThinkingSelection } from '../../../infra/conversation/model-selection.js';
export type { LocalModelOverride } from '../../../infra/conversation/model-selection.js';
export { readLocalModelThinkingSelection } from '../../../infra/conversation/model-selection.js';
export { readPersistedLocalModelThinkingSelection } from '../../../infra/conversation/model-selection.js';
export { readLocalModelOverride } from '../../../infra/conversation/model-selection.js';
