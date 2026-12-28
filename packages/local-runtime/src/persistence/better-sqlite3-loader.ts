import { loadBetterSqlite3 } from '@mavis/shared/sqlite-driver';

/** Callers describe the part of the driver they use through `T`. */
export function loadBetterSqlite3Module<T>(): T {
  return loadBetterSqlite3() as unknown as T;
}
