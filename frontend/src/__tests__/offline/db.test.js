// The IndexedDB module (offline/db.js) against fake-indexeddb: schema, per-user separation, atomic batches, migrations,
// quota errors. (A browser-less IndexedDB implementation; the real thing is covered by the manual Chrome checklist in the README.)
import 'fake-indexeddb/auto';
import FDBObjectStore from 'fake-indexeddb/lib/FDBObjectStore';
import { openDB } from 'idb';
import { DB_VERSION, MIGRATIONS, OfflineStorageError, STORES, openDatabase } from '../../offline/db';

let n = 0;
const fresh = () => `test-db-${++n}-${Math.random().toString(36).slice(2)}`;
const row = (userId, id, extra = {}) => ({ key: `${userId}|${id}`, userId, ...extra });

describe('offline database (IndexedDB)', () => {
  test('creates every store with the byUser index', async () => {
    const name = fresh();
    const db = await openDatabase({ name });
    expect(db.kind).toBe('indexeddb');
    for (const s of STORES) await db.put(s, row('u1', 'a', { v: 1 }));
    for (const s of STORES) expect((await db.get(s, 'u1|a')).v).toBe(1);
    db.close();
    const raw = await openDB(name);
    expect([...raw.objectStoreNames].sort()).toEqual([...STORES].sort());
    expect([...raw.transaction('outbox').store.indexNames]).toContain('byUser');
    raw.close();
  });

  test('put / get / delete / list by user keep users apart', async () => {
    const db = await openDatabase({ name: fresh() });
    await db.put('progress', row('u1', 'e1', { x: 1 }));
    await db.put('progress', row('u1', 'e2', { x: 2 }));
    await db.put('progress', row('u2', 'e1', { x: 3 }));
    expect((await db.listByUser('progress', 'u1')).map((r) => r.x).sort()).toEqual([1, 2]);
    expect((await db.listByUser('progress', 'u2')).map((r) => r.x)).toEqual([3]);
    await db.delete('progress', 'u1|e1');
    expect(await db.get('progress', 'u1|e1')).toBeUndefined();
    db.close();
  });

  test('clearUser removes only that user from every store; clearAll removes everything', async () => {
    const db = await openDatabase({ name: fresh() });
    for (const s of STORES) { await db.put(s, row('u1', 'a')); await db.put(s, row('u2', 'a')); }
    await db.clearUser('u1');
    for (const s of STORES) { expect(await db.listByUser(s, 'u1')).toEqual([]); expect(await db.listByUser(s, 'u2')).toHaveLength(1); }
    await db.clearAll();
    for (const s of STORES) expect(await db.listByUser(s, 'u2')).toEqual([]);
    db.close();
  });

  test('batch writes several stores in one transaction: all or nothing', async () => {
    const db = await openDatabase({ name: fresh() });
    await db.batch([{ store: 'progress', put: row('u1', 'e1', { x: 1 }) }, { store: 'outbox', put: row('u1', 'op1') }]);
    expect(await db.get('progress', 'u1|e1')).toBeTruthy();
    expect(await db.get('outbox', 'u1|op1')).toBeTruthy();
    // the second write has no key -> the transaction aborts -> the first write must not survive either
    await expect(db.batch([{ store: 'progress', put: row('u1', 'e2') }, { store: 'outbox', put: { userId: 'u1' } }])).rejects.toBeTruthy();
    expect(await db.get('progress', 'u1|e2')).toBeUndefined();
    db.close();
  });

  test('the schema version is recorded and a current database opens again without changes', async () => {
    const name = fresh();
    (await openDatabase({ name })).close();
    const again = await openDatabase({ name });
    again.close();
    const raw = await openDB(name);
    expect(raw.version).toBe(DB_VERSION);
    raw.close();
  });

  test('MIGRATION: an older database is upgraded step by step and its data survives', async () => {
    const name = fresh();
    const v1 = await openDatabase({ name, version: 1, migrations: MIGRATIONS });
    await v1.put('outbox', row('u1', 'op1', { status: 'pending', type: 'progress.save' }));
    await v1.put('progress', row('u1', 'e1', { doc: { result: 'kept' } }));
    v1.close();

    const ran = [];
    const migrations = {
      ...MIGRATIONS,
      2(db, tx) { ran.push(2); tx.objectStore('outbox').createIndex('byStatus', 'status'); },
      3(db, tx) { ran.push(3); tx.objectStore('meta').createIndex('byName', 'name'); },
    };
    const v3 = await openDatabase({ name, version: 3, migrations });
    expect(ran).toEqual([2, 3]); // only the missing steps, in order (1 had already run)
    expect((await v3.get('progress', 'u1|e1')).doc.result).toBe('kept');
    expect((await v3.get('outbox', 'u1|op1')).status).toBe('pending');
    v3.close();
    const raw = await openDB(name);
    expect([...raw.transaction('outbox').store.indexNames]).toContain('byStatus');
    raw.close();
  });

  test('MIGRATION: a brand-new install runs every step from 1', async () => {
    const ran = [];
    const db = await openDatabase({ name: fresh(), version: 2, migrations: { 1: MIGRATIONS[1], 2() { ran.push(2); } } });
    expect(ran).toEqual([2]);
    db.close();
  });

  test('a missing migration fails loudly instead of leaving a half-built database', async () => {
    await expect(openDatabase({ name: fresh(), version: 2, migrations: { 1: MIGRATIONS[1] } })).rejects.toThrow(/migration to version 2/);
  });

  test('a full disk (QuotaExceededError) becomes an OfflineStorageError the app can explain', async () => {
    const db = await openDatabase({ name: fresh() });
    const spy = vi.spyOn(FDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('disk full', 'QuotaExceededError'); });
    try {
      await expect(db.put('progress', row('u1', 'e1'))).rejects.toMatchObject({ name: 'OfflineStorageError', kind: 'quota' });
      await expect(db.put('progress', row('u1', 'e1'))).rejects.toBeInstanceOf(OfflineStorageError);
    } finally { spy.mockRestore(); }
    db.close();
  });
});
