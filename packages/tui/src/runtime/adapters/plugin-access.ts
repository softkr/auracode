import { buildPluginId } from '@mavis/shared/plugin-mention';
import type {
  CliService,
  InstalledPluginSummary,
  InstalledPluginSource,
  PluginMarketplaceSummary,
} from '@mavis/local-runtime-v2/cli-service';

import type {
  AuraImportedPlugin,
  AuraPluginRuntimeAccess,
  AuraPluginView,
} from '../../plugin/contract.js';

const PAGE_SIZE = 200;
const MAX_PAGES = 100;
const LOCAL_PLUGIN_SOURCE: InstalledPluginSource = 2;

export class TuiPluginAccess implements AuraPluginRuntimeAccess {
  constructor(private readonly cliService: CliService) {}

  async listInstalledPlugins(): Promise<readonly AuraPluginView[]> {
    const plugins = await collectPages((cursor) =>
      this.cliService.listInstalledPlugins({
        limit: PAGE_SIZE,
        ...(cursor ? { cursor } : {}),
      }),
    );
    return plugins.flatMap((plugin) => {
      const view = toPluginView(plugin, true);
      return view ? [view] : [];
    });
  }

  async listMarketplacePlugins(): Promise<readonly AuraPluginView[]> {
    const plugins = await collectPages((cursor) =>
      this.cliService.listMarketplacePlugins({
        source: LOCAL_PLUGIN_SOURCE,
        limit: PAGE_SIZE,
        ...(cursor ? { cursor } : {}),
      }),
    );
    return plugins.flatMap((plugin) => {
      const view = toPluginView(plugin, plugin.installExists);
      return view ? [view] : [];
    });
  }

  async mutatePlugin(
    input: Parameters<AuraPluginRuntimeAccess['mutatePlugin']>[0],
  ): Promise<{ readonly installed: boolean; readonly enabled: boolean }> {
    const request = { pluginName: input.plugin.name, source: LOCAL_PLUGIN_SOURCE };
    const response = await this.cliService[mutationMethod(input.action)](request);
    return { installed: response.installExists, enabled: response.enabled };
  }

  async importPlugin(url: string): Promise<AuraImportedPlugin> {
    const preview = await this.cliService.previewGithubPlugin({ url });
    if (!preview.canImport) {
      throw new Error('This Plugin has no Skill, MCP server, or Hook that Aura Code can use.');
    }
    // The preview pinned a commit; the import downloads that same commit.
    const imported = await this.cliService.importGithubPlugin({ source: preview.source });
    const plugin = toPluginView(imported.plugin, imported.plugin.installExists);
    if (!plugin) throw new Error('The imported Plugin has no name.');
    return {
      plugin,
      repositoryUrl: preview.source.repositoryUrl,
      commitSha: preview.source.commitSha,
      hasStdioMcp: preview.plugin.hasStdioMcp,
    };
  }

  async refreshPlugins(): Promise<void> {
    await this.cliService.refreshPlugins();
  }
}

function mutationMethod(action: Parameters<AuraPluginRuntimeAccess['mutatePlugin']>[0]['action']) {
  return {
    install: 'installPlugin',
    remove: 'uninstallPlugin',
    enable: 'enablePlugin',
    disable: 'disablePlugin',
  }[action] as 'installPlugin' | 'uninstallPlugin' | 'enablePlugin' | 'disablePlugin';
}

async function collectPages<T>(
  load: (cursor?: string) => Promise<{
    readonly plugins: readonly T[];
    readonly hasMore?: boolean;
    readonly nextCursor?: string;
  }>,
): Promise<T[]> {
  const result: T[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await load(cursor);
    result.push(...response.plugins);
    const next = response.nextCursor?.trim();
    if (!response.hasMore || !next || seenCursors.has(next)) return result;
    seenCursors.add(next);
    cursor = next;
  }
  throw new Error(`Plugin catalog exceeded ${MAX_PAGES} pages.`);
}

function toPluginView(
  plugin: InstalledPluginSummary | PluginMarketplaceSummary,
  installed: boolean,
): AuraPluginView | undefined {
  const name = plugin.name.trim();
  if (!name) return undefined;
  return {
    pluginId: buildPluginId(name, 'local'),
    name,
    displayName: plugin.displayName?.trim() || name,
    marketplace: 'local',
    ...(plugin.version?.trim() ? { version: plugin.version.trim() } : {}),
    ...(plugin.description?.trim() ? { description: plugin.description.trim() } : {}),
    ...(plugin.author?.trim() ? { author: plugin.author.trim() } : {}),
    installed,
    enabled: plugin.enabled,
    ...(plugin.unavailableReason ? { unavailableReason: plugin.unavailableReason } : {}),
    capabilities: {
      mcpServerCount: plugin.capabilities.mcpServerCount,
      skillCount: plugin.capabilities.skillCount,
      ...(plugin.capabilities.agentCount ? { agentCount: plugin.capabilities.agentCount } : {}),
      ...(plugin.capabilities.hookCount ? { hookCount: plugin.capabilities.hookCount } : {}),
    },
  };
}
