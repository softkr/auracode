/**
 * `@mavis/agent-runtime` —— pluggable extension SPI + assembleTurn assembler.
 *
 * See design doc: Lark wiki 《agent-runtime: agent-core 위의 플러그형 확장 계층》 v1.0
 * (`.harness/docs/adr/agent-runtime-extension-layer.md` when ADR lands)
 *
 * Public surface:
 *   - `createAgentRuntime(opts)` —— host 진입점
 *   - `AgentRuntime` interface
 *   - `AgentExtension / ExtensionAPI / TurnAssemblyCtx / AssemblyResult` SPI types
 *   - `resolveExtensions()` —— 단위 테스트에서 직접 호출할 수 있다. host는 보통 직접 쓸 필요가 없다
 *
 * 내부 구현(`Registry`)은 named export로 test에 노출하고, 비즈니스 코드는 `createAgentRuntime`을 거친다.
 */

export { createAgentRuntime } from './api.js';
export {
  createExtension,
  createHookExtension,
  createPromptExtension,
  createReminderExtension,
  createToolExtension,
} from './factories.js';
export type {
  CreateExtensionOptions,
  CreateHookExtensionOptions,
  CreatePromptExtensionOptions,
  CreateReminderExtensionOptions,
  CreateToolExtensionOptions,
} from './factories.js';
export { Registry } from './registry.js';
export { resolveExtensions } from './resolve.js';
export type {
  PromptReadScope,
  PromptReadSnapshot,
  PromptSnapshotSource,
  PromptTemplateRead,
} from './prompt-read.js';
export { isPromptSnapshotInvalidError, PromptSnapshotInvalidError } from './prompt-read.js';
export { BoundedInternalTurnPromptReadRegistry } from './internal-turn-prompt-read.js';
export type { InternalTurnPromptReadRegistry } from './internal-turn-prompt-read.js';
export {
  defineRuntimeTool,
  TURN_STOPPING_TOOL_RESULT_DETAIL,
  TURN_TERMINATING_TOOL_RESULT_DETAIL,
} from '@mavis/agent-core/tools';
export type { ToolExecutionContext } from '@mavis/agent-core/tools';
export {
  buildToolCallCitationId,
  collapseAdjacentDuplicateFileCitations,
  collectFetchedWebSources,
  collectWebSourceCitations,
  collectUsedWebEvidenceIds,
  readMcpInvokeArguments,
  shellSourceStages,
  type ContextualWebCitation,
  compactToolCallCitationKey,
  findUniqueSingleSubstitutionCitationAlias,
  resolveKnownCitationAlias,
} from '@mavis/agent-core';
export * from './types.js';
export {
  NEXT_STEP_APP_ACTIONS,
  NEXT_STEP_ASK_MAX,
  NEXT_STEP_ASK_TARGET,
  NEXT_STEP_LABEL_MAX,
  NEXT_STEP_LABEL_MIN,
  NEXT_STEP_MAX_ACTIONS,
  NEXT_STEP_RECAP_MAX,
  breaksAppActionLimits,
  isBackgroundTaskUserMessage,
  isNextStepAction,
  readNextStepCard,
  trimNextStepActions,
  type NextStepAction,
  type NextStepAppAction,
} from '@mavis/agent-core';

export { readMiniAppSuggestion, type MiniAppSuggestionBrief } from '@mavis/agent-core';
