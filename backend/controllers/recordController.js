const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { PracticalRecord, ExperimentProgress, Experiment, Assignment, Notification, StudentActivity } = require('../models');
const { localizeContent } = require('../utils/localize');
const { MIN_OBSERVATIONS } = require('../config/constants');

const CONCLUSION_MIN = 10;

function contentSections(exp, lang) {
  const c = localizeContent(exp.content, lang);
  return { title: c.title, sections: { objective: c.objective, introduction: c.introduction, equipment: c.equipment || [], procedure: c.steps || [] } };
}
function labSections(progress) {
  return {
    observations: (progress.observations || []).map((o) => ({ label: o.label, value: o.value, unit: o.unit || '' })),
    calculations: (progress.calculations || []).map((c) => `${c.label}: ${c.expression ? `${c.expression} = ` : ''}${c.value}`).join('\n'),
    result: progress.result || '',
  };
}
const view = (rec) => {
  const o = rec.toJSON();
  if (rec.experiment && rec.experiment.slug) o.experiment = { id: String(rec.experiment._id), slug: rec.experiment.slug };
  return o;
};
async function findOwnDraft(req) {
  const rec = await PracticalRecord.findOne({ _id: req.params.id, user: req.user._id });
  if (!rec) throw ApiError.notFound('Practical record not found');
  if (rec.status !== 'draft') throw ApiError.conflict('This record has been submitted and can no longer be edited');
  return rec;
}

exports.list = asyncHandler(async (req, res) => {
  const items = await PracticalRecord.find({ user: req.user._id }).sort({ updatedAt: -1 }).populate('experiment', 'slug');
  res.json({
    success: true,
    records: items.filter((r) => r.experiment).map((r) => ({
      id: String(r._id), title: r.title, status: r.status, language: r.language, performedOn: r.performedOn,
      updatedAt: r.updatedAt, submittedAt: r.submittedAt, experiment: { id: String(r.experiment._id), slug: r.experiment.slug },
      marks: r.teacherReview && r.teacherReview.marks, version: r.version,
    })),
  });
});

exports.getOne = asyncHandler(async (req, res) => {
  const rec = await PracticalRecord.findById(req.params.id).populate('experiment', 'slug');
  if (!rec) throw ApiError.notFound('Practical record not found');
  if (req.user.role === 'student' ? String(rec.user) !== String(req.user._id) : !['submitted', 'reviewed'].includes(rec.status)) {
    throw ApiError.notFound('Practical record not found'); // drafts are private to the student
  }
  res.json({ success: true, record: view(rec) });
});

exports.generate = asyncHandler(async (req, res) => {
  const experiment = await Experiment.findOne({ _id: req.body.experimentId, isPublished: true });
  if (!experiment) throw ApiError.notFound('Experiment not found');

  const existing = await PracticalRecord.findOne({ user: req.user._id, experiment: experiment._id }).populate('experiment', 'slug');
  if (existing) return res.json({ success: true, created: false, record: view(existing) });

  const progress = await ExperimentProgress.findOne({ user: req.user._id, experiment: experiment._id });
  if (!progress || progress.observations.length === 0) {
    throw ApiError.conflict('Do the experiment and record at least one observation before creating a practical record');
  }
  const lang = req.body.language || req.user.preferredLanguage || 'en';
  const { title, sections } = contentSections(experiment, lang);
  const assignment = await Assignment.findOne({ student: req.user._id, experiment: experiment._id });

  let rec;
  try {
    rec = await PracticalRecord.create({
      user: req.user._id, experiment: experiment._id, assignment: assignment && assignment._id, title, language: lang,
      studentInfo: { name: req.user.name, school: req.user.school, grade: req.user.grade, section: req.user.section },
      sections: { ...sections, ...labSections(progress), conclusion: '' },
      performedOn: progress.completedAt || progress.startedAt || new Date(),
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    rec = await PracticalRecord.findOne({ user: req.user._id, experiment: experiment._id });
    return res.json({ success: true, created: false, record: view(await rec.populate('experiment', 'slug')) });
  }
  await StudentActivity.create({ user: req.user._id, type: 'record_created', experiment: experiment._id });
  res.status(201).json({ success: true, created: true, record: view(await rec.populate('experiment', 'slug')) });
});

exports.update = asyncHandler(async (req, res) => {
  const rec = await findOwnDraft(req);
  const { title, language, performedOn, sections } = req.body;
  if (title !== undefined) rec.title = title;
  if (language !== undefined) rec.language = language;
  if (performedOn !== undefined) rec.performedOn = performedOn;
  if (sections) Object.entries(sections).forEach(([k, v]) => { rec.sections[k] = v; });
  await rec.save();
  res.json({ success: true, record: view(await rec.populate('experiment', 'slug')) });
});

exports.refresh = asyncHandler(async (req, res) => {
  const rec = await findOwnDraft(req);
  const { source, language } = req.body;
  if (source === 'lab') {
    const progress = await ExperimentProgress.findOne({ user: req.user._id, experiment: rec.experiment });
    if (!progress) throw ApiError.conflict('No lab data found for this experiment');
    const lab = labSections(progress);
    rec.sections.observations = lab.observations;
    rec.sections.calculations = lab.calculations;
    rec.sections.result = lab.result;
  } else {
    const experiment = await Experiment.findById(rec.experiment);
    const lang = language || rec.language;
    const { title, sections } = contentSections(experiment, lang);
    rec.language = lang;
    rec.title = title;
    Object.entries(sections).forEach(([k, v]) => { rec.sections[k] = v; });
  }
  await rec.save();
  res.json({ success: true, record: view(await rec.populate('experiment', 'slug')) });
});

exports.submit = asyncHandler(async (req, res) => {
  const rec = await findOwnDraft(req);
  const { baseVersion } = req.body || {};
  if (baseVersion !== undefined && baseVersion !== rec.version) {
    throw new ApiError(409, 'This record was changed on another device. Reload it and check it before submitting.', undefined, 'RECORD_CHANGED');
  }
  const progress = await ExperimentProgress.findOne({ user: req.user._id, experiment: rec.experiment });
  if (!progress || progress.status !== 'completed') throw ApiError.conflict('Mark the experiment as complete in the lab before submitting your record');
  if (rec.sections.observations.length < MIN_OBSERVATIONS) throw ApiError.conflict(`The record needs at least ${MIN_OBSERVATIONS} observations`);
  if ((rec.sections.conclusion || '').trim().length < CONCLUSION_MIN) throw ApiError.conflict('Write your conclusion before submitting');

  rec.status = 'submitted';
  rec.submittedAt = new Date();
  const assignment = await Assignment.findOne({ student: req.user._id, experiment: rec.experiment, status: { $in: ['assigned', 'in_progress'] } });
  if (assignment) {
    assignment.status = 'submitted';
    assignment.submittedAt = rec.submittedAt;
    assignment.practicalRecord = rec._id;
    await assignment.save();
    rec.assignment = assignment._id;
    await Promise.all([
      StudentActivity.create({ user: req.user._id, type: 'assignment_submitted', experiment: rec.experiment, assignment: assignment._id }),
      Notification.create({ user: assignment.teacher, type: 'submission', title: 'New submission', message: `${req.user.name} submitted a practical record`, assignment: assignment._id }),
    ]);
  }
  await rec.save();
  res.json({ success: true, record: view(await rec.populate('experiment', 'slug')), assignmentSubmitted: !!assignment });
});

exports.downloaded = asyncHandler(async (req, res) => {
  const rec = await PracticalRecord.findOne({ _id: req.params.id, user: req.user._id });
  if (!rec) throw ApiError.notFound('Practical record not found');
  await StudentActivity.create({ user: req.user._id, type: 'record_downloaded', experiment: rec.experiment });
  res.json({ success: true });
});
