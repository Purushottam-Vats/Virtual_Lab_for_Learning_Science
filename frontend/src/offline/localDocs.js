// The shapes of what is kept on the device, and small helpers to read/write them. All keys start with the user id.
//
// progress store  key `${userId}|${experimentId}`
//   { key, userId, experimentId, doc: {observations, calculations, result, parameters:{stepsDone}, timeSpentSeconds, status,
//     quizScore, startedAt, completedAt}, version (of the SERVER copy last seen), dirty, completePending, completeRejected,
//     conflicts: [], updatedAt }
// records store   key `${userId}|${localKey}`; localKey = server id once known, else `local_<clientId>`
//   { key, userId, localKey, serverId|null, clientId, experimentId, slug, record: {title, language, performedOn, status,
//     sections, studentInfo, teacherReview, assignment, submittedAt}, version, dirty, conflicts: [], rejected, aliases: [], updatedAt }
import { progressKey } from './util';

export const PROGRESS = 'progress';
export const RECORDS = 'records';

export const emptyProgressDoc = () => ({
  observations: [], calculations: [], result: '', parameters: { stepsDone: [] }, timeSpentSeconds: 0,
  status: 'in_progress', quizScore: null, startedAt: null, completedAt: null,
});

export function progressDocFromServer(p) {
  return {
    observations: p.observations || [], calculations: p.calculations || [], result: p.result || '',
    parameters: { ...(p.parameters || {}), stepsDone: (p.parameters && p.parameters.stepsDone) || [] },
    timeSpentSeconds: p.timeSpentSeconds || 0, status: p.status || 'in_progress',
    quizScore: typeof p.quizScore === 'number' ? p.quizScore : null, startedAt: p.startedAt || null, completedAt: p.completedAt || null,
  };
}

export const newLocalProgress = (userId, experimentId) => ({
  key: progressKey(userId, experimentId), userId, experimentId, doc: { ...emptyProgressDoc(), startedAt: new Date().toISOString() },
  version: 0, dirty: false, completePending: false, completeRejected: null, conflicts: [], updatedAt: Date.now(),
});

export function progressFromServer(userId, experimentId, p, previous) {
  return {
    ...(previous || {}), key: progressKey(userId, experimentId), userId, experimentId, doc: progressDocFromServer(p),
    version: p.version || 0, dirty: false, completePending: false, completeRejected: null,
    conflicts: (previous && previous.conflicts) || [], updatedAt: Date.now(),
  };
}

export const getProgress = (db, userId, experimentId) => db.get(PROGRESS, progressKey(userId, experimentId));

// ---- records ----
export const recordKey = (userId, localKey) => `${userId}|${localKey}`;
export const isLocalKey = (id) => typeof id === 'string' && id.startsWith('local_');

// Finds a stored record by its server id, its local key, an earlier key (alias) or its experiment.
export async function findRecord(db, userId, idOrKey) {
  const direct = await db.get(RECORDS, recordKey(userId, idOrKey));
  if (direct) return direct;
  const all = await db.listByUser(RECORDS, userId);
  return all.find((r) => r.serverId === idOrKey || (r.aliases || []).includes(idOrKey) || r.experimentId === idOrKey) || null;
}
export async function findRecordByExperiment(db, userId, experimentId) {
  return (await db.listByUser(RECORDS, userId)).find((r) => r.experimentId === experimentId) || null;
}

export function recordDocFromServer(userId, server, previous) {
  const { id, version, experiment, ...rest } = server;
  const localKey = id;
  return {
    ...(previous || {}), key: recordKey(userId, localKey), userId, localKey, serverId: id,
    clientId: server.clientId || (previous && previous.clientId) || null,
    experimentId: (experiment && experiment.id) || (previous && previous.experimentId),
    slug: (experiment && experiment.slug) || (previous && previous.slug),
    record: { ...rest, sections: rest.sections || {} }, version: version || 0, dirty: false,
    conflicts: (previous && previous.conflicts) || [], rejected: null, aliases: (previous && previous.aliases) || [], updatedAt: Date.now(),
  };
}

// What the screens receive: the server's record shape, plus a `local` block describing what is waiting on this device.
export function recordView(doc) {
  return {
    ...doc.record, id: doc.serverId || doc.localKey, version: doc.version,
    experiment: { id: doc.experimentId, slug: doc.slug },
    local: { dirty: !!doc.dirty, localOnly: !doc.serverId, conflicts: doc.conflicts || [], rejected: doc.rejected || null },
  };
}
