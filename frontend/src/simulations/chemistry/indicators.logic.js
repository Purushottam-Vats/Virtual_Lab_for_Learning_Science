// Predefined, textbook-consistent colour outcomes. Each indicator is a list of pH segments; the sample's
// pH decides the segment. `possible` lists which kinds of solution could give that colour, so students
// must combine two or more indicators to be sure (e.g. phenolphthalein is colourless in both acids and neutral water).
export const SAMPLES = [
  { id: 'lemon', name: 'Lemon juice', short: 'Lemon juice', pH: 2.2, tint: '#f6e7a0' },
  { id: 'vinegar', name: 'Vinegar', short: 'Vinegar', pH: 2.9, tint: '#f3ead7' },
  { id: 'water', name: 'Pure water', short: 'Water', pH: 7.0, tint: '#dff1f8' },
  { id: 'baking-soda', name: 'Baking soda solution', short: 'Baking soda', pH: 8.3, tint: '#eef3f6' },
  { id: 'soap', name: 'Soap solution', short: 'Soap', pH: 10.0, tint: '#eceff4' },
  { id: 'hcl', name: 'Dilute hydrochloric acid', short: 'Dil. HCl', pH: 1.0, tint: '#edf6fa' },
  { id: 'naoh', name: 'Dilute sodium hydroxide', short: 'Dil. NaOH', pH: 12.5, tint: '#edf6fa' },
];

const A = 'acidic', N = 'neutral', B = 'basic';

export const INDICATORS = [
  { id: 'red-litmus', name: 'Red litmus paper', kind: 'paper', segments: [
    { upTo: 7.5, name: 'Stays red', hex: '#c0392b', says: 'it is not basic (acidic or neutral)', possible: [A, N] },
    { upTo: Infinity, name: 'Turns blue', hex: '#3f51b5', says: 'it is basic', possible: [B] }] },
  { id: 'blue-litmus', name: 'Blue litmus paper', kind: 'paper', segments: [
    { upTo: 6.5, name: 'Turns red', hex: '#c0392b', says: 'it is acidic', possible: [A] },
    { upTo: Infinity, name: 'Stays blue', hex: '#3f51b5', says: 'it is not acidic (neutral or basic)', possible: [N, B] }] },
  { id: 'phenolphthalein', name: 'Phenolphthalein', kind: 'solution', segments: [
    { upTo: 8.2, name: 'Colourless', hex: '#f5f9fc', says: 'it is not basic (acidic or neutral)', possible: [A, N] },
    { upTo: 9.0, name: 'Very pale pink', hex: '#f8d7e6', says: 'it is weakly basic', possible: [B] },
    { upTo: Infinity, name: 'Pink', hex: '#e8559a', says: 'it is basic', possible: [B] }] },
  { id: 'methyl-orange', name: 'Methyl orange', kind: 'solution', segments: [
    { upTo: 3.1, name: 'Red', hex: '#d93025', says: 'it is acidic', possible: [A] },
    { upTo: 4.4, name: 'Orange', hex: '#f08a24', says: 'it is weakly acidic', possible: [A] },
    { upTo: Infinity, name: 'Yellow', hex: '#f6d743', says: 'it is not strongly acidic (neutral or basic)', possible: [N, B] }] },
  { id: 'turmeric', name: 'Turmeric paper (natural)', kind: 'paper', segments: [
    { upTo: 8.0, name: 'Stays yellow', hex: '#e8b923', says: 'it is not basic (acidic or neutral)', possible: [A, N] },
    { upTo: 9.0, name: 'Turns orange-red', hex: '#d9731f', says: 'it is basic', possible: [B] },
    { upTo: Infinity, name: 'Turns reddish-brown', hex: '#9c3d1b', says: 'it is basic', possible: [B] }] },
  { id: 'china-rose', name: 'China rose extract (natural)', kind: 'solution', segments: [
    { upTo: 5, name: 'Dark pink', hex: '#c2185b', says: 'it is acidic', possible: [A] },
    { upTo: 7.5, name: 'Light pink', hex: '#e9a3c4', says: 'it is not basic (acidic or neutral)', possible: [A, N] },
    { upTo: 9.5, name: 'Greyish green', hex: '#8fae8b', says: 'it is basic', possible: [B] },
    { upTo: Infinity, name: 'Green', hex: '#43a047', says: 'it is basic', possible: [B] }] },
];

export const sampleById = (id) => SAMPLES.find((s) => s.id === id);
export const indicatorById = (id) => INDICATORS.find((i) => i.id === id);

export const classify = (pH) => (pH < 6.5 ? A : pH <= 7.5 ? N : B);

export function testOutcome(sampleId, indicatorId) {
  const sample = sampleById(sampleId);
  const indicator = indicatorById(indicatorId);
  if (!sample || !indicator) return null;
  const seg = indicator.segments.find((s) => sample.pH < s.upTo);
  return { sample, indicator, kind: indicator.kind, ...seg };
}

export function observationFor(sampleId, indicatorId) {
  const o = testOutcome(sampleId, indicatorId);
  return { label: `${o.sample.name} + ${o.indicator.name}`, value: o.name, unit: '', data: { sample: sampleId, indicator: indicatorId } };
}

// What can we conclude about a solution from the colours seen so far? (intersection of the possibilities)
export function conclude(results) {
  let possible = [A, N, B];
  results.forEach((r) => { possible = possible.filter((p) => r.possible.includes(p)); });
  return possible;
}

export function describeConclusion(possible, n) {
  if (possible.length === 1) return possible[0];
  if (possible.length === 0) return 'inconsistent';
  return `not certain yet (${possible.join(' or ')}) - ${n === 1 ? 'try another indicator' : 'try a different kind of indicator'}`;
}

export function analyse(observations) {
  const bySample = new Map();
  observations.forEach((o) => {
    if (!o.data || !o.data.sample) return;
    const t = testOutcome(o.data.sample, o.data.indicator);
    if (t) bySample.set(o.data.sample, [...(bySample.get(o.data.sample) || []), t]);
  });
  const calculations = [];
  const certain = [];
  bySample.forEach((tests, id) => {
    const verdict = describeConclusion(conclude(tests), tests.length);
    calculations.push({ label: `${sampleById(id).name}`, expression: `combined result of ${tests.length} indicator${tests.length > 1 ? 's' : ''}`, value: verdict });
    if (['acidic', 'neutral', 'basic'].includes(verdict)) certain.push({ name: sampleById(id).name, verdict });
  });
  let result = '';
  if (certain.length >= 2) {
    const group = (v) => certain.filter((c) => c.verdict === v).map((c) => c.name.toLowerCase());
    const parts = ['acidic', 'neutral', 'basic'].filter((v) => group(v).length).map((v) => `${group(v).join(', ')} ${group(v).length > 1 ? 'are' : 'is'} ${v}`);
    result = `Using more than one indicator on each sample: ${parts.join('; ')}.`;
  }
  return { calculations, result };
}
