export const PARTS = [
  { id: 'cell-wall', name: 'Cell wall', plantOnly: true, color: '#7cb342',
    does: 'A rigid outer layer made of cellulose. It gives the cell its fixed shape, protects it and supports the whole plant.',
    fact: 'Animal cells have no cell wall, which is why they are softer and can change shape.' },
  { id: 'cell-membrane', name: 'Cell membrane', plantOnly: false, color: '#f48fb1',
    does: 'A thin, flexible layer just inside the wall. It controls which substances enter and leave the cell.',
    fact: 'It is selectively permeable: water and nutrients can pass but harmful substances are kept out.' },
  { id: 'cytoplasm', name: 'Cytoplasm', plantOnly: false, color: '#e8f5e9',
    does: 'The jelly-like fluid that fills the cell. Many of the cell\'s chemical reactions take place here, and it holds the organelles in place.',
    fact: 'In living plant cells the cytoplasm slowly flows, carrying chloroplasts around the cell.' },
  { id: 'nucleus', name: 'Nucleus', plantOnly: false, color: '#7e57c2',
    does: 'The control centre of the cell. It contains the DNA, which carries instructions for the cell\'s activities and for inheritance.',
    fact: 'Without a nucleus most cells cannot grow, repair themselves or divide.' },
  { id: 'chloroplast', name: 'Chloroplast', plantOnly: true, color: '#2e7d32',
    does: 'Green structures containing chlorophyll. They capture light energy and use it to make food (glucose) by photosynthesis.',
    fact: 'Chloroplasts are found mainly in leaf cells, and are absent from root cells deep in the soil.' },
  { id: 'vacuole', name: 'Large central vacuole', plantOnly: true, color: '#81d4fa',
    does: 'A big sac filled with cell sap. It stores water, nutrients and waste, and pushes against the wall to keep the cell firm (turgid).',
    fact: 'When a plant loses water the vacuoles shrink and the plant wilts. Animal cells have only tiny vacuoles.' },
];

export const partById = (id) => PARTS.find((p) => p.id === id);

export const PROMPTS = [
  { partId: 'nucleus', prompt: 'Click the part that controls the cell and contains DNA.' },
  { partId: 'chloroplast', prompt: 'Click the part where photosynthesis takes place.' },
  { partId: 'cell-wall', prompt: 'Click the rigid layer that gives the plant cell its shape.' },
  { partId: 'vacuole', prompt: 'Click the part that stores water and keeps the cell firm.' },
  { partId: 'cell-membrane', prompt: 'Click the thin layer that controls what enters and leaves the cell.' },
  { partId: 'cytoplasm', prompt: 'Click the jelly-like fluid where many reactions take place.' },
];

export const plantOnlyParts = () => PARTS.filter((p) => p.plantOnly).map((p) => p.id);

export function observationFor(part) {
  return { label: `${part.name} identified`, value: part.does.split('. ')[0].replace(/\.$/, ''), unit: '', data: { part: part.id, plantOnly: part.plantOnly } };
}

export function analyse(observations) {
  const ids = [...new Set(observations.filter((o) => o.data && o.data.part).map((o) => o.data.part))];
  const calculations = [{ label: 'Cell parts identified', expression: 'distinct parts recorded', value: `${ids.length} of ${PARTS.length}` }];
  const onlyPlant = ids.filter((id) => partById(id)?.plantOnly).map((id) => partById(id).name.toLowerCase());
  let result = '';
  if (ids.length >= 3) {
    result = `I identified ${ids.length} parts of the plant cell.${onlyPlant.length ? ` The ${onlyPlant.join(', ')} ${onlyPlant.length > 1 ? 'are' : 'is'} found in plant cells but not in animal cells.` : ''}`;
  }
  return { calculations, result };
}
