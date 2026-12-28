import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach } from 'vitest';

import { Aura } from '../src/index.js';
import type { AuraOptions } from '../src/index.js';

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));

export const FAKE_AURA = join(fixtures, 'cli-package', 'aura.mjs');

export type Fixture = 'success-tools' | 'failed-upstream' | 'resumed' | 'cancelled';

export function fixture(name: Fixture): string {
  return join(fixtures, `${name}.jsonl`);
}

export function fixtureEvents(name: Fixture): Record<string, unknown>[] {
  return readFileSync(fixture(name), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'code-sdk-test-'));
  tempDirs.push(dir);
  return dir;
}

export interface FakeEnv {
  readonly FAKE_AURA_FIXTURE?: string;
  readonly FAKE_AURA_EXIT?: string;
  readonly FAKE_AURA_STDERR?: string;
  readonly FAKE_AURA_MODE?: 'normal' | 'wait-sigint' | 'ignore-signals' | 'hang';
  readonly FAKE_AURA_SPLIT?: string;
  readonly FAKE_AURA_PREFIX?: string;
  readonly FAKE_AURA_VERSION?: string;
  readonly FAKE_AURA_VERSION_LOG?: string;
  readonly FAKE_AURA_RECORD?: string;
  readonly FAKE_AURA_GRANDCHILD_PID?: string;
  readonly FAKE_AURA_SIGNAL_LOG?: string;
}

export function fakeClient(fake: FakeEnv, options: Omit<AuraOptions, 'env'> = {}): Aura {
  return new Aura({
    bin: FAKE_AURA,
    ...options,
    env: { PATH: process.env.PATH, ...fake },
  });
}

export interface Recorded {
  readonly argv: string[];
  readonly stdin: string;
  readonly env: { AURA_DATA_DIR: string | null };
  readonly promptFiles: Record<string, string>;
}

export function readRecord(path: string): Recorded {
  return JSON.parse(readFileSync(path, 'utf8')) as Recorded;
}
