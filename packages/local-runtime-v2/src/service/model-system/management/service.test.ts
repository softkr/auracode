import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  LocalByokConfigDraft,
  LocalRuntimeConfig,
  ModelConnectionTestResult,
  ModelConnectionTestTarget,
  ModelDiscoveryResult,
  ModelDiscoveryTarget,
} from '../contracts.js';
import { planCustomProviderResolution } from '../resolution/model-resolver-byok.js';
import { LocalModelCache } from '../catalog/model-cache.js';
import { listLocalRuntimeModels } from '../catalog/catalog.js';
import { LocalModelProviderService } from './service.js';

const CUSTOM_KEY = 'sk-custom-key-abcdefgh';

let dataDir: string;

interface Harness {
  service: LocalModelProviderService;
  config: LocalRuntimeConfig;
  cache: LocalModelCache;
  selectModel: ReturnType<typeof vi.fn>;
  testCalls: Array<{ key: string; target: ModelConnectionTestTarget }>;
  discoverCalls: ModelDiscoveryTarget[];
  setTestResult(result: ModelConnectionTestResult): void;
  setTestHandler(
    handler: (key: string, target: ModelConnectionTestTarget) => Promise<ModelConnectionTestResult>,
  ): void;
  setDiscoverResult(result: ModelDiscoveryResult): void;
  setNextRawCustomProviders(raw: Record<string, unknown> | undefined): void;
}

function makeHarness(
  initial?: Partial<LocalRuntimeConfig>,
  options: {
    implicitCustomProviderThinking?: boolean;
  } = {},
): Harness {
  const config: LocalRuntimeConfig = {
    dataDir,
    provider: {
      acme: {
        options: { baseURL: 'https://acme.example/v1' },
        models: {
          'acme-large': {
            name: 'Acme Large',
            limit: { context: 200_000, output: 32_000 },
            contextWindowOptions: [512_000, 1_000_000],
          },
          'acme-small': { name: 'Acme Small' },
        },
      },
    },
    defaultModel: 'acme/acme-large',
    ...initial,
  };
  let testResult: ModelConnectionTestResult = { ok: true };
  let testHandler:
    | ((key: string, target: ModelConnectionTestTarget) => Promise<ModelConnectionTestResult>)
    | undefined;
  let discoverResult: ModelDiscoveryResult = { ok: true, models: [] };
  let nextRawCustomProviders: Record<string, unknown> | undefined;
  const testCalls: Array<{ key: string; target: ModelConnectionTestTarget }> = [];
  const discoverCalls: ModelDiscoveryTarget[] = [];
  let configUpdateTail = Promise.resolve();
  const selectModel = vi.fn(async (modelKey: string) => {
    config.defaultModel = modelKey;
  });
  const cache = new LocalModelCache(() => dataDir);
  const service = new LocalModelProviderService({
    configGetter: () => config,
    updateByokConfig: (mutate, beforeCommit) => {
      const update = (async () => {
        await configUpdateTail;
        const draft: LocalByokConfigDraft = {
          custom_provider: nextRawCustomProviders
            ? (JSON.parse(JSON.stringify(nextRawCustomProviders)) as Record<string, unknown>)
            : config.custom_provider
              ? (JSON.parse(JSON.stringify(config.custom_provider)) as Record<string, unknown>)
              : undefined,
          defaultModel: config.defaultModel,
          defaultModelVariant: config.defaultModelVariant,
        };
        await mutate(draft, config);
        nextRawCustomProviders = undefined;
        beforeCommit?.();
        config.custom_provider = draft.custom_provider as LocalRuntimeConfig['custom_provider'];
        config.defaultModel = draft.defaultModel;
        config.defaultModelVariant = draft.defaultModelVariant;
        return { config };
      })();
      configUpdateTail = update.then(
        () => undefined,
        () => undefined,
      );
      return update;
    },
    cache,
    tester: {
      test: async (key, target) => {
        testCalls.push({ key, target });
        if (testHandler) return testHandler(key, target);
        return testResult;
      },
    },
    discoverer: {
      discover: async (target) => {
        discoverCalls.push(target);
        return discoverResult;
      },
    },
    selectModel,
    ...options,
    now: () => 1_750_000_000_000,
    randomHex: () => 'a1b2c3',
  });
  return {
    service,
    config,
    cache,
    selectModel,
    testCalls,
    discoverCalls,
    setTestResult: (result) => {
      testResult = result;
    },
    setTestHandler: (handler) => {
      testHandler = handler;
    },
    setDiscoverResult: (result) => {
      discoverResult = result;
    },
    setNextRawCustomProviders: (raw) => {
      nextRawCustomProviders = raw;
    },
  };
}

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'model-provider-service-'));
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

describe('model selectability', () => {
  it('allows selecting a configured custom model without a prior connectivity test', () => {
    const h = makeHarness({
      custom_provider: {
        work: {
          enabled: true,
          api: 'openai-completions',
          options: { apiKey: CUSTOM_KEY, baseURL: 'https://saved.example/v1' },
          models: {
            'm-1': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });

    expect(h.cache.load().model_status).toEqual({});
    expect(h.testCalls).toEqual([]);
    expect(() => h.service.assertModelSelectable('custom_provider:work', 'm-1')).not.toThrow();
  });

  it('allows selecting a login-backed custom model without an API key', () => {
    const h = makeHarness({
      custom_provider: {
        login: {
          kind: 'oauth',
          enabled: true,
          models: {
            'm-1': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });

    expect(() => h.service.assertModelSelectable('custom_provider:login', 'm-1')).not.toThrow();
    expect(h.testCalls).toEqual([]);
  });

  it('allows selecting a configured custom model with a failed cached connectivity status', async () => {
    const h = makeHarness({
      custom_provider: {
        work: {
          enabled: true,
          api: 'openai-completions',
          options: { apiKey: CUSTOM_KEY, baseURL: 'https://saved.example/v1' },
          models: {
            'm-1': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });
    h.setTestResult({
      ok: false,
      errorCode: 'UPSTREAM_REJECTED',
      errorMessage: 'provider rejected the test request',
    });

    await expect(h.service.testModel('custom_provider:work', 'm-1')).resolves.toMatchObject({
      ok: false,
      status: { state: 'failed' },
    });

    expect(h.cache.load().model_status['custom_provider:work/m-1']).toMatchObject({
      state: 'failed',
    });
    expect(() => h.service.assertModelSelectable('custom_provider:work', 'm-1')).not.toThrow();
  });

  it('still rejects selecting a custom model with incomplete or unavailable configuration', () => {
    const missingKey = makeHarness({
      custom_provider: {
        work: {
          enabled: true,
          api: 'openai-completions',
          options: { baseURL: 'https://saved.example/v1' },
          models: {
            'm-1': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });

    expect(() =>
      missingKey.service.assertModelSelectable('custom_provider:work', 'm-1'),
    ).toThrowError(expect.objectContaining({ code: 'NO_API_KEY' }));

    const missingBaseUrl = makeHarness({
      custom_provider: {
        work: {
          enabled: true,
          api: 'openai-completions',
          options: { apiKey: CUSTOM_KEY },
          models: {
            'm-1': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });

    expect(() =>
      missingBaseUrl.service.assertModelSelectable('custom_provider:work', 'm-1'),
    ).toThrowError(expect.objectContaining({ code: 'NO_BASE_URL' }));

    const missingModel = makeHarness({
      custom_provider: {
        work: {
          enabled: true,
          api: 'openai-completions',
          options: { apiKey: CUSTOM_KEY, baseURL: 'https://saved.example/v1' },
          models: {
            'other-model': { limit: { context: 128_000, output: 16_000 } },
          },
        },
      },
    });

    expect(() =>
      missingModel.service.assertModelSelectable('custom_provider:work', 'm-1'),
    ).toThrowError(expect.objectContaining({ code: 'MODEL_NOT_FOUND' }));
  });
});

describe('connection tests', () => {
  it('accepts OpenAI Responses and passes custom headers to the connection test', async () => {
    const h = makeHarness();
    const provider = await h.service.createUserProvider({
      name: 'Responses',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: CUSTOM_KEY,
      apiFormat: 'openai-responses',
      headers: { 'OpenAI-Organization': 'org-test' },
      models: [{ modelId: 'gpt-5.2', effortOptions: ['max'] }],
    });

    await h.service.testModel(provider.providerId, 'gpt-5.2');

    expect(h.testCalls[0]?.target).toEqual({
      api: 'openai-responses',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: CUSTOM_KEY,
      modelId: 'gpt-5.2',
      headers: { 'OpenAI-Organization': 'org-test' },
      effort: 'max',
      outputLimit: 16_384,
      sessionId: expect.any(String),
    });
    expect(h.testCalls[0]?.key).toMatch(/^custom_provider:responses\/gpt-5\.2@sha256:/u);
    expect(
      h.cache.load().model_status['custom_provider:responses/gpt-5.2']?.config_fingerprint,
    ).toMatch(/^sha256:/u);
  });

  it('passes Gemini model IDs and efforts verbatim to connectivity tests without local restrictions', async () => {
    const h = makeHarness();
    const gemini = {
      name: 'Gemini Gateway',
      baseUrl: 'https://gateway.example.com/v1beta',
      apiKey: CUSTOM_KEY,
      apiFormat: 'google-generative-ai',
      models: [{ modelId: 'google/gemini-4-carbon', effortOptions: ['minimal', 'xhigh'] }],
    };

    const outcome = await h.service.testUserModelCandidate(gemini, 'google/gemini-4-carbon');
    expect(outcome.ok).toBe(true);
    expect(
      h.testCalls.map(({ target }) => ({ modelId: target.modelId, effort: target.effort })),
    ).toEqual([
      { modelId: 'google/gemini-4-carbon', effort: 'minimal' },
      { modelId: 'google/gemini-4-carbon', effort: 'xhigh' },
    ]);
  });
});

describe('custom provider API key reveal', () => {
  function makeRevealHarness() {
    return makeHarness({
      custom_provider: {
        work: {
          api: 'openai-responses',
          options: { apiKey: CUSTOM_KEY, baseURL: 'https://example.invalid/v1' },
          models: {},
        },
      },
    });
  }
  it('reveals only the current custom key without persisting or changing list redaction', () => {
    const harness = makeRevealHarness();
    const provider = harness.service.listUserProviders()[0]!;
    const before = structuredClone(harness.config);
    expect(harness.service.revealModelProviderApiKey({ providerId: provider.providerId })).toBe(
      CUSTOM_KEY,
    );
    expect(harness.config).toEqual(before);
    expect(JSON.stringify(harness.service.listUserProviders())).not.toContain(CUSTOM_KEY);
  });

  it('reads the latest saved key without a revision and rejects missing providers', () => {
    const { service, config } = makeRevealHarness();
    config.custom_provider!.work!.options!.apiKey = 'replacement-fictional-key';
    expect(service.revealModelProviderApiKey({ providerId: 'custom_provider:work' })).toBe(
      'replacement-fictional-key',
    );
    expect(() =>
      service.revealModelProviderApiKey({ providerId: 'custom_provider:missing' }),
    ).toThrow('Model provider not found');
    expect(() => service.revealModelProviderApiKey({ providerId: 'builtin:acme' })).toThrow(
      'Model provider not found',
    );
  });

  it.each([
    { kind: 'oauth' },
    { api: 'openai-codex-responses' },
    { options: { authMode: 'oauth', apiKey: 'fictional-oauth-secret' } },
  ])('rejects OAuth credentials: %j', (overrides) => {
    const { config, service } = makeRevealHarness();
    Object.assign(config.custom_provider!.work!, overrides);
    const provider = service.listUserProviders()[0]!;
    expect(() => service.revealModelProviderApiKey({ providerId: provider.providerId })).toThrow(
      'OAuth credentials cannot be revealed',
    );
  });

  it('rejects a provider without an API key', () => {
    const { config, service } = makeRevealHarness();
    delete config.custom_provider!.work!.options!.apiKey;
    const provider = service.listUserProviders()[0]!;
    expect(() => service.revealModelProviderApiKey({ providerId: provider.providerId })).toThrow(
      'Provider API key is not configured',
    );
  });
});

function registerCustomProviderDiscoveryTests(): void {
  it('discovers a new provider with its draft key before any model or configuration is saved', async () => {
    const h = makeHarness({});
    const before = JSON.stringify(h.config);
    h.setDiscoverResult({ ok: true, models: [{ modelId: 'new-model' }] });
    await expect(
      h.service.discoverUserModelsCandidate({
        name: 'Draft gateway',
        baseUrl: 'https://draft.example/v1',
        apiKey: 'synthetic-draft-key',
        apiFormat: 'openai-completions',
      }),
    ).resolves.toEqual([{ modelId: 'new-model' }]);
    expect(h.discoverCalls).toEqual([
      expect.objectContaining({
        baseUrl: 'https://draft.example/v1',
        apiKey: 'synthetic-draft-key',
        api: 'openai-completions',
      }),
    ]);
    expect(JSON.stringify(h.config)).toBe(before);
    expect(h.testCalls).toEqual([]);
  });

  it('tests and discovers an edit candidate without mutating config or cache', async () => {
    const h = makeHarness({
      custom_provider: {
        work: {
          name: 'Work',
          api: 'openai-completions',
          options: {
            apiKey: CUSTOM_KEY,
            baseURL: 'https://saved.example/v1',
            headers: { 'X-Saved': 'one' },
          },
          models: { 'm-1': { name: 'Saved model' } },
        },
      },
    });
    h.setDiscoverResult({
      ok: true,
      models: [{ modelId: 'm-discovered', displayName: 'Discovered' }],
    });
    const revision = h.service.listUserProviders()[0]?.configRevision;
    if (!revision) throw new Error('missing provider revision');
    const savedConfig = JSON.stringify(h.config.custom_provider);
    const candidate = {
      providerId: 'custom_provider:work',
      expectedRevision: revision,
      name: 'Candidate',
      baseUrl: 'https://candidate.example/v1',
      apiKey: 'sk-candidate-key-12345678',
      apiFormat: 'openai-responses',
      headers: { 'X-Candidate': 'two' },
      removeHeaders: ['x-saved'],
      models: [{ modelId: 'm-1', displayName: 'Candidate model', effortOptions: ['xhigh'] }],
    };

    await expect(h.service.testUserModelCandidate(candidate, 'm-1')).resolves.toMatchObject({
      ok: true,
      status: { state: 'available' },
    });
    await expect(h.service.discoverUserModelsCandidate(candidate)).resolves.toEqual([
      { modelId: 'm-discovered', displayName: 'Discovered' },
    ]);

    expect(h.testCalls[0]?.target).toEqual({
      api: 'openai-responses',
      baseUrl: 'https://candidate.example/v1',
      apiKey: 'sk-candidate-key-12345678',
      modelId: 'm-1',
      headers: { 'X-Candidate': 'two' },
      effort: 'xhigh',
      outputLimit: 16_384,
      sessionId: expect.any(String),
    });
    expect(h.discoverCalls).toEqual([
      {
        api: 'openai-responses',
        baseUrl: 'https://candidate.example/v1',
        apiKey: 'sk-candidate-key-12345678',
        headers: { 'X-Candidate': 'two' },
      },
    ]);
    expect(JSON.stringify(h.config.custom_provider)).toBe(savedConfig);
    expect(h.cache.load().model_status).toEqual({});
    expect(h.cache.load().provider_status).toEqual({});
  });
}

function registerCustomProviderThinkEffortTests(): void {
  it('tests every configured Think Effort option for a draft model', async () => {
    const h = makeHarness();

    await expect(
      h.service.testUserModelCandidate(
        {
          name: 'Thinking Provider',
          baseUrl: 'https://api.example.com/v1',
          apiKey: CUSTOM_KEY,
          apiFormat: 'openai-responses',
          models: [
            {
              modelId: 'thinking-model',
              effortOptions: ['low', 'high', 'max'],
            },
          ],
        },
        'thinking-model',
      ),
    ).resolves.toMatchObject({ ok: true, status: { state: 'available' } });

    expect(h.testCalls.map((call) => call.target.effort)).toEqual(['low', 'high', 'max']);
    expect(new Set(h.testCalls.map((call) => call.key)).size).toBe(3);
  });

  it('tests an on/off Think Effort pair and reports the failing level', async () => {
    const h = makeHarness();
    h.setTestHandler(async (_key, target) =>
      target.effort === 'off'
        ? { ok: false, errorCode: 'http_400', errorMessage: 'disabled rejected' }
        : { ok: true },
    );

    const outcome = await h.service.testUserModelCandidate(
      {
        name: 'Acme Work',
        baseUrl: 'https://api.acme.example/v1',
        apiKey: CUSTOM_KEY,
        apiFormat: 'openai-completions',
        models: [{ modelId: 'acme-large', effortOptions: ['on', 'off'] }],
      },
      'acme-large',
    );

    expect(outcome).toMatchObject({
      ok: false,
      status: {
        state: 'failed',
        lastErrorCode: 'http_400',
        lastErrorMessage: 'Think Effort "off": disabled rejected',
      },
    });
    expect(h.testCalls.map((call) => call.target.effort)).toEqual(['off', 'on']);
  });

  it('probes a custom model with the default output limit when none is configured', async () => {
    const h = makeHarness();

    await h.service.testUserModelCandidate(
      {
        name: 'Acme Work',
        baseUrl: 'https://api.acme.example/v1',
        apiKey: CUSTOM_KEY,
        apiFormat: 'openai-completions',
        models: [{ modelId: 'acme-large', effortOptions: ['on', 'off'] }],
      },
      'acme-large',
    );

    // A real turn sends 16_384 here. A smaller probe budget fails the thinking
    // output floor upstream and reports a working model as unavailable.
    expect(h.testCalls.map((call) => call.target.outputLimit)).toEqual([16_384, 16_384]);
  });

  it('tests every Think Effort option and reports the failing level before saving', async () => {
    const h = makeHarness();
    h.setTestHandler(async (_key, target) =>
      target.effort === 'high'
        ? { ok: false, errorCode: 'http_400', errorMessage: 'HTTP 400' }
        : { ok: true },
    );

    const outcome = await h.service.saveUserModelProviderCandidate({
      candidate: {
        name: 'Thinking Provider',
        baseUrl: 'https://api.example.com/v1',
        apiKey: CUSTOM_KEY,
        apiFormat: 'openai-completions',
        models: [
          {
            modelId: 'thinking-model',
            effortOptions: ['low', 'high', 'max', 'xhigh'],
          },
        ],
      },
      modelId: 'thinking-model',
      saveAndUse: true,
    });

    expect(outcome).toMatchObject({
      ok: false,
      status: {
        state: 'failed',
        lastErrorCode: 'http_400',
        lastErrorMessage: 'Think Effort "high": HTTP 400',
      },
    });
    expect(h.testCalls.map((call) => call.target.effort)).toEqual(['low', 'high', 'xhigh', 'max']);
    expect(h.config.custom_provider).toBeUndefined();
    expect(h.cache.load().model_status).toEqual({});
  });

  it('tests every saved Think Effort option from the model refresh action', async () => {
    const h = makeHarness({
      custom_provider: {
        work: {
          api: 'anthropic-messages',
          options: { apiKey: CUSTOM_KEY, baseURL: 'https://api.example.com' },
          models: {
            'thinking-model': {
              thinking: { effortOptions: ['low', 'high', 'max'] },
            },
          },
        },
      },
    });

    await expect(
      h.service.testModel('custom_provider:work', 'thinking-model'),
    ).resolves.toMatchObject({ ok: true, status: { state: 'available' } });

    expect(h.testCalls.map((call) => call.target.effort)).toEqual(['low', 'high', 'max']);
    expect(h.cache.load().model_status['custom_provider:work/thinking-model']).toMatchObject({
      state: 'available',
    });
  });
}

describe('custom providers', () => {
  registerCustomProviderDiscoveryTests();
  registerCustomProviderThinkEffortTests();
});

describe('custom provider candidate persistence implicit thinking default', () => {
  it('defaults only newly added models through the public candidate save path', async () => {
    const h = makeHarness(
      {
        custom_provider: {
          work: {
            name: 'Work',
            api: 'openai-responses',
            options: { apiKey: CUSTOM_KEY, baseURL: 'https://api.example.com/v1' },
            models: { old: {} },
          },
        },
      },
      { implicitCustomProviderThinking: true },
    );
    const revision = h.service.listUserProviders()[0]?.configRevision;
    if (!revision) throw new Error('missing provider revision');

    await h.service.saveUserModelProviderCandidate({
      candidate: {
        providerId: 'custom_provider:work',
        expectedRevision: revision,
        name: 'Work',
        baseUrl: 'https://api.example.com/v1',
        apiKey: CUSTOM_KEY,
        apiFormat: 'openai-responses',
        models: [{ modelId: 'old' }, { modelId: 'added' }],
      },
      saveAndUse: false,
      skipConnectionTest: true,
    });

    expect(h.config.custom_provider?.work?.models?.old).toEqual({});
    expect(h.config.custom_provider?.work?.models?.added).toEqual({
      reasoning: true,
      thinking_config: { mode: 'switchable', default_value: 'true' },
    });
  });
});

describe('custom provider that follows the catalog', () => {
  const baseUrl = 'https://api.anthropic.com';
  const candidate = { name: 'Claude', baseUrl, apiKey: CUSTOM_KEY };

  it('tests and selects a catalog model without saving the list', async () => {
    const h = makeHarness();

    const outcome = await h.service.saveUserModelProviderCandidate({
      candidate,
      modelId: 'claude-opus-5',
      saveAndUse: true,
    });

    expect(outcome.ok).toBe(true);
    expect(h.testCalls[0]?.target).toMatchObject({ api: 'anthropic-messages' });
    const [key, provider] = Object.entries(h.config.custom_provider ?? {})[0] ?? [];
    expect(provider?.options?.baseURL).toBe(baseUrl);
    expect(provider).not.toHaveProperty('models');
    expect(provider).not.toHaveProperty('automaticModels');
    expect(h.config.defaultModel).toBe(`custom_provider:${key}/claude-opus-5`);
  });

  it('stays automatic after an edit and turns into a full list once models are chosen', async () => {
    const h = makeHarness({
      defaultModel: 'custom_provider:work/old',
      custom_provider: {
        work: {
          options: { apiKey: CUSTOM_KEY, baseURL: baseUrl },
          models: { newest: {}, old: { superseded: true, limit: { context: 5 } } },
          automaticModels: true,
        },
      },
    });
    const save = async (models?: Array<{ modelId: string }>) => {
      const view = h.service.listUserProviders()[0];
      await h.service.saveUserModelProviderCandidate({
        candidate: {
          providerId: 'custom_provider:work',
          expectedRevision: view?.configRevision,
          name: 'Renamed',
          baseUrl,
          ...(models ? { models } : {}),
        },
        skipConnectionTest: true,
      });
      return h.config.custom_provider?.work;
    };
    expect(h.service.listUserProviders()[0]).toMatchObject({ automaticModels: true });

    const chosen = await save([{ modelId: 'old' }]);
    expect(chosen?.models).toEqual({ old: { limit: { context: 5 } } });
    expect(chosen).not.toHaveProperty('automaticModels');

    h.config.custom_provider!.work!.automaticModels = true;
    const automatic = await save();
    expect(automatic?.name).toBe('Renamed');
    expect(automatic).not.toHaveProperty('models');
  });
});

describe('custom provider candidate persistence', () => {
  it.each(['https://api.z.ai', 'https://open.bigmodel.cn'])(
    'persists and resolves only the explicitly retried Coding Plan endpoint on %s',
    async (origin) => {
      const h = makeHarness();
      const generalUrl = `${origin}/api/paas/v4`;
      const codingUrl = `${origin}/api/coding/paas/v4`;
      const candidate = {
        name: 'GLM plan',
        apiKey: CUSTOM_KEY,
        baseUrl: generalUrl,
        apiFormat: 'openai-completions',
        models: [{ modelId: 'glm-5.3', toolCall: true }],
      };
      h.setTestResult({
        ok: false,
        errorCode: 'http_429',
        errorMessage: 'Insufficient balance',
      });
      const failed = await h.service.saveUserModelProviderCandidate({
        candidate,
        modelId: 'glm-5.3',
        saveAndUse: true,
      });
      expect(failed.ok).toBe(false);
      expect(h.config.custom_provider).toBeUndefined();
      expect(h.config.defaultModel).toBe('acme/acme-large');
      expect(h.testCalls.map(({ target }) => target.baseUrl)).toEqual([generalUrl]);

      h.setTestResult({ ok: true });
      const saved = await h.service.saveUserModelProviderCandidate({
        candidate: { ...candidate, baseUrl: codingUrl },
        modelId: 'glm-5.3',
        saveAndUse: true,
      });
      expect(saved.ok).toBe(true);
      const provider = saved.provider!.providerId;
      const providerKey = provider.replace('custom_provider:', '');
      expect(h.config.custom_provider?.[providerKey]?.options?.baseURL).toBe(codingUrl);
      expect(h.config.defaultModel).toBe(`${provider}/glm-5.3`);
      expect(h.testCalls.map(({ target }) => target.baseUrl)).toEqual([generalUrl, codingUrl]);
      // Custom provider resolution must use the persisted URL, not a similarly
      // named provider in the bundled inference registry.
      expect(
        planCustomProviderResolution({
          byok: h.config,
          provider,
          providerKey,
          modelId: 'glm-5.3',
        }),
      ).toMatchObject({
        baseUrl: codingUrl,
        api: 'openai-completions',
        apiKey: CUSTOM_KEY,
      });
    },
  );
});

describe('custom provider import admission', () => {
  it('rechecks process-local admission inside the config save transaction', async () => {
    const h = makeHarness();
    let admitted = true;
    const beforeCommit = vi.fn(() => {
      if (!admitted) throw new Error('Import cancelled');
    });
    const saving = h.service.saveUserModelProviderCandidate({
      candidate: {
        name: 'Import',
        baseUrl: 'https://fixture.example/v1',
        apiKey: CUSTOM_KEY,
        apiFormat: 'openai-completions',
        models: [{ modelId: 'fixture-model' }],
      },
      skipConnectionTest: true,
      beforeCommit,
    });
    admitted = false;
    await expect(saving).rejects.toThrow('Import cancelled');
    expect(beforeCommit).toHaveBeenCalled();
    expect(h.config.custom_provider).toBeUndefined();
    expect(h.testCalls).toEqual([]);
  });
});
