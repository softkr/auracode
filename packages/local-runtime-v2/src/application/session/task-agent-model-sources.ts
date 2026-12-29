import {
  hasConversationTaskModelSelection,
  type ConversationTaskModelSelection,
  type ConversationTaskToolEntry,
} from '@mavis/conversation-contract';
import { type AgentExecutionProfile } from '../../service/agent/index.js';
import {
  subagentSubstitutionSource,
  type SubagentModelRuleDecisionSink,
} from './subagent-model-rule-capture.js';
import {
  AgentModelSelectionError,
  canonicalSelectionModelKey,
  LocalModelProviderError,
  resolveEffectiveAgentModelSelection,
  type AgentModelSelectionInput,
  type AgentModelSelectionSource,
  type LocalConversationRuntimeConfig,
  type SubagentModelRuleRuntime,
} from '../../service/model-system/index.js';
import type { SessionRecord } from '../../service/session-system/index.js';

/** Everything the capture coordinator hands the model-source builder for one Session. */
export interface ModelSourcesInput {
  readonly config: LocalConversationRuntimeConfig;
  /** 기존 세션의 정의를 보완할 때(새 세션 생성이 아님): 세션을 만들 때의 규칙으로 복원하며, 새로 추가된 강도 검증은 하지 않는다. */
  readonly historical: boolean;
  readonly profile: AgentExecutionProfile;
  readonly session: SessionRecord;
  readonly parent?: SessionRecord;
  readonly taskModelSelection?: ConversationTaskModelSelection;
  readonly taskToolEntry?: ConversationTaskToolEntry;
  readonly subagentModelRules?: SubagentModelRuleRuntime;
  /** Receives the evaluated rule decision so the caller can log it with the final model. */
  readonly decisionSink?: SubagentModelRuleDecisionSink;
  readonly legacyTaskCapture: boolean;
  readonly ignoreSessionModel?: boolean;
}

export function modelSources(input: ModelSourcesInput): readonly AgentModelSelectionSource[] {
  const target = taskTargetModelSelection(input.profile);
  const parent = parentModelSelection(input);
  const session = input.ignoreSessionModel ? undefined : sessionModelSelection(input.session);
  const targetSource: AgentModelSelectionSource | undefined = target
    ? {
        source: 'session-target-agent',
        selection: target,
        requireCatalog: true,
        allowCustomProviderPrefixFallback: true,
        defaultMissingEffortOff: true,
      }
    : undefined;
  const sources: AgentModelSelectionSource[] = [];
  if (input.legacyTaskCapture || input.session.sessionKind === 'task') {
    return taskModelSources(input, targetSource, parent);
  }
  if (session) {
    sources.push({ source: 'session-requested-model', selection: session, requireCatalog: false });
  }
  if (targetSource) sources.push(targetSource);
  if (parent) {
    sources.push({
      source: 'session-parent-model',
      selection: parent,
      requireCatalog: false,
    });
  }
  return sources;
}

/**
 * 하위 대화는 task → 대상 Agent → 부모 세션 순서로 모델 묶음을 고른다. 하위 대화를 새로 만들 때:
 * - task가 부모 세션의 모델을 준 경우: 부모 세션의 설정 묶음 전체(강도 포함)를 이어 쓰고, task가 강도를 줬으면 강도만 바꾼다.
 *   부모 세션이 모델을 저장하지 않았다면 실행 중인 Runtime 기본 모델도 부모 세션의 모델로 보고
 *   Runtime 기본 설정 묶음을 이어 쓴다. Goal verifier는 매번 worker의 이번 턴 모델만 전달하므로 이 규칙으로 부모 세션의 강도를 따른다.
 * - task가 모델을 바꾸지 않았고 대상 Agent가 설정한 모델이 부모 세션의 모델인 경우: 대상 Agent가 명시한 파라미터(윈도, 강도 등)를 유지하고,
 *   설정하지 않은 필드는 부모 세션의 같은 모델 설정 묶음을 계속 이어 쓴다.
 * - task가 다른 모델을 준 경우: 그 모델에 선택 가능한 강도가 있으면 강도도 함께 줘야 하며, 주지 않으면 바로 오류를 낸다. 더 이상 사고 끄기로 간주하지 않는다.
 * 기존 세션의 정의를 보완할 때는 원래 규칙을 유지한다.
 */
function taskModelSources(
  input: ModelSourcesInput,
  targetSource: AgentModelSelectionSource | undefined,
  parent: AgentModelSelectionInput | undefined,
): readonly AgentModelSelectionSource[] {
  const task = hasConversationTaskModelSelection(input.taskModelSelection)
    ? input.taskModelSelection
    : undefined;
  const parentSource = parent ? taskParentSource(input, parent) : undefined;
  const substitution = subagentSubstitutionSource({
    config: input.config,
    historical: input.historical,
    taskToolEntry: input.taskToolEntry,
    rules: input.subagentModelRules,
    decisionSink: input.decisionSink,
    targetSource,
    task,
    parent,
    resolveParentRunModel: () => parentRunModel(input, parent),
  });
  if (task && namesParentModel(input, task, parent)) {
    return parentModelTaskSources(task, parentSource);
  }
  const sources: AgentModelSelectionSource[] = [];
  if (task) sources.push(taskOverrideSource(input, task));
  const targetAgentSource = taskTargetAgentSource(input, task, targetSource, parent);
  if (targetAgentSource) sources.push(targetAgentSource);
  if (substitution) sources.push(substitution);
  if (parentSource) sources.push(parentSource);
  return sources;
}

/**
 * task가 모델을 바꾸지 않았고 대상 Agent가 설정한 모델이 부모 세션의 모델이면: 대상 Agent가 명시한 파라미터를 유지하고,
 * 설정하지 않은 필드는 부모 세션의 같은 모델 설정 묶음을 계속 이어 쓴다(inheritSameModelSource).
 */
function taskTargetAgentSource(
  input: ModelSourcesInput,
  task: ConversationTaskModelSelection | undefined,
  targetSource: AgentModelSelectionSource | undefined,
  parent: AgentModelSelectionInput | undefined,
): AgentModelSelectionSource | undefined {
  if (!targetSource) return undefined;
  const inheritSameModelSource = Boolean(
    !task?.model &&
    targetSource.selection &&
    namesParentModel(input, targetSource.selection, parent),
  );
  return {
    ...targetSource,
    source: 'task-target-agent',
    ...(inheritSameModelSource ? { inheritSameModelSource: true } : {}),
  };
}

/** task named the parent model: keep the parent group, task effort wins when given. */
function parentModelTaskSources(
  task: ConversationTaskModelSelection,
  parentSource: AgentModelSelectionSource | undefined,
): AgentModelSelectionSource[] {
  return [
    ...(task.effort === undefined
      ? []
      : [{ source: 'task-model-override', selection: { effort: task.effort } }]),
    ...(parentSource ? [parentSource] : []),
  ];
}

function taskParentSource(
  input: ModelSourcesInput,
  parent: AgentModelSelectionInput,
): AgentModelSelectionSource {
  return {
    source: 'task-parent-session',
    selection: parent,
    requireCatalog: false,
  };
}

function taskOverrideSource(
  input: ModelSourcesInput,
  task: ConversationTaskModelSelection,
): AgentModelSelectionSource {
  return {
    source: 'task-model-override',
    selection: task,
    requireCatalog: true,
    allowCustomProviderPrefixFallback: true,
    // 하위 대화를 새로 만들 때 모델을 바꿨다면 강도도 요구한다. 기존 세션을 보완할 때는 원래의 "쓰지 않으면 끔으로 간주"를 유지한다.
    ...(input.historical ? { defaultMissingEffortOff: true } : { requireExplicitEffort: true }),
  };
}

/** 하위 대화를 새로 만들 때 이 단계에 적힌 모델이 부모 세션이 현재 쓰는 모델과 같다. */
function namesParentModel(
  input: ModelSourcesInput,
  selection: { readonly model?: string },
  parent: AgentModelSelectionInput | undefined,
): boolean {
  if (input.historical || selection.model === undefined) return false;
  return (
    isParentModel(input.config, selection.model, parent?.model) ||
    isParentModel(input.config, selection.model, parentRunModel(input, parent))
  );
}

/**
 * 부모 세션이 이번 턴에 실제로 실행한 모델: 저장된 모델이 없으면 Runtime 기본 모델이다.
 * 하위 대화가 모델을 쓰지 않았을 때와 같은 선택 규칙으로 구하며, 구할 수 없으면 없는 것으로 본다.
 */
function parentRunModel(
  input: ModelSourcesInput,
  parent: AgentModelSelectionInput | undefined,
): string | undefined {
  if (!input.parent) return undefined;
  try {
    const resolved = resolveEffectiveAgentModelSelection({
      config: input.config,
      sources: parent ? [taskParentSource(input, parent)] : [],
    });
    return resolved ? `${resolved.providerId}/${resolved.modelId}` : undefined;
  } catch (error) {
    if (error instanceof AgentModelSelectionError || error instanceof LocalModelProviderError) {
      return undefined;
    }
    throw error;
  }
}

/** task가 준 모델이 부모 세션이 현재 쓰는 모델과 같은지 여부(`custom_provider:` 접두사가 없는 이전 표기와도 호환). */
function isParentModel(
  config: LocalConversationRuntimeConfig,
  taskModel: string,
  parentModel: string | undefined,
): boolean {
  if (!parentModel) return false;
  const parent = canonicalSelectionModelKey(config, parentModel);
  return (
    parent !== undefined &&
    canonicalSelectionModelKey(config, taskModel, { allowCustomProviderPrefixFallback: true }) ===
      parent
  );
}

function parentModelSelection(input: {
  readonly session: SessionRecord;
  readonly parent?: SessionRecord;
  readonly legacyTaskCapture: boolean;
}): AgentModelSelectionInput | undefined {
  if (!input.parent) return undefined;
  if (!input.legacyTaskCapture && input.parent.sessionId === input.session.sessionId) {
    return undefined;
  }
  return sessionModelSelection(input.parent);
}

function sessionModelSelection(session: SessionRecord): AgentModelSelectionInput | undefined {
  const model = session.effectiveModel?.trim();
  if (!model) return undefined;
  return {
    model,
    ...(session.effectiveModelVariant == null ? {} : { variant: session.effectiveModelVariant }),
    ...(session.effectiveModelThinking?.effort
      ? { effort: session.effectiveModelThinking.effort }
      : {}),
    ...(session.effectiveModelContextWindow !== undefined &&
    session.effectiveModelContextWindow !== null
      ? { contextWindow: session.effectiveModelContextWindow }
      : {}),
    ...(session.effectiveModelMaxOutputTokens !== undefined &&
    session.effectiveModelMaxOutputTokens !== null
      ? { maxOutputTokens: session.effectiveModelMaxOutputTokens }
      : {}),
  };
}

function taskTargetModelSelection(
  profile: AgentExecutionProfile,
): AgentModelSelectionInput | undefined {
  return profile.configSelection?.model ? profile.configSelection : undefined;
}
