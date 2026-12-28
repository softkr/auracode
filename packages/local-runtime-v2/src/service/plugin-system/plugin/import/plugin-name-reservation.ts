import { PluginSystemError } from '../../errors.js';
import { normalizedPluginName } from '../../plugin-system-helpers.js';

interface LocalPluginPackageNameOwner {
  readonly plugin: {
    readonly name: string;
    readonly rootPath: string;
    readonly miniapp?: unknown;
  };
}

interface PluginNameReservationSource {
  readLocalPackages(): Promise<readonly LocalPluginPackageNameOwner[]>;
  isLocalEnabled(rootPath: string): boolean;
}

/** Applies one authoritative installed-name policy to every local Plugin acceptance path. */
export class PluginNameReservation {
  constructor(private readonly source: PluginNameReservationSource) {}

  async assertAvailable(
    pluginName: string,
    options: { readonly allowEnabledMiniAppUpdate?: boolean } = {},
  ): Promise<void> {
    const key = normalizedPluginName(pluginName);
    const localOwners = (await this.source.readLocalPackages()).filter(
      ({ plugin }) => normalizedPluginName(plugin.name) === key,
    );
    if (localOwners.length === 0) return;
    const current = localOwners[0];
    if (
      localOwners.length === 1 &&
      options.allowEnabledMiniAppUpdate &&
      current?.plugin.miniapp !== undefined
    ) {
      if (!this.source.isLocalEnabled(current.plugin.rootPath)) {
        throw new PluginSystemError('PLUGIN_NOT_ENABLED', 'Mini App Plugin is disabled');
      }
      return;
    }
    throw alreadyInstalled();
  }
}

function alreadyInstalled(): PluginSystemError {
  return new PluginSystemError('PLUGIN_ALREADY_EXISTS', 'Plugin name is already installed');
}
