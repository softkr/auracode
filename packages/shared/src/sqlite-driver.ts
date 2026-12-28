import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

/**
 * bun:sqlite behind the better-sqlite3 surface the stores are written against.
 *
 * The two engines differ in ways that fail silently, so every connection goes through here:
 * better-sqlite3 enables foreign keys, waits 5 s for locks, returns `undefined` for no row and
 * Buffers for BLOBs. bun:sqlite does none of that by default.
 */

type SqlValue = string | number | bigint | boolean | Uint8Array | null | undefined;
type SqlParams = readonly (SqlValue | Readonly<Record<string, SqlValue>>)[];

export interface SqliteRunResult {
  readonly changes: number;
  readonly lastInsertRowid: number | bigint;
}

export interface SqliteOpenOptions {
  readonly readonly?: boolean;
  readonly fileMustExist?: boolean;
  /** Lock wait in milliseconds. */
  readonly timeout?: number;
}

interface NativeStatement {
  readonly columnNames: readonly string[];
  run(...params: SqlParams): SqliteRunResult;
  get(...params: SqlParams): Record<string, unknown> | null;
  all(...params: SqlParams): Record<string, unknown>[];
  values(...params: SqlParams): unknown[][];
  iterate(...params: SqlParams): IterableIterator<Record<string, unknown>>;
  finalize(): void;
}

type Transaction<A extends unknown[], T> = ((...args: A) => T) &
  Record<'default' | 'deferred' | 'immediate' | 'exclusive', (...args: A) => T>;

interface NativeDatabase {
  readonly inTransaction: boolean;
  prepare(sql: string): NativeStatement;
  exec(sql: string): unknown;
  transaction<A extends unknown[], T>(fn: (...args: A) => T): Transaction<A, T>;
  serialize(): Uint8Array;
  fileControl(op: number, value: number): number;
  close(throwOnError: boolean): void;
}

interface BunSqliteModule {
  readonly Database: new (filename: string, options: Record<string, boolean>) => NativeDatabase;
  readonly constants: { readonly SQLITE_FCNTL_PERSIST_WAL: number };
}

interface NodeSqliteModule {
  readonly DatabaseSync: new (filename: string) => { close(): void };
  backup(source: { close(): void }, destinationPath: string): Promise<number>;
}

const DEFAULT_LOCK_TIMEOUT_MS = 5_000;
const MEMORY_DATABASE = ':memory:';
const require = createRequire(import.meta.url);

export class SqliteDatabase {
  readonly name: string;
  readonly readonly: boolean;
  private native: NativeDatabase;
  private isOpen = true;
  /** SQLite keeps the file and its WAL open until every statement is finalized. */
  private readonly statements = new Set<WeakRef<NativeStatement>>();
  private readonly collected = new FinalizationRegistry<WeakRef<NativeStatement>>((ref) => {
    this.statements.delete(ref);
  });

  constructor(filename: string = MEMORY_DATABASE, options: SqliteOpenOptions = {}) {
    this.name = filename;
    this.readonly = options.readonly === true;
    this.native = this.readonly
      ? openReadonly(filename)
      : openNative(filename, { readwrite: true, create: options.fileMustExist !== true });
    this.native.exec(`PRAGMA busy_timeout = ${options.timeout ?? DEFAULT_LOCK_TIMEOUT_MS}`);
    this.native.exec('PRAGMA foreign_keys = ON');
    // The macOS system library ships with the legacy rename behavior, which leaves references to
    // a renamed table stale.
    this.native.exec('PRAGMA legacy_alter_table = OFF');
  }

  get open(): boolean {
    return this.isOpen;
  }

  get inTransaction(): boolean {
    return this.isOpen && this.native.inTransaction;
  }

  prepare(sql: string): SqliteStatement {
    this.assertOpen();
    const statement = this.native.prepare(sql);
    const ref = new WeakRef(statement);
    this.statements.add(ref);
    this.collected.register(statement, ref);
    return new SqliteStatement(statement);
  }

  exec(sql: string): this {
    this.assertOpen();
    this.native.exec(sql);
    return this;
  }

  transaction<A extends unknown[], T>(fn: (...args: A) => T): Transaction<A, T> {
    this.assertOpen();
    const run = this.native.transaction((...args: A): T => {
      const result = fn(...args);
      // The commit would run before the promise settles, so its writes would escape the transaction.
      if (isPromiseLike(result)) throw new TypeError('Transaction function cannot return a promise');
      return result;
    });
    return Object.assign((...args: A) => run(...args), {
      default: (...args: A) => run(...args),
      deferred: (...args: A) => run.deferred(...args),
      immediate: (...args: A) => run.immediate(...args),
      exclusive: (...args: A) => run.exclusive(...args),
    });
  }

  /** Copies the database with SQLite's online backup API, which bun:sqlite does not expose. */
  async backup(destinationPath: string): Promise<void> {
    this.assertOpen();
    if (this.name === MEMORY_DATABASE) {
      writeFileSync(destinationPath, this.native.serialize());
      return;
    }
    const { DatabaseSync, backup } = require('node:sqlite') as NodeSqliteModule;
    const source = new DatabaseSync(this.name);
    try {
      await backup(source, destinationPath);
    } finally {
      source.close();
    }
  }

  close(): this {
    if (!this.isOpen) return this;
    this.isOpen = false;
    for (const ref of this.statements) ref.deref()?.finalize();
    this.statements.clear();
    if (!this.readonly && this.name !== MEMORY_DATABASE) {
      // The macOS system library keeps an emptied WAL beside the file otherwise.
      this.native.fileControl(bunSqlite().constants.SQLITE_FCNTL_PERSIST_WAL, 0);
    }
    this.native.close(true);
    return this;
  }

  private assertOpen(): void {
    if (!this.isOpen) throw new TypeError('The database connection is not open');
  }
}

export class SqliteStatement {
  private arrayRows = false;

  constructor(private readonly native: NativeStatement) {}

  /** Returns rows as arrays, which keeps same-named columns of a join apart. */
  raw(enabled = true): this {
    this.arrayRows = enabled;
    return this;
  }

  run(...params: SqlParams): SqliteRunResult {
    return this.native.run(...params);
  }

  get(...params: SqlParams): unknown {
    if (!this.arrayRows) return toBufferRow(this.native.get(...params) ?? undefined);
    const names = this.native.columnNames;
    // values() reads every row, so it is only used when an object would drop a same-named column.
    if (new Set(names).size !== names.length) return toBufferArray(this.native.values(...params)[0]);
    const row = this.native.get(...params);
    return row ? toBufferArray(names.map((name) => row[name])) : undefined;
  }

  all(...params: SqlParams): unknown[] {
    const rows = this.arrayRows ? this.native.values(...params) : this.native.all(...params);
    for (const row of rows) {
      if (Array.isArray(row)) toBufferArray(row);
      else toBufferRow(row);
    }
    return rows;
  }

  *iterate(...params: SqlParams): IterableIterator<unknown> {
    for (const row of this.native.iterate(...params)) yield toBufferRow(row);
  }
}

export function loadBetterSqlite3(): typeof SqliteDatabase {
  return SqliteDatabase;
}

function bunSqlite(): BunSqliteModule {
  return require('bun:sqlite') as BunSqliteModule;
}

function openNative(filename: string, options: Record<string, boolean>): NativeDatabase {
  return new (bunSqlite().Database)(filename, { ...options, strict: true });
}

/**
 * The macOS system library cannot open a cleanly closed WAL database read-only: that needs a new
 * `-shm` file, which it refuses to create. Callers would take a healthy database for a damaged
 * one, so reopen it writable and let `query_only` reject writes.
 */
function openReadonly(filename: string): NativeDatabase {
  const native = openNative(filename, { readonly: true });
  try {
    native.prepare('PRAGMA schema_version').get();
    return native;
  } catch (error) {
    if (errorCode(error) !== 'SQLITE_CANTOPEN') return native;
    native.close(false);
    const writable = openNative(filename, { readwrite: true, create: false });
    writable.exec('PRAGMA query_only = ON');
    return writable;
  }
}

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, 'code') : undefined;
}

function isPromiseLike(value: unknown): boolean {
  return typeof value === 'object' && value !== null && typeof Reflect.get(value, 'then') === 'function';
}

function toBuffer(value: unknown): unknown {
  return value instanceof Uint8Array && !Buffer.isBuffer(value)
    ? Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    : value;
}

function toBufferRow<T extends Record<string, unknown> | undefined>(row: T): T {
  for (const key in row) {
    if (row[key] instanceof Uint8Array) Object.assign(row, { [key]: toBuffer(row[key]) });
  }
  return row;
}

function toBufferArray(row: unknown[] | undefined): unknown[] | undefined {
  row?.forEach((value, index) => {
    if (value instanceof Uint8Array) row[index] = toBuffer(value);
  });
  return row;
}
