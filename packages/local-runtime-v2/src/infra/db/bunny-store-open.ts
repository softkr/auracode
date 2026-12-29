import { existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

import { BUNNY_DATABASE_RELATIVE_PATH } from '@mavis/shared/local-runtime-paths';

import { createAppDb, DatabaseClient, loadSqlite3Constructor, type AppDb } from './client.js';
import { runMigrations } from './migrate.js';
import { logger } from '../logging/logger.js';
import { incrementMetric, type MetricsClient } from '../logging/metrics.js';
import {
  BUNNY_INITIALIZED_AT_KEY,
  BUNNY_STORE_CREATED_AT_KEY,
  readBunnySetting,
  writeBunnySetting,
  type BunnyDb,
  type BunnyStore,
} from './bunny-store.js';
import {
  BUNNY_STORE_MIGRATION_HISTORY_TABLE,
  BUNNY_STORE_MIGRATIONS,
} from './bunny-store-migrations.js';
import { BUNNY_STORE_TABLE_METADATA } from './schema/bunny-store.js';

export interface OpenBunnyStoreOptions {
  readonly dataDir: string;
  readonly nowMs?: () => number;
}

/** Runtime이 가진 Bunny DB 연결. 닫는 순서는 runtime이 책임진다(Bunny DB 먼저, 그다음 메인 DB). */
export interface BunnyStoreClient extends BunnyStore {
  /** 이번 시작에서 손상되거나 구조가 맞지 않는 이전 파일의 이름을 바꾸고 빈 DB를 다시 만들었는지 여부. */
  readonly rebuiltFrom?: string;
  /** 재생성의 저카디널리티 원인. 시작 지표에만 쓰며 `rebuiltFrom`과 함께 나타난다. */
  readonly rebuildReason?: BunnyStoreRebuildReason;
  close(): void;
}

/** 처음 쓸 때 비로소 여는 Bunny DB. runtime이 시작할 때 받는 것이 이것이다. */
export interface LazyBunnyStoreClient extends BunnyStoreClient {
  /** DB가 열린 뒤(열지 못해 메모리 빈 DB로 바뀐 경우 포함) `listener`를 한 번 호출한다. 이미 열려 있으면 즉시 호출한다. */
  whenOpened(listener: (store: BunnyStoreClient) => void): void;
}

type BunnyStoreRebuildReason = 'integrity_check_failed' | 'schema_mismatch';

/** `bunny_store_open_total`의 레이블. 값 범위는 고정이며 경로나 오류 원문은 포함하지 않는다. */
interface BunnyStoreOpenMetricLabels {
  readonly outcome: 'ok' | 'rebuilt' | 'unavailable';
  readonly reason: 'none' | BunnyStoreRebuildReason | 'open_error';
}

function bunnyStoreOpenMetricLabels(
  store: Pick<BunnyStoreClient, 'unavailable' | 'rebuiltFrom' | 'rebuildReason'>,
): BunnyStoreOpenMetricLabels {
  if (store.unavailable !== undefined) return { outcome: 'unavailable', reason: 'open_error' };
  if (store.rebuiltFrom !== undefined) {
    return { outcome: 'rebuilt', reason: store.rebuildReason ?? 'integrity_check_failed' };
  }
  return { outcome: 'ok', reason: 'none' };
}

/** runtime이 시작할 때마다 Bunny DB 열기 결과를 한 번 보고한다. 지표 실패는 시작에 영향을 주지 않는다. */
export function recordBunnyStoreOpenMetric(
  metrics: Pick<MetricsClient, 'counter'> | undefined,
  store: Pick<BunnyStoreClient, 'unavailable' | 'rebuiltFrom' | 'rebuildReason'>,
): void {
  // Metrics are observational only: incrementMetric never throws.
  incrementMetric(metrics, 'bunny_store_open_total', 1, bunnyStoreOpenMetricLabels(store));
}

/**
 * `<dataDir>/bunny/data/bunny.sqlite`. 처음 쓸 때 연다: `db`의 멤버 읽기, 백업, `open()` 중 하나.
 * 열기는 openBunnyStoreOrUnavailable을 거치며, 열지 못하면 `unavailable`인 메모리 빈 DB로 바뀐다. 열기 전에는 DB 파일이
 * 만들어지지 않고 `unavailable` 등의 상태는 모두 undefined다. 닫은 뒤에는 다시 열지 않는다.
 */
export function openBunnyStoreLazily(options: OpenBunnyStoreOptions): LazyBunnyStoreClient {
  const path = join(options.dataDir, BUNNY_DATABASE_RELATIVE_PATH);
  const listeners: ((store: BunnyStoreClient) => void)[] = [];
  let store: BunnyStoreClient | undefined;
  let closed = false;
  let hasData = false;
  const open = (): BunnyStoreClient => {
    // Closed wins over open: the store's connection would otherwise reconnect on the next query.
    if (closed) throw new Error('Bunny store is closed');
    if (store) return store;
    const opened = openBunnyStoreOrUnavailable(options);
    store = opened;
    for (const listener of listeners.splice(0)) notify(listener, opened);
    return opened;
  };
  return {
    db: lazyConnection(() => open().db),
    get path() {
      return store?.path ?? path;
    },
    get unavailable() {
      return store?.unavailable;
    },
    get rebuiltFrom() {
      return store?.rebuiltFrom;
    },
    get rebuildReason() {
      return store?.rebuildReason;
    },
    backup: (destinationPath) => open().backup(destinationPath),
    hasData: () => {
      // Nothing deletes the file while the runtime runs, so once seen it stays seen.
      if (!hasData) hasData = store !== undefined || existsSync(path);
      return hasData;
    },
    open: () => {
      open();
    },
    whenOpened: (listener) => {
      if (store) notify(listener, store);
      else listeners.push(listener);
    },
    close: () => {
      closed = true;
      store?.close();
    },
  };
}

function notify(listener: (store: BunnyStoreClient) => void, store: BunnyStoreClient): void {
  try {
    listener(store);
  } catch (error) {
    logger.warn(
      { error: error instanceof Error ? error.message : String(error) },
      'Bunny store open listener failed',
    );
  }
}

/**
 * 연결을 대신하는 프록시: 멤버를 처음 읽을 때 DB를 열고, 이후 멤버를 실제 연결로 전달한다(메서드는 실제 연결에 바인딩).
 * 프로토타입도 실제 연결의 것을 쓰므로 Drizzle이 클래스로 연결 종류를 판단할 때 실제 연결로 보인다. 멤버를 읽을 때마다 먼저 `connect`를 거치며,
 * DB가 닫히면 오류를 던지므로 캐시된 바인딩 메서드가 다시 나가지 않는다.
 */
function lazyConnection(connect: () => BunnyDb): BunnyDb {
  const bound = new Map<PropertyKey, unknown>();
  return new Proxy({} as BunnyDb, {
    get(_target, property) {
      const db = connect();
      if (bound.has(property)) return bound.get(property);
      const value: unknown = Reflect.get(db, property, db);
      if (typeof value !== 'function') return value;
      const method = (value as (...args: unknown[]) => unknown).bind(db);
      bound.set(property, method);
      return method;
    },
    has: (_target, property) => Reflect.has(connect(), property),
    getPrototypeOf: () => Reflect.getPrototypeOf(connect()),
  });
}

/**
 * Bunny DB를 연다. 열지 못하면(디렉터리 쓰기 불가, 파일 점유, 마이그레이션 실패 등. 손상과 구조 불일치는
 * openBunnyStore에서 이미 이름을 바꾸고 다시 만들었음) error를 기록하고 `unavailable`로 표시된 메모리 빈 DB를 반환한다.
 * Bunny DB의 실패는 Bunny만 끄고 runtime 시작은 막지 않는다. 일시적 오류에는 이름을 바꾸거나 다시 만들지 않고 다음
 * 시작 때 그대로 재시도한다.
 *
 * @internal 런타임은 openBunnyStoreLazily로 연다. export는 테스트 전용이다.
 */
export function openBunnyStoreOrUnavailable(options: OpenBunnyStoreOptions): BunnyStoreClient {
  try {
    return openBunnyStore(options);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.error(
      { dataDir: options.dataDir, reason },
      'Bunny store could not be opened; Bunny is off for this run and the rest of the runtime starts',
    );
    return openUnavailableBunnyStore(options, reason);
  }
}

function openUnavailableBunnyStore(
  options: OpenBunnyStoreOptions,
  reason: string,
): BunnyStoreClient {
  const Database = loadSqlite3Constructor();
  const sqlite = new Database(':memory:');
  try {
    // Same connection rules as a file-backed Bunny store.
    sqlite.exec('PRAGMA foreign_keys = ON;');
    runMigrations(sqlite, BUNNY_STORE_MIGRATIONS, {
      historyTable: BUNNY_STORE_MIGRATION_HISTORY_TABLE,
    });
    const appDb: AppDb = createAppDb(sqlite);
    const db = appDb as BunnyDb;
    seedSettings(db, (options.nowMs ?? Date.now)());
    return {
      db,
      path: ':memory:',
      unavailable: reason,
      backup: () => Promise.reject(new Error(`Bunny store is unavailable: ${reason}`)),
      hasData: () => true,
      open: () => undefined,
      close: () => sqlite.close(),
    };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}

/**
 * `<dataDir>/bunny/data/bunny.sqlite`를 열고 Bunny DB 마이그레이션을 끝까지 실행한다.
 *
 * 메인 DB의 백업, 격리, 엄격 채널은 적용하지 않는다: 파일이 손상되었거나 테이블 구조가 맞지 않으면 이름을
 * `bunny.sqlite.corrupt-<ms>`로 바꾸고 빈 DB를 만든 뒤 error 로그를 남긴다. 마이그레이션은 반복 실행할 수 있다.
 * 그 외 열기 실패는 평소처럼 던진다.
 *
 * @internal 런타임은 openBunnyStoreLazily로 연다. export는 실제 Bunny DB가 필요한 테스트 전용이다.
 */
export function openBunnyStore(options: OpenBunnyStoreOptions): BunnyStoreClient {
  const nowMs = options.nowMs ?? Date.now;
  const clientOptions = {
    dataDir: options.dataDir,
    relativePath: BUNNY_DATABASE_RELATIVE_PATH,
  };
  let client = new DatabaseClient(clientOptions);
  const path = client.databasePath;
  let rebuild: { from: string; reason: BunnyStoreRebuildReason } | undefined;

  if (existsSync(path) && !hasIntegrity(client, path)) {
    // The check uses its own read-only connection; drop any handle before moving the files.
    client.close();
    rebuild = quarantine(path, nowMs(), 'integrity_check_failed');
    client = new DatabaseClient(clientOptions);
  }
  try {
    migrate(client);
    const mismatch = schemaMismatch(client);
    if (mismatch) {
      client.close();
      rebuild = quarantine(path, nowMs(), 'schema_mismatch', mismatch);
      client = new DatabaseClient(clientOptions);
      migrate(client);
      const again = schemaMismatch(client);
      if (again) throw new Error(`Bunny store schema mismatch after rebuild: ${again}`);
    }
    seedSettings(client.db as BunnyDb, nowMs());
  } catch (error) {
    try {
      client.close();
    } catch {
      // Keep the initialization error.
    }
    throw error;
  }

  const opened = client;
  return {
    get db() {
      return opened.db as BunnyDb;
    },
    path,
    ...(rebuild ? { rebuiltFrom: rebuild.from, rebuildReason: rebuild.reason } : {}),
    backup: (destinationPath) => opened.backup(destinationPath),
    hasData: () => true,
    open: () => undefined,
    close: () => opened.close(),
  };
}

function migrate(client: DatabaseClient): void {
  runMigrations(client.rawDb, BUNNY_STORE_MIGRATIONS, {
    historyTable: BUNNY_STORE_MIGRATION_HISTORY_TABLE,
  });
}

function hasIntegrity(client: DatabaseClient, path: string): boolean {
  try {
    return client.hasValidIntegrity(path);
  } catch {
    // "file is not a database" and similar open failures count as corruption.
    return false;
  }
}

/** 첫 번째 구조 불일치 설명을 반환한다. 구조가 올바르면 undefined를 반환한다. */
function schemaMismatch(client: DatabaseClient): string | undefined {
  for (const table of BUNNY_STORE_TABLE_METADATA) {
    const columns = new Set(
      client.rawDb
        .prepare(`PRAGMA table_info(${table.name})`)
        .all()
        .map((row) => (row as { name: string }).name),
    );
    for (const column of table.columns) if (!columns.has(column)) return `${table.name}.${column}`;
  }
  return undefined;
}

/** DB를 처음 만들 때 생성 시각과 초기화 시각을 쓴다. 이미 값이 있으면 그대로 둔다. */
function seedSettings(db: BunnyDb, now: number): void {
  db.transaction((tx) => {
    if (readBunnySetting(tx, BUNNY_STORE_CREATED_AT_KEY) === undefined)
      writeBunnySetting(tx, BUNNY_STORE_CREATED_AT_KEY, now);
    if (readBunnySetting(tx, BUNNY_INITIALIZED_AT_KEY) === undefined)
      writeBunnySetting(tx, BUNNY_INITIALIZED_AT_KEY, now);
  });
}

function quarantine(
  path: string,
  now: number,
  reason: BunnyStoreRebuildReason,
  detail?: string,
): { from: string; reason: BunnyStoreRebuildReason } {
  const target = `${path}.corrupt-${now}`;
  for (const suffix of ['', '-wal', '-shm']) {
    if (existsSync(`${path}${suffix}`)) renameSync(`${path}${suffix}`, `${target}${suffix}`);
  }
  logger.error(
    { path, quarantinedTo: target, reason: detail ? `${reason}:${detail}` : reason },
    'Bunny store was unreadable; moved it aside and created an empty one',
  );
  return { from: target, reason };
}
