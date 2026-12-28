import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LocalRuntimeConfig } from '../../../infra/config/types.js';
import { LocalPermissionFacade } from './facade.js';
import { LocalPermissionRuleStore } from '../rules/rules.js';

const dataDirs: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const dataDir of dataDirs.splice(0)) rmSync(dataDir, { recursive: true, force: true });
});

function decide(
  permissionMode: LocalRuntimeConfig['permissionMode'],
  policyOwner: 'core' | 'engine',
) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'permission-facade-'));
  dataDirs.push(dataDir);
  const config = {
    dataDir,
    permissionMode,
    permission: { policyOwner },
  } as LocalRuntimeConfig;
  const facade = new LocalPermissionFacade({
    ruleStore: new LocalPermissionRuleStore(() => dataDir),
    pluginHookPermissionStore: {
      effective: async () => ({ rules: [], directories: [] }),
      applyAtomic: async () => undefined,
      clearSession: async () => undefined,
    },
    configGetter: () => config,
    getSessionById: async () => undefined,
    getLocalAgent: async () => undefined,
    platform: 'linux',
  });
  return facade.checkPermission({ toolName: 'bash', input: { command: 'npm publish' } });
}

describe('LocalPermissionFacade: an action no local rule decides', () => {
  it.each([
    ['auto', 'core'],
    ['auto', 'engine'],
    ['default', 'core'],
    ['default', 'engine'],
  ] as const)('asks the user in %s mode (%s policy), without any request', async (mode, owner) => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(decide(mode, owner)).resolves.toMatchObject({ behavior: 'ask' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
