const { connect, disconnect, api, bearer } = require('./helpers');
const { runSeed } = require('../seed');
const { Experiment, ExperimentProgress, StudentActivity, Assignment } = require('../models');

const tok = {};
let ohm, pend;
const login = async (email, password) => (await api().post('/api/auth/login').send({ email, password })).body;

beforeAll(async () => {
  await connect();
  await runSeed({ reset: true, quiet: true });
  tok.s1 = (await login('student1@example.com', 'Student@123')).token;
  tok.s3 = (await login('student3@example.com', 'Student@123')).token;
  tok.t1 = (await login('teacher1@example.com', 'Teacher@123')).token;
  ohm = await Experiment.findOne({ slug: 'ohms-law' });
  pend = await Experiment.findOne({ slug: 'simple-pendulum' });
});
afterAll(disconnect);

const obs = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({
  label: `Current at V = ${i + 1} V, R = 10 ohm`, value: String((i + 1) / 10), unit: 'A', data: { V: i + 1, R: 10, I: (i + 1) / 10 }, ...extra,
}));
const put = (who, exp, body) => api().put(`/api/progress/${exp._id}`).set(bearer(tok[who])).send(body);
const complete = (who, exp, body = {}) => api().post(`/api/progress/${exp._id}/complete`).set(bearer(tok[who])).send(body);

describe('GET /api/experiments/:slug', () => {
  test('tells the frontend how many observations are needed', async () => {
    const res = await api().get('/api/experiments/ohms-law').set(bearer(tok.s1));
    expect(res.body.experiment.minObservations).toBe(3);
  });
});

describe('PUT /api/progress/:experimentId (autosave)', () => {
  test('is student-only and validates the id', async () => {
    expect((await put('t1', ohm, { observations: [] })).status).toBe(403);
    expect((await api().put('/api/progress/xyz').set(bearer(tok.s1)).send({})).status).toBe(400);
    expect((await api().put(`/api/progress/${ohm._id}`).send({})).status).toBe(401);
    expect((await api().put('/api/progress/64b7f0c2a1b2c3d4e5f60718').set(bearer(tok.s1)).send({})).status).toBe(404);
  });

  test('saves observations, calculations, result and steps; GET returns them', async () => {
    const res = await put('s1', pend, {
      observations: [{ label: 'Time period at L = 1.00 m', value: '2.007', unit: 's', data: { L: 1, T: 2.007 } }],
      calculations: [{ label: 'g', expression: '4π² / slope', value: '9.81 m/s²' }],
      result: 'g is about 9.8', parameters: { stepsDone: [0, 1] }, timeSpentSeconds: 90,
    });
    expect(res.status).toBe(200);
    expect(res.body.progress).toMatchObject({ status: 'in_progress', result: 'g is about 9.8', timeSpentSeconds: 90, parameters: { stepsDone: [0, 1] } });
    expect(res.body.progress.observations[0]).toMatchObject({ label: 'Time period at L = 1.00 m', data: { L: 1, T: 2.007 } });

    const got = await api().get(`/api/progress/${pend._id}`).set(bearer(tok.s1));
    expect(got.body.progress.observations).toHaveLength(1);
    expect(got.body.progress.calculations[0].value).toBe('9.81 m/s²');
  });

  test('starting via save moves the matching assignment to in_progress and logs one activity', async () => {
    // student1 has "ohms-law" assigned
    expect((await Assignment.findOne({ student: (await login('student1@example.com', 'Student@123')).user.id, experiment: ohm._id })).status).toBe('assigned');
    await put('s1', ohm, { observations: obs(1) });
    const a = await Assignment.findOne({ experiment: ohm._id, status: 'in_progress' });
    expect(a).toBeTruthy();
    expect(await StudentActivity.countDocuments({ type: 'experiment_started', experiment: ohm._id })).toBeGreaterThanOrEqual(1);
  });

  test('replaces the observation list (last write wins) and merges parameters', async () => {
    await put('s1', ohm, { observations: obs(4), parameters: { stepsDone: [0] } });
    const res = await put('s1', ohm, { observations: obs(2) });
    expect(res.body.progress.observations).toHaveLength(2);
    expect(res.body.progress.parameters.stepsDone).toEqual([0]); // untouched by a save without parameters
  });

  test('cannot be used to complete an experiment or forge scores', async () => {
    const res = await put('s1', ohm, { observations: obs(5), status: 'completed', quizScore: 100, completedAt: '2020-01-01', user: '64b7f0c2a1b2c3d4e5f60718' });
    expect(res.status).toBe(200);
    expect(res.body.progress.status).toBe('in_progress');
    expect(res.body.progress.quizScore).toBeUndefined();
    expect(res.body.progress.completedAt).toBeUndefined();
  });

  test('timeSpentSeconds never goes backwards', async () => {
    await put('s1', ohm, { timeSpentSeconds: 500 });
    const res = await put('s1', ohm, { timeSpentSeconds: 100 });
    expect(res.body.progress.timeSpentSeconds).toBe(500);
  });

  test.each([
    ['too many observations', { observations: obs(61) }],
    ['empty label', { observations: [{ label: '', value: '1' }] }],
    ['oversized value', { observations: [{ label: 'x', value: 'y'.repeat(201) }] }],
    ['nested data object', { observations: [{ label: 'x', value: '1', data: { a: { b: 1 } } }] }],
    ['too many data fields', { observations: [{ label: 'x', value: '1', data: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`k${i}`, i])) }] }],
    ['result too long', { result: 'r'.repeat(2001) }],
    ['bad stepsDone', { parameters: { stepsDone: ['a'] } }],
    ['negative time', { timeSpentSeconds: -5 }],
  ])('rejects %s with 400', async (_l, body) => {
    expect((await put('s1', ohm, body)).status).toBe(400);
  });

  test('observation_saved activity is throttled (autosave must not flood the feed)', async () => {
    const before = await StudentActivity.countDocuments({ type: 'observation_saved', experiment: pend._id });
    for (let n = 2; n <= 6; n++) await put('s3', pend, { observations: obs(n) });
    const after = await StudentActivity.countDocuments({ type: 'observation_saved', experiment: pend._id });
    expect(after - before).toBe(1);
  });

  test('students cannot read each other\'s saved work', async () => {
    await put('s1', ohm, { observations: obs(3) });
    const other = await api().get(`/api/progress/${ohm._id}`).set(bearer(tok.s3));
    expect(other.body.progress === null || other.body.progress.observations.length === 0).toBe(true);
  });
});

describe('POST /api/progress/:experimentId/complete', () => {
  const photo = () => Experiment.findOne({ slug: 'photosynthesis' });

  test('requires the experiment to have been started', async () => {
    const e = await Experiment.findOne({ slug: 'laws-of-reflection' });
    expect((await complete('s3', e)).status).toBe(409);
  });

  test('requires at least 3 observations', async () => {
    const e = await photo();
    await put('s3', e, { observations: obs(2) });
    const res = await complete('s3', e);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/at least 3 observations.*you have 2/);
  });

  test('completes with a quiz score, logs activities, and updates the dashboard', async () => {
    const e = await photo();
    const before = (await api().get('/api/dashboard/student').set(bearer(tok.s3))).body.stats;
    await put('s3', e, { observations: obs(3) });
    const res = await complete('s3', e, { quizScore: 67 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ firstCompletion: true, progress: { status: 'completed', quizScore: 67 } });
    expect(res.body.progress.completedAt).toBeTruthy();
    expect(await StudentActivity.countDocuments({ type: 'experiment_completed', experiment: e._id })).toBeGreaterThanOrEqual(1);
    expect(await StudentActivity.countDocuments({ type: 'quiz_attempted', experiment: e._id })).toBe(1);

    const after = (await api().get('/api/dashboard/student').set(bearer(tok.s3))).body.stats;
    expect(after.completed).toBe(before.completed + 1);
    expect(after.learningProgress).toBeGreaterThan(before.learningProgress);
  });

  test('is idempotent: keeps the first completion time, allows a better quiz score, never re-logs completion', async () => {
    const e = await photo();
    const first = (await api().get(`/api/progress/${e._id}`).set(bearer(tok.s3))).body.progress;
    const again = await complete('s3', e, { quizScore: 100 });
    expect(again.body.firstCompletion).toBe(false);
    expect(again.body.progress.quizScore).toBe(100);
    expect(new Date(again.body.progress.completedAt).getTime()).toBe(new Date(first.completedAt).getTime());
    expect(await StudentActivity.countDocuments({ type: 'experiment_completed', experiment: e._id, user: first.user })).toBe(1);
  });

  test('a completed experiment stays completed after more autosaves', async () => {
    const e = await photo();
    const res = await put('s3', e, { observations: obs(4), result: 'updated' });
    expect(res.body.progress.status).toBe('completed');
  });

  test.each([[-1], [101], [50.5], ['90']])('rejects quizScore %p', async (quizScore) => {
    expect((await complete('s3', await photo(), { quizScore })).status).toBe(400);
  });

  test('is student-only', async () => {
    expect((await complete('t1', await photo())).status).toBe(403);
  });
});

describe('teacher visibility of the student\'s work', () => {
  test('observations, result and quiz score appear on the teacher\'s student page', async () => {
    const s3 = await login('student3@example.com', 'Student@123');
    const res = await api().get(`/api/teacher/students/${s3.user.id}`).set(bearer(tok.t1));
    const p = res.body.progress.find((x) => x.experiment.slug === 'photosynthesis');
    expect(p).toMatchObject({ status: 'completed', quizScore: 100, result: 'updated' });
    expect(p.observations.length).toBe(4);
    expect(p.observations[0].data).toBeDefined();
  });
});
