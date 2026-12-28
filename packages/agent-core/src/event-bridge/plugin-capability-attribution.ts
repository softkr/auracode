import type { IPluginCapabilityProvenance } from '@mavis/protocol';
import type {
  RuntimeTool,
  ToolCallProvenanceResolutionInput,
  ToolCallProvenanceResolver,
} from '../tools/types.js';

export interface PluginCapabilityAttributionIndex {
  /** Direct runtime tool name -> Plugin owners. */
  readonly directTools: ReadonlyMap<string, readonly IPluginCapabilityProvenance[]>;
  /** Deferred target runtime tool name -> Plugin owners used through mcp_invoke. */
  readonly deferredTools: ReadonlyMap<string, readonly IPluginCapabilityProvenance[]>;
  /** Canonical Plugin Skill name -> Plugin owner. */
  readonly skills: ReadonlyMap<string, readonly IPluginCapabilityProvenance[]>;
  /** Host-bound `tool_ref` -> Plugin owner, for capabilities routed through mcp_invoke. */
  readonly hostReferences?: ReadonlyMap<string, readonly IPluginCapabilityProvenance[]>;
}

/**
 * Build the host-independent resolver over a turn-local immutable attribution
 * index. Hosts own the index; this resolves direct tools and supported access tools.
 */
export function createPluginCapabilityAttributionResolver(
  index: PluginCapabilityAttributionIndex,
): ToolCallProvenanceResolver {
  return (input) => resolvePluginCapabilityAttribution(index, input);
}

/** Attach one immutable attribution index to only the tools it can resolve. */
export function attachPluginCapabilityAttribution<TTool extends RuntimeTool>(
  tools: readonly TTool[],
  index: PluginCapabilityAttributionIndex,
): TTool[] {
  const resolver = createPluginCapabilityAttributionResolver(index);
  return tools.map((tool) => {
    const name = tool.def.name;
    const relevant =
      index.directTools.has(name) ||
      (name === 'mcp_invoke' &&
        (index.deferredTools.size > 0 || (index.hostReferences?.size ?? 0) > 0)) ||
      (name === 'skill' && index.skills.size > 0);
    return relevant ? ({ ...tool, toolCallProvenanceResolver: resolver } as TTool) : tool;
  });
}

function resolvePluginCapabilityAttribution(
  index: PluginCapabilityAttributionIndex,
  input: ToolCallProvenanceResolutionInput,
): readonly IPluginCapabilityProvenance[] | undefined {
  if (input.toolName === 'tool_search') return undefined;
  if (input.toolName === 'mcp_invoke') {
    const target = optionalString(input.args?.tool_name);
    if (target) return copy(index.deferredTools.get(target));
    const reference = optionalString(input.args?.tool_ref);
    return reference ? copy(index.hostReferences?.get(reference)) : undefined;
  }
  if (input.toolName === 'skill') {
    if (input.phase !== 'end' || input.isError === true || !isSuccessfulPluginSkill(input.result)) {
      return undefined;
    }
    const skillName = optionalString(input.args?.name);
    return skillName ? copy(index.skills.get(normalizedSkillName(skillName))) : undefined;
  }
  return copy(index.directTools.get(input.toolName));
}

export function normalizedPluginSkillAttributionKey(name: string): string {
  return normalizedSkillName(name);
}

function isSuccessfulPluginSkill(result: unknown): boolean {
  if (!isRecord(result) || !isRecord(result.details)) return false;
  return (
    (result.details.source === 'plugin' || result.details.source === 'desktop-plugin') &&
    result.details.found === true &&
    result.details.readable === true
  );
}

function normalizedSkillName(name: string): string {
  return normalizedName(name);
}

function normalizedName(name: string): string {
  return name.trim().normalize('NFKC').toLocaleLowerCase('en-US');
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function copy(
  value: readonly IPluginCapabilityProvenance[] | undefined,
): IPluginCapabilityProvenance[] | undefined {
  return value?.length ? value.map((item) => ({ ...item })) : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
