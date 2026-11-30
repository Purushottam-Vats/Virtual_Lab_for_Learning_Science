import { useCallback, useEffect, useRef, useState } from 'react';
import { speechLang } from '../translations';
import { recognitionSupported } from '../utils/speech';

// Voice input. `onText(text, isFinal)` is called while the person speaks. Errors are returned as a code:
// 'not-allowed', 'no-speech', 'network' (Chrome sends audio to an online service), 'language-not-supported', 'failed'.
export default function useSpeechRecognition({ lang, onText }) {
  const supported = recognitionSupported();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const rec = useRef(null);
  const cb = useRef(onText);
  useEffect(() => { cb.current = onText; });

  const stop = useCallback(() => { try { rec.current?.stop(); } catch { /* already stopped */ } }, []);
  const start = useCallback(() => {
    if (!supported) return;
    setError('');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = speechLang(lang);
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim();
      const final = Array.from(e.results).every((x) => x.isFinal);
      cb.current?.(text, final);
    };
    r.onerror = (e) => setError(['not-allowed', 'service-not-allowed', 'no-speech', 'network', 'language-not-supported', 'audio-capture'].includes(e.error) ? e.error : 'failed');
    r.onend = () => setListening(false);
    rec.current = r;
    try { r.start(); setListening(true); } catch { setError('failed'); setListening(false); }
  }, [supported, lang]);

  useEffect(() => () => { try { rec.current?.abort(); } catch { /* ignore */ } }, []);
  return { supported, listening, error, start, stop };
}
