export interface MigrationEntry {
  readonly version: number;
  readonly name: string;
  readonly up: string | ((database: MigrationDatabase) => void);
  /**
   * Opt-in pre-migration whole-database backup. Backups are not a blanket
   * policy: the author of a risky migration (destructive rewrite, lossy data
   * transform) sets `backup: true` and `initializeDatabase` creates one
   * verified campaign backup before running the pending set. When the backup
   * cannot be produced, the entry is quarantined instead of running bare.
   * See `.harness/docs/adr/local-runtime-migration-fault-tolerance.md`.
   */
  readonly backup?: true;
}

interface MigrationStatement {
  all(...params: readonly unknown[]): unknown[];
  run(...params: readonly unknown[]): unknown;
}

export interface MigrationDatabase {
  exec(sql: string): void;
  prepare(sql: string): MigrationStatement;
}

/**
 * 런타임 migration runner.
 *
 * 설계 선택: drizzle-kit 런타임에 의존하지 않는다. migration SQL은 직접 작성해 코드에 선언한다.
 * drizzle-kit은 dev에서 diff schema → SQL 초안 생성에만 쓴다.
 *
 * drizzle-kit migrate()를 쓰지 않는 이유:
 * 1. drizzle-kit 런타임은 fs로 migration 디렉터리를 읽어야 해서 Electron asar와 맞지 않는다.
 * 2. v1 데이터와 공존해야 하고, 일부 migration은 순수 DDL이 아니라 data backfill이다.
 * 3. 런타임 의존성을 최소로 유지한다: drizzle-orm + better-sqlite3뿐.
 *
 * @public Strict fail-fast runner. Production startup goes through
 * runMigrationsWithRecovery; this remains the dist API for the rehearsal
 * scripts (`scripts/session-storage-real-data-rehearsal.mjs`), the schema
 * snapshot generator, and focused tests that need exact-throw semantics.
 */
export function runMigrations(
  rawDb: MigrationDatabase,
  migrations: readonly MigrationEntry[],
  options: MigrationHistoryOptions = {},
): void {
  validateMigrationEntries(migrations);
  const historyTable = resolveHistoryTable(options);

  // meta 테이블이 있는지 확인한다
  ensureMigrationHistoryTable(rawDb, historyTable);

  const applied = readAppliedVersionSet(rawDb, historyTable);

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    rawDb.exec('BEGIN IMMEDIATE');
    try {
      if (isMigrationApplied(rawDb, migration.version, historyTable)) {
        rawDb.exec('COMMIT');
        applied.add(migration.version);
        continue;
      }
      if (typeof migration.up === 'string') {
        rawDb.exec(migration.up);
      } else {
        migration.up(rawDb);
      }
      rawDb
        .prepare(`INSERT INTO ${historyTable} (version, applied_at_ms) VALUES (?, ?)`)
        .run(migration.version, Date.now());
      rawDb.exec('COMMIT');
      applied.add(migration.version);
    } catch (err) {
      rawDb.exec('ROLLBACK');
      throw err;
    }
  }
}

/** 메인 DB가 이어서 쓰는 마이그레이션 기록 테이블. 다른 SQLite(예: Bunny 독립 DB)는 자체 테이블 이름을 쓴다. */
const DEFAULT_MIGRATION_HISTORY_TABLE = 'local_runtime_v2_schema_migrations';

export interface MigrationHistoryOptions {
  /** 마이그레이션 기록 테이블 이름. `[a-z_][a-z0-9_]*`만 허용하며 기본값은 메인 DB의 기록 테이블. */
  readonly historyTable?: string;
}

function resolveHistoryTable(options: MigrationHistoryOptions): string {
  const table = options.historyTable ?? DEFAULT_MIGRATION_HISTORY_TABLE;
  if (!/^[a-z_][a-z0-9_]*$/u.test(table)) {
    throw new Error(`Invalid migration history table name: ${table}`);
  }
  return table;
}

export interface FailedMigration {
  readonly version: number;
  readonly name: string;
  readonly error: unknown;
}

export interface MigrationRecoveryRunResult {
  /** Entries that still failed after the same-boot immediate retry. */
  readonly failures: readonly FailedMigration[];
}

/**
 * Safe-mode migration runner: apply each pending entry, retry a failed entry
 * once within the same boot (the cross-process migration lock is still held,
 * so nothing wrote to the database between the attempts and a transient
 * failure gets a second chance), and record a deterministic failure instead
 * of throwing so the remaining pending entries still run. Entries listed in
 * `skipVersions` (the persisted quarantine list) are never attempted and are
 * never written into the version table.
 * See `.harness/docs/adr/local-runtime-migration-fault-tolerance.md`.
 */
export function runMigrationsWithRecovery(
  rawDb: MigrationDatabase,
  migrations: readonly MigrationEntry[],
  options: { readonly skipVersions?: ReadonlySet<number> } & MigrationHistoryOptions = {},
): MigrationRecoveryRunResult {
  validateMigrationEntries(migrations);
  const historyTable = resolveHistoryTable(options);
  ensureMigrationHistoryTable(rawDb, historyTable);
  const applied = readAppliedVersionSet(rawDb, historyTable);
  const failures: FailedMigration[] = [];

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    if (options.skipVersions?.has(migration.version)) continue;
    try {
      applyMigrationOnce(rawDb, migration, historyTable);
    } catch {
      try {
        applyMigrationOnce(rawDb, migration, historyTable);
      } catch (retryError) {
        failures.push({ version: migration.version, name: migration.name, error: retryError });
        continue;
      }
    }
    applied.add(migration.version);
  }
  return { failures };
}

/** One transactional attempt at a single migration entry. */
function applyMigrationOnce(
  rawDb: MigrationDatabase,
  migration: MigrationEntry,
  historyTable: string,
): void {
  rawDb.exec('BEGIN IMMEDIATE');
  try {
    if (isMigrationApplied(rawDb, migration.version, historyTable)) {
      rawDb.exec('COMMIT');
      return;
    }
    if (typeof migration.up === 'string') {
      rawDb.exec(migration.up);
    } else {
      migration.up(rawDb);
    }
    rawDb
      .prepare(`INSERT INTO ${historyTable} (version, applied_at_ms) VALUES (?, ?)`)
      .run(migration.version, Date.now());
    rawDb.exec('COMMIT');
  } catch (err) {
    try {
      rawDb.exec('ROLLBACK');
    } catch {
      // Some SQLite errors abort the transaction on their own; a rollback on
      // an already-closed transaction must not mask the original failure.
    }
    throw err;
  }
}

function ensureMigrationHistoryTable(rawDb: MigrationDatabase, historyTable: string): void {
  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS ${historyTable} (
      version INTEGER PRIMARY KEY,
      applied_at_ms INTEGER NOT NULL
    );
  `);
}

function readAppliedVersionSet(rawDb: MigrationDatabase, historyTable: string): Set<number> {
  const applied = new Set<number>();
  for (const row of rawDb.prepare(`SELECT version FROM ${historyTable}`).all()) {
    if (!isVersionRow(row)) throw new Error('Invalid v2 schema migration history row');
    applied.add(row.version);
  }
  return applied;
}

function isMigrationApplied(
  rawDb: MigrationDatabase,
  version: number,
  historyTable: string,
): boolean {
  const rows = rawDb.prepare(`SELECT version FROM ${historyTable} WHERE version = ?`).all(version);
  if (rows.length === 0) return false;
  if (rows.length !== 1 || !isVersionRow(rows[0])) {
    throw new Error('Invalid v2 schema migration history row');
  }
  return true;
}

function validateMigrationEntries(migrations: readonly MigrationEntry[]): void {
  const versions = new Set<number>();
  const names = new Set<string>();
  let previousVersion = 0;

  for (const migration of migrations) {
    if (!Number.isSafeInteger(migration.version) || migration.version <= 0) {
      throw new Error(`Invalid migration version: ${migration.version}`);
    }
    if (migration.name.trim().length === 0) {
      throw new Error(`Migration ${migration.version} has an empty name`);
    }
    if (versions.has(migration.version)) {
      throw new Error(`Duplicate migration version: ${migration.version}`);
    }
    if (names.has(migration.name)) {
      throw new Error(`Duplicate migration name: ${migration.name}`);
    }
    if (migration.version <= previousVersion) {
      throw new Error('Migration entries must be ordered by ascending version');
    }
    versions.add(migration.version);
    names.add(migration.name);
    previousVersion = migration.version;
  }
}

function isVersionRow(value: unknown): value is { version: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    typeof value.version === 'number' &&
    Number.isSafeInteger(value.version)
  );
}
