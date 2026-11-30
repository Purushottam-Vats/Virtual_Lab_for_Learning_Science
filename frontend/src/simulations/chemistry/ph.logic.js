// Universal indicator colours by integer pH (standard textbook chart).
export const CHART = [
  { pH: 0, name: 'Red', hex: '#e53935' }, { pH: 1, name: 'Red', hex: '#e8332e' }, { pH: 2, name: 'Red', hex: '#ec4a2c' },
  { pH: 3, name: 'Orange-red', hex: '#f06a22' }, { pH: 4, name: 'Orange', hex: '#f68a1b' }, { pH: 5, name: 'Yellow-orange', hex: '#f9b61e' },
  { pH: 6, name: 'Yellow', hex: '#f5df2a' }, { pH: 7, name: 'Green', hex: '#5cb85c' }, { pH: 8, name: 'Blue-green', hex: '#2aa89a' },
  { pH: 9, name: 'Blue', hex: '#2f7fd1' }, { pH: 10, name: 'Indigo', hex: '#4b4fc4' }, { pH: 11, name: 'Violet', hex: '#6a3fb5' },
  { pH: 12, name: 'Dark violet', hex: '#5a2f9e' }, { pH: 13, name: 'Dark violet', hex: '#4b2784' }, { pH: 14, name: 'Dark violet', hex: '#3d1f6d' },
];

export const SAMPLES = [
  { id: 'gastric', name: 'Gastric juice', short: 'Gastric juice', pH: 1.5, tint: '#f3efe0' },
  { id: 'lemon', name: 'Lemon juice', short: 'Lemon juice', pH: 2.2, tint: '#f6e7a0' },
  { id: 'vinegar', name: 'Vinegar', short: 'Vinegar', pH: 2.9, tint: '#f3ead7' },
  { id: 'milk', name: 'Milk', short: 'Milk', pH: 6.5, tint: '#fbfaf4' },
  { id: 'water', name: 'Pure water', short: 'Water', pH: 7.0, tint: '#dff1f8' },
  { id: 'baking-soda', name: 'Baking soda solution', short: 'Baking soda', pH: 8.3, tint: '#eef3f6' },
  { id: 'soap', name: 'Soap solution', short: 'Soap', pH: 10.0, tint: '#eceff4' },
  { id: 'bleach', name: 'Bleach', short: 'Bleach', pH: 12.5, tint: '#f1f5d8' },
];

export const sampleById = (id) => SAMPLES.find((s) => s.id === id);

// Nearest chart colour (half-way values round up, like reading a chart)
export function universalColor(pH) {
  const i = Math.max(0, Math.min(14, Math.floor(pH + 0.5)));
  return CHART[i];
}

export const hydrogenConcentration = (pH) => 10 ** -pH; // mol/L
export const timesMoreAcidic = (pHa, pHb) => 10 ** (pHb - pHa); // how many times more acidic a is than b (pHa < pHb)

export const classify = (pH) => (pH < 6.5 ? 'acidic' : pH <= 7.5 ? 'neutral' : 'basic');

export function estimateFeedback(estimate, actual) {
  const diff = Math.abs(estimate - actual);
  if (diff <= 0.5) return { tone: 'good', text: 'Spot on! The colour chart reading matches the actual pH.' };
  if (diff <= 1.5) return { tone: 'good', text: `Close - you were ${diff.toFixed(1)} pH units away. Compare the colour with the neighbouring chart squares.` };
  return { tone: 'warn', text: `You were ${diff.toFixed(1)} pH units away. Look carefully at the colour chart again.` };
}

export function observationFor(sampleId, estimate) {
  const s = sampleById(sampleId);
  return {
    label: `${s.name} (universal indicator)`,
    value: `pH ${s.pH.toFixed(1)} - ${classify(s.pH)}`,
    unit: '',
    data: { sample: sampleId, pH: s.pH, estimate },
  };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function analyse(observations) {
  const rows = observations.filter((o) => o.data && num(o.data.pH)).map((o) => ({ name: o.label.replace(' (universal indicator)', ''), pH: o.data.pH }));
  const calculations = [];
  let result = '';
  if (rows.length >= 1) {
    const sorted = [...rows].sort((a, b) => a.pH - b.pH);
    const lo = sorted[0];
    const hi = sorted[sorted.length - 1];
    calculations.push({ label: 'Hydrogen-ion concentration of the most acidic sample', expression: `[H⁺] = 10^(−pH), pH = ${lo.pH.toFixed(1)}`, value: `${hydrogenConcentration(lo.pH).toExponential(1)} mol/L` });
    if (sorted.length >= 2 && hi.pH - lo.pH > 0) {
      const t = timesMoreAcidic(lo.pH, hi.pH);
      calculations.push({ label: `${lo.name} compared with ${hi.name}`, expression: `10^(${hi.pH.toFixed(1)} − ${lo.pH.toFixed(1)})`, value: `${t >= 100 ? Math.round(t).toLocaleString('en-IN') : t.toFixed(1)} times more acidic` });
    }
    if (sorted.length >= 3) result = `From most acidic to most basic: ${sorted.map((r) => `${r.name} (pH ${r.pH.toFixed(1)})`).join(', ')}. A pH below 7 is acidic, 7 is neutral and above 7 is basic; each pH unit is a ten-fold change in H⁺ concentration.`;
  }
  return { calculations, result };
}
