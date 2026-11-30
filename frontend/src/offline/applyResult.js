// Applies the server's answer for one outbox item to the local copy. Rule: while MORE changes are still waiting in the
// outbox for the same experiment, the local copy stays (it is newer than the server's answer); only the server version and
// status fields are taken. When nothing is waiting, the local copy becomes exactly what the server holds (the merged result).
import { hasPendingFor } from './outbox';
import { PROGRESS, RECORDS, findRecordByExperiment, getProgress, progressDocFromServer, progressFromServer, recordDocFromServer, recordKey } from './localDocs';

// Version the server copy had when this device last saw it. Used as `baseVersion` at send time.
export async function baseVersionFor(db, userId, op) {
  if (op.type.startsWith('progress')) {
    const local = await getProgress(db, userId, op.experimentId);
    return local ? local.version : op.baseVersion;
  }
  const rec = await findRecordByExperiment(db, userId, op.experimentId);
  return rec && rec.serverId ? rec.version : op.baseVersion;
}

const note = (conflicts) => (conflicts || []).map((c) => ({ ...c, at: Date.now(), id: `${c.field || c.section}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }));

async function applyProgress(db, userId, op, result) {
  const local = await getProgress(db, userId, op.experimentId);
  const server = result.progress;
  const waiting = await hasPendingFor(db, userId, op.experimentId, 'progress');
  if (!server) {
    if (local && op.type === 'progress.complete' && result.status === 'rejected') {
      await db.put(PROGRESS, { ...local, completePending: false, completeRejected: { code: result.code, message: result.message } });
    }
    return;
  }
  let next;
  if (!local) next = progressFromServer(userId, op.experimentId, server);
  else if (!waiting) next = { ...progressFromServer(userId, op.experimentId, server, local), conflicts: local.conflicts || [] };
  else {
    next = {
      ...local, version: server.version || local.version,
      doc: { ...local.doc, ...(server.status === 'completed' ? { status: 'completed', completedAt: server.completedAt } : {}) },
    };
  }
  if (result.conflicts && result.conflicts.length) next.conflicts = [...(next.conflicts || []), ...note(result.conflicts)];
  if (result.status === 'rejected' && op.type === 'progress.complete') {
    next.completePending = false;
    next.completeRejected = { code: result.code, message: result.message };
    next.doc = { ...next.doc, status: server.status === 'completed' ? 'completed' : 'in_progress' };
  } else if (op.type === 'progress.complete' && !waiting) {
    next.completePending = false;
    next.completeRejected = null;
  }
  await db.put(PROGRESS, next);
}

async function applyRecord(db, userId, op, result) {
  const local = await findRecordByExperiment(db, userId, op.experimentId);
  const server = result.record;
  if (!local) { if (server) await db.put(RECORDS, recordDocFromServer(userId, server)); return; }
  if (!server) {
    if (result.status === 'rejected') await db.put(RECORDS, { ...local, dirty: false, rejected: { code: result.code, message: result.message } });
    return;
  }
  const waiting = await hasPendingFor(db, userId, op.experimentId, 'record');
  const fresh = recordDocFromServer(userId, server, local);
  let next;
  if (result.status === 'rejected') {
    // e.g. RECORD_LOCKED: the record was already submitted. Keep what the student wrote, say that it was not applied.
    next = { ...local, serverId: server.id, version: server.version, dirty: false, record: { ...local.record, status: server.status, teacherReview: server.teacherReview, submittedAt: server.submittedAt }, rejected: { code: result.code, message: result.message } };
  } else if (!waiting) {
    next = { ...fresh, rejected: null };
  } else {
    next = { ...local, serverId: server.id, version: server.version, record: { ...local.record, status: server.status, assignment: server.assignment || local.record.assignment } };
  }
  if (result.conflicts && result.conflicts.length) next.conflicts = [...(next.conflicts || []), ...note(result.conflicts)];
  // Whatever the branch, the record now lives under its server id. The old local key is removed but remembered as an alias,
  // so a page that is still open at /records/local_... finds it.
  const finalDoc = {
    ...next, key: recordKey(userId, server.id), localKey: server.id,
    aliases: [...new Set([...(next.aliases || []), ...(local.localKey !== server.id ? [local.localKey] : [])])],
  };
  const writes = [{ store: RECORDS, put: finalDoc }];
  if (local.key !== finalDoc.key) writes.unshift({ store: RECORDS, delete: local.key });
  await db.batch(writes);
}

export async function applyResult(db, userId, op, result) {
  if (op.type.startsWith('progress')) await applyProgress(db, userId, op, result);
  else await applyRecord(db, userId, op, result);
}

export { progressDocFromServer };
