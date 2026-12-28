import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getConfig, resetConfig } from '../src/config.js';
import { firstConfiguredModelKey, resolveDefaultModelKey } from '../src/model-availability.js';

let dataDir: string;

beforeEach(() => {
  dataDir = fs.mkdtempSync(join(os.tmpdir(), 'default-model-'));
  vi.stubEnv('AURA_DATA_DIR', dataDir);
  vi.stubEnv('__MAVIS_RUNTIME_DATA_DIR', dataDir);
  vi.stubEnv('__MAVIS_RUNTIME_MANAGED', '1');
  resetConfig();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetConfig();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('default model', () => {
  const acme = { options: { baseURL: 'https://acme.example/v1' }, models: { 'acme-off': { enabled: false }, 'acme-large': {} } };
  const custom_provider = { disabled: { ...acme, enabled: false }, acme };

  it('is the first enabled model of a configured provider when none is chosen', () => {
    expect(resolveDefaultModelKey({ custom_provider })).toBe('custom_provider:acme/acme-large');
    expect(resolveDefaultModelKey({ provider: { own: acme } })).toBe('own/acme-large');
  });

  it('keeps the chosen model while its provider is configured, and only then', () => {
    const chosen = 'custom_provider:acme/acme-unlisted';
    expect(resolveDefaultModelKey({ custom_provider, defaultModel: chosen })).toBe(chosen);
    expect(resolveDefaultModelKey({ custom_provider, defaultModel: 'gone/model' })).toBe(
      'custom_provider:acme/acme-large',
    );
  });

  it('has no model without a provider', () => {
    expect(firstConfiguredModelKey({})).toBeUndefined();
    expect(resolveDefaultModelKey({})).toBeUndefined();
  });
});

describe('getConfig', () => {
  it('seeds a new config without a provider or a default model', () => {
    const config = getConfig();
    expect(config.provider).toEqual({});
    expect(config.defaultModel).toBeUndefined();
  });

  it('ignores the keys of the removed built-in provider', () => {
    const document = yaml.dump({
      logLevel: 'debug',
      minimaxModelSource: 'token_plan',
      minimax_api: { apiKey: 'synthetic-key' },
      minimaxModelContextLimits: { old: -1 },
      defaultModel: 'minimax/old-model',
      provider: {
        minimax: {
          options: { authMode: 'managed-login', baseURL: 'https://old.example/v1' },
          models: { 'old-model': {} },
        },
      },
    });
    fs.writeFileSync(join(dataDir, 'config.yaml'), document, { mode: 0o600 });
    const config = getConfig();
    expect(config.logLevel).toBe('debug');
    expect(config.configIssues).toEqual([]);
    expect(firstConfiguredModelKey(config)).toBeUndefined();
    expect(fs.readFileSync(join(dataDir, 'config.yaml'), 'utf8')).toBe(document);
  });

  it('reports a failure to create the initial config', () => {
    const failure = Object.assign(new Error('synthetic create failure'), { code: 'EPERM' });
    vi.spyOn(fs, 'openSync').mockImplementation(() => {
      throw failure;
    });
    expect(() => getConfig()).toThrow(failure);
  });
});
