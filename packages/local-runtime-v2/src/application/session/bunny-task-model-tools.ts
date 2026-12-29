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
          `지금은 선택할 수 있는 모델을 읽을 수 없어 “${wanted}”을(를) 확인하지 못했습니다. 작업 모델은 바꾸지 않았습니다.`,
        );
      const byRef = models.filter((entry) => modelRef(entry) === wanted);
      const matches = byRef.length
        ? byRef
        : models.filter((entry) => entry.displayName === wanted || entry.modelId === wanted);
      const [match] = matches;
      if (!match)
        throw taskModelError(
          'BUNNY_TASK_MODEL_NOT_FOUND',
          `“${wanted}” 모델을 찾지 못해 작업 모델을 바꾸지 않았습니다. 선택할 수 있는 모델: ${models.map(describeModel).join(', ')}`,
        );
      if (matches.length > 1)
        throw taskModelError(
          'BUNNY_TASK_MODEL_AMBIGUOUS',
          `“${wanted}”에 해당하는 모델이 여러 개라 작업 모델을 바꾸지 않았습니다. 사용자에게 하나를 고르게 하세요: ${matches.map(describeModel).join(', ')}`,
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
          `작업 모델을 저장한 뒤 다시 읽은 값이 다릅니다. 저장하려던 값은 ${modelRef(match)}, 읽은 값은 ${readBack ? modelRef(readBack) : '없음'}입니다.`,
        );
      return { model: { name: match.displayName, providerId, modelId }, confirmed: true };
    },
  };
}
