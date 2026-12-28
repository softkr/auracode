import { resolveModelAvailability } from '@mavis/config';
import {
  SUBAGENT_MODEL_RULES_CONFIG_KEY,
  matchSubagentModelRule,
  type ParsedSubagentModelRules,
  type SubagentModelRule,
  type SubagentModelRuleConfigState,
  type SubagentModelRuleDrop,
  type SubagentModelRuleDropReason,
  type SubagentModelRuleModelOptions,
} from '@mavis/shared/subagent-model-rules';

import { modelConfigForRef } from './catalog/list-models.js';
import { normalizeModelThinkingEffortOptions } from './resolution/model-ref.js';
import { parseSourceQualifiedModelKey } from './resolution/model-key.js';
import type { LocalConversationRuntimeConfig, LocalModelConfig } from './contracts.js';

export {
  SUBAGENT_MODEL_RULES_CONFIG_KEY,
  matchSubagentModelRule,
  type ParsedSubagentModelRules,
  type SubagentModelRule,
  type SubagentModelRuleConfigState,
  type SubagentModelRuleDrop,
  type SubagentModelRuleDropReason,
  type SubagentModelRuleModelOptions,
};

export interface SubagentModelRuleCatalog {
  /** `undefined` when the current catalog does not list the model at all. */
  readonly optionsFor: (model: string) => SubagentModelRuleModelOptions | undefined;
  readonly isAvailable: (model: string) => boolean;
}

export type SubagentModelRuleReason =
  | 'substituted'
  | 'config_unavailable'
  | 'no_rule_match'
  | 'target_agent_has_model'
  | 'task_specified_model'
  | 'target_unavailable'
  | 'error';

export interface SubagentModelRuleDecision {
  readonly decision: 'substituted' | 'kept';
  readonly reason: SubagentModelRuleReason;
  readonly matchedRuleId?: string;
  readonly rule?: SubagentModelRule;
}

export interface SubagentModelRuleRuntime {
  /** Host-injected rules, parsed against the current catalog. */
  read(config: LocalConversationRuntimeConfig): ParsedSubagentModelRules;
  close(): void;
}

/** Reads a model's selectable effort / context options out of the live catalog. */
export function subagentModelRuleCatalog(
  config: LocalConversationRuntimeConfig,
): SubagentModelRuleCatalog {
  const optionsFor = (model: string): SubagentModelRuleModelOptions | undefined => {
    const parsed = parseSourceQualifiedModelKey(model);
    if (!parsed) return undefined;
    const modelConfig = modelConfigForRef(config, parsed.providerId, parsed.modelId);
    if (!modelConfig) return undefined;
    return {
      ...effortFacts(modelConfig),
      ...contextFacts(modelConfig),
    };
  };
  return {
    optionsFor,
    isAvailable: (model: string): boolean => {
      const parsed = parseSourceQualifiedModelKey(model);
      if (!parsed) return false;
      return resolveModelAvailability({
        config,
        providerId: parsed.providerId,
        modelId: parsed.modelId,
        source: 'config_default',
      }).available;
    },
  };
}

/** The effort facts the resolver accepts for one catalog entry. */
function effortFacts(
  modelConfig: LocalModelConfig,
): Pick<SubagentModelRuleModelOptions, 'effortOptions' | 'thinkingMode'> {
  const effortOptions = normalizeModelThinkingEffortOptions(modelConfig.thinking?.effortOptions);
  const thinkingMode = modelConfig.thinking_config?.mode;
  return {
    ...(effortOptions ? { effortOptions } : {}),
    ...(thinkingMode ? { thinkingMode } : {}),
  };
}

/** The context facts the resolver accepts for one catalog entry. */
function contextFacts(
  modelConfig: LocalModelConfig,
): Pick<SubagentModelRuleModelOptions, 'contextWindowOptions' | 'contextLimit'> {
  const contextWindowOptions = modelConfig.contextWindowOptions?.filter(
    (value) => Number.isInteger(value) && value > 0,
  );
  const contextLimit = modelConfig.limit?.context;
  return {
    ...(contextWindowOptions && contextWindowOptions.length > 0 ? { contextWindowOptions } : {}),
    ...(typeof contextLimit === 'number' && Number.isInteger(contextLimit) && contextLimit > 0
      ? { contextLimit }
      : {}),
  };
}

/** The parse result for a config the runtime has not read yet. */
export function unknownSubagentModelRules(): ParsedSubagentModelRules {
  return {
    state: 'unknown',
    version: '',
    ruleCount: 0,
    validRuleCount: 0,
    rules: [],
    dropped: [],
  };
}

/**
 * Applies the trigger conditions in order. Every non-substituting outcome keeps
 * today's inheritance, and names why.
 */
export function decideSubagentModelRule(input: {
  readonly rules: ParsedSubagentModelRules;
  readonly catalog: SubagentModelRuleCatalog;
  /** `undefined` = the target Agent is Auto. */
  readonly targetAgentModel?: string;
  /** `undefined` = the task call wrote no model. */
  readonly taskModel?: string;
  readonly parentModel?: string;
}): SubagentModelRuleDecision {
  if (input.rules.state !== 'present') return { decision: 'kept', reason: 'config_unavailable' };
  if (input.targetAgentModel !== undefined) {
    return { decision: 'kept', reason: 'target_agent_has_model' };
  }
  if (input.taskModel !== undefined) {
    return { decision: 'kept', reason: 'task_specified_model' };
  }
  const rule = matchSubagentModelRule(input.rules.rules, input.parentModel);
  if (!rule) return { decision: 'kept', reason: 'no_rule_match' };
  if (!input.catalog.isAvailable(rule.targetModel)) {
    return { decision: 'kept', reason: 'target_unavailable', matchedRuleId: rule.id };
  }
  return { decision: 'substituted', reason: 'substituted', matchedRuleId: rule.id, rule };
}
