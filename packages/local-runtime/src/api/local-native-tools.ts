import type { PiEventWriter } from "@mavis/agent-core/pi-turn-runner";
import type { RuntimeTool } from "@mavis/agent-core/tools";
import {
  buildLocalToolRegistry,
  LocalTodoWriteToolDef,
  type LocalAskUserAdapter,
  type LocalBashAdapter,
  type LocalCodeReviewAdapter,
  type LocalRuntimeTool,
  type LocalRuntimeToolContext,
  type LocalSandboxBashOperationsFactory,
  type LocalMavisAgentAdapter,
  type LocalMavisCronAdapter,
  type LocalMavisMcpAdapter,
  type LocalMavisSessionAdapter,
  type LocalTaskAdapter,
  type LocalTaskAppendAdapter,
  type LocalTaskControlAdapter,
  type LocalWebFetchAdapter,
  type LocalWebSearchAdapter,
} from "@mavis/agent-tools/desktop";
import {
  getConfig,
  isBunnyVerdictGateEnabledInConfig,
  resolveAgentCapabilities,
  type AgentBuiltinSkillId,
  type ResolvedAgentCapabilities,
} from "@mavis/config";
import { resolveFeatureAwareBuiltinSkillNames } from "../agent/feature-owned-skills.js";
import type { ModuleMetricsReporter } from "../common/metrics.js";
import { CU_DESKTOP_SKILL_NAME } from "../cu/gate.js";
import type { LocalMemoryFacade } from "../memory/local-memory-facade.js";
import { executeLocalMemoryTool } from "../memory/local-memory-tool.js";
import type { DesktopTurnCapabilityView } from "../runtime/desktop-turn-capabilities.js";
import { buildLocalHostTrashRuntime } from "../permissions/host-trash-runtime.js";
import { resolveAgentBashEnvPolicy } from "../infra/ensure-rm-shim.js";
import { getSkillService } from "../skills/skill-service.js";
import { emitLocalTodoUpdatedEvent } from "../turns/todo-event.js";
import { LocalWebFetchClient } from "../web-fetch/index.js";
import { LocalWebSearchClient } from "../web-search/index.js";
import { buildLocalAskUserAdapter } from "./local-ask-user-adapter.js";
import { withLocalMemoryPolicyGuidance } from "./local-memory-policy-guidance.js";
import { withoutLocalMavisCronGuidance } from "./local-mavis-cron-guidance.js";
import {
  filterDisabledBuiltinSkillTools,
  filterLocalBuiltinCapabilityTools,
  isDesktopExtensionSkillSelected,
  normalizedSkillName,
} from "./local-native-tool-filter.js";
import type {
  LocalTurnToolSources,
  LocalTurnToolSourcesInput,
} from "./local-turn-tool-sources.types.js";

export type {
  LocalTurnToolSources,
  LocalTurnToolSourcesInput,
} from "./local-turn-tool-sources.types.js";

export function buildLocalNativeRuntimeTools(input: {
  dataDir?: string;
  configGetter?: LocalTurnToolSourcesInput['configGetter'];
  workspaceRoot: string;
  agentName: string;
  excludeAgentResources?: boolean;
  expectedAgentInstanceId?: string;
  skipAgentResolution?: boolean;
  eventWriter?: PiEventWriter;
  askUserAdapter?: LocalAskUserAdapter;
  bashAdapter?: LocalBashAdapter;
  sandboxOperationsFactory?: LocalSandboxBashOperationsFactory;
  fetchImpl?: typeof fetch;
  webFetchAdapter?: LocalWebFetchAdapter;
  /** Local product gate for native web_search. */
  webSearchEnabled?: boolean;
  webSearchAdapter?: LocalWebSearchAdapter;
  taskAdapter?: LocalTaskAdapter;
  taskAppendAdapter?: LocalTaskAppendAdapter;
  taskControlAdapter?: LocalTaskControlAdapter;
  memoryFacade?: LocalMemoryFacade;
  mavisAgentAdapter?: LocalMavisAgentAdapter;
  mavisCronAdapter?: LocalMavisCronAdapter;
  mavisMcpAdapter?: LocalMavisMcpAdapter;
  mavisSessionAdapter?: LocalMavisSessionAdapter;
  emitBusEvent?: (type: string, payload: Record<string, unknown>) => void;
  /** Optional metrics reporter injected by the host. Absent → noop. */
  metrics?: ModuleMetricsReporter;
  /** Frozen CU active snapshot, resolved once by hosted turn assembly. */
  cuModeActive?: boolean;
  /** Host-owned Mini App Tool is present for this exact execution surface. */
  miniappAvailable?: boolean;
  codeReviewAdapter?: LocalCodeReviewAdapter;
  desktopCapabilities?: DesktopTurnCapabilityView;
  builtinCapabilities?: ResolvedAgentCapabilities;
  memoryEnabled?: boolean;
  memoryReadEnabled?: boolean;
  memoryWriteEnabled?: boolean;
  /** Per-Turn Agent profile gate; user/global Memory remains available. */
  memoryAgentScopeEnabled?: boolean;
  /** Canonical-first Runtime Memory aliases from the rendered Agent profile. */
  memoryReadAgentNames?: readonly string[];
  /** Frozen canonical standalone Skill selector for this Turn. */
  allowedSkillNames?: readonly string[];
  /** Frozen extension Skill selector for this Turn. */
  allowedExtensionSkillNames?: readonly string[];
  disabledBuiltinSkillNames?: readonly AgentBuiltinSkillId[];
  resumeCodexAvailable?: boolean;
}): LocalRuntimeTool[] {
  const capabilities = input.builtinCapabilities ?? resolveAgentCapabilities();
  const webFetchAdapter =
    input.webFetchAdapter ??
    new LocalWebFetchClient({ fetchImpl: input.fetchImpl });
  const webSearchAdapter =
    input.webSearchEnabled === true
      ? (input.webSearchAdapter ?? new LocalWebSearchClient({ fetchImpl: input.fetchImpl }))
      : undefined;
  const builtinSkillNames = resolveFeatureAwareBuiltinSkillNames(capabilities, {
    cuModeActive: input.cuModeActive === true,
    ...(input.miniappAvailable === true ? { miniappAvailable: true } : {}),
    disabledSkillNames: input.disabledBuiltinSkillNames,
    resumeCodexAvailable: input.resumeCodexAvailable === true,
  });
  const nativeTools = [
    ...buildLocalToolRegistry({
      workspaceRoot: input.workspaceRoot,
      skillReader: {
        readSkill: async (name, agentName) => {
          if (name === CU_DESKTOP_SKILL_NAME && input.cuModeActive !== true) {
            return undefined;
          }
          const resolvedAgentName = agentName ?? input.agentName;
          const skill = await getSkillService().readSkillByName(name, {
            agentName: resolvedAgentName,
            ...(input.excludeAgentResources
              ? { excludeAgentResources: true }
              : {}),
            ...(input.expectedAgentInstanceId
              ? { expectedAgentInstanceId: input.expectedAgentInstanceId }
              : {}),
            ...(input.skipAgentResolution ? { skipAgentResolution: true } : {}),
            workspaceDir: input.workspaceRoot,
            ...(builtinSkillNames !== undefined ? { builtinSkillNames } : {}),
            ...(input.allowedSkillNames === undefined
              ? {}
              : { allowedSkillNames: input.allowedSkillNames }),
            ...(input.allowedExtensionSkillNames === undefined
              ? {}
              : {
                  allowedExtensionSkillNames: input.allowedExtensionSkillNames,
                }),
          });
          if (skill) {
            return {
              content: skill.content,
              location: skill.locationUri,
              sourceKind: skill.sourceKind,
            };
          }
          const desktopSkill = input.desktopCapabilities?.skills.find(
            (candidate) =>
              normalizedSkillName(candidate.name) ===
                normalizedSkillName(name) &&
              isDesktopExtensionSkillSelected(
                input.allowedSkillNames,
                input.allowedExtensionSkillNames,
                candidate.pluginName,
                candidate.name,
              ),
          );
          return desktopSkill
            ? {
                content: desktopSkill.content,
                location: desktopSkill.location,
                sourceKind: desktopSkill.sourceKind,
              }
            : undefined;
        },
      },
      todoEventSink: {
        emitTodoUpdated: (ctx, todos, signal) =>
          emitLocalTodoUpdatedEvent({
            ctx,
            todos,
            signal,
            emitBusEvent: input.emitBusEvent,
          }),
      },
      askUserAdapter: input.askUserAdapter,
      bashAdapter: input.bashAdapter,
      sandboxOperationsFactory: input.sandboxOperationsFactory,
      hostTrashRuntime: buildLocalHostTrashRuntime(input),
      bashEnvPolicy: (plan) =>
        resolveAgentBashEnvPolicy(
          input.dataDir,
          process.platform,
          plan?.nativeDelete ??
            (input.configGetter ?? getConfig)().permission?.nativeDelete === true,
        ),
      webFetchAdapter,
      webSearchAdapter,
      taskAdapter: input.taskAdapter,
      taskAppendAdapter: input.taskAppendAdapter,
      taskControlAdapter: input.taskControlAdapter,
      memoryAdapter:
        input.memoryFacade &&
        input.memoryEnabled !== false &&
        !input.excludeAgentResources &&
        input.memoryAgentScopeEnabled === true &&
        (input.memoryReadEnabled !== false ||
          input.memoryWriteEnabled !== false)
          ? {
              execute: (ctx, toolInput) =>
                executeLocalMemoryTool(
                  input.memoryFacade!,
                  ctx,
                  toolInput,
                  input.emitBusEvent,
                  input.metrics,
                  input.memoryReadAgentNames,
                  {
                    readEnabled: input.memoryReadEnabled !== false,
                    writeEnabled: input.memoryWriteEnabled !== false,
                    agentScopeEnabled: input.memoryAgentScopeEnabled,
                  },
                ),
            }
          : undefined,
      mavisAgentAdapter: input.mavisAgentAdapter,
      mavisCronAdapter: input.mavisCronAdapter,
      mavisMcpAdapter: input.mavisMcpAdapter,
      mavisSessionAdapter: input.mavisSessionAdapter,
      bunnyVerdictGate: input.mavisSessionAdapter
        ? isBunnyVerdictGateEnabledInConfig(
            (input.configGetter ?? getConfig)() as { bunny?: { verdictGate?: boolean } } | undefined,
          )
        : false,
      codeReviewAdapter: input.codeReviewAdapter,
    }).values(),
  ];
  const modelVisibleNativeTools = input.mavisCronAdapter
    ? nativeTools
    : nativeTools.map(withoutLocalMavisCronGuidance);
  return filterDisabledBuiltinSkillTools(
    filterLocalBuiltinCapabilityTools(
      modelVisibleNativeTools.map((tool) =>
        withLocalMemoryPolicyGuidance(tool, {
          readEnabled: input.memoryReadEnabled !== false,
          writeEnabled: input.memoryWriteEnabled !== false,
        }),
      ),
      capabilities,
    ),
    {
      disabledBuiltinSkillNames: input.disabledBuiltinSkillNames,
      coordinator: input.agentName === "bunny",
    },
  );
}

/**
 * Returns still-unmigrated product-domain tool sources before the v2
 * AgentRuntime applies model gates, MCP disclosure and final catalog ordering.
 */
export async function buildLocalTurnToolSources(
  input: LocalTurnToolSourcesInput,
): Promise<LocalTurnToolSources> {
  if (input.toolsDisabled) {
    return {
      nativeTools: [],
      mcpEntries: [],
      threadGoalTools: [],
      cuRuntimeAvailable: false,
    };
  }
  const cuRuntimeAvailable = input.cuModeActive === true;
  const builtinCapabilities =
    input.builtinCapabilities ?? resolveAgentCapabilities();
  const enableTaskControlTools =
    input.enableTaskControlTools ?? !!input.taskControlAdapter;
  // `task` and `task_append` are the same delegation entry point: a surface
  // that may not start a task may not continue one either.
  const delegationEntryPointsEnabled =
    input.enableTaskTool !== false && builtinCapabilities.features.delegation;
  const nativeTools = buildLocalNativeRuntimeTools({
    dataDir: input.dataDir,
    configGetter: input.configGetter,
    workspaceRoot: input.workspaceRoot,
    agentName: input.agentName,
    ...(input.excludeAgentResources ? { excludeAgentResources: true } : {}),
    ...(input.expectedAgentInstanceId
      ? { expectedAgentInstanceId: input.expectedAgentInstanceId }
      : {}),
    ...(input.skipAgentResolution ? { skipAgentResolution: true } : {}),
    eventWriter: input.eventWriter,
    askUserAdapter: buildLocalAskUserAdapter(input.questionnaireContext),
    bashAdapter: input.bashAdapter,
    sandboxOperationsFactory: input.sandboxOperationsFactory,
    fetchImpl: input.fetchImpl,
    webSearchEnabled: input.nativeWebSearchEnabled === true,
    taskAdapter: delegationEntryPointsEnabled ? input.taskAdapter : undefined,
    taskAppendAdapter: delegationEntryPointsEnabled
      ? input.taskAppendAdapter
      : undefined,
    taskControlAdapter: enableTaskControlTools
      ? input.taskControlAdapter
      : undefined,
    memoryFacade: input.memoryFacade,
    mavisAgentAdapter: input.mavisAgentAdapter,
    mavisCronAdapter: input.mavisCronAdapter,
    mavisMcpAdapter: input.mcpService.createMavisAdapter(input.emitBusEvent),
    mavisSessionAdapter: input.mavisSessionAdapter,
    codeReviewAdapter: input.codeReviewAdapter,
    emitBusEvent: input.emitBusEvent,
    metrics: input.metrics,
    cuModeActive: cuRuntimeAvailable,
    ...(input.miniappAvailable === true ? { miniappAvailable: true } : {}),
    desktopCapabilities: input.desktopCapabilities,
    builtinCapabilities,
    memoryEnabled: input.memoryEnabled,
    memoryReadEnabled: input.memoryReadEnabled,
    memoryWriteEnabled: input.memoryWriteEnabled,
    memoryAgentScopeEnabled: input.memoryAgentScopeEnabled,
    memoryReadAgentNames: input.memoryReadAgentNames,
    ...(input.allowedSkillNames === undefined
      ? {}
      : { allowedSkillNames: input.allowedSkillNames }),
    ...(input.allowedExtensionSkillNames === undefined
      ? {}
      : { allowedExtensionSkillNames: input.allowedExtensionSkillNames }),
    disabledBuiltinSkillNames: input.disabledBuiltinSkillNames,
    resumeCodexAvailable: input.resumeCodexAvailable,
  });
  const gatedNativeTools =
    input.enableTodoWriteTool === false
      ? nativeTools.filter(
          (tool) => tool.def.name !== LocalTodoWriteToolDef.name,
        )
      : nativeTools;
  const mcpEntries = await input.mcpService.listToolEntriesForTurn({
    sessionId: input.sessionId,
    workspaceRoot: input.workspaceRoot,
    emitBusEvent: input.emitBusEvent,
  });
  const threadGoalTools = (await input.threadGoal.runtimeToolsFor(
    false,
    input.sessionId,
  )) as RuntimeTool[];
  return {
    nativeTools: gatedNativeTools as RuntimeTool[],
    mcpEntries,
    threadGoalTools,
    cuRuntimeAvailable,
  };
}
