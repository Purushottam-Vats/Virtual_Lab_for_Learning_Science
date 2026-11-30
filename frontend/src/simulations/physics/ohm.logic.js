// Ohm's law: I = V / R   (ideal battery and ammeter, voltmeter across the resistor)
export const V_MIN = 0;
export const V_MAX = 12;
export const V_STEP = 0.5;
export const R_MIN = 1;
export const R_MAX = 50;

export function current(V, R, closed = true) {
  if (!closed || !(R > 0)) return 0;
  return V / R;
}

export function observationFor({ V, R, closed = true }) {
  const I = current(V, R, closed);
  return {
    label: `Current at V = ${V.toFixed(1)} V, R = ${R} Ω`,
    value: I.toFixed(3),
    unit: 'A',
    data: { V, R, I: Number(I.toFixed(4)) },
  };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);
export const readings = (observations) => observations.filter((o) => o.data && num(o.data.V) && num(o.data.I) && num(o.data.R) && o.data.I > 0);

// Least-squares line V = R·I through the origin: R = ΣVI / ΣI²
export function fitResistance(points) {
  const sii = points.reduce((s, p) => s + p.I * p.I, 0);
  return sii === 0 ? 0 : points.reduce((s, p) => s + p.V * p.I, 0) / sii;
}

export function analyse(observations) {
  const pts = readings(observations).map((o) => o.data);
  const groups = new Map();
  pts.forEach((p) => groups.set(p.R, [...(groups.get(p.R) || []), p]));
  const calculations = [];
  [...groups.entries()].sort((a, b) => a[0] - b[0]).forEach(([R, g]) => {
    const mean = g.reduce((s, p) => s + p.V / p.I, 0) / g.length;
    calculations.push({ label: `Resistance from ${g.length} reading${g.length > 1 ? 's' : ''} (set to ${R} Ω)`, expression: 'R = V ÷ I (mean)', value: `${mean.toFixed(2)} Ω` });
  });
  let result = '';
  const best = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  if (best && best.length >= 3) {
    const R = fitResistance(best);
    result = `For the same resistor, V ÷ I stayed constant (R ≈ ${R.toFixed(2)} Ω) and the V-I graph is a straight line through the origin. Current is directly proportional to voltage, so Ohm's law is verified.`;
  }
  return { calculations, result };
}
