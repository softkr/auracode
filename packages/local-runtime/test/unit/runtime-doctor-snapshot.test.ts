import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildRuntimeDoctorSnapshot } from '../../src/api/host-support.js';
import type { LocalRuntimeConfig } from '../../src/config/types.js';

const PROVIDER = { name: 'Acme', options: { baseURL: 'https://api.acme.test/v1' } };
let dataDir: string;

beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'runtime-doctor-'));
});

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

function warnings(file: string, config: Partial<LocalRuntimeConfig>): unknown {
  writeFileSync(join(dataDir, 'config.yaml'), file);
  return buildRuntimeDoctorSnapshot({
    config: { ...config, dataDir } as LocalRuntimeConfig,
    runtimeMode: 'clean',
    runtimeOwnerKind: 'cli',
    runtimeOwnerId: 'test',
    capabilities: {},
    surfaces: {},
  }).warnings;
}

/** A provider set up with only a URL and a key: the file lists no models, the catalog fills them in. */
const FILE = (defaultModel: string) => `custom_provider:
  acme:
    name: Acme
    options:
      baseURL: https://api.acme.test/v1
defaultModel: ${defaultModel}
`;
const EFFECTIVE = {
  custom_provider: { acme: { ...PROVIDER, models: { 'acme-large': {} } } },
} as unknown as Partial<LocalRuntimeConfig>;

describe('buildRuntimeDoctorSnapshot warnings', () => {
  it('accepts a default model that comes from the catalog', () => {
    expect(warnings(FILE('custom_provider:acme/acme-large'), EFFECTIVE)).toEqual([]);
  });

  it('checks the default model of the file, not the model of the session', () => {
    const session = { ...EFFECTIVE, defaultModel: 'custom_provider:acme/acme-large' };
    expect(warnings(FILE('custom_provider:acme/gone'), session)).toEqual([
      'defaultModel "custom_provider:acme/gone" is not available; choose a configured provider/model.',
    ]);
  });

  it('reports a file that sets no usable default model', () => {
    expect(warnings('logLevel: info\n', {})).toEqual([
      'defaultModel must use the "provider/model" format.',
    ]);
  });
});
