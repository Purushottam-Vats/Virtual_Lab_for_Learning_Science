import { useId, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Feedback, SimButton, useFeedback } from '../shared/controls';
import { COMPONENTS, METHODS, MIXTURES, attempt, observationFor, seededRandom } from './separation.logic';

function Particle({ shape, color, x, y, r }) {
  const common = { fill: color, stroke: '#64748b', strokeWidth: 0.4 };
  if (shape === 'speck') return <rect x={x} y={y} width="3.4" height="1.8" transform={`rotate(${r * 180} ${x} ${y})`} {...common} />;
  if (shape === 'crystal') return <rect x={x} y={y} width="3.6" height="3.6" transform={`rotate(${r * 90} ${x} ${y})`} fill={color} stroke="#94a3b8" strokeWidth="0.6" />;
  if (shape === 'flake') return <rect x={x} y={y} width="6" height="2" rx="1" transform={`rotate(${r * 180} ${x} ${y})`} {...common} />;
  if (shape === 'grain') return <ellipse cx={x} cy={y} rx="2.8" ry="1.7" transform={`rotate(${r * 60 - 30} ${x} ${y})`} {...common} />;
  return <circle cx={x} cy={y} r="2.3" {...common} />;
}

// One beaker-like container drawing its `parts` ({c, share, form}) deterministically.
function Container({ x, y, w, h, parts, seed, tag }) {
  const id = useId();
  const rnd = seededRandom(seed);
  const liquids = parts.filter((p) => p.form === 'liquid' || p.form === 'dissolved').filter((p) => p.form === 'liquid')
    .sort((a, b) => COMPONENTS[b.c].density - COMPONENTS[a.c].density);
  let top = y + h; // fill from the bottom
  const layers = liquids.map((p) => { const lh = h * 0.7 * p.share; top -= lh; return { p, y: top, h: lh }; });
  const liquidTop = layers.length ? Math.min(...layers.map((l) => l.y)) : y + h;
  const solids = parts.filter((p) => p.form === 'solid');
  const dissolved = parts.filter((p) => p.form === 'dissolved');
  const outline = `M${x},${y} V${y + h - 9} Q${x},${y + h} ${x + 9},${y + h} H${x + w - 9} Q${x + w},${y + h} ${x + w},${y + h - 9} V${y}`;
  return (
    <g>
      <clipPath id={`c${id}`}><path d={`${outline} z`} /></clipPath>
      <g clipPath={`url(#c${id})`}>
        {layers.map((l, i) => <rect key={i} x={x} y={l.y} width={w} height={l.h + 2} fill={COMPONENTS[l.p.c].color} opacity={COMPONENTS[l.p.c].density < 1 ? 0.8 : 0.55} />)}
        {dissolved.map((p) => Array.from({ length: Math.round(18 * p.share) }, (_, i) => (
          <circle key={`${p.c}${i}`} cx={x + 6 + rnd() * (w - 12)} cy={liquidTop + 6 + rnd() * Math.max(4, y + h - liquidTop - 10)} r="1.3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.4" />
        )))}
        {solids.map((p) => Array.from({ length: Math.round(34 * p.share) }, (_, i) => (
          <Particle key={`${p.c}${i}`} shape={COMPONENTS[p.c].shape} color={COMPONENTS[p.c].color} x={x + 6 + rnd() * (w - 12)} y={y + h - 8 - rnd() * h * 0.3} r={rnd()} />
        )))}
      </g>
      <path d={outline} fill="none" stroke="#475569" strokeWidth="2.5" />
      <text x={x + w / 2} y={y - 6} fontSize="10" textAnchor="middle" fill="#334155" fontWeight="600">{tag}</text>
    </g>
  );
}

export default function SeparationOfMixtures({ api }) {
  const [mixtureId, setMixtureId] = useState(MIXTURES[0].id);
  const [methodId, setMethodId] = useState(null);
  const [result, setResult] = useState(null);
  const [runs, setRuns] = useState(0);
  const [fb, show] = useFeedback();
  const mixture = MIXTURES.find((m) => m.id === mixtureId);
  const seed = mixtureId.length * 97 + 13;
  const source = useMemo(() => mixture.source, [mixture]);
  const compNames = `${COMPONENTS[mixture.A].name} and ${COMPONENTS[mixture.B].name}`;

  const pickMixture = (id) => { setMixtureId(id); setResult(null); };
  const run = () => {
    if (!methodId) return show('Choose a separation method first.', 'warn');
    setResult(attempt(mixtureId, methodId));
    setRuns((n) => n + 1);
  };
  const record = () => {
    const res = api.record(observationFor(result));
    show(res.ok ? 'Recorded in your observations.' : 'You already recorded this mixture and method.', res.ok ? 'good' : 'warn');
  };
  const tone = result && { complete: 'bg-lab-50 text-lab-700', partial: 'bg-amber-50 text-amber-700', none: 'bg-red-50 text-red-700' }[result.quality];
  const heading = result && { complete: 'Separated completely', partial: 'Only partly separated', none: 'This method does not work here' }[result.quality];

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700" id="mx-label">1. Choose a mixture</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="mx-label">
          {MIXTURES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mixtureId === m.id} onClick={() => pickMixture(m.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${mixtureId === m.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{m.name}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700" id="md-label">2. Choose a method</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="md-label">
          {METHODS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={methodId === m.id} onClick={() => setMethodId(m.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${methodId === m.id ? 'bg-lab-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{m.name}</button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 200" className="w-full" role="img" aria-label={result ? `${mixture.name} after ${result.method.name}: ${heading}` : `${mixture.name} before separation`}>
          <Container x={22} y={50} w={96} h={130} parts={source} seed={seed} tag={mixture.name} />
          <g>
            <line x1="132" y1="118" x2="196" y2="118" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#sp)" />
            <defs><marker id="sp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#94a3b8" /></marker></defs>
            <text x="164" y="104" fontSize="10" textAnchor="middle" fill="#334155" fontWeight="600">{methodId ? METHODS.find((m) => m.id === methodId).name : '?'}</text>
          </g>
          {result ? (
            <g key={runs} className="sim-fade">
              <Container x={210} y={50} w={92} h={130} parts={result.left.parts} seed={seed + 1} tag={result.left.tag} />
              <Container x={314} y={50} w={92} h={130} parts={result.right.parts} seed={seed + 2} tag={result.right.tag} />
            </g>
          ) : (
            <text x="308" y="118" fontSize="12" textAnchor="middle" fill="#94a3b8">Result appears here</text>
          )}
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <SimButton variant="primary" onClick={run}>3. Separate the mixture <ArrowRight size={16} aria-hidden="true" /></SimButton>
        {result && <SimButton onClick={record}>Record observation</SimButton>}
      </div>
      <Feedback fb={fb} />
      {result && (
        <div className={`rounded-xl px-4 py-3 text-sm ${tone}`} role="status">
          <p className="font-semibold">{heading}</p>
          <p className="mt-1 text-slate-700">{result.explanation}</p>
        </div>
      )}
      {!result && <p className="text-xs text-slate-500">This mixture contains {compNames}. Think about how they differ before choosing a method.</p>}
    </div>
  );
}
