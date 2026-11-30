// Journey of food through the alimentary canal. Nutrient states follow the standard school textbook account.
export const STAGES = [
  { id: 'mouth', name: 'Mouth', juice: 'Saliva (salivary amylase)', role: 'Teeth chew the food and saliva moistens it. Salivary amylase starts breaking down starch.' },
  { id: 'oesophagus', name: 'Oesophagus (food pipe)', juice: 'Mucus only', role: 'Waves of muscle contraction (peristalsis) push the food down to the stomach. No digestion happens here.' },
  { id: 'stomach', name: 'Stomach', juice: 'Hydrochloric acid and pepsin', role: 'Muscular walls churn the food. Acid kills germs and pepsin starts digesting proteins.' },
  { id: 'small-intestine', name: 'Small intestine', juice: 'Bile, pancreatic juice and intestinal juice', role: 'The main site of digestion and absorption. Bile (made in the liver) and enzymes from the pancreas finish digesting starch, proteins and fats; villi absorb the nutrients into the blood.' },
  { id: 'large-intestine', name: 'Large intestine', juice: 'None (mucus)', role: 'Absorbs most of the remaining water and salts. What is left forms solid waste.' },
  { id: 'rectum', name: 'Rectum', juice: 'None', role: 'Stores the waste (faeces) until it leaves the body through the anus (egestion).' },
];

export const ORGANS_EXTRA = [
  { id: 'liver', name: 'Liver', role: 'Makes bile, which is stored in the gall bladder. Bile does not contain enzymes but breaks large fat globules into tiny droplets (emulsification).' },
  { id: 'pancreas', name: 'Pancreas', role: 'Releases pancreatic juice into the small intestine. It contains enzymes that digest starch, proteins and fats.' },
];

export const FOODS = {
  rice: { name: 'Rice', nutrients: ['starch', 'fibre'] },
  dal: { name: 'Dal', nutrients: ['protein', 'starch', 'fibre'] },
  milk: { name: 'Milk', nutrients: ['fat', 'protein'] },
};

export const NUTRIENT_NAMES = { starch: 'Starch', protein: 'Protein', fat: 'Fat', fibre: 'Fibre' };

const T = (state, text) => ({ state, text });

// index = stage index in STAGES
const NUTRIENT_STAGES = {
  starch: [
    T('partial', 'Salivary amylase begins turning starch into sugar (maltose). Chew rice for a while and it tastes slightly sweet.'),
    T('partial', 'No change: food only passes through.'),
    T('partial', 'Stomach acid stops salivary amylase, so starch digestion pauses.'),
    T('absorbed', 'Pancreatic amylase and other enzymes finish the job: starch → glucose, absorbed into the blood through the villi.'),
    T('absorbed', 'Already absorbed: nothing left to digest.'),
    T('absorbed', 'Already absorbed.'),
  ],
  protein: [
    T('intact', 'Chewing only makes pieces smaller. No chemical digestion of protein yet.'),
    T('intact', 'No change: food only passes through.'),
    T('partial', 'Pepsin and hydrochloric acid break proteins into shorter chains (peptides).'),
    T('absorbed', 'Trypsin and other enzymes split peptides into amino acids, which are absorbed into the blood.'),
    T('absorbed', 'Already absorbed: nothing left to digest.'),
    T('absorbed', 'Already absorbed.'),
  ],
  fat: [
    T('intact', 'No fat digestion in the mouth.'),
    T('intact', 'No change: food only passes through.'),
    T('intact', 'Churning breaks fat into larger droplets, but very little is digested here.'),
    T('absorbed', 'Bile emulsifies fat into tiny droplets; pancreatic lipase turns it into fatty acids and glycerol, which are absorbed.'),
    T('absorbed', 'Already absorbed: nothing left to digest.'),
    T('absorbed', 'Already absorbed.'),
  ],
  fibre: [
    T('intact', 'Fibre (roughage) cannot be digested by humans.'),
    T('intact', 'No change: food only passes through.'),
    T('intact', 'Fibre is not digested by stomach juices.'),
    T('intact', 'Fibre passes through the small intestine unchanged.'),
    T('waste', 'Water is absorbed from the leftover fibre, forming solid waste. Fibre helps the large intestine work well.'),
    T('waste', 'Waste is stored here and leaves the body through the anus.'),
  ],
};

export const STATE_LABEL = { intact: 'Not digested yet', partial: 'Partly digested', absorbed: 'Digested and absorbed', waste: 'Leftover waste' };

export const stageAt = (index) => STAGES[Math.max(0, Math.min(STAGES.length - 1, index))];

export function journey(foodId, stageIndex) {
  const food = FOODS[foodId];
  return food.nutrients.map((n) => ({ nutrient: n, name: NUTRIENT_NAMES[n], ...NUTRIENT_STAGES[n][stageIndex] }));
}

export function observationFor(foodId, stageIndex) {
  const stage = STAGES[stageIndex];
  const rows = journey(foodId, stageIndex);
  return {
    label: `${FOODS[foodId].name}: ${stage.name}`.slice(0, 100),
    value: rows.map((r) => `${r.name} ${STATE_LABEL[r.state].toLowerCase()}`).join('; ').slice(0, 200),
    unit: '',
    data: { food: foodId, stage: stage.id },
  };
}

export function analyse(observations) {
  const seen = observations.filter((o) => o.data && o.data.food && o.data.stage);
  const stages = new Set(seen.map((o) => o.data.stage));
  const calculations = [];
  if (seen.length) calculations.push({ label: 'Stages of the food\'s journey studied', expression: 'distinct stages recorded', value: `${stages.size} of ${STAGES.length}` });
  let result = '';
  if (stages.size >= 3) {
    result = 'Digestion begins in the mouth (starch) and the stomach (protein), but most digestion and nearly all absorption of nutrients happen in the small intestine. Undigested fibre moves on to the large intestine and leaves as waste.';
  }
  return { calculations, result };
}
