// Offline-first behaviour of the repository + sync engine + local database, against a small fake server.
// This is the acceptance scenario in code: with no connection a student opens an experiment, records observations, completes it,
// creates and edits the practical record, "reloads the page"; on reconnect everything is sent exactly once, with no duplicates.
import { labService } from '../../services/labService';
import * as repo from '../../offline/repository';
import { activate, getRuntime, resetOfflineForTests, transport, wipeUser } from '../../offline/runtime';
import { getDb } from '../../offline/db';
import { listOps } from '../../offline/outbox';
import { OfflineStorageError } from '../../offline/db';

const user = { id: 'stu1', name: 'Asha', school: 'RNSIT', grade: '9', section: 'A' };
const exp = { id: 'e1', slug: 'ohms-law', content: { title: "Ohm's Law", objective: 'Verify', introduction: 'Intro', equipment: ['Battery'], steps: ['Connect', 'Measure'] } };
const obs = (n) => Array.from({ length: n }, (_, i) => ({ label: `Reading ${i + 1}`, value: String(i + 1), unit: 'V', recordedAt: new Date(2026, 10, 29, 9, i).toISOString() }));
const body = (n, extra = {}) => ({ observations: obs(n), calculations: [], result: 'R = 10', parameters: { stepsDone: [0] }, timeSpentSeconds: 30, ...extra });
const setOnline = (v) => Object.defineProperty(globalThis.navigator, 'onLine', { value: v, configurable: true });

// A fake server that behaves like POST /api/sync: remembers opIds (idempotent), keeps one progress and one record per experiment.
function fakeServer() {
  const s = { applied: [], seen: new Set(), progress: null, record: null, version: 0, down: false, sentOps: 0 };
  s.push = async (ops) => {
    if (s.down) throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
    const results = ops.map((o) => {
      s.sentOps += 1;
      if (s.seen.has(o.opId)) return { opId: o.opId, status: 'duplicate', progress: s.progress, record: s.record };
      s.seen.add(o.opId); s.applied.push(o.type); s.version += 1;
      if (o.type === 'progress.save') s.progress = { ...(s.progress || {}), ...o.payload, status: (s.progress && s.progress.status) || 'in_progress', version: s.version };
      if (o.type === 'progress.complete') s.progress = { ...s.progress, status: 'completed', completedAt: new Date().toISOString(), version: s.version, quizScore: o.payload.quizScore };
      if (o.type === 'record.upsert') s.record = { id: 'rec-1', ...(s.record || {}), title: o.payload.title, language: o.payload.language, status: 'draft', sections: { ...(s.record ? s.record.sections : {}), ...o.payload.sections }, experiment: { id: o.experimentId, slug: 'ohms-law' }, version: s.version };
      if (o.type === 'record.update') s.record = { ...s.record, sections: { ...s.record.sections, ...o.payload.sections }, version: s.version };
      return { opId: o.opId, status: 'applied', progress: s.progress, record: s.record };
    });
    return { results };
  };
  return s;
}

let server;
beforeEach(() => {
  server = fakeServer();
  transport.push = server.push;
  setOnline(true);
  labService.startExperiment = vi.fn(async () => ({ progress: server.progress || { observations: [], status: 'in_progress', version: 0 } }));
  labService.experiment = vi.fn(async () => exp);
  labService.generateRecord = vi.fn();
  labService.records = vi.fn(async () => []);
  labService.record = vi.fn();
  labService.submitRecord = vi.fn(async (id) => ({ record: { id, status: 'submitted', version: 99, sections: {}, experiment: { id: 'e1', slug: 'ohms-law' } } }));
});
afterAll(() => setOnline(true));

const waitIdle = async () => { const rt = await getRuntime(user.id); await rt.engine.whenIdle(); };

describe('offline-first progress', () => {
  test('offline: an experiment opens from the device even if it was never opened before, and nothing is lost', async () => {
    setOnline(false);
    labService.startExperiment = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); });
    const { local, source } = await repo.openProgress(user, exp);
    expect(source).toBe('new');
    expect(local.doc.observations).toEqual([]);
    await repo.saveProgress(user, exp, body(2));
    const rt = await getRuntime(user.id);
    expect(await listOps(rt.db, user.id)).toHaveLength(1);
    expect(server.sentOps).toBe(0); // nothing was sent while offline
  });

  test('a save is on the device and in the outbox even when the server is down (online but unreachable)', async () => {
    server.down = true;
    await repo.saveProgress(user, exp, body(3));
    await waitIdle();
    const rt = await getRuntime(user.id);
    const [op] = await listOps(rt.db, user.id);
    expect(op).toMatchObject({ type: 'progress.save', status: 'pending' });
    expect((await repo.openProgress(user, exp)).local.doc.observations).toHaveLength(3);
  });

  test('completing needs the minimum number of observations; completing offline is queued and reported as pending', async () => {
    await repo.saveProgress(user, exp, body(1));
    await expect(repo.completeProgress(user, exp, { min: 3 })).rejects.toMatchObject({ offlineCode: 'NOT_ENOUGH' });
    setOnline(false);
    await repo.saveProgress(user, exp, body(3));
    const res = await repo.completeProgress(user, exp, { quizScore: 80, min: 3 });
    expect(res.pending).toBe(true);
    const local = (await repo.openProgress(user, exp)).local;
    expect(local).toMatchObject({ completePending: true, doc: { status: 'completed', quizScore: 80 } });
  });

  test('ACCEPTANCE: offline work, "reload", reconnect -> sent exactly once, no duplicates, nothing lost', async () => {
    setOnline(false);
    labService.startExperiment = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); });
    await repo.openProgress(user, exp);
    await repo.saveProgress(user, exp, body(1));
    await repo.saveProgress(user, exp, body(2));
    await repo.saveProgress(user, exp, body(4, { result: 'My own result' }));
    await repo.completeProgress(user, exp, { min: 3 });
    const record = await repo.ensureRecord(user, exp, 'en');           // created ON THE DEVICE
    expect(record.local.localOnly).toBe(true);
    expect(record.sections.observations).toHaveLength(4);
    expect(labService.generateRecord).not.toHaveBeenCalled();
    await repo.saveRecord(user, record.id, { title: record.title, performedOn: record.performedOn, sections: { ...record.sections, conclusion: 'Current is proportional to voltage.' } });
    await repo.saveRecord(user, record.id, { title: 'Ohm\'s Law (mine)', performedOn: record.performedOn, sections: { ...record.sections, conclusion: 'Current is proportional to voltage.' } });

    // ---- "reload the page": engine gone, device database kept ----
    await resetOfflineForTests({ keepDb: true });
    transport.push = server.push;
    const again = (await repo.openProgress(user, exp)).local;
    expect(again.doc.observations).toHaveLength(4);
    expect(again.doc).toMatchObject({ result: 'My own result', status: 'completed' });
    const rec2 = await repo.getRecord(user, record.id);
    expect(rec2).toMatchObject({ title: "Ohm's Law (mine)", sections: { conclusion: 'Current is proportional to voltage.' } });
    expect(server.sentOps).toBe(0);

    // ---- reconnect ----
    setOnline(true);
    labService.startExperiment = vi.fn(async () => ({ progress: server.progress || { observations: [], version: 0 } }));
    const rt = await getRuntime(user.id);
    await rt.engine.syncNow({ ignoreBackoff: true });
    expect(await listOps(rt.db, user.id)).toHaveLength(0);
    expect(server.applied.filter((t) => t === 'progress.save')).toHaveLength(1);   // 3 saves were merged into 1
    expect(server.applied.filter((t) => t === 'progress.complete')).toHaveLength(1);
    expect(server.applied.filter((t) => t === 'record.upsert')).toHaveLength(1);    // created once, edits merged into the creation
    expect(server.progress.observations).toHaveLength(4);
    expect(server.progress.result).toBe('My own result');
    expect(server.record).toMatchObject({ title: "Ohm's Law (mine)", sections: { conclusion: 'Current is proportional to voltage.' } });

    // the record that had a local key now has the server id; the old URL still opens it
    expect((await repo.getRecord(user, record.id)).id).toBe('rec-1');
    expect((await repo.getRecord(user, 'rec-1')).local.localOnly).toBe(false);

    // syncing again sends nothing new (no duplicates)
    const before = server.sentOps;
    await rt.engine.syncNow({ ignoreBackoff: true });
    expect(server.sentOps).toBe(before);
  });

  test('unsynced local work is NOT replaced by the (older) server copy when the experiment is opened online', async () => {
    server.down = true;
    await repo.saveProgress(user, exp, body(3, { result: 'typed offline' }));
    labService.startExperiment = vi.fn(async () => ({ progress: { observations: [], result: 'old server text', status: 'in_progress', version: 5 } }));
    const { local } = await repo.openProgress(user, exp);
    expect(local.doc.result).toBe('typed offline');
    expect(local.doc.observations).toHaveLength(3);
  });

  test('once everything is sent, opening the experiment adopts the server copy', async () => {
    await repo.saveProgress(user, exp, body(3));
    const rt = await getRuntime(user.id);
    await rt.engine.syncNow({ ignoreBackoff: true });
    labService.startExperiment = vi.fn(async () => ({ progress: { observations: obs(3), result: 'from another device', status: 'in_progress', version: 9, parameters: { stepsDone: [1] } } }));
    const { local } = await repo.openProgress(user, exp);
    expect(local).toMatchObject({ version: 9, doc: { result: 'from another device' } });
  });

  test('a real server error (not a network problem) is reported, not hidden', async () => {
    labService.startExperiment = vi.fn(async () => { throw Object.assign(new Error('boom'), { response: { status: 500, data: { message: 'boom' } } }); });
    await expect(repo.openProgress(user, exp)).rejects.toMatchObject({ response: { status: 500 } });
  });

  test('a full device storage (quota) is reported as a clear error and the earlier data is untouched', async () => {
    await repo.saveProgress(user, exp, body(2));
    const db = await getDb();
    const realBatch = db.batch;
    db.batch = async () => { throw new OfflineStorageError('quota'); };
    await expect(repo.saveProgress(user, exp, body(3))).rejects.toMatchObject({ offlineCode: 'STORAGE_FULL' });
    db.batch = realBatch;
    expect((await repo.openProgress(user, exp)).local.doc.observations).toHaveLength(2);
  });

  test('data is separated by user: another student on the same computer sees nothing', async () => {
    await repo.saveProgress(user, exp, body(3));
    const other = { ...user, id: 'stu2' };
    labService.startExperiment = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); });
    setOnline(false);
    const { local, source } = await repo.openProgress(other, exp);
    expect(source).toBe('new');
    expect(local.doc.observations).toEqual([]);
  });
});

describe('practical records on the device', () => {
  const finished = async () => { await repo.saveProgress(user, exp, body(3)); await repo.completeProgress(user, exp, { min: 3 }); };

  test('needs at least one observation, and a record that exists is returned, not created twice', async () => {
    setOnline(false);
    await expect(repo.ensureRecord(user, exp, 'en')).rejects.toMatchObject({ offlineCode: 'NO_OBSERVATIONS' });
    await repo.saveProgress(user, exp, body(1));
    const a = await repo.ensureRecord(user, exp, 'en');
    const b = await repo.ensureRecord(user, exp, 'en');
    expect(b.id).toBe(a.id);
  });

  test('online, the server builds the record (after our lab data was sent first)', async () => {
    await finished();
    labService.generateRecord = vi.fn(async () => ({ record: { id: 'rec-9', title: "Ohm's Law", status: 'draft', language: 'en', version: 1, sections: { objective: 'Verify' }, experiment: { id: 'e1', slug: 'ohms-law' } } }));
    const rec = await repo.ensureRecord(user, exp, 'en');
    expect(rec.id).toBe('rec-9');
    expect(server.applied).toContain('progress.save'); // sent before generating
  });

  test('submitting needs a connection and says so; the record stays on the device', async () => {
    await finished();
    const rec = await repo.ensureRecord(user, exp, 'en'); // server fake: record.upsert path (labService.generateRecord returns undefined -> falls to local build)
    setOnline(false);
    await expect(repo.submitRecord(user, rec.id)).rejects.toMatchObject({ offlineCode: 'NEEDS_CONNECTION' });
  });

  test('submitting first sends everything, then submits with the version the device holds', async () => {
    await finished();
    labService.generateRecord = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); });
    const rec = await repo.ensureRecord(user, exp, 'en');
    await repo.saveRecord(user, rec.id, { title: rec.title, performedOn: rec.performedOn, sections: { ...rec.sections, conclusion: 'A proper conclusion.' } });
    const res = await repo.submitRecord(user, rec.id);
    expect(server.record.sections.conclusion).toBe('A proper conclusion.');
    expect(labService.submitRecord).toHaveBeenCalledWith('rec-1', { baseVersion: server.record.version });
    expect(res.record.status).toBe('submitted');
  });

  test('if the changes cannot be sent first, submitting stops with a clear message (nothing is submitted)', async () => {
    await finished();
    labService.generateRecord = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); });
    const rec = await repo.ensureRecord(user, exp, 'en');
    server.down = true;
    await expect(repo.submitRecord(user, rec.id)).rejects.toMatchObject({ offlineCode: 'SYNC_PENDING' });
    expect(labService.submitRecord).not.toHaveBeenCalled();
  });

  test('a submitted record cannot be edited on the device', async () => {
    await finished();
    labService.generateRecord = vi.fn(async () => ({ record: { id: 'rec-9', title: 'T', status: 'submitted', language: 'en', version: 3, sections: {}, experiment: { id: 'e1', slug: 'ohms-law' } } }));
    const rec = await repo.ensureRecord(user, exp, 'en');
    await expect(repo.saveRecord(user, rec.id, { title: 'T', sections: { conclusion: 'x' } })).rejects.toMatchObject({ offlineCode: 'LOCKED' });
  });

  test('only what changed is queued, and an unchanged form queues nothing', async () => {
    await finished();
    setOnline(false);
    const rec = await repo.ensureRecord(user, exp, 'en');
    const rt = await getRuntime(user.id);
    const before = (await listOps(rt.db, user.id)).length;
    await repo.saveRecord(user, rec.id, { title: rec.title, performedOn: rec.performedOn, sections: rec.sections });
    expect((await listOps(rt.db, user.id)).length).toBe(before);
  });

  test('the record list shows records that exist only on this device', async () => {
    setOnline(false);
    await repo.saveProgress(user, exp, body(1));
    await repo.ensureRecord(user, exp, 'en');
    const list = await repo.listRecords(user);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ status: 'draft', local: { localOnly: true } });
  });
});

describe('logout wipes the device for that student', () => {
  test('wipeUser removes the data, and a late autosave cannot bring it back; signing in again works normally', async () => {
    server.down = true;
    await repo.saveProgress(user, exp, body(3));
    const db = await getDb();
    expect((await listOps(db, user.id)).length).toBe(1);

    await wipeUser(user.id);
    expect(await db.listByUser('progress', user.id)).toEqual([]);
    expect(await listOps(db, user.id)).toEqual([]);

    // the page that was open at logout flushes one last autosave: it must be refused, not stored
    await expect(repo.saveProgress(user, exp, body(5))).rejects.toMatchObject({ offlineCode: 'SESSION_ENDED' });
    expect(await db.listByUser('progress', user.id)).toEqual([]);
    expect(await listOps(db, user.id)).toEqual([]);

    await activate(user); // the same student signs in again
    await repo.saveProgress(user, exp, body(1));
    expect((await db.listByUser('progress', user.id)).length).toBe(1);
  });

  test('wiping one student leaves another student on the same computer untouched', async () => {
    const other = { ...user, id: 'stu2' };
    server.down = true;
    await repo.saveProgress(user, exp, body(2));
    await repo.saveProgress(other, exp, body(3));
    await wipeUser(user.id);
    const db = await getDb();
    expect(await db.listByUser('progress', 'stu2')).toHaveLength(1);
    expect((await repo.openProgress(other, exp)).local.doc.observations).toHaveLength(3);
  });
});
