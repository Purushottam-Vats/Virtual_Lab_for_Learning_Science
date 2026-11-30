// The ONLY module that touches IndexedDB. Everything else uses the small interface below, so the rest of the offline code
// (and its tests) does not care whether the data lives in IndexedDB or, as a fallback, in memory.
//
// Schema: every store has keyPath "key" (a string) and an index "byUser" on "userId", so all data is keyed by the user and
// can be removed per user on logout. Stores: catalogue, progress, records, outbox, meta.
//
// Migrations: MIGRATIONS[n] moves the schema from version n-1 to n. A released migration is never edited; a change to the
// schema = a new entry + DB_VERSION + 1. openDatabase() runs every missing step in order (a new install runs 1..N).
import { openDB } from 'idb';
import { createMemoryStore, STORES } from './memoryStore';

export { STORES };
export const DB_NAME = 'virtual-lab-offline';
export const DB_VERSION = 1;

export const MIGRATIONS = {
  1(db) {
    STORES.forEach((name) => {
      const store = db.createObjectStore(name, { keyPath: 'key' });
      store.createIndex('byUser', 'userId');
    });
  },
};

export class OfflineStorageError extends Error {
  constructor(kind, cause) {
    super(kind === 'quota' ? 'The storage on this device is full' : 'Offline storage is not available');
    this.name = 'OfflineStorageError';
    this.kind = kind; // 'quota' | 'unavailable'
    this.cause = cause;
  }
}
const isQuota = (e) => !!e && (e.name === 'QuotaExceededError' || e.code === 22 || /quota/i.test(e.message || ''));
const guard = async (fn) => {
  try { return await fn(); } catch (e) { if (isQuota(e)) throw new OfflineStorageError('quota', e); throw e; }
};

function wrapIdb(db) {
  const eachInIndex = async (tx, store, userId) => {
    let cursor = await tx.objectStore(store).index('byUser').openCursor(IDBKeyRange.only(userId));
    while (cursor) { await cursor.delete(); cursor = await cursor.continue(); }
  };
  return {
    kind: 'indexeddb',
    fallback: false,
    get: (store, key) => guard(() => db.get(store, key)),
    put: (store, value) => guard(async () => { await db.put(store, value); return value; }),
    delete: (store, key) => guard(() => db.delete(store, key)),
    listByUser: (store, userId) => guard(() => db.getAllFromIndex(store, 'byUser', userId)),
    // One transaction: either all of the writes happen or none of them do.
    // An invalid write (e.g. a row with no key) throws straight away, AFTER earlier writes were queued, and IndexedDB would still
    // commit those. So any problem aborts the whole transaction explicitly.
    batch: (writes) => guard(async () => {
      const tx = db.transaction([...new Set(writes.map((w) => w.store))], 'readwrite');
      const finished = tx.done.catch(() => {}); // an abort must not become an "unhandled rejection"
      try {
        writes.forEach((w) => {
          const request = w.put ? tx.objectStore(w.store).put(w.put) : tx.objectStore(w.store).delete(w.delete);
          if (request && request.catch) request.catch(() => {}); // the failure is reported through tx.done
        });
      } catch (err) {
        try { tx.abort(); } catch { /* already finished */ }
        await finished;
        throw err;
      }
      await tx.done;
    }),
    clearUser: (userId) => guard(async () => {
      const tx = db.transaction(STORES, 'readwrite');
      for (const s of STORES) await eachInIndex(tx, s, userId); // eslint-disable-line no-await-in-loop
      await tx.done;
    }),
    clearAll: () => guard(async () => {
      const tx = db.transaction(STORES, 'readwrite');
      STORES.forEach((s) => tx.objectStore(s).clear());
      await tx.done;
    }),
    close: () => db.close(),
  };
}

export async function openDatabase({ name = DB_NAME, version = DB_VERSION, migrations = MIGRATIONS } = {}) {
  // Check the whole chain BEFORE opening. Throwing inside IndexedDB's upgrade callback only produces a vague "request was aborted".
  for (let v = 1; v <= version; v += 1) {
    if (!migrations[v]) throw new Error(`Missing database migration to version ${v}`);
  }
  let handle = null;
  handle = await openDB(name, version, {
    upgrade(database, oldVersion, newVersion, tx) {
      for (let v = oldVersion + 1; v <= newVersion; v += 1) {
        if (!migrations[v]) throw new Error(`Missing database migration to version ${v}`);
        migrations[v](database, tx, oldVersion);
      }
    },
    blocking() { if (handle) handle.close(); }, // another tab wants to upgrade: step aside
  });
  return wrapIdb(handle);
}

// ---- the shared instance ----
let instance = null;
export function getDb() {
  if (!instance) {
    instance = (async () => {
      if (typeof indexedDB === 'undefined') return createMemoryStore({ fallback: true });
      try { return await openDatabase(); } catch { return createMemoryStore({ fallback: true }); }
    })();
  }
  return instance;
}
export function useDatabaseForTests(store) { instance = store ? Promise.resolve(store) : null; }
