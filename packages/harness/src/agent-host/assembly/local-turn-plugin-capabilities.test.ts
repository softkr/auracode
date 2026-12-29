import { describe, expect, it, vi } from 'vitest';
import { PluginCapabilityType } from '@mavis/protocol';
import { defineRuntimeTool, type RuntimeTool } from '@mavis/agent-core/tools';
import {
  buildLocalMavisNamespacedTools,
  createMcpInvokeTool,
  LocalMavisToolDef,
} from '@mavis/agent-tools';
import { Type } from '@sinclair/typebox';

import {
  detectReferencedOfficialHostCapabilityPlugins,
  findTrustedHostCapabilityPlugin,
  mergeAgentHostTurnCapabilities,
  pluginMcpRuleSubjectsInput,
  renderPluginAgentRoster,
  resolveDelegatedToolTarget,
  type MergeAgentHostTurnCapabilitiesInput,
} from './local-turn-plugin-capabilities.js';

const model = { provider: 'my-provider', id: 'model', contextWindow: 100_000 };
const options = {
  enabled: true,
  modelWhitelist: [],
  thresholdPct: 0.15,
  minDeferCount: 1,
  topKDefault: 5,
  topKMax: 20,
  systemHint: true,
  maxSchemaTextLen: 4_096,
};

describe('host capability inventory', () => {
  it('does not let an official identity select a same-named builtin host', () => {
    expect(
      detectReferencedOfficialHostCapabilityPlugins({
        capabilities: view({
          plugins: [
            {
              name: 'computer-use',
              source: 'builtin',
              hostCapabilities: ['computer-use'],
            },
          ],
        }),
        capability: 'computer-use',
        userInput: { text: '[@Computer](plugin://computer-use%40official) inspect' },
      }),
    ).toEqual([]);
  });

  it.each(['builtin', 'official', 'local'] as const)(
    'lists only executable host tools for %s plugins',
    (source) => {
      const result = mergeAgentHostTurnCapabilities({
        ...baseInput('@computer-use inspect'),
        tools: [tool('computer_app_list'), tool('read')],
        capabilities: view({
          plugins: [
            { name: 'computer-use', source, hostCapabilities: ['computer-use'] },
          ],
        }),
      });
      if (source === 'local') expect(result.reminder).not.toContain('computer_app_list');
      else expect(result.reminder).toContain('- host `computer-use`: `computer_app_list`');
      expect(result.reminder).not.toContain('computer_desktop_state');
      const computer = result.tools.find(({ def }) => def.name === 'computer_app_list');
      const owners = computer?.toolCallProvenanceResolver?.({
        phase: 'start',
        toolName: 'computer_app_list',
      });
      if (source === 'local') expect(owners).toBeUndefined();
      else {
        expect(owners).toEqual([
          expect.objectContaining({
            plugin_name: 'computer-use',
            capability_type: PluginCapabilityType.MCP,
            capability_name: 'computer_app_list',
          }),
        ]);
      }
    },
  );

  it('does not count a host-capability Plugin as available on its Skill alone where the Host asks', () => {
    const mention = '[@컴퓨터 제어](plugin://computer-use%40official) Lark 열어 줘';
    const input = (tools: RuntimeTool[], hostCapabilityNeedsTools = true, grantable = false) =>
      mergeAgentHostTurnCapabilities({
        ...baseInput(mention),
        tools,
        ...(hostCapabilityNeedsTools ? { hostCapabilityNeedsTools: true } : {}),
        ...(grantable ? { computerUseGrantable: true } : {}),
        effectivePluginSkills: [{ pluginName: 'computer-use', name: 'computer-use:computer-use' }],
        capabilities: view({
          plugins: [
            {
              name: 'computer-use',
              source: 'official',
              hostCapabilities: ['computer-use'],
            },
          ],
        }),
      });
    const missing = input([tool('read')]);
    expect(missing.reminder).toContain('computer-use@official` is not enabled in this session');
    expect(missing.reminder).toContain('@컴퓨터 제어');
    expect(missing.reminder).not.toContain('<selected-plugin name="computer-use"');
    expect(missing.reminder).not.toContain('is unavailable for this turn');
    const present = input([tool('computer_app_list'), tool('read')]);
    expect(present.reminder).toContain('<selected-plugin name="computer-use"');
    expect(present.reminder).not.toContain('is not enabled in this session');
    const baseCu = tool('computer_app_list') as RuntimeTool;
    const deferred = input([
      { ...baseCu, def: { ...baseCu.def, loading: 'on_demand' } },
      tool('read'),
    ]);
    expect(deferred.reminder).toContain('<selected-plugin name="computer-use"');
    // Any other Session keeps the Skill-alone rule it had.
    const ordinary = input([tool('read')], false);
    expect(ordinary.reminder).toContain('<selected-plugin name="computer-use"');
    expect(ordinary.reminder).not.toContain('is not enabled in this session');
    expect(ordinary.reminder).not.toContain('is unavailable for this turn');
    // A coordinator (Bunny) whose user granted Computer Use this turn hands it to a task instead
    // of telling the user it is unavailable.
    const granted = input([tool('read')], true, true);
    expect(granted.reminder).toContain('pass computer_use: true');
    expect(granted.reminder).not.toContain('Tell the user desktop control is not available');
    // The grant fact alone changes nothing where the Host does not ask for the tools.
    expect(input([tool('read')], false, true).reminder).toBe(ordinary.reminder);
  });
});

describe('MCP naming in the final Plugin catalog', () => {
  it('preserves case-sensitive MCP names at the final merge without changing native tool precedence', () => {
    const baseMcp = tool('mcp__docs__Search');
    const pluginTools = [
      tool('mcp__docs__Search'),
      tool('mcp__docs__search'),
      tool('mcp__Docs__search'),
      tool('Read'),
    ];
    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('inspect'),
      tools: [tool('read'), baseMcp],
      capabilities: view({
        runtimeTools: pluginTools,
        runtimeToolBindings: pluginTools.map((entry) => ({
          kind: 'mcp' as const,
          source: 'docs',
          pluginName: 'demo',
          tool: entry,
        })),
      }),
    });
    expect(result.tools.map((entry) => entry.def.name)).toEqual(
      withDiscovery(['read', 'mcp__docs__Search', 'mcp__docs__search', 'mcp__Docs__search']),
    );
    expect(result.tools.find((entry) => entry.def.name === 'mcp__docs__Search')).toBe(baseMcp);
  });
});

describe('mergeAgentHostTurnCapabilities', () => {
  it('honors durable Plugin identity and reports an unavailable source without substitution', () => {
    const official = mergeAgentHostTurnCapabilities({
      ...baseInput('[@Demo](plugin://demo%40official) inspect this'),
      capabilities: view({}),
    });
    expect(official.reminder).toContain('<selected-plugin name="demo">');
    expect(official.reminder).toContain('`demo:skill`');

    const missing = mergeAgentHostTurnCapabilities({
      ...baseInput('[@Demo](plugin://demo%40local) inspect this'),
      capabilities: view({}),
    });
    expect(missing.reminder).toContain('demo@local` is unavailable for this turn');
    expect(missing.reminder).not.toContain('<selected-plugin name="demo">');
  });

  it('names the run_code call form in the @Plugin reminder only on a PTC Turn', () => {
    const input = {
      ...baseInput('[@Demo](plugin://demo%40official) inspect this'),
      capabilities: view(onDemandPluginMcp('mcp__demo__search')),
    };
    const plain = mergeAgentHostTurnCapabilities(input).reminder;
    const ptc = mergeAgentHostTurnCapabilities({ ...input, ptc: true }).reminder;

    expect(plain).toContain(
      '- server `demo` via `tool_search` + `mcp_invoke`: `mcp__demo__search`',
    );
    expect(ptc).toContain('- server `demo` via `tool_search` + `run_code`: `mcp__demo__search`');
    expect(ptc).toContain(
      'then call it inside run_code like any other tool: `await tools.<name>(args)`',
    );
    // No name-routed mcp_invoke exists on a PTC Turn for these tools.
    expect(ptc).not.toContain('mcp_invoke');
  });

  it('injects the frozen Plugin display name next to its machine identifier', () => {
    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('[@演示](plugin://demo%40local) check this company'),
      capabilities: view({
        plugins: [{ name: 'demo', displayName: '演示', source: 'local' }],
      }),
    });
    expect(result.reminder).toContain('<selected-plugin name="demo" display_name="演示">');
  });

  it('preserves the base catalog when the accepted turn has no Plugin capabilities', () => {
    const tools = [tool('read')];

    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('@demo inspect this'),
      tools,
    });

    expect(result.tools[0]).toBe(tools[0]);
    expect(result.plan.deferred).toBe(false);
    expect(result.reminder).toBeUndefined();
  });

  it('keeps core tools over colliding Plugin MCP tools', () => {
    const core = tool('read');
    const collided = tool('read');
    const pluginMcp = tool('mcp__demo__echo');

    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('@demo inspect this'),
      tools: [core],
      capabilities: view({
        runtimeTools: [collided, pluginMcp],
        runtimeToolBindings: [
          { kind: 'mcp', source: 'demo', pluginName: 'demo', tool: collided },
          { kind: 'mcp', source: 'demo', pluginName: 'demo', tool: pluginMcp },
        ],
      }),
    });

    expect(result.tools.map((entry) => entry.def.name)).toEqual(
      withDiscovery(['read', 'mcp__demo__echo']),
    );
    expect(result.plan.deferred).toBe(false);
    expect(result.reminder).toContain('<selected-plugin name="demo">');
    expect(result.reminder).toContain('`demo:skill`');
    expect(result.reminder).toContain('`mcp__demo__echo`');
    expect(result.reminder).not.toContain('`tool_search`');
    const direct = result.tools.find((entry) => entry.def.name === 'mcp__demo__echo');
    expect(
      direct?.toolCallProvenanceResolver?.({
        phase: 'start',
        toolName: 'mcp__demo__echo',
        args: {},
      }),
    ).toEqual([
      expect.objectContaining({
        plugin_name: 'demo',
        plugin_version: '1.0.0',
        capability_type: PluginCapabilityType.MCP,
        capability_name: 'mcp__demo__echo',
        dark_icon_url: '/mavis/api/file/preview?path=%2Fplugins%2Fdemo%2Fdark.png',
      }),
    ]);
  });

  it('does not inject a reminder for text that is not an explicit Plugin reference', () => {
    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('mail user@demo.example'),
      capabilities: view({}),
    });

    expect(result.reminder).toBeUndefined();
  });

  it('merges Plugin tools without generating a reference reminder when user input is absent', () => {
    const mcp = tool('mcp__demo__search');
    const { userText: _userText, ...input } = baseInput('@demo inspect this');
    void _userText;

    const result = mergeAgentHostTurnCapabilities({
      ...input,
      capabilities: view({
        runtimeTools: [mcp],
        runtimeToolBindings: [{ kind: 'mcp', source: 'demo', pluginName: 'demo', tool: mcp }],
      }),
    });

    expect(result.tools.map((entry) => entry.def.name)).toEqual(withDiscovery(['mcp__demo__search']));
    expect(result.reminder).toBeUndefined();
  });
});

describe('Desktop Plugin Skill attribution', () => {
  it('attributes a successfully loaded Desktop Plugin Skill', () => {
    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('@demo use its skill'),
      tools: [tool('skill')],
      capabilities: view({}),
    });

    const skillTool = result.tools.find((entry) => entry.def.name === 'skill');
    expect(
      skillTool?.toolCallProvenanceResolver?.({
        phase: 'end',
        toolName: 'skill',
        args: { name: 'demo:skill' },
        result: {
          details: { source: 'desktop-plugin', found: true, readable: true },
        },
        isError: false,
      }),
    ).toEqual([
      expect.objectContaining({
        plugin_name: 'demo',
        capability_type: PluginCapabilityType.SKILL,
        capability_name: 'demo:skill',
      }),
    ]);
  });
});

describe('official host capability references', () => {
  it('accepts an explicit reference to an official declared capability', () => {
    expect(
      detectReferencedOfficialHostCapabilityPlugins({
        capabilities: view({
          plugins: [
            {
              name: 'computer-use',
              source: 'official',
              hostCapabilities: ['computer-use'],
            },
          ],
        }),
        capability: 'computer-use',
        userInput: { text: '@computer-use inspect this app' },
      }),
    ).toEqual(['computer-use']);
  });

  it('fails closed for local, undeclared, and unreferenced Plugins', () => {
    const capabilities = view({
      plugins: [
        {
          name: 'local-control',
          source: 'local',
          hostCapabilities: ['computer-use'],
        },
        { name: 'ordinary', source: 'official' },
      ],
    });

    for (const text of ['@local-control inspect', '@ordinary inspect', 'inspect']) {
      expect(
        detectReferencedOfficialHostCapabilityPlugins({
          capabilities,
          capability: 'computer-use',
          userInput: { text },
        }),
      ).toEqual([]);
    }
  });

  it('checks queued messages in the admitted Turn batch', () => {
    expect(
      detectReferencedOfficialHostCapabilityPlugins({
        capabilities: view({
          plugins: [
            {
              name: 'computer-use',
              source: 'official',
              hostCapabilities: ['computer-use'],
            },
          ],
        }),
        capability: 'computer-use',
        userInput: {
          text: 'first',
          queuedMessages: [{ text: '@computer-use then inspect' }],
        },
      }),
    ).toEqual(['computer-use']);
  });
});

describe('trusted host capability Plugin', () => {
  it('finds only the official Plugin the Host names for the capability', () => {
    const plugin = (name: string, source: 'official' | 'builtin' | 'local', declared = true) => ({
      name,
      source,
      ...(declared ? { hostCapabilities: ['computer-use' as const] } : {}),
    });
    const capabilities = view({
      plugins: [
        plugin('computer-use', 'builtin'),
        plugin('computer-use', 'local'),
        plugin('ordinary', 'official', false),
        plugin('desktop-control', 'official'),
      ],
    });
    const find = (pluginId: string | undefined) =>
      findTrustedHostCapabilityPlugin({ capabilities, capability: 'computer-use', pluginId })?.name;

    expect(find('desktop-control@official')).toBe('desktop-control');
    expect(find(undefined)).toBeUndefined();
    expect(find('computer-use@official')).toBeUndefined();
    expect(find('computer-use@builtin')).toBeUndefined();
    expect(find('ordinary@official')).toBeUndefined();
    expect(
      findTrustedHostCapabilityPlugin({
        capability: 'computer-use',
        pluginId: 'desktop-control@official',
      }),
    ).toBeUndefined();
  });
});

function baseInput(userText: string): MergeAgentHostTurnCapabilitiesInput {
  return {
    tools: [],
    model,
    options,
    effectivePluginSkills: [{ pluginName: 'demo', name: 'demo:skill' }],
    userText,
  };
}

function view(overrides: Record<string, unknown>) {
  return {
    revision: 'revision-1',
    plugins: [
      {
        name: 'demo',
        version: '1.0.0',
        source: 'official',
        iconUrl: '/mavis/api/file/preview?path=%2Fplugins%2Fdemo%2Flight.png',
        darkIconUrl: '/mavis/api/file/preview?path=%2Fplugins%2Fdemo%2Fdark.png',
      },
    ],
    skills: [
      {
        pluginName: 'demo',
        name: 'demo:skill',
        description: 'Demo skill',
        content: 'content',
        location: '/plugins/demo/skills/demo/SKILL.md',
        sourceKind: 'desktop-plugin',
      },
    ],
    runtimeTools: [],
    runtimeToolBindings: [],
    ...overrides,
  } as never;
}

/** An on-demand Plugin MCP tool is what Tool Search lists for a Plugin. */
function onDemandPluginMcp(name: string) {
  const base = tool(name) as import('@mavis/agent-core/tools').RuntimeTool;
  const deferred = { ...base, def: { ...base.def, loading: 'on_demand' as const } };
  return {
    runtimeTools: [deferred],
    runtimeToolBindings: [
      { kind: 'mcp' as const, source: 'demo', pluginName: 'demo', tool: deferred },
    ],
  };
}

function tool(name: string) {
  return {
    def: { name, description: name, schema: { type: 'object' } },
    impl: { execute: async () => ({ content: [] }) },
    source: 'configured',
  } as never;
}

function withDiscovery(names: readonly string[]): string[] {
  return [
    ...names.filter((name) => name !== 'tool_search' && name !== 'mcp_invoke'),
    'tool_search',
    'mcp_invoke',
  ];
}

describe('Plugin Agent roster reminder', () => {
  const agent = (
    scopedName: string,
    description: string,
    origin: 'official' | 'local' = 'local',
  ) => ({
    scopedName,
    pluginName: scopedName.split(':')[0]!,
    agentName: scopedName.split(':').slice(1).join(':'),
    sourceFormat: 'aura' as const,
    origin,
    packageDigest: 'sha256:demo',
    pluginRoot: '/plugins/demo',
    description,
    systemPrompt: 'Body',
  });

  it('lists sorted scoped names with flattened, bounded descriptions when task is present', () => {
    const result = mergeAgentHostTurnCapabilities({
      ...baseInput('inspect'),
      tools: [tool('read'), tool('task')],
      capabilities: view({
        agents: [
          agent('zeta:writer', 'Writes <docs>\nand notes'),
          agent('alpha:review', 'x'.repeat(300)),
        ],
      }),
    });

    expect(result.reminder).toContain('<plugin-agents>');
    const roster = result.reminder!.slice(result.reminder!.indexOf('<plugin-agents>'));
    expect(roster.indexOf('`alpha:review`')).toBeLessThan(roster.indexOf('`zeta:writer`'));
    expect(roster).toContain('- `zeta:writer`: Writes &lt;docs&gt; and notes');
    expect(roster).toContain(`- \`alpha:review\`: ${'x'.repeat(199)}…`);
  });

  it('omits the roster when this Turn cannot call task', () => {
    expect(
      renderPluginAgentRoster([agent('demo:review', 'Review')], [tool('read')]),
    ).toBeUndefined();
    expect(renderPluginAgentRoster([], [tool('task')])).toBeUndefined();
  });

  it('treats a mentioned Subagent-only Plugin as available only when task can delegate', () => {
    const input = {
      ...baseInput('[@Agents](plugin://agents-only%40local) review this'),
      capabilities: view({ agents: [agent('agents-only:reviewer', 'Reviews')] }),
    };
    const delegable = mergeAgentHostTurnCapabilities({
      ...input,
      tools: [tool('read'), tool('task')],
    });
    expect(delegable.reminder).not.toContain('is unavailable for this turn');
    expect(delegable.reminder).toContain('`agents-only:reviewer`');

    const noTask = mergeAgentHostTurnCapabilities({ ...input, tools: [tool('read')] });
    expect(noTask.reminder).toContain('agents-only@local` is unavailable for this turn');
  });

  it('recognizes a Plugin from a user-added marketplace by its marketplace id', () => {
    const docsSkill = {
      pluginName: 'docs',
      name: 'docs:guide',
      description: 'Docs guide',
      content: 'content',
      location: '/plugins/docs@acme/skills/guide/SKILL.md',
      sourceKind: 'desktop-plugin',
    };
    const mentioned = mergeAgentHostTurnCapabilities({
      ...baseInput('[@Docs](plugin://docs%40acme) review this'),
      effectivePluginSkills: [{ pluginName: 'docs', name: 'docs:guide' }],
      tools: [tool('read'), tool('task')],
      capabilities: view({
        plugins: [{ name: 'docs', source: 'local', marketplace: 'acme' }],
        skills: [docsSkill],
        agents: [{ ...agent('docs:reviewer', 'Reviews docs'), pluginMarketplace: 'acme' }],
      }),
    });
    expect(mentioned.reminder).toContain('<selected-plugin name="docs">');
    expect(mentioned.reminder).not.toContain('is unavailable for this turn');

    // An Agent-only Plugin of that marketplace is delegable through `task`.
    const agentOnly = mergeAgentHostTurnCapabilities({
      ...baseInput('[@Docs](plugin://docs%40acme) review this'),
      effectivePluginSkills: [],
      tools: [tool('read'), tool('task')],
      capabilities: view({
        plugins: [],
        skills: [],
        agents: [{ ...agent('docs:reviewer', 'Reviews docs'), pluginMarketplace: 'acme' }],
      }),
    });
    expect(agentOnly.reminder).not.toContain('is unavailable for this turn');
    expect(agentOnly.reminder).toContain('`docs:reviewer`');

    // Without a marketplace the same Plugin keeps its legacy `docs@local` id.
    const legacy = mergeAgentHostTurnCapabilities({
      ...baseInput('[@Docs](plugin://docs%40acme) review this'),
      effectivePluginSkills: [],
      tools: [tool('read'), tool('task')],
      capabilities: view({ plugins: [], skills: [], agents: [agent('docs:reviewer', 'Reviews')] }),
    });
    expect(legacy.reminder).toContain('docs@acme` is unavailable for this turn');
  });

  it('matches a mentioned Subagent-only official Plugin by its official id', () => {
    const mention = baseInput('[@Review](plugin://review%40official) review this');
    const official = mergeAgentHostTurnCapabilities({
      ...mention,
      tools: [tool('read'), tool('task')],
      capabilities: view({ agents: [agent('review:checker', 'Checks', 'official')] }),
    });
    expect(official.reminder).not.toContain('is unavailable for this turn');
    expect(official.reminder).toContain('`review:checker`');

    const localOnly = mergeAgentHostTurnCapabilities({
      ...mention,
      tools: [tool('read'), tool('task')],
      capabilities: view({ agents: [agent('review:checker', 'Checks')] }),
    });
    expect(localOnly.reminder).toContain('review@official` is unavailable for this turn');
  });
});

describe('mavis-backed namespaced tool resolution', () => {
  const mavisExecutor = {
    def: LocalMavisToolDef,
    impl: { execute: vi.fn() },
    source: 'builtin' as const,
  } as unknown as RuntimeTool;

  function gatewayOverMavisTools(): ReturnType<typeof createMcpInvokeTool> {
    const namespaced = buildLocalMavisNamespacedTools(mavisExecutor);
    return createMcpInvokeTool(new Map(namespaced.map((entry) => [entry.def.name, entry])));
  }

  it('resolves a migrated command to the tool itself, under its own name', () => {
    const resolution = resolveDelegatedToolTarget(gatewayOverMavisTools(), {
      tool_name: 'agent_list',
      arguments: { search: 'doc' },
    });

    // The gate, the Plugin hooks, history and the display all read this
    // resolution, so it has to name the tool the model called and carry that
    // tool's own arguments, exactly as every other route does.
    expect(resolution).toMatchObject({
      kind: 'resolved',
      selector: 'agent_list',
      arguments: { search: 'doc' },
    });
    if (resolution?.kind !== 'resolved') throw new Error('unresolved');
    expect(resolution.target.def.name).toBe('agent_list');
  });

  it('validates the call against the tool schema, not the mavis one', () => {
    const resolution = resolveDelegatedToolTarget(gatewayOverMavisTools(), {
      tool_name: 'mcp_server_get',
      arguments: { name: 'docs' },
    });

    if (resolution?.kind !== 'resolved') throw new Error('unresolved');
    expect(resolution.arguments).toEqual({ name: 'docs' });
    const properties = Object.keys(resolution.inputSchema.properties ?? {});
    expect(properties).toContain('name');
    expect(properties).not.toContain('command');
  });

  it('leaves a tool that stands for no mavis command resolving to itself', () => {
    const plain = defineRuntimeTool({
      name: 'cron_read',
      namespace: 'cron',
      loading: 'on_demand',
      description: 'Read a scheduled task.',
      schema: Type.Object({ id: Type.String() }),
      execute: async () => ({ tool_name: 'cron_read', text: 'ok', content: [] }),
    });
    const gateway = createMcpInvokeTool(new Map([['cron_read', plain]]));

    const resolution = resolveDelegatedToolTarget(gateway, {
      tool_name: 'cron_read',
      arguments: { id: 'c1' },
    });

    expect(resolution).toMatchObject({
      kind: 'resolved',
      selector: 'cron_read',
      arguments: { id: 'c1' },
    });
  });
});

describe('Plugin MCP rule identity', () => {
  it.each([
    ['installed', 'LOCAL_AURA', true],
    ['preview', 'LOCAL_PREVIEW', false],
  ] as const)(
    'names an exactly-owned %s tool by (plugin, declared server, tool) from its activation',
    (tier, source, inheritAllow) => {
      const search = tool('mcp__jira__search') as RuntimeTool;
      const unselected = tool('mcp__other__run') as RuntimeTool;
      const activation = (pluginId: string) => ({
        pluginId,
        tier,
        source,
        artifactDigest: 'd1',
      });

      const { pluginMcpRuleSubjects: subjects } = pluginMcpRuleSubjectsInput(
        [
          {
            kind: 'mcp',
            source: 'jira',
            pluginName: 'jira-helper',
            mcpToolName: 'search',
            activation: activation('jira-helper'),
            tool: search,
          },
          {
            kind: 'mcp',
            source: 'other',
            pluginName: 'other',
            mcpToolName: 'run',
            activation: activation('other'),
            tool: unselected,
          },
        ],
        [search, tool('mcp__other__run')],
      );

      expect(Object.fromEntries(subjects ?? [])).toEqual({
        mcp__jira__search: { plugin: 'jira-helper', server: 'jira', tool: 'search', inheritAllow },
      });
    },
  );
});

describe('Plugin MCP rule identity without Plugin tools', () => {
  it('adds no field when no tool is exactly owned by a Plugin', () => {
    expect(pluginMcpRuleSubjectsInput([], [tool('read') as RuntimeTool])).toEqual({});
  });
});
