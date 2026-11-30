const asyncHandler = require('../utils/asyncHandler');
const { User, Subject, Experiment, Assignment, ExperimentProgress, StudentActivity, Notification } = require('../models');
const { summary } = require('../utils/experimentView');
const { localizeContent, localizeMap } = require('../utils/localize');

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2 };
const PENDING = ['assigned', 'in_progress'];
const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

// ---------------- student ----------------
exports.student = asyncHandler(async (req, res) => {
  const { lang } = req.query;
  const userId = req.user._id;

  const [subjects, experiments, allProgress, assignments, unread] = await Promise.all([
    Subject.find().sort({ order: 1 }),
    Experiment.find({ isPublished: true }).sort({ subject: 1, order: 1 }).populate('subject', 'key name color icon'),
    ExperimentProgress.find({ user: userId }),
    Assignment.find({ student: userId, status: { $in: PENDING } }).sort({ dueDate: 1 }).populate('teacher', 'name'),
    Notification.countDocuments({ user: userId, read: false }),
  ]);

  const expById = new Map(experiments.map((e) => [String(e._id), e]));
  const progress = allProgress.filter((p) => expById.has(String(p.experiment))); // ignore unpublished experiments
  const progressByExp = new Map(progress.map((p) => [String(p.experiment), p]));
  const completed = progress.filter((p) => p.status === 'completed');
  const inProgress = progress.filter((p) => p.status === 'in_progress');

  const subjectProgress = subjects.map((s) => {
    const inSubject = experiments.filter((e) => String(e.subject._id) === String(s._id));
    const done = inSubject.filter((e) => (progressByExp.get(String(e._id)) || {}).status === 'completed').length;
    const started = inSubject.filter((e) => (progressByExp.get(String(e._id)) || {}).status === 'in_progress').length;
    return {
      id: String(s._id), key: s.key, name: localizeMap(s.name, lang), description: localizeMap(s.description, lang),
      icon: s.icon, color: s.color, total: inSubject.length, completed: done, inProgress: started, percent: pct(done, inSubject.length),
    };
  });

  const recent = [...progress]
    .sort((a, b) => b.lastAccessedAt - a.lastAccessedAt)
    .slice(0, 4)
    .map((p) => ({ ...summary(expById.get(String(p.experiment)), lang), status: p.status, quizScore: p.quizScore, lastAccessedAt: p.lastAccessedAt }));

  const upcoming = assignments.slice(0, 5).map((a) => {
    const e = expById.get(String(a.experiment));
    return {
      id: String(a._id), status: a.status, dueDate: a.dueDate, teacherName: a.teacher && a.teacher.name,
      isOverdue: a.dueDate.getTime() < Date.now(),
      experiment: e ? { id: String(e._id), slug: e.slug, title: localizeContent(e.content, lang).title, subject: e.subject.key } : null,
    };
  });

  // Recommendations: assigned-but-not-started first, then easier experiments in the student's least-completed subjects.
  const assignedExp = new Set(assignments.map((a) => String(a.experiment)));
  const doneBySubject = Object.fromEntries(subjectProgress.map((s) => [s.key, s.completed]));
  const recommended = experiments
    .filter((e) => !progressByExp.has(String(e._id)) || progressByExp.get(String(e._id)).status === 'not_started')
    .map((e) => {
      const assigned = assignedExp.has(String(e._id));
      return { e, assigned, score: [assigned ? 0 : 1, DIFFICULTY_RANK[e.difficulty], doneBySubject[e.subject.key], e.order] };
    })
    .sort((a, b) => { for (let i = 0; i < 4; i++) if (a.score[i] !== b.score[i]) return a.score[i] - b.score[i]; return 0; })
    .slice(0, 3)
    .map(({ e, assigned }) => ({ ...summary(e, lang), reason: assigned ? 'assigned' : e.difficulty === 'beginner' ? 'beginner' : 'next' }));

  res.json({
    success: true,
    stats: {
      totalExperiments: experiments.length,
      completed: completed.length,
      inProgress: inProgress.length,
      pendingAssignments: assignments.length,
      overdueAssignments: assignments.filter((a) => a.dueDate.getTime() < Date.now()).length,
      learningProgress: pct(completed.length, experiments.length),
      unreadNotifications: unread,
    },
    subjectProgress,
    recent,
    upcoming,
    recommended,
  });
});

// ---------------- teacher ----------------
exports.teacher = asyncHandler(async (req, res) => {
  const { lang } = req.query;
  const [studentCount, experimentCount, assignments, activities] = await Promise.all([
    User.countDocuments({ role: 'student', isActive: true }),
    Experiment.countDocuments({ isPublished: true }),
    Assignment.find({ teacher: req.user._id })
      .populate('student', 'name grade section')
      .populate('subject', 'key name color')
      .populate('experiment', 'slug content'),
    StudentActivity.find().sort({ createdAt: -1 }).limit(15).populate('user', 'name role').populate('experiment', 'slug content'),
  ]);

  const count = (...st) => assignments.filter((a) => st.includes(a.status)).length;
  const done = (a) => ['submitted', 'reviewed'].includes(a.status);

  const byStudent = new Map();
  const bySubject = new Map();
  for (const a of assignments) {
    if (a.student) {
      const s = byStudent.get(String(a.student._id)) || { id: String(a.student._id), name: a.student.name, grade: a.student.grade, section: a.student.section, assigned: 0, completed: 0 };
      s.assigned += 1;
      if (done(a)) s.completed += 1;
      byStudent.set(s.id, s);
    }
    if (a.subject) {
      const s = bySubject.get(a.subject.key) || { key: a.subject.key, name: localizeMap(a.subject.name, lang), color: a.subject.color, assigned: 0, completed: 0 };
      s.assigned += 1;
      if (done(a)) s.completed += 1;
      bySubject.set(s.key, s);
    }
  }
  const withPct = (x) => ({ ...x, percent: pct(x.completed, x.assigned) });

  const pendingReviews = assignments
    .filter((a) => a.status === 'submitted')
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .slice(0, 5)
    .map((a) => ({
      id: String(a._id), submittedAt: a.submittedAt,
      student: a.student && { id: String(a.student._id), name: a.student.name, grade: a.student.grade, section: a.student.section },
      experiment: a.experiment && { slug: a.experiment.slug, title: localizeContent(a.experiment.content, lang).title },
    }));

  res.json({
    success: true,
    stats: {
      totalStudents: studentCount,
      totalExperiments: experimentCount,
      assigned: assignments.length,
      completed: count('submitted', 'reviewed'),
      pendingSubmissions: count('assigned', 'in_progress'),
      awaitingReview: count('submitted'),
      reviewed: count('reviewed'),
      overdue: assignments.filter((a) => PENDING.includes(a.status) && a.dueDate.getTime() < Date.now()).length,
    },
    studentProgress: [...byStudent.values()].map(withPct).sort((a, b) => a.name.localeCompare(b.name)),
    subjectProgress: [...bySubject.values()].map(withPct),
    pendingReviews,
    recentActivities: activities
      .filter((a) => a.user && a.user.role === 'student')
      .map((a) => ({
        id: String(a._id), type: a.type, createdAt: a.createdAt,
        student: { id: String(a.user._id), name: a.user.name },
        experiment: a.experiment ? { slug: a.experiment.slug, title: localizeContent(a.experiment.content, lang).title } : null,
      })),
  });
});
