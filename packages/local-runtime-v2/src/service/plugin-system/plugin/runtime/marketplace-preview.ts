import type { PluginSnapshotBuildInputs, PluginSnapshotBuildOptions } from '../../contracts.js';
import { buildPluginMarketplaceSnapshot } from './snapshot-inputs.js';
import type { PluginSnapshot, PluginSnapshotBuilder } from './snapshot-builder.js';

/** Coalesces one local scan and reuses it for the page's search/filter/pagination requests. */
export class MarketplacePreviewCache {
  private preview: PluginSnapshot | undefined;
  private lastGood: PluginSnapshot | undefined;
  private task: { readonly generation: number; readonly promise: Promise<PluginSnapshot> } | undefined;
  private generation = 0;

  invalidate(): void {
    this.generation += 1;
    this.preview = undefined;
  }

  lastGoodSnapshot(): PluginSnapshot | undefined {
    return this.lastGood;
  }

  async read(reuseCached: boolean, build: () => Promise<PluginSnapshot>): Promise<PluginSnapshot> {
    if (reuseCached && this.preview) return this.preview;
    const generation = this.generation;
    if (this.task?.generation === generation) return this.task.promise;
    const promise = build();
    this.task = { generation, promise };
    try {
      const snapshot = await promise;
      if (this.generation !== generation) return this.read(true, build);
      this.preview = snapshot;
      this.lastGood = snapshot;
      return snapshot;
    } finally {
      if (this.task?.promise === promise) this.task = undefined;
    }
  }
}

/** Owns the read-only Marketplace projection without widening PluginSystem's publication API. */
export class PluginMarketplacePreview {
  constructor(
    private readonly options: {
      readonly cache: MarketplacePreviewCache;
      readonly initialize: () => Promise<void>;
      readonly assertUsable: () => void;
      readonly currentSnapshot: () => PluginSnapshot;
      readonly desiredSnapshot: () => PluginSnapshot;
      readonly readSnapshotBuildInputs: (
        desiredSnapshot: PluginSnapshot,
      ) => Promise<PluginSnapshotBuildInputs>;
      readonly builder: PluginSnapshotBuilder;
      readonly isLocalEnabled: (root: string) => boolean;
      readonly recordBuildContext: (
        snapshot: PluginSnapshot,
        context: {
          readonly input: PluginSnapshotBuildInputs;
          readonly options: PluginSnapshotBuildOptions;
        },
      ) => void;
    },
  ) {}

  invalidate(): void {
    this.options.cache.invalidate();
  }

  async read(options: { readonly reuseCached?: boolean } = {}): Promise<PluginSnapshot> {
    await this.options.initialize();
    this.options.assertUsable();
    return this.options.cache.read(options.reuseCached === true, () => this.build());
  }

  buildFromInputs(input: PluginSnapshotBuildInputs): PluginSnapshot {
    const snapshot = buildPluginMarketplaceSnapshot({
      builder: this.options.builder,
      revision: this.options.currentSnapshot().revision,
      snapshotInputs: input,
      isLocalEnabled: this.options.isLocalEnabled,
    });
    this.options.recordBuildContext(snapshot, { input, options: {} });
    return snapshot;
  }

  private async build(): Promise<PluginSnapshot> {
    const input = await this.options.readSnapshotBuildInputs(
      this.options.cache.lastGoodSnapshot() ?? this.options.desiredSnapshot(),
    );
    return this.buildFromInputs(input);
  }
}
