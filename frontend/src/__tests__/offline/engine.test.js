// Outbox, sync engine and result handling, against the in-memory store and a small fake server (no browser, no network).
// Covered: queueing + coalescing, ordering per experiment, retry with exponential backoff, idempotent replay after a lost
// response, expired login (401), offline, rejected items, crash recovery, and how server answers update the local copy.
import { createMemoryStore } from '../../offline/memoryStore';
import { OUTBOX, REJECTED, counts, listOps, planEnqueue, recoverInflight } from '../../offline/outbox';
import { backoffDelay, createSyncEngine } from '../../offline/syncEngine';
import { applyResult, baseVersionFor } from '../../offline/applyResult';
import { PROGRESS, RECORDS, getProgress, findRecord, newLocalProgress } from '../../offline/localDocs';

const USER = 'u1';
let clock; let ids; let db; let timers; let fired;
const now = () => clock;
const newId = () => `op-${String(++ids).padStart(4, '0')}`;
const enqueue = async (type, experimentId, payload = {}, extra = {}) => {
  const plan = await planEnqueue(db, { userId: USER, type, experimentId, payload, now: clock, newId, ...extra });
  await db.batch(plan.writes);
  clock += 10;
  return plan;
};
const makeTimers = () => { fired = []; return { setTimeout: (fn, ms) => { const t = { fn, ms }; fired.push(t); return t; }, clearTimeout: (t) => { if (t) t.cleared = true; } }; };
const engineWith = (over = {}) => createSyncEngine({ db, userId: USER, push: async () => ({ results: [] }), now, random: () => 0.5, timers, listen: false, ...over });
const ok = (op, extra = {}) => ({ opId: op.opId, status: 'applied', ...extra });
const net = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const http = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data: { message: `HTTP ${status}` } } });

beforeEach(() => { clock = 1_700_000_000_000; ids = 0; db = createMemoryStore(); timers = makeTimers(); });

describe('outbox', () => {
  test('a new change is queued with an id, order number and pending status', async () => {
    const { op } = await enqueue('progress.save', 'e1', { result: 'a' });
    expect(op).toMatchObject({ opId: 'op-0001', key: 'op-0001', type: 'progress.save', group: 'e1', status: 'pending', attempts: 0 });
    expect(await counts(db, USER)).toEqual({ pending: 1, rejected: 0 });
  });
  test('changes to the same experiment are merged into the waiting item, under a FRESH opId', async () => {
    await enqueue('progress.save', 'e1', { result: 'a', parameters: { stepsDone: [0] }, timeSpentSeconds: 5 });
    const second = await enqueue('progress.save', 'e1', { result: 'b', parameters: { stepsDone: [0, 1] } });
    const ops = await listOps(db, USER);
    expect(second.coalesced).toBe(true);
    expect(ops).toHaveLength(1);
    expect(ops[0].opId).toBe('op-0002');
    expect(ops[0].payload).toEqual({ result: 'b', parameters: { stepsDone: [0, 1] }, timeSpentSeconds: 5 });
  });
  test('an item that is being sent right now is never changed: the new change is queued behind it', async () => {
    const { op } = await enqueue('progress.save', 'e1', { result: 'a' });
    await db.put(OUTBOX, { ...op, status: 'inflight' });
    await enqueue('progress.save', 'e1', { result: 'b' });
    expect((await listOps(db, USER)).map((o) => o.payload.result)).toEqual(['a', 'b']);
  });
  test('different experiments and different kinds of change are not merged', async () => {
    await enqueue('progress.save', 'e1', { result: 'a' });
    await enqueue('progress.save', 'e2', { result: 'b' });
    await enqueue('progress.complete', 'e1', { quizScore: 50 });
    await enqueue('progress.save', 'e1', { result: 'c' }); // after a complete: must stay AFTER it
    expect((await listOps(db, USER)).map((o) => `${o.group}:${o.type}`)).toEqual(['e1:progress.save', 'e2:progress.save', 'e1:progress.complete', 'e1:progress.save']);
  });
  test('record edits merge sections and edit times; an edit after a not-yet-sent creation stays part of the creation', async () => {
    await enqueue('record.upsert', 'e1', { clientId: 'c1', title: 'T', sections: { objective: 'o' }, stamps: {} });
    await enqueue('record.update', 'e1', { sections: { conclusion: 'mine' }, stamps: { conclusion: 5 } });
    await enqueue('record.update', 'e1', { sections: { result: 'r' }, stamps: { result: 6 } });
    const ops = await listOps(db, USER);
    expect(ops).toHaveLength(1);
    expect(ops[0].type).toBe('record.upsert');
    expect(ops[0].payload).toMatchObject({ clientId: 'c1', sections: { objective: 'o', conclusion: 'mine', result: 'r' }, stamps: { conclusion: 5, result: 6 } });
  });
  test('data is separated by user', async () => {
    await enqueue('progress.save', 'e1', {});
    expect(await listOps(db, 'someone-else')).toEqual([]);
    await db.clearUser(USER);
    expect(await listOps(db, USER)).toEqual([]);
  });
  test('crash recovery: items stuck as "inflight" go back to pending', async () => {
    const { op } = await enqueue('progress.save', 'e1', {});
    await db.put(OUTBOX, { ...op, status: 'inflight' });
    expect(await recoverInflight(db, USER)).toBe(1);
    expect((await listOps(db, USER))[0].status).toBe('pending');
  });
});

describe('backoffDelay', () => {
  test('doubles from 2 s and stops growing at 5 minutes', () => {
    const d = (n) => backoffDelay(n, { random: () => 0.5 });
    expect([1, 2, 3, 4, 5].map(d)).toEqual([2000, 4000, 8000, 16000, 32000]);
    expect(d(9)).toBe(300000);
    expect(d(30)).toBe(300000);
  });
  test('jitter stays within +-25 %', () => {
    expect(backoffDelay(3, { random: () => 0 })).toBe(6000);
    expect(backoffDelay(3, { random: () => 1 })).toBe(10000);
  });
});

describe('sync engine', () => {
  test('sends the queue in order, removes confirmed items, hands each answer to applyResult and remembers when it synced', async () => {
    await enqueue('progress.save', 'e1', { result: 'a' });
    await enqueue('progress.complete', 'e1', {});
    await enqueue('progress.save', 'e2', { result: 'b' });
    const sent = []; const applied = [];
    const engine = engineWith({
      push: async (ops) => { sent.push(ops.map((o) => `${o.experimentId}:${o.type}`)); return { results: ops.map((o) => ok(o, { progress: { version: 2 } })) }; },
      applyResult: async (op, r) => { applied.push(op.type + r.status); },
    });
    await engine.syncNow();
    expect(sent).toEqual([['e1:progress.save', 'e1:progress.complete', 'e2:progress.save']]);
    expect(applied).toEqual(['progress.saveapplied', 'progress.completeapplied', 'progress.saveapplied']);
    expect(await counts(db, USER)).toEqual({ pending: 0, rejected: 0 });
    expect(engine.getState()).toMatchObject({ status: 'idle', pending: 0, lastSyncedAt: clock });
    expect((await db.get('meta', `${USER}|lastSyncedAt`)).value).toBe(clock);
  });

  test('big queues are sent in several batches, never splitting the order of one experiment', async () => {
    for (let i = 0; i < 5; i += 1) await enqueue('progress.save', `e${i}`, { n: i });
    const sizes = [];
    const engine = engineWith({ batchSize: 2, push: async (ops) => { sizes.push(ops.length); return { results: ops.map((o) => ok(o)) }; } });
    await engine.syncNow();
    expect(sizes).toEqual([2, 2, 1]);
  });

  test('offline: nothing is sent, the queue is kept, and the state says offline', async () => {
    await enqueue('progress.save', 'e1', {});
    let calls = 0;
    const engine = engineWith({ isOnline: () => false, push: async () => { calls += 1; return { results: [] }; } });
    await engine.start();
    expect(calls).toBe(0);
    expect(engine.getState()).toMatchObject({ status: 'offline', pending: 1 });
  });

  test('network failure: the item stays queued, attempts and backoff grow, and a retry timer is set', async () => {
    await enqueue('progress.save', 'e1', {});
    const engine = engineWith({ push: async () => { throw net(); } });
    await engine.syncNow();
    let [op] = await listOps(db, USER);
    expect(op).toMatchObject({ status: 'pending', attempts: 1, nextAttemptAt: clock + 2000 });
    expect(engine.getState()).toMatchObject({ status: 'error', pending: 1 });
    expect(fired.filter((t) => !t.cleared).at(-1).ms).toBe(2000);

    clock += 2000; await engine.syncNow();
    [op] = await listOps(db, USER);
    expect(op).toMatchObject({ attempts: 2, nextAttemptAt: clock + 4000 });
  });

  test('during the wait nothing is sent; "Sync now" (ignoreBackoff) sends immediately and success clears the error', async () => {
    await enqueue('progress.save', 'e1', {});
    let fail = true; let calls = 0;
    const engine = engineWith({ push: async (ops) => { calls += 1; if (fail) throw net(); return { results: ops.map((o) => ok(o)) }; } });
    await engine.syncNow();
    expect(calls).toBe(1);
    await engine.syncNow(); // still inside the 2 s wait
    expect(calls).toBe(1);
    fail = false;
    await engine.syncNow({ ignoreBackoff: true });
    expect(calls).toBe(2);
    expect(engine.getState()).toMatchObject({ status: 'idle', pending: 0, lastError: null });
  });

  test('IDEMPOTENT: if the answer is lost, the same opId is sent again and the server applies it only once', async () => {
    await enqueue('progress.save', 'e1', { result: 'a' });
    const server = { applied: 0, seen: new Set() };
    let dropAnswer = true;
    const push = async (ops) => {
      const results = ops.map((o) => {
        if (server.seen.has(o.opId)) return { opId: o.opId, status: 'duplicate' };
        server.seen.add(o.opId); server.applied += 1; return ok(o);
      });
      if (dropAnswer) { dropAnswer = false; throw net(); }
      return { results };
    };
    const engine = engineWith({ push });
    await engine.syncNow();
    expect((await listOps(db, USER))).toHaveLength(1);
    await engine.syncNow({ ignoreBackoff: true });
    expect(await listOps(db, USER)).toHaveLength(0);
    expect(server.applied).toBe(1);
  });

  test('ORDER per experiment: a temporary server error holds back the later items of THAT experiment only', async () => {
    await enqueue('progress.save', 'e1', { n: 1 });
    await enqueue('progress.complete', 'e1', {});
    await enqueue('progress.save', 'e2', { n: 2 });
    const engine = engineWith({
      push: async (ops) => ({ results: ops.map((o) => (o.type === 'progress.save' && o.experimentId === 'e1' ? { opId: o.opId, status: 'error', message: 'db down' } : o.experimentId === 'e1' ? { opId: o.opId, status: 'skipped' } : ok(o))) }),
    });
    await engine.syncNow();
    const left = await listOps(db, USER);
    expect(left.map((o) => `${o.group}:${o.type}`)).toEqual(['e1:progress.save', 'e1:progress.complete']);
    expect(left[0]).toMatchObject({ attempts: 1, status: 'pending' });
    expect(left[1]).toMatchObject({ attempts: 0, status: 'pending' }); // "skipped" is not an attempt
    expect(engine.getState().lastError).toBe('db down');
  });

  test('a REJECTED item is kept for the student to see, is counted separately, and does not block later items', async () => {
    await enqueue('progress.complete', 'e1', {});
    await enqueue('progress.save', 'e1', { n: 1 });
    const engine = engineWith({
      push: async (ops) => ({ results: ops.map((o) => (o.type === 'progress.complete' ? { opId: o.opId, status: 'rejected', code: 'CONFLICT', message: 'Record at least 3 observations' } : ok(o))) }),
    });
    await engine.syncNow();
    const ops = await listOps(db, USER);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ status: REJECTED, lastError: { code: 'CONFLICT' } });
    expect(engine.getState()).toMatchObject({ pending: 0, rejected: 1 });
    await engine.syncNow({ ignoreBackoff: true }); // rejected items are never sent again
    expect((await listOps(db, USER))).toHaveLength(1);
  });

  test('EXPIRED LOGIN (401): the queue is kept untouched, sync pauses, and resume() sends it after signing in again', async () => {
    await enqueue('progress.save', 'e1', { result: 'precious' });
    let token = 'expired'; const calls = [];
    const engine = engineWith({ push: async (ops) => { calls.push(token); if (token === 'expired') throw http(401); return { results: ops.map((o) => ok(o)) }; } });
    await engine.syncNow();
    expect(engine.getState()).toMatchObject({ status: 'auth', pending: 1, authRequired: true });
    const [op] = await listOps(db, USER);
    expect(op).toMatchObject({ status: 'pending', attempts: 0, payload: { result: 'precious' } });
    await engine.syncNow({ ignoreBackoff: true });
    expect(calls).toHaveLength(1); // paused
    token = 'fresh';
    await engine.resume();
    expect(calls).toEqual(['expired', 'fresh']);
    expect(await listOps(db, USER)).toHaveLength(0);
    expect(engine.getState().status).toBe('idle');
  });

  test('too large for the server (413) is rejected instead of retried forever', async () => {
    await enqueue('progress.save', 'e1', { result: 'x' });
    const engine = engineWith({ push: async () => { throw http(413); } });
    await engine.syncNow();
    expect((await listOps(db, USER))[0]).toMatchObject({ status: REJECTED, lastError: { code: 'TOO_LARGE' } });
  });

  test('start() recovers items left "inflight" by a crash, then sends them', async () => {
    const { op } = await enqueue('progress.save', 'e1', {});
    await db.put(OUTBOX, { ...op, status: 'inflight' });
    const engine = engineWith({ push: async (ops) => ({ results: ops.map((o) => ok(o)) }) });
    await engine.start();
    expect(await listOps(db, USER)).toHaveLength(0);
  });

  test('the base version sent is the one the device holds at SEND time', async () => {
    await enqueue('progress.save', 'e1', {}, { baseVersion: 1 });
    let wire;
    const engine = engineWith({ baseVersionFor: async () => 7, push: async (ops) => { wire = ops; return { results: ops.map((o) => ok(o)) }; } });
    await engine.syncNow();
    expect(wire[0]).toMatchObject({ baseVersion: 7, type: 'progress.save', experimentId: 'e1' });
  });

  test('changed() updates the counters at once and sends shortly afterwards', async () => {
    const engine = engineWith({ push: async (ops) => ({ results: ops.map((o) => ok(o)) }) });
    await enqueue('progress.save', 'e1', {});
    await engine.changed();
    expect(engine.getState().pending).toBe(1);
    const t = fired.filter((x) => !x.cleared).at(-1);
    expect(t.ms).toBe(400);
    await t.fn(); await engine.whenIdle();
    expect(engine.getState().pending).toBe(0);
  });
});

describe('applyResult (what the server answer does to the local copy)', () => {
  const serverProgress = (over = {}) => ({ version: 4, status: 'in_progress', observations: [{ label: 'a', value: '1' }], calculations: [], result: 'merged', parameters: { stepsDone: [0] }, timeSpentSeconds: 9, ...over });
  const saveOp = { type: 'progress.save', experimentId: 'e1' };

  test('nothing else is waiting: the local copy becomes exactly the merged server copy', async () => {
    await db.put(PROGRESS, { ...newLocalProgress(USER, 'e1'), dirty: true, version: 1 });
    await applyResult(db, USER, saveOp, { status: 'applied', progress: serverProgress() });
    const p = await getProgress(db, USER, 'e1');
    expect(p).toMatchObject({ dirty: false, version: 4, doc: { result: 'merged', observations: [{ label: 'a' }] } });
  });
  test('more changes are waiting: the (newer) local text stays, only the version and completion are taken', async () => {
    const local = { ...newLocalProgress(USER, 'e1'), dirty: true, version: 1 }; local.doc.result = 'typed after the send';
    await db.put(PROGRESS, local);
    await enqueue('progress.save', 'e1', { result: 'typed after the send' });
    await applyResult(db, USER, saveOp, { status: 'applied', progress: serverProgress({ status: 'completed', completedAt: 'D' }) });
    const p = await getProgress(db, USER, 'e1');
    expect(p).toMatchObject({ dirty: true, version: 4, doc: { result: 'typed after the send', status: 'completed', completedAt: 'D' } });
  });
  test('conflicts are remembered so the student can be told', async () => {
    await db.put(PROGRESS, newLocalProgress(USER, 'e1'));
    await applyResult(db, USER, saveOp, { status: 'applied', progress: serverProgress(), conflicts: [{ field: 'result', kind: 'server_newer', clientValue: 'lost text' }] });
    expect((await getProgress(db, USER, 'e1')).conflicts[0]).toMatchObject({ field: 'result', clientValue: 'lost text' });
  });
  test('a rejected completion clears the pending flag and keeps the reason', async () => {
    await db.put(PROGRESS, { ...newLocalProgress(USER, 'e1'), completePending: true });
    await applyResult(db, USER, { type: 'progress.complete', experimentId: 'e1' }, { status: 'rejected', code: 'CONFLICT', message: 'need 3', progress: serverProgress() });
    expect(await getProgress(db, USER, 'e1')).toMatchObject({ completePending: false, completeRejected: { code: 'CONFLICT', message: 'need 3' }, doc: { status: 'in_progress' } });
  });
  test('baseVersionFor reads the version of the local copy', async () => {
    await db.put(PROGRESS, { ...newLocalProgress(USER, 'e1'), version: 6 });
    expect(await baseVersionFor(db, USER, { type: 'progress.save', experimentId: 'e1', baseVersion: 1 })).toBe(6);
    expect(await baseVersionFor(db, USER, { type: 'record.update', experimentId: 'e9', baseVersion: 2 })).toBe(2);
  });

  const localRecord = (over = {}) => ({
    key: `${USER}|local_c1`, userId: USER, localKey: 'local_c1', serverId: null, clientId: 'c1', experimentId: 'e1', slug: 'ohms-law',
    record: { title: 'T', language: 'en', status: 'draft', sections: { conclusion: 'mine' } }, version: 0, dirty: true, conflicts: [], aliases: [], ...over,
  });
  const serverRecord = (over = {}) => ({ id: 'r-server', version: 2, status: 'draft', title: 'T', language: 'en', sections: { conclusion: 'mine', objective: 'from server' }, experiment: { id: 'e1', slug: 'ohms-law' }, ...over });

  test('a record created offline gets its server id: it is re-keyed and the old key still finds it', async () => {
    await db.put(RECORDS, localRecord());
    await applyResult(db, USER, { type: 'record.upsert', experimentId: 'e1' }, { status: 'applied', created: true, record: serverRecord() });
    expect(await db.get(RECORDS, `${USER}|local_c1`)).toBeUndefined();
    const rec = await db.get(RECORDS, `${USER}|r-server`);
    expect(rec).toMatchObject({ serverId: 'r-server', localKey: 'r-server', dirty: false, version: 2, aliases: ['local_c1'], record: { sections: { objective: 'from server' } } });
    expect((await findRecord(db, USER, 'local_c1')).serverId).toBe('r-server');
  });
  test('a record that was already submitted: the offline edits are kept, marked "not applied", and the status is updated', async () => {
    await db.put(RECORDS, localRecord({ serverId: 'r-server', localKey: 'r-server', key: `${USER}|r-server`, version: 1 }));
    await applyResult(db, USER, { type: 'record.update', experimentId: 'e1' }, { status: 'rejected', code: 'RECORD_LOCKED', message: 'already submitted', record: serverRecord({ status: 'submitted' }) });
    const rec = await findRecord(db, USER, 'r-server');
    expect(rec).toMatchObject({ dirty: false, rejected: { code: 'RECORD_LOCKED' }, record: { status: 'submitted', sections: { conclusion: 'mine' } } });
  });
  test('record conflicts keep the text that was not used', async () => {
    await db.put(RECORDS, localRecord({ serverId: 'r-server', localKey: 'r-server', key: `${USER}|r-server`, version: 1 }));
    await applyResult(db, USER, { type: 'record.update', experimentId: 'e1' }, { status: 'applied', record: serverRecord(), conflicts: [{ section: 'conclusion', kind: 'server_newer', clientValue: 'my older words' }] });
    expect((await findRecord(db, USER, 'r-server')).conflicts[0]).toMatchObject({ section: 'conclusion', kind: 'server_newer', clientValue: 'my older words' });
  });
});
