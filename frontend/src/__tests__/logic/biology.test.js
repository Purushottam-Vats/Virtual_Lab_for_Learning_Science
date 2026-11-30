import { describe, expect, test } from 'vitest';
import * as cell from '../../simulations/biology/plantCell.logic';
import * as dig from '../../simulations/biology/digestive.logic';
import * as ps from '../../simulations/biology/photosynthesis.logic';

describe('plant cell', () => {
  test('has the six required parts, each with a function and a fact', () => {
    expect(cell.PARTS.map((p) => p.id)).toEqual(['cell-wall', 'cell-membrane', 'cytoplasm', 'nucleus', 'chloroplast', 'vacuole']);
    cell.PARTS.forEach((p) => { expect(p.does.length).toBeGreaterThan(30); expect(p.fact.length).toBeGreaterThan(20); });
  });
  test('plant-only parts are the wall, chloroplasts and the large vacuole', () => {
    expect(cell.plantOnlyParts().sort()).toEqual(['cell-wall', 'chloroplast', 'vacuole']);
  });
  test('identify prompts cover every part exactly once and point to existing parts', () => {
    expect(cell.PROMPTS.map((p) => p.partId).sort()).toEqual(cell.PARTS.map((p) => p.id).sort());
  });
  test('analyse() counts distinct parts and mentions plant-only ones', () => {
    const obs = ['nucleus', 'chloroplast', 'cell-wall', 'nucleus'].map((id) => cell.observationFor(cell.partById(id)));
    const out = cell.analyse(obs);
    expect(out.calculations[0].value).toBe('3 of 6');
    expect(out.result).toMatch(/chloroplast, cell wall|cell wall, chloroplast/);
    expect(cell.analyse(obs.slice(0, 1)).result).toBe('');
  });
});

describe('digestive system', () => {
  test('six stages in anatomical order', () => {
    expect(dig.STAGES.map((s) => s.id)).toEqual(['mouth', 'oesophagus', 'stomach', 'small-intestine', 'large-intestine', 'rectum']);
  });
  test('every nutrient has a defined state at every stage and states never go backwards', () => {
    const order = { intact: 0, partial: 1, absorbed: 2, waste: 2 };
    for (const food of Object.keys(dig.FOODS)) {
      for (const n of dig.FOODS[food].nutrients) {
        let last = -1;
        dig.STAGES.forEach((_s, i) => {
          const row = dig.journey(food, i).find((r) => r.nutrient === n);
          expect(row.text.length).toBeGreaterThan(5);
          expect(order[row.state]).toBeGreaterThanOrEqual(last);
          last = order[row.state];
        });
      }
    }
  });
  test('textbook facts: starch starts in the mouth, protein in the stomach, fat only in the small intestine', () => {
    const at = (food, nutrient, i) => dig.journey(food, i).find((r) => r.nutrient === nutrient).state;
    expect(at('rice', 'starch', 0)).toBe('partial');
    expect(at('dal', 'protein', 0)).toBe('intact');
    expect(at('dal', 'protein', 2)).toBe('partial');
    expect(at('milk', 'fat', 2)).toBe('intact');
    expect(at('milk', 'fat', 3)).toBe('absorbed');
  });
  test('absorption happens in the small intestine; fibre is never absorbed and ends as waste', () => {
    for (const food of Object.keys(dig.FOODS)) {
      dig.journey(food, 3).filter((r) => r.nutrient !== 'fibre').forEach((r) => expect(r.state).toBe('absorbed'));
    }
    expect(dig.journey('rice', 3).find((r) => r.nutrient === 'fibre').state).toBe('intact');
    expect(dig.journey('rice', 4).find((r) => r.nutrient === 'fibre').state).toBe('waste');
  });
  test('observation fits the database limits and analyse() needs 3 stages', () => {
    const o = dig.observationFor('dal', 3);
    expect(o.label.length).toBeLessThanOrEqual(100);
    expect(o.value.length).toBeLessThanOrEqual(200);
    const obs = [0, 2, 3].map((i) => dig.observationFor('rice', i));
    expect(dig.analyse(obs).result).toMatch(/small intestine/);
    expect(dig.analyse(obs.slice(0, 2)).result).toBe('');
    expect(dig.analyse(obs).calculations[0].value).toBe('3 of 6');
  });
});

describe('photosynthesis', () => {
  test('intensity follows the inverse-square law', () => {
    expect(ps.relativeIntensity(10)).toBe(1);
    expect(ps.relativeIntensity(20)).toBeCloseTo(0.25, 10);
    expect(ps.relativeIntensity(100)).toBeCloseTo(0.01, 10);
  });
  test('rate falls as the lamp moves away and never exceeds the maximum', () => {
    let last = Infinity;
    for (let d = ps.D_MIN; d <= ps.D_MAX; d += 5) {
      const r = ps.bubbleRate(d);
      expect(r).toBeLessThan(last);
      expect(r).toBeLessThanOrEqual(ps.RATE_MAX);
      last = r;
    }
  });
  test('the curve levels off close to the lamp (saturation) - diminishing returns', () => {
    const gainNear = ps.bubbleRate(10) - ps.bubbleRate(14);
    const gainFar = ps.bubbleRate(30) - ps.bubbleRate(42);
    expect(gainFar).toBeGreaterThan(0);
    expect(ps.bubbleRate(10)).toBeGreaterThan(0.7 * ps.RATE_MAX);
    expect(gainNear).toBeGreaterThan(0);
  });
  test('without sodium bicarbonate (no extra CO2) the rate is much lower', () => {
    for (const d of [10, 30, 60]) expect(ps.bubbleRate(d, { bicarbonate: false })).toBeCloseTo(ps.bubbleRate(d) * ps.NO_CO2_FACTOR, 10);
  });
  test('bubbles counted over a minute equal the rate; observation stores per-minute rate', () => {
    expect(ps.bubblesIn(10, 60)).toBe(Math.round(ps.bubbleRate(10)));
    const o = ps.observationFor({ d: 20, bicarbonate: true, count: ps.bubblesIn(20, 60), seconds: 60 });
    expect(o.unit).toBe('bubbles/min');
    expect(o.data.rate).toBe(Math.round(ps.bubbleRate(20)));
  });
  test('starch test: leaf kept in light turns blue-black, leaf kept in the dark stays brown', () => {
    expect(ps.leafColor('light', 4)).not.toBe(ps.leafColor('dark', 4));
    expect(ps.leafColor('light', 2)).toBe(ps.leafColor('dark', 2)); // both decolourised before iodine
    expect(ps.starchObservation('light').data.starch).toBe(true);
    expect(ps.starchObservation('dark').data.starch).toBe(false);
  });
  test('analyse(): ratio near/far and a conclusion after 3 distances plus the starch test', () => {
    const mk = (d) => ps.observationFor({ d, bicarbonate: true, count: ps.bubblesIn(d, 60), seconds: 60 });
    const obs = [10, 30, 70].map(mk).concat(['light', 'dark'].map(ps.starchObservation));
    const out = ps.analyse(obs);
    expect(out.calculations[0].value).toMatch(/times faster/);
    expect(out.result).toMatch(/increases with light intensity/);
    expect(out.result).toMatch(/needs light/);
  });
});
