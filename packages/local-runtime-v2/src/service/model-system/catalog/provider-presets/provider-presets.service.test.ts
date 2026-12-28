import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';

import { providerCompletionUrl, providerModelsUrls } from '../../connectivity/provider-request.js';
import { ProviderPresetCatalog } from './provider-presets.service.js';
import { modelsFromInputs } from '../../management/service-input.js';
import { buildModelEntry } from '../list-models.js';

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

function rawCatalog(modelId: string) {
  return {
    compatible: {
      name: 'Compatible API',
      npm: '@ai-sdk/openai-compatible',
      api: 'https://api.example.test/v1',
      models: { [modelId]: { name: modelId, tool_call: true } },
    },
  };
}

function snapshot(updatedAt: number, modelId: string) {
  return {
    version: 1,
    source: 'https://models.dev/api.json',
    updatedAt,
    catalog: rawCatalog(modelId),
  };
}

async function catalogPaths() {
  const root = await mkdtemp(join(tmpdir(), 'mavis-provider-presets-'));
  temporaryDirectories.push(root);
  const dataDir = join(root, 'data');
  const bundledCatalogPath = join(root, 'bundled.json.gz');
  await mkdir(join(dataDir, 'cache'), { recursive: true });
  return {
    dataDir,
    bundledCatalogPath,
    localCatalogPath: join(dataDir, 'cache', 'models-dev-catalog.json'),
  };
}

function providerCatalog(providerIds: readonly string[]) {
  return Object.fromEntries(
    providerIds.map((providerId) => [
      providerId,
      {
        name: providerId,
        npm: '@ai-sdk/openai-compatible',
        api: `https://${providerId}.example/v1`,
        models: { model: { name: 'Model', tool_call: true } },
      },
    ]),
  );
}

async function orderedProviderIds(providerIds: readonly string[], region: 'cn' | 'en') {
  const presets = await parsePresetsForTest(providerCatalog(providerIds), region);
  return presets.map((preset) => preset.providerId);
}

async function parsePresetsForTest(catalog: Record<string, unknown>, region: 'cn' | 'en' = 'cn') {
  const paths = await catalogPaths();
  await writeFile(
    paths.bundledCatalogPath,
    gzipSync(
      JSON.stringify({
        version: 1,
        source: 'https://models.dev/api.json',
        updatedAt: 1,
        catalog,
      }),
    ),
  );
  return new ProviderPresetCatalog({
    ...paths,
    regionGetter: () => region,
  }).listProviderPresets();
}

describe('models.dev Provider Presets', () => {
  it('distinguishes all Z.AI and Zhipu plans without changing catalog IDs or endpoints', async () => {
    const plans = [
      ['zai', 'Z.AI API', 'https://api.z.ai/api/paas/v4'],
      ['zai-coding-plan', 'Z.AI Coding Plan', 'https://api.z.ai/api/coding/paas/v4'],
      ['zhipuai', 'Zhipu AI API', 'https://open.bigmodel.cn/api/paas/v4'],
      [
        'zhipuai-coding-plan',
        'Zhipu AI Coding Plan',
        'https://open.bigmodel.cn/api/coding/paas/v4',
      ],
    ];
    const presets = await parsePresetsForTest(
      Object.fromEntries(
        plans.map(([id, , api]) => [
          id,
          {
            name: 'Ambiguous upstream label',
            npm: '@ai-sdk/openai-compatible',
            api,
            models: { 'glm-5.3': { name: 'GLM-5.3', tool_call: true } },
          },
        ]),
      ),
    );
    expect(presets).toHaveLength(4);
    for (const [providerId, name, baseUrl] of plans) {
      const preset = presets.find((item) => item.providerId === providerId);
      expect(preset).toMatchObject({
        providerId,
        name,
        baseUrl,
        apiFormat: 'openai-completions',
        models: [{ modelId: 'glm-5.3' }],
      });
      expect(providerCompletionUrl('openai-completions', preset!.baseUrl, 'glm-5.3')).toBe(
        `${baseUrl}/chat/completions`,
      );
    }
  });

  it('maps OpenRouter through its dedicated SDK package as OpenAI-compatible', async () => {
    const presets = await parsePresetsForTest({
      openrouter: {
        name: 'OpenRouter',
        npm: '@openrouter/ai-sdk-provider',
        api: 'https://openrouter.ai/api/v1',
        models: { auto: { name: 'Auto Router', tool_call: true } },
      },
      'openrouter-proxy-missing-api': {
        name: 'OpenRouter proxy without API',
        npm: '@openrouter/ai-sdk-provider',
        models: { model: { tool_call: true } },
      },
    });

    expect(
      presets.map(({ providerId, baseUrl, apiFormat }) => ({ providerId, baseUrl, apiFormat })),
    ).toEqual([
      {
        providerId: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        apiFormat: 'openai-completions',
      },
    ]);

    const openrouterWithoutApi = await parsePresetsForTest({
      openrouter: {
        name: 'OpenRouter',
        npm: '@openrouter/ai-sdk-provider',
        models: { auto: { name: 'Auto Router', tool_call: true } },
      },
    });
    expect(
      openrouterWithoutApi.map(({ providerId, baseUrl }) => ({ providerId, baseUrl })),
    ).toEqual([{ providerId: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' }]);
  });
});

describe('models.dev Provider Presets metadata', () => {
  it('builds each Provider icon URL from models.dev', async () => {
    const [preset] = await parsePresetsForTest(providerCatalog(['vendor.with.dots']));

    expect(preset?.iconUrl).toBe('https://models.dev/logos/vendor.with.dots.svg');
  });

  it('leaves out MiniMax providers but keeps aggregators that list their models', async () => {
    const presets = await parsePresetsForTest({
      ...providerCatalog(['minimax', 'minimax-cn', 'MiniMax-coding-plan', 'compatible']),
      openrouter: {
        name: 'OpenRouter',
        npm: '@openrouter/ai-sdk-provider',
        models: { 'minimax/minimax-m3': { name: 'MiniMax M3', tool_call: true } },
      },
    });

    expect(presets.map((preset) => preset.providerId)).toEqual(['compatible', 'openrouter']);
    expect(presets[1]?.models.map((model) => model.modelId)).toEqual(['minimax/minimax-m3']);
  });

  it('maps the three supported transports and normalizes their request bases', async () => {
    const messagesProviderId = 'anthropic';
    const presets = await parsePresetsForTest({
      openai: {
        name: 'OpenAI',
        npm: '@ai-sdk/openai',
        models: { gpt: { name: 'GPT', tool_call: true } },
      },
      compatible: {
        name: 'Compatible',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://compatible.example/v1/chat/completions',
        models: { chat: { name: 'Chat', tool_call: true } },
      },
      [messagesProviderId]: {
        name: 'Messages API',
        npm: '@ai-sdk/anthropic',
        models: { chat: { name: 'Chat', tool_call: true } },
      },
    });

    expect(
      presets.map(({ providerId, baseUrl, apiFormat }) => ({
        providerId,
        baseUrl,
        apiFormat,
      })),
    ).toEqual([
      {
        providerId: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiFormat: 'openai-responses',
      },
      {
        providerId: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
        apiFormat: 'anthropic-messages',
      },
      {
        providerId: 'compatible',
        baseUrl: 'https://compatible.example/v1',
        apiFormat: 'openai-completions',
      },
    ]);
    const messagesApiHost = 'https://api.anthropic.com';
    expect(
      presets.map((preset) => ({
        completion: providerCompletionUrl(preset.apiFormat, preset.baseUrl, 'chat'),
        models: providerModelsUrls(preset.apiFormat, preset.baseUrl),
      })),
    ).toEqual([
      {
        completion: 'https://api.openai.com/v1/responses',
        models: ['https://api.openai.com/v1/models'],
      },
      {
        completion: `${messagesApiHost}/v1/messages`,
        models: [`${messagesApiHost}/v1/models`, `${messagesApiHost}/models`],
      },
      {
        completion: 'https://compatible.example/v1/chat/completions',
        models: ['https://compatible.example/v1/models'],
      },
    ]);
  });

  it('keeps non-native transports only when they declare an API base', async () => {
    const presets = await parsePresetsForTest({
      meta: {
        name: 'Meta',
        npm: '@ai-sdk/openai',
        api: 'https://openai.meta.example/v1/responses',
        models: { llama: { name: 'Llama', tool_call: true } },
      },
      'openai-missing-api': {
        name: 'OpenAI-compatible without API',
        npm: '@ai-sdk/openai',
        models: { model: { tool_call: true } },
      },
      'messages-proxy': {
        name: 'Messages proxy',
        npm: '@ai-sdk/anthropic',
        api: 'https://messages.example/v1/messages',
        models: { chat: { name: 'Chat', tool_call: true } },
      },
      'messages-missing-api': {
        name: 'Messages-compatible without API',
        npm: '@ai-sdk/anthropic',
        models: { model: { tool_call: true } },
      },
    });

    expect(
      presets.map(({ providerId, baseUrl, apiFormat }) => ({
        providerId,
        baseUrl,
        apiFormat,
      })),
    ).toEqual([
      {
        providerId: 'messages-proxy',
        baseUrl: 'https://messages.example',
        apiFormat: 'anthropic-messages',
      },
      {
        providerId: 'meta',
        baseUrl: 'https://openai.meta.example/v1',
        apiFormat: 'openai-responses',
      },
    ]);
  });

  it('keeps opaque Provider IDs and only complete tool-capable presets', async () => {
    const presets = await parsePresetsForTest({
      'vendor.with.dots': {
        name: 'Vendor',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://vendor.example/v1',
        models: {
          unsupported: { name: 'Unsupported', tool_call: false },
          supported: {
            name: 'Supported',
            tool_call: true,
            attachment: true,
            reasoning: true,
            temperature: true,
            modalities: { input: ['text', 'image'], output: ['text'] },
            limit: { context: 128_000, output: 8_192 },
          },
        },
      },
      unsupportedNpm: {
        name: 'Unsupported npm',
        npm: '@ai-sdk/google-vertex',
        api: 'https://vertex.example',
        models: { model: { tool_call: true } },
      },
      unsafe: {
        name: 'Unsafe URL',
        npm: '@ai-sdk/openai-compatible',
        api: 'file:///tmp/provider',
        models: { model: { tool_call: true } },
      },
      empty: {
        name: 'No models',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://empty.example',
        models: {},
      },
    });

    expect(presets).toEqual([
      {
        providerId: 'vendor.with.dots',
        name: 'Vendor',
        baseUrl: 'https://vendor.example/v1',
        apiFormat: 'openai-completions',
        models: [
          {
            modelId: 'supported',
            displayName: 'Supported',
            attachment: true,
            reasoning: true,
            toolCall: true,
            temperature: true,
            modalities: { input: ['text', 'image'], output: ['text'] },
            limit: { context: 128_000, output: 8_192 },
          },
        ],
        iconUrl: 'https://models.dev/logos/vendor.with.dots.svg',
      },
    ]);
  });
});

describe('models.dev Google Gemini presets', () => {
  it('maps @ai-sdk/google to the Gemini API with the canonical versioned base', async () => {
    const presets = await parsePresetsForTest({
      google: {
        name: 'Google',
        npm: '@ai-sdk/google',
        models: {
          'gemini-3.5-flash': { name: 'Gemini 3.5 Flash', tool_call: true },
          'gemini-3.1-flash-live-preview': { name: 'Gemini 3.1 Live', tool_call: true },
        },
      },
      'gemini-gateway': {
        name: 'Gemini Gateway',
        npm: '@ai-sdk/google',
        api: 'https://gateway.example',
        models: { 'gemini-3.5-flash': { name: 'Gemini 3.5 Flash', tool_call: true } },
      },
      'gemini-gateway-without-api': {
        name: 'Gemini Gateway Without API',
        npm: '@ai-sdk/google',
        models: { 'gemini-3.5-flash': { name: 'Gemini 3.5 Flash', tool_call: true } },
      },
    });

    expect(
      presets.map(({ providerId, baseUrl, apiFormat }) => ({ providerId, baseUrl, apiFormat })),
    ).toEqual([
      {
        providerId: 'gemini-gateway',
        baseUrl: 'https://gateway.example/v1beta',
        apiFormat: 'google-generative-ai',
      },
      {
        providerId: 'google',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        apiFormat: 'google-generative-ai',
      },
    ]);
    const google = presets.find((preset) => preset.providerId === 'google');
    expect(google?.models.map((m) => m.modelId)).toEqual(['gemini-3.5-flash']);
    expect(providerCompletionUrl('google-generative-ai', google!.baseUrl, 'gemini-3.5-flash')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:streamGenerateContent?alt=sse',
    );
    expect(providerModelsUrls('google-generative-ai', google!.baseUrl)).toEqual([
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
    ]);
  });
});

describe('models.dev reasoning effort metadata', () => {
  it('parses declared reasoning effort options for Kimi K3 on both Moonshot providers', async () => {
    const k3 = {
      name: 'Kimi K3',
      tool_call: true,
      attachment: true,
      reasoning: true,
      reasoning_options: [{ type: 'toggle' }, { type: 'effort', values: ['low', 'high', 'max'] }],
      temperature: false,
      modalities: { input: ['text', 'image', 'video'], output: ['text'] },
      limit: { context: 1_048_576, output: 131_072 },
    };
    const presets = await parsePresetsForTest({
      moonshotai: {
        name: 'Moonshot AI',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://api.moonshot.ai/v1',
        models: {
          'kimi-k3': k3,
          'kimi-k2.6': {
            name: 'Kimi K2.6',
            tool_call: true,
            reasoning: true,
            reasoning_options: [{ type: 'toggle' }],
          },
          'kimi-k2.7-code': {
            name: 'Kimi K2.7 Code',
            tool_call: true,
            reasoning: true,
            reasoning_options: [],
          },
        },
      },
      'moonshotai-cn': {
        name: 'Moonshot AI China',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://api.moonshot.cn/v1',
        models: { 'kimi-k3': k3 },
      },
    });

    for (const providerId of ['moonshotai', 'moonshotai-cn'] as const) {
      const preset = presets.find((candidate) => candidate.providerId === providerId);
      expect(preset?.models.find((model) => model.modelId === 'kimi-k3')).toMatchObject({
        reasoning: true,
        effortOptions: ['low', 'high', 'max'],
      });
      if (!preset) throw new Error(`Missing preset ${providerId}`);
      const savedModel = modelsFromInputs(preset.models)['kimi-k3'];
      if (!savedModel) throw new Error(`Missing Kimi K3 model for ${providerId}`);
      expect(savedModel?.thinking).toEqual({ effortOptions: ['low', 'high', 'max'] });
      expect(
        buildModelEntry({
          providerId: `custom_provider:${providerId}`,
          modelId: 'kimi-k3',
          model: savedModel,
          selected: false,
          providerSource: 'custom_provider',
          providerKind: 'custom',
          providerName: preset.name,
        }).effortOptions,
      ).toEqual(['low', 'high', 'max']);
    }
    const moonshot = presets.find((candidate) => candidate.providerId === 'moonshotai');
    // A toggle-only or bare reasoning model can think, but declares no
    // selectable effort levels, so it must not gain effortOptions.
    for (const modelId of ['kimi-k2.6', 'kimi-k2.7-code'] as const) {
      const model = moonshot?.models.find((candidate) => candidate.modelId === modelId);
      expect(model).toMatchObject({ reasoning: true });
      expect(model).not.toHaveProperty('effortOptions');
    }
  });

  it('normalizes effort metadata without inventing or dropping declared levels', async () => {
    const [preset] = await parsePresetsForTest({
      compatible: {
        name: 'Compatible API',
        npm: '@ai-sdk/openai-compatible',
        api: 'https://api.example.test/v1',
        models: {
          custom: {
            name: 'Custom',
            tool_call: true,
            reasoning: true,
            reasoning_options: [
              null,
              {},
              { type: 'effort', values: 'high' },
              { type: 'effort', values: [' light ', 'light', '', ' ', 7, null, 'max'] },
            ],
          },
          'empty-effort': {
            name: 'Empty effort',
            tool_call: true,
            reasoning: true,
            reasoning_options: [{ type: 'effort', values: [] }],
          },
          'budget-only': {
            name: 'Budget only',
            tool_call: true,
            reasoning: true,
            reasoning_options: [{ type: 'budget_tokens', min: 128, max: 32_768 }],
          },
        },
      },
    });

    const model = (modelId: string) =>
      preset?.models.find((candidate) => candidate.modelId === modelId);
    // Unknown levels are preserved verbatim; blanks, duplicates and
    // non-strings never reach the roster.
    expect(model('custom')).toMatchObject({ effortOptions: ['light', 'max'] });
    expect(model('empty-effort')).not.toHaveProperty('effortOptions');
    expect(model('budget-only')).not.toHaveProperty('effortOptions');
  });

  it('drops the level below low from Gemini presets only', async () => {
    const efforts = { type: 'effort', values: ['minimal', 'low', 'medium', 'high'] };
    const presets = await parsePresetsForTest({
      google: {
        name: 'Google',
        npm: '@ai-sdk/google',
        models: {
          flash: { name: 'Flash', tool_call: true, reasoning_options: [efforts] },
          image: {
            name: 'Image',
            tool_call: true,
            reasoning_options: [{ type: 'effort', values: ['minimal'] }],
          },
        },
      },
      openai: {
        name: 'OpenAI',
        npm: '@ai-sdk/openai',
        models: { gpt: { name: 'GPT', tool_call: true, reasoning_options: [efforts] } },
      },
    });
    const models = new Map(
      presets.flatMap((preset) => preset.models.map((model) => [model.modelId, model])),
    );

    expect(models.get('flash')).toMatchObject({ effortOptions: ['low', 'medium', 'high'] });
    expect(models.get('image')).not.toHaveProperty('effortOptions');
    expect(models.get('gpt')).toMatchObject({ effortOptions: efforts.values });
  });
});

describe('models.dev Provider Preset snapshots', () => {
  it('lists the newest valid local snapshot', async () => {
    const paths = await catalogPaths();
    await writeFile(
      paths.bundledCatalogPath,
      gzipSync(JSON.stringify(snapshot(20, 'bundled-new'))),
    );
    await writeFile(paths.localCatalogPath, JSON.stringify(snapshot(10, 'local-old')));
    const catalog = new ProviderPresetCatalog({
      ...paths,
      regionGetter: () => 'cn',
    });

    await expect(catalog.listProviderPresets()).resolves.toMatchObject([
      { models: [{ modelId: 'bundled-new' }] },
    ]);

    await writeFile(paths.localCatalogPath, JSON.stringify(snapshot(30, 'local-new')));
    await expect(catalog.listProviderPresets()).resolves.toMatchObject([
      { models: [{ modelId: 'local-new' }] },
    ]);

    await writeFile(paths.localCatalogPath, '{not json');
    await expect(catalog.listProviderPresets()).resolves.toMatchObject([
      { models: [{ modelId: 'bundled-new' }] },
    ]);
  });
});

describe('models.dev model recency ranking', () => {
  function datedSnapshot(updatedAt: number, models: Record<string, string>) {
    return {
      version: 1,
      source: 'https://models.dev/api.json',
      updatedAt,
      catalog: {
        openai: {
          name: 'OpenAI',
          npm: '@ai-sdk/openai',
          models: Object.fromEntries(
            Object.entries(models).map(([modelId, date]) => [
              modelId,
              { name: modelId, tool_call: true, last_updated: date, release_date: date },
            ]),
          ),
        },
      },
    };
  }

  it('ranks with the cached snapshot', async () => {
    const paths = await catalogPaths();
    await writeFile(
      paths.localCatalogPath,
      JSON.stringify(datedSnapshot(1_000, { older: '2026-01-01', newer: '2026-08-01' })),
    );
    const catalog = new ProviderPresetCatalog({
      ...paths,
      regionGetter: () => 'en',
    });

    await expect(
      catalog.rankModelsByRecency({ modelIds: ['unknown', 'older', 'newer'] }),
    ).resolves.toEqual(['newer', 'older', 'unknown']);
  });

  it('ranks with the bundled snapshot when nothing is cached', async () => {
    const paths = await catalogPaths();
    await writeFile(
      paths.bundledCatalogPath,
      gzipSync(JSON.stringify(datedSnapshot(1, { a: '2026-01-01', b: '2026-02-01' }))),
    );
    const catalog = new ProviderPresetCatalog({
      ...paths,
      regionGetter: () => 'en',
    });

    await expect(catalog.rankModelsByRecency({ modelIds: ['a', 'b'] })).resolves.toEqual([
      'b',
      'a',
    ]);
  });

  it('stops waiting when the caller aborts', async () => {
    const paths = await catalogPaths();
    await writeFile(paths.localCatalogPath, JSON.stringify(datedSnapshot(1, { a: '2026-01-01' })));
    const catalog = new ProviderPresetCatalog({
      ...paths,
      regionGetter: () => 'en',
    });
    const controller = new AbortController();
    const ranking = catalog.rankModelsByRecency({ modelIds: ['a'], signal: controller.signal });
    controller.abort(new Error('closed'));
    await expect(ranking).rejects.toThrow('closed');
  });
});

describe('Provider Preset ordering', () => {
  it('pins the providers of each region ahead of the name-sorted rest', async () => {
    const cnPins = [
      'zhipuai-coding-plan',
      'zhipuai',
      'deepseek',
      'moonshotai-cn',
      'openai',
      'anthropic',
    ];
    await expect(
      orderedProviderIds(['tencent-coding-plan', 'zzz', 'aaa', ...cnPins], 'cn'),
    ).resolves.toEqual([...cnPins, 'aaa', 'tencent-coding-plan', 'zzz']);

    const globalPins = [
      'zai-coding-plan',
      'zai',
      'deepseek',
      'moonshotai',
      'openai',
      'anthropic',
    ];
    await expect(
      orderedProviderIds(['tencent-coding-plan', 'aaa', ...globalPins], 'en'),
    ).resolves.toEqual([...globalPins, 'aaa', 'tencent-coding-plan']);
  });
});
