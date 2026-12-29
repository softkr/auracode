import { describe, expect, it } from 'vitest';

import type { LocalConversationRuntimeConfig } from '../contracts.js';
import {
  AgentModelSelectionError,
  type AgentModelSelectionInput,
  resolveEffectiveAgentModelSelection,
  previewAgentModelSelection,
  resolveBuiltinAgentModelGroup,
  resolveAgentModelSelection,
} from './agent-model-selection.js';

const config: LocalConversationRuntimeConfig = {
  dataDir: '/data',
  defaultModel: 'runtime/default',
  provider: {
    runtime: {
      models: {
        default: {
          limit: { context: 128_000, output: 8_192 },
          thinking: { effortOptions: ['low', 'medium', 'high'] },
        },
      },
    },
    parent: {
      models: {
        inherited: {
          limit: { context: 64_000, output: 4_096 },
          thinking: { effortOptions: ['low', 'high'] },
        },
      },
    },
    target: {
      models: {
        replacement: {
          limit: { context: 32_000, output: 2_048 },
          thinking: { effortOptions: ['minimal', 'medium'] },
        },
      },
    },
  },
};

describe('resolveAgentModelSelection', () => {
  it('keeps the editor preview available after model removal while session capture still rejects it', () => {
    const input = {
      config,
      sources: [{ source: 'agent', selection: { model: 'target/deleted' }, requireCatalog: true }],
    };
    expect(previewAgentModelSelection(input)).toBeUndefined();
    expect(() => resolveEffectiveAgentModelSelection(input)).toThrow(AgentModelSelectionError);
    expect(input.sources[0]?.selection.model).toBe('target/deleted');
  });

  it('captures the runtime default parameters and catalog limits for a task', () => {
    const catalog: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: 'custom_provider:acme/acme-large',
      defaultModelThinking: { effort: 'max' },
      defaultModelContextWindow: 1_000_000,
      custom_provider: {
        acme: {
          models: {
            'acme-large': {
              limit: { context: 512_000, output: 128_000 },
              contextWindowOptions: [512_000, 1_000_000],
              thinking_config: { mode: 'forced_on' },
              thinking: { effortOptions: ['low', 'high', 'max'], defaultEffort: 'high' },
            },
          },
        },
      },
    };
    const model = 'custom_provider:acme/acme-large';
    const capture = (selection?: { model: string; effort?: string; contextWindow?: number }) =>
      resolveAgentModelSelection({
        config: catalog,
        sources: selection ? [{ source: 'task', selection }] : [],
      });
    expect(capture()).toMatchObject({ effort: 'max', contextWindow: 1_000_000 });
    expect(capture({ model })).toMatchObject({ contextWindow: 512_000 });
    expect(capture({ model })).not.toHaveProperty('effort');
    expect(capture({ model, effort: 'max', contextWindow: 1_000_000 })).toMatchObject({
      effort: 'max',
      contextWindow: 1_000_000,
      diagnostics: [],
    });
    expect(() => capture({ model, effort: 'off' })).toThrow();
    expect(capture({ model, contextWindow: 2_147_483_648 })).toMatchObject({
      contextWindow: 1_000_000,
      diagnostics: [expect.objectContaining({ code: 'context_window_clamped' })],
    });
  });

  it('captures the first configured model when the default provider is gone', () => {
    const staleConfig: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: 'custom_provider:removed/retired',
      provider: {},
      custom_provider: {
        acme: { models: { 'acme-large': { limit: { context: 512_000, output: 128_000 } } } },
      },
    };
    expect(resolveEffectiveAgentModelSelection({ config: staleConfig, sources: [] })).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      contextWindow: 512_000,
    });
    expect(staleConfig.defaultModel).toBe('custom_provider:removed/retired');
    expect(
      resolveAgentModelSelection({
        config: { ...staleConfig, provider: config.provider },
        sources: [{ source: 'explicit', selection: { model: 'target/replacement' } }],
      }),
    ).toMatchObject({ providerId: 'target', modelId: 'replacement' });
  });

  registerContextTierSelectionTests();
  registerCatalogSelectionValidationTests();
  registerCustomProviderPrefixFallbackTests();
  registerAgentModelInputValidationTests();
  registerExplicitParentSelectionTest();
  registerThinkingModeSelectionTests();
  registerExplicitEffortTests();
  registerBuiltinAgentGroupTests();
  registerResolverBoundaryCoverageTest();
});

describe('runtime default parameter sanitization', () => {
  it('drops unsupported defaultModelContextWindow and effort and preserves an explicit off', () => {
    const staleDefault: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: 'custom_provider:acme/acme-large',
      defaultModelContextWindow: 1_500_000,
      defaultModelThinking: { effort: 'removed-gear' },
      custom_provider: {
        acme: {
          models: {
            'acme-large': {
              limit: { context: 400_000, output: 128_000 },
              contextWindowOptions: [400_000, 1_000_000],
              thinking: { effortOptions: ['default', 'low', 'high'], defaultEffort: 'default' },
            },
          },
        },
      },
    };
    expect(
      resolveEffectiveAgentModelSelection({ config: staleDefault, sources: [] }),
    ).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      contextWindow: 400_000,
      effort: 'default',
    });

    const byokOffDefault: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: 'custom_provider:work/thinker',
      defaultModelContextWindow: 450_000,
      defaultModelThinking: { effort: 'off' },
      custom_provider: {
        work: {
          models: {
            thinker: {
              limit: { context: 512_000, output: 16_000 },
              contextWindowOptions: [512_000],
              thinking: { effortOptions: ['low', 'medium', 'high'] },
            },
          },
        },
      },
    };
    expect(
      resolveEffectiveAgentModelSelection({ config: byokOffDefault, sources: [] }),
    ).toMatchObject({
      providerId: 'custom_provider:work',
      modelId: 'thinker',
      contextWindow: 450_000,
      effort: 'off',
    });
  });
});

// 강도를 명시해야 하는 단계(모델을 바꾼 task). 모델에 선택 가능한 강도가 있는데 지정하지 않으면 기본값을 대신 고르지 않고 오류를 낸다.
function registerExplicitEffortTests(): void {
  const select = (selection: AgentModelSelectionInput, runtimeConfig = config) =>
    resolveAgentModelSelection({
      config: runtimeConfig,
      sources: [
        {
          source: 'task-model-override',
          selection,
          requireCatalog: true,
          requireExplicitEffort: true,
        },
      ],
    });

  it('requires an explicit effort when the model offers effort levels', () => {
    expect(thrownBy(() => select({ model: 'target/replacement' }))).toMatchObject({
      code: 'MODEL_EFFORT_REQUIRED',
      message: expect.stringContaining(
        'target/replacement from task-model-override requires an explicit thinking effort: minimal, medium.',
      ),
    });
  });

  it('keeps an explicit effort and still rejects an unsupported one', () => {
    expect(select({ model: 'target/replacement', effort: 'medium' })).toMatchObject({
      providerId: 'target',
      modelId: 'replacement',
      effort: 'medium',
    });
    expect(thrownBy(() => select({ model: 'target/replacement', effort: 'high' }))).toMatchObject({
      code: 'MODEL_EFFORT_UNSUPPORTED',
    });
  });

  it('lets a model without selectable efforts run without an effort', () => {
    const runtimeConfig: LocalConversationRuntimeConfig = {
      ...config,
      provider: {
        ...config.provider,
        plain: {
          models: {
            chat: { limit: { context: 8_000, output: 1_000 } },
            toggle: {
              limit: { context: 8_000, output: 1_000 },
              thinking_config: { mode: 'switchable', default_value: 'true' },
            },
            quiet: {
              limit: { context: 8_000, output: 1_000 },
              thinking_config: { mode: 'forced_off' },
              thinking: { effortOptions: ['low', 'high'] },
            },
          },
        },
      },
    };
    expect(select({ model: 'plain/chat' }, runtimeConfig)).not.toHaveProperty('effort');
    expect(select({ model: 'plain/toggle' }, runtimeConfig)).not.toHaveProperty('effort');
    expect(select({ model: 'plain/quiet' }, runtimeConfig)).toMatchObject({ effort: 'off' });
  });

  it('leaves sources without the requirement on their existing defaults', () => {
    expect(
      resolveAgentModelSelection({
        config,
        sources: [{ source: 'agent-config', selection: { model: 'target/replacement' } }],
      }),
    ).toMatchObject({ effort: 'medium' });
  });
}

function thrownBy(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

function registerContextTierSelectionTests(): void {
  registerContextTierCeilingTests();
  registerContextTierInheritanceTests();
}

function registerContextTierCeilingTests(): void {
  it('separates the default context tier from its maximum', () => {
    const runtimeConfig: LocalConversationRuntimeConfig = {
      ...config,
      custom_provider: {
        acme: {
          models: {
            'acme-large': {
              limit: { context: 512_000, output: 128_000 },
              contextWindowOptions: [512_000, 1_000_000],
            },
          },
        },
      },
    };
    const select = (contextWindow?: number, maxOutputTokens?: number) =>
      resolveAgentModelSelection({
        config: runtimeConfig,
        sources: [
          {
            source: 'agent-config',
            selection: { model: 'custom_provider:acme/acme-large', contextWindow, maxOutputTokens },
          },
        ],
      });
    expect(select()).toMatchObject({ contextWindow: 512_000, diagnostics: [] });
    expect(select(512_000)).toMatchObject({ contextWindow: 512_000, diagnostics: [] });
    expect(select(1_000_000)).toMatchObject({ contextWindow: 1_000_000, diagnostics: [] });
    expect(select(2_000_000, 256_000)).toMatchObject({
      contextWindow: 1_000_000,
      maxOutputTokens: 128_000,
      diagnostics: [
        expect.objectContaining({ code: 'context_window_clamped', physicalLimit: 1_000_000 }),
        expect.objectContaining({ code: 'max_output_tokens_clamped', physicalLimit: 128_000 }),
      ],
    });
  });

  it.each([
    [[2_000_000, 128_000], 2_000_000],
    [[128_000, 256_000], 256_000],
    [undefined, 128_000],
    [[], 128_000],
    [[0, -1, NaN, Infinity, 1.5], 128_000],
  ] as const)('uses catalog Context options %j', (options, ceiling) => {
    const select = (contextWindow?: number) =>
      resolveAgentModelSelection({
        config: {
          ...config,
          custom_provider: {
            acme: {
              models: {
                'acme-large': {
                  limit: { context: 128_000 },
                  ...(options ? { contextWindowOptions: [...options] } : {}),
                },
              },
            },
          },
        },
        sources: [
          {
            source: 'agent-config',
            selection: { model: 'custom_provider:acme/acme-large', contextWindow },
          },
        ],
      });
    expect(select()).toMatchObject({ contextWindow: 128_000, diagnostics: [] });
    expect(select(ceiling)).toMatchObject({ contextWindow: ceiling, diagnostics: [] });
    expect(select(ceiling + 1)).toMatchObject({
      contextWindow: ceiling,
      diagnostics: [
        expect.objectContaining({ code: 'context_window_clamped', physicalLimit: ceiling }),
      ],
    });
  });

  it.each(['other', 'custom_provider:other'])(
    'retains the declared context ceiling on %s',
    (provider) => {
      const runtimeConfig: LocalConversationRuntimeConfig = {
        ...config,
        provider: { other: { models: { 'acme-large': { limit: { context: 512_000 } } } } },
        custom_provider: { other: { models: { 'acme-large': { limit: { context: 512_000 } } } } },
      };
      expect(
        resolveAgentModelSelection({
          config: runtimeConfig,
          sources: [
            {
              source: 'agent-config',
              selection: { model: `${provider}/acme-large`, contextWindow: 1_000_000 },
            },
          ],
        }),
      ).toMatchObject({
        contextWindow: 512_000,
        diagnostics: [
          expect.objectContaining({ code: 'context_window_clamped', physicalLimit: 512_000 }),
        ],
      });
    },
  );
}

function registerContextTierInheritanceTests(): void {
  it('resets inherited effort and limits when a higher-priority source changes model', () => {
    expect(
      resolveAgentModelSelection({
        config,
        sources: [
          { source: 'task-target', selection: { model: 'target/replacement' } },
          {
            source: 'task-parent',
            selection: {
              model: 'parent/inherited',
              effort: 'high',
              contextWindow: 60_000,
              maxOutputTokens: 4_000,
            },
          },
        ],
      }),
    ).toEqual({
      providerId: 'target',
      modelId: 'replacement',
      source: 'task-target',
      effort: 'medium',
      contextWindow: 32_000,
      maxOutputTokens: 2_048,
      diagnostics: [],
    });
  });

  it('lets a higher-priority source without a model narrow the inherited full group', () => {
    expect(
      resolveAgentModelSelection({
        config,
        sources: [
          {
            source: 'task-target',
            selection: { effort: 'low', contextWindow: 16_000, maxOutputTokens: 1_000 },
          },
          {
            source: 'task-parent',
            selection: {
              model: 'parent/inherited',
              effort: 'high',
              contextWindow: 32_000,
              maxOutputTokens: 2_000,
            },
          },
        ],
      }),
    ).toEqual({
      providerId: 'parent',
      modelId: 'inherited',
      source: 'task-parent',
      effort: 'low',
      contextWindow: 16_000,
      maxOutputTokens: 1_000,
      diagnostics: [],
    });
  });

  it('inherits same-model parent parameters when inheritSameModelSource is set and resets when models differ', () => {
    const acmeConfig: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: 'custom_provider:acme/acme-large',
      defaultModelContextWindow: 1_000_000,
      defaultModelThinking: { effort: 'high' },
      custom_provider: {
        acme: {
          models: {
            'acme-large': {
              limit: { context: 400_000, output: 128_000 },
              contextWindowOptions: [400_000, 1_000_000],
              thinking: {
                effortOptions: ['low', 'medium', 'high', 'xhigh', 'max'],
                defaultEffort: 'max',
              },
            },
            'acme-small': {
              limit: { context: 512_000, output: 128_000 },
              contextWindowOptions: [512_000, 1_000_000],
              thinking: { effortOptions: ['low', 'high'], defaultEffort: 'low' },
            },
          },
        },
      },
    };
    const parentSource = {
      source: 'task-parent-session',
      selection: {
        model: 'custom_provider:acme/acme-large',
        effort: 'high',
        contextWindow: 1_000_000,
      },
    };

    expect(
      resolveAgentModelSelection({
        config: acmeConfig,
        sources: [
          {
            source: 'task-target-agent',
            selection: { model: 'custom_provider:acme/acme-large' },
            inheritSameModelSource: true,
          },
          parentSource,
        ],
      }),
    ).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      source: 'task-target-agent',
      inheritedSource: 'task-parent-session',
      effort: 'high',
      contextWindow: 1_000_000,
    });

    expect(
      resolveAgentModelSelection({
        config: acmeConfig,
        sources: [
          { source: 'task-model-override', selection: { effort: 'low' } },
          {
            source: 'task-target-agent',
            selection: { model: 'custom_provider:acme/acme-large', effort: 'medium', contextWindow: 400_000 },
            inheritSameModelSource: true,
          },
          parentSource,
        ],
      }),
    ).toMatchObject({
      effort: 'low',
      contextWindow: 400_000,
    });

    // Does not skip over a different parent model to inherit from runtime-default.
    expect(
      resolveAgentModelSelection({
        config: acmeConfig,
        sources: [
          {
            source: 'task-target-agent',
            selection: { model: 'custom_provider:acme/acme-large' },
            inheritSameModelSource: true,
          },
          {
            source: 'task-parent-session',
            selection: {
              model: 'custom_provider:acme/acme-small',
              effort: 'low',
              contextWindow: 1_000_000,
            },
          },
        ],
      }),
    ).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      effort: 'max',
      contextWindow: 400_000,
    });
  });
}

function registerCatalogSelectionValidationTests(): void {
  it('clamps Agent limits to the physical catalog caps and returns diagnostics', () => {
    const result = resolveAgentModelSelection({
      config,
      sources: [
        {
          source: 'agent-config',
          selection: {
            model: 'target/replacement',
            contextWindow: 64_000,
            maxOutputTokens: 4_096,
          },
        },
      ],
    });

    expect(result.contextWindow).toBe(32_000);
    expect(result.maxOutputTokens).toBe(2_048);
    expect(result.diagnostics).toEqual([
      {
        code: 'context_window_clamped',
        source: 'agent-config',
        requested: 64_000,
        effective: 32_000,
        physicalLimit: 32_000,
      },
      {
        code: 'max_output_tokens_clamped',
        source: 'agent-config',
        requested: 4_096,
        effective: 2_048,
        physicalLimit: 2_048,
      },
    ]);
  });

  it('fails closed for an effort the selected model does not support', () => {
    let thrown: unknown;
    try {
      resolveAgentModelSelection({
        config,
        sources: [
          {
            source: 'agent-config',
            selection: { model: 'target/replacement', effort: 'high' },
          },
        ],
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({
      name: 'AgentModelSelectionError',
      code: 'MODEL_EFFORT_UNSUPPORTED',
    } satisfies Partial<AgentModelSelectionError>);
  });

  it.each([
    ['missing/model', 'MODEL_SELECTION_INVALID'],
    ['target/disabled', 'MODEL_SELECTION_INVALID'],
  ] as const)('fails closed for a catalog-gated %s group', (model, code) => {
    const targetModels = config.provider.target?.models ?? {};
    const gatedConfig: LocalConversationRuntimeConfig = {
      ...config,
      provider: {
        ...config.provider,
        target: {
          models: {
            ...targetModels,
            disabled: { enabled: false },
          },
        },
      },
    };
    let thrown: unknown;
    try {
      resolveAgentModelSelection({
        config: gatedConfig,
        sources: [{ source: 'agent-config', selection: { model }, requireCatalog: true }],
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ name: 'AgentModelSelectionError', code });
  });
}

function registerExplicitParentSelectionTest(): void {
  it('keeps an explicit parent selection above the current Agent selection', () => {
    const result = resolveAgentModelSelection({
      config,
      sources: [
        {
          source: 'explicit-selection',
          selection: { model: 'parent/inherited', effort: 'high' },
        },
        {
          source: 'agent-config',
          selection: { model: 'target/replacement', effort: 'minimal' },
        },
      ],
    });

    expect(result).toMatchObject({
      providerId: 'parent',
      modelId: 'inherited',
      source: 'explicit-selection',
      effort: 'high',
    });
  });
}

function registerResolverBoundaryCoverageTest(): void {
  it('handles valid missing-default, disabled-thinking, and unbounded-limit groups', () => {
    const targetModels = config.provider.target?.models ?? {};
    const boundaryConfig: LocalConversationRuntimeConfig = {
      ...config,
      defaultModel: undefined,
      provider: {
        ...config.provider,
        target: {
          models: {
            ...targetModels,
            forcedNoLimits: { thinking_config: { mode: 'forced_on' } },
            noLimits: {},
          },
        },
      },
    };

    expect(
      resolveBuiltinAgentModelGroup({
        config: boundaryConfig,
        bundled: { model: 'target/forcedNoLimits' },
      }),
    ).toEqual({ model: 'target/forcedNoLimits' });
    expect(resolveBuiltinAgentModelGroup({ config: boundaryConfig })).toBeUndefined();
    expect(
      resolveAgentModelSelection({
        config,
        sources: [
          { source: 'agent-config', selection: { model: 'target/replacement', effort: 'off' } },
        ],
      }),
    ).toMatchObject({ effort: 'off' });
    expect(() =>
      resolveAgentModelSelection({
        config: boundaryConfig,
        sources: [
          { source: 'agent-config', selection: { model: 'target/noLimits', contextWindow: 1_024 } },
        ],
      }),
    ).toThrow('contextWindow from agent-config requires a catalog physical limit.');
  });
}

function registerBuiltinAgentGroupTests(): void {
  it('preserves a valid explicit previous Builtin model group', () => {
    expect(
      resolveBuiltinAgentModelGroup({
        config,
        previous: { model: 'target/replacement' },
      }),
    ).toMatchObject({ model: 'target/replacement', effort: 'off' });
  });

  it('inherits the conversation model without a valid explicit Builtin model group', () => {
    expect(resolveBuiltinAgentModelGroup({ config })).toBeUndefined();
    expect(
      resolveBuiltinAgentModelGroup({
        config,
        previous: {
          model: 'target/replacement',
          effort: 'high',
          contextWindow: 99_999,
          maxOutputTokens: 9_999,
        },
      }),
    ).toBeUndefined();
  });

  it('uses an explicit bundled group when the retained group is unavailable', () => {
    expect(
      resolveBuiltinAgentModelGroup({
        config,
        previous: { model: 'target/disabled' },
        bundled: { model: 'parent/inherited', contextWindow: 60_000 },
      }),
    ).toEqual({
      model: 'parent/inherited',
      effort: 'off',
      contextWindow: 60_000,
      maxOutputTokens: 4_096,
    });
  });
}

function registerCustomProviderPrefixFallbackTests(): void {
  it('recovers only Agent-profile bare keys from an exact custom-provider model', () => {
    const byokConfig: LocalConversationRuntimeConfig = {
      ...config,
      custom_provider: {
        gateway: {
          models: {
            model: { limit: { context: 48_000, output: 6_000 } },
          },
        },
      },
    };
    const selectFromAgentProfile = (model: string, candidateConfig = byokConfig) =>
      resolveAgentModelSelection({
        config: candidateConfig,
        sources: [
          {
            source: 'agent-profile',
            selection: { model },
            requireCatalog: true,
            allowCustomProviderPrefixFallback: true,
          },
        ],
      });

    expect(selectFromAgentProfile('gateway/model')).toMatchObject({
      providerId: 'custom_provider:gateway',
      modelId: 'model',
      contextWindow: 48_000,
      maxOutputTokens: 6_000,
    });
    expect(() => selectFromAgentProfile('Gateway/model')).toThrow('Model Gateway/model');
    expect(() => selectFromAgentProfile('gateway/MODEL')).toThrow('Model gateway/MODEL');
    expect(() => selectFromAgentProfile('custom_provider:gateway/MISSING')).toThrow(
      'Model custom_provider:gateway/MISSING',
    );

    expect(() =>
      selectFromAgentProfile('gateway/model', {
        ...byokConfig,
        provider: { ...byokConfig.provider, gateway: { models: {} } },
      }),
    ).toThrow('Model gateway/model');
    expect(() =>
      resolveAgentModelSelection({
        config: byokConfig,
        sources: [
          {
            source: 'explicit-selection',
            selection: { model: 'gateway/model' },
            requireCatalog: true,
          },
        ],
      }),
    ).toThrow('Model gateway/model');
  });

  it('resolves an Agent save whose catalog model id contains a slash', () => {
    const slashConfig: LocalConversationRuntimeConfig = {
      ...config,
      custom_provider: {
        loomy: { models: { 'acc-loomy/qwen-3.8-max': { limit: { context: 64_000 } } } },
      },
    };
    const save = (model: string) =>
      resolveEffectiveAgentModelSelection({
        config: slashConfig,
        sources: [
          {
            source: 'agent-config-save',
            selection: { model },
            requireCatalog: true,
            allowCustomProviderPrefixFallback: true,
            defaultMissingEffortOff: true,
          },
        ],
      });

    expect(save('custom_provider:loomy/acc-loomy/qwen-3.8-max')).toMatchObject({
      providerId: 'custom_provider:loomy',
      modelId: 'acc-loomy/qwen-3.8-max',
      contextWindow: 64_000,
    });
    expect(() => save('custom_provider:loomy/acc-loomy/missing')).toThrow(
      'Model custom_provider:loomy/acc-loomy/missing',
    );
  });
}

function registerAgentModelInputValidationTests(): void {
  it('fails closed when neither Agent nor Runtime supplies a model', () => {
    expect(() =>
      resolveAgentModelSelection({
        config: { ...config, defaultModel: undefined, provider: {} },
        sources: [{ source: 'agent-config', selection: { effort: 'low' } }],
      }),
    ).toThrow('No runtime or Agent model is configured.');
  });

  it('fails closed for a malformed Agent model key', () => {
    expect(() =>
      resolveAgentModelSelection({
        config,
        sources: [{ source: 'agent-config', selection: { model: 'malformed' } }],
      }),
    ).toThrow('Model selection from agent-config must use provider/model syntax.');
  });
}

function registerThinkingModeSelectionTests(): void {
  it('uses declared effort options instead of the reasoning flag', () => {
    const customModel = (model: Record<string, unknown>): LocalConversationRuntimeConfig => ({
      ...config,
      custom_provider: { gateway: { models: { 'acme-large': model } } },
    });
    const select = (runtimeConfig: LocalConversationRuntimeConfig, effort: string) =>
      resolveAgentModelSelection({
        config: runtimeConfig,
        sources: [
          {
            source: 'agent-config',
            selection: { model: 'custom_provider:gateway/acme-large', effort },
            requireCatalog: true,
          },
        ],
      });
    const declared = customModel({
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
      thinking: { effortOptions: ['off', 'on'] },
    });

    expect(select(declared, 'on')).toMatchObject({ effort: 'on' });
    expect(select(declared, 'off')).toMatchObject({ effort: 'off' });
    expect(() =>
      select(
        customModel({
          reasoning: true,
          thinking_config: { mode: 'switchable', default_value: 'true' },
        }),
        'on',
      ),
    ).toThrow('Thinking effort "on"');
    expect(() =>
      select(
        customModel({
          reasoning: true,
          thinking_config: { mode: 'switchable', default_value: 'true' },
          thinking: { effortOptions: ['low', 'medium', 'high'] },
        }),
        'on',
      ),
    ).toThrow('Thinking effort "on"');
  });

  it('fails closed for a model with no effort options', () => {
    const configWithoutEffortOptions: LocalConversationRuntimeConfig = {
      ...config,
      provider: {
        ...config.provider,
        target: { models: { plain: { limit: { context: 2_048, output: 512 } } } },
      },
    };
    expect(
      resolveAgentModelSelection({
        config: configWithoutEffortOptions,
        sources: [{ source: 'agent-config', selection: { model: 'target/plain' } }],
      }),
    ).not.toHaveProperty('effort');

    let thrown: unknown;
    try {
      resolveAgentModelSelection({
        config: configWithoutEffortOptions,
        sources: [{ source: 'agent-config', selection: { model: 'target/plain', effort: 'on' } }],
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: 'MODEL_EFFORT_UNSUPPORTED' });
  });

  it('preserves forced thinking modes ahead of an Agent default-off policy', () => {
    const forcedConfig: LocalConversationRuntimeConfig = {
      ...config,
      provider: {
        ...config.provider,
        target: {
          models: {
            forcedOn: {
              thinking_config: { mode: 'forced_on' },
              thinking: { effortOptions: ['low', 'medium', 'high'] },
            },
            forcedOff: {
              thinking_config: { mode: 'forced_off' },
              thinking: { effortOptions: ['low', 'medium', 'high'] },
            },
          },
        },
      },
    };
    const source = (model: string, effort?: string) => ({
      source: 'agent-config',
      selection: { model, ...(effort ? { effort } : {}) },
      defaultMissingEffortOff: true,
    });

    expect(
      resolveAgentModelSelection({
        config: forcedConfig,
        sources: [source('target/forcedOn')],
      }),
    ).not.toHaveProperty('effort');
    expect(
      resolveAgentModelSelection({
        config: forcedConfig,
        sources: [source('target/forcedOff')],
      }),
    ).toMatchObject({ effort: 'off' });
    expect(() =>
      resolveAgentModelSelection({
        config: forcedConfig,
        sources: [source('target/forcedOn', 'off')],
      }),
    ).toThrow('Thinking effort "off"');
  });
}
