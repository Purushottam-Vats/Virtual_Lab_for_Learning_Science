// The sync engine: sends the outbox to the server and applies the answers.
//  - runs at app start, when the browser comes back online, after a change (shortly), on a retry timer, and on "Sync now"
//  - one run at a time; items of an experiment are sent in order; a failed item holds back only ITS experiment
//  - retry with exponential backoff (2 s, 4 s, 8 s ... up to 5 minutes, +-25 % jitter); "Sync now" and reconnecting skip the wait
//  - safe to repeat: every item carries an opId that the server remembers (see documentation/OFFLINE.md)
//  - an expired login (HTTP 401) pauses sync WITHOUT touching the queue; resume() continues after signing in again
import { INFLIGHT, PENDING, REJECTED, counts, listOps, putOp, recoverInflight, removeOp } from './outbox';
import { isOnline as browserOnline } from './util';

const DAY = 24 * 60 * 60 * 1000;
export const backoffDelay = (attempts, { baseDelay = 2000, maxDelay = 300000, random = Math.random } = {}) =>
  Math.round(Math.min(maxDelay, baseDelay * 2 ** Math.max(0, attempts - 1)) * (0.75 + random() * 0.5));

const toWire = (op, baseVersion) => ({
  opId: op.opId, type: op.type, experimentId: op.experimentId, baseVersion, clientUpdatedAt: op.clientUpdatedAt, payload: op.payload,
});
const errorText = (err) => (err && err.response && err.response.data && err.response.data.message) || (err && err.message) || 'Sync failed';

export function createSyncEngine({
  db, userId, push, applyResult = async () => {}, baseVersionFor = async (op) => op.baseVersion,
  isOnline = browserOnline, now = Date.now, random = Math.random, timers = { setTimeout: (...a) => setTimeout(...a), clearTimeout: (...a) => clearTimeout(...a) },
  batchSize = 8, maxBatchBytes = 120000, baseDelay = 2000, maxDelay = 300000, settleMs = 400, listen = typeof window !== 'undefined',
}) {
  let running = null;
  let retryTimer = null;
  let soonTimer = null;
  let stopped = false;
  let rerun = null;
  const subscribers = new Set();
  const state = { status: 'idle', pending: 0, rejected: 0, lastSyncedAt: null, lastError: null, nextRetryAt: null, authRequired: false, syncing: false };

  const compute = () => {
    if (state.authRequired && state.pending > 0) return 'auth';
    if (!isOnline()) return 'offline';
    if (state.syncing) return 'syncing';
    if (state.lastError && state.pending > 0) return 'error';
    return 'idle';
  };
  const emit = () => { state.status = compute(); const snap = { ...state }; subscribers.forEach((fn) => fn(snap)); };
  const recount = async () => { Object.assign(state, await counts(db, userId)); };

  async function loadLastSynced() {
    const meta = await db.get('meta', `${userId}|lastSyncedAt`);
    if (meta) state.lastSyncedAt = meta.value;
  }
  async function saveLastSynced(ts) {
    state.lastSyncedAt = ts;
    await db.put('meta', { key: `${userId}|lastSyncedAt`, userId, value: ts });
  }

  function scheduleRetry(ops) {
    timers.clearTimeout(retryTimer);
    retryTimer = null;
    state.nextRetryAt = null;
    if (stopped || !isOnline()) return;
    const waiting = ops.filter((o) => o.status === PENDING && o.nextAttemptAt > now());
    if (!waiting.length) return;
    const at = Math.min(...waiting.map((o) => o.nextAttemptAt));
    state.nextRetryAt = at;
    retryTimer = timers.setTimeout(() => { engine.syncNow(); }, Math.max(50, at - now())); // eslint-disable-line no-use-before-define
  }

  function pickBatch(ops, ignoreBackoff) {
    const blocked = new Set();
    const picked = [];
    let bytes = 0;
    for (const op of ops) {
      if (op.status === REJECTED) continue;
      if (blocked.has(op.group)) continue;
      if (op.status === INFLIGHT || (!ignoreBackoff && op.nextAttemptAt > now())) { blocked.add(op.group); continue; }
      const size = JSON.stringify(op.payload).length;
      if (picked.length && (picked.length >= batchSize || bytes + size > maxBatchBytes)) { blocked.add(op.group); continue; }
      picked.push(op);
      bytes += size;
    }
    return picked;
  }

  async function failBatch(batch, err) {
    const status = err && err.response && err.response.status;
    if (status === 401) {
      // The login expired. Nothing is lost: the items stay queued and are sent after the student signs in again.
      await Promise.all(batch.map((o) => putOp(db, { ...o, status: PENDING })));
      state.authRequired = true;
      return;
    }
    if (status === 413 && batch.length === 1) {
      await putOp(db, { ...batch[0], status: REJECTED, lastError: { code: 'TOO_LARGE', message: 'This change is too large to send' } });
      return;
    }
    await Promise.all(batch.map((o) => {
      const attempts = (o.attempts || 0) + 1;
      return putOp(db, { ...o, status: PENDING, attempts, nextAttemptAt: now() + backoffDelay(attempts, { baseDelay, maxDelay, random }), lastError: { code: status ? `HTTP_${status}` : 'NETWORK', message: errorText(err) } });
    }));
    if (isOnline()) state.lastError = errorText(err);
  }

  async function runOnce(ignoreBackoff) {
    let progressed = false;
    let anyFailed = false;
    for (let guard = 0; guard < 200; guard += 1) {
      if (stopped || !isOnline() || state.authRequired) break;
      const ops = await listOps(db, userId); // eslint-disable-line no-await-in-loop
      const batch = pickBatch(ops, ignoreBackoff);
      if (!batch.length) { scheduleRetry(ops); break; }
      await Promise.all(batch.map((o) => putOp(db, { ...o, status: INFLIGHT }))); // eslint-disable-line no-await-in-loop
      let response;
      try {
        const wire = await Promise.all(batch.map(async (o) => toWire(o, await baseVersionFor(o)))); // eslint-disable-line no-await-in-loop
        response = await push(wire); // eslint-disable-line no-await-in-loop
      } catch (err) {
        await failBatch(batch, err); // eslint-disable-line no-await-in-loop
        break;
      }
      const byId = new Map(((response && response.results) || []).map((r) => [r.opId, r]));
      let failed = false;
      for (const op of batch) {
        const r = byId.get(op.opId);
        try {
          if (!r || r.status === 'skipped') { await putOp(db, { ...op, status: PENDING }); failed = failed || !r; } // eslint-disable-line no-await-in-loop
          else if (r.status === 'applied' || r.status === 'duplicate') { await removeOp(db, op.key); await applyResult(op, r); progressed = true; } // eslint-disable-line no-await-in-loop
          else if (r.status === 'rejected') {
            await putOp(db, { ...op, status: REJECTED, lastError: { code: r.code, message: r.message } }); // eslint-disable-line no-await-in-loop
            await applyResult(op, r); // eslint-disable-line no-await-in-loop
          } else { // 'error' (temporary, on the server)
            const attempts = (op.attempts || 0) + 1;
            await putOp(db, { ...op, status: PENDING, attempts, nextAttemptAt: now() + backoffDelay(attempts, { baseDelay, maxDelay, random }), lastError: { code: r.code || 'SERVER_ERROR', message: r.message || 'Server error' } }); // eslint-disable-line no-await-in-loop
            state.lastError = r.message || 'The server could not apply a change';
            failed = true;
          }
        } catch (err) {
          await putOp(db, { ...op, status: PENDING }).catch(() => {}); // eslint-disable-line no-await-in-loop
          failed = true;
        }
      }
      anyFailed = anyFailed || failed;
      await recount(); // eslint-disable-line no-await-in-loop
      emit();
      if (failed) break;
    }
    if (progressed) {
      if (!anyFailed) state.lastError = null;
      await saveLastSynced(now()).catch(() => {});
    }
    scheduleRetry(await listOps(db, userId));
  }

  const engine = {
    getState: () => ({ ...state, status: compute() }),
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },

    // Sends everything that is due. `ignoreBackoff` = "Sync now", reconnecting, start-up.
    syncNow({ ignoreBackoff = false } = {}) {
      if (stopped) return Promise.resolve();
      if (running) { rerun = { ignoreBackoff: ignoreBackoff || (rerun && rerun.ignoreBackoff) }; return running; }
      running = (async () => {
        state.syncing = true;
        if (ignoreBackoff && !state.authRequired) state.lastError = null;
        emit();
        try {
          await runOnce(ignoreBackoff);
          while (rerun && !stopped) { const again = rerun; rerun = null; await runOnce(again.ignoreBackoff); } // eslint-disable-line no-await-in-loop
        } finally {
          state.syncing = false;
          running = null;
          await recount().catch(() => {});
          emit();
        }
      })();
      return running;
    },
    // Called after the app queued a change: update the counters now, send shortly (so quick edits travel together).
    async changed() {
      await recount();
      emit();
      timers.clearTimeout(soonTimer);
      if (!stopped && isOnline() && !state.authRequired) soonTimer = timers.setTimeout(() => { engine.syncNow(); }, settleMs);
    },
    resume() { state.authRequired = false; state.lastError = null; emit(); return engine.syncNow({ ignoreBackoff: true }); },
    async refresh() { await recount(); emit(); },
    // Prepares the engine (crash recovery, counters, browser events) without sending anything.
    async init() {
      stopped = false;
      await recoverInflight(db, userId);
      await loadLastSynced().catch(() => {});
      await recount();
      emit();
      if (listen && !engine._on) {
        engine._on = () => { state.lastError = null; engine.syncNow({ ignoreBackoff: true }); };
        engine._off = () => emit();
        window.addEventListener('online', engine._on);
        window.addEventListener('offline', engine._off);
      }
    },
    // init() and then a first sync (app start).
    async start() {
      await engine.init();
      return engine.syncNow({ ignoreBackoff: true });
    },
    stop() {
      stopped = true;
      timers.clearTimeout(retryTimer);
      timers.clearTimeout(soonTimer);
      if (listen && engine._on) { window.removeEventListener('online', engine._on); window.removeEventListener('offline', engine._off); engine._on = null; }
      subscribers.clear();
    },
    async whenIdle() { while (running) await running; }, // eslint-disable-line no-await-in-loop
  };
  return engine;
}

export { DAY };
