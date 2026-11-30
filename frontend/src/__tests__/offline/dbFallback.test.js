// Browsers without IndexedDB (or with it blocked): the app keeps working from memory and says so. No fake-indexeddb here on purpose.
import { getDb, useDatabaseForTests } from '../../offline/db';
import { createMemoryStore } from '../../offline/memoryStore';

describe('no IndexedDB', () => {
  beforeEach(() => useDatabaseForTests(null));

  test('getDb() falls back to an in-memory store that is marked as a fallback', async () => {
    expect(typeof indexedDB).toBe('undefined');
    const db = await getDb();
    expect(db).toMatchObject({ kind: 'memory', fallback: true });
    await db.put('progress', { key: 'u1|e1', userId: 'u1', x: 1 });
    expect((await db.get('progress', 'u1|e1')).x).toBe(1);
  });

  test('the memory store copies values like IndexedDB does (no shared references)', async () => {
    const db = createMemoryStore();
    const original = { key: 'u1|a', userId: 'u1', list: [1] };
    await db.put('progress', original);
    original.list.push(2);
    const got = await db.get('progress', 'u1|a');
    got.list.push(3);
    expect((await db.get('progress', 'u1|a')).list).toEqual([1]);
  });

  test('batch is all-or-nothing in memory too: one invalid write means no write at all', async () => {
    const db = createMemoryStore();
    await expect(db.batch([{ store: 'progress', put: { key: 'u1|e1', userId: 'u1' } }, { store: 'outbox', put: { userId: 'u1' } }])).rejects.toThrow(/key/);
    await expect(db.batch([{ store: 'progress', put: { key: 'u1|e2', userId: 'u1' } }, { store: 'nope', put: { key: 'x', userId: 'u1' } }])).rejects.toThrow(/Unknown store/);
    expect(await db.listByUser('progress', 'u1')).toEqual([]);
    await db.batch([{ store: 'progress', put: { key: 'u1|e3', userId: 'u1' } }, { store: 'outbox', put: { key: 'op', userId: 'u1' } }]);
    expect(await db.listByUser('progress', 'u1')).toHaveLength(1);
  });

  test('it separates users and clears per user', async () => {
    const db = createMemoryStore();
    await db.put('outbox', { key: 'a', userId: 'u1' });
    await db.put('outbox', { key: 'b', userId: 'u2' });
    await db.clearUser('u1');
    expect(await db.listByUser('outbox', 'u1')).toEqual([]);
    expect(await db.listByUser('outbox', 'u2')).toHaveLength(1);
  });
});
