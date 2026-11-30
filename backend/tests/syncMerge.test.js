// Unit tests for the pure merge rules (no database). The documented conflict rule lives in utils/syncMerge.js and documentation/OFFLINE.md.
const { mergeObservations, mergeProgressSave, mergeRecordUpdate, clampStamp } = require('../utils/syncMerge');

const NOW = Date.parse('2026-11-29T10:00:00Z');
const t = (min) => NOW + min * 60000;
const obs = (label, recordedAt, value = '1') => ({ label, value, unit: 'A', recordedAt: new Date(recordedAt) });

describe('clampStamp', () => {
  test('uses the device time, but never a time in the future (wrong device clock)', () => {
    expect(clampStamp(t(-5), NOW)).toBe(t(-5));
    expect(clampStamp(t(600), NOW)).toBe(NOW + 5 * 60000);
    expect(clampStamp(undefined, NOW)).toBe(NOW);
    expect(clampStamp('not a date', NOW)).toBe(NOW);
  });
});

describe('mergeObservations', () => {
  test('exact (the device saw the latest copy): the device list replaces the server list, so deletions are honoured', () => {
    expect(mergeObservations([obs('a', t(-9)), obs('b', t(-8))], [obs('a', t(-9))], true).map((o) => o.label)).toEqual(['a']);
  });
  test('concurrent: lists are unioned by label and the newer recordedAt wins for the same label', () => {
    const merged = mergeObservations([obs('a', t(-9), 'server'), obs('b', t(-8))], [obs('a', t(-1), 'device'), obs('c', t(-2))], false);
    expect(merged.map((o) => o.label).sort()).toEqual(['a', 'b', 'c']);
    expect(merged.find((o) => o.label === 'a').value).toBe('device');
    const older = mergeObservations([obs('a', t(-1), 'server')], [obs('a', t(-9), 'device')], false);
    expect(older[0].value).toBe('server');
  });
  test('never exceeds 60 observations', () => {
    const many = Array.from({ length: 70 }, (_, i) => obs(`o${i}`, t(-i)));
    expect(mergeObservations([], many, true)).toHaveLength(60);
    expect(mergeObservations(many.slice(0, 40), many.slice(30), false)).toHaveLength(60);
  });
});

describe('mergeProgressSave', () => {
  const server = { version: 5, observations: [obs('a', t(-30))], result: 'server text', calculations: [], fieldStamps: { result: t(-10) }, parameters: { stepsDone: [0] }, timeSpentSeconds: 100 };

  test('exact base version: everything from the device is applied, even with an older clock', () => {
    const r = mergeProgressSave(server, { baseVersion: 5, clientUpdatedAt: t(-60), payload: { observations: [], result: 'device text', parameters: { stepsDone: [2] } } }, NOW);
    expect(r.patch.observations).toEqual([]);
    expect(r.patch.result).toBe('device text');
    expect(r.patch.stepsDone).toEqual([2]);
    expect(r.conflicts).toEqual([]);
  });
  test('concurrent + device edit is NEWER: device text wins, steps are unioned, observations are unioned', () => {
    const r = mergeProgressSave(server, { baseVersion: 3, clientUpdatedAt: t(-1), payload: { observations: [obs('b', t(-2))], result: 'device text', parameters: { stepsDone: [2] } } }, NOW);
    expect(r.patch.result).toBe('device text');
    expect(r.patch.stepsDone).toEqual([0, 2]);
    expect(r.patch.observations.map((o) => o.label)).toEqual(['a', 'b']);
    expect(r.fieldStamps.result).toBe(t(-1));
  });
  test('concurrent + device edit is OLDER: the server text is kept and the device text is reported', () => {
    const r = mergeProgressSave(server, { baseVersion: 3, clientUpdatedAt: t(-20), payload: { result: 'old device text' } }, NOW);
    expect(r.patch.result).toBeUndefined();
    expect(r.conflicts).toEqual([{ field: 'result', kind: 'server_newer', clientValue: 'old device text' }]);
  });
  test('time spent never goes down', () => {
    expect(mergeProgressSave(server, { baseVersion: 5, payload: { timeSpentSeconds: 40 } }, NOW).patch.timeSpentSeconds).toBe(100);
    expect(mergeProgressSave(server, { baseVersion: 5, payload: { timeSpentSeconds: 400 } }, NOW).patch.timeSpentSeconds).toBe(400);
  });
  test('replaying the same operation changes nothing (idempotent)', () => {
    const op = { baseVersion: 3, clientUpdatedAt: t(-1), payload: { observations: [obs('b', t(-2))], result: 'device text' } };
    const first = mergeProgressSave(server, op, NOW);
    const after = { ...server, version: 6, observations: first.patch.observations, result: first.patch.result, fieldStamps: first.fieldStamps };
    const second = mergeProgressSave(after, op, NOW);
    expect(second.patch.observations).toEqual(first.patch.observations);
    expect(second.conflicts).toEqual([]);
  });
});

describe('mergeRecordUpdate', () => {
  const server = {
    version: 4, title: 'Ohm', language: 'en', performedOn: new Date(t(-1000)),
    sections: { objective: 'Obj', conclusion: 'Server conclusion', observations: [{ label: 'a', value: '1', unit: '' }] },
    sectionStamps: { conclusion: t(-10) },
  };
  const upd = (over) => ({ baseVersion: 2, clientUpdatedAt: t(-1), payload: { sections: {}, stamps: {}, ...over } });

  test('different sections edited on the two sides both survive', () => {
    const r = mergeRecordUpdate(server, upd({ sections: { objective: 'New objective' }, stamps: { objective: t(-1) } }), NOW);
    expect(r.patch.sections).toEqual({ objective: 'New objective' });
    expect(r.conflicts).toEqual([]);
  });
  test('same section, device edit NEWER: device wins and the replaced server text is handed back as a conflict', () => {
    const r = mergeRecordUpdate(server, upd({ sections: { conclusion: 'Device conclusion' }, stamps: { conclusion: t(-1) } }), NOW);
    expect(r.patch.sections.conclusion).toBe('Device conclusion');
    expect(r.conflicts).toEqual([{ section: 'conclusion', kind: 'client_newer', serverValue: 'Server conclusion' }]);
  });
  test('same section, device edit OLDER: server wins and the device text is handed back', () => {
    const r = mergeRecordUpdate(server, upd({ sections: { conclusion: 'Old device text' }, stamps: { conclusion: t(-60) } }), NOW);
    expect(r.patch.sections.conclusion).toBeUndefined();
    expect(r.conflicts).toEqual([{ section: 'conclusion', kind: 'server_newer', clientValue: 'Old device text' }]);
  });
  test('exact base version: the device edit applies without a conflict', () => {
    const r = mergeRecordUpdate(server, { ...upd({ sections: { conclusion: 'Mine' }, stamps: { conclusion: t(-60) } }), baseVersion: 4 }, NOW);
    expect(r.patch.sections.conclusion).toBe('Mine');
    expect(r.conflicts).toEqual([]);
  });
  test('text that was generated on the device (no stamp) only fills an EMPTY part and never overwrites', () => {
    const r = mergeRecordUpdate({ ...server, sections: { ...server.sections, introduction: '' } }, upd({ sections: { objective: 'generated', introduction: 'generated intro' } }), NOW);
    expect(r.patch.sections).toEqual({ introduction: 'generated intro' });
  });
  test('title, language and date follow the same rule', () => {
    const r = mergeRecordUpdate(server, upd({ title: 'My title', stamps: { title: t(-1) } }), NOW);
    expect(r.patch.title).toBe('My title');
    expect(mergeRecordUpdate(server, upd({ performedOn: new Date(t(-1000)) }), NOW).patch.performedOn).toBeUndefined(); // equal date: nothing to do
  });
  test('replaying the same operation is harmless', () => {
    const op = upd({ sections: { conclusion: 'Device conclusion' }, stamps: { conclusion: t(-1) } });
    const first = mergeRecordUpdate(server, op, NOW);
    const after = { ...server, version: 5, sections: { ...server.sections, ...first.patch.sections }, sectionStamps: first.sectionStamps };
    const second = mergeRecordUpdate(after, op, NOW);
    expect(second.patch.sections).toEqual({});
    expect(second.conflicts).toEqual([]);
  });
});
