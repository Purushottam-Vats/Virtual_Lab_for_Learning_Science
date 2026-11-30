const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { Experiment, ExperimentProgress, Assignment, StudentActivity } = require('../models');
const { summary } = require('../utils/experimentView');
const { MIN_OBSERVATIONS, ACTIVITY_THROTTLE_MS } = require('../config/constants');

function shapeProgress(p, lang) {
  const o = p.toJSON();
  if (p.experiment && p.experiment.content) {
    const { experiment, ...rest } = o;
    return { ...rest, experiment: summary(p.experiment, lang) };
  }
  return o;
}

async function findPublished(id) {
  const experiment = await Experiment.findOne({ _id: id, isPublished: true });
  if (!experiment) throw ApiError.notFound('Experiment not found');
  return experiment;
}

// Finds the student's progress document or creates it. Returns { progress, firstStart }.
// The first start moves a matching assignment to "in_progress" and logs one activity.
async function getOrStart(user, experiment) {
  const now = new Date();
  const key = { user: user._id, experiment: experiment._id };
  let progress = await ExperimentProgress.findOne(key);
  let firstStart = false;

  if (!progress) {
    try {
      progress = await ExperimentProgress.create({ ...key, status: 'in_progress', startedAt: now, lastAccessedAt: now });
      firstStart = true;
    } catch (err) {
      if (err.code !== 11000) throw err; // two tabs raced: the other one created it
      progress = await ExperimentProgress.findOne(key);
    }
  }
  if (!firstStart) {
    progress.lastAccessedAt = now;
    if (progress.status === 'not_started') {
      progress.status = 'in_progress';
      progress.startedAt = now;
      firstStart = true;
    }
    await progress.save();
  }

  const assignment = await Assignment.findOneAndUpdate(
    { student: user._id, experiment: experiment._id, status: 'assigned' },
    { $set: { status: 'in_progress' } },
    { new: true }
  );
  if (firstStart) {
    await StudentActivity.create({ user: user._id, type: 'experiment_started', experiment: experiment._id, assignment: assignment && assignment._id });
  }
  return { progress, firstStart };
}

// One "observation_saved" activity per experiment per 10 minutes, so autosave does not flood the teacher's feed.
async function logObservationSaved(user, experiment) {
  const recent = await StudentActivity.findOne({
    user: user._id, experiment: experiment._id, type: 'observation_saved',
    createdAt: { $gt: new Date(Date.now() - ACTIVITY_THROTTLE_MS) },
  });
  if (!recent) await StudentActivity.create({ user: user._id, type: 'observation_saved', experiment: experiment._id });
}

// Marks an experiment complete (idempotent). Shared by POST /complete and the offline sync endpoint.
async function completeFor(user, experiment, quizScore) {
  const progress = await ExperimentProgress.findOne({ user: user._id, experiment: experiment._id });
  if (!progress) throw ApiError.conflict('Start the experiment before completing it');
  if (progress.observations.length < MIN_OBSERVATIONS) {
    throw ApiError.conflict(`Record at least ${MIN_OBSERVATIONS} observations before finishing (you have ${progress.observations.length})`);
  }
  const first = progress.status !== 'completed';
  if (first) {
    progress.status = 'completed';
    progress.completedAt = new Date();
  }
  if (quizScore !== undefined) progress.quizScore = quizScore;
  progress.lastAccessedAt = new Date();
  await progress.save();

  const acts = [];
  if (first) acts.push({ user: user._id, type: 'experiment_completed', experiment: experiment._id });
  if (quizScore !== undefined) acts.push({ user: user._id, type: 'quiz_attempted', experiment: experiment._id, meta: { score: quizScore } });
  if (acts.length) await StudentActivity.insertMany(acts);
  return { progress, first };
}

// GET /api/progress
exports.list = asyncHandler(async (req, res) => {
  const items = await ExperimentProgress.find({ user: req.user._id })
    .sort({ lastAccessedAt: -1 })
    .populate({ path: 'experiment', populate: { path: 'subject', select: 'key name color icon' } });
  res.json({ success: true, progress: items.filter((p) => p.experiment).map((p) => shapeProgress(p, req.query.lang)) });
});

// GET /api/progress/:experimentId - the student's saved work for one experiment (or null)
exports.getOne = asyncHandler(async (req, res) => {
  const progress = await ExperimentProgress.findOne({ user: req.user._id, experiment: req.params.experimentId });
  res.json({ success: true, progress: progress || null });
});

// POST /api/progress/:experimentId/start - idempotent
exports.start = asyncHandler(async (req, res) => {
  const experiment = await findPublished(req.params.experimentId);
  const { progress, firstStart } = await getOrStart(req.user, experiment);
  res.json({ success: true, progress, firstStart });
});

// PUT /api/progress/:experimentId - autosave of the student's work (observations, calculations, result, steps done).
// Last write wins. It can never change the status: completion only happens through /complete.
exports.save = asyncHandler(async (req, res) => {
  const experiment = await findPublished(req.params.experimentId);
  const { progress } = await getOrStart(req.user, experiment);
  const b = req.body;
  const before = progress.observations.length;

  if (b.observations) progress.observations = b.observations.map((o) => ({ ...o, recordedAt: o.recordedAt || new Date() }));
  if (b.calculations) progress.calculations = b.calculations;
  if (b.result !== undefined) progress.result = b.result;
  if (b.parameters) progress.parameters = { ...(progress.parameters || {}), ...b.parameters };
  if (b.timeSpentSeconds !== undefined) progress.timeSpentSeconds = Math.max(progress.timeSpentSeconds || 0, b.timeSpentSeconds);
  progress.lastAccessedAt = new Date();
  await progress.save();

  if (b.observations && b.observations.length > before) await logObservationSaved(req.user, experiment);
  res.json({ success: true, progress });
});

// POST /api/progress/:experimentId/complete
exports.complete = asyncHandler(async (req, res) => {
  const experiment = await findPublished(req.params.experimentId);
  const { progress, first } = await completeFor(req.user, experiment, req.body.quizScore);
  res.json({ success: true, progress, firstCompletion: first });
});

// Used by the offline sync endpoint (services/syncService.js).
exports.helpers = { findPublished, getOrStart, completeFor, logObservationSaved };
