// Contract test: everything the simulations can record must be accepted by the REAL backend validator
// (backend/validators/progress.js). If a label, value or data field ever exceeds the server's limits, autosave
// would fail for students - this catches it at build time.
import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import * as ohm from '../simulations/physics/ohm.logic';
import * as pend from '../simulations/physics/pendulum.logic';
import * as refl from '../simulations/physics/reflection.logic';
import * as ind from '../simulations/chemistry/indicators.logic';
import * as ph from '../simulations/chemistry/ph.logic';
import * as sep from '../simulations/chemistry/separation.logic';
import * as cell from '../simulations/biology/plantCell.logic';
import * as dig from '../simulations/biology/digestive.logic';
import * as ps from '../simulations/biology/photosynthesis.logic';
import { SIMULATIONS } from '../simulations/registry';

const require = createRequire(import.meta.url);
const { save } = require('../../../backend/validators/progress.js');

const range = (a, b, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(4));
const pendulumObs = () => {
  const out = [];
  for (const placeKey of Object.keys(pend.PLACES)) for (const L of [0.2, 1, 2]) {
    const run = pend.createRun({ L, g: pend.PLACES[placeKey].g, theta0Deg: 10 });
    pend.advance(run, 400);
    out.push(pend.observationFor({ L, placeKey, theta0Deg: 10, run }));
  }
  return out;
};

const SETS = {
  'physics/ohms-law': () => range(0.5, 12, 0.5).flatMap((V) => [1, 10, 50].map((R) => ohm.observationFor({ V, R }))),
  'physics/simple-pendulum': pendulumObs,
  'physics/laws-of-reflection': () => [...range(0, 85, 5).map(refl.angleObservation), ...range(2, 15).map(refl.imageObservation)],
  'chemistry/acid-base-indicators': () => ind.SAMPLES.flatMap((s) => ind.INDICATORS.map((i) => ind.observationFor(s.id, i.id))),
  'chemistry/ph-scale': () => ph.SAMPLES.map((s, i) => ph.observationFor(s.id, i * 2)),
  'chemistry/separation-of-mixtures': () => sep.MIXTURES.flatMap((m) => sep.METHODS.map((meth) => sep.observationFor(sep.attempt(m.id, meth.id)))),
  'biology/plant-cell': () => cell.PARTS.map((p) => cell.observationFor(p)),
  'biology/digestive-system': () => Object.keys(dig.FOODS).flatMap((f) => dig.STAGES.map((_s, i) => dig.observationFor(f, i))),
  'biology/photosynthesis': () => [...range(10, 100, 5).flatMap((d) => [true, false].map((bicarbonate) => ps.observationFor({ d, bicarbonate, count: ps.bubblesIn(d, 60, { bicarbonate }), seconds: 60 }))), ps.starchObservation('light'), ps.starchObservation('dark')],
};

describe('every simulation produces payloads the server accepts', () => {
  test('the registry and the contract sets cover the same nine simulations', () => {
    expect(Object.keys(SETS).sort()).toEqual(Object.keys(SIMULATIONS).sort());
  });

  for (const [key, make] of Object.entries(SETS)) {
    test(key, () => {
      const all = make();
      expect(all.length).toBeGreaterThan(2);
      // the real workspace sends at most 60 observations; validate in batches of 60 like a long session would
      for (let i = 0; i < all.length; i += 60) {
        const obs = all.slice(i, i + 60).map((o) => ({ ...o, recordedAt: new Date().toISOString() }));
        const analysis = SIMULATIONS[key].analyse(obs);
        const parsed = save.safeParse({ observations: obs, calculations: analysis.calculations, result: analysis.result, parameters: { stepsDone: [0, 1, 2] }, timeSpentSeconds: 600 });
        expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 3))).toBe(true);
      }
    });
  }

  test('labels within one simulation are unique, because the workspace de-duplicates by label', () => {
    for (const [key, make] of Object.entries(SETS)) {
      const labels = make().map((o) => o.label);
      expect(new Set(labels).size, key).toBe(labels.length);
    }
  });

  test('analyse() never throws on an empty list or on free-text observations the student typed', () => {
    for (const sim of Object.values(SIMULATIONS)) {
      expect(() => sim.analyse([])).not.toThrow();
      expect(() => sim.analyse([{ label: 'my note', value: 'hello', unit: '' }])).not.toThrow();
      const out = sim.analyse([]);
      expect(Array.isArray(out.calculations)).toBe(true);
      expect(typeof out.result).toBe('string');
    }
  });
});
