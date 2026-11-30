import { describe, expect, test } from 'vitest';
import * as ohm from '../../simulations/physics/ohm.logic';
import * as pend from '../../simulations/physics/pendulum.logic';
import * as refl from '../../simulations/physics/reflection.logic';

describe("Ohm's law", () => {
  test('I = V / R', () => {
    expect(ohm.current(6, 10)).toBeCloseTo(0.6, 10);
    expect(ohm.current(12, 4)).toBeCloseTo(3, 10);
    expect(ohm.current(0, 10)).toBe(0);
  });
  test('an open switch means no current, whatever the voltage', () => {
    expect(ohm.current(12, 5, false)).toBe(0);
  });
  test('doubling V doubles I; doubling R halves I', () => {
    expect(ohm.current(8, 10) / ohm.current(4, 10)).toBeCloseTo(2, 10);
    expect(ohm.current(6, 20) / ohm.current(6, 10)).toBeCloseTo(0.5, 10);
  });
  test('the recorded observation carries machine-readable numbers', () => {
    const o = ohm.observationFor({ V: 6, R: 10 });
    expect(o).toMatchObject({ label: 'Current at V = 6.0 V, R = 10 Ω', value: '0.600', unit: 'A', data: { V: 6, R: 10, I: 0.6 } });
  });
  test('analyse(): per-resistor R = V/I and a verified-law conclusion after 3 readings', () => {
    const obs = [2, 4, 6].map((V) => ohm.observationFor({ V, R: 10 }));
    const out = ohm.analyse(obs);
    expect(out.calculations).toHaveLength(1);
    expect(out.calculations[0].value).toBe('10.00 Ω');
    expect(out.result).toMatch(/Ohm's law is verified/);
    expect(ohm.analyse(obs.slice(0, 2)).result).toBe('');
  });
  test('analyse() keeps different resistors apart', () => {
    const obs = [ohm.observationFor({ V: 4, R: 10 }), ohm.observationFor({ V: 4, R: 20 })];
    expect(ohm.analyse(obs).calculations.map((c) => c.value)).toEqual(['10.00 Ω', '20.00 Ω']);
  });
  test('analyse() ignores observations without numeric data (manual notes)', () => {
    expect(ohm.analyse([{ label: 'note', value: 'x', unit: '' }]).calculations).toEqual([]);
  });
});

describe('simple pendulum', () => {
  test('small-angle formula T = 2π√(L/g)', () => {
    expect(pend.periodSmallAngle(1, 9.81)).toBeCloseTo(2.0064, 3);
    expect(pend.periodSmallAngle(0.25, 9.81) / pend.periodSmallAngle(1, 9.81)).toBeCloseTo(0.5, 10); // L/4 -> T/2
  });
  test('exact period reduces to the small-angle value for tiny amplitudes and grows with amplitude', () => {
    expect(pend.periodExact(1, 9.81, 0.1) / pend.periodSmallAngle(1, 9.81)).toBeCloseTo(1, 6);
    expect(pend.periodExact(1, 9.81, 45) / pend.periodSmallAngle(1, 9.81)).toBeCloseTo(1.0400, 3);
    expect(pend.periodExact(1, 9.81, 90) / pend.periodSmallAngle(1, 9.81)).toBeCloseTo(1.1803, 3);
  });
  test('the numerical simulation reproduces the exact period (20 oscillations) within 0.05%', () => {
    for (const [L, g, a] of [[1, 9.81, 5], [0.5, 9.81, 10], [2, 9.81, 15], [1, 1.62, 10], [1, 9.81, 45], [0.2, 24.79, 30]]) {
      const T = pend.measurePeriod({ L, g, theta0Deg: a });
      expect(Math.abs(T / pend.periodExact(L, g, a) - 1)).toBeLessThan(0.0005);
    }
  });
  test('the period does not depend on the bob mass (there is no mass parameter) and scales with 1/√g', () => {
    const earth = pend.measurePeriod({ L: 1, g: pend.PLACES.earth.g, theta0Deg: 8 });
    const moon = pend.measurePeriod({ L: 1, g: pend.PLACES.moon.g, theta0Deg: 8 });
    expect(moon / earth).toBeCloseTo(Math.sqrt(pend.PLACES.earth.g / pend.PLACES.moon.g), 2);
  });
  test('the run counts oscillations and stops at the target', () => {
    const run = pend.createRun({ L: 1, g: 9.81, theta0Deg: 10 });
    pend.advance(run, 10); // ~5 periods
    expect(run.count).toBe(4 + (run.t / 2.0064 >= 5 ? 1 : 0));
    expect(run.done).toBe(false);
    pend.advance(run, 100);
    expect(run.done).toBe(true);
    expect(run.count).toBe(20);
  });
  test('energy is conserved by the integrator (no drift in amplitude)', () => {
    const run = pend.createRun({ L: 1, g: 9.81, theta0Deg: 30, target: 1000 });
    const E = (r) => 0.5 * r.omega ** 2 + (r.g / r.L) * (1 - Math.cos(r.theta));
    const e0 = E(run);
    pend.advance(run, 60);
    expect(Math.abs(E(run) / e0 - 1)).toBeLessThan(1e-4);
  });
  test('analyse(): T² vs L slope gives g ≈ 9.81 on Earth and ≈ 1.62 on the Moon', () => {
    const mk = (L, placeKey) => {
      const g = pend.PLACES[placeKey].g;
      const run = pend.createRun({ L, g, theta0Deg: 8 });
      pend.advance(run, 200);
      return pend.observationFor({ L, placeKey, theta0Deg: 8, run });
    };
    const earth = pend.analyse([0.4, 0.6, 0.8, 1.0].map((L) => mk(L, 'earth')));
    const g = Number(earth.calculations.find((c) => c.label.startsWith('Acceleration')).value.split(' ')[0]);
    expect(g).toBeGreaterThan(9.7);
    expect(g).toBeLessThan(9.9);
    expect(earth.result).toMatch(/straight line through the origin/);
    const moon = pend.analyse([0.4, 0.8].map((L) => mk(L, 'moon')));
    expect(Number(moon.calculations[1].value.split(' ')[0])).toBeCloseTo(1.62, 1);
  });
});

describe('laws of reflection', () => {
  test('angle of reflection equals angle of incidence for every angle', () => {
    for (let i = 0; i <= 85; i += 5) expect(refl.reflectedAngle(i)).toBe(i);
  });
  test('ray geometry is mirror-symmetric about the normal and the rays have equal length', () => {
    const g = refl.rayGeometry(30, 150);
    expect(g.source.x).toBeCloseTo(-g.reflectedEnd.x, 10);
    expect(g.source.y).toBeCloseTo(g.reflectedEnd.y, 10);
    expect(Math.hypot(g.source.x, g.source.y)).toBeCloseTo(150, 8);
    const normal = refl.rayGeometry(0, 100);
    expect(normal.source.x).toBeCloseTo(0, 10);
  });
  test('pointer position converts to the angle from the normal and is clamped', () => {
    expect(refl.angleFromPointer(0, 100)).toBe(0);
    expect(refl.angleFromPointer(-100, 100)).toBe(45);
    expect(refl.angleFromPointer(-50, 86.6)).toBe(30);
    expect(refl.angleFromPointer(-100, 1)).toBe(85); // nearly flat -> clamped
    expect(refl.angleFromPointer(100, 100)).toBe(0);   // other side of the normal -> clamped
  });
  test('image distance equals object distance', () => {
    expect(refl.imageDistance(7)).toBe(7);
    expect(refl.imageObservation(7).data).toEqual({ do: 7, di: 7 });
  });
  test('analyse() reports zero mean difference and a conclusion after 3 angles', () => {
    const obs = [20, 40, 60].map(refl.angleObservation);
    const out = refl.analyse(obs);
    expect(out.calculations[0].value).toBe('0.0°');
    expect(out.result).toMatch(/∠i = ∠r/);
    expect(refl.analyse(obs.slice(0, 1)).result).toBe('');
  });
});
