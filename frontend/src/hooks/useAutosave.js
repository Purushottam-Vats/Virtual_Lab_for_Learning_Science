import { useCallback, useEffect, useRef, useState } from 'react';

export const AUTOSAVE_MS = import.meta.env?.MODE === 'test' ? 40 : 1500;

// Debounced autosave. `payload` decides WHEN to save (it is compared as JSON); `save(payload)` does the request.
// The first payload after `enabled` becomes true is treated as already saved (it was just loaded from the server).
// status: idle | pending | saving | saved | error
export default function useAutosave({ enabled, payload, save, delay = AUTOSAVE_MS }) {
  const [status, setStatus] = useState('idle');
  const latest = useRef(payload);
  const saveRef = useRef(save);
  const lastSent = useRef(null);
  const timer = useRef(null);
  latest.current = payload;
  saveRef.current = save;
  const json = JSON.stringify(payload);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const body = latest.current;
    const sent = JSON.stringify(body);
    if (sent === lastSent.current) return true;
    setStatus('saving');
    try {
      await saveRef.current(body);
      lastSent.current = sent;
      setStatus(JSON.stringify(latest.current) === sent ? 'saved' : 'pending');
      return true;
    } catch {
      setStatus('error');
      return false;
    }
  }, []);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    if (!enabled) return undefined;
    if (lastSent.current === null) { lastSent.current = json; return undefined; }
    if (json === lastSent.current) return undefined;
    setStatus('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), delay);
    return () => clearTimeout(timer.current);
  }, [json, enabled, delay]);

  // Save pending work when the tab is hidden or the page is left.
  useEffect(() => {
    if (!enabled) return undefined;
    const onHide = () => document.visibilityState === 'hidden' && flushRef.current();
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); flushRef.current(); };
  }, [enabled]);

  return { status, flush };
}
