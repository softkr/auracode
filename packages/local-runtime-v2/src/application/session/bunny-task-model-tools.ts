import type { LocalMavisSessionAdapter } from '@mavis/agent-tools/desktop';
import type { BunnyTaskModel } from '../../service/bunny/index.js';
import type { ModelProviderModelEntry } from '../../service/model-system/index.js';
import type { PluginServiceLogger } from '../../service/plugin-system/index.js';

/** The catalog fields the task model commands read. */
export type TaskModelCatalogEntry = Pick<
  ModelProviderModelEntry,
  'providerId' | 'modelId' | 'displayName' | 'enabled'
>;

interface TaskModelToolOptions {
  readonly bunny: {
    taskModel(): Promise<BunnyTaskModel | undefined>;
    setTaskModel(model: BunnyTaskModel): Promise<BunnyTaskModel | undefined>;
  };
  /** The catalog the Bunny settings page offers; absent or failing, no model can be checked. */
  readonly listModels?: () => Promise<readonly TaskModelCatalogEntry[]>;
  readonly requireCaller: (sessionId: string) => Promise<void>;
  readonly logger: Pick<PluginServiceLogger, 'warn'>;
}

const modelRef = (model: Pick<BunnyTaskModel, 'providerId' | 'modelId'>) =>
  `${model.providerId}/${model.modelId}`;

const describeModel = (model: TaskModelCatalogEntry) =>
  `${model.displayName}（${modelRef(model)}）`;

function taskModelError(code: string, message: string): Error {
  return Object.assign(new Error(message), { status: 409, code });
}

/**
 * Bunny's read and write of the task model. The user decides the model:
 * a name is saved only when it is exactly a catalog model's name, id or
 * provider/model, never the nearest one, and anything else leaves the setting as it was.
 */
export function taskModelTools(
  options: TaskModelToolOptions,
): Pick<LocalMavisSessionAdapter, 'listTaskModels' | 'setTaskModel'> {
  const { bunny, listModels, requireCaller, logger } = options;
  const catalog = async (): Promise<readonly TaskModelCatalogEntry[]> => {
    try {
      return ((await listModels?.()) ?? []).filter((model) => model.enabled);
    } catch (error) {
      logger.warn({ error }, 'Bunny task model catalog read failed');
      return [];
    }
  };
  return {
    listTaskModels: async ({ callerSessionId }) => {
      await requireCaller(callerSessionId);
      const [current, models] = await Promise.all([bunny.taskModel(), catalog()]);
      return {
        ...(current
          ? { current: { providerId: current.providerId, modelId: current.modelId } }
          : {}),
        models: models.map(({ displayName, providerId, modelId }) => ({
          name: displayName,
          providerId,
          modelId,
        })),
      };
    },
    setTaskModel: async ({ callerSessionId, model }) => {
      await requireCaller(callerSessionId);
      const wanted = model.trim();
      const models = await catalog();
      if (!models.length)
        throw taskModelError(
          'BUNNY_TASK_MODEL_CATALOG_UNAVAILABLE',
          `The available models cannot be read right now, so “${wanted}” could not be checked. The task model was not changed.`,
        );
      const byRef = models.filter((entry) => modelRef(entry) === wanted);
      const matches = byRef.length
        ? byRef
        : models.filter((entry) => entry.displayName === wanted || entry.modelId === wanted);
      const [match] = matches;
      if (!match)
        throw taskModelError(
          'BUNNY_TASK_MODEL_NOT_FOUND',
          `No model matches “${wanted}”, so the task model was not changed. Available models: ${models.map(describeModel).join(', ')}`,
        );
      if (matches.length > 1)
        throw taskModelError(
          'BUNNY_TASK_MODEL_AMBIGUOUS',
          `Several models match “${wanted}”, so the task model was not changed. Ask the user to choose one: ${matches.map(describeModel).join(', ')}`,
        );
      const { providerId, modelId } = match;
      const saved = await bunny.taskModel();
      // Choosing the saved model again keeps the effort the user set for it.
      if (saved?.providerId !== providerId || saved.modelId !== modelId)
        await bunny.setTaskModel({ providerId, modelId });
      const readBack = await bunny.taskModel();
      if (readBack?.providerId !== providerId || readBack.modelId !== modelId)
        throw taskModelError(
          'BUNNY_TASK_MODEL_READBACK_FAILED',
          `The task model read back after saving differs. Tried to save ${modelRef(match)}, read back ${readBack ? modelRef(readBack) : 'none'}.`,
        );
      return { model: { name: match.displayName, providerId, modelId }, confirmed: true };
    },
  };
}
