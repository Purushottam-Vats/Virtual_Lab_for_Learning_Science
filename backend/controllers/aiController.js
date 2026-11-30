const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { Experiment, StudentActivity } = require('../models');
const ai = require('../services/aiService');

exports.status = (_req, res) => res.json({ success: true, configured: ai.isConfigured() });

exports.chat = asyncHandler(async (req, res) => {
  const b = req.body;
  let experiment = null;
  if (b.experiment) {
    experiment = await Experiment.findOne({ slug: b.experiment.toLowerCase(), isPublished: true });
    if (!experiment) throw ApiError.notFound('Experiment not found');
  }
  // Context comes from the database (by slug), not from text supplied by the browser. Only the student's own
  // lab readings are taken from the request, and they are treated as data.
  const reply = await ai.chat({
    lang: b.language, mode: b.mode, message: b.message, history: b.history, experiment,
    observations: b.observations, calculations: b.calculations, role: req.user.role, grade: req.user.grade,
  });
  if (req.user.role === 'student') {
    try {
      // The question text itself is not stored. A logging failure must never stop the student getting their answer.
      await StudentActivity.create({ user: req.user._id, type: 'ai_question', experiment: experiment && experiment._id, meta: { mode: b.mode } });
    } catch { /* ignore */ }
  }
  res.json({ success: true, reply });
});
