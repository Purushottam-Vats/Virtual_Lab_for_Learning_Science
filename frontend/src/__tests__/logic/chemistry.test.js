import { describe, expect, test } from 'vitest';
import * as ind from '../../simulations/chemistry/indicators.logic';
import * as ph from '../../simulations/chemistry/ph.logic';
import * as sep from '../../simulations/chemistry/separation.logic';

describe('acid-base indicators', () => {
  const colour = (s, i) => ind.testOutcome(s, i).name;

  test('textbook colours: litmus, phenolphthalein, methyl orange', () => {
    expect(colour('lemon', 'blue-litmus')).toBe('Turns red');
    expect(colour('lemon', 'red-litmus')).toBe('Stays red');
    expect(colour('soap', 'red-litmus')).toBe('Turns blue');
    expect(colour('soap', 'blue-litmus')).toBe('Stays blue');
    expect(colour('lemon', 'phenolphthalein')).toBe('Colourless');
    expect(colour('water', 'phenolphthalein')).toBe('Colourless');
    expect(colour('soap', 'phenolphthalein')).toBe('Pink');
    expect(colour('naoh', 'phenolphthalein')).toBe('Pink');
    expect(colour('hcl', 'methyl-orange')).toBe('Red');
    expect(colour('soap', 'methyl-orange')).toBe('Yellow');
    expect(colour('water', 'methyl-orange')).toBe('Yellow');
  });
  test('natural indicators: turmeric goes red-brown in bases, China rose pink in acids and green in bases', () => {
    expect(colour('soap', 'turmeric')).toBe('Turns reddish-brown');
    expect(colour('lemon', 'turmeric')).toBe('Stays yellow');
    expect(colour('vinegar', 'china-rose')).toBe('Dark pink');
    expect(colour('naoh', 'china-rose')).toBe('Green');
  });
  test('baking soda is only weakly basic: faint with phenolphthalein, still turns red litmus blue', () => {
    expect(colour('baking-soda', 'phenolphthalein')).toBe('Very pale pink');
    expect(colour('baking-soda', 'red-litmus')).toBe('Turns blue');
  });
  test('every sample/indicator pair has a defined outcome', () => {
    for (const s of ind.SAMPLES) for (const i of ind.INDICATORS) {
      const o = ind.testOutcome(s.id, i.id);
      expect(o.name && o.hex && o.says && o.possible.length).toBeTruthy();
    }
  });
  test('consistency: the true class of every sample is always among the "possible" classes for every indicator', () => {
    for (const s of ind.SAMPLES) for (const i of ind.INDICATORS) {
      expect(ind.testOutcome(s.id, i.id).possible).toContain(ind.classify(s.pH));
    }
  });
  test('two well-chosen indicators identify every sample; one indicator is often not enough', () => {
    const certain = (sample, ids) => ind.conclude(ids.map((i) => ind.testOutcome(sample, i)));
    expect(certain('water', ['phenolphthalein'])).toEqual(['acidic', 'neutral']); // water vs acid: not certain
    expect(certain('water', ['red-litmus', 'blue-litmus'])).toEqual(['neutral']);
    expect(certain('lemon', ['blue-litmus'])).toEqual(['acidic']);
    expect(certain('soap', ['phenolphthalein'])).toEqual(['basic']);
    for (const s of ind.SAMPLES) expect(certain(s.id, ['red-litmus', 'blue-litmus'])).toEqual([ind.classify(s.pH)]);
  });
  test('analyse() says "not certain" for one ambiguous test and gives a verdict with two', () => {
    const one = [ind.observationFor('water', 'phenolphthalein')];
    expect(ind.analyse(one).calculations[0].value).toMatch(/not certain yet/);
    const two = [ind.observationFor('water', 'red-litmus'), ind.observationFor('water', 'blue-litmus')];
    expect(ind.analyse(two).calculations[0].value).toBe('neutral');
  });
  test('analyse() writes a combined conclusion once two samples are certain', () => {
    const obs = ['lemon', 'soap'].flatMap((s) => [ind.observationFor(s, 'red-litmus'), ind.observationFor(s, 'blue-litmus')]);
    expect(ind.analyse(obs).result).toMatch(/lemon juice is acidic; soap solution is basic/);
  });
});

describe('pH scale', () => {
  test('universal indicator chart: red for strong acid, green for neutral, violet for strong base', () => {
    expect(ph.universalColor(1.5).name).toBe('Red');
    expect(ph.universalColor(7).name).toBe('Green');
    expect(ph.universalColor(12.5).name).toBe('Dark violet');
    expect(ph.universalColor(6.5).pH).toBe(7); // half-way rounds up
    expect(ph.CHART).toHaveLength(15);
  });
  test('[H+] = 10^-pH and a 2-unit pH difference is a 100-fold difference', () => {
    expect(ph.hydrogenConcentration(7)).toBeCloseTo(1e-7, 20);
    expect(ph.hydrogenConcentration(3)).toBeCloseTo(1e-3, 15);
    expect(ph.timesMoreAcidic(3, 5)).toBeCloseTo(100, 8);
    expect(ph.timesMoreAcidic(2.2, 8.3)).toBeCloseTo(10 ** 6.1, 0);
  });
  test('classification', () => {
    expect(ph.classify(2)).toBe('acidic');
    expect(ph.classify(7)).toBe('neutral');
    expect(ph.classify(10)).toBe('basic');
  });
  test('samples are ordered sensibly (gastric juice is the most acidic, bleach the most basic)', () => {
    const sorted = [...ph.SAMPLES].sort((a, b) => a.pH - b.pH);
    expect(sorted[0].id).toBe('gastric');
    expect(sorted.at(-1).id).toBe('bleach');
  });
  test('estimate feedback is graded by distance', () => {
    expect(ph.estimateFeedback(2, 2.2).tone).toBe('good');
    expect(ph.estimateFeedback(2, 2.2).text).toMatch(/Spot on/);
    expect(ph.estimateFeedback(3, 2.2).text).toMatch(/Close/);
    expect(ph.estimateFeedback(4, 2.2).tone).toBe('warn');
    expect(ph.estimateFeedback(10, 2.2).tone).toBe('warn');
  });
  test('analyse(): ordering, [H+] and "times more acidic"', () => {
    const obs = ['lemon', 'water', 'soap'].map((id) => ph.observationFor(id, 5));
    const out = ph.analyse(obs);
    expect(out.calculations[1].value).toMatch(/times more acidic/);
    expect(out.result.indexOf('Lemon juice')).toBeLessThan(out.result.indexOf('Pure water'));
    expect(out.result.indexOf('Pure water')).toBeLessThan(out.result.indexOf('Soap solution'));
  });
});

describe('separation of mixtures', () => {
  test('every mixture has exactly ONE method that separates it completely', () => {
    for (const m of sep.MIXTURES) {
      const complete = sep.METHODS.filter((meth) => sep.attempt(m.id, meth.id).quality === 'complete');
      expect(complete, m.name).toHaveLength(1);
    }
  });
  test('the right methods: filtration, evaporation, magnet, sublimation, funnel, winnowing', () => {
    const right = { 'sand-water': 'filtration', 'salt-water': 'evaporation', 'iron-sand': 'magnet', 'nh4cl-salt': 'sublimation', 'oil-water': 'separating-funnel', 'husk-grain': 'winnowing' };
    for (const [m, meth] of Object.entries(right)) expect(sep.attempt(m, meth).quality).toBe('complete');
  });
  test('classic mistakes fail with a specific reason', () => {
    const a = sep.attempt('salt-water', 'filtration');
    expect(a.quality).toBe('none');
    expect(a.explanation).toMatch(/dissolved/);
    expect(sep.attempt('iron-sand', 'filtration').explanation).toMatch(/no liquid/);
  });
  test('every one of the 42 mixture × method combinations has a non-empty explanation and outputs', () => {
    let n = 0;
    for (const m of sep.MIXTURES) for (const meth of sep.METHODS) {
      const a = sep.attempt(m.id, meth.id);
      expect(a.explanation.length).toBeGreaterThan(20);
      expect(['complete', 'partial', 'none']).toContain(a.quality);
      expect(a.left.tag && a.right.tag).toBeTruthy();
      n++;
    }
    expect(n).toBe(42);
  });
  test('a complete separation puts each component in its own container; a failed one leaves the mixture unchanged', () => {
    const ok = sep.attempt('iron-sand', 'magnet');
    expect(ok.left.parts.map((x) => x.c)).toEqual(['iron']);
    expect(ok.right.parts.map((x) => x.c)).toEqual(['sand']);
    const bad = sep.attempt('iron-sand', 'evaporation');
    expect(bad.left.parts.map((x) => x.c).sort()).toEqual(['iron', 'sand']);
    expect(bad.right.parts).toEqual([]);
  });
  test('partial separations carry a little of the other component', () => {
    const d = sep.attempt('sand-water', 'decantation');
    expect(d.quality).toBe('partial');
    expect(d.right.parts.some((x) => x.c === 'sand')).toBe(true);
  });
  test('observations and analysis', () => {
    const obs = [sep.attempt('sand-water', 'filtration'), sep.attempt('salt-water', 'filtration'), sep.attempt('salt-water', 'evaporation')].map(sep.observationFor);
    expect(obs[0].value).toMatch(/^Separated completely/);
    expect(obs[1].value).toMatch(/^Not separated/);
    expect(obs[0].value.length).toBeLessThanOrEqual(200);
    const out = sep.analyse(obs);
    expect(out.calculations[0].value).toBe('2 of 3');
    expect(out.result).toMatch(/sand \+ water by filtration/);
  });
  test('seededRandom is deterministic and in [0,1)', () => {
    const a = sep.seededRandom(7); const b = sep.seededRandom(7);
    for (let i = 0; i < 50; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
});
