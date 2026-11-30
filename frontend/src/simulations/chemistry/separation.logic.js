// Which separation method works for which mixture. Every mixture has exactly one method that separates it
// completely; some methods give a partial separation; everything else fails with a reason.
export const COMPONENTS = {
  sand: { name: 'Sand', color: '#c9a66b', shape: 'dot', density: 2.6 },
  water: { name: 'Water', color: '#6bb8e6', shape: 'liquid', density: 1 },
  salt: { name: 'Salt', color: '#f4f4f4', shape: 'crystal', density: 2.1 },
  iron: { name: 'Iron filings', color: '#4b5058', shape: 'speck', density: 7.8 },
  nh4cl: { name: 'Ammonium chloride', color: '#ece3c9', shape: 'crystal', density: 1.5 },
  oil: { name: 'Oil', color: '#f2c94c', shape: 'liquid', density: 0.9 },
  husk: { name: 'Husk', color: '#a3a060', shape: 'flake', density: 0.2 },
  grain: { name: 'Grain', color: '#d9a441', shape: 'grain', density: 1.3 },
};

export const MIXTURES = [
  { id: 'sand-water', name: 'Sand + water', A: 'sand', B: 'water', source: [{ c: 'sand', share: 0.35, form: 'solid' }, { c: 'water', share: 0.65, form: 'liquid' }] },
  { id: 'salt-water', name: 'Salt + water', A: 'salt', B: 'water', source: [{ c: 'salt', share: 0.3, form: 'dissolved' }, { c: 'water', share: 0.7, form: 'liquid' }] },
  { id: 'iron-sand', name: 'Iron filings + sand', A: 'iron', B: 'sand', source: [{ c: 'iron', share: 0.4, form: 'solid' }, { c: 'sand', share: 0.6, form: 'solid' }] },
  { id: 'nh4cl-salt', name: 'Ammonium chloride + salt', A: 'nh4cl', B: 'salt', source: [{ c: 'nh4cl', share: 0.5, form: 'solid' }, { c: 'salt', share: 0.5, form: 'solid' }] },
  { id: 'oil-water', name: 'Oil + water', A: 'oil', B: 'water', source: [{ c: 'oil', share: 0.4, form: 'liquid' }, { c: 'water', share: 0.6, form: 'liquid' }] },
  { id: 'husk-grain', name: 'Husk + grain', A: 'husk', B: 'grain', source: [{ c: 'husk', share: 0.4, form: 'solid' }, { c: 'grain', share: 0.6, form: 'solid' }] },
];

export const METHODS = [
  { id: 'filtration', name: 'Filtration' },
  { id: 'evaporation', name: 'Evaporation' },
  { id: 'magnet', name: 'Magnetic separation' },
  { id: 'sublimation', name: 'Sublimation' },
  { id: 'separating-funnel', name: 'Separating funnel' },
  { id: 'winnowing', name: 'Winnowing' },
  { id: 'decantation', name: 'Decantation' },
];

const p = (c, share, form) => ({ c, share, form });

const OUTCOMES = {
  'sand-water|filtration': { quality: 'complete',
    explanation: 'Sand does not dissolve and its particles are too big to pass through the tiny pores of the filter paper, so it stays behind as the residue. Water passes through as the filtrate.',
    left: { tag: 'Residue (on filter paper)', parts: [p('sand', 1, 'solid')] }, right: { tag: 'Filtrate (in beaker)', parts: [p('water', 1, 'liquid')] } },
  'sand-water|decantation': { quality: 'partial',
    explanation: 'Sand settles at the bottom, so most of the water can be poured off. But some water stays with the wet sand and fine sand is carried over with the water. Filtration separates them better.',
    left: { tag: 'Left in the beaker', parts: [p('sand', 1, 'solid'), p('water', 0.15, 'liquid')] }, right: { tag: 'Poured off', parts: [p('water', 1, 'liquid'), p('sand', 0.2, 'solid')] } },
  'salt-water|evaporation': { quality: 'complete',
    explanation: 'Heating makes the water evaporate and escape as vapour, but the salt does not evaporate, so white salt crystals are left in the dish.',
    left: { tag: 'Residue (in dish)', parts: [p('salt', 1, 'solid')] }, right: { tag: 'Water vapour escapes', parts: [] } },
  'iron-sand|magnet': { quality: 'complete',
    explanation: 'Iron is attracted by a magnet and sand is not, so the iron filings cling to the magnet and the sand is left behind.',
    left: { tag: 'Stuck to the magnet', parts: [p('iron', 1, 'solid')] }, right: { tag: 'Left behind', parts: [p('sand', 1, 'solid')] } },
  'nh4cl-salt|sublimation': { quality: 'complete',
    explanation: 'Ammonium chloride changes straight from solid to vapour on heating (sublimation) and turns back to solid on a cool surface. Common salt does not sublime, so it stays in the dish.',
    left: { tag: 'Sublimate (cool funnel)', parts: [p('nh4cl', 1, 'solid')] }, right: { tag: 'Residue (in dish)', parts: [p('salt', 1, 'solid')] } },
  'oil-water|separating-funnel': { quality: 'complete',
    explanation: 'Oil and water do not mix, and oil is lighter so it floats as the upper layer. Opening the tap lets the heavier water drain out first, leaving the oil in the funnel.',
    left: { tag: 'Oil (stays in funnel)', parts: [p('oil', 1, 'liquid')] }, right: { tag: 'Water (drained out)', parts: [p('water', 1, 'liquid')] } },
  'oil-water|decantation': { quality: 'partial',
    explanation: 'The oil floats on top so it can be poured off, but it is hard to stop exactly at the boundary: some water always goes with the oil. A separating funnel does this properly.',
    left: { tag: 'Left in the beaker', parts: [p('water', 1, 'liquid'), p('oil', 0.15, 'liquid')] }, right: { tag: 'Poured off', parts: [p('oil', 1, 'liquid'), p('water', 0.2, 'liquid')] } },
  'husk-grain|winnowing': { quality: 'complete',
    explanation: 'Husk is much lighter than grain. When the mixture is dropped in a breeze, the wind carries the light husk away and the heavier grain falls straight down.',
    left: { tag: 'Blown away (husk)', parts: [p('husk', 1, 'solid')] }, right: { tag: 'Falls down (grain)', parts: [p('grain', 1, 'solid')] } },
};

const SPECIFIC_REASON = {
  'salt-water|filtration': 'Salt is dissolved in the water. Its particles are far smaller than the pores of filter paper, so the salt passes through together with the water. Filtration only removes undissolved solids.',
  'salt-water|decantation': 'The salt is dissolved, so there is nothing to settle and nothing to pour off separately.',
  'iron-sand|filtration': 'There is no liquid here. Filtration separates an insoluble solid from a liquid.',
  'oil-water|filtration': 'Oil and water are both liquids and both pass through filter paper.',
  'oil-water|evaporation': 'Heating would just boil the water away and leave the oil. You lose the water and may spoil the oil.',
  'sand-water|evaporation': 'The water would evaporate, but this only gives you back the sand with no way to collect the water. Filtration is better: it keeps both parts.',
  'husk-grain|magnet': 'Neither husk nor grain is magnetic, so the magnet attracts nothing.',
};

const METHOD_REASON = {
  filtration: 'Filtration separates an insoluble solid from a liquid. This mixture does not contain that combination.',
  evaporation: 'Evaporation recovers a dissolved solid from a solution. This mixture is not a solid dissolved in a liquid.',
  magnet: 'A magnet attracts only magnetic materials such as iron. Neither part of this mixture is magnetic.',
  sublimation: 'Sublimation works when one solid turns straight into vapour on heating and the other does not. Neither part of this mixture does that.',
  'separating-funnel': 'A separating funnel separates two liquids that do not mix. This mixture is not made of two such liquids.',
  winnowing: 'Winnowing uses moving air to blow away light particles from heavier ones. The parts of this mixture are not dry solids of clearly different weight.',
  decantation: 'Decantation pours a liquid off a settled solid or a heavier liquid. This mixture has no liquid layer that can be poured off on its own.',
};

export const mixtureById = (id) => MIXTURES.find((m) => m.id === id);
export const methodById = (id) => METHODS.find((m) => m.id === id);

export function attempt(mixtureId, methodId) {
  const mixture = mixtureById(mixtureId);
  const method = methodById(methodId);
  const hit = OUTCOMES[`${mixtureId}|${methodId}`];
  if (hit) return { mixture, method, ...hit };
  return {
    mixture, method, quality: 'none',
    explanation: SPECIFIC_REASON[`${mixtureId}|${methodId}`] || METHOD_REASON[methodId],
    left: { tag: 'Mixture unchanged', parts: mixture.source.map((s) => ({ ...s })) },
    right: { tag: 'Nothing separated', parts: [] },
  };
}

const QUALITY_TEXT = { complete: 'Separated completely', partial: 'Only partly separated', none: 'Not separated' };

export function observationFor(a) {
  const detail = a.quality === 'none' ? 'method not suitable for this mixture' : `${a.left.tag.toLowerCase()}; ${a.right.tag.toLowerCase()}`;
  return {
    label: `${a.mixture.name}: ${a.method.name}`,
    value: `${QUALITY_TEXT[a.quality]} - ${detail}`.slice(0, 200),
    unit: '',
    data: { mixture: a.mixture.id, method: a.method.id, quality: a.quality },
  };
}

export function analyse(observations) {
  const tried = observations.filter((o) => o.data && o.data.mixture && o.data.method);
  const good = tried.filter((o) => o.data.quality === 'complete');
  const calculations = [];
  if (tried.length) calculations.push({ label: 'Attempts that separated completely', expression: 'successful attempts ÷ all attempts', value: `${good.length} of ${tried.length}` });
  let result = '';
  if (good.length >= 2) {
    const names = good.map((o) => `${mixtureById(o.data.mixture).name.toLowerCase()} by ${methodById(o.data.method).name.toLowerCase()}`);
    result = `The right method depends on the properties of the mixture's parts: ${names.join('; ')}.`;
  }
  return { calculations, result };
}

// Deterministic pseudo-random positions so the scene is stable between renders.
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
