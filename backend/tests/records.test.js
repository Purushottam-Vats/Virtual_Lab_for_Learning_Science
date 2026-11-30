const { connect, disconnect, api, bearer, submitPracticalRecord } = require('./helpers');
const { runSeed } = require('../seed');
const { Experiment, Assignment, Notification, StudentActivity, PracticalRecord } = require('../models');

const tok = {};
let ohm, pend, plant;
const login = async (email, password) => (await api().post('/api/auth/login').send({ email, password })).body;

beforeAll(async () => {
  await connect();
  await runSeed({ reset: true, quiet: true });
  for (const n of [1, 3, 4, 6]) tok[`s${n}`] = (await login(`student${n}@example.com`, 'Student@123')).token;
  tok.t1 = (await login('teacher1@example.com', 'Teacher@123')).token;
  tok.t2 = (await login('teacher2@example.com', 'Teacher@123')).token;
  [ohm, pend, plant] = await Promise.all(['ohms-law', 'simple-pendulum', 'plant-cell-structure'].map((slug) => Experiment.findOne({ slug })));
});
afterAll(disconnect);

const S = (n) => bearer(tok[`s${n}`]);
const obs = (n) => Array.from({ length: n }, (_, i) => ({ label: `Reading ${i + 1}`, value: String(i), unit: 'V', data: { n: i } }));
const gen = (who, exp, body = {}) => api().post('/api/records/generate').set(S(who)).send({ experimentId: String(exp._id), ...body });
const startWith = (who, exp, n = 3, extra = {}) => api().put(`/api/progress/${exp._id}`).set(S(who)).send({ observations: obs(n), calculations: [{ label: 'R', expression: 'V ÷ I', value: '10 Ω' }], result: 'R is 10 ohm', ...extra });

describe('POST /api/records/generate', () => {
  test('needs a student, a valid experiment and some lab work first', async () => {
    expect((await api().post('/api/records/generate').set(bearer(tok.t1)).send({ experimentId: String(ohm._id) })).status).toBe(403);
    expect((await api().post('/api/records/generate').send({})).status).toBe(401);
    expect((await gen(3, { _id: '64b7f0c2a1b2c3d4e5f60718' })).status).toBe(404);
    expect((await api().post('/api/records/generate').set(S(3)).send({ experimentId: 'bad' })).status).toBe(400);
    const none = await gen(3, pend);
    expect(none.status).toBe(409);
    expect(none.body.message).toMatch(/record at least one observation/);
  });

  test('builds the record from the experiment text and the student\'s lab data', async () => {
    await startWith(3, pend);
    const res = await gen(3, pend, { language: 'en' });
    expect(res.status).toBe(201);
    const r = res.body.record;
    expect(res.body.created).toBe(true);
    expect(r).toMatchObject({ title: 'Simple Pendulum', language: 'en', status: 'draft', studentInfo: { name: 'Divya S', grade: '9', section: 'B' }, experiment: { slug: 'simple-pendulum' } });
    expect(r.sections.equipment).toContain('Stopwatch');
    expect(r.sections.procedure.length).toBeGreaterThan(5);
    expect(r.sections.observations[0]).toEqual({ label: 'Reading 1', value: '0', unit: 'V' }); // machine data is not copied
    expect(r.sections.calculations).toBe('R: V ÷ I = 10 Ω');
    expect(r.sections.result).toBe('R is 10 ohm');
    expect(r.sections.conclusion).toBe('');
    expect(await StudentActivity.countDocuments({ type: 'record_created', experiment: pend._id })).toBe(1);
  });

  test('is idempotent: a second call returns the same record and never overwrites edits', async () => {
    const first = (await gen(3, pend)).body;
    expect(first.created).toBe(false);
    await api().put(`/api/records/${first.record.id}`).set(S(3)).send({ sections: { conclusion: 'My own words about pendulums.' } });
    const again = (await gen(3, pend)).body;
    expect(again.record.id).toBe(first.record.id);
    expect(again.record.sections.conclusion).toBe('My own words about pendulums.');
    expect(await PracticalRecord.countDocuments({ experiment: pend._id })).toBe(1);
  });

  test('uses the requested language, with the translated equipment and steps', async () => {
    await startWith(4, ohm);
    const res = await gen(4, ohm, { language: 'hi' });
    expect(res.body.record.language).toBe('hi');
    expect(res.body.record.title).toBe('ओम का नियम');
    expect(res.body.record.sections.objective).toMatch(/^प्रतिरोध स्थिर रखते हुए/);
    expect(res.body.record.sections.equipment[0]).toBe('बैटरी (परिवर्तनीय वोल्टेज स्रोत)');
    expect(res.body.record.sections.procedure).toHaveLength(7);
  });
});

describe('reading records', () => {
  test('a student lists only their own; others\' ids are not readable', async () => {
    const mine = await api().get('/api/records').set(S(3));
    expect(mine.body.records.map((r) => r.title)).toContain('Simple Pendulum');
    const id = mine.body.records.find((r) => r.title === 'Simple Pendulum').id;
    expect((await api().get(`/api/records/${id}`).set(S(4))).status).toBe(404);
    expect((await api().get(`/api/records/${id}`).set(S(3))).status).toBe(200);
    expect((await api().get('/api/records').set(bearer(tok.t1))).status).toBe(403);
  });

  test('a teacher cannot read a draft, only submitted records', async () => {
    const id = (await api().get('/api/records').set(S(3))).body.records[0].id;
    expect((await api().get(`/api/records/${id}`).set(bearer(tok.t1))).status).toBe(404);
    const seeded = await PracticalRecord.findOne({ status: 'submitted' });
    expect((await api().get(`/api/records/${seeded._id}`).set(bearer(tok.t2))).status).toBe(200);
  });
});

describe('PUT /api/records/:id', () => {
  let id;
  beforeAll(async () => { id = (await gen(3, pend)).body.record.id; });
  const put = (who, body, rid = id) => api().put(`/api/records/${rid}`).set(S(who)).send(body);

  test('edits sections, title, date and language; partial edits leave the rest alone', async () => {
    const res = await put(3, { title: 'Pendulum practical', language: 'en', performedOn: '2026-11-10',
      sections: { objective: 'Edited objective', equipment: ['Bob', 'String'], observations: [{ label: 'L = 1 m', value: '2.01', unit: 's' }], conclusion: 'T depends on length.' } });
    expect(res.status).toBe(200);
    expect(res.body.record).toMatchObject({ title: 'Pendulum practical', sections: { objective: 'Edited objective', equipment: ['Bob', 'String'] } });
    const again = await put(3, { sections: { result: 'New result' } });
    expect(again.body.record.sections.objective).toBe('Edited objective');
    expect(again.body.record.sections.result).toBe('New result');
  });

  test('only the owner can edit; teachers cannot', async () => {
    expect((await put(4, { title: 'hack' })).status).toBe(404);
    expect((await api().put(`/api/records/${id}`).set(bearer(tok.t1)).send({ title: 'x' })).status).toBe(403);
  });

  test.each([
    ['empty title', { title: '' }], ['future date', { performedOn: '2099-01-01' }], ['bad language', { language: 'fr' }],
    ['too many equipment rows', { sections: { equipment: Array(31).fill('x') } }], ['observation without a label', { sections: { observations: [{ label: '', value: '1' }] } }],
    ['oversized conclusion', { sections: { conclusion: 'c'.repeat(3001) } }], ['wrong type', { sections: { procedure: 'not a list' } }],
  ])('rejects %s with 400', async (_l, body) => { expect((await put(3, body)).status).toBe(400); });

  test('cannot forge status, marks or ownership', async () => {
    const res = await put(3, { status: 'reviewed', teacherReview: { marks: 100 }, user: '64b7f0c2a1b2c3d4e5f60718', sections: { result: 'ok' } });
    expect(res.status).toBe(200);
    expect(res.body.record.status).toBe('draft');
    expect(res.body.record.teacherReview?.marks).toBeUndefined();
  });
});

describe('POST /api/records/:id/refresh', () => {
  test('"lab" re-imports lab data without touching the conclusion; "content" re-imports text in another language', async () => {
    const id = (await gen(3, pend)).body.record.id;
    await startWith(3, pend, 5, { result: 'Updated lab result' });
    const lab = await api().post(`/api/records/${id}/refresh`).set(S(3)).send({ source: 'lab' });
    expect(lab.body.record.sections.observations).toHaveLength(5);
    expect(lab.body.record.sections.result).toBe('Updated lab result');
    expect(lab.body.record.sections.conclusion).toBe('T depends on length.');
    const hi = await api().post(`/api/records/${id}/refresh`).set(S(3)).send({ source: 'content', language: 'hi' });
    expect(hi.body.record).toMatchObject({ language: 'hi', title: 'सरल लोलक' });
    expect(hi.body.record.sections.observations).toHaveLength(5);
    expect((await api().post(`/api/records/${id}/refresh`).set(S(3)).send({ source: 'nope' })).status).toBe(400);
  });
});

describe('POST /api/records/:id/submit', () => {
  test('needs a completed experiment, enough observations and a conclusion', async () => {
    await startWith(6, ohm, 3);
    const id = (await gen(6, ohm)).body.record.id;
    const submit = () => api().post(`/api/records/${id}/submit`).set(S(6));
    expect((await submit()).body.message).toMatch(/Mark the experiment as complete/);
    await api().post(`/api/progress/${ohm._id}/complete`).set(S(6)).send({});
    expect((await submit()).body.message).toMatch(/Write your conclusion/);
    await api().put(`/api/records/${id}`).set(S(6)).send({ sections: { conclusion: 'Current rises with voltage.', observations: obs(2) } });
    expect((await submit()).body.message).toMatch(/at least 3 observations/);
    await api().put(`/api/records/${id}`).set(S(6)).send({ sections: { conclusion: 'short', observations: obs(3) } });
    expect((await submit()).body.message).toMatch(/Write your conclusion/);
    await api().put(`/api/records/${id}`).set(S(6)).send({ sections: { conclusion: 'Current rises with voltage.' } });
    const ok = await submit();
    expect(ok.status).toBe(200);
    expect(ok.body.record.status).toBe('submitted');
  });

  test('submitting hands in the assignment, links the record and notifies the teacher', async () => {
    const before = await Assignment.findOne({ student: (await login('student6@example.com', 'Student@123')).user.id, experiment: pend._id });
    expect(before.status).toBe('assigned');
    const { id, assignmentSubmitted } = await submitPracticalRecord(tok.s6, pend);
    expect(assignmentSubmitted).toBe(true);
    const a = await Assignment.findById(before._id);
    expect(String(a.practicalRecord)).toBe(id);
    expect(a.status).toBe('submitted');
    expect(await Notification.countDocuments({ user: a.teacher, type: 'submission', assignment: a._id })).toBe(1);
  });

  test('a submitted record is locked; a record without an assignment can still be submitted', async () => {
    const id = (await api().get('/api/records').set(S(6))).body.records.find((r) => r.status === 'submitted').id;
    expect((await api().put(`/api/records/${id}`).set(S(6)).send({ title: 'changed' })).status).toBe(409);
    expect((await api().post(`/api/records/${id}/refresh`).set(S(6)).send({ source: 'lab' })).status).toBe(409);
    expect((await api().post(`/api/records/${id}/submit`).set(S(6))).status).toBe(409);
    expect((await submitPracticalRecord(tok.s4, plant)).assignmentSubmitted).toBe(false);
  });

  test('a teacher can read the submitted record, and it shows on the student\'s page', async () => {
    const id = (await api().get('/api/records').set(S(6))).body.records.find((r) => r.status === 'submitted').id;
    expect((await api().get(`/api/records/${id}`).set(bearer(tok.t2))).body.record.studentInfo.name).toBe('Suresh N');
    const sid = (await login('student6@example.com', 'Student@123')).user.id;
    const detail = await api().get(`/api/teacher/students/${sid}`).set(bearer(tok.t2));
    expect(detail.body.records.map((r) => r.id)).toContain(id);
  });
});

describe('downloads and uniqueness', () => {
  test('a download is logged, owner only', async () => {
    const id = (await api().get('/api/records').set(S(6))).body.records[0].id;
    expect((await api().post(`/api/records/${id}/downloaded`).set(S(6))).status).toBe(200);
    expect((await api().post(`/api/records/${id}/downloaded`).set(S(4))).status).toBe(404);
  });
  test('the database refuses a second record for the same student and experiment', async () => {
    const r = await PracticalRecord.findOne({ status: 'submitted' });
    await expect(PracticalRecord.create({ user: r.user, experiment: r.experiment, title: 'dup' })).rejects.toThrow(/duplicate|E11000/i);
  });
});
