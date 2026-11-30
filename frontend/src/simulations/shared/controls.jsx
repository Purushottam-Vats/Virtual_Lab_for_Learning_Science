import { useCallback, useEffect, useRef, useState } from 'react';

export function Slider({ id, label, value, min, max, step = 1, unit = '', onChange, disabled, decimals = 0 }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
        <output htmlFor={id} className="font-mono text-sm text-slate-900">{Number(value).toFixed(decimals)} {unit}</output>
      </div>
      <input
        id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}

export function Select({ id, label, value, onChange, options, disabled }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <select id={id} className="input !py-2" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function SimButton({ children, variant = 'secondary', ...props }) {
  return <button type="button" className={`${variant === 'primary' ? 'btn-primary' : 'btn-secondary'} !py-2`} {...props}>{children}</button>;
}

export function Tabs({ tabs, value, onChange, label = 'Simulation mode' }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${value === t.id ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

// Short status message under the controls (announced to screen readers).
export function useFeedback() {
  const [fb, setFb] = useState({ text: '', tone: 'info' });
  const timer = useRef(null);
  const show = useCallback((text, tone = 'info') => {
    setFb({ text, tone });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFb({ text: '', tone: 'info' }), 6000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [fb, show];
}

export function Feedback({ fb }) {
  const tones = { info: 'bg-slate-100 text-slate-700', good: 'bg-lab-50 text-lab-700', warn: 'bg-amber-50 text-amber-700' };
  return (
    <div role="status" aria-live="polite" className="min-h-[2.5rem]">
      {fb.text && <p className={`rounded-xl px-3 py-2 text-sm ${tones[fb.tone]}`}>{fb.text}</p>}
    </div>
  );
}

// Calls `fn(dtSeconds)` every animation frame while `running`. dt is clamped so a background tab cannot cause a huge jump.
export function useAnimationFrame(fn, running) {
  const saved = useRef(fn);
  useEffect(() => { saved.current = fn; });
  useEffect(() => {
    if (!running) return undefined;
    let raf; let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      saved.current(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

export function ReadoutCard({ label, value, unit, tone = 'default' }) {
  const tones = { default: 'text-slate-900', blue: 'text-brand-700', teal: 'text-lab-700' };
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`font-mono text-lg font-semibold ${tones[tone]}`}>{value}{unit && <span className="ml-1 text-sm font-normal text-slate-500">{unit}</span>}</p>
    </div>
  );
}
