const { ZodError } = require('zod');
const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const { Experiment, ExperimentProgress, PracticalRecord, Assignment, StudentActivity, SyncOp } = require('../models');
const { helpers: progressHelpers } = require('../controllers/progressController');
const { mergeProgressSave, mergeRecordUpdate, clampStamp } = require('../utils/syncMerge');
const { payloads } = require('../validators/sync');

const { findPublished, getOrStart, completeFor, logObservationSaved } = progressHelpers;

const recordView = (rec, experiment) => {
  const o = rec.toJSON();
  o.experiment = { id: String(experiment._id), slug: experiment.slug };
  return o;
};

async function currentDocs(user, experimentId) {
  const experiment = await Experiment.findById(experimentId);
  if (!experiment) return {};
  const [p, r] = await Promise.all([
    ExperimentProgress.findOne({ user: user._id, experiment: experiment._id }),
    PracticalRecord.findOne({ user: user._id, experiment: experiment._id }),
  ]);
  return { ...(p ? { progress: p.toJSON() } : {}), ...(r ? { record: recordView(r, experiment) } : {}) };
}

async function applyProgressSave(user, experiment, op, payload, now) {
  const { progress } = await getOrStart(user, experiment);
  const before = progress.observations.length;
  const { patch, fieldStamps, stamp, conflicts } = mergeProgressSave(progress.toObject(), { ...op, payload }, now);

  if (patch.observations) progress.observations = patch.observations.map((o) => ({ ...o, recordedAt: o.recordedAt || new Date(now) }));
  if (patch.calculations) progress.calculations = patch.calculations;
  if (patch.result !== undefined) progress.result = patch.result;
  if (patch.stepsDone) progress.parameters = { ...(progress.parameters || {}), stepsDone: patch.stepsDone };
  if (patch.timeSpentSeconds !== undefined) progress.timeSpentSeconds = patch.timeSpentSeconds;
  progress.fieldStamps = fieldStamps;
  progress.markModified('fieldStamps');
  progress.clientUpdatedAt = new Date(stamp);
  progress.syncedAt = new Date(now);
  progress.lastAccessedAt = new Date(now);
  await progress.save();
  if (patch.observations && progress.observations.length > before) await logObservationSaved(user, experiment);
  return { status: 'applied', progress: progress.toJSON(), ...(conflicts.length ? { conflicts } : {}) };
}

async function applyProgressComplete(user, experiment, op, payload) {
  const { progress, first } = await completeFor(user, experiment, payload.quizScore);
  return { status: 'applied', progress: progress.toJSON(), firstCompletion: first };
}

async function applyRecordUpdate(user, experiment, rec, op, payload, now) {
  if (rec.status !== 'draft') {
    return { status: 'rejected', code: 'RECORD_LOCKED', message: 'This record was already submitted, so the changes made offline were not applied.', record: recordView(rec, experiment) };
  }
  const { patch, sectionStamps, conflicts } = mergeRecordUpdate(rec.toObject(), { ...op, payload }, now);
  if (patch.title !== undefined) rec.title = patch.title;
  if (patch.language !== undefined) rec.language = patch.language;
  if (patch.performedOn !== undefined) rec.performedOn = patch.performedOn;
  Object.entries(patch.sections).forEach(([k, v]) => { rec.sections[k] = v; });
  rec.sectionStamps = sectionStamps;
  rec.markModified('sectionStamps');
  rec.clientUpdatedAt = new Date(clampStamp(op.clientUpdatedAt, now));
  rec.syncedAt = new Date(now);
  await rec.save();
  return { status: 'applied', created: false, record: recordView(rec, experiment), ...(conflicts.length ? { conflicts } : {}) };
}

async function applyRecordUpsert(user, experiment, op, payload, now) {
  const existing = await PracticalRecord.findOne({ user: user._id, experiment: experiment._id });
  // A record for this experiment already exists (made on another device, or an earlier attempt): it is merged, never duplicated.
  if (existing) return applyRecordUpdate(user, experiment, existing, op, payload, now);

  const assignment = await Assignment.findOne({ student: user._id, experiment: experiment._id });
  const stamps = {};
  Object.entries(payload.stamps || {}).forEach(([k, v]) => { stamps[k] = clampStamp(v, now); });
  let rec;
  try {
    rec = await PracticalRecord.create({
      user: user._id, experiment: experiment._id, assignment: assignment && assignment._id,
      title: payload.title, language: payload.language, performedOn: payload.performedOn || new Date(now),
      studentInfo: { name: user.name, school: user.school, grade: user.grade, section: user.section },
      sections: payload.sections || {}, clientId: payload.clientId, sectionStamps: stamps,
      clientUpdatedAt: new Date(clampStamp(op.clientUpdatedAt, now)), syncedAt: new Date(now),
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    const raced = await PracticalRecord.findOne({ user: user._id, experiment: experiment._id });
    if (!raced) throw err;
    return applyRecordUpdate(user, experiment, raced, op, payload, now);
  }
  await StudentActivity.create({ user: user._id, type: 'record_created', experiment: experiment._id });
  return { status: 'applied', created: true, record: recordView(rec, experiment) };
}

async function applyOp(user, op, now) {
  const schema = payloads[op.type];
  if (!schema) return { status: 'rejected', code: 'UNKNOWN_TYPE', message: `Unknown operation type "${op.type}"` };
  const payload = schema.parse(op.payload === undefined ? {} : op.payload);
  const experiment = await findPublished(op.experimentId);

  switch (op.type) {
    case 'progress.save': return applyProgressSave(user, experiment, op, payload, now);
    case 'progress.complete': return applyProgressComplete(user, experiment, op, payload);
    case 'record.upsert': return applyRecordUpsert(user, experiment, op, payload, now);
    default: { // record.update
      const rec = await PracticalRecord.findOne({ user: user._id, experiment: experiment._id });
      if (!rec) return { status: 'rejected', code: 'RECORD_NOT_FOUND', message: 'The practical record does not exist on the server yet' };
      return applyRecordUpdate(user, experiment, rec, op, payload, now);
    }
  }
}

// Turns an exception into an outcome. 4xx-like problems are final ("rejected"); anything unexpected is "error" so the
// device retries later.
function outcomeFromError(err) {
  if (err instanceof ZodError) {
    return { status: 'rejected', code: 'VALIDATION', message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
  }
  if (err instanceof mongoose.Error.ValidationError) return { status: 'rejected', code: 'VALIDATION', message: err.message };
  if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
    return { status: 'rejected', code: err.code || (err.status === 404 ? 'NOT_FOUND' : 'CONFLICT'), message: err.message };
  }
  return { status: 'error', code: 'SERVER_ERROR', message: 'The server could not apply this change right now' };
}

const FINAL = new Set(['applied', 'rejected']);
const outcomeOnly = ({ progress, record, ...rest }) => rest; // documents are not stored: replays return the CURRENT copy

async function processOne(user, op, now) {
  const prior = await SyncOp.findOne({ user: user._id, opId: op.opId });
  if (prior) {
    const o = prior.outcome || {};
    return { ...o, opId: op.opId, status: o.status === 'rejected' ? 'rejected' : 'duplicate', replayed: true, ...(await currentDocs(user, op.experimentId)) };
  }
  let out;
  try {
    out = await applyOp(user, op, now);
  } catch (err) {
    out = outcomeFromError(err);
    if (out.status === 'error' && process.env.NODE_ENV !== 'test') console.error('[sync]', err);
  }
  if (FINAL.has(out.status)) {
    try {
      await SyncOp.create({ user: user._id, opId: op.opId, type: op.type, experiment: op.experimentId, outcome: outcomeOnly(out) });
    } catch (err) { if (err.code !== 11000) throw err; }
  }
  return { opId: op.opId, ...out };
}

// Operations are applied one after another, in the order sent. If one fails with a temporary error, the later operations
// for the same experiment are skipped (status "skipped") so they are never applied out of order; the device sends them again.
async function processBatch(user, ops, now = Date.now()) {
  const results = [];
  const blocked = new Set();
  for (const op of ops) {
    const group = String(op.experimentId);
    if (blocked.has(group)) { results.push({ opId: op.opId, status: 'skipped' }); continue; }
    const r = await processOne(user, op, now);
    if (r.status === 'error') blocked.add(group);
    results.push(r);
  }
  return results;
}

module.exports = { processBatch };
