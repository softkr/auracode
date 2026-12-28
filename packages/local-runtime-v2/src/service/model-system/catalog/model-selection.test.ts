import { describe, expect, it } from 'vitest';

import {
  readRuntimeDefaultModelSelection,
  readSelectedThinkingEffort,
  resolveRequestedSessionModel,
  savedSessionModel,
} from './model-selection.js';
import {
  readLocalModelOverride,
  readLocalModelThinkingSelection,
  readPersistedLocalModelThinkingSelection,
} from '../../../infra/conversation/model-selection.js';
import type { LocalRuntimeConfig } from '../contracts.js';

it('uses historical model values only for missing columns and preserves explicit clears', () => {
  const historical = {
    providerId: 'custom_provider:acme',
    modelId: 'acme-large',
    variant: 'thinking',
    thinking: { effort: 'high' },
    contextWindow: 450_000,
    maxOutputTokens: 8192,
  };
  const session = { effectiveModel: 'custom_provider:acme/acme-large' };
  expect(savedSessionModel({}, historical)).toBeUndefined();
  expect(savedSessionModel({ effectiveModel: 'custom_provider:acme/acme-small' }, historical)).toMatchObject({
    modelId: 'acme-small',
    thinking: undefined,
    contextWindow: undefined,
  });
  expect(savedSessionModel(session, historical)).toMatchObject(historical);
  expect(
    savedSessionModel(
      {
        ...session,
        effectiveModelVariant: null,
        effectiveModelThinking: null,
        effectiveModelContextWindow: null,
        effectiveModelMaxOutputTokens: null,
      },
      historical,
    ),
  ).toMatchObject({
    variant: undefined,
    thinking: undefined,
    contextWindow: undefined,
    maxOutputTokens: undefined,
  });
});

it('preserves explicit parameters through ordinary create', () => {
  const config: LocalRuntimeConfig = {
    dataDir: '/isolated-byok-selection',
    provider: {},
    custom_provider: {
      acme: {
        models: {
          'acme-large': {
            limit: { context: 512_000 },
            contextWindowOptions: [512_000],
            thinking: { effortOptions: ['high'], defaultEffort: 'high' },
          },
        },
      },
    },
  };
  const requested = {
    providerId: 'custom_provider:acme',
    modelId: 'acme-large',
    variant: 'thinking',
    contextLimit: 450_000,
    thinking: { effort: 'provider-effort' },
  };
  expect(resolveRequestedSessionModel(config, requested)).toEqual(requested);
});

describe('model selection input', () => {
  it('rejects non-record selections and normalizes supported fields', () => {
    expect(readLocalModelThinkingSelection(null)).toBeUndefined();
    expect(readLocalModelThinkingSelection([])).toBeUndefined();
    expect(
      readLocalModelThinkingSelection({
        effort: ' high ',
        offBehavior: ' disable ',
        budgets: { minimal: 0, low: '1024', medium: false, high: 4096 },
      }),
    ).toEqual({
      effort: 'high',
      off_behavior: 'disable',
      budgets: { minimal: 0, low: '1024', high: 4096 },
    });
    expect(readLocalModelThinkingSelection({ budgets: { medium: false } })).toEqual({});
  });

  it('preserves explicit thinking clears and normalizes model overrides', () => {
    expect(readPersistedLocalModelThinkingSelection({})).toBeNull();
    expect(readPersistedLocalModelThinkingSelection({ effort: 'low' })).toEqual({ effort: 'low' });
    expect(readLocalModelOverride('model')).toBeUndefined();
    expect(readLocalModelOverride({})).toBeUndefined();
    expect(
      readLocalModelOverride({
        providerId: ' custom_provider:work ',
        modelId: ' model-1 ',
        variant: '',
        reasoning: false,
        thinking: {},
      }),
    ).toEqual({
      provider_id: 'custom_provider:work',
      model_id: 'model-1',
      variant: '',
      reasoning: false,
      thinking: {},
    });
  });

  it('reads selected effort from optional capabilities', () => {
    expect(readSelectedThinkingEffort(undefined)).toBeUndefined();
    expect(readSelectedThinkingEffort({ selected_thinking_effort: ' max ' })).toBe('max');
  });
});

describe('runtime default read-boundary parameter normalization', () => {
  const acmeModel = {
    limit: { context: 400_000, output: 128_000 },
    contextWindowOptions: [400_000, 1_000_000],
    thinking: { effortOptions: ['default', 'low', 'high'], defaultEffort: 'default' },
  };

  it('replaces a default whose provider is gone and drops its parameters', () => {
    const config: LocalRuntimeConfig = {
      dataDir: '/tmp/removed-default-create',
      defaultModel: 'custom_provider:removed/retired-model',
      defaultModelContextWindow: 512_000,
      defaultModelThinking: { effort: 'high' },
      provider: {},
      custom_provider: { acme: { models: { 'acme-large': acmeModel } } },
    };
    expect(readRuntimeDefaultModelSelection(config)).toEqual({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      replaced: true,
    });
    expect(resolveRequestedSessionModel(config, {})).toEqual({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
    });
  });

  it('drops unsupported defaultModelContextWindow and defaultModelThinking on a listed defaultModel', () => {
    const config: LocalRuntimeConfig = {
      dataDir: '/tmp/stale-default-window',
      defaultModel: 'custom_provider:acme/acme-large',
      defaultModelContextWindow: 512_000,
      defaultModelThinking: { effort: 'removed-gear' },
      provider: {},
      custom_provider: { acme: { models: { 'acme-large': acmeModel } } },
    };
    expect(resolveRequestedSessionModel(config, {})).toEqual({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
    });
  });

  it('does not conflict with an explicit reasoning switch when creating a session from the runtime default', () => {
    const switchableModel = {
      limit: { context: 512_000, output: 128_000 },
      contextWindowOptions: [512_000, 1_000_000],
      thinking_config: { mode: 'switchable' as const, default_value: 'true' as const },
      variants: {
        'none-thinking': { thinking: { type: 'disabled' as const } },
        thinking: { thinking: { type: 'adaptive' as const } },
      },
    };
    const thinkingDefault: LocalRuntimeConfig = {
      dataDir: '/tmp/switch-conflict',
      defaultModel: 'custom_provider:acme/acme-large',
      defaultModelVariant: 'thinking',
      provider: {},
      custom_provider: {
        acme: { models: { 'acme-large': switchableModel } },
      },
    };
    expect(resolveRequestedSessionModel(thinkingDefault, { reasoning: false })).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      variant: '',
    });
    expect(
      resolveRequestedSessionModel({ ...thinkingDefault, defaultModelVariant: '' }, { reasoning: true }),
    ).toMatchObject({
      providerId: 'custom_provider:acme',
      modelId: 'acme-large',
      variant: 'thinking',
    });
  });

  it('preserves a BYOK smaller custom context window and disabled thinking effort unless explicitly enabled', () => {
    const byokConfig: LocalRuntimeConfig = {
      dataDir: '/tmp/byok-smaller-window-and-off',
      defaultModel: 'custom_provider:work/custom-thinker',
      defaultModelContextWindow: 450_000,
      defaultModelThinking: { effort: 'off' },
      provider: {},
      custom_provider: {
        work: {
          models: {
            'custom-thinker': {
              limit: { context: 512_000, output: 16_000 },
              contextWindowOptions: [512_000],
              thinking: { effortOptions: ['low', 'medium', 'high'] },
            },
          },
        },
      },
    };
    expect(resolveRequestedSessionModel(byokConfig, {})).toEqual({
      providerId: 'custom_provider:work',
      modelId: 'custom-thinker',
      variant: undefined,
      contextLimit: 450_000,
      thinking: { effort: 'off' },
    });
    expect(resolveRequestedSessionModel(byokConfig, { reasoning: true }).thinking).toBeUndefined();
    expect(resolveRequestedSessionModel(byokConfig, { variant: 'thinking' }).thinking).toBeUndefined();
  });
});
