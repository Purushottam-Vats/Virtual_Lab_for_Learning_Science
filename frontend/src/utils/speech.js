// Text-to-speech helpers. One shared speaker, so pressing "Listen" on a second item stops the first.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { speechLang } from '../translations';

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
export const recognitionSupported = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// Browsers cut off long utterances, so text is spoken sentence by sentence (also lets us highlight progress).
export function chunkText(text, max = 180) {
  const sentences = String(text || '').replace(/\s+/g, ' ').trim().match(/[^.!?।॥]+[.!?।॥]*/g) || [];
  const out = [];
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (s.length <= max) { out.push(s); continue; }
    let rest = s;
    while (rest.length > max) {
      let cut = rest.lastIndexOf(' ', max);
      if (cut < max / 2) cut = max;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

// Prefers an exact match (kn-IN), then any voice for the same language (kn-*).
export function pickVoice(voices, bcp47) {
  const norm = (v) => String(v.lang || '').replace('_', '-').toLowerCase();
  const want = bcp47.toLowerCase();
  const prefix = want.split('-')[0];
  return voices.find((v) => norm(v) === want) || voices.find((v) => norm(v) === prefix || norm(v).startsWith(`${prefix}-`)) || null;
}

let state = { id: null, index: -1 };
let token = 0;
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export function stopSpeech() {
  token += 1;
  if (speechSupported()) window.speechSynthesis.cancel();
  set({ id: null, index: -1 });
}

// items: string or string[] (e.g. the steps of a procedure).
export function speak(id, items, { lang = 'en', rate = 0.9 } = {}) {
  stopSpeech();
  if (!speechSupported()) return false;
  const list = (Array.isArray(items) ? items : [items]).map((t) => String(t || '')).filter(Boolean);
  const chunks = list.flatMap((text, item) => chunkText(text).map((c) => ({ text: c, item })));
  if (!chunks.length) return false;
  const my = ++token;
  const synth = window.speechSynthesis;
  const bcp = speechLang(lang);
  const voice = pickVoice(synth.getVoices() || [], bcp);
  set({ id, index: chunks[0].item });
  chunks.forEach((c, i) => {
    const u = new window.SpeechSynthesisUtterance(c.text);
    u.lang = voice ? voice.lang : bcp;
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onstart = () => { if (my === token) set({ id, index: c.item }); };
    u.onend = () => { if (my === token && i === chunks.length - 1) set({ id: null, index: -1 }); };
    u.onerror = () => { if (my === token) set({ id: null, index: -1 }); };
    synth.speak(u);
  });
  return true;
}

export function useSpeaking(id) {
  const s = useSyncExternalStore(subscribe, () => state);
  return { speaking: s.id === id, index: s.id === id ? s.index : -1 };
}

// 'unsupported' | 'unknown' (voices not loaded yet) | 'missing' (no voice for this language) | 'ok'
export function useVoiceStatus(lang) {
  const [voices, setVoices] = useState(() => (speechSupported() ? window.speechSynthesis.getVoices() : []));
  useEffect(() => {
    if (!speechSupported()) return undefined;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', load);
    return () => synth.removeEventListener?.('voiceschanged', load); // keep our own reference: the global may be gone by cleanup time
  }, []);
  if (!speechSupported()) return 'unsupported';
  if (voices.length === 0) return 'unknown';
  return pickVoice(voices, speechLang(lang)) ? 'ok' : 'missing';
}

export function useStopOnUnmount() { useEffect(() => stopSpeech, []); }
