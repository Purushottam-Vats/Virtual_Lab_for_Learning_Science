// Wires the pieces together for the signed-in student: one database, one sync engine per user, and a tiny store that the
// badge and banners read (via useSyncState). All local data is keyed by user id; wipeUser() removes one user's data.
import { createSyncEngine } from './syncEngine';
import { getDb, useDatabaseForTests } from './db';
import { applyResult, baseVersionFor } from './applyResult';
import { clearRejected, counts } from './outbox';
import { setActiveUser } from './activeUser';
import { pushOps } from '../services/syncService';
import { OfflineActionError } from './messages';

// The function that sends queued items to the server. A seam so tests can replace the network.
export const transport = { push: pushOps };

const CATALOGUE_CACHE = 'vl-catalogue-v1'; // the service worker's copy of catalogue GETs (see vite.config.js)
const runtimes = new Map();
// Users whose data was just wiped (logout). Late writes for them (e.g. an autosave that fires while the page closes) are refused,
// so a logged-out student's work can never reappear on a shared computer. Cleared when that user signs in again.
const closed = new Set();
let current = null;
const listeners = new Set();
const IDLE = { status: 'idle', pending: 0, rejected: 0, lastSyncedAt: null, lastError: null, nextRetryAt: null, authRequired: false, syncing: false, storage: 'indexeddb', active: false };
let snapshot = IDLE;

export const syncStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  getSnapshot: () => snapshot,
};
function publish(state) {
  snapshot = { ...state, storage: current ? current.db.kind : 'indexeddb', active: !!current };
  listeners.forEach((fn) => fn());
}

export function getRuntime(userId) {
  if (closed.has(userId)) return Promise.reject(new OfflineActionError('SESSION_ENDED'));
  if (!runtimes.has(userId)) {
    runtimes.set(userId, (async () => {
      const db = await getDb();
      const engine = createSyncEngine({
        db, userId, push: (ops) => transport.push(ops),
        applyResult: (op, result) => applyResult(db, userId, op, result),
        baseVersionFor: (op) => baseVersionFor(db, userId, op),
      });
      await engine.init();
      engine.subscribe((s) => { if (current && current.userId === userId) publish(s); });
      return { userId, db, engine, hasPending: async () => (await counts(db, userId)).pending > 0 };
    })());
  }
  return runtimes.get(userId);
}

// Called when a STUDENT is signed in (at start-up and after login).
export async function activate(user) {
  closed.delete(user.id);
  setActiveUser(user.id);
  const rt = await getRuntime(user.id);
  current = rt;
  publish(rt.engine.getState());
  rt.engine.syncNow({ ignoreBackoff: true });
  return rt;
}

// Called on logout / when someone else signs in. Stops the engine; the data stays on disk (use wipeUser to delete it).
export async function deactivate() {
  const stopping = [...runtimes.values()];
  runtimes.clear();
  current = null;
  setActiveUser(null);
  (await Promise.all(stopping)).forEach((rt) => rt.engine.stop());
  publish(IDLE);
}

// Test helper: shows a given sync state in the badge without running a real engine.
export function setSyncSnapshotForTests(partial) {
  snapshot = { ...IDLE, active: true, ...partial };
  listeners.forEach((fn) => fn());
}

export async function pendingCounts(userId) {
  const db = await getDb();
  return counts(db, userId);
}

// Deletes everything this device holds for one user (logout on a shared computer).
export async function wipeUser(userId) {
  closed.add(userId);
  const db = await getDb();
  await db.clearUser(userId).catch(() => {});
  const rt = runtimes.get(userId);
  if (rt) { (await rt).engine.stop(); runtimes.delete(userId); }
  if (current && current.userId === userId) { current = null; setActiveUser(null); publish(IDLE); }
  try { if (typeof caches !== 'undefined') await caches.delete(CATALOGUE_CACHE); } catch { /* ignore */ }
}

export async function dismissRejected() {
  if (!current) return;
  await clearRejected(current.db, current.userId);
  await current.engine.refresh();
}

export async function syncNow() {
  if (current) await current.engine.syncNow({ ignoreBackoff: true });
}
export async function resumeAfterLogin() {
  if (current) await current.engine.resume();
}

// keepDb: simulates closing and re-opening the app (the device database survives, the running engine does not).
export async function resetOfflineForTests({ keepDb = false } = {}) {
  transport.push = pushOps;
  [...runtimes.values()].forEach((p) => p.then((rt) => rt.engine.stop()).catch(() => {}));
  runtimes.clear();
  closed.clear();
  current = null;
  setActiveUser(null);
  if (!keepDb) useDatabaseForTests(null);
  snapshot = IDLE;
  listeners.forEach((fn) => fn());
}
