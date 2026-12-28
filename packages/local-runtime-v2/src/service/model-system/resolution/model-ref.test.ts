import { DEFAULT_THINKING_MODEL_IDS } from '@earendil-works/pi-ai';
import { ThinkingLevel, ThinkingMode } from '@mavis/protocol';
import { describe, expect, it } from 'vitest';

import {
  capabilitiesFromModelConfig,
  modelLimitsFromConfig,
  modelRefForModel,
  withMinimumModelThinking,
  readSelectedThinkingEffort,
  type ModelRefOverride,
  resolveByokThinkingProtocol,
  resolveThinkingLevel,
} from './model-ref.js';
import { OPENPLATFORM_THINKING_VARIANTS_CAPABILITY } from './openplatform-thinking.js';
import type { LocalModelConfig } from '../contracts.js';

describe('withMinimumModelThinking', () => {
  it.each<{ config: LocalModelConfig; effort: string | undefined; enabled: boolean }>([
    {
      config: { thinking: { effortOptions: ['xhigh', 'high', 'low', 'medium'] } },
      effort: 'low',
      enabled: true,
    },
    {
      config: { thinking: { effortOptions: ['high', 'medium'] } },
      effort: 'medium',
      enabled: true,
    },
    {
      config: { thinking: { effortOptions: ['default', 'low', 'high'] } },
      effort: 'low',
      enabled: true,
    },
    {
      config: { thinking: { effortOptions: ['high', 'none', 'low'] } },
      effort: 'none',
      enabled: false,
    },
    { config: { thinking: { effortOptions: ['off', 'high'] } }, effort: 'off', enabled: false },
    {
      config: {
        thinking_config: { mode: 'switchable' },
        thinking: { effortOptions: ['low', 'high'] },
      },
      effort: 'off',
      enabled: false,
    },
    {
      config: {
        thinking_config: { mode: 'forced_on' },
        thinking: { effortOptions: ['none', 'medium', 'high'] },
      },
      effort: 'medium',
      enabled: true,
    },
    { config: { thinking_config: { mode: 'forced_off' } }, effort: 'off', enabled: false },
    {
      config: { thinking_config: { mode: 'forced_on' }, thinking: { defaultEffort: 'high' } },
      effort: 'high',
      enabled: true,
    },
    { config: { thinking: { effortOptions: ['light', 'deep'] } }, effort: 'light', enabled: true },
    {
      config: { thinking: { effortOptions: ['low', 'high', 'disabled'] } },
      effort: 'low',
      enabled: true,
    },
    { config: { thinking_config: { mode: 'forced_on' } }, effort: 'xhigh', enabled: true },
    { config: { reasoning: false }, effort: 'off', enabled: false },
  ])('uses the minimum declared thinking setting for $config', ({ config, effort, enabled }) => {
    const original = {
      provider: 'custom_provider:gateway',
      model_id: 'any-model',
      thinking_level: ThinkingLevel.XHIGH,
      thinking_effort: 'xhigh',
      thinking_budgets: { high: 16_384 },
      capabilities: { selected_thinking_effort: 'xhigh', support_image: true },
      context_window: 100_000,
      max_tokens: 16_000,
    };
    const before = structuredClone(original);
    const result = withMinimumModelThinking(original, { reasoning: true, ...config });
    expect(result).toMatchObject({
      provider: original.provider,
      model_id: original.model_id,
      thinking_level: enabled ? ThinkingLevel.MINIMAL : ThinkingLevel.OFF,
      context_window: 100_000,
      max_tokens: 16_000,
      capabilities: { support_image: true },
    });
    expect(result.thinking_effort).toBe(effort);
    expect(readSelectedThinkingEffort(result.capabilities)).toBe(effort);
    expect(result).not.toHaveProperty('thinking_budgets');
    expect(original).toEqual(before);
  });

  it('uses the minimum budget when a forced-thinking model has no effort parameter', () => {
    const result = withMinimumModelThinking(
      {
        provider: 'gateway',
        model_id: 'budget-model',
        thinking_level: ThinkingLevel.HIGH,
        thinking_budgets: { high: 32_000 },
      },
      { reasoning: true, thinking_config: { mode: 'forced_on' } },
    );
    expect(result.thinking_level).toBe(ThinkingLevel.MINIMAL);
    expect(result).not.toHaveProperty('thinking_effort');
    expect(result).not.toHaveProperty('thinking_budgets');
  });
});

describe('modelRefForModel', () => {
  it('builds a conservative ref when no catalog config exists', () => {
    expect(modelRefForModel('provider', 'model', undefined)).toMatchObject({
      provider: 'provider',
      model_id: 'model',
      thinking_level: ThinkingLevel.OFF,
      capabilities: {
        support_image: false,
        support_video: false,
      },
    });
  });

  it('projects modalities, explicit capabilities, limits, and thinking payloads', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      modalities: { input: ['image'], output: ['text'] },
      capabilities: { support_video: true },
      limit: { context: 96_000, output: 12_000 },
      thinking_config: { mode: 'switchable', default_value: 'false' },
      variants: {
        thinking: { thinking: { type: 'adaptive', budget_tokens: 1024 } },
        'none-thinking': { thinking: { type: 'disabled' } },
      },
    };

    const ref = modelRefForModel('provider', 'model', config, { variant: 'thinking' });

    expect(ref).toMatchObject({
      context_window: 96_000,
      max_tokens: 12_000,
      thinking_level: ThinkingLevel.MEDIUM,
      capabilities: {
        support_image: true,
        support_video: true,
        thinking_mode: ThinkingMode.SWITCHABLE,
      },
    });
    expect(Reflect.get(ref.capabilities ?? {}, OPENPLATFORM_THINKING_VARIANTS_CAPABILITY)).toEqual({
      thinking: { type: 'adaptive', budget_tokens: 1024 },
      'none-thinking': { type: 'disabled' },
    });
  });

  it('keeps a session choice or resolves the configured upper middle effort', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking: { effortOptions: ['low', 'medium', 'high', 'xhigh', 'max'] },
    };

    expect(
      readSelectedThinkingEffort(modelRefForModel('provider', 'model', config).capabilities),
    ).toBe('high');
    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', config, { thinking: { effort: 'max' } }).capabilities,
      ),
    ).toBe('max');
    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', config, { thinking: { effort: 'off' } }).capabilities,
      ),
    ).toBe('off');
  });

  it('uses the catalog default effort before the historical midpoint fallback', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
      thinking: {
        effortOptions: ['low', 'medium', 'high', 'max'],
        defaultEffort: 'low',
      },
    };

    const ref = modelRefForModel('custom_provider:acme', 'acme-large', config);

    expect(readSelectedThinkingEffort(ref.capabilities)).toBe('low');
    expect(ref.thinking_level).toBe(ThinkingLevel.MEDIUM);
  });

  it('does not let a default effort enable a switchable model whose effective default is off', () => {
    const ref = modelRefForModel('custom_provider:acme', 'acme-large', {
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'false' },
      thinking: {
        effortOptions: ['low', 'high'],
        defaultEffort: 'high',
      },
    });

    expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
    expect(ref.thinking_level).toBe(ThinkingLevel.OFF);
  });

  it('uses the catalog default effort when thinking is forced on', () => {
    const ref = modelRefForModel('custom_provider:acme', 'acme-large', {
      reasoning: true,
      thinking_config: { mode: 'forced_on' },
      thinking: {
        effortOptions: ['low', 'high'],
        defaultEffort: 'high',
      },
    });

    expect(readSelectedThinkingEffort(ref.capabilities)).toBe('high');
    expect(ref.thinking_level).toBe(ThinkingLevel.MEDIUM);
  });
});

describe('modelRefForModel thinking compatibility', () => {
  it('does not let a stale effort re-enable an explicitly disabled variant', () => {
    const ref = modelRefForModel(
      'custom_provider:acme',
      'acme-large',
      {
        thinking_config: { mode: 'switchable', default_value: 'true' },
        variants: {
          thinking: { thinking: { type: 'adaptive' } },
          'none-thinking': { thinking: { type: 'disabled' } },
        },
      },
      { variant: '', thinking: { effort: 'on' } },
    );

    expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
    expect(ref.thinking_level).toBe(ThinkingLevel.OFF);
  });

  it('uses configured effort defaults and explicit selections', () => {
    const modelConfig: LocalModelConfig = {
      thinking_config: { mode: 'switchable', default_value: 'true' },
      thinking: { effortOptions: ['low', 'high'], defaultEffort: 'high' },
    };

    const defaulted = modelRefForModel('custom_provider:acme', 'acme-large', modelConfig);
    const selected = modelRefForModel('custom_provider:acme', 'acme-large', modelConfig, {
      thinking: { effort: 'low' },
    });

    expect(readSelectedThinkingEffort(defaulted.capabilities)).toBe('high');
    expect(readSelectedThinkingEffort(selected.capabilities)).toBe('low');
  });

  it('does not emit an effort when configured thinking is off', () => {
    const ref = modelRefForModel('custom_provider:acme', 'acme-large', {
      thinking_config: { mode: 'switchable', default_value: 'false' },
      thinking: { effortOptions: ['low', 'high'], defaultEffort: 'high' },
    });

    expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
    expect(ref.thinking_level).toBe(ThinkingLevel.OFF);
  });

  it('does not infer an effort from reasoning alone', () => {
    const ref = modelRefForModel('custom_provider:gateway', 'acme-large', {
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
    });

    expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
  });

  it('does not let an effort selection re-enable an explicitly disabled thinking variant', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking: { effortOptions: ['none', 'high'] },
      thinking_config: { mode: 'switchable', default_value: 'true' },
    };

    expect(
      modelRefForModel('provider', 'model', config, {
        variant: 'thinking',
        thinking: { effort: 'none' },
      }).thinking_level,
    ).toBe(ThinkingLevel.OFF);
    const disabled = modelRefForModel('provider', 'model', config, {
      variant: '',
      thinking: { effort: 'high' },
    });
    expect(disabled.thinking_level).toBe(ThinkingLevel.OFF);
    expect(readSelectedThinkingEffort(disabled.capabilities)).toBeUndefined();
  });

  it('keeps forced catalog thinking modes ahead of an explicit off effort', () => {
    expect(
      modelRefForModel(
        'provider',
        'model',
        { thinking_config: { mode: 'forced_on' }, thinking: { effortOptions: ['low', 'medium'] } },
        { thinking: { effort: 'off' } },
      ).thinking_level,
    ).toBe(ThinkingLevel.MEDIUM);
    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', { thinking_config: { mode: 'forced_off' } })
          .capabilities,
      ),
    ).toBe('off');
  });

  it('keeps an explicit variant ahead of the catalog default effort', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking: { effortOptions: ['low', 'high', 'max'] },
      thinking_config: { mode: 'switchable', default_value: 'true' },
    };

    const ref = modelRefForModel('provider', 'model', config, { variant: '' });

    expect(ref.thinking_level).toBe(ThinkingLevel.OFF);
    expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
  });
});

describe('BYOK Think Effort selection', () => {
  it('keeps a valid session choice and otherwise uses the upper middle option', () => {
    const config = {
      thinking: { effortOptions: ['low', 'medium', 'high', 'xhigh', 'max'] },
    };

    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', config, { thinking: { effort: 'max' } }).capabilities,
      ),
    ).toBe('max');
    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', config, { thinking: { effort: 'removed' } })
          .capabilities,
      ),
    ).toBe('high');
    expect(
      readSelectedThinkingEffort(
        modelRefForModel('provider', 'model', {
          thinking: { effortOptions: ['off', 'on'] },
        }).capabilities,
      ),
    ).toBe('on');
  });

  it.each([
    [
      'anthropic-messages',
      {
        forceAdaptiveThinking: true,
        requestPatch: { thinking: { type: 'adaptive' }, output_config: { effort: 'light' } },
      },
    ],
    [
      'openai-completions',
      {
        completionsThinkingFormat: 'openai',
        requestPatch: { reasoning_effort: 'light' },
      },
    ],
    ['openai-responses', { requestPatch: { reasoning: { effort: 'light' } } }],
  ] as const)('maps %s effort through the provider-specific transport', (api, expected) => {
    expect(resolveByokThinkingProtocol(api, 'light', 'custom-model')).toMatchObject({
      effort: 'light',
      piLevel: 'high',
      thinkingLevelMap: { high: 'light' },
      ...expected,
    });
  });

  it.each([
    ['minimal', 'minimal', 'minimal'],
    ['low', 'low', 'low'],
    ['medium', 'medium', 'medium'],
    ['xhigh', 'xhigh', 'xhigh'],
    ['max', 'max', 'max'],
    ['light', 'high', 'light'],
    ['LOW', 'low', 'LOW'],
    ['Medium', 'medium', 'Medium'],
    ['HIGH', 'high', 'HIGH'],
    ['XHIGH', 'xhigh', 'XHIGH'],
  ] as const)(
    'forwards Gemini effort %s verbatim via Pi level %s without silent clamping',
    (effort, piLevel, geminiLevel) => {
      const protocol = resolveByokThinkingProtocol(
        'google-generative-ai',
        effort,
        'gemini-3.5-flash',
      );
      expect(protocol).toMatchObject({
        effort,
        piLevel,
        thinkingLevelMap: { [piLevel]: geminiLevel },
      });
      expect(protocol?.requestPatch).toEqual({});
    },
  );

  it('recognizes an upper-case effort for other APIs and still sends the authored value', () => {
    expect(resolveByokThinkingProtocol('openai-responses', 'LOW', 'custom-model')).toMatchObject({
      effort: 'LOW',
      piLevel: 'low',
      thinkingLevelMap: { low: 'LOW' },
    });
  });

  it('leaves disabling Gemini thinking to the transport', () => {
    for (const effort of ['none', 'off'] as const) {
      const protocol = resolveByokThinkingProtocol(
        'google-generative-ai',
        effort,
        'gemini-2.5-flash',
      );
      expect(protocol).toMatchObject({ effort, enabled: false });
      expect(protocol?.requestPatch).toEqual({});
    }
  });

  it.each(['low', 'high', 'max'] as const)(
    'carries the Kimi K3 effort %s from catalog metadata to the OpenAI-compatible request patch',
    (effort) => {
      // What the models.dev preset chain persists for moonshotai/kimi-k3:
      // reasoning_options { type: 'effort', values: ['low', 'high', 'max'] }
      // becomes thinking.effortOptions on the stored model config.
      const config: LocalModelConfig = {
        name: 'Kimi K3',
        reasoning: true,
        thinking: { effortOptions: ['low', 'high', 'max'] },
      };
      const ref = modelRefForModel('custom_provider:moonshotai', 'kimi-k3', config, {
        thinking: { effort },
      });

      const selectedEffort = readSelectedThinkingEffort(ref.capabilities);
      expect(selectedEffort).toBe(effort);
      expect(
        resolveByokThinkingProtocol('openai-completions', selectedEffort, ref.model_id),
      ).toMatchObject({
        effort,
        requestPatch: { reasoning_effort: effort },
      });
    },
  );

  it.each([`${DEFAULT_THINKING_MODEL_IDS[0]}[1m]`, ...DEFAULT_THINKING_MODEL_IDS.slice(1)])(
    'omits thinking for default-thinking model %s while preserving effort',
    (modelId) => {
      const protocol = resolveByokThinkingProtocol('anthropic-messages', 'medium', modelId);

      expect(protocol).toMatchObject({
        forceAdaptiveThinking: true,
        requestPatch: { output_config: { effort: 'medium' } },
      });
      expect(protocol?.requestPatch).toHaveProperty('thinking', undefined);
    },
  );

  it('does not treat arbitrary bracket suffixes as default-thinking aliases', () => {
    expect(
      resolveByokThinkingProtocol(
        'anthropic-messages',
        'medium',
        `${DEFAULT_THINKING_MODEL_IDS[0]}[foo]`,
      )?.requestPatch,
    ).toMatchObject({ thinking: { type: 'adaptive' } });
  });

  it.each([
    ['anthropic-messages', { thinking: { type: 'disabled' }, output_config: undefined }],
    ['openai-completions', { reasoning_effort: 'none' }],
    ['openai-responses', { reasoning: { effort: 'none' } }],
  ] as const)('maps none/off to an explicit %s request patch', (api, requestPatch) => {
    for (const effort of ['none', 'off'] as const) {
      expect(resolveByokThinkingProtocol(api, effort, 'custom-model')).toMatchObject({
        effort,
        enabled: false,
        requestPatch,
      });
    }
  });

  it('omits the disabled thinking config for a model that rejects it', () => {
    const protocol = resolveByokThinkingProtocol('anthropic-messages', 'off', 'claude-sonnet-5-6');

    expect(protocol).toMatchObject({ enabled: false });
    expect(protocol?.requestPatch).toHaveProperty('thinking', undefined);
  });
});

describe('modelRefForModel think-effort vs variant', () => {
  it('separates an explicit effort from a variant that merely spells one', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking: { effortOptions: ['low', 'medium', 'high', 'xhigh'] },
    };

    // An explicit selection is honoured, which is what `--effort xhigh` sends.
    const selected = modelRefForModel('custom_provider:work', 'deep-reasoner-1', config, {
      thinking: { effort: 'xhigh' },
    });
    expect(readSelectedThinkingEffort(selected.capabilities)).toBe('xhigh');

    // An effort level spelled as a variant is a model identity, so it suppresses
    // the catalog default and leaves no selected effort. That request still runs,
    // which is why `--effort` exists as the explicit way to pick a strength.
    const spelledAsVariant = modelRefForModel('custom_provider:work', 'deep-reasoner-1', config, {
      variant: 'xhigh',
    });
    expect(readSelectedThinkingEffort(spelledAsVariant.capabilities)).toBeUndefined();
    expect(spelledAsVariant.thinking_level).toBe(ThinkingLevel.MEDIUM);
  });

  it('keeps an explicit effort that arrives beside the thinking-on variant', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
      thinking: { effortOptions: ['xhigh'], defaultEffort: 'xhigh' },
    };

    // This is what the interactive picker persists: variant `thinking` plus the
    // configured level. The effort must survive, because a defined variant alone
    // would otherwise suppress the catalog default and the provider would apply
    // its own.
    const withEffort = modelRefForModel('custom_provider:acme', 'deep-reasoner-1', config, {
      variant: 'thinking',
      thinking: { effort: 'xhigh' },
    });
    expect(readSelectedThinkingEffort(withEffort.capabilities)).toBe('xhigh');

    // Without the explicit level Runtime itself applies the catalog default, as it
    // does for a selection without a variant.
    const withoutEffort = modelRefForModel('custom_provider:acme', 'deep-reasoner-1', config, {
      variant: 'thinking',
    });
    expect(readSelectedThinkingEffort(withoutEffort.capabilities)).toBe('xhigh');
  });

  it('keeps an explicit effort for a forced-on model selected with the thinking variant', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking_config: { mode: 'forced_on' },
      thinking: { effortOptions: ['xhigh'], defaultEffort: 'xhigh' },
    };

    const ref = modelRefForModel('custom_provider:acme', 'deep-reasoner-1', config, {
      variant: 'thinking',
      thinking: { effort: 'xhigh' },
    });

    expect(readSelectedThinkingEffort(ref.capabilities)).toBe('xhigh');
  });

  it('still drops an effort sent with an explicit Thinking Off variant', () => {
    const config: LocalModelConfig = {
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
      thinking: { effortOptions: ['xhigh'], defaultEffort: 'xhigh' },
    };

    for (const variant of ['', 'none-thinking']) {
      const ref = modelRefForModel('custom_provider:acme', 'deep-reasoner-1', config, {
        variant,
        thinking: { effort: 'xhigh' },
      });
      expect(readSelectedThinkingEffort(ref.capabilities)).toBeUndefined();
    }
  });
});

describe('resolveThinkingLevel', () => {
  it.each([
    [{ reasoning: true }, undefined, ThinkingLevel.MEDIUM],
    [{ reasoning: false }, undefined, ThinkingLevel.OFF],
    [{}, 'thinking', ThinkingLevel.OFF],
    [{ reasoning: true }, '', ThinkingLevel.MEDIUM],
    [{ thinking_config: { mode: 'forced_on' } }, undefined, ThinkingLevel.MEDIUM],
    [{ thinking_config: { mode: 'forced_off' } }, 'thinking', ThinkingLevel.OFF],
    [
      { thinking_config: { mode: 'switchable', default_value: 'true' } },
      undefined,
      ThinkingLevel.MEDIUM,
    ],
    [modelConfigWithThinking({ defaultValue: 'false' }), undefined, ThinkingLevel.OFF],
    [
      {
        thinking_config: { mode: 'switchable', default_value: 'invalid' },
        defaultVariant: 'thinking',
      },
      undefined,
      ThinkingLevel.MEDIUM,
    ],
    [{ thinking_config: { mode: 'switchable' } }, 'none-thinking', ThinkingLevel.OFF],
    [{ thinking_config: { mode: 'switchable' } }, '', ThinkingLevel.OFF],
    [
      modelConfigWithThinking({ mode: 'unexpected' }, { reasoning: true }),
      undefined,
      ThinkingLevel.MEDIUM,
    ],
  ] satisfies readonly [LocalModelConfig, string | undefined, ThinkingLevel][])(
    'resolves catalog config %#',
    (config, variant, expected) => {
      expect(resolveThinkingLevel(config, variant)).toBe(expected);
    },
  );

  it('honors metadata-free variants only for the TUI policy', () => {
    expect(resolveThinkingLevel({}, undefined, true)).toBe(ThinkingLevel.OFF);
    expect(
      resolveThinkingLevel(
        { thinking_config: { mode: 'switchable', default_value: 'true' } },
        undefined,
        true,
      ),
    ).toBe(ThinkingLevel.MEDIUM);
    expect(resolveThinkingLevel({}, 'thinking', true)).toBe(ThinkingLevel.MEDIUM);
    expect(resolveThinkingLevel({ reasoning: true }, '', true)).toBe(ThinkingLevel.OFF);
    expect(
      modelRefForModel(
        'custom_provider:test',
        'model',
        {},
        {
          variant: 'thinking',
          implicitCustomProviderThinking: true,
        },
      ).thinking_level,
    ).toBe(ThinkingLevel.MEDIUM);
  });
});

describe('model capability helpers', () => {
  it('requires explicit image input metadata instead of generic attachment support', () => {
    expect(capabilitiesFromModelConfig({ attachment: true }).support_image).toBe(false);
    expect(
      capabilitiesFromModelConfig({ modalities: { input: ['text'], output: ['image'] } })
        .support_image,
    ).toBe(false);
    expect(
      capabilitiesFromModelConfig({ modalities: { input: ['text', 'image'] } }).support_image,
    ).toBe(true);
    expect(
      capabilitiesFromModelConfig({ capabilities: { support_image: false } }).support_image,
    ).toBe(false);
  });

  it('uses explicit capability flags and forced thinking modes', () => {
    expect(
      capabilitiesFromModelConfig({
        capabilities: { support_image: true, support_video: true },
        thinking_config: { mode: 'forced_on' },
      }),
    ).toEqual({
      support_image: true,
      support_video: true,
      max_image_bytes_inline: 10_485_760,
      max_video_bytes_inline: 52_428_800,
      max_request_body_bytes: 67_108_864,
      default_request_body_bytes: true,
      max_attachments_count: 4,
      thinking_mode: ThinkingMode.FORCED_ON,
    });
  });

  it('projects the explicit json_object capability into the selected model ref', () => {
    const capabilities = capabilitiesFromModelConfig({
      capabilities: { support_json_object_output: true },
    });

    expect(capabilities).toMatchObject({ support_json_object_output: true });
  });

  it('ignores disabled, malformed, and array thinking variants', () => {
    const capabilities = capabilitiesFromModelConfig({
      variants: {
        thinking: { disabled: true, thinking: { type: 'adaptive' } },
        'none-thinking': { thinking: [] },
      },
    });

    expect(Reflect.has(capabilities ?? {}, OPENPLATFORM_THINKING_VARIANTS_CAPABILITY)).toBe(false);
  });

  it('accepts a single valid none-thinking payload and omits invalid limits', () => {
    const config: LocalModelConfig = {
      variants: {
        thinking: {},
        'none-thinking': { thinking: { type: 'disabled' } },
      },
    };
    Reflect.set(config.variants ?? {}, 'thinking', null);
    const capabilities = capabilitiesFromModelConfig(config);
    expect(Reflect.get(capabilities ?? {}, OPENPLATFORM_THINKING_VARIANTS_CAPABILITY)).toEqual({
      'none-thinking': { type: 'disabled' },
    });
    expect(modelLimitsFromConfig({ limit: { context: undefined, output: 0 } })).toEqual({
      max_tokens: 0,
    });
    expect(modelLimitsFromConfig(undefined)).toEqual({});
  });

  it('gives legacy custom models client budgets without enabling unsupported media', () => {
    expect(capabilitiesFromModelConfig(undefined)).toMatchObject({
      support_image: false,
      support_video: false,
      max_image_bytes_inline: 10_485_760,
      max_video_bytes_inline: 52_428_800,
      max_request_body_bytes: 67_108_864,
      max_attachments_count: 4,
    });
    expect(
      modelRefForModel('custom_provider:legacy', 'video-model', {
        modalities: { input: ['text', 'video'] },
      }).capabilities,
    ).toMatchObject({
      support_video: true,
      max_video_bytes_inline: 52_428_800,
      max_request_body_bytes: 67_108_864,
    });
  });

  it.each([undefined, '', 'NaN', 0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'uses the same defaults for every missing or invalid media limit: %s',
    (limit) => {
      expect(
        capabilitiesFromModelConfig({
          capabilities: {
            max_image_bytes_inline: limit,
            max_video_bytes_inline: limit,
            max_request_body_bytes: limit,
            max_attachments_count: limit,
          },
        }),
      ).toMatchObject({
        max_image_bytes_inline: 10_485_760,
        max_video_bytes_inline: 52_428_800,
        max_request_body_bytes: 67_108_864,
        max_attachments_count: 4,
      });
    },
  );

  it('honors explicit client budgets above the defaults', () => {
    expect(
      capabilitiesFromModelConfig({
        capabilities: {
          max_image_bytes_inline: 20_971_520,
          max_video_bytes_inline: '104857600',
          max_request_body_bytes: 134_217_728,
          max_attachments_count: 8,
        },
      }),
    ).toMatchObject({
      max_image_bytes_inline: 20_971_520,
      max_video_bytes_inline: '104857600',
      max_request_body_bytes: 134_217_728,
      max_attachments_count: 8,
    });
  });

  it('defaults malformed inline media limits', () => {
    const capabilities = capabilitiesFromModelConfig({
      capabilities: {
        max_image_bytes_inline: 'not-a-number',
        max_video_bytes_inline: 0,
        max_request_body_bytes: -1,
        max_attachments_count: 1.5,
      },
    });

    expect(capabilities).toMatchObject({
      max_image_bytes_inline: 10_485_760,
      max_video_bytes_inline: 52_428_800,
      max_request_body_bytes: 67_108_864,
      max_attachments_count: 4,
    });
  });
});

function modelConfigWithThinking(
  patch: Readonly<Record<string, unknown>>,
  rest: Omit<LocalModelConfig, 'thinking_config'> = {},
): LocalModelConfig {
  const thinkingConfig: NonNullable<LocalModelConfig['thinking_config']> = {
    mode: 'switchable',
  };
  Object.assign(thinkingConfig, patch);
  return { ...rest, thinking_config: thinkingConfig };
}

describe('Think Effort while thinking is on and nothing valid is stored', () => {
  const levels = ['low', 'medium', 'high', 'max'];
  const switchable = (thinking: LocalModelConfig['thinking']): LocalModelConfig => ({
    reasoning: true,
    thinking_config: { mode: 'switchable', default_value: 'true' },
    thinking,
  });
  const forcedOn = (thinking: LocalModelConfig['thinking']): LocalModelConfig => ({
    thinking_config: { mode: 'forced_on' },
    thinking,
  });
  const sent = (config: LocalModelConfig, options?: ModelRefOverride) =>
    readSelectedThinkingEffort(modelRefForModel('provider', 'model', config, options).capabilities);

  it('sends the middle level when the catalog names no default', () => {
    // No variant: already the middle level.
    expect(sent({ reasoning: true, thinking: { effortOptions: levels } })).toBe('high');
    expect(sent(switchable({ effortOptions: levels }))).toBe('high');
    // Thinking switched on, or always on: was no effort, left to the provider.
    expect(sent(switchable({ effortOptions: levels }), { variant: 'thinking' })).toBe('high');
    expect(sent(forcedOn({ effortOptions: levels }))).toBe('high');
    expect(sent(forcedOn({ effortOptions: ['low', 'medium', 'high'] }))).toBe('medium');
    // A stored level the catalog no longer lists falls back the same way.
    expect(sent(forcedOn({ effortOptions: levels }), { thinking: { effort: 'removed' } })).toBe(
      'high',
    );
  });

  it('sends the catalog default when it is one of the options', () => {
    const thinking = { effortOptions: levels, defaultEffort: 'low' };
    expect(sent({ reasoning: true, thinking })).toBe('low');
    expect(sent(switchable(thinking), { variant: 'thinking' })).toBe('low');
    expect(sent(forcedOn(thinking))).toBe('low');
    // A default the options do not list is ignored.
    expect(sent(forcedOn({ effortOptions: levels, defaultEffort: 'ultra' }))).toBe('high');
  });

  it('keeps a valid stored level', () => {
    const thinking = { effortOptions: levels, defaultEffort: 'low' };
    for (const options of [{}, { variant: 'thinking' }]) {
      expect(sent(switchable(thinking), { ...options, thinking: { effort: 'max' } })).toBe('max');
    }
    expect(sent(forcedOn(thinking), { thinking: { effort: 'medium' } })).toBe('medium');
  });

  it('sends no effort while thinking is switched off', () => {
    const thinking = { effortOptions: levels, defaultEffort: 'high' };
    expect(sent(switchable(thinking), { variant: '' })).toBeUndefined();
    expect(
      sent({
        ...switchable(thinking),
        thinking_config: { mode: 'switchable', default_value: 'false' },
      }),
    ).toBeUndefined();
    // A variant that names another model identity keeps leaving the level to it.
    expect(sent(switchable(thinking), { variant: 'fast' })).toBeUndefined();
  });

  it('treats `default` as an option like any other', () => {
    const effortOptions = ['default', 'low', 'high'];
    expect(sent(forcedOn({ effortOptions, defaultEffort: 'default' }))).toBe('default');
    expect(
      sent(switchable({ effortOptions, defaultEffort: 'default' }), { variant: 'thinking' }),
    ).toBe('default');
    expect(sent(forcedOn({ effortOptions, defaultEffort: 'high' }))).toBe('high');
    // Without a catalog default it is the middle option, `default` included in the count.
    expect(sent({ reasoning: true, thinking: { effortOptions } })).toBe('low');
    expect(sent(forcedOn({ effortOptions: ['low', 'default', 'high'] }))).toBe('default');
    expect(
      sent(forcedOn({ effortOptions, defaultEffort: 'default' }), { thinking: { effort: 'low' } }),
    ).toBe('low');
  });

  it('normalizes reversed built-in effort keywords before picking the upper-middle default', () => {
    expect(sent({ reasoning: true, thinking: { effortOptions: ['high', 'low'] } })).toBe('high');
    expect(
      sent({ reasoning: true, thinking: { effortOptions: ['max', 'high', 'medium', 'low'] } }),
    ).toBe('high');
  });
});
