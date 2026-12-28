import type { McpAuthRequiredError } from '@mavis/mcp';
import { LOCAL_PLUGIN_MARKETPLACE } from '@mavis/shared';
import path from 'node:path';

import type {
  AgentHostTurnCapabilityProvider,
  AgentHostTurnCapabilityView,
  AgentHostTurnPublicationPort,
} from '../turn-system/index.js';
import type {
  LocalPluginMutationResult,
  PluginSnapshotBuildInputs as SnapshotBuildInputs,
  PluginSnapshotBuildOptions as SnapshotBuildOptions,
  PluginSystemOptions,
} from './contracts.js';
import { PluginSystemError } from './errors.js';
import { PluginSystemMetrics } from './metrics.js';
import { PluginCapabilityGenerationRegistry } from './mcp/generation-registry.js';
import { PluginMcpRuntime, type PluginMcpRuntimePort } from './mcp/runtime.js';
import { PluginMiniAppPublicationController } from './plugin/runtime/miniapp/controller.js';
import {
  deferred,
  assertPluginSystemPublicationAttached,
  findLocalPlugin,
  ignoreFailure,
  normalizedPluginName,
  runAfter,
  settleInBackground,
  waitUntilSettledOrDeadline,
} from './plugin-system-helpers.js';
import type { GithubPluginSource } from './plugin/import/github-source.js';
import type { ReadPluginPackage } from './plugin/package/types.js';
import {
  LocalPluginDirectoryWatcher,
  type LocalPluginDirectoryWatcherPort,
} from './plugin/runtime/local-directory-watcher.js';
import {
  MarketplacePreviewCache,
  PluginMarketplacePreview,
} from './plugin/runtime/marketplace-preview.js';
import {
  readPluginSnapshotInputs,
  removedPluginHookNames,
} from './plugin/runtime/snapshot-inputs.js';
import {
  PluginPackageStorage,
  type StagedLocalPluginRoot,
} from './plugin/runtime/package-storage.js';
import {
  PluginSnapshotBuilder,
  withPluginMcpRuntime,
  withPluginSnapshotRevision,
  type PluginSnapshot,
} from './plugin/runtime/snapshot-builder.js';
import {
  completePluginPublication,
  commitPreparedPluginPublication,
  preparePluginPublication,
  recoverDestructivePluginPublication,
  throwRecoveredDestructivePublicationFailure,
  preparedPluginPublicationFinalizer,
  PluginMcpDiscoveryScheduler,
  rollbackPreparedPluginPublication,
  sameLocalPluginProjection,
  type PendingPluginPublication as PendingPublication,
  type PluginPublicationOptions as PublicationOptions,
  type PreparedPluginPublication as PreparedPublication,
} from './publication.js';

export type { LocalPluginMutationResult, PluginSystemOptions } from './contracts.js';

const DEFAULT_CACHE_RESTORE_ADMISSION_TIMEOUT_MS = 20_000;

export class PluginSystem implements AgentHostTurnCapabilityProvider {
  private readonly builder = new PluginSnapshotBuilder();
  private readonly initialization = deferred<void>();
  private initializeStarted = false;
  private initializationTask: Promise<void> | undefined;
  private operationTail: Promise<void> = Promise.resolve();
  private publicationPort: AgentHostTurnPublicationPort | undefined;
  private pendingPublication: PendingPublication | undefined;
  private publishing: Promise<void> | undefined;
  private publicationCompletion: Promise<void> | undefined;
  private readonly mcpDiscovery: PluginMcpDiscoveryScheduler;
  private readonly marketplacePreview: PluginMarketplacePreview;
  readonly miniAppPublication: PluginMiniAppPublicationController;
  private cachedRestore: Promise<void> | undefined;
  private revision = 0;
  private snapshotPreparationRevision = 0;
  private disposed = false;
  private readonly disposalController = new AbortController();
  private snapshot: PluginSnapshot = this.builder.build({
    revision: 'plugin-snapshot-0',
    localPackages: [],
    isLocalEnabled: () => true,
    reservations: { skillNames: [], mcpServerNames: [], toolNames: [] },
  });
  private desiredSnapshot = this.snapshot;
  private mcpRuntime: PluginMcpRuntimePort;
  private readonly capabilityGenerations: PluginCapabilityGenerationRegistry;
  private readonly metrics: PluginSystemMetrics;
  private readonly packageStorage: PluginPackageStorage;
  private readonly localDirectoryWatcher: LocalPluginDirectoryWatcherPort;
  readonly forbiddenPluginNames: ReadonlySet<string>;

  constructor(private readonly options: PluginSystemOptions) {
    this.forbiddenPluginNames = new Set(
      (options.forbiddenPluginNames ?? []).map((name) =>
        name.trim().normalize('NFKC').toLocaleLowerCase('en-US'),
      ),
    );
    this.builder = new PluginSnapshotBuilder(options.mcpNames, {
      forbiddenPluginNames: this.forbiddenPluginNames,
      ...(options.onlyOfficialPlugins ? { blockAllPlugins: true } : {}),
    });
    this.metrics = new PluginSystemMetrics(options.metrics);
    this.packageStorage = new PluginPackageStorage({
      dataDir: options.dataDir,
      metrics: this.metrics,
    });
    this.marketplacePreview = new PluginMarketplacePreview({
      cache: new MarketplacePreviewCache(),
      initialize: () => this.initialization.promise,
      assertUsable: () => this.assertUsable(),
      currentSnapshot: () => this.currentSnapshot,
      desiredSnapshot: () => this.desiredSnapshot,
      readSnapshotBuildInputs: (desiredSnapshot) =>
        this.readSnapshotBuildInputs(false, {}, desiredSnapshot),
      builder: this.builder,
      isLocalEnabled: (root) => this.options.repository.isLocalPluginEnabled(root),
      recordBuildContext: (snapshot, context) =>
        this.miniAppPublication.recordBuildContext(snapshot, context),
    });
    this.miniAppPublication = new PluginMiniAppPublicationController({
      host: this,
      packageStorage: this.packageStorage,
      builder: this.builder,
      isLocalEnabled: (root) => this.options.repository.isLocalPluginEnabled(root),
      initializeStarted: () => this.initializeStarted,
      isDisposed: () => this.disposed,
      getDesiredSnapshot: () => this.desiredSnapshot,
      setDesiredSnapshot: (snapshot) => {
        this.desiredSnapshot = snapshot;
      },
      preparePublication: (snapshot, publicationOptions) =>
        this.preparePublication(snapshot, publicationOptions),
      queuePublication: (publication) => this.queuePublication(publication),
      readAvailableSnapshot: () => this.marketplacePreview.read({ reuseCached: true }),
      readSnapshotBuildInputs: () => this.readSnapshotBuildInputs(false, {}),
      recordLocalMutation: () => this.marketplacePreview.invalidate(),
    });
    const onLocalDirectoryChange = () => this.publishExternalLocalPluginChanges();
    this.localDirectoryWatcher = options.localDirectoryWatcherFactory
      ? options.localDirectoryWatcherFactory(onLocalDirectoryChange)
      : new LocalPluginDirectoryWatcher(
          path.join(options.dataDir, 'plugins'),
          onLocalDirectoryChange,
        );
    this.mcpRuntime = options.mcpRuntime ?? new PluginMcpRuntime();
    this.capabilityGenerations = new PluginCapabilityGenerationRegistry(
      this.snapshot.revision,
      this.mcpRuntime,
    );
    this.mcpDiscovery = new PluginMcpDiscoveryScheduler({
      delaysMs: options.mcpDiscoveryDelaysMs,
      drainTimeoutMs: options.mcpDiscoveryDrainTimeoutMs,
      prepare: (snapshot) => this.preparePublication(snapshot, {}, 'discover'),
      isCurrent: (expectedRevision) =>
        !this.disposed && expectedRevision === this.snapshot.revision,
      queue: (publication) => this.queuePublication(publication),
    });
  }

  get currentSnapshot(): PluginSnapshot {
    return this.snapshot;
  }
  attachPublicationPort(port: AgentHostTurnPublicationPort): void {
    if (this.publicationPort)
      throw new PluginSystemError('ALREADY_ATTACHED', 'publication port is already attached');
    this.publicationPort = port;
  }

  initialize(): Promise<void> {
    if (this.initializeStarted) return this.initialization.promise;
    this.initializeStarted = true;
    this.initializationTask = this.initializeOnce();
    return this.initialization.promise;
  }

  async waitUntilReady(_options?: { readonly allowPendingPublication: boolean }): Promise<void> {
    await this.initialization.promise;
    this.assertUsable();
    await Promise.all([
      waitUntilSettledOrDeadline(
        this.cachedRestore ?? Promise.resolve(),
        this.options.cacheRestoreAdmissionTimeoutMs ?? DEFAULT_CACHE_RESTORE_ADMISSION_TIMEOUT_MS,
      ),
      this.localDirectoryWatcher.whenIdle(),
    ]);
    this.assertUsable();
  }

  captureTurnCapabilities(): AgentHostTurnCapabilityView {
    return this.snapshot.turnCapabilities;
  }

  retainTurnCapabilities(capabilities: AgentHostTurnCapabilityView): void {
    this.capabilityGenerations.retain(capabilities.revision);
  }

  releaseTurnCapabilities(capabilities: AgentHostTurnCapabilityView): void {
    this.capabilityGenerations.release(capabilities.revision);
  }

  onHostIdle(): void {
    this.attemptPublication();
  }

  markReservationsDirty(): void {
    this.marketplacePreview.invalidate();
    if (this.initializeStarted) this.scheduleCachedRebuild();
  }

  async probeMcpServer(serverName: string): Promise<'connected' | McpAuthRequiredError | Error> {
    this.assertUsable();
    return (
      (await this.mcpRuntime.probe?.(serverName)) ?? new Error('Plugin MCP probe is unavailable')
    );
  }

  async rediscoverMcpServers(serverNames: readonly string[]): Promise<void> {
    await this.initialization.promise;
    this.assertUsable();
    await this.runExclusive(async () => {
      this.mcpRuntime.forgetInventories?.(serverNames);
      await this.rebuild(false);
    });
  }

  async refresh(): Promise<void> {
    await this.initialization.promise;
    this.assertUsable();
    this.marketplacePreview.invalidate();
    await this.runExclusive(() => this.rebuild(true, { completion: deferred<void>() }));
    this.marketplacePreview.invalidate();
  }

  async refreshLocalPluginsForMarketplace(
    options: { reuseCached?: boolean } = {},
  ): Promise<PluginSnapshot> {
    const next = await this.marketplacePreview.read(options);
    if (!sameLocalPluginProjection(next, this.desiredSnapshot)) {
      this.scheduleCachedRebuild(true);
    }
    return next;
  }

  async setLocalPluginEnabled(
    pluginName: string,
    enabled: boolean,
  ): Promise<LocalPluginMutationResult> {
    await this.initialization.promise;
    this.assertUsable();
    return this.runExclusive(async () => {
      const inputs = await this.readSnapshotBuildInputs(false, {});
      const discovered = this.marketplacePreview.buildFromInputs(inputs);
      const target = findLocalPlugin(discovered, pluginName);
      if (!target) {
        throw new PluginSystemError('PLUGIN_NOT_FOUND', 'local Plugin is not installed');
      }
      const priorEnabled = this.options.repository.isLocalPluginEnabled(target.rootPath);
      const completion = deferred<void>();
      const next = this.miniAppPublication.buildPublicationSnapshot(inputs, {
        localEnabledOverrides: new Map([[target.rootPath, enabled]]),
      });
      await this.miniAppPublication.prepareSnapshotPublication(next, {
        completion,
        commit: async () => this.options.repository.setLocalPluginEnabled(target.rootPath, enabled),
        rollback: async () =>
          this.options.repository.setLocalPluginEnabled(target.rootPath, priorEnabled),
      });
      if (!enabled) this.options.onPluginDeactivated?.(target.name);
      this.marketplacePreview.invalidate();
      return { installExists: true, enabled };
    });
  }

  async uninstallLocalPlugin(pluginName: string): Promise<LocalPluginMutationResult> {
    await this.initialization.promise;
    this.assertUsable();
    return this.runExclusive(async () => {
      const inputs = await this.readSnapshotBuildInputs(false, {});
      const discovered = this.marketplacePreview.buildFromInputs(inputs);
      const target = findLocalPlugin(discovered, pluginName);
      if (!target) return { installExists: false, enabled: false };
      const rootPath = target.rootPath;
      const priorEnabled = this.options.repository.isLocalPluginEnabled(rootPath);
      const completion = deferred<void>();
      const next = this.miniAppPublication.buildPublicationSnapshot(inputs, {
        excludedLocalRoots: new Set([rootPath]),
      });
      let staged: StagedLocalPluginRoot | undefined;
      await this.miniAppPublication.prepareSnapshotPublication(next, {
        completion,
        commit: async () => {
          staged = await this.packageStorage.stageAcceptedLocalRoot(rootPath);
          this.options.repository.setLocalPluginEnabled(rootPath, true);
        },
        rollback: async () => {
          try {
            this.options.repository.setLocalPluginEnabled(rootPath, priorEnabled);
          } finally {
            await staged?.restore();
          }
        },
        finalize: async () => {
          await staged?.discard();
          await this.options.mcpCredentials?.deleteLocalPlugin({
            name: target.name,
            marketplace: LOCAL_PLUGIN_MARKETPLACE,
          });
        },
      });
      this.options.onPluginDeactivated?.(target.name);
      this.marketplacePreview.invalidate();
      return { installExists: false, enabled: false };
    });
  }

  async importGithubPlugin(source: GithubPluginSource): Promise<ReadPluginPackage> {
    await this.initialization.promise;
    this.assertUsable();
    if (!this.options.githubImporter) {
      throw new PluginSystemError(
        'PLUGIN_IMPORT_UNAVAILABLE',
        'GitHub Plugin import is unavailable',
      );
    }
    const prepared = await this.options.githubImporter.prepare(source);
    try {
      if (!prepared.canImport) {
        throw new PluginSystemError(
          'PLUGIN_NO_SUPPORTED_CAPABILITY',
          'Plugin contains no valid Skill, MCP, or Hook capability',
        );
      }
      return await this.runExclusive(async () => {
        const currentInputs = await this.readSnapshotBuildInputs(false, {});
        const current = this.marketplacePreview.buildFromInputs(currentInputs);
        const key = normalizedPluginName(prepared.plugin.name);
        if (current.localPlugins.some((item) => normalizedPluginName(item.name) === key)) {
          throw new PluginSystemError('PLUGIN_ALREADY_EXISTS', 'Plugin name is already installed');
        }
        const accepted = await this.packageStorage.acceptImportedLocalRoot(
          prepared.stagingRoot,
          prepared.plugin.name,
        );
        try {
          const nextInputs = await this.readSnapshotBuildInputs(false, {});
          const imported = nextInputs.localPackages.find(
            (item) => normalizedPluginName(item.plugin.name) === key,
          )?.plugin;
          if (!imported) {
            throw new PluginSystemError(
              'PLUGIN_IMPORT_INVALID',
              'Imported Plugin was not readable',
            );
          }
          const completion = deferred<void>();
          const next = this.miniAppPublication.buildPublicationSnapshot(nextInputs, {});
          await this.miniAppPublication.prepareSnapshotPublication(next, {
            completion,
            commit: async () =>
              this.options.repository.setLocalPluginEnabled(accepted.rootPath, true),
            rollback: accepted.restore,
          });
          this.marketplacePreview.invalidate();
          return imported;
        } catch (error) {
          await ignoreFailure(accepted.restore());
          throw error;
        }
      });
    } finally {
      await prepared.discard();
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.localDirectoryWatcher.close();
    this.disposalController.abort();
    this.snapshotPreparationRevision += 1;
    const error = new PluginSystemError('DISPOSED', 'PluginSystem is disposed');
    this.pendingPublication?.completion?.reject(error);
    if (this.pendingPublication) this.metrics.publication(this.pendingPublication, 'superseded');
    await ignoreFailure(this.pendingPublication?.cancel?.());
    this.pendingPublication = undefined;
    await ignoreFailure(this.publishing);
    await ignoreFailure(this.publicationCompletion);
    await ignoreFailure(this.initializationTask);
    await this.operationTail;
    await this.localDirectoryWatcher.whenIdle();
    await this.mcpDiscovery.dispose();
    await this.capabilityGenerations.dispose();
    await this.miniAppPublication.close();
  }

  private async initializeOnce(): Promise<void> {
    try {
      assertPluginSystemPublicationAttached(Boolean(this.publicationPort));
      await this.localDirectoryWatcher.start();
      this.cachedRestore = this.restoreCachedSnapshot();
      this.initialization.resolve();
    } catch (error) {
      this.initialization.reject(error);
    }
  }

  private async rebuild(
    pruneMissingLocalPlugins: boolean,
    publicationOptions: PublicationOptions = {},
  ): Promise<void> {
    const next = await this.buildSnapshot(pruneMissingLocalPlugins);
    await this.miniAppPublication.prepareSnapshotPublication(next, publicationOptions);
  }

  private async preparePublication(
    next: PluginSnapshot,
    options: PublicationOptions,
    inventoryMode: 'cached-only' | 'discover' = 'cached-only',
  ): Promise<PendingPublication> {
    const preparationRevision = this.options.mcpRuntimeFactory
      ? ++this.snapshotPreparationRevision
      : this.snapshotPreparationRevision;
    const prepared = await preparePluginPublication({
      snapshot: this.miniAppPublication.projectOrdinaryPublication(next),
      currentSnapshot: this.snapshot,
      options,
      ...(this.miniAppPublication.participant
        ? { participant: this.miniAppPublication.participant }
        : {}),
      ...(this.options.mcpRuntimeFactory ? { factory: this.options.mcpRuntimeFactory } : {}),
      currentRuntime: this.mcpRuntime,
      inventoryMode,
      signal: this.disposalController.signal,
      buildSnapshot: (inputs, buildOptions) =>
        this.miniAppPublication.buildPublicationSnapshot(inputs, buildOptions),
      isDisposed: () => this.disposed,
      isSuperseded: () => preparationRevision !== this.snapshotPreparationRevision,
    });
    this.miniAppPublication.materializeBuildContext(prepared.snapshot);
    return prepared.publication;
  }

  private scheduleCachedRebuild(pruneMissingLocalPlugins = false): void {
    settleInBackground(this.rebuildInBackground(pruneMissingLocalPlugins));
  }

  private async publishExternalLocalPluginChanges(): Promise<void> {
    if (this.disposed || !this.initializeStarted) return;
    this.marketplacePreview.invalidate();
    try {
      await this.runExclusive(async () => {
        if (this.disposed) return;
        const next = await this.buildSnapshot(true);
        if (this.disposed || sameLocalPluginProjection(next, this.desiredSnapshot)) return;
        const completion = deferred<void>();
        const removedHookPlugins = removedPluginHookNames(this.snapshot, next);
        await this.miniAppPublication.prepareSnapshotPublication(next, { completion });
        for (const pluginName of removedHookPlugins) {
          this.options.onPluginDeactivated?.(pluginName);
        }
      });
    } catch {
      this.marketplacePreview.invalidate();
    }
  }

  private async restoreCachedSnapshot(): Promise<void> {
    const startedAt = Date.now();
    let status = 'success';
    try {
      await this.runExclusive(() => this.rebuild(true, { completion: deferred<void>() }));
    } catch {
      status = 'error';
    } finally {
      this.metrics.operation('cache_restore', status, startedAt);
    }
  }

  private async rebuildInBackground(pruneMissingLocalPlugins: boolean): Promise<void> {
    try {
      await this.runExclusive(() => this.rebuild(pruneMissingLocalPlugins));
    } catch {
      this.marketplacePreview.invalidate();
    }
  }

  private async buildSnapshot(pruneMissingLocalPlugins: boolean): Promise<PluginSnapshot> {
    const input = await this.readSnapshotBuildInputs(pruneMissingLocalPlugins, {});
    return this.miniAppPublication.buildPublicationSnapshot(input, {});
  }

  private async readSnapshotBuildInputs(
    pruneMissingLocalPlugins: boolean,
    options: SnapshotBuildOptions,
    desiredSnapshot: PluginSnapshot = this.desiredSnapshot,
  ): Promise<SnapshotBuildInputs> {
    return readPluginSnapshotInputs({
      packageStorage: this.packageStorage,
      repository: this.options.repository,
      listReservations: this.options.listReservations,
      desiredSnapshot,
      pruneMissingLocalPlugins,
      buildOptions: options,
    });
  }

  private queuePublication(publication: PendingPublication): void {
    if (this.disposed) {
      publication.completion?.reject(new PluginSystemError('DISPOSED', 'PluginSystem is disposed'));
      settleInBackground(ignoreFailure(publication.cancel?.()));
      return;
    }
    this.pendingPublication?.completion?.reject(
      new PluginSystemError('PUBLICATION_SUPERSEDED', 'Plugin publication was superseded'),
    );
    if (this.pendingPublication) this.metrics.publication(this.pendingPublication, 'superseded');
    settleInBackground(ignoreFailure(this.pendingPublication?.cancel?.()));
    this.pendingPublication = publication;
    this.metrics.publicationQueued(publication);
    this.miniAppPublication.bindRestartCancellation(publication, () => {
      if (this.pendingPublication === publication) this.pendingPublication = undefined;
    });
    this.attemptPublication();
  }

  private attemptPublication(): void {
    if (this.disposed || this.publishing || !this.pendingPublication || !this.publicationPort)
      return;
    const pending = this.pendingPublication;
    const started = this.publicationPort.tryPublish(() => this.publishPending(pending));
    if (!started) return;
    this.publishing = started;
    this.publicationCompletion = completePluginPublication(started, pending, () => {
      if (this.publishing === started) this.publishing = undefined;
      if (this.pendingPublication) {
        this.attemptPublication();
        if (!this.publishing) setImmediate(() => this.attemptPublication());
      }
    });
  }

  private async publishPending(pending: PendingPublication): Promise<void> {
    if (this.pendingPublication === pending) this.pendingPublication = undefined;
    let prepared: PreparedPublication | undefined;
    let adoptedPreparedRuntime = false;
    try {
      prepared = await pending.prepare();
      if (prepared.preparedRuntime) {
        await this.publishPreparedRuntime(pending, prepared, prepared.preparedRuntime);
        adoptedPreparedRuntime = true;
      } else {
        await this.publishWithCurrentRuntime(pending, prepared);
      }
      this.metrics.publication(pending, 'success');
      if (pending.mcpDiscovery) {
        this.mcpDiscovery.published(pending.mcpDiscovery, this.snapshot);
      }
    } catch (error) {
      if (prepared?.preparedRuntime && !adoptedPreparedRuntime) {
        await ignoreFailure(prepared.preparedRuntime.close());
      }
      if (prepared) await ignoreFailure(rollbackPreparedPluginPublication(prepared));
      const recovered = await recoverDestructivePluginPublication({
        pending,
        currentSnapshot: this.snapshot,
        currentRuntime: this.mcpRuntime,
        factory: this.options.mcpRuntimeFactory,
        adoptPrepared: (recovery) =>
          this.publishPreparedRuntime(
            { prepare: async () => recovery },
            recovery,
            recovery.preparedRuntime,
          ),
        adoptOwnerFailure: (snapshot) => {
          const adopted = this.adoptPublishedSnapshot(snapshot, this.snapshot);
          this.snapshot = adopted;
          this.desiredSnapshot = adopted;
          this.capabilityGenerations.replaceRevision(adopted.revision);
        },
      });
      if (!recovered && !prepared?.preparedRuntime) {
        await ignoreFailure(this.mcpRuntime.reconcile(this.snapshot.mcpServers));
      }
      this.metrics.publication(pending, 'error');
      throwRecoveredDestructivePublicationFailure(error, recovered);
      throw this.miniAppPublication.normalizePreparationError(error, prepared);
    }
  }

  private async publishPreparedRuntime(
    pending: PendingPublication,
    prepared: PreparedPublication,
    preparedRuntime: PluginMcpRuntimePort,
  ): Promise<void> {
    this.miniAppPublication.materializeBuildContext(prepared.snapshot, prepared.snapshotSource);
    await commitPreparedPluginPublication(prepared);
    this.mcpRuntime = preparedRuntime;
    const published = this.adoptPublishedSnapshot(prepared.snapshot);
    this.snapshot = published;
    this.desiredSnapshot = published;
    this.capabilityGenerations.replace(
      published.revision,
      preparedRuntime,
      preparedPluginPublicationFinalizer(prepared),
    );
    pending.completion?.resolve();
  }

  private async publishWithCurrentRuntime(
    pending: PendingPublication,
    prepared: PreparedPublication,
  ): Promise<void> {
    this.miniAppPublication.materializeBuildContext(prepared.snapshot, prepared.snapshotSource);
    if (this.capabilityGenerations.currentLeaseCount > 0) {
      throw new PluginSystemError(
        'MCP_RUNTIME_FACTORY_MISSING',
        'cannot publish a Plugin snapshot during execution without an MCP runtime factory',
      );
    }
    const mcp = await this.mcpRuntime.reconcile(prepared.snapshot.mcpServers);
    await commitPreparedPluginPublication(prepared);
    const published = withPluginMcpRuntime(
      prepared.snapshot,
      mcp.runtimeTools,
      mcp.runtimeToolBindings ?? [],
      mcp.diagnostics,
    );
    const adopted = this.adoptPublishedSnapshot(published, prepared.snapshot);
    this.snapshot = adopted;
    this.desiredSnapshot = adopted;
    this.capabilityGenerations.replaceRevision(adopted.revision);
    pending.completion?.resolve();
    const finalize = preparedPluginPublicationFinalizer(prepared);
    if (finalize) settleInBackground(ignoreFailure(finalize()));
  }

  private adoptPublishedSnapshot(
    snapshot: PluginSnapshot,
    buildContextSource: PluginSnapshot = snapshot,
  ): PluginSnapshot {
    this.revision += 1;
    const published = withPluginSnapshotRevision(snapshot, `plugin-snapshot-${this.revision}`);
    this.miniAppPublication.inheritBuildContext(buildContextSource, published);
    this.metrics.snapshot(published);
    return published;
  }

  runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const result = runAfter(this.operationTail, operation);
    this.operationTail = ignoreFailure(result);
    return result;
  }

  assertUsable(): void {
    if (this.disposed) throw new PluginSystemError('DISPOSED', 'PluginSystem is disposed');
  }
}
