import { describe, expect, it, vi } from 'vitest';

import { runAuraPluginCommand } from '../../src/cli/plugin-command.js';
import { AuraPluginApplication } from '../../src/plugin/application.js';
import { TuiPluginAccess } from '../../src/runtime/adapters/plugin-access.js';

const plugin = (name: string, installed: boolean) => ({
  pluginId: `${name}@local`,
  name,
  displayName: name,
  marketplace: 'local' as const,
  installed,
  enabled: installed,
  capabilities: { mcpServerCount: 0, skillCount: 1 },
});

describe('AuraPluginApplication', () => {
  it('partitions installed and available Plugins', async () => {
    const port = {
      listInstalledPlugins: vi.fn(async () => [plugin('legacy', true)]),
      listMarketplacePlugins: vi.fn(async () => [plugin('notes', false)]),
    };
    const application = new AuraPluginApplication(port as never);

    await expect(application.catalog({ includeAvailable: true })).resolves.toEqual({
      installed: [plugin('legacy', true)],
      available: [plugin('notes', false)],
    });
  });

  it('applies mutations through the Runtime owner and returns the committed state', async () => {
    const selected = plugin('docs', false);
    const port = {
      mutatePlugin: vi
        .fn()
        .mockResolvedValueOnce({ installed: true, enabled: true })
        .mockResolvedValueOnce({ installed: true, enabled: false })
        .mockResolvedValueOnce({ installed: false, enabled: false }),
      refreshPlugins: vi.fn(async () => undefined),
    };
    const application = new AuraPluginApplication(port as never);

    const installed = await application.install(selected);
    await expect(application.setEnabled(installed, false)).resolves.toMatchObject({
      installed: true,
      enabled: false,
    });
    await expect(application.remove(installed)).resolves.toMatchObject({
      installed: false,
      enabled: false,
    });
    await expect(application.refresh()).resolves.toBeUndefined();

    expect(port.mutatePlugin).toHaveBeenNthCalledWith(1, {
      action: 'install',
      plugin: { name: 'docs' },
    });
    expect(port.mutatePlugin).toHaveBeenNthCalledWith(2, {
      action: 'disable',
      plugin: { name: 'docs' },
    });
    expect(port.mutatePlugin).toHaveBeenNthCalledWith(3, {
      action: 'remove',
      plugin: { name: 'docs' },
    });
    expect(port.refreshPlugins).toHaveBeenCalledOnce();
  });
});

describe('plugin add <repository URL>', () => {
  const url = 'https://github.com/example/tools';
  const source = { repositoryUrl: url, commitSha: 'a'.repeat(40) };
  const setup = (canImport: boolean) => {
    const summary = {
      name: 'tools',
      capabilities: { mcpServerCount: 1, skillCount: 2, hookCount: 1 },
      installExists: true,
      enabled: true,
    };
    const cliService = {
      previewGithubPlugin: vi.fn(async () => ({
        source,
        plugin: { summary, skillCount: 2, mcpServerCount: 1, hasStdioMcp: true },
        diagnostics: [],
        packageSizeBytes: 1,
        canImport,
      })),
      importGithubPlugin: vi.fn(async () => ({ plugin: summary })),
    };
    const run = (selector = url) =>
      runAuraPluginCommand({
        version: 'test',
        request: { action: 'add', selector },
        createContext: async () => ({
          application: new AuraPluginApplication(new TuiPluginAccess(cliService as never)),
          dataDir: '/unused',
          shutdown: async () => undefined,
        }),
      });
    return { cliService, run };
  };

  it('imports the previewed commit and warns that the Plugin runs local commands', async () => {
    const { cliService, run } = setup(true);
    const output = await run();
    expect(cliService.importGithubPlugin).toHaveBeenCalledWith({ source });
    expect(output).toContain('[*] tools@local\tenabled');
    expect(output).toContain(`${url} @ ${source.commitSha}`);
    expect(output).toContain('2 Skills, 1 MCP servers, 0 subagents, 1 Hooks');
    expect(output).toContain('runs commands on your computer');
  });

  it('installs nothing when the repository has no usable capability or the marketplace is not local', async () => {
    const { cliService, run } = setup(false);
    await expect(run()).rejects.toThrow('no Skill, MCP server, or Hook');
    await expect(run('docs@official')).rejects.toThrow('Invalid Plugin selector: docs@official');
    expect(cliService.importGithubPlugin).not.toHaveBeenCalled();
  });
});
