import { ThinkingLevel } from '@mavis/protocol';
import { describe, expect, it } from 'vitest';

import type { LocalCustomProviderConfig, LocalRuntimeConfig } from '../contracts.js';
import { resolveThinkingLevel } from '../resolution/model-ref.js';
import {
  buildModelEntry,
  configuredProviderKind,
  cacheStatusView,
  customProviderKind,
  defaultThinkingVariant,
  enabledCustomProviders,
  listByokRuntimeModels,
  modelConfigForRef,
  normalizeModelThinkingConfig,
  normalizeSupportedVariants,
  routeModelEntries,
} from './list-models.js';

function config(overrides: Partial<LocalRuntimeConfig> = {}): LocalRuntimeConfig {
  return { dataDir: '/tmp/list-models-test', provider: {}, ...overrides };
}

describe('model catalog helpers', () => {
  it('classifies provider authentication modes', () => {
    expect(customProviderKind({ kind: 'oauth' })).toBe('oauth');
    expect(customProviderKind({ options: { authMode: 'oauth' } })).toBe('oauth');
    expect(customProviderKind({})).toBe('custom');

    expect(configuredProviderKind({ options: { authMode: 'oauth' } })).toBe('oauth');
    expect(configuredProviderKind({ options: { authMode: 'api-key' } })).toBe('api-key');
    expect(configuredProviderKind({})).toBe('api-key');
  });

  it('reads configured models and enabled custom providers', () => {
    const runtimeConfig = config({
      provider: { builtin: { models: { base: { name: 'Base' } } } },
      custom_provider: {
        work: { models: { custom: { name: 'Custom' } } },
        disabled: { enabled: false, models: { hidden: {} } },
      },
    });

    expect(modelConfigForRef(runtimeConfig, 'builtin', 'base')).toEqual({ name: 'Base' });
    expect(modelConfigForRef(runtimeConfig, 'custom_provider:work', 'custom')).toEqual({
      name: 'Custom',
    });
    expect(modelConfigForRef(runtimeConfig, 'custom_provider:missing', 'custom')).toBeUndefined();
    expect(enabledCustomProviders(config())).toEqual([]);
    expect(enabledCustomProviders(runtimeConfig).map(([key]) => key)).toEqual(['work']);
  });

  it('lists configured provider models that are enabled', () => {
    const runtimeConfig = config({
      provider: { acme: { models: { 'acme-large': {}, 'acme-off': { enabled: false } } } },
    });

    expect(
      routeModelEntries(runtimeConfig, 'acme', runtimeConfig.provider.acme ?? {}).map(
        ([modelId]) => modelId,
      ),
    ).toEqual(['acme-large']);
  });

  it('normalizes cached status, thinking modes, and variants', () => {
    expect(cacheStatusView(undefined)).toBeUndefined();
    expect(
      cacheStatusView({
        state: 'failed',
        last_tested_at: 1_750_000_000_000,
        last_error_code: 'unauthorized',
        last_error_message: 'Authentication failed',
      }),
    ).toEqual({
      state: 'failed',
      lastTestedAt: 1_750_000_000_000,
      lastErrorCode: 'unauthorized',
      lastErrorMessage: 'Authentication failed',
    });

    expect(normalizeModelThinkingConfig(null)).toBeUndefined();
    expect(normalizeModelThinkingConfig({ mode: 1 })).toBeUndefined();
    expect(normalizeModelThinkingConfig({ mode: 'unknown' })).toBeUndefined();
    expect(normalizeModelThinkingConfig({ mode: 'switchable', defaultValue: 'true' })).toEqual({
      mode: 'switchable',
      default_value: 'true',
    });
    expect(normalizeModelThinkingConfig({ mode: 'forced_on', default_value: 'true' })).toEqual({
      mode: 'forced_on',
    });

    expect(normalizeSupportedVariants(null)).toBeUndefined();
    expect(normalizeSupportedVariants({ disabled: { disabled: true } })).toBeUndefined();
    expect(
      normalizeSupportedVariants({
        thinking: {},
        'none-thinking': {},
        duplicate: {},
      }),
    ).toEqual(['thinking', '', 'duplicate']);
    expect(defaultThinkingVariant({ mode: 'forced_on' }, undefined)).toBe('thinking');
    expect(defaultThinkingVariant({ mode: 'forced_off' }, undefined)).toBe('');
    expect(defaultThinkingVariant({ mode: 'switchable', default_value: 'true' }, undefined)).toBe(
      'thinking',
    );
    expect(defaultThinkingVariant({ mode: 'switchable' }, 'none-thinking')).toBe('');
    expect(defaultThinkingVariant({ mode: 'hidden' }, undefined)).toBeUndefined();
  });
});

describe('model catalog entry helpers', () => {
  it.each([
    { contextWindowOptions: [512_000, 1_000_000], expectedOptions: [512_000, 1_000_000] },
    { contextWindowOptions: undefined, expectedOptions: undefined },
    { contextWindowOptions: [1_000_000], expectedOptions: undefined },
  ])(
    'keeps the default window with context options $contextWindowOptions',
    ({ contextWindowOptions, expectedOptions }) => {
      const entry = buildModelEntry({
        providerId: 'acme',
        modelId: 'configured',
        model: {
          limit: { context: 512_000 },
          contextWindowOptions,
          thinking: { defaultEffort: 'max' },
        },
        selected: false,
        providerSource: 'provider',
        providerKind: 'api-key',
        providerName: 'Acme',
      });
      expect(entry).toMatchObject({ contextLimit: 512_000, defaultContextLimit: 512_000 });
      expect(entry.contextWindowOptions).toEqual(expectedOptions);
      expect(entry.effortOptions).toBeUndefined();
    },
  );

  it('carries a delivered usage hint and omits it when the catalog has none', () => {
    const entry = (model: Parameters<typeof buildModelEntry>[0]['model']) =>
      buildModelEntry({
        providerId: 'acme',
        modelId: 'acme-large',
        model,
        selected: false,
        providerSource: 'provider',
        providerKind: 'api-key',
        providerName: 'Acme',
      });

    expect(entry({ name: 'Acme Large', hint: '用量翻倍' }).hint).toBe('用量翻倍');
    expect(entry({ name: 'Acme Large', hint: '  用量翻倍  ' }).hint).toBe('用量翻倍');
    expect(entry({ name: 'Acme Large' })).not.toHaveProperty('hint');
    expect(entry({ name: 'Acme Large', hint: '   ' })).not.toHaveProperty('hint');
  });

  it('builds rich and implicit model entries', () => {
    const rich = buildModelEntry({
      providerId: 'custom_provider:work',
      modelId: 'model-1',
      model: {
        name: 'Model 1',
        enabled: false,
        configuration_source: 'manual',
        limit: { context: 200_000, output: 32_000 },
        contextWindowOptions: [100_000, 200_000],
        modalities: { input: ['text', 'image'], output: ['text'] },
        thinking: { effortOptions: ['low', 'high'], defaultEffort: 'high' },
        thinking_config: { mode: 'switchable', default_value: 'false' },
        variants: { thinking: {}, 'none-thinking': {} },
      },
      selected: true,
      selectionVariant: 'thinking',
      hasSelectionVariant: true,
      providerSource: 'custom_provider',
      providerKind: 'custom',
      providerName: 'Work',
      status: { state: 'available', last_tested_at: 1_750_000_000_000 },
    });
    expect(rich).toMatchObject({
      displayName: 'Model 1',
      enabled: false,
      configurationSource: 'manual',
      contextLimit: 200_000,
      contextWindowOptions: [100_000, 200_000],
      maxOutputTokens: 32_000,
      modalities: { input: ['text', 'image'], output: ['text'] },
      effortOptions: ['low', 'high'],
      defaultEffort: 'high',
      supportedVariants: ['thinking', ''],
      variant: 'thinking',
      status: { state: 'available', lastTestedAt: 1_750_000_000_000 },
    });

    expect(
      buildModelEntry({
        providerId: 'custom_provider:work',
        modelId: 'historical',
        model: {},
        selected: true,
        selectionVariant: null,
        hasSelectionVariant: true,
        providerSource: 'custom_provider',
        providerKind: 'custom',
        providerName: 'Work',
        implicitCustomProviderThinking: true,
      }),
    ).toMatchObject({
      displayName: 'historical',
      thinkingConfig: { mode: 'switchable', default_value: 'false' },
    });

    expect(
      buildModelEntry({
        providerId: 'custom_provider:work',
        modelId: 'new',
        model: {
          reasoning: true,
          thinking_config: { mode: 'switchable', default_value: 'true' },
        },
        selected: true,
        providerSource: 'custom_provider',
        providerKind: 'custom',
        providerName: 'Work',
        implicitCustomProviderThinking: true,
      }),
    ).toMatchObject({
      displayName: 'new',
      thinkingConfig: { mode: 'switchable', default_value: 'true' },
      variant: 'thinking',
    });

    const effortOnly = buildModelEntry({
      providerId: 'custom_provider:work',
      modelId: 'effort-only',
      model: { thinking: { effortOptions: ['none', 'high'] } },
      selected: false,
      providerSource: 'custom_provider',
      providerKind: 'custom',
      providerName: 'Work',
    });
    expect(effortOnly).toMatchObject({
      displayName: 'effort-only',
      effortOptions: ['none', 'high'],
      defaultEffort: 'high',
      thinkingConfig: { mode: 'forced_on' },
    });
  });
});

describe('switchable thinking default', () => {
  it.each([
    { defaultVariant: 'thinking', defaultValue: 'false' },
    { defaultVariant: 'none-thinking', defaultValue: 'true' },
  ])(
    'reports the default the resolver runs when defaultVariant is $defaultVariant and default_value is $defaultValue',
    ({ defaultVariant, defaultValue }) => {
      const model: Parameters<typeof buildModelEntry>[0]['model'] = {
        defaultVariant,
        thinking_config: { mode: 'switchable', default_value: defaultValue },
      };
      const entry = buildModelEntry({
        providerId: 'acme',
        modelId: 'switchable',
        model,
        // The main model chose the opposite state; the reported default stays the model's own.
        selected: true,
        selectionVariant: defaultVariant === 'thinking' ? '' : 'thinking',
        hasSelectionVariant: true,
        providerSource: 'provider',
        providerKind: 'api-key',
        providerName: 'Acme',
      });
      // A request without a variant (the advisor's) runs at this default.
      const resolverThinks = resolveThinkingLevel(model, undefined) !== ThinkingLevel.OFF;
      expect(entry.thinkingConfig).toEqual({
        mode: 'switchable',
        default_value: resolverThinks ? 'true' : 'false',
      });
    },
  );

  it.each([
    { reasoning: true, defaultVariant: 'none-thinking' },
    { reasoning: undefined, defaultVariant: 'thinking' },
  ])(
    'keeps the reasoning default of an implicit custom provider switch with defaultVariant $defaultVariant',
    ({ reasoning, defaultVariant }) => {
      const model: Parameters<typeof buildModelEntry>[0]['model'] = {
        defaultVariant,
        ...(reasoning !== undefined ? { reasoning } : {}),
      };
      const entry = buildModelEntry({
        providerId: 'custom_provider:work',
        modelId: 'implicit',
        model,
        selected: false,
        providerSource: 'custom_provider',
        providerKind: 'custom',
        providerName: 'Work',
        implicitCustomProviderThinking: true,
      });
      // Without a configured mode the resolver reads `reasoning` only, not `defaultVariant`.
      const resolverThinks = resolveThinkingLevel(model, undefined, true) !== ThinkingLevel.OFF;
      expect(entry.thinkingConfig).toEqual({
        mode: 'switchable',
        default_value: resolverThinks ? 'true' : 'false',
      });
    },
  );
});

describe('model catalog capability and selection helpers', () => {
  it('exposes Kimi K3 low/high/max effort options in the model roster', () => {
    const entry = buildModelEntry({
      providerId: 'custom_provider:moonshotai',
      modelId: 'kimi-k3',
      model: {
        name: 'Kimi K3',
        reasoning: true,
        thinking: { effortOptions: ['low', 'high', 'max'] },
      },
      selected: false,
      providerSource: 'custom_provider',
      providerKind: 'custom',
      providerName: 'Moonshot AI',
    });

    expect(entry).toMatchObject({
      modelId: 'kimi-k3',
      displayName: 'Kimi K3',
      effortOptions: ['low', 'high', 'max'],
      defaultEffort: 'high',
      thinkingConfig: { mode: 'forced_on' },
    });
    expect(
      buildModelEntry({
        providerId: 'custom_provider:work',
        modelId: 'gemini-4-carbon',
        model: { reasoning: true, thinking: { effortOptions: ['high', 'medium', 'low'] } },
        selected: true,
        providerSource: 'custom_provider',
        providerKind: 'custom',
        providerName: 'Work',
      }),
    ).toMatchObject({
      modelId: 'gemini-4-carbon',
      effortOptions: ['low', 'medium', 'high'],
    });
  });

  it('lists only enabled models and applies selection defaults', () => {
    const providerWithoutModels: LocalCustomProviderConfig = {};
    const work: LocalCustomProviderConfig = {
      options: { authMode: 'oauth' },
      models: {
        enabled: {},
        disabled: { enabled: false },
      },
    };
    const runtimeConfig = config({
      custom_provider: { empty: providerWithoutModels, work },
    });

    expect(listByokRuntimeModels(runtimeConfig)).toEqual([
      expect.objectContaining({
        providerId: 'custom_provider:work',
        providerName: 'work',
        providerKind: 'oauth',
        modelId: 'enabled',
        selected: false,
      }),
    ]);
    expect(
      listByokRuntimeModels(runtimeConfig, {
        providerId: 'custom_provider:work',
        modelId: 'enabled',
        variant: 'thinking',
        hasVariant: true,
      }),
    ).toEqual([
      expect.objectContaining({ modelId: 'enabled', selected: true, variant: 'thinking' }),
    ]);
  });

  it('lists a superseded model only while it is selected', () => {
    const runtimeConfig = config({
      custom_provider: { work: { models: { newest: {}, older: { superseded: true } } } },
    });
    const listed = (modelId: string) =>
      listByokRuntimeModels(runtimeConfig, { providerId: 'custom_provider:work', modelId }).map(
        (entry) => entry.modelId,
      );

    expect(listed('newest')).toEqual(['newest']);
    expect(listed('older')).toEqual(['newest', 'older']);
  });
});

describe('implicit custom provider reasoning policies', () => {
  function implicitEntry(reasoning: boolean) {
    return buildModelEntry({
      providerId: 'custom_provider:work',
      modelId: `explicit-${reasoning}`,
      model: { reasoning },
      selected: true,
      providerSource: 'custom_provider',
      providerKind: 'custom',
      providerName: 'Work',
      implicitCustomProviderThinking: true,
    });
  }

  it('keeps a reasoning-capable model switchable and on by default', () => {
    // `reasoning: true` is catalog capability metadata, not a user opt-in, so it
    // must not suppress the switch. The default mirrors the level the resolver
    // already sent for this config, leaving effective behaviour unchanged.
    const entry = implicitEntry(true);
    expect(entry.thinkingConfig).toEqual({ mode: 'switchable', default_value: 'true' });
    expect(entry.variant).toBe('thinking');
    expect(resolveThinkingLevel({ reasoning: true }, entry.variant, true)).toBe(
      ThinkingLevel.MEDIUM,
    );
  });

  it('preserves an explicit reasoning opt-out without implicit thinking config', () => {
    const entry = implicitEntry(false);
    expect(entry).not.toHaveProperty('thinkingConfig');
    expect(entry).not.toHaveProperty('variant');
    expect(resolveThinkingLevel({ reasoning: false }, entry.variant, true)).toBe(ThinkingLevel.OFF);
  });
});

describe('TUI BYOK think toggle across persisted model shapes', () => {
  // Every shape a custom-provider model can take on disk. The TUI only renders a
  // think control when `thinkingConfig.mode === 'switchable'`, so a model that
  // reports no thinking config is stuck on whatever the resolver infers.
  function byokRoster() {
    return listByokRuntimeModels(
      config({
        custom_provider: {
          'provider-e5321b': {
            name: 'Z.AI Coding Plan',
            api: 'openai-completions',
            options: { apiKey: 'test-key', baseURL: 'https://example.invalid/v1' },
            models: {
              // Added from a known provider template: presets always persist a
              // boolean `reasoning` derived from the models.dev catalog.
              preset: { name: 'Preset', reasoning: true },
              'preset-without-reasoning': { name: 'No Reasoning', reasoning: false },
              // Added through the manual "Custom provider" path.
              manual: { name: 'Manual' },
              // Persisted before implicit thinking existed.
              historical: {},
            },
          },
        },
      }),
      undefined,
      undefined,
      { implicitCustomProviderThinking: true },
    );
  }

  function thinkingConfigFor(modelId: string) {
    const entry = byokRoster().find((candidate) => candidate.modelId === modelId);
    if (!entry) throw new Error(`model ${modelId} missing from the BYOK roster`);
    return entry.thinkingConfig;
  }

  it.each([
    { modelId: 'preset', expected: { mode: 'switchable', default_value: 'true' } },
    { modelId: 'manual', expected: { mode: 'switchable', default_value: 'false' } },
    { modelId: 'historical', expected: { mode: 'switchable', default_value: 'false' } },
  ])('offers a think toggle for the $modelId model', ({ modelId, expected }) => {
    expect(thinkingConfigFor(modelId)).toEqual(expected);
  });

  it('offers no toggle when the model cannot reason', () => {
    expect(thinkingConfigFor('preset-without-reasoning')).toBeUndefined();
  });
});
