import type {
  AuraImportedPlugin,
  AuraPluginCatalog,
  AuraPluginRuntimeAccess,
  AuraPluginView,
} from './contract.js';

export class AuraPluginApplication {
  constructor(private readonly access: AuraPluginRuntimeAccess) {}

  async catalog(input: { readonly includeAvailable: boolean }): Promise<AuraPluginCatalog> {
    if (!input.includeAvailable) {
      return { installed: await this.access.listInstalledPlugins(), available: [] };
    }
    const [installed, listed] = await Promise.all([
      this.access.listInstalledPlugins(),
      this.access.listMarketplacePlugins(),
    ]);
    const merged = new Map(listed.map((plugin) => [plugin.pluginId, plugin] as const));
    for (const plugin of installed) merged.set(plugin.pluginId, plugin);
    return partitionCatalog([...merged.values()]);
  }

  install(plugin: AuraPluginView): Promise<AuraPluginView> {
    return this.mutate(plugin, 'install');
  }

  importFromUrl(url: string): Promise<AuraImportedPlugin> {
    return this.access.importPlugin(url);
  }

  remove(plugin: AuraPluginView): Promise<AuraPluginView> {
    return this.mutate(plugin, 'remove');
  }

  setEnabled(plugin: AuraPluginView, enabled: boolean): Promise<AuraPluginView> {
    return this.mutate(plugin, enabled ? 'enable' : 'disable');
  }

  refresh(): Promise<void> {
    return this.access.refreshPlugins();
  }

  private async mutate(
    plugin: AuraPluginView,
    action: 'install' | 'remove' | 'enable' | 'disable',
  ): Promise<AuraPluginView> {
    const result = await this.access.mutatePlugin({ action, plugin: { name: plugin.name } });
    return { ...plugin, ...result };
  }
}

function partitionCatalog(plugins: readonly AuraPluginView[]): AuraPluginCatalog {
  const installed: AuraPluginView[] = [];
  const available: AuraPluginView[] = [];
  for (const plugin of plugins) {
    (plugin.installed ? installed : available).push(plugin);
  }
  return { installed, available };
}
