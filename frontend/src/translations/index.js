// Central translation system. Components never contain language conditions: they call t('key', 'English text').
//  - en.js is generated from the source code by `npm run i18n:extract`, so the English text lives next to the code
//  - kn.js and hi.js are written by hand against the same keys (a test fails if a key or a {placeholder} is missing)
//  - a missing translation falls back to English, so a half-translated screen is still complete
import en from './en';
// Kannada and Hindi are separate chunks that are downloaded only when that language is chosen (the service worker precaches
// them, so they also work offline). English is always loaded and is the fallback.
const LOADERS = { kn: () => import('./kn'), hi: () => import('./hi') };

export const LANGS = [
  { code: 'en', label: 'English', speech: 'en-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', speech: 'kn-IN' },
  { code: 'hi', label: 'हिन्दी', speech: 'hi-IN' },
];
export const DICTIONARIES = { en, kn: null, hi: null };
export const isLoaded = (l) => !!DICTIONARIES[l];
export async function loadDictionary(l) {
  if (DICTIONARIES[l] || !LOADERS[l]) return;
  DICTIONARIES[l] = (await LOADERS[l]()).default;
}
export const isLang = (l) => LANGS.some((x) => x.code === l);
export const speechLang = (l) => (LANGS.find((x) => x.code === l) || LANGS[0]).speech;

function interpolate(text, vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
}

export function translate(lang, key, fallback, vars) {
  const text = (DICTIONARIES[lang] && DICTIONARIES[lang][key]) ?? DICTIONARIES.en[key] ?? fallback ?? key;
  return interpolate(text, vars);
}

// For code that runs outside React (e.g. the API layer building an error message).
let current = 'en';
export const setCurrentLang = (l) => { current = isLang(l) ? l : 'en'; };
export const getCurrentLang = () => current;
export const tr = (key, fallback, vars) => translate(current, key, fallback, vars);
