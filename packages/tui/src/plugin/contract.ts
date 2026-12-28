/** Every Plugin comes from the local Plugin directory. */
export type AuraPluginMarketplace = 'local';

export interface AuraPluginCapabilities {
  readonly mcpServerCount: number;
  readonly skillCount: number;
  /** Plugin subagents; absent when the Runtime reports none. */
  readonly agentCount?: number;
  /** Commands the Plugin runs on its own at lifecycle events; absent when there are none. */
  readonly hookCount?: number;
}

export interface AuraImportedPlugin {
  readonly plugin: AuraPluginView;
  readonly repositoryUrl: string;
  readonly commitSha: string;
  /** The Plugin starts local processes for its MCP servers. */
  readonly hasStdioMcp: boolean;
}

export interface AuraPluginView {
  readonly pluginId: string;
  readonly name: string;
  readonly displayName: string;
  readonly marketplace: AuraPluginMarketplace;
  readonly version?: string;
  readonly description?: string;
  readonly author?: string;
  readonly installed: boolean;
  readonly enabled: boolean;
  /** Runtime availability is independent of the saved installed/enabled state. */
  readonly unavailableReason?: string;
  readonly capabilities: AuraPluginCapabilities;
}

export interface AuraPluginCatalog {
  readonly installed: readonly AuraPluginView[];
  readonly available: readonly AuraPluginView[];
}

export interface AuraPluginRuntimeAccess {
  listInstalledPlugins(): Promise<readonly AuraPluginView[]>;
  listMarketplacePlugins(): Promise<readonly AuraPluginView[]>;
  mutatePlugin(input: {
    readonly action: 'install' | 'remove' | 'enable' | 'disable';
    readonly plugin: { readonly name: string };
  }): Promise<{ readonly installed: boolean; readonly enabled: boolean }>;
  /** Installs and enables a Plugin from an HTTPS Git repository URL. */
  importPlugin(url: string): Promise<AuraImportedPlugin>;
  refreshPlugins(): Promise<void>;
}

export type AuraPluginCliRequest =
  | {
      readonly action: 'list';
      readonly available?: boolean;
      readonly json?: boolean;
    }
  | {
      readonly action: 'add' | 'remove' | 'enable' | 'disable';
      readonly selector: string;
      readonly json?: boolean;
    }
  | { readonly action: 'marketplace-list'; readonly json?: boolean }
  | {
      readonly action: 'marketplace-upgrade';
      readonly json?: boolean;
    };
