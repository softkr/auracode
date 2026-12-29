import { mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadBetterSqlite3, type SqliteRunResult } from '@mavis/shared/sqlite-driver';
import { BetterSQLiteSession } from 'drizzle-orm/better-sqlite3/session';
import { BaseSQLiteDatabase, SQLiteSyncDialect } from 'drizzle-orm/sqlite-core';

export type AppDb = BaseSQLiteDatabase<'sync', SqliteRunResult>;

interface BetterSqlite3Statement {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): BetterSqlite3RunResult;
  iterate(...params: unknown[]): IterableIterator<unknown>;
}

interface BetterSqlite3RunResult {
  readonly changes: number;
}

interface BetterSqlite3OpenOptions {
  readonly readonly?: boolean;
  readonly fileMustExist?: boolean;
  readonly timeout?: number;
}

export interface BetterSqlite3Instance {
  exec(sql: string): void;
  prepare(sql: string): BetterSqlite3Statement;
  backup(filename: string): Promise<void>;
  transaction<T>(fn: () => T): BetterSqlite3Transaction<T>;
  close(): void;
}

interface BetterSqlite3Transaction<T> {
  (): T;
  immediate(): T;
}

export type BetterSqlite3Constructor = new (
  filename: string,
  options?: BetterSqlite3OpenOptions,
) => BetterSqlite3Instance;

const DB_FILE = 'runtime-state.sqlite';
const DB_RELATIVE_PATH = join('v2', 'sqlite', DB_FILE);
const INCREMENTAL_AUTO_VACUUM = 2;
const RECLAIM_STEP_BYTES = 16 * 1024 * 1024;

/**
 * Only a file without tables can switch to incremental auto-vacuum, so the pragma runs for new
 * files only. On a database that is already incremental the same pragma still takes the write
 * lock, so running it on every open would fail whenever another connection is writing.
 */
const NEW_DATABASE_PRAGMAS = 'PRAGMA auto_vacuum = INCREMENTAL;';

/**
 * Applied to runtime SQLite connections (writable and read-only) so temporary B-trees and
 * statement subjournals stay in process memory instead of opening `etilqs_*` files under the
 * host OS `%TMP%` / `%TEMP%` / `TMPDIR` directory. `hasValidIntegrity` keeps its isolated
 * verification connection on the default setting with a bounded 32 MiB page cache.
 */
const CONNECTION_PRAGMAS = `
  PRAGMA busy_timeout = 5000;
  PRAGMA temp_store = MEMORY;
`;

/**
 * Connection PRAGMAs shared by the v2 client and the v1 compatibility connection.
 * journal_size_limit truncates the WAL after a checkpoint so one large transaction does not keep
 * its WAL size on disk.
 */
const WRITABLE_CONNECTION_PRAGMAS = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA journal_size_limit = 67108864;
`;

export interface DatabaseSpaceReclaimResult {
  readonly outcome: 'reclaimed' | 'nothing_to_reclaim' | 'not_incremental' | 'partial';
  readonly freedBytes: number;
}

export interface DatabaseClientOptions {
  readonly dataDir: string;
  /** dataDir 기준 데이터베이스 파일의 상대 경로. 기본값은 데스크톱 메인 DB `v2/sqlite/runtime-state.sqlite`. */
  readonly relativePath?: string;
  /** 기존 데이터베이스를 조회한다. 디렉터리나 파일을 만들지 않고 쓰기 PRAGMA도 설정하지 않는다. */
  readonly readonly?: boolean;
}

export class DatabaseClient {
  private rawDb_: BetterSqlite3Instance | null = null;
  private drizzleDb: AppDb | null = null;
  private readonly dbPath: string;
  private readonly options: DatabaseClientOptions;

  constructor(options: DatabaseClientOptions) {
    this.options = options;
    this.dbPath = join(options.dataDir, options.relativePath ?? DB_RELATIVE_PATH);
  }

  get db(): AppDb {
    if (!this.drizzleDb) this.open();
    if (!this.drizzleDb) throw new Error('Database connection was not initialized');
    return this.drizzleDb;
  }

  /** 데이터베이스 메인 파일 경로(백업 campaign identity와 디스크 사전 점검이 원본 파일 메타데이터를 읽어야 함). */
  get databasePath(): string {
    return this.dbPath;
  }

  /** 저수준 SQLite 핸들을 가져온다(raw SQL / migration용) */
  get rawDb(): BetterSqlite3Instance {
    if (!this.rawDb_) this.open();
    const rawDb = this.rawDb_;
    if (!rawDb) throw new Error('Database connection was not initialized');
    return rawDb;
  }

  /** SQLite 온라인 백업 API로 현재 연결을 지정한 파일에 저장한다. */
  async backup(destinationPath: string): Promise<void> {
    await this.rawDb.backup(destinationPath);
  }

  /** 독립된 읽기 전용 연결로 백업을 검사한다. 단일 행 `ok`만 통과로 본다. */
  hasValidIntegrity(databasePath: string): boolean {
    const Database = loadSqlite3Constructor();
    const verificationDb = new Database(databasePath, {
      readonly: true,
      fileMustExist: true,
    });
    try {
      // Connection-scoped 32 MiB page cache (negative = KiB): the full check
      // over a multi-GiB backup thrashed the default cache. Not persisted and
      // released with the connection; the check itself stays complete.
      verificationDb.exec('PRAGMA cache_size = -32768');
      const rows = verificationDb.prepare('PRAGMA integrity_check').all();
      return rows.length === 1 && isIntegrityOkRow(rows[0]);
    } finally {
      verificationDb.close();
    }
  }

  /**
   * Returns free pages to the file system in 16 MiB steps until none are left or `shouldStop`
   * turns true. Each step holds the write lock, so the caller's pause runs between steps. Only
   * databases created with incremental auto-vacuum can do this; older files report
   * `not_incremental` and keep their size.
   */
  async reclaimFreePages(limits: {
    /** True once the caller's deadline passed or the Runtime is stopping. */
    readonly shouldStop: () => boolean;
    /** Runs between two steps so writers in other processes get the lock. */
    readonly yieldToOtherWriters: () => Promise<void>;
    readonly stepBytes?: number;
  }): Promise<DatabaseSpaceReclaimResult> {
    if (this.options.readonly) return { outcome: 'not_incremental', freedBytes: 0 };
    const db = this.rawDb;
    if (readPragmaNumber(db, 'auto_vacuum') !== INCREMENTAL_AUTO_VACUUM) {
      return { outcome: 'not_incremental', freedBytes: 0 };
    }
    const pageSize = readPragmaNumber(db, 'page_size');
    const stepPages = Math.max(1, Math.floor((limits.stepBytes ?? RECLAIM_STEP_BYTES) / pageSize));
    let freedPages = 0;
    for (let free = freePages(db); free > 0; free = freePages(db)) {
      if (limits.shouldStop()) return { outcome: 'partial', freedBytes: freedPages * pageSize };
      // exec steps the pragma to completion; a prepared statement's run() frees a single page.
      db.exec(`PRAGMA incremental_vacuum(${Math.min(stepPages, free)})`);
      const left = freePages(db);
      if (left >= free) return { outcome: 'partial', freedBytes: freedPages * pageSize };
      freedPages += free - left;
      if (left > 0) await limits.yieldToOtherWriters();
    }
    return {
      outcome: freedPages > 0 ? 'reclaimed' : 'nothing_to_reclaim',
      freedBytes: freedPages * pageSize,
    };
  }

  close(): void {
    if (this.rawDb_) {
      this.rawDb_.close();
      this.rawDb_ = null;
      this.drizzleDb = null;
    }
  }

  private open(): BetterSqlite3Instance {
    if (!this.options.readonly) mkdirSync(dirname(this.dbPath), { recursive: true });
    const isNewDatabaseFile = !this.options.readonly && isMissingOrEmptyFile(this.dbPath);
    const Database = loadSqlite3Constructor();
    const sqlite = new Database(
      this.dbPath,
      this.options.readonly ? { readonly: true, fileMustExist: true } : undefined,
    );
    try {
      sqlite.exec(CONNECTION_PRAGMAS);
      // v1과 v2는 당분간 별도 connection으로 같은 데이터베이스 파일에 접근하므로 PRAGMA가 반드시 일치해야 한다.
      if (!this.options.readonly) {
        if (isNewDatabaseFile) sqlite.exec(NEW_DATABASE_PRAGMAS);
        sqlite.exec(WRITABLE_CONNECTION_PRAGMAS);
      }
      const drizzleDb = createAppDb(sqlite);
      this.rawDb_ = sqlite;
      this.drizzleDb = drizzleDb;
      return sqlite;
    } catch (error) {
      try {
        sqlite.close();
      } catch {
        // Preserve the connection initialization error.
      }
      throw error;
    }
  }
}

/** Resolve the SQLite constructor for target and read-only source connections. */
export function loadSqlite3Constructor(): BetterSqlite3Constructor {
  return loadBetterSqlite3();
}

/** drizzle's own better-sqlite3 entry point imports the native module, which Bun cannot load. */
export function createAppDb(client: BetterSqlite3Instance): AppDb {
  const dialect = new SQLiteSyncDialect();
  const session = new BetterSQLiteSession(client as never, dialect, undefined);
  return new BaseSQLiteDatabase<'sync', SqliteRunResult, Record<string, never>>(
    'sync',
    dialect,
    session as never,
    undefined,
  );
}

function isMissingOrEmptyFile(path: string): boolean {
  try {
    return statSync(path).size === 0;
  } catch {
    return true;
  }
}

function freePages(db: BetterSqlite3Instance): number {
  return readPragmaNumber(db, 'freelist_count');
}

function readPragmaNumber(db: BetterSqlite3Instance, name: string): number {
  const row = db.prepare(`PRAGMA ${name}`).get();
  const value = isObject(row) ? row[name] : undefined;
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`SQLite PRAGMA ${name} returned no integer`);
  }
  return value;
}

function isIntegrityOkRow(row: unknown): boolean {
  return isObject(row) && row.integrity_check === 'ok';
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
