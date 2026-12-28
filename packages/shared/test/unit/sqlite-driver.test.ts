import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SqliteDatabase } from '../../src/sqlite-driver.js';

describe('SqliteDatabase', () => {
  let directory: string;
  let file: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'sqlite-driver-'));
    file = join(directory, 'store.sqlite');
  });

  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('waits for locks, enforces foreign keys and counts only direct changes', () => {
    const db = new SqliteDatabase(file);
    expect(db.prepare('PRAGMA busy_timeout').get()).toEqual({ timeout: 5000 });
    db.exec(`
      CREATE TABLE parent(id INTEGER PRIMARY KEY, name TEXT UNIQUE);
      CREATE TABLE child(parent_id INTEGER REFERENCES parent(id) ON DELETE CASCADE);
      INSERT INTO parent VALUES (1, 'a');
      INSERT INTO child VALUES (1), (1);
    `);
    expect(() => db.prepare('INSERT INTO child VALUES (?)').run(9)).toThrow(
      expect.objectContaining({ code: 'SQLITE_CONSTRAINT_FOREIGNKEY' }),
    );
    expect(() => db.prepare('INSERT INTO parent(name) VALUES (?)').run('a')).toThrow(
      expect.objectContaining({ code: 'SQLITE_CONSTRAINT_UNIQUE' }),
    );
    expect(db.prepare('DELETE FROM parent').run().changes).toBe(1);
    db.close();
  });

  it('returns undefined for no row, Buffers for BLOBs and every same-named column', () => {
    const db = new SqliteDatabase();
    expect(db.prepare('SELECT 1 WHERE 0').get()).toBeUndefined();
    expect(db.prepare('SELECT 1 WHERE 0').raw().get()).toBeUndefined();
    const blob = db.prepare('SELECT ? AS data');
    expect((blob.get(Buffer.from('hi')) as { data: Buffer }).data.toString()).toBe('hi');
    expect(String((blob.all(Buffer.from('hi')) as { data: Buffer }[])[0]?.data)).toBe('hi');
    expect([...blob.iterate(Buffer.from('hi'))].map((row) => String((row as { data: Buffer }).data))).toEqual(['hi']);
    expect(db.prepare('SELECT 1 AS id, 2 AS id').raw().get()).toEqual([1, 2]);
    expect(db.prepare("SELECT 'x' AS b, 1 AS a").raw().get()).toEqual(['x', 1]);
    expect(db.prepare('SELECT @a AS a').get({ a: 'named' })).toEqual({ a: 'named' });
    db.close();
  });

  it('rolls back failed and asynchronous transactions, and nests with savepoints', () => {
    const db = new SqliteDatabase();
    db.exec('CREATE TABLE t(v)');
    const insert = (value: number) => db.prepare('INSERT INTO t VALUES (?)').run(value);
    db.transaction(() => {
      insert(1);
      expect(() =>
        db.transaction(() => {
          insert(2);
          throw new Error('inner');
        })(),
      ).toThrow('inner');
    }).immediate();
    expect(() => db.transaction(async () => insert(3)).immediate()).toThrow('cannot return a promise');
    expect(db.inTransaction).toBe(false);
    expect(db.prepare('SELECT v FROM t').all()).toEqual([{ v: 1 }]);
    db.close();
  });

  it('reopens a cleanly closed WAL database read-only', () => {
    const db = new SqliteDatabase(file);
    db.exec('PRAGMA journal_mode = WAL; CREATE TABLE t(v); INSERT INTO t VALUES (1);');
    const unfinished = db.prepare('SELECT v FROM t');
    unfinished.get();
    db.close();
    // A leftover WAL would be lost by callers that move or copy the main file.
    expect(readdirSync(directory)).toEqual(['store.sqlite']);
    expect(() => unfinished.get()).toThrow();

    const reader = new SqliteDatabase(file, { readonly: true, fileMustExist: true });
    expect(reader.prepare('PRAGMA integrity_check').all()).toEqual([{ integrity_check: 'ok' }]);
    expect(() => reader.exec('INSERT INTO t VALUES (2)')).toThrow(
      expect.objectContaining({ code: 'SQLITE_READONLY' }),
    );
    reader.close();
  });

  it('refuses to create a missing file when it must exist', () => {
    for (const readonly of [true, false]) {
      expect(() => new SqliteDatabase(file, { readonly, fileMustExist: true })).toThrow(
        expect.objectContaining({ code: 'SQLITE_CANTOPEN' }),
      );
    }
    expect(readdirSync(directory)).toEqual([]);
  });

  it('backs up committed rows that are still in the WAL', async () => {
    const db = new SqliteDatabase(file);
    db.exec('PRAGMA journal_mode = WAL; CREATE TABLE t(v); INSERT INTO t VALUES (1), (2);');
    const destination = join(directory, 'backup.sqlite');
    await db.backup(destination);
    db.close();
    const copy = new SqliteDatabase(destination, { readonly: true });
    expect(copy.prepare('SELECT count(*) AS rows FROM t').get()).toEqual({ rows: 2 });
    copy.close();
  });
});
