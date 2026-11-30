// The outbox: changes made on this device that the server has not confirmed yet. Pure functions over the local database
// interface (see db.js), so they are easy to test.
//
// Item: { key = opId, opId, userId, type, experimentId, group, payload, baseVersion, clientUpdatedAt, seq,
//         attempts, nextAttemptAt, status: 'pending' | 'inflight' | 'rejected', lastError, createdAt }
//  - opId is the idempotency key: the server remembers it, so sending the same item twice never applies it twice.
//  - Items of one experiment (group) are always sent in order. Different experiments are independent.
//  - A new change to the same experiment is merged into the LAST waiting item of the same kind ("coalescing"), under a fresh
//    opId, so a long offline session does not build a huge queue. An item that is being sent right now is never touched.
import { uuid } from './util';

export const OUTBOX = 'outbox';
export const PENDING = 'pending';
export const INFLIGHT = 'inflight';
export const REJECTED = 'rejected';
const COALESCE = new Set(['progress.save', 'progress.complete', 'record.upsert', 'record.update']);

export async function listOps(db, userId) {
  return (await db.listByUser(OUTBOX, userId)).sort((a, b) => a.seq - b.seq);
}

function mergePayload(type, older, newer) {
  if (type === 'progress.save') {
    return {
      ...older, ...newer,
      ...(older.parameters || newer.parameters ? { parameters: { ...(older.parameters || {}), ...(newer.parameters || {}) } } : {}),
    };
  }
  if (type === 'progress.complete') {
    const scores = [older.quizScore, newer.quizScore].filter((n) => typeof n === 'number');
    return scores.length ? { quizScore: scores[scores.length - 1] } : {};
  }
  // record.upsert / record.update
  return {
    ...older, ...newer,
    sections: { ...(older.sections || {}), ...(newer.sections || {}) },
    stamps: { ...(older.stamps || {}), ...(newer.stamps || {}) },
  };
}

// Decides what to write; the CALLER commits it (together with its own document write) with db.batch(), so that the local
// copy and its outbox item are saved atomically.
export async function planEnqueue(db, { userId, type, experimentId, payload, baseVersion = 0, clientUpdatedAt, now = Date.now(), newId = uuid }) {
  const ops = await listOps(db, userId);
  const tail = [...ops].reverse().find((o) => o.group === experimentId && o.status !== REJECTED);
  const stamp = clientUpdatedAt || new Date(now).toISOString();
  const canMerge = tail && tail.status === PENDING && COALESCE.has(type)
    && (tail.type === type || (tail.type === 'record.upsert' && type === 'record.update'));

  if (canMerge) {
    const id = newId();
    const op = { ...tail, key: id, opId: id, type: tail.type, payload: mergePayload(tail.type, tail.payload, payload), clientUpdatedAt: stamp, nextAttemptAt: 0, attempts: 0, lastError: null };
    return { op, coalesced: true, writes: [{ store: OUTBOX, delete: tail.key }, { store: OUTBOX, put: op }] };
  }
  const id = newId();
  const lastSeq = ops.reduce((m, o) => Math.max(m, o.seq), 0);
  const op = {
    key: id, opId: id, userId, type, experimentId, group: experimentId, payload, baseVersion, clientUpdatedAt: stamp,
    seq: Math.max(now * 1000, lastSeq + 1), attempts: 0, nextAttemptAt: 0, status: PENDING, lastError: null, createdAt: stamp,
  };
  return { op, coalesced: false, writes: [{ store: OUTBOX, put: op }] };
}

export const putOp = (db, op) => db.put(OUTBOX, op);
export const removeOp = (db, key) => db.delete(OUTBOX, key);

export async function counts(db, userId) {
  const ops = await listOps(db, userId);
  return {
    pending: ops.filter((o) => o.status === PENDING || o.status === INFLIGHT).length,
    rejected: ops.filter((o) => o.status === REJECTED).length,
  };
}
export async function hasPendingFor(db, userId, experimentId, prefix) {
  return (await listOps(db, userId)).some((o) => o.group === experimentId && o.status !== REJECTED && (!prefix || o.type.startsWith(prefix)));
}

// After a crash or a reload an item may still say "inflight": it was probably not delivered, so it goes back to the queue
// (it is safe: the server remembers the opId if it WAS delivered).
export async function recoverInflight(db, userId) {
  const ops = await listOps(db, userId);
  const stuck = ops.filter((o) => o.status === INFLIGHT);
  await Promise.all(stuck.map((o) => putOp(db, { ...o, status: PENDING })));
  return stuck.length;
}

// Removes the items the server refused (the student has seen the message).
export async function clearRejected(db, userId) {
  const ops = await listOps(db, userId);
  await Promise.all(ops.filter((o) => o.status === REJECTED).map((o) => removeOp(db, o.key)));
}
