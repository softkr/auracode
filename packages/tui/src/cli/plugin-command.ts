import path from 'node:path';

import { AuraPluginApplication } from '../plugin/application.js';
import type {
  AuraImportedPlugin,
  AuraPluginCatalog,
  AuraPluginCliRequest,
  AuraPluginView,
} from '../plugin/contract.js';
import { prepareTuiDataDir } from '../runtime/data-dir.js';
import { createTuiRuntime, shutdownTuiRuntime } from '../runtime/lifecycle.js';

interface AuraPluginCommandApplication {
  catalog(input: { readonly includeAvailable: boolean }): Promise<AuraPluginCatalog>;
  install(plugin: AuraPluginView): Promise<AuraPluginView>;
  importFromUrl(url: string): Promise<AuraImportedPlugin>;
  remove(plugin: AuraPluginView): Promise<AuraPluginView>;
  setEnabled(plugin: AuraPluginView, enabled: boolean): Promise<AuraPluginView>;
  refresh(): Promise<void>;
}

interface AuraPluginCommandContext {
  readonly application: AuraPluginCommandApplication;
  readonly dataDir: string;
  shutdown(): Promise<void>;
}

export interface RunAuraPluginCommandOptions {
  readonly version: string;
  readonly request: AuraPluginCliRequest;
  readonly lane?: string;
  readonly createContext?: (lane?: string) => Promise<AuraPluginCommandContext>;
}

const GIT_URL = /^https:\/\//iu;

export async function runAuraPluginCommand(
  options: RunAuraPluginCommandOptions,
): Promise<string> {
  const context = options.createContext
    ? await options.createContext(options.lane)
    : await createPluginCommandContext(options.version, options.lane);
  try {
    const request = options.request;
    if (request.action === 'marketplace-list') {
      const marketplaces = [
        { name: 'local', kind: 'directory', path: path.join(context.dataDir, 'plugins') },
      ];
      return request.json
        ? JSON.stringify(marketplaces, null, 2)
        : marketplaces.map((entry) => `${entry.name}\t${entry.kind}\t${entry.path}`).join('\n');
    }
    if (request.action === 'marketplace-upgrade') {
      await context.application.refresh();
      const result = { marketplace: 'all', refreshed: true };
      return request.json ? JSON.stringify(result, null, 2) : 'Refreshed all Plugin sources.';
    }
    if (request.action === 'add' && GIT_URL.test(request.selector.trim())) {
      const imported = await context.application.importFromUrl(request.selector.trim());
      return request.json
        ? JSON.stringify(
            {
              ...toCliPlugin(imported.plugin),
              source: { repositoryUrl: imported.repositoryUrl, commitSha: imported.commitSha },
              startsLocalMcp: imported.hasStdioMcp,
            },
            null,
            2,
          )
        : formatImportedPlugin(imported);
    }
    if (request.action !== 'list') {
      const name = parseSelector(request.selector);
      const catalog = await context.application.catalog({
        includeAvailable: request.action === 'add',
      });
      const plugin = selectPlugin(
        request.action === 'add' ? [...catalog.installed, ...catalog.available] : catalog.installed,
        name,
      );
      const result =
        request.action === 'add'
          ? await context.application.install(plugin)
          : request.action === 'remove'
            ? await context.application.remove(plugin)
            : await context.application.setEnabled(plugin, request.action === 'enable');
      return request.json ? JSON.stringify(toCliPlugin(result), null, 2) : formatPlugin(result);
    }
    const catalog = await context.application.catalog({
      includeAvailable: Boolean(request.available),
    });
    if (request.json) {
      return JSON.stringify(
        {
          installed: catalog.installed.map(toCliPlugin),
          available: catalog.available.map(toCliPlugin),
        },
        null,
        2,
      );
    }
    return formatPluginRows(catalog);
  } finally {
    await context.shutdown();
  }
}

function formatImportedPlugin(imported: AuraImportedPlugin): string {
  const { skillCount, mcpServerCount, agentCount = 0, hookCount = 0 } = imported.plugin.capabilities;
  return [
    formatPlugin(imported.plugin),
    `Source: ${imported.repositoryUrl} @ ${imported.commitSha}`,
    `Contains: ${skillCount} Skills, ${mcpServerCount} MCP servers, ${agentCount} subagents, ${hookCount} Hooks`,
    ...(imported.hasStdioMcp || hookCount > 0
      ? [
          `Warning: this Plugin runs commands on your computer. Review its source, or turn it off with: aura plugin disable ${imported.plugin.pluginId}`,
        ]
      : []),
  ].join('\n');
}

function toCliPlugin(plugin: AuraPluginView) {
  return {
    pluginId: plugin.pluginId,
    name: plugin.name,
    displayName: plugin.displayName,
    marketplaceName: plugin.marketplace,
    ...(plugin.version ? { version: plugin.version } : {}),
    ...(plugin.description ? { description: plugin.description } : {}),
    ...(plugin.author ? { author: plugin.author } : {}),
    installed: plugin.installed,
    enabled: plugin.enabled,
    capabilities: plugin.capabilities,
  };
}

function formatPluginRows(catalog: AuraPluginCatalog): string {
  return [...catalog.installed, ...catalog.available]
    .map((plugin) => {
      const marker = plugin.enabled ? '[*]' : plugin.installed ? '[-]' : '[ ]';
      const state = plugin.installed ? (plugin.enabled ? 'enabled' : 'disabled') : 'available';
      const availability =
        plugin.unavailableReason === 'FORBIDDEN_BY_CONFIG'
          ? ' (blocked locally by config)'
          : plugin.unavailableReason
            ? ` (unavailable: ${plugin.unavailableReason.replace(/[\x00-\x1f\x7f]/g, ' ')})`
            : '';
      return `${marker} ${plugin.pluginId}\t${state}${availability}`;
    })
    .join('\n');
}

function formatPlugin(plugin: AuraPluginView): string {
  return formatPluginRows({
    installed: plugin.installed ? [plugin] : [],
    available: plugin.installed ? [] : [plugin],
  });
}

function parseSelector(selector: string): string {
  const name = /^([^@]+?)(?:@local)?$/.exec(selector.trim())?.[1];
  if (!name) throw new Error(`Invalid Plugin selector: ${selector}`);
  return name;
}

function selectPlugin(plugins: readonly AuraPluginView[], name: string): AuraPluginView {
  const match = plugins.find((plugin) => plugin.name === name);
  if (!match) throw new Error(`Plugin not found: ${name}`);
  return match;
}

async function createPluginCommandContext(
  version: string = 'unknown',
  lane?: string,
): Promise<AuraPluginCommandContext> {
  const dataDir = await prepareTuiDataDir();
  const runtime = await createTuiRuntime({
    dataDir,
    workspaceDir: process.cwd(),
    version,
    surface: 'headless',
    ...(lane ? { lane } : {}),
  });
  return {
    application: new AuraPluginApplication(runtime.adapter),
    dataDir,
    shutdown: async () => {
      await shutdownTuiRuntime(runtime);
    },
  };
}
