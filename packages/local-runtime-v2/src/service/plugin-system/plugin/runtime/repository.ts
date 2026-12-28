import path from 'node:path';

import { asc, eq } from 'drizzle-orm';
import type { AppDb } from '../../../../infra/db/client.js';
import { pluginDisabledLocalRoots } from '../../../../infra/db/schema/plugin.js';

class PluginRepositoryError extends Error {
  constructor(
    readonly code: string,
    readonly detail: string,
  ) {
    super(`${code}: ${detail}`);
    this.name = 'PluginRepositoryError';
  }
}

export class SqlitePluginRepository {
  constructor(
    private readonly db: AppDb,
    private readonly nowMs: () => number = Date.now,
  ) {}

  isLocalPluginEnabled(canonicalRoot: string): boolean {
    const identity = assertCanonicalRoot(canonicalRoot);
    const row = this.db
      .select({ canonicalRoot: pluginDisabledLocalRoots.canonicalRoot })
      .from(pluginDisabledLocalRoots)
      .where(eq(pluginDisabledLocalRoots.canonicalRoot, identity))
      .get();
    return row === undefined;
  }

  setLocalPluginEnabled(canonicalRoot: string, enabled: boolean): void {
    const identity = assertCanonicalRoot(canonicalRoot);
    if (enabled) {
      this.db
        .delete(pluginDisabledLocalRoots)
        .where(eq(pluginDisabledLocalRoots.canonicalRoot, identity))
        .run();
      return;
    }
    const updatedAtMs = this.nowMs();
    this.db
      .insert(pluginDisabledLocalRoots)
      .values({ canonicalRoot: identity, updatedAtMs })
      .onConflictDoUpdate({
        target: pluginDisabledLocalRoots.canonicalRoot,
        set: { updatedAtMs },
      })
      .run();
  }

  listDisabledLocalPluginRoots(): string[] {
    return this.db
      .select({ canonicalRoot: pluginDisabledLocalRoots.canonicalRoot })
      .from(pluginDisabledLocalRoots)
      .orderBy(asc(pluginDisabledLocalRoots.canonicalRoot))
      .all()
      .map((row) => {
        if (typeof row.canonicalRoot !== 'string') {
          fail('STATE_CORRUPT', 'local disabled Plugin row has an invalid identity');
        }
        return row.canonicalRoot;
      });
  }

  pruneMissingLocalPlugins(existingCanonicalRoots: ReadonlySet<string>): void {
    const existing = new Set([...existingCanonicalRoots].map((root) => assertCanonicalRoot(root)));
    for (const disabledRoot of this.listDisabledLocalPluginRoots()) {
      if (!existing.has(disabledRoot)) {
        this.db
          .delete(pluginDisabledLocalRoots)
          .where(eq(pluginDisabledLocalRoots.canonicalRoot, disabledRoot))
          .run();
      }
    }
  }
}

function assertCanonicalRoot(value: string): string {
  if (!path.isAbsolute(value)) fail('LOCAL_IDENTITY_INVALID', 'local Plugin root must be absolute');
  return path.normalize(value);
}

function fail(code: string, detail: string): never {
  throw new PluginRepositoryError(code, detail);
}
