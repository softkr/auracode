import { eq } from 'drizzle-orm';

import type { AppDb } from './client.js';
import { bunnySettings } from './schema/bunny-store.js';

/**
 * Bunny 독립 DB 연결. 브랜드 필드는 타입에만 존재한다: 저장소와 서비스는 이 타입만 받아
 * 메인 DB 연결이 잘못 전달되어 메인 DB에 남은 폐기된 동명 테이블에 조용히 쓰이는 일을 막는다.
 */
export type BunnyDb = AppDb & { readonly __store: 'bunny' };

/** 서비스 계층에 필요한 Bunny DB 기능: 쿼리 연결과 DB 전체 온라인 백업(reset용). */
export interface BunnyStore {
  /** 쿼리 연결. DB가 아직 열리지 않았으면 처음 쓸 때 연다. */
  readonly db: BunnyDb;
  /** 데이터베이스 메인 파일 경로. */
  readonly path: string;
  /** SQLite 온라인 백업 API로 `destinationPath`에 사본을 저장한다. */
  backup(destinationPath: string): Promise<void>;
  /** DB에 데이터가 있을 수 있는지 여부: 이번 실행에서 이미 열었거나 DB 파일이 이미 있는 경우. */
  hasData(): boolean;
  /** 아직 열지 않았으면 지금 연다. 열지 못하면 DB는 `unavailable`인 메모리 빈 DB가 된다. */
  open(): void;
  /**
   * 이번 실행에서 Bunny DB를 열지 못한 이유. 연 적이 없거나 성공했으면 undefined. 열지 못했을 때의 연결은
   * 메모리에만 있는 빈 DB로, Bunny DB를 공유하는 세션 읽기/쓰기 경로가 평소처럼 동작하게 하기 위한 것이다. Bunny 자체는 이번 실행에서
   * 꺼지고(인터페이스는 503 반환) 다음 시작 때 재시도한다.
   */
  readonly unavailable?: string;
}

/** DB 생성 시각. 기억 캡처 하한 중 하나. */
export const BUNNY_STORE_CREATED_AT_KEY = 'storeCreatedAtMs';
export const BUNNY_INITIALIZED_AT_KEY = 'bunny.initializedAtMs';
/** @internal Exported only for focused tests. */
export const BUNNY_PERMISSION_MODE_KEY = 'bunny.permissionMode';
/** @internal Exported only for focused tests. */
export const BUNNY_TASK_MODEL_KEY = 'bunny.taskModel';
/** 사용자에게 소개한 기능과 그 시각. Bunny를 재설정할 때 함께 지운다. */
const BUNNY_INTRODUCED_KEY = 'bunny.introduced';
/** reset snapshot과 피드백 보고서가 이 접두사로 Bunny 설정 항목을 나열한다. */
export const BUNNY_SETTING_PREFIX = 'bunny.';

/** Bunny DB의 트랜잭션 핸들. 트랜잭션이 Bunny DB 연결에서 열리므로 핸들도 Bunny DB에 쓴다. */
export type BunnyTx = Parameters<Parameters<BunnyDb['transaction']>[0]>[0];

type BunnyDbOrTx = BunnyDb | BunnyTx;

export function readBunnySetting<T = unknown>(db: BunnyDbOrTx, key: string): T | undefined {
  const row = db
    .select({ valueJson: bunnySettings.valueJson })
    .from(bunnySettings)
    .where(eq(bunnySettings.key, key))
    .get();
  if (!row) return undefined;
  try {
    return JSON.parse(row.valueJson) as T;
  } catch {
    return undefined;
  }
}

export function writeBunnySetting(db: BunnyDbOrTx, key: string, value: unknown): void {
  const valueJson = JSON.stringify(value);
  if (valueJson === undefined) throw new TypeError('Bunny setting must be JSON-serializable');
  db.insert(bunnySettings)
    .values({ key, valueJson })
    .onConflictDoUpdate({ target: bunnySettings.key, set: { valueJson } })
    .run();
}

/** 설정 항목 하나를 삭제한다. 행이 없으면 아무것도 하지 않는다. “설정한 적 없음”으로 돌아가는 것이며 null을 쓰는 것과 다르다. */
export function deleteBunnySetting(db: BunnyDbOrTx, key: string): void {
  db.delete(bunnySettings).where(eq(bunnySettings.key, key)).run();
}

/** Bunny가 처음 발생할 때 사용자에게 한 번 소개하는 기능. */
const BUNNY_FIRST_USES = ['dispatch', 'space', 'report'] as const;
export type BunnyFirstUse = (typeof BUNNY_FIRST_USES)[number];

/** 아직 사용자에게 소개하지 않은 기능. */
export function readPendingBunnyFirstUses(db: BunnyDbOrTx): readonly BunnyFirstUse[] {
  const introduced = readBunnySetting<Record<string, number>>(db, BUNNY_INTRODUCED_KEY) ?? {};
  return BUNNY_FIRST_USES.filter((item) => introduced[item] === undefined);
}

/** Bunny를 재설정할 때 소개 기록을 지워 각 기능을 다시 한 번 소개하게 한다. */
export function clearBunnyFirstUses(db: BunnyDbOrTx): void {
  db.delete(bunnySettings).where(eq(bunnySettings.key, BUNNY_INTRODUCED_KEY)).run();
}

/** 이 기능이 이미 발생했음을 기록한다. 첫 시각만 기록한다. */
export function markBunnyFirstUse(db: BunnyDbOrTx, item: BunnyFirstUse, atMs: number): void {
  const introduced = readBunnySetting<Record<string, number>>(db, BUNNY_INTRODUCED_KEY) ?? {};
  if (introduced[item] !== undefined) return;
  writeBunnySetting(db, BUNNY_INTRODUCED_KEY, { ...introduced, [item]: atMs });
}

/**
 * key 접두사로 설정 항목을 나열한다. 값 해석에 실패하면 원문을 유지한다.
 * @internal Exported only for focused tests.
 */
export function listBunnySettings(
  db: BunnyDb,
  prefix = BUNNY_SETTING_PREFIX,
): { key: string; value: unknown }[] {
  return db
    .select()
    .from(bunnySettings)
    .all()
    .filter((row) => row.key.startsWith(prefix))
    .sort((left, right) => left.key.localeCompare(right.key))
    .map((row) => {
      try {
        return { key: row.key, value: JSON.parse(row.valueJson) as unknown };
      } catch {
        return { key: row.key, value: row.valueJson };
      }
    });
}

/** Bunny의 “초기화 시각”. UI와 기억이 모두 이 값으로 더 이른 세션을 걸러낸다. 기록이 없으면 0. */
export function readBunnyInitializedAt(db: BunnyDb): number {
  const value = readBunnySetting(db, BUNNY_INITIALIZED_AT_KEY);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 새 DB의 생성 시각. 기록이 없으면 0. */
export function readBunnyStoreCreatedAt(db: BunnyDb): number {
  const value = readBunnySetting(db, BUNNY_STORE_CREATED_AT_KEY);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
