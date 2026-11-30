// Simple pendulum: θ'' = -(g/L) sin θ, integrated with velocity Verlet (stable, 2nd order).
export const PLACES = {
  earth: { name: 'Earth', g: 9.81 },
  moon: { name: 'Moon', g: 1.62 },
  jupiter: { name: 'Jupiter', g: 24.79 },
};
export const OSCILLATIONS = 20;
export const L_MIN = 0.2;
export const L_MAX = 2.0;

const rad = (d) => (d * Math.PI) / 180;

export const periodSmallAngle = (L, g) => 2 * Math.PI * Math.sqrt(L / g);

// Exact period for any amplitude: T = 2π√(L/g) / AGM(1, cos(θ0/2))
export function periodExact(L, g, theta0Deg) {
  let a = 1;
  let b = Math.cos(rad(theta0Deg) / 2);
  for (let i = 0; i < 30 && Math.abs(a - b) > 1e-14; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return periodSmallAngle(L, g) / a;
}

export function createRun({ L, g, theta0Deg, target = OSCILLATIONS }) {
  return { L, g, theta: rad(theta0Deg), omega: 0, t: 0, count: 0, target, done: false, measuredTime: null };
}

const accel = (theta, L, g) => -(g / L) * Math.sin(theta);

// Advances the run by dt simulated seconds. One oscillation is counted each time the bob returns to
// its starting extreme (angular velocity changes from + to -); the crossing time is interpolated.
export function advance(run, dt, h = 0.002) {
  let remaining = dt;
  while (remaining > 1e-12 && !run.done) {
    const step = Math.min(h, remaining);
    const a0 = accel(run.theta, run.L, run.g);
    const thetaNew = run.theta + run.omega * step + 0.5 * a0 * step * step;
    const omegaNew = run.omega + 0.5 * (a0 + accel(thetaNew, run.L, run.g)) * step;
    if (run.omega > 0 && omegaNew <= 0) {
      run.count += 1;
      if (run.count >= run.target) {
        run.measuredTime = run.t + step * (run.omega / (run.omega - omegaNew));
        run.done = true;
      }
    }
    run.theta = thetaNew;
    run.omega = omegaNew;
    run.t += step;
    remaining -= step;
  }
  return run;
}

// Whole experiment in one call (used by tests and for "what should I expect" checks).
export function measurePeriod({ L, g, theta0Deg, n = OSCILLATIONS }) {
  const run = createRun({ L, g, theta0Deg, target: n });
  advance(run, n * periodExact(L, g, theta0Deg) * 1.2);
  return run.measuredTime / n;
}

export function observationFor({ L, placeKey, theta0Deg, run }) {
  const place = PLACES[placeKey];
  const T = run.measuredTime / run.target;
  return {
    label: `Time period at L = ${L.toFixed(2)} m${placeKey === 'earth' ? '' : ` (${place.name})`}`,
    value: T.toFixed(3),
    unit: 's',
    data: { L, g: place.g, theta0: theta0Deg, n: run.target, t: Number(run.measuredTime.toFixed(3)), T: Number(T.toFixed(4)) },
  };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);
export const readings = (obs) => obs.filter((o) => o.data && num(o.data.L) && num(o.data.T) && num(o.data.g));

export function analyse(observations) {
  const pts = readings(observations).map((o) => o.data);
  const groups = new Map();
  pts.forEach((p) => groups.set(p.g, [...(groups.get(p.g) || []), p]));
  const calculations = [];
  let result = '';
  [...groups.entries()].forEach(([g, group]) => {
    if (group.length < 2) return;
    const sll = group.reduce((s, p) => s + p.L * p.L, 0);
    const slope = group.reduce((s, p) => s + p.L * p.T * p.T, 0) / sll; // T² = slope·L (through origin)
    const gEst = (4 * Math.PI * Math.PI) / slope;
    const place = Object.values(PLACES).find((x) => x.g === g)?.name || `g = ${g}`;
    calculations.push({ label: `Slope of T² against L (${place})`, expression: 'T² = slope × L', value: `${slope.toFixed(3)} s²/m` });
    calculations.push({ label: `Acceleration due to gravity (${place})`, expression: 'g = 4π² ÷ slope', value: `${gEst.toFixed(2)} m/s²` });
    if (group.length >= 3 && !result) {
      result = `T² is proportional to L (the T²-L graph is a straight line through the origin). From the slope, g ≈ ${gEst.toFixed(2)} m/s² (${place}). The mass of the bob does not appear in the formula.`;
    }
  });
  return { calculations, result };
}
