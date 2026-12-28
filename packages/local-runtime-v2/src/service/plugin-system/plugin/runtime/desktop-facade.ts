import {
  InstalledPluginSource,
  MarketplaceCategory,
  type GetMarketplacePluginInput,
  type GetMarketplacePluginResult,
  type ImportGithubPluginInput,
  type ImportGithubPluginResult,
  type InstalledPluginSummary,
  type ListEnabledPluginsInput,
  type ListEnabledPluginsResult,
  type ListInstalledPluginsInput,
  type ListInstalledPluginsResult,
  type ListMarketplacePluginsInput,
  type ListMarketplacePluginsResult,
  type MutatePluginInput,
  type MutatePluginResult,
  type PluginMarketplaceDetail,
  type PluginMarketplaceSummary,
  type PreviewGithubPluginInput,
  type PreviewGithubPluginResult,
} from '@mavis/protocol/local';

import type { LocalPluginMutationResult, PluginSystem } from '../../plugin-system.js';
import type { EnabledPluginSkillSummary, PluginServiceMetrics } from '../../contracts.js';
import type { PluginSnapshot } from './snapshot-builder.js';
import type { MarketplaceCategoryName, ReadPluginPackage } from '../package/types.js';
import type { GithubPluginImporter } from '../import/github-plugin-importer.js';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const BUILTIN_AGENT_PLUGIN_ICON_URL = 'aura-builtin://plugin-icons/github';

type PluginMutationAction = 'install' | 'uninstall' | 'enable' | 'disable';

export interface PluginDesktopFacadeOptions {
  readonly system: PluginSystem;
  readonly metrics?: PluginServiceMetrics;
  readonly githubImporter?: GithubPluginImporter;
}

export class PluginDesktopFacadeError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'PluginDesktopFacadeError';
  }
}

/** Desktop projection over the accepted local snapshot. */
export class PluginDesktopFacade {
  constructor(private readonly options: PluginDesktopFacadeOptions) {}

  refresh(): Promise<void> {
    return this.options.system.refresh();
  }

  setLocalPluginEnabled(name: string, enabled: boolean): Promise<LocalPluginMutationResult> {
    return this.options.system.setLocalPluginEnabled(name, enabled);
  }

  uninstallLocalPlugin(name: string): Promise<LocalPluginMutationResult> {
    return this.options.system.uninstallLocalPlugin(name);
  }

  async listMarketplacePlugins(
    req: ListMarketplacePluginsInput,
  ): Promise<ListMarketplacePluginsResult> {
    assertLocalSource(req.source);
    const localSnapshot = await this.options.system.refreshLocalPluginsForMarketplace({
      // The watcher invalidates this projection for real filesystem changes.
      // Search/filter/pagination must not repeatedly hash every local package.
      reuseCached: true,
    });
    return localMarketplacePage(localSnapshot, req);
  }

  async getMarketplacePlugin(req: GetMarketplacePluginInput): Promise<GetMarketplacePluginResult> {
    assertLocalSource(req.source);
    const localSnapshot = await this.options.system.refreshLocalPluginsForMarketplace({
      reuseCached: true,
    });
    const plugin = localPluginDetail(localSnapshot, req.pluginName);
    if (!plugin) throw new PluginDesktopFacadeError('PLUGIN_NOT_FOUND');
    return { plugin };
  }

  async listInstalledPlugins(req: ListInstalledPluginsInput): Promise<ListInstalledPluginsResult> {
    const filter = normalizedKeyword(req.keyword);
    const limit = pageLimit(req.limit);
    const cursor = decodeInstalledCursor(req.cursor, filter);
    // Management polling reads the watcher-maintained projection. A full
    // hash scan is reserved for a cache miss or explicit refresh.
    const localSnapshot = await this.options.system.refreshLocalPluginsForMarketplace({
      reuseCached: true,
    });
    return installedSnapshotPage(
      localInstalledItems(localSnapshot, filter),
      filter,
      limit,
      cursor?.stage === 'snapshot' ? cursor.offset : 0,
    );
  }

  async listEnabledPlugins(_req: ListEnabledPluginsInput): Promise<ListEnabledPluginsResult> {
    const names = new Set<string>();
    const plugins = this.options.system.currentSnapshot.enabledPlugins.flatMap((plugin) => {
      const key = normalizedName(plugin.name);
      if (names.has(key)) return [];
      names.add(key);
      return [
        {
          name: plugin.name,
          ...(plugin.displayName ? { displayName: plugin.displayName } : {}),
          ...optionalPluginIcon(plugin),
        },
      ];
    });
    return { plugins };
  }

  async listEnabledPluginSkillSummaries(): Promise<readonly EnabledPluginSkillSummary[]> {
    const enabledPlugins = new Map(
      this.options.system.currentSnapshot.enabledPlugins.map((plugin) => [
        normalizedName(plugin.name),
        plugin,
      ]),
    );
    const skills = this.options.system.currentSnapshot.turnCapabilities.skills.flatMap((skill) => {
      const plugin = enabledPlugins.get(normalizedName(skill.pluginName));
      if (!plugin) return [];
      const runtimeName = skill.name.trim();
      const pluginName = skill.pluginName.trim();
      const skillName = runtimeName.startsWith(`${pluginName}:`)
        ? runtimeName.slice(pluginName.length + 1)
        : runtimeName;
      if (!runtimeName || !pluginName || !skillName) return [];
      return [
        {
          runtimeName,
          pluginName,
          skillName,
          ...(plugin.displayName ? { pluginDisplayName: plugin.displayName } : {}),
          ...optionalPluginSkillIcon(plugin),
          description: skill.description,
        },
      ];
    });
    return skills;
  }

  installPlugin(req: MutatePluginInput): Promise<MutatePluginResult> {
    return this.mutate(req, 'install');
  }

  uninstallPlugin(req: MutatePluginInput): Promise<MutatePluginResult> {
    return this.mutate(req, 'uninstall');
  }

  enablePlugin(req: MutatePluginInput): Promise<MutatePluginResult> {
    return this.mutate(req, 'enable');
  }

  disablePlugin(req: MutatePluginInput): Promise<MutatePluginResult> {
    return this.mutate(req, 'disable');
  }

  async previewGithubPlugin(
    req: PreviewGithubPluginInput,
    signal?: AbortSignal,
  ): Promise<PreviewGithubPluginResult> {
    if (!this.options.githubImporter) {
      throw new PluginDesktopFacadeError('PLUGIN_IMPORT_UNAVAILABLE');
    }
    const startedAt = Date.now();
    let status = 'success';
    try {
      const preview = await this.options.githubImporter.preview(req.url, signal);
      return {
        source: preview.source,
        plugin: {
          summary: pluginPackageSummary(preview.plugin, false, false),
          skillCount: preview.plugin.skills.length,
          mcpServerCount: preview.plugin.mcpServers.length,
          hasStdioMcp: preview.plugin.mcpServers.some(
            (server) => declaredTransport(server.configJson) === 'stdio',
          ),
        },
        diagnostics: [...preview.plugin.diagnostics],
        packageSizeBytes: preview.packageSizeBytes,
        canImport: preview.canImport,
      };
    } catch (error) {
      status = signal?.aborted ? 'cancelled' : 'error';
      throw error;
    } finally {
      const tags = { status };
      this.options.metrics?.incr('plugin_github_preview_total', tags);
      this.options.metrics?.latency(
        'plugin_github_preview_duration_ms',
        Date.now() - startedAt,
        tags,
      );
    }
  }

  async importGithubPlugin(req: ImportGithubPluginInput): Promise<ImportGithubPluginResult> {
    const startedAt = Date.now();
    let status = 'success';
    try {
      const plugin = await this.options.system.importGithubPlugin(req.source);
      return { plugin: pluginPackageSummary(plugin, true, true) };
    } catch (error) {
      status = 'error';
      throw error;
    } finally {
      const tags = { status };
      this.options.metrics?.incr('plugin_github_import_total', tags);
      this.options.metrics?.latency(
        'plugin_github_import_duration_ms',
        Date.now() - startedAt,
        tags,
      );
    }
  }

  private async mutate(
    req: MutatePluginInput,
    action: PluginMutationAction,
  ): Promise<MutatePluginResult> {
    assertLocalSource(req.source);
    const startedAt = Date.now();
    let status = 'success';
    try {
      return await this.mutateLocal(req, action);
    } catch (error) {
      status = 'error';
      throw error;
    } finally {
      const tags = { source: 'local', action, status };
      this.options.metrics?.incr('plugin_mutation_total', tags);
      this.options.metrics?.latency('plugin_mutation_duration_ms', Date.now() - startedAt, tags);
    }
  }

  private async mutateLocal(
    req: MutatePluginInput,
    action: PluginMutationAction,
  ): Promise<MutatePluginResult> {
    if (action === 'install') {
      throw new PluginDesktopFacadeError('LOCAL_PLUGIN_INSTALL_UNSUPPORTED');
    }
    const result =
      action === 'uninstall'
        ? await this.options.system.uninstallLocalPlugin(req.pluginName)
        : await this.options.system.setLocalPluginEnabled(req.pluginName, action === 'enable');
    return {
      source: InstalledPluginSource.LOCAL,
      installExists: result.installExists,
      enabled: result.enabled,
    };
  }
}

function localMarketplacePage(
  snapshot: PluginSnapshot,
  req: ListMarketplacePluginsInput,
): {
  plugins: PluginMarketplaceSummary[];
  nextCursor?: string;
  hasMore: boolean;
  pluginTotal: number;
} {
  const filter = normalizedKeyword(req.keyword);
  const category = req.category;
  const categoryKey = category ?? -1;
  const cursor = decodeLocalCursor(req.cursor, filter, categoryKey);
  const limit = pageLimit(req.limit);
  const items = snapshot.localPlugins
    .filter((plugin) =>
      pluginMatchesKeyword([plugin.name, plugin.displayName, plugin.description], filter),
    )
    .filter((plugin) => category === undefined || category === categoryId(plugin.plugin.category))
    .map(localMarketplaceSummary);
  const offset = cursor?.offset ?? 0;
  const plugins = items.slice(offset, offset + limit);
  const nextOffset = offset + plugins.length;
  const hasMore = nextOffset < items.length;
  return {
    plugins,
    hasMore,
    pluginTotal: items.length,
    ...(hasMore
      ? {
          nextCursor: encodeCursor({
            version: 1,
            kind: 'marketplace-local',
            filter,
            category: categoryKey,
            offset: nextOffset,
          }),
        }
      : {}),
  };
}

function installedSnapshotPage(
  items: readonly InstalledPluginSummary[],
  filter: string,
  limit: number,
  offset: number,
): ListInstalledPluginsResult {
  const plugins = items.slice(offset, offset + limit);
  const nextOffset = offset + plugins.length;
  const hasMore = nextOffset < items.length;
  return {
    plugins,
    hasMore,
    ...(hasMore
      ? {
          nextCursor: encodeCursor({
            version: 1,
            kind: 'installed',
            filter,
            stage: 'snapshot',
            offset: nextOffset,
          }),
        }
      : {}),
  };
}

function localInstalledItems(snapshot: PluginSnapshot, filter: string): InstalledPluginSummary[] {
  const reserved = new Set<string>();
  return snapshot.localPlugins.flatMap((plugin) => {
    const key = normalizedName(plugin.name);
    if (
      !pluginMatchesKeyword([plugin.name, plugin.displayName, plugin.description], filter) ||
      reserved.has(key)
    ) {
      return [];
    }
    reserved.add(key);
    const summary = localMarketplaceSummary(plugin);
    return [
      {
        name: summary.name,
        ...(summary.version ? { version: summary.version } : {}),
        ...(summary.displayName ? { displayName: summary.displayName } : {}),
        ...(summary.description ? { description: summary.description } : {}),
        ...(summary.author ? { author: summary.author } : {}),
        ...(summary.iconUrl ? { iconUrl: summary.iconUrl } : {}),
        ...(summary.darkIconUrl ? { darkIconUrl: summary.darkIconUrl } : {}),
        capabilities: summary.capabilities,
        source: InstalledPluginSource.LOCAL,
        enabled: summary.enabled,
        category: summary.category,
        ...(plugin.unavailableReason ? { unavailableReason: plugin.unavailableReason } : {}),
      },
    ];
  });
}

function localMarketplaceSummary(
  plugin: PluginSnapshot['localPlugins'][number],
): PluginMarketplaceSummary {
  return {
    name: plugin.name,
    ...(plugin.version ? { version: plugin.version } : {}),
    ...(plugin.displayName ? { displayName: plugin.displayName } : {}),
    ...(plugin.description ? { description: plugin.description } : {}),
    ...(plugin.author ? { author: plugin.author } : {}),
    ...optionalPluginIcon(plugin),
    capabilities: {
      mcpServerCount: plugin.plugin.mcpServers.length,
      skillCount: plugin.plugin.skills.length,
      hookCount: plugin.plugin.hooks?.length ?? 0,
      agentCount: plugin.plugin.agents?.length ?? 0,
    },
    installExists: true,
    enabled: plugin.enabled,
    category: categoryId(plugin.plugin.category),
    ...(plugin.unavailableReason ? { unavailableReason: plugin.unavailableReason } : {}),
  };
}

function localPluginDetail(
  snapshot: PluginSnapshot,
  pluginName: string,
): PluginMarketplaceDetail | undefined {
  const key = normalizedName(pluginName);
  const local = snapshot.localPlugins.find((plugin) => normalizedName(plugin.name) === key);
  if (!local) return undefined;
  return pluginPackageDetail(local.plugin, true, local.enabled);
}

function pluginPackageDetail(
  plugin: ReadPluginPackage,
  installExists: boolean,
  enabled: boolean,
): PluginMarketplaceDetail {
  return {
    summary: pluginPackageSummary(plugin, installExists, enabled),
    mcpServers: plugin.mcpServers.map((server) => ({
      name: server.name,
      transport: declaredTransport(server.configJson),
      ...(server.description ? { description: server.description } : {}),
      configJson: server.configJson,
    })),
    skills: plugin.skills.map((skill) => ({
      name: skill.name,
      description: skill.description,
      content: skill.content,
    })),
    exampleQueries: [...plugin.exampleQueries],
    ...(plugin.agents?.length
      ? {
          agents: plugin.agents.map((agent) => ({
            name: agent.scopedName,
            description: agent.description,
            content: agent.content,
          })),
        }
      : {}),
  };
}

function pluginPackageSummary(
  plugin: ReadPluginPackage,
  installExists: boolean,
  enabled: boolean,
): PluginMarketplaceSummary {
  return {
    name: plugin.name,
    ...(plugin.version ? { version: plugin.version } : {}),
    ...(plugin.displayName ? { displayName: plugin.displayName } : {}),
    ...(plugin.description ? { description: plugin.description } : {}),
    ...(plugin.author ? { author: plugin.author } : {}),
    ...optionalPluginIcon(plugin),
    capabilities: {
      mcpServerCount: plugin.mcpServers.length,
      skillCount: plugin.skills.length,
      hookCount: plugin.hooks?.length ?? 0,
      agentCount: plugin.agents?.length ?? 0,
    },
    installExists,
    enabled,
    category: categoryId(plugin.category),
  };
}

function declaredTransport(configJson: string): string {
  try {
    const parsed = JSON.parse(configJson) as { type?: unknown; command?: unknown; url?: unknown };
    if (typeof parsed.type === 'string') return parsed.type;
    if (typeof parsed.command === 'string') return 'stdio';
    if (typeof parsed.url === 'string') return 'http';
  } catch {
    // The package reader already validated this object; retain a safe label if
    // an in-memory test double supplies an invalid value.
  }
  return 'unknown';
}

function localIconUrl(iconPath: string): string {
  return `/mavis/api/file/preview?path=${encodeURIComponent(iconPath)}`;
}

function optionalPluginIcon(
  plugin: Pick<ReadPluginPackage, 'source' | 'iconPath' | 'darkIconPath'>,
): {
  iconUrl?: string;
  darkIconUrl?: string;
} {
  if (plugin.iconPath) {
    return {
      iconUrl: localIconUrl(plugin.iconPath),
      ...(plugin.darkIconPath ? { darkIconUrl: localIconUrl(plugin.darkIconPath) } : {}),
    };
  }
  if (plugin.source === 'LOCAL_AGENT_PLUGIN') {
    return { iconUrl: BUILTIN_AGENT_PLUGIN_ICON_URL };
  }
  return {};
}

function optionalPluginSkillIcon(plugin: PluginSnapshot['enabledPlugins'][number]): {
  pluginIconUrl?: string;
  pluginDarkIconUrl?: string;
} {
  const icon = optionalPluginIcon(plugin);
  return {
    ...(icon.iconUrl ? { pluginIconUrl: icon.iconUrl } : {}),
    ...(icon.darkIconUrl ? { pluginDarkIconUrl: icon.darkIconUrl } : {}),
  };
}

function categoryId(value: MarketplaceCategoryName): MarketplaceCategory {
  const mapping: Record<MarketplaceCategoryName, MarketplaceCategory> = {
    Other: MarketplaceCategory.OTHER,
    Office: MarketplaceCategory.OFFICE,
    Studio: MarketplaceCategory.STUDIO,
    'Design & Sites': MarketplaceCategory.DESIGN_AND_SITES,
    Code: MarketplaceCategory.CODE,
    Business: MarketplaceCategory.BUSINESS,
    Sales: MarketplaceCategory.SALES,
    Productivity: MarketplaceCategory.PRODUCTIVITY,
    'Science & Healthcare': MarketplaceCategory.SCIENCE_AND_HEALTHCARE,
    Education: MarketplaceCategory.EDUCATION,
  };
  return mapping[value];
}

/** Only local Plugins exist; an unspecified source means local. */
function assertLocalSource(value: unknown): void {
  if (value === undefined || value === InstalledPluginSource.LOCAL || value === '2') return;
  throw new PluginDesktopFacadeError('INVALID_PLUGIN_SOURCE');
}

type InstalledCursor = {
  version: 1;
  kind: 'installed';
  filter: string;
  stage: 'snapshot';
  offset: number;
};

interface LocalCursor {
  readonly version: 1;
  readonly kind: 'marketplace-local';
  readonly filter: string;
  readonly category: number;
  readonly offset: number;
}

function decodeInstalledCursor(
  value: string | undefined,
  filter: string,
): InstalledCursor | undefined {
  if (!value) return undefined;
  const parsed = decodeCursor(value);
  if (parsed.version !== 1 || parsed.kind !== 'installed' || parsed.filter !== filter) {
    throw new PluginDesktopFacadeError('PLUGIN_CURSOR_INVALID');
  }
  return readInstalledStage(parsed, filter);
}

function readInstalledStage(parsed: Record<string, unknown>, filter: string): InstalledCursor {
  if (parsed.stage === 'snapshot' && isOffset(parsed.offset)) {
    return { version: 1, kind: 'installed', filter, stage: 'snapshot', offset: parsed.offset };
  }
  throw new PluginDesktopFacadeError('PLUGIN_CURSOR_INVALID');
}

function decodeLocalCursor(
  value: string | undefined,
  filter: string,
  category: number,
): LocalCursor | undefined {
  if (!value) return undefined;
  const parsed = decodeCursor(value);
  if (
    parsed.version !== 1 ||
    parsed.kind !== 'marketplace-local' ||
    parsed.filter !== filter ||
    parsed.category !== category ||
    !isOffset(parsed.offset)
  ) {
    throw new PluginDesktopFacadeError('PLUGIN_CURSOR_INVALID');
  }
  return { version: 1, kind: 'marketplace-local', filter, category, offset: parsed.offset };
}

function encodeCursor(value: InstalledCursor | LocalCursor): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function decodeCursor(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown;
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Mapped to the stable cursor error below.
  }
  throw new PluginDesktopFacadeError('PLUGIN_CURSOR_INVALID');
}

function pageLimit(value: number | undefined): number {
  if (value === undefined) return DEFAULT_LIMIT;
  if (!Number.isInteger(value) || value <= 0) {
    throw new PluginDesktopFacadeError('PLUGIN_LIMIT_INVALID');
  }
  return Math.min(value, MAX_LIMIT);
}

function isOffset(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function normalizedKeyword(value: string | undefined): string {
  return normalizedName(value ?? '');
}

function pluginMatchesKeyword(texts: readonly (string | undefined)[], keyword: string): boolean {
  return texts.some((text) => text !== undefined && normalizedName(text).includes(keyword));
}

function normalizedName(value: string): string {
  return value.trim().normalize('NFKC').toLocaleLowerCase('en-US');
}
