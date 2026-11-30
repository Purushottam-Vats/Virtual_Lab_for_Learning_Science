// POST /api/sync - the offline sync endpoint (real Express app, real MongoDB-compatible database).
const { randomUUID } = require('crypto');
const { connect, disconnect, api, bearer, registerUser } = require('./helpers');
const { runSeed } = require('../seed');
const { Experiment, ExperimentProgress, PracticalRecord, StudentActivity, SyncOp } = require('../models');

let ohm, pend, refl;
beforeAll(async () => {
  await connect();
  await runSeed({ reset: true, quiet: true });
  [ohm, pend, refl] = await Promise.all(['ohms-law', 'simple-pendulum', 'laws-of-reflection'].map((slug) => Experiment.findOne({ slug })));
});
afterAll(disconnect);

const op = (type, exp, payload = {}, extra = {}) => ({ opId: randomUUID(), type, experimentId: String(exp._id), payload, clientUpdatedAt: new Date().toISOString(), ...extra });
const sync = (token, ops) => api().post('/api/sync').set(bearer(token)).send({ ops });
const obs = (n, from = 1) => Array.from({ length: n }, (_, i) => ({ label: `Reading ${from + i}`, value: String(from + i), unit: 'V', data: { n: from + i }, recordedAt: new Date(Date.UTC(2026, 10, 29, 9, from + i)).toISOString() }));
const rows3 = [1, 2, 3].map((n) => ({ label: `Reading ${n}`, value: String(n), unit: 'V' }));
const minutes = (m) => new Date(Date.now() + m * 60000).toISOString();

describe('access and validation of the envelope', () => {
  test('needs a login, a student, and 1 to 50 operations', async () => {
    const s = await registerUser();
    const t = await registerUser({ role: 'teacher' });
    expect((await api().post('/api/sync').send({ ops: [op('progress.save', ohm)] })).status).toBe(401);
    expect((await sync(t.token, [op('progress.save', ohm)])).status).toBe(403);
    expect((await sync(s.token, [])).status).toBe(400);
    expect((await sync(s.token, Array.from({ length: 51 }, () => op('progress.save', ohm)))).status).toBe(400);
    expect((await api().post('/api/sync').set(bearer(s.token)).send({ ops: [{ opId: 'x', type: 'progress.save', experimentId: 'nope' }] })).status).toBe(400);
  });
});

describe('progress.save and progress.complete', () => {
  test('creates the progress, returns the merged document with a version, and keeps the order of operations', async () => {
    const s = await registerUser();
    const res = await sync(s.token, [
      op('progress.save', ohm, { observations: obs(3), calculations: [{ label: 'R', expression: 'V/I', value: '10 ohm' }], result: 'R is 10 ohm', parameters: { stepsDone: [0, 1] }, timeSpentSeconds: 120 }, { baseVersion: 0 }),
      op('progress.complete', ohm, { quizScore: 80 }),
    ]);
    expect(res.status).toBe(200);
    const [saved, done] = res.body.results;
    expect(saved.status).toBe('applied');
    expect(saved.progress).toMatchObject({ status: 'in_progress', result: 'R is 10 ohm', timeSpentSeconds: 120, parameters: { stepsDone: [0, 1] } });
    expect(saved.progress.observations).toHaveLength(3);
    expect(saved.progress.version).toBeGreaterThan(0);
    expect(done.status).toBe('applied');
    expect(done.firstCompletion).toBe(true);
    expect(done.progress).toMatchObject({ status: 'completed', quizScore: 80 });
    expect(done.progress.version).toBeGreaterThan(saved.progress.version);
  });

  test('is idempotent: sending the same operation again applies nothing twice', async () => {
    const s = await registerUser();
    const save = op('progress.save', pend, { observations: obs(2) });
    const complete = op('progress.complete', pend, {});
    const first = await sync(s.token, [save]);
    expect(first.body.results[0].status).toBe('applied');
    const userId = s.user.id;
    const acts = await StudentActivity.countDocuments({ user: userId, type: 'observation_saved' });
    const again = await sync(s.token, [save, op('progress.save', pend, { observations: obs(3) })]);
    expect(again.body.results[0]).toMatchObject({ status: 'duplicate', replayed: true });
    expect(again.body.results[0].progress.observations).toHaveLength(2); // the CURRENT copy is returned, not a stored snapshot
    expect(await StudentActivity.countDocuments({ user: userId, type: 'observation_saved' })).toBe(acts); // throttled, no extra activity from the replay
    expect(await ExperimentProgress.countDocuments({ user: userId, experiment: pend._id })).toBe(1);
    expect(await SyncOp.countDocuments({ user: userId, opId: save.opId })).toBe(1);

    const c1 = await sync(s.token, [op('progress.save', pend, { observations: obs(3) }), complete]);
    const c2 = await sync(s.token, [complete]);
    expect(c1.body.results[1]).toMatchObject({ status: 'applied', firstCompletion: true });
    expect(c2.body.results[0].status).toBe('duplicate');
    expect(await StudentActivity.countDocuments({ user: userId, type: 'experiment_completed', experiment: pend._id })).toBe(1);
  });

  test('completing without enough observations is rejected for good, and later operations are still processed', async () => {
    const s = await registerUser();
    const res = await sync(s.token, [
      op('progress.save', refl, { observations: obs(1) }),
      op('progress.complete', refl, {}),
      op('progress.save', ohm, { observations: obs(1) }),
    ]);
    const [a, b, c] = res.body.results;
    expect(a.status).toBe('applied');
    expect(b).toMatchObject({ status: 'rejected', code: 'CONFLICT' });
    expect(b.message).toMatch(/at least 3 observations/);
    expect(c.status).toBe('applied');
    const replay = await sync(s.token, [{ ...op('progress.complete', refl, {}), opId: b.opId }]);
    expect(replay.body.results[0].status).toBe('rejected'); // the same answer, nothing re-run
  });

  test('two devices: the version rule decides (exact replaces, concurrent merges, newer text wins, older text is reported)', async () => {
    const s = await registerUser();
    const first = (await sync(s.token, [op('progress.save', ohm, { observations: obs(2), result: 'text from device A' }, { baseVersion: 0, clientUpdatedAt: minutes(-30) })])).body.results[0];
    const v = first.progress.version;

    // Device B saw version v and removed an observation: exact -> its list replaces the server list
    const exact = (await sync(s.token, [op('progress.save', ohm, { observations: obs(1) }, { baseVersion: v, clientUpdatedAt: minutes(-20) })])).body.results[0];
    expect(exact.progress.observations).toHaveLength(1);

    // Device A (still on version v) adds a reading and an OLDER result text: concurrent -> union, server text kept, conflict reported
    const stale = (await sync(s.token, [op('progress.save', ohm, { observations: obs(1, 9), result: 'older text' }, { baseVersion: v, clientUpdatedAt: minutes(-60) })])).body.results[0];
    expect(stale.status).toBe('applied');
    expect(stale.progress.observations.map((o) => o.label).sort()).toEqual(['Reading 1', 'Reading 9']);
    expect(stale.progress.result).toBe('text from device A');
    expect(stale.conflicts).toEqual([{ field: 'result', kind: 'server_newer', clientValue: 'older text' }]);

    // A NEWER text from a stale device wins
    const newer = (await sync(s.token, [op('progress.save', ohm, { result: 'newest text' }, { baseVersion: v, clientUpdatedAt: minutes(-1) })])).body.results[0];
    expect(newer.progress.result).toBe('newest text');
    expect(newer.conflicts).toBeUndefined();
  });

  test('one bad operation is rejected on its own; an unpublished or unknown experiment is rejected; other students are untouched', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const res = await sync(a.token, [
      op('progress.save', ohm, { observations: [{ label: '', value: 'x' }] }),
      op('progress.nonsense', ohm, {}),
      { opId: randomUUID(), type: 'progress.save', experimentId: '64b7f0c2a1b2c3d4e5f60718', payload: {} },
      op('progress.save', pend, { observations: obs(1) }),
    ]);
    expect(res.body.results.map((r) => r.status)).toEqual(['rejected', 'rejected', 'rejected', 'applied']);
    expect(res.body.results.map((r) => r.code)).toEqual(['VALIDATION', 'UNKNOWN_TYPE', 'NOT_FOUND', undefined]);
    expect(await ExperimentProgress.countDocuments({ user: b.user.id })).toBe(0);
  });

  test('the existing PUT /api/progress endpoint also bumps the version', async () => {
    const s = await registerUser();
    const put = await api().put(`/api/progress/${ohm._id}`).set(bearer(s.token)).send({ observations: obs(1) });
    const put2 = await api().put(`/api/progress/${ohm._id}`).set(bearer(s.token)).send({ observations: obs(2) });
    expect(put2.body.progress.version).toBeGreaterThan(put.body.progress.version);
    expect(put.body.progress.version).toBeGreaterThan(0);
  });
});

describe('record.upsert and record.update', () => {
  const upsert = (exp, over = {}, extra = {}) => op('record.upsert', exp, {
    clientId: randomUUID(), title: "Ohm's Law", language: 'en',
    sections: { objective: 'Verify Ohm\'s law', observations: rows3, conclusion: 'I am sure that V is proportional to I.' },
    stamps: { conclusion: Date.now() }, ...over,
  }, extra);

  test('creates a record made offline (student details come from the server) and links nothing twice', async () => {
    const s = await registerUser({ school: 'RNSIT School', grade: '9', section: 'B' });
    const o = upsert(ohm);
    const res = (await sync(s.token, [o])).body.results[0];
    expect(res).toMatchObject({ status: 'applied', created: true });
    expect(res.record).toMatchObject({ title: "Ohm's Law", status: 'draft', experiment: { slug: 'ohms-law' } });
    expect(res.record.studentInfo).toMatchObject({ name: s.user.name, grade: '9' });
    expect(res.record.version).toBeGreaterThan(0);
    expect(await StudentActivity.countDocuments({ user: s.user.id, type: 'record_created' })).toBe(1);

    const again = (await sync(s.token, [o])).body.results[0];
    expect(again).toMatchObject({ status: 'duplicate' });
    const other = (await sync(s.token, [upsert(ohm)])).body.results[0]; // a second device creating "the same" record
    expect(other).toMatchObject({ status: 'applied', created: false });
    expect(await PracticalRecord.countDocuments({ user: s.user.id, experiment: ohm._id })).toBe(1);
  });

  test('record.update merges per section: other sections survive, a newer conclusion wins and the replaced text is returned', async () => {
    const s = await registerUser();
    const made = (await sync(s.token, [upsert(pend, { title: 'Pendulum', stamps: { conclusion: Date.now() - 600000 }, sections: { objective: 'Find g', conclusion: 'first conclusion text' } })])).body.results[0];
    const v = made.record.version;

    const edit = (await sync(s.token, [op('record.update', pend, { sections: { result: 'g is 9.8' }, stamps: { result: Date.now() } }, { baseVersion: v })])).body.results[0];
    expect(edit.record.sections).toMatchObject({ objective: 'Find g', result: 'g is 9.8', conclusion: 'first conclusion text' });

    const stale = (await sync(s.token, [op('record.update', pend, { sections: { conclusion: 'newer conclusion from the phone' }, stamps: { conclusion: Date.now() } }, { baseVersion: v })])).body.results[0];
    expect(stale.record.sections.conclusion).toBe('newer conclusion from the phone');
    expect(stale.conflicts).toEqual([{ section: 'conclusion', kind: 'client_newer', serverValue: 'first conclusion text' }]);

    const older = (await sync(s.token, [op('record.update', pend, { sections: { conclusion: 'ancient text' }, stamps: { conclusion: Date.now() - 3600000 } }, { baseVersion: v })])).body.results[0];
    expect(older.record.sections.conclusion).toBe('newer conclusion from the phone');
    expect(older.conflicts[0]).toMatchObject({ section: 'conclusion', kind: 'server_newer', clientValue: 'ancient text' });
  });

  test('a submitted record is never changed by sync (RECORD_LOCKED) and the server copy is returned', async () => {
    const s = await registerUser();
    await sync(s.token, [op('progress.save', ohm, { observations: obs(3) }), op('progress.complete', ohm, {}), upsert(ohm)]);
    const rec = await PracticalRecord.findOne({ user: s.user.id, experiment: ohm._id });
    const submit = await api().post(`/api/records/${rec._id}/submit`).set(bearer(s.token)).send({ baseVersion: rec.version });
    expect(submit.status).toBe(200);

    const res = (await sync(s.token, [op('record.update', ohm, { sections: { conclusion: 'sneaky offline edit after submit' }, stamps: { conclusion: Date.now() } }, { baseVersion: 0 }), upsert(ohm)])).body.results;
    for (const r of res) expect(r).toMatchObject({ status: 'rejected', code: 'RECORD_LOCKED', record: { status: 'submitted' } });
    expect((await PracticalRecord.findById(rec._id)).sections.conclusion).toBe('I am sure that V is proportional to I.');
  });

  test('record.update for a record that does not exist is rejected (the device must create it first)', async () => {
    const s = await registerUser();
    const res = (await sync(s.token, [op('record.update', refl, { sections: { conclusion: 'orphan' } })])).body.results[0];
    expect(res).toMatchObject({ status: 'rejected', code: 'RECORD_NOT_FOUND' });
  });

  test("one student's operations never touch another student's record", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await sync(a.token, [upsert(ohm)]);
    const res = (await sync(b.token, [op('record.update', ohm, { sections: { conclusion: 'hello from b' }, stamps: { conclusion: Date.now() } })])).body.results[0];
    expect(res.status).toBe('rejected');
    expect((await PracticalRecord.findOne({ user: a.user.id })).sections.conclusion).toBe('I am sure that V is proportional to I.');
  });
});

describe('POST /api/records/:id/submit with baseVersion', () => {
  test('refuses to submit a record that changed on another device (409 RECORD_CHANGED) and submits when the version matches', async () => {
    const s = await registerUser();
    await sync(s.token, [op('progress.save', pend, { observations: obs(3) }), op('progress.complete', pend, {}),
      op('record.upsert', pend, { clientId: randomUUID(), title: 'Pendulum', language: 'en', sections: { observations: [{ label: 'a', value: '1', unit: '' }, { label: 'b', value: '2', unit: '' }, { label: 'c', value: '3', unit: '' }], conclusion: 'A long enough conclusion.' }, stamps: { conclusion: Date.now() } })]);
    const rec = await PracticalRecord.findOne({ user: s.user.id, experiment: pend._id });
    const stale = await api().post(`/api/records/${rec._id}/submit`).set(bearer(s.token)).send({ baseVersion: rec.version - 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('RECORD_CHANGED');
    expect((await PracticalRecord.findById(rec._id)).status).toBe('draft');
    const ok = await api().post(`/api/records/${rec._id}/submit`).set(bearer(s.token)).send({ baseVersion: rec.version });
    expect(ok.status).toBe(200);
    expect(ok.body.record.status).toBe('submitted');
  });
  test('baseVersion is optional (existing clients keep working)', async () => {
    const s = await registerUser();
    await api().put(`/api/progress/${ohm._id}`).set(bearer(s.token)).send({ observations: obs(3) });
    await api().post(`/api/progress/${ohm._id}/complete`).set(bearer(s.token)).send({});
    const gen = await api().post('/api/records/generate').set(bearer(s.token)).send({ experimentId: String(ohm._id) });
    await api().put(`/api/records/${gen.body.record.id}`).set(bearer(s.token)).send({ sections: { conclusion: 'Written in my own words.' } });
    expect((await api().post(`/api/records/${gen.body.record.id}/submit`).set(bearer(s.token))).status).toBe(200);
  });
});
