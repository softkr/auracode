import { isBunnyAgentName } from '@mavis/shared/agent-avatar';
import type { ConversationModelSelection } from '@mavis/conversation-contract';
import type { BunnyService, BunnyTaskModel } from '../../service/bunny/index.js';
import type { LocalRuntimeConfig } from '../../service/model-system/index.js';
import type { PluginServiceLogger } from '../../service/plugin-system/index.js';
import { withBunnyTaskEffort, type BunnyRemoteModelDefaults } from './bunny-model-defaults.js';
import { TaskModelLoginRequiredError } from './bunny-task-model-check.js';

export interface BunnyTaskModelOwners {
  /** Current model config, read for the task's default model and effort. */
  readonly modelConfig?: () => LocalRuntimeConfig;
  /** Resolution-only task model check, run before a task is created and before a save. */
  readonly taskModelCheck?: (model: ConversationModelSelection) => Promise<void>;
}

function bunnyTaskSelection(model: BunnyTaskModel) {
  const { effort, ...selection } = model;
  return { ...selection, ...(effort ? { thinking: { effort } } : {}) };
}

/** Saving a task model checks what a task would run. */
export function withTaskModelCheck(owners: BunnyTaskModelOwners) {
  const check = owners.taskModelCheck;
  if (!check) return {};
  return {
    validateTaskModel: async (model: BunnyTaskModel) => {
      try {
        await check(bunnyTaskSelection(model));
      } catch (error) {
        // Signing in is the user's state, not the model's: the dispatch on it says so then.
        if (error instanceof TaskModelLoginRequiredError) return;
        throw error;
      }
    },
  };
}

/**
 * The model a task Bunny dispatches runs on: the task model the user saved, else Apollo's
 * `agent_config.bunny.default_task_model` while the setting was never written at all, else the
 * Runtime default; with the task default effort when none was chosen (requirement 5.1). Only the
 * user picks it: a model named on Bunny's behalf is ignored. A task model the
 * user saved, or cleared on purpose, is never replaced by the remote default.
 * Other assigners keep the model they named.
 */
export function bunnyTaskModel(
  bunny: Pick<BunnyService, 'taskModelState'>,
  owners: Pick<BunnyTaskModelOwners, 'modelConfig'>,
  logger: PluginServiceLogger,
  remote: () => BunnyRemoteModelDefaults | undefined,
) {
  return async (agentName: string, named: ConversationModelSelection | undefined) => {
    if (!isBunnyAgentName(agentName)) return named;
    const config = owners.modelConfig?.();
    const { stored, model } = await bunny.taskModelState();
    const selection = model ? bunnyTaskSelection(model) : undefined;
    if (!config) return selection;
    // A task model the user saved — or cleared on purpose — is never replaced by a remote default;
    // only a setting that was never written at all may take Apollo's.
    return withBunnyTaskEffort(config, selection, stored ? undefined : remote(), logger);
  };
}
