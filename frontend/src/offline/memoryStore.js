// In-memory implementation of the local database interface. It is used (a) when the browser has no IndexedDB or cannot open
// it (private mode, blocked storage): the app keeps working but nothing survives a reload, and (b) in unit tests.
// Same interface as the IndexedDB store in db.js. Every value is copied on the way in and out, like IndexedDB does.
export const STORES = ['catalogue', 'progress', 'records', 'outbox', 'meta'];
const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function createMemoryStore({ fallback = false } = {}) {
  const data = Object.fromEntries(STORES.map((s) => [s, new Map()]));
  const need = (store) => { if (!data[store]) throw new Error(`Unknown store: ${store}`); return data[store]; };
  const api = {
    kind: 'memory',
    fallback,
    async get(store, key) { return copy(need(store).get(key)); },
    async put(store, value) { need(store).set(value.key, copy(value)); return value; },
    async delete(store, key) { need(store).delete(key); },
    async listByUser(store, userId) { return [...need(store).values()].filter((v) => v.userId === userId).map(copy); },
    // Several writes together: [{ store, put: value } | { store, delete: key }]
    // All or nothing, like an IndexedDB transaction: every write is checked first, then all are applied.
    async batch(writes) {
      writes.forEach((w) => {
        need(w.store);
        if (w.put && (typeof w.put.key !== 'string' || !w.put.key)) throw new Error('DataError: a row needs a string "key"');
      });
      for (const w of writes) { if (w.put) need(w.store).set(w.put.key, copy(w.put)); else need(w.store).delete(w.delete); }
    },
    async clearUser(userId) { for (const s of STORES) for (const [k, v] of data[s]) if (v.userId === userId) data[s].delete(k); },
    async clearAll() { for (const s of STORES) data[s].clear(); },
    close() {},
  };
  return api;
}
