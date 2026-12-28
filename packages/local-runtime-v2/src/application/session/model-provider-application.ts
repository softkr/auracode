import { publishBestEffort } from '../events.js';
import { resolveModelAvailability } from '@mavis/config';
import {
  LocalModelProviderError,
  formatModelKey,
  isThinkingEffortDisabled,
  listLocalRuntimeModels,
  modelConfigForRef,
  parseSourceQualifiedModelKey,
  readRuntimeDefaultModelSelection,
  sanitizeStoredModelParameters,
  validateAdvisorModel,
  isAdvisorReleased,
  type AdvisorModelSelectionInput,
  type ModelProviderModelEntry,
} from '../../service/model-system/index.js';

import {
  advisorWriteNeedsValidation,
  nextAdvisorSelection,
  readStoredAdvisor,
  toAdvisorSelectionError,
  toAdvisorSelectionView,
  toDefaultAdvisorConfig,
  toDefaultAdvisorSelectionView,
} from './model-provider-advisor.js';
import type {
  AdvisorSelectionView,
  ModelProviderApplicationDeps,
  ModelProviderSessionView,
  SelectAdvisorInput,
  SelectRuntimeModelInput,
} from './model-provider-contracts.js';

/** Cross-capability model catalog and selection workflow owned by Runtime V2. */
export class ModelProviderApplication {
  constructor(private readonly deps: ModelProviderApplicationDeps) {}

  async list(input: { readonly sessionId?: string } = {}): Promise<ModelProviderModelEntry[]> {
    return (await this.readCatalog(input)).models;
  }

  async listWithAdvisor(input: { readonly sessionId?: string } = {}): Promise<{
    readonly models: ModelProviderModelEntry[];
    readonly advisor: AdvisorSelectionView;
  }> {
    const { models, session, config } = await this.readCatalog(input);
    const advisor = input.sessionId
      ? toAdvisorSelectionView(config, session?.advisor)
      : toDefaultAdvisorSelectionView(config, config.defaultAdvisor);
    return { models, advisor };
  }

  async readAdvisor(input: { readonly sessionId?: string } = {}): Promise<AdvisorSelectionView> {
    const config = this.deps.config();
    if (!input.sessionId) return toDefaultAdvisorSelectionView(config, config.defaultAdvisor);
    const session = await this.deps.sessions.get(input.sessionId);
    return toAdvisorSelectionView(config, session?.advisor);
  }

  private async readCatalog(input: { readonly sessionId?: string }) {
    const session = input.sessionId ? await this.deps.sessions.get(input.sessionId) : undefined;
    const config = this.deps.config();
    const selected = modelSelectionFromSession(session);
    const models = listLocalRuntimeModels(config, selected, {
      cache: this.deps.providers.loadCacheData(),
      ...(this.deps.implicitCustomProviderThinking ? { implicitCustomProviderThinking: true } : {}),
    });
    const runtimeDefault = readRuntimeDefaultModelSelection(config);
    const stored = input.sessionId
      ? session
      : {
          effectiveModelContextWindow: runtimeDefault?.contextLimit,
          effectiveModelThinking: runtimeDefault?.thinking,
        };
    const projected = projectStoredParameters(config, models, stored, !input.sessionId);
    return { models: projected, session, config };
  }

  async selectAdvisor(input: SelectAdvisorInput): Promise<AdvisorSelectionView> {
    const session = input.sessionId
      ? await this.deps.sessions.get(input.sessionId)
      : undefined;
    if (input.sessionId && !session) {
      throw new LocalModelProviderError(404, 'Session not found', 'SESSION_NOT_FOUND');
    }
    if (session?.sessionKind === 'channel') {
      throw new LocalModelProviderError(
        409,
        'The advisor is not available for IM channel Sessions.',
        'ADVISOR_SESSION_UNSUPPORTED',
      );
    }
    const config = this.deps.config();
    const selection = this.resolveAdvisorWrite(
      session ? session.advisor : config.defaultAdvisor,
      input,
    );
    if (input.sessionId) {
      await this.deps.sessions.updateAdvisor(input.sessionId, selection);
      return toAdvisorSelectionView(this.deps.config(), selection);
    }
    try {
      await this.deps.setDefaultAdvisor(toDefaultAdvisorConfig(selection));
    } catch (error) {
      throw new LocalModelProviderError(
        400,
        error instanceof Error ? error.message : String(error),
        'CONFIG_WRITE_FAILED',
      );
    }
    this.publishDefaultModelChanged();
    return toDefaultAdvisorSelectionView(this.deps.config(), selection);
  }

  resolveAdvisorWrite(
    stored: AdvisorModelSelectionInput | null | undefined,
    input: Omit<SelectAdvisorInput, 'sessionId'>,
  ): AdvisorModelSelectionInput {
    const config = this.deps.config();
    if (!isAdvisorReleased(config)) {
      throw new LocalModelProviderError(
        403,
        'The advisor is turned off (beta.advisor: false in config.yaml).',
        'ADVISOR_DISABLED',
      );
    }
    const selection = nextAdvisorSelection(readStoredAdvisor(config, stored), input);
    if (advisorWriteNeedsValidation(selection)) {
      this.assertAdvisorUsable(selection, input.contextLimit);
    }
    return selection;
  }

  private assertAdvisorUsable(
    selection: AdvisorModelSelectionInput & { readonly model: string },
    contextLimit: number | undefined,
  ): void {
    const parsed = parseSourceQualifiedModelKey(selection.model);
    if (!parsed) {
      throw new LocalModelProviderError(
        400,
        `Unknown advisor model ${selection.model}`,
        'MODEL_NOT_AVAILABLE_FOR_ROUTE',
      );
    }
    const { providerId, modelId } = parsed;
    this.assertModelAvailable(providerId, modelId);
    this.deps.providers.assertModelSelectable(providerId, modelId);
    const config = this.deps.config();
    if (contextLimit !== undefined) {
      const catalogEntry = listLocalRuntimeModels(config, undefined, {
        cache: this.deps.providers.loadCacheData(),
      }).find((entry) => entry.providerId === providerId && entry.modelId === modelId);
      validateContextLimit(
        { contextLimit },
        catalogEntry,
        modelConfigForRef(config, providerId, modelId),
      );
    }
    try {
      validateAdvisorModel(config, selection);
    } catch (error) {
      throw toAdvisorSelectionError(error);
    }
  }

  async select(input: SelectRuntimeModelInput): Promise<boolean> {
    const providerId = input.providerId.trim();
    const modelId = input.modelId.trim();
    if (!providerId || !modelId) {
      throw new LocalModelProviderError(
        400,
        'provider_id and model_id are required',
        'VALIDATION_ERROR',
      );
    }
    this.assertModelAvailable(providerId, modelId);
    this.deps.providers.assertModelSelectable(providerId, modelId);
    const catalogEntry = listLocalRuntimeModels(this.deps.config(), undefined, {
      cache: this.deps.providers.loadCacheData(),
    }).find((entry) => entry.providerId === providerId && entry.modelId === modelId);
    const selection = normalizeRequestedParameters(
      this.deps.config(),
      { ...input, providerId, modelId },
      catalogEntry,
    );
    const modelKey = formatModelKey(providerId, modelId);
    if (selection.sessionId) {
      await this.selectForSession({
        sessionId: selection.sessionId,
        modelKey,
        input: selection,
        catalogEntry,
      });
      return true;
    }
    await this.selectDefaultModel(modelKey, selection);
    this.publishDefaultModelChanged();
    return true;
  }

  private publishDefaultModelChanged(): void {
    const saved = this.deps.config();
    const savedModel = parseSourceQualifiedModelKey(saved.defaultModel);
    if (this.deps.publish && savedModel) {
      publishBestEffort(this.deps.publish, {
        type: 'session.model_updated',
        payload: {
          providerId: savedModel.providerId,
          modelId: savedModel.modelId,
          variant: saved.defaultModelVariant ?? null,
          thinking: saved.defaultModelThinking ?? null,
          contextLimit: saved.defaultModelContextWindow ?? null,
        },
      });
    }
  }

  private async selectDefaultModel(
    modelKey: string,
    selection: SelectRuntimeModelInput,
  ): Promise<void> {
    try {
      await this.deps.setDefaultModel(
        modelKey,
        selection.variant,
        ...(selection.replaceSelection ||
        selection.contextLimit !== undefined ||
        selection.thinking !== undefined
          ? [
              {
                ...(selection.contextLimit !== undefined
                  ? { contextLimit: selection.contextLimit }
                  : {}),
                ...(selection.thinking ? { thinking: selection.thinking } : {}),
              },
            ]
          : []),
      );
    } catch (error) {
      throw new LocalModelProviderError(
        400,
        error instanceof Error ? error.message : String(error),
        'CONFIG_WRITE_FAILED',
      );
    }
  }

  private async selectForSession(scope: {
    readonly sessionId: string;
    readonly modelKey: string;
    readonly input: SelectRuntimeModelInput;
    readonly catalogEntry: ModelProviderModelEntry | undefined;
  }): Promise<void> {
    const { sessionId, modelKey, input, catalogEntry } = scope;
    const session = await this.deps.sessions.get(sessionId);
    if (!session) {
      throw new LocalModelProviderError(404, 'Session not found', 'SESSION_NOT_FOUND');
    }
    await this.deps.sessions.update(sessionId, {
      effectiveModel: modelKey,
      effectiveModelVariant: input.variant ?? null,
      ...thinkingSelectionUpdate(session, modelKey, input),
      ...sessionLimitUpdate(session, {
        modelKey,
        input,
        catalog: catalogEntry,
      }),
    });
  }

  private assertModelAvailable(providerId: string, modelId: string): void {
    const availability = resolveModelAvailability({
      config: this.deps.config(),
      providerId,
      modelId,
      source: 'explicit_request',
    });
    if (availability.available) return;
    throw new LocalModelProviderError(400, availability.message, availability.code);
  }
}

function normalizeRequestedParameters(
  config: ReturnType<ModelProviderApplicationDeps['config']>,
  selection: SelectRuntimeModelInput,
  catalogEntry: ModelProviderModelEntry | undefined,
): SelectRuntimeModelInput {
  const modelConfig = modelConfigForRef(config, selection.providerId, selection.modelId);
  validateContextLimit(selection, catalogEntry, modelConfig);
  if (selection.reasoning === undefined) return selection;
  if (typeof selection.reasoning !== 'boolean')
    throw new LocalModelProviderError(400, 'Invalid model reasoning', 'VALIDATION_ERROR');
  return { ...selection, variant: selection.reasoning ? 'thinking' : '' };
}

function sessionLimitUpdate(
  session: ModelProviderSessionView,
  scope: {
    readonly modelKey: string;
    readonly input: SelectRuntimeModelInput;
    readonly catalog: ModelProviderModelEntry | undefined;
  },
) {
  const { modelKey, input, catalog } = scope;
  const reset = session.effectiveModel !== modelKey || input.replaceSelection;
  const defaults = reset
    ? {
        effectiveModelContextWindow: catalog?.contextLimit ?? null,
        effectiveModelMaxOutputTokens: catalog?.maxOutputTokens ?? null,
      }
    : {};
  return {
    ...defaults,
    ...(input.contextLimit === undefined
      ? {}
      : { effectiveModelContextWindow: input.contextLimit }),
  };
}

function projectStoredParameters(
  config: ReturnType<ModelProviderApplicationDeps['config']>,
  catalog: ModelProviderModelEntry[],
  stored:
    | Pick<ModelProviderSessionView, 'effectiveModelContextWindow' | 'effectiveModelThinking'>
    | undefined,
  sanitizeStored: boolean,
): ModelProviderModelEntry[] {
  if (!sanitizeStored) {
    const contextLimit = stored?.effectiveModelContextWindow;
    const thinking = stored?.effectiveModelThinking;
    const context =
      contextLimit && Number.isSafeInteger(contextLimit) && contextLimit > 0
        ? { contextLimit }
        : {};
    return catalog.map((entry) =>
      entry.selected ? { ...entry, ...context, ...(thinking ? { thinking } : {}) } : entry,
    );
  }
  return catalog.map((entry) =>
    entry.selected ? projectSelectedEntryParameters(config, entry, stored) : entry,
  );
}

function projectSelectedEntryParameters(
  config: ReturnType<ModelProviderApplicationDeps['config']>,
  entry: ModelProviderModelEntry,
  stored:
    | Pick<ModelProviderSessionView, 'effectiveModelContextWindow' | 'effectiveModelThinking'>
    | undefined,
): ModelProviderModelEntry {
  const rawContextLimit = stored?.effectiveModelContextWindow;
  const rawThinking = stored?.effectiveModelThinking;
  const sanitized = sanitizeStoredModelParameters(config, entry.providerId, entry.modelId, {
    ...(rawContextLimit && Number.isSafeInteger(rawContextLimit) && rawContextLimit > 0
      ? { contextLimit: rawContextLimit }
      : {}),
    ...(rawThinking ? { thinking: rawThinking } : {}),
  });
  const contextLimit = projectedEntryContextLimit(entry, sanitized.contextLimit);
  const thinking = projectedEntryThinking(entry, sanitized.thinking);
  return {
    ...entry,
    ...(contextLimit === undefined ? {} : { contextLimit }),
    ...(thinking === undefined ? {} : { thinking }),
  };
}

function projectedEntryContextLimit(
  entry: ModelProviderModelEntry,
  contextLimit: number | undefined,
): number | undefined {
  if (contextLimit === undefined) return undefined;
  if (entry.contextWindowOptions?.includes(contextLimit)) return contextLimit;
  const maxLimit = entry.defaultContextLimit ?? entry.contextLimit;
  if (maxLimit !== undefined && contextLimit <= maxLimit) return contextLimit;
  return entry.contextWindowOptions?.length ? undefined : contextLimit;
}

function projectedEntryThinking(
  entry: ModelProviderModelEntry,
  thinking: ModelProviderSessionView['effectiveModelThinking'],
): NonNullable<ModelProviderSessionView['effectiveModelThinking']> | undefined {
  if (!thinking) return undefined;
  const effort = thinking.effort;
  if (!effort) return thinking;
  if (isThinkingEffortDisabled(effort)) return thinking;
  if (!entry.effortOptions?.length) return thinking;
  const matched = entry.effortOptions.some(
    (option) => option.toLowerCase() === effort.toLowerCase(),
  );
  return matched ? thinking : undefined;
}

function thinkingSelectionUpdate(
  session: ModelProviderSessionView,
  modelKey: string,
  input: SelectRuntimeModelInput,
): { readonly effectiveModelThinking?: SelectRuntimeModelInput['thinking'] } {
  if (input.thinking !== undefined) return { effectiveModelThinking: input.thinking };
  if (session.effectiveModel === modelKey && !input.replaceSelection) return {};
  return { effectiveModelThinking: null };
}

function modelSelectionFromSession(session: ModelProviderSessionView | undefined):
  | {
      readonly providerId?: string;
      readonly modelId?: string;
      readonly variant?: string | null;
    }
  | undefined {
  const parsed = parseSourceQualifiedModelKey(session?.effectiveModel);
  if (!parsed) return undefined;
  return {
    providerId: parsed.providerId,
    modelId: parsed.modelId,
    ...(session?.effectiveModelVariant !== undefined
      ? { variant: session.effectiveModelVariant }
      : {}),
  };
}

function validateContextLimit(
  input: Pick<SelectRuntimeModelInput, 'contextLimit'>,
  catalogEntry: ModelProviderModelEntry | undefined,
  modelConfig?: ReturnType<typeof modelConfigForRef>,
): void {
  if (input.contextLimit === undefined) return;
  const limit = input.contextLimit;
  if (
    Number.isSafeInteger(limit) &&
    limit > 0 &&
    limit <= 2_147_483_647 &&
    (catalogEntry?.contextWindowOptions?.includes(limit) ||
      modelConfig?.contextWindowOptions?.includes(limit) ||
      (catalogEntry?.contextLimit !== undefined && limit <= catalogEntry.contextLimit))
  )
    return;
  throw new LocalModelProviderError(
    400,
    'context_limit must be supported by the selected model',
    'VALIDATION_ERROR',
  );
}
