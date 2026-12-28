import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { withCatalogModels } from '../src/catalog-models.js';
import type { CustomProviderConfig } from '../src/config.js';

const model = (family: string, release_date: string, extra: Record<string, unknown> = {}) => ({
  name: family,
  family,
  release_date,
  tool_call: true,
  reasoning: true,
  limit: { context: 1_000_000, output: 128_000 },
  ...extra,
});
const CATALOG = {
  anthropic: {
    npm: '@ai-sdk/anthropic',
    models: {
      'claude-opus-5': model('claude-opus', '2026-07-01'),
      'claude-opus-5-6': model('claude-opus', '2026-12-01'),
      'claude-opus-6-beta': model('claude-opus', '2026-12-20', { status: 'deprecated' }),
      'claude-haiku-5-5': model('claude-haiku', '2026-11-01'),
      'claude-haiku-5-5-20261115': model('claude-haiku', '2026-11-15'),
      'claude-haiku-5-5-healthcare': model('claude-haiku', '2026-11-20'),
      'claude-embed': model('claude-embed', '2026-12-01', { tool_call: false }),
    },
  },
  deepseek: {
    npm: '@ai-sdk/openai-compatible',
    api: 'https://api.deepseek.com',
    models: { 'deepseek-flash': model('deepseek-flash', '2026-10-01') },
  },
};

const NEWER_THAN_BUNDLED = Number.MAX_SAFE_INTEGER;

let dataDir: string;

function writeSnapshot(content: string): void {
  mkdirSync(join(dataDir, 'cache'), { recursive: true });
  writeFileSync(join(dataDir, 'cache', 'models-dev-catalog.json'), content);
}

function load(provider: CustomProviderConfig): CustomProviderConfig | undefined {
  return withCatalogModels({ provider }, dataDir)?.provider;
}

const listedIds = (provider: CustomProviderConfig | undefined) =>
  Object.entries(provider?.models ?? {})
    .filter(([, entry]) => !entry.superseded)
    .map(([id]) => id);

beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'catalog-models-'));
  writeSnapshot(JSON.stringify({ version: 1, updatedAt: NEWER_THAN_BUNDLED, catalog: CATALOG }));
});

afterEach(() => rmSync(dataDir, { recursive: true, force: true }));

describe('withCatalogModels', () => {
  it.each(['https://api.anthropic.com', 'https://API.anthropic.com/v1/'])(
    'lists the newest model of each family for %s and keeps the others callable',
    (baseURL) => {
      const provider = load({ options: { baseURL } });

      expect(listedIds(provider)).toEqual(['claude-opus-5-6', 'claude-haiku-5-5']);
      expect(provider).toMatchObject({
        api: 'anthropic-messages',
        automaticModels: true,
        models: {
          'claude-opus-5-6': { limit: { context: 1_000_000, output: 128_000 }, reasoning: true },
          'claude-opus-5': { superseded: true },
          'claude-opus-6-beta': { superseded: true },
          'claude-haiku-5-5-20261115': { superseded: true },
        },
      });
      expect(provider?.models).not.toHaveProperty('claude-embed');
    },
  );

  it('keeps a configured API format', () => {
    const provider = load({ api: 'openai-responses', options: { baseURL: 'https://api.deepseek.com/v1' } });

    expect(provider?.api).toBe('openai-responses');
    expect(listedIds(provider)).toEqual(['deepseek-flash']);
  });

  it.each<[string, CustomProviderConfig]>([
    ['its own models', { options: { baseURL: 'https://api.anthropic.com' }, models: { mine: {} } }],
    ['an unknown URL', { options: { baseURL: 'https://relay.example/v1' } }],
    ['no URL', {}],
    ['OAuth', { kind: 'oauth', options: { baseURL: 'https://api.anthropic.com' } }],
  ])('leaves a provider with %s unchanged', (_case, provider) => {
    expect(load(provider)).toEqual(provider);
  });

  it('uses the bundled snapshot when the downloaded one is older', () => {
    const options = { baseURL: 'https://api.deepseek.com' };
    expect(listedIds(load({ options }))).toEqual(['deepseek-flash']);

    writeSnapshot(JSON.stringify({ version: 1, updatedAt: 1, catalog: CATALOG }));

    const listed = listedIds(load({ options }));
    expect(listed).not.toEqual([]);
    expect(listed).not.toEqual(['deepseek-flash']);
  });

  it.each(['{damaged', '{"version":2,"catalog":{}}'])(
    'uses the bundled snapshot when the downloaded one is %s',
    (content) => {
      writeSnapshot(content);

      expect(listedIds(load({ options: { baseURL: 'https://api.anthropic.com' } }))).not.toEqual([]);
    },
  );
});
