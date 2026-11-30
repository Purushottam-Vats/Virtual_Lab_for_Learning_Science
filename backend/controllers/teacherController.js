const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const escapeRegex = require('../utils/escapeRegex');
const { User, Assignment, ExperimentProgress, StudentActivity, Experiment, PracticalRecord } = require('../models');
const { summary } = require('../utils/experimentView');
const { shape } = require('../utils/assignmentView');
const { localizeContent } = require('../utils/localize');

const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

// GET /api/teacher/students - class list with progress figures
exports.students = asyncHandler(async (req, res) => {
  const { grade, section, q, page, limit } = req.query;
  const filter = { role: 'student', isActive: true };
  if (grade) filter.grade = grade;
  if (section) filter.section = section;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [total, students, totalExperiments] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).sort({ grade: 1, section: 1, name: 1 }).skip((page - 1) * limit).limit(limit),
    Experiment.countDocuments({ isPublished: true }),
  ]);
  const ids = students.map((s) => s._id);
  const [assignments, progress] = await Promise.all([
    Assignment.find({ teacher: req.user._id, student: { $in: ids } }).select('student status'),
    ExperimentProgress.find({ user: { $in: ids } }).select('user status lastAccessedAt'),
  ]);

  const rows = students.map((s) => {
    const mine = assignments.filter((a) => String(a.student) === String(s._id));
    const theirs = progress.filter((p) => String(p.user) === String(s._id));
    const last = theirs.reduce((m, p) => (p.lastAccessedAt > m ? p.lastAccessedAt : m), s.lastLoginAt || new Date(0));
    const experimentsCompleted = theirs.filter((p) => p.status === 'completed').length;
    return {
      ...s.toJSON(),
      assigned: mine.length,
      assignmentsCompleted: mine.filter((a) => ['submitted', 'reviewed'].includes(a.status)).length,
      pendingAssignments: mine.filter((a) => ['assigned', 'in_progress'].includes(a.status)).length,
      experimentsCompleted,
      learningProgress: pct(experimentsCompleted, totalExperiments),
      lastActiveAt: last.getTime() > 0 ? last : null,
    };
  });
  res.json({ success: true, students: rows, totalExperiments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

// GET /api/teacher/students/:id - one student's assignments, experiment progress (with observations) and activity
exports.studentDetail = asyncHandler(async (req, res) => {
  const { lang } = req.query;
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) throw ApiError.notFound('Student not found');

  const [assignments, progress, activities, records] = await Promise.all([
    Assignment.find({ teacher: req.user._id, student: student._id })
      .sort({ dueDate: 1 })
      .populate('experiment', 'slug topic difficulty simulationKey subject content')
      .populate('subject', 'key name color'),
    ExperimentProgress.find({ user: student._id })
      .sort({ lastAccessedAt: -1 })
      .populate({ path: 'experiment', populate: { path: 'subject', select: 'key name color icon' } }),
    StudentActivity.find({ user: student._id }).sort({ createdAt: -1 }).limit(15).populate('experiment', 'slug content'),
    PracticalRecord.find({ user: student._id, status: { $in: ['submitted', 'reviewed'] } }).sort({ submittedAt: -1 }),
  ]);

  res.json({
    success: true,
    student,
    records: records.map((r) => ({ id: String(r._id), title: r.title, status: r.status, submittedAt: r.submittedAt, marks: r.teacherReview && r.teacherReview.marks })),
    assignments: assignments.map((a) => shape(a, lang)),
    progress: progress.filter((p) => p.experiment).map((p) => {
      const { experiment, ...rest } = p.toJSON();
      return { ...rest, experiment: summary(p.experiment, lang) };
    }),
    activities: activities.map((a) => ({
      id: String(a._id), type: a.type, createdAt: a.createdAt,
      experiment: a.experiment ? { slug: a.experiment.slug, title: localizeContent(a.experiment.content, lang).title } : null,
    })),
  });
});
