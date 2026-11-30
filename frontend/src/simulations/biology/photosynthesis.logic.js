// Rate of photosynthesis in Hydrilla, measured by counting oxygen bubbles per minute.
// Light intensity falls with the square of the distance from the lamp (inverse-square law); the rate rises
// with intensity but levels off (saturates) because other factors then limit it.
export const D_MIN = 10;
export const D_MAX = 100;
export const RATE_MAX = 32;   // bubbles per minute with plenty of light and CO2
export const HALF_SAT = 0.3;  // relative intensity at which the rate is half of its maximum
export const NO_CO2_FACTOR = 0.25;

export const relativeIntensity = (d) => (D_MIN / d) ** 2; // 1.0 at 10 cm

export function bubbleRate(d, { bicarbonate = true } = {}) {
  const I = relativeIntensity(d);
  return RATE_MAX * (I / (I + HALF_SAT)) * (bicarbonate ? 1 : NO_CO2_FACTOR);
}

export const bubblesIn = (d, seconds, opts) => Math.round((bubbleRate(d, opts) * seconds) / 60);

export function observationFor({ d, bicarbonate, count, seconds }) {
  const rate = Math.round((count * 60) / seconds);
  return {
    label: `Bubbles per minute with lamp at ${d} cm${bicarbonate ? '' : ' (no sodium bicarbonate)'}`,
    value: String(rate),
    unit: 'bubbles/min',
    data: { d, rate, bicarbonate },
  };
}

// ---- starch test on leaves ----
export const STARCH_STEPS = [
  'Two leaves: one kept in sunlight, one kept in the dark (covered with black paper).',
  'Boil each leaf in water for about a minute. This kills the leaf and softens it.',
  'Boil each leaf in alcohol in a water bath. This removes the green chlorophyll and the leaf turns pale.',
  'Rinse each leaf with warm water to soften it again.',
  'Add a few drops of iodine solution to each leaf.',
];

const LEAF = {
  light: ['#4caf50', '#2e7d32', '#e9eccf', '#eef0d8', '#1d2a5c'],
  dark: ['#6aa84f', '#3e7d3a', '#e9eccf', '#eef0d8', '#c9a14a'],
};
export const leafColor = (leaf, step) => LEAF[leaf][Math.max(0, Math.min(4, step))];

export function starchObservation(leaf) {
  return leaf === 'light'
    ? { label: 'Iodine test: leaf kept in light', value: 'Blue-black: starch present', unit: '', data: { leaf: 'light', starch: true } }
    : { label: 'Iodine test: leaf kept in the dark', value: 'Stays brown: no starch', unit: '', data: { leaf: 'dark', starch: false } };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function analyse(observations) {
  const rates = observations.filter((o) => o.data && num(o.data.d) && num(o.data.rate) && o.data.bicarbonate).map((o) => o.data).sort((a, b) => a.d - b.d);
  const leaves = observations.filter((o) => o.data && typeof o.data.starch === 'boolean');
  const calculations = [];
  let result = '';
  if (rates.length >= 2) {
    const near = rates[0]; const far = rates[rates.length - 1];
    calculations.push({ label: `Rate at ${near.d} cm compared with ${far.d} cm`, expression: `${near.rate} ÷ ${far.rate}`, value: far.rate > 0 ? `${(near.rate / far.rate).toFixed(1)} times faster` : 'far lamp gave no bubbles' });
  }
  if (rates.length >= 3) result = 'The closer the lamp (the brighter the light), the more oxygen bubbles are released per minute, so the rate of photosynthesis increases with light intensity. At very short distances the rate levels off because other factors, such as the amount of carbon dioxide, become limiting.';
  if (leaves.length >= 2) result += `${result ? ' ' : ''}The leaf kept in light contained starch (blue-black with iodine) but the leaf kept in the dark did not, showing that photosynthesis needs light.`;
  return { calculations, result };
}
