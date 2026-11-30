const { connect, disconnect, api, bearer } = require('./helpers');
const { runSeed } = require('../seed');
const { Experiment, ExperimentProgress, Assignment, StudentActivity, Notification } = require('../models');

const tokens = {};
async function login(email, password) {
  const res = await api().post('/api/auth/login').send({ email, password });
  return { token: res.body.token, user: res.body.user };
}

beforeAll(async () => {
  await connect();
  await runSeed({ reset: true, quiet: true });
  tokens.t1 = await login('teacher1@example.com', 'Teacher@123');
  tokens.t2 = await login('teacher2@example.com', 'Teacher@123');
  for (const n of [1, 2, 6]) tokens[`s${n}`] = await login(`student${n}@example.com`, 'Student@123');
});
afterAll(disconnect);

const get = (who, path) => api().get(path).set(bearer(tokens[who].token));
const post = (who, path, body) => api().post(path).set(bearer(tokens[who].token)).send(body);

describe('GET /api/dashboard/student', () => {
  test('is student-only', async () => {
    expect((await get('t1', '/api/dashboard/student')).status).toBe(403);
    expect((await api().get('/api/dashboard/student')).status).toBe(401);
  });

  test('returns correct stats for a student with one completed experiment (student1)', async () => {
    const res = await get('s1', '/api/dashboard/student');
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({
      totalExperiments: 9, completed: 1, inProgress: 0, pendingAssignments: 1, overdueAssignments: 0, learningProgress: 11,
    });
    expect(res.body.upcoming).toHaveLength(1);
    expect(res.body.upcoming[0].experiment.slug).toBe('ohms-law');
  });

  test('subject-wise progress adds up', async () => {
    const res = await get('s1', '/api/dashboard/student');
    const sp = res.body.subjectProgress;
    expect(sp.map((s) => s.key)).toEqual(['physics', 'chemistry', 'biology']);
    expect(sp.every((s) => s.total === 3)).toBe(true);
    expect(sp.find((s) => s.key === 'biology')).toMatchObject({ completed: 1, percent: 33 });
    expect(sp.reduce((n, s) => n + s.completed, 0)).toBe(res.body.stats.completed);
  });

  test('recent experiments are ordered by last access; recommendations exclude started/completed ones', async () => {
    const res = await get('s2', '/api/dashboard/student');
    expect(res.body.stats).toMatchObject({ completed: 1, inProgress: 1 });
    expect(res.body.recent.map((r) => r.slug).sort()).toEqual(['ohms-law', 'plant-cell-structure']);
    const rec = res.body.recommended.map((r) => r.slug);
    expect(rec).toHaveLength(3);
    expect(rec).not.toContain('ohms-law');
    expect(rec).not.toContain('plant-cell-structure');
  });

  test('an assigned, not-started experiment is recommended first with reason "assigned"', async () => {
    const res = await get('s6', '/api/dashboard/student'); // student6 has the pendulum assigned
    expect(res.body.recommended[0]).toMatchObject({ slug: 'simple-pendulum', reason: 'assigned' });
  });

  test('titles follow the requested language', async () => {
    const res = await get('s1', '/api/dashboard/student?lang=kn');
    expect(res.body.subjectProgress[0].name).toBe('ಭೌತಶಾಸ್ತ್ರ');
    expect(res.body.upcoming[0].experiment.title).toBe('ಓಮ್ ನಿಯಮ');
  });
});

describe('GET /api/dashboard/teacher', () => {
  test('is teacher-only', async () => {
    expect((await get('s1', '/api/dashboard/teacher')).status).toBe(403);
  });

  test('returns this teacher\'s figures (teacher1 has 7 assignments)', async () => {
    const res = await get('t1', '/api/dashboard/teacher');
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({
      totalStudents: 8, totalExperiments: 9, assigned: 7, completed: 2, pendingSubmissions: 5, awaitingReview: 1, reviewed: 1, overdue: 1,
    });
  });

  test('teachers do not see each other\'s assignments (teacher2 has 3)', async () => {
    const res = await get('t2', '/api/dashboard/teacher');
    expect(res.body.stats).toMatchObject({ assigned: 3, completed: 1, awaitingReview: 1 });
  });

  test('student-wise and subject-wise progress', async () => {
    const res = await get('t1', '/api/dashboard/teacher');
    const ananya = res.body.studentProgress.find((s) => s.name === 'Ananya R');
    expect(ananya).toMatchObject({ assigned: 2, completed: 1, percent: 50 });
    const bio = res.body.subjectProgress.find((s) => s.key === 'biology');
    expect(bio).toMatchObject({ assigned: 2, completed: 2, percent: 100 });
  });

  test('lists pending reviews and recent student activity', async () => {
    const res = await get('t1', '/api/dashboard/teacher');
    expect(res.body.pendingReviews).toHaveLength(1);
    expect(res.body.pendingReviews[0]).toMatchObject({ student: { name: 'Ananya R' }, experiment: { slug: 'plant-cell-structure' } });
    expect(res.body.recentActivities.length).toBeGreaterThan(0);
    expect(res.body.recentActivities.every((a) => a.student.name)).toBe(true);
  });
});

describe('progress tracking', () => {
  test('is student-only and validates the id', async () => {
    expect((await post('t1', '/api/progress/64b7f0c2a1b2c3d4e5f60718/start', {})).status).toBe(403);
    expect((await post('s1', '/api/progress/not-an-id/start', {})).status).toBe(400);
    expect((await post('s1', '/api/progress/64b7f0c2a1b2c3d4e5f60718/start', {})).status).toBe(404);
  });

  test('starting an experiment is idempotent, logs one activity and moves the assignment to in_progress', async () => {
    const exp = await Experiment.findOne({ slug: 'simple-pendulum' });
    const before = await StudentActivity.countDocuments({ type: 'experiment_started', experiment: exp._id });

    const first = await post('s6', `/api/progress/${exp._id}/start`, {});
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ firstStart: true, progress: { status: 'in_progress' } });

    const again = await post('s6', `/api/progress/${exp._id}/start`, {});
    expect(again.body.firstStart).toBe(false);
    expect(await ExperimentProgress.countDocuments({ user: tokens.s6.user.id, experiment: exp._id })).toBe(1);
    expect(await StudentActivity.countDocuments({ type: 'experiment_started', experiment: exp._id })).toBe(before + 1);

    const a = await Assignment.findOne({ student: tokens.s6.user.id, experiment: exp._id });
    expect(a.status).toBe('in_progress');

    const list = await get('s6', '/api/progress');
    expect(list.body.progress.some((p) => p.experiment.slug === 'simple-pendulum')).toBe(true);
  });

  test('re-opening a completed experiment does not reset it', async () => {
    const cell = await Experiment.findOne({ slug: 'plant-cell-structure' });
    const res = await post('s2', `/api/progress/${cell._id}/start`, {});
    expect(res.body.progress.status).toBe('completed');
    expect(res.body.firstStart).toBe(false);
  });

  test('a student only ever sees their own progress', async () => {
    const mine = await get('s1', '/api/progress');
    expect(mine.body.progress.every((p) => String(p.user) === tokens.s1.user.id)).toBe(true);
  });
});

describe('notifications', () => {
  test('a user lists only their own notifications and can mark them read', async () => {
    const list = await get('s1', '/api/notifications');
    expect(list.body.unreadCount).toBeGreaterThan(0);
    expect(list.body.notifications.every((n) => String(n.user) === tokens.s1.user.id)).toBe(true);

    const id = list.body.notifications[0].id;
    expect((await api().patch(`/api/notifications/${id}/read`).set(bearer(tokens.s1.token))).body.notification.read).toBe(true);
    expect((await api().patch(`/api/notifications/${id}/read`).set(bearer(tokens.s2.token))).status).toBe(404); // not theirs
    expect((await api().patch(`/api/notifications/${id}/read`).set(bearer(tokens.s1.token))).status).toBe(200);
  });

  test('read-all clears the unread counter for the caller only', async () => {
    await post('s1', '/api/notifications/read-all', {});
    expect((await get('s1', '/api/notifications')).body.unreadCount).toBe(0);
    expect(await Notification.countDocuments({ read: false })).toBeGreaterThan(0); // others untouched
  });
});

describe('teacher: student monitoring', () => {
  test('is teacher-only', async () => {
    expect((await get('s1', '/api/teacher/students')).status).toBe(403);
    expect((await get('s1', `/api/teacher/students/${tokens.s2.user.id}`)).status).toBe(403);
  });

  test('lists students with assignment and learning-progress figures', async () => {
    const res = await get('t1', '/api/teacher/students?grade=9&section=A');
    expect(res.body.students.map((s) => s.name).sort()).toEqual(['Ananya R', 'Kiran Kumar']);
    const kiran = res.body.students.find((s) => s.name === 'Kiran Kumar');
    expect(kiran).toMatchObject({ assigned: 2, assignmentsCompleted: 1, pendingAssignments: 1, experimentsCompleted: 1, learningProgress: 11 });
    expect(kiran.passwordHash).toBeUndefined();
    expect(res.body.totalExperiments).toBe(9);
  });

  test('student detail shows only this teacher\'s assignments plus progress and activity', async () => {
    const res = await get('t1', `/api/teacher/students/${tokens.s2.user.id}`);
    expect(res.status).toBe(200);
    expect(res.body.student.name).toBe('Kiran Kumar');
    expect(res.body.assignments).toHaveLength(2);
    expect(res.body.progress.length).toBeGreaterThanOrEqual(2);
    expect(res.body.progress[0].experiment.title).toBeTruthy();

    const other = await get('t2', `/api/teacher/students/${tokens.s2.user.id}`);
    expect(other.body.assignments).toHaveLength(0); // teacher2 assigned nothing to student2
  });

  test('unknown or non-student ids give 404/400', async () => {
    expect((await get('t1', `/api/teacher/students/${tokens.t2.user.id}`)).status).toBe(404);
    expect((await get('t1', '/api/teacher/students/xyz')).status).toBe(400);
  });
});
