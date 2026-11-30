// Offline-first reads and writes for the student's work. The rule everywhere: write to the device FIRST (progress/record copy
// + outbox item in one transaction), then let the sync engine send it. A dead connection can never lose a change.
import { labService } from '../services/labService';
import { getRuntime } from './runtime';
import { counts, hasPendingFor, planEnqueue } from './outbox';
import { OfflineActionError } from './messages';
import { OfflineStorageError } from './db';
import { buildRecord } from './buildRecord';
import {
  PROGRESS, RECORDS, findRecord, findRecordByExperiment, getProgress, isLocalKey, newLocalProgress, progressFromServer, recordDocFromServer, recordKey, recordView,
} from './localDocs';
import { isNetworkError, isOnline, sameJson, uuid, withTimeout } from './util';

const SYNC_WAIT_MS = 8000;
const wrapStorage = async (fn) => {
  try { return await fn(); } catch (e) { if (e instanceof OfflineStorageError && e.kind === 'quota') throw new OfflineActionError('STORAGE_FULL'); throw e; }
};
// Tries to empty the outbox (bounded wait). Returns true if nothing is left waiting for this experiment.
async function drain(rt, experimentId) {
  if (isOnline()) await withTimeout(rt.engine.syncNow({ ignoreBackoff: true }), SYNC_WAIT_MS);
  return !(await hasPendingFor(rt.db, rt.userId, experimentId));
}

// ---------------------------------------------------------------- progress
export async function openProgress(user, exp) {
  const rt = await getRuntime(user.id);
  let local = await getProgress(rt.db, user.id, exp.id);
  if (isOnline()) {
    try {
      const drained = local ? await drain(rt, exp.id) : true;
      if (local) local = await getProgress(rt.db, user.id, exp.id) || local;
      const { progress } = await labService.startExperiment(exp.id);
      if (!local || (drained && !local.dirty && !local.completePending)) {
        local = progressFromServer(user.id, exp.id, progress, local);
        await wrapStorage(() => rt.db.put(PROGRESS, local));
      }
      return { local, source: 'server' };
    } catch (err) {
      if (!isNetworkError(err)) throw err; // a real server answer (e.g. 403/500): the screen reports it
    }
  }
  if (local) return { local, source: 'local' };
  local = newLocalProgress(user.id, exp.id);
  await wrapStorage(() => rt.db.put(PROGRESS, local));
  return { local, source: 'new' };
}

export async function saveProgress(user, exp, body) {
  const rt = await getRuntime(user.id);
  const now = Date.now();
  const local = (await getProgress(rt.db, user.id, exp.id)) || newLocalProgress(user.id, exp.id);
  local.doc = {
    ...local.doc,
    ...(body.observations ? { observations: body.observations } : {}),
    ...(body.calculations ? { calculations: body.calculations } : {}),
    ...(body.result !== undefined ? { result: body.result } : {}),
    ...(body.parameters ? { parameters: { ...local.doc.parameters, ...body.parameters } } : {}),
    ...(body.timeSpentSeconds !== undefined ? { timeSpentSeconds: Math.max(local.doc.timeSpentSeconds || 0, body.timeSpentSeconds) } : {}),
  };
  local.dirty = true;
  local.updatedAt = now;
  const plan = await planEnqueue(rt.db, { userId: user.id, type: 'progress.save', experimentId: exp.id, payload: body, baseVersion: local.version, now });
  await wrapStorage(() => rt.db.batch([{ store: PROGRESS, put: local }, ...plan.writes]));
  rt.engine.changed();
  return local;
}

// Marks the experiment complete on the device and queues the completion. Resolves with { pending, rejected }.
export async function completeProgress(user, exp, { quizScore, min = 3 }) {
  const rt = await getRuntime(user.id);
  const local = await getProgress(rt.db, user.id, exp.id);
  const n = local ? local.doc.observations.length : 0;
  if (n < min) throw new OfflineActionError('NOT_ENOUGH', min);
  const now = Date.now();
  if (local.doc.status !== 'completed') { local.doc.status = 'completed'; local.doc.completedAt = new Date(now).toISOString(); }
  if (typeof quizScore === 'number') local.doc.quizScore = quizScore;
  local.completePending = true;
  local.completeRejected = null;
  local.dirty = true;
  const plan = await planEnqueue(rt.db, { userId: user.id, type: 'progress.complete', experimentId: exp.id, payload: typeof quizScore === 'number' ? { quizScore } : {}, baseVersion: local.version, now });
  await wrapStorage(() => rt.db.batch([{ store: PROGRESS, put: local }, ...plan.writes]));
  await rt.engine.changed();
  const synced = await drain(rt, exp.id);
  const after = await getProgress(rt.db, user.id, exp.id);
  return { pending: !synced, rejected: after && after.completeRejected };
}

export async function dismissProgressConflicts(user, experimentId) {
  const rt = await getRuntime(user.id);
  const local = await getProgress(rt.db, user.id, experimentId);
  if (local) await rt.db.put(PROGRESS, { ...local, conflicts: [] });
}

// ---------------------------------------------------------------- practical records
export async function listRecords(user) {
  const rt = await getRuntime(user.id);
  const docs = await rt.db.listByUser(RECORDS, user.id);
  const byExp = new Map(docs.map((d) => [d.experimentId, d]));
  const summary = (d) => ({
    id: d.serverId || d.localKey, title: d.record.title, status: d.record.status, language: d.record.language, performedOn: d.record.performedOn,
    experiment: { id: d.experimentId, slug: d.slug }, marks: d.record.teacherReview && d.record.teacherReview.marks, local: { dirty: d.dirty, localOnly: !d.serverId },
  });
  if (isOnline()) {
    try {
      const server = await labService.records();
      const seen = new Set();
      const out = server.map((s) => {
        seen.add(s.experiment.id);
        const l = byExp.get(s.experiment.id);
        return l && (l.dirty || l.serverId !== s.id) ? { ...s, title: l.record.title, local: { dirty: l.dirty, localOnly: false } } : s;
      });
      docs.filter((d) => !seen.has(d.experimentId)).forEach((d) => out.push(summary(d)));
      return out;
    } catch (err) { if (!isNetworkError(err)) throw err; }
  }
  return docs.map(summary);
}

export async function getRecord(user, id) {
  const rt = await getRuntime(user.id);
  let doc = await findRecord(rt.db, user.id, id);
  if (isOnline() && !isLocalKey(id) && !(doc && !doc.serverId)) {
    try {
      if (doc && (doc.dirty || doc.record.status !== 'draft')) await drain(rt, doc.experimentId);
      doc = (await findRecord(rt.db, user.id, id)) || doc;
      if (!doc || !doc.dirty) {
        const server = await labService.record(id);
        doc = recordDocFromServer(user.id, server, doc || undefined);
        await wrapStorage(() => rt.db.put(RECORDS, doc));
      }
    } catch (err) {
      if (!isNetworkError(err)) throw err;
    }
  }
  if (!doc) throw Object.assign(new Error('Practical record not found'), { response: { status: 404, data: { message: 'Practical record not found' } } });
  return recordView(doc);
}

const dateOnly = (v) => String(v || '').slice(0, 10);
export async function saveRecord(user, id, payload) {
  const rt = await getRuntime(user.id);
  const doc = await findRecord(rt.db, user.id, id);
  if (!doc) throw new OfflineActionError('NOT_CACHED');
  if (doc.record.status !== 'draft') throw new OfflineActionError('LOCKED');
  const stamp = new Date().toISOString();
  const stamps = {}; const sections = {}; const top = {};
  if (payload.title !== undefined && payload.title !== doc.record.title) { top.title = payload.title; stamps.title = stamp; }
  if (payload.performedOn && dateOnly(payload.performedOn) !== dateOnly(doc.record.performedOn)) { top.performedOn = payload.performedOn; stamps.performedOn = stamp; }
  Object.entries(payload.sections || {}).forEach(([k, v]) => { if (!sameJson(v, doc.record.sections[k])) { sections[k] = v; stamps[k] = stamp; } });
  if (!Object.keys(stamps).length) return recordView(doc);

  doc.record = { ...doc.record, ...top, sections: { ...doc.record.sections, ...sections } };
  doc.dirty = true;
  doc.rejected = null;
  doc.updatedAt = Date.now();
  const type = doc.serverId ? 'record.update' : 'record.upsert';
  const body = type === 'record.update'
    ? { ...top, sections, stamps }
    : { clientId: doc.clientId, title: doc.record.title, language: doc.record.language, performedOn: doc.record.performedOn, sections: doc.record.sections, stamps };
  const plan = await planEnqueue(rt.db, { userId: user.id, type, experimentId: doc.experimentId, payload: body, baseVersion: doc.version });
  await wrapStorage(() => rt.db.batch([{ store: RECORDS, put: doc }, ...plan.writes]));
  rt.engine.changed();
  return recordView(doc);
}

// Returns the record for an experiment, creating it if needed: on the server when online, on the device when not.
export async function ensureRecord(user, expRef, lang) {
  const rt = await getRuntime(user.id);
  const existing = await findRecordByExperiment(rt.db, user.id, expRef.id);
  if (existing) return recordView(existing);

  if (isOnline()) {
    try {
      await drain(rt, expRef.id); // the server builds the record from the server's copy of the lab data: send ours first
      const res = await labService.generateRecord(expRef.id, lang);
      const doc = recordDocFromServer(user.id, res.record);
      await wrapStorage(() => rt.db.put(RECORDS, doc));
      return recordView(doc);
    } catch (err) { if (!isNetworkError(err)) throw err; }
  }
  const progress = await getProgress(rt.db, user.id, expRef.id);
  if (!progress || progress.doc.observations.length === 0) throw new OfflineActionError('NO_OBSERVATIONS');
  let exp = expRef.content ? expRef : null;
  if (!exp) { try { exp = await labService.experiment(expRef.slug, lang); } catch { throw new OfflineActionError('NOT_CACHED'); } }
  const clientId = uuid();
  const record = buildRecord({ exp, lang, user, progress });
  const doc = {
    key: recordKey(user.id, `local_${clientId}`), userId: user.id, localKey: `local_${clientId}`, serverId: null, clientId,
    experimentId: expRef.id, slug: exp.slug || expRef.slug, record, version: 0, dirty: true, conflicts: [], rejected: null, aliases: [], updatedAt: Date.now(),
  };
  const plan = await planEnqueue(rt.db, {
    userId: user.id, type: 'record.upsert', experimentId: expRef.id, baseVersion: 0,
    payload: { clientId, title: record.title, language: lang, performedOn: record.performedOn, sections: record.sections, stamps: {} },
  });
  await wrapStorage(() => rt.db.batch([{ store: RECORDS, put: doc }, ...plan.writes]));
  rt.engine.changed();
  return recordView(doc);
}

// Local copy only (no network): used to refresh banners after a background sync.
export async function peekRecord(user, id) {
  const rt = await getRuntime(user.id);
  const doc = await findRecord(rt.db, user.id, id);
  return doc ? recordView(doc) : null;
}

export async function dismissRecordConflict(user, id, conflictId) {
  const rt = await getRuntime(user.id);
  const doc = await findRecord(rt.db, user.id, id);
  if (doc) await rt.db.put(RECORDS, { ...doc, conflicts: (doc.conflicts || []).filter((c) => c.id !== conflictId) });
}
export async function dismissRecordRejection(user, id) {
  const rt = await getRuntime(user.id);
  const doc = await findRecord(rt.db, user.id, id);
  if (doc) await rt.db.put(RECORDS, { ...doc, rejected: null });
}

// Anything that talks to the server about ONE record (refresh, submit) first needs the device and the server to agree.
export async function syncRecordFirst(user, id) {
  if (!isOnline()) throw new OfflineActionError('NEEDS_CONNECTION');
  const rt = await getRuntime(user.id);
  const doc = await findRecord(rt.db, user.id, id);
  if (!doc) throw new OfflineActionError('NOT_CACHED');
  if (!(await drain(rt, doc.experimentId))) throw new OfflineActionError('SYNC_PENDING');
  const fresh = await findRecord(rt.db, user.id, id);
  if (!fresh.serverId) throw new OfflineActionError('SYNC_PENDING');
  return fresh;
}

export async function submitRecord(user, id) {
  const doc = await syncRecordFirst(user, id);
  if (doc.record.status !== 'draft') throw new OfflineActionError('LOCKED');
  const res = await labService.submitRecord(doc.serverId, { baseVersion: doc.version });
  const rt = await getRuntime(user.id);
  const stored = recordDocFromServer(user.id, { ...res.record, experiment: res.record.experiment || { id: doc.experimentId, slug: doc.slug } }, doc);
  await rt.db.put(RECORDS, stored);
  return { ...res, record: recordView(stored) };
}

export async function refreshRecord(user, id, body) {
  const doc = await syncRecordFirst(user, id);
  const updated = await labService.refreshRecord(doc.serverId, body);
  const rt = await getRuntime(user.id);
  const stored = recordDocFromServer(user.id, { ...updated, experiment: updated.experiment || { id: doc.experimentId, slug: doc.slug } }, doc);
  await rt.db.put(RECORDS, stored);
  return recordView(stored);
}

export async function unsyncedSummary(user) {
  const rt = await getRuntime(user.id);
  return counts(rt.db, user.id);
}
