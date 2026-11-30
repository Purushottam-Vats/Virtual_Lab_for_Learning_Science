import { useState } from 'react';
import { CHART, SAMPLES, classify, estimateFeedback, hydrogenConcentration, observationFor, sampleById, universalColor } from './ph.logic';
import { Feedback, SimButton, useFeedback } from '../shared/controls';

const cx = (k) => 38 + k * 49;

export default function PhScale({ api }) {
  const [sampleId, setSampleId] = useState(null);
  const [dosed, setDosed] = useState({});      // sampleId -> true once indicator was added
  const [estimate, setEstimate] = useState(null);
  const [revealed, setRevealed] = useState({}); // sampleId -> estimate that was checked
  const [fb, show] = useFeedback();

  const s = sampleId ? sampleById(sampleId) : null;
  const color = s && dosed[s.id] ? universalColor(s.pH) : null;
  const done = s && revealed[s.id] !== undefined;
  const recordedIds = api.observations.map((o) => o.data?.sample).filter(Boolean);

  const choose = (id) => { setSampleId(id); setEstimate(revealed[id] ?? null); };
  const addIndicator = () => { setDosed((d) => ({ ...d, [s.id]: true })); show('Universal indicator added. Compare the colour with the chart below.', 'info'); };
  const check = () => {
    if (estimate === null) return show('Click the colour on the chart that matches your solution first.', 'warn');
    setRevealed((r) => ({ ...r, [s.id]: estimate }));
    const f = estimateFeedback(estimate, s.pH);
    show(`${f.text} The actual pH of ${s.name.toLowerCase()} is ${s.pH.toFixed(1)} (${classify(s.pH)}).`, f.tone);
  };
  const record = () => {
    const res = api.record(observationFor(s.id, revealed[s.id]));
    show(res.ok ? `Recorded: ${s.name}, pH ${s.pH.toFixed(1)}.` : 'Already recorded. Try another sample.', res.ok ? 'good' : 'warn');
  };

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-slate-700">1. Choose a sample</p>
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 215" className="w-full" role="group" aria-label="Eight sample test tubes">
          {SAMPLES.map((x, k) => {
            const c = dosed[x.id] ? universalColor(x.pH).hex : x.tint;
            const left = cx(k) - 16;
            return (
              <g key={x.id} role="button" tabIndex={0} aria-pressed={sampleId === x.id} aria-label={`${x.name}${dosed[x.id] ? ', indicator added' : ''}`} style={{ cursor: 'pointer' }}
                onClick={() => choose(x.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), choose(x.id))}>
                <rect x={left - 8} y="14" width="48" height="170" rx="8" fill={sampleId === x.id ? '#dbeafe' : 'transparent'} />
                <clipPath id={`ph-${x.id}`}><path d={`M${left},34 V140 a16,16 0 0 0 32,0 V34 z`} /></clipPath>
                <g clipPath={`url(#ph-${x.id})`}><rect x={left} y="80" width="32" height="90" fill={c} style={{ transition: 'fill .8s' }} /></g>
                <path d={`M${left},34 V140 a16,16 0 0 0 32,0 V34`} fill="none" stroke="#64748b" strokeWidth="2.5" />
                <text x={cx(k)} y="198" fontSize="10" textAnchor="middle" fill="#334155">{x.short}</text>
              </g>
            );
          })}
        </svg>
      </div>

      {s ? (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4">
          <p className="text-sm text-slate-700"><strong>{s.name}</strong> selected.</p>
          {!dosed[s.id] ? (
            <SimButton variant="primary" onClick={addIndicator}>2. Add universal indicator</SimButton>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-700">3. Match the colour: click the chart square that looks the same ({color.name})</p>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]" role="group" aria-label="Universal indicator colour chart">
                {CHART.map((c) => (
                  <button key={c.pH} type="button" disabled={done} aria-pressed={estimate === c.pH} aria-label={`pH ${c.pH}, ${c.name}`} onClick={() => setEstimate(c.pH)}
                    className={`rounded-lg py-2 text-xs font-semibold text-white ring-offset-1 transition ${estimate === c.pH ? 'ring-2 ring-slate-900' : ''}`} style={{ background: c.hex, textShadow: c.pH > 5 && c.pH < 8 ? '0 0 2px #0008' : 'none', color: c.pH === 6 ? '#4b4200' : '#fff' }}>
                    {c.pH}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!done && <SimButton variant="primary" onClick={check}>Check my reading</SimButton>}
                {done && !recordedIds.includes(s.id) && <SimButton variant="primary" onClick={record}>Record in observations</SimButton>}
                {done && recordedIds.includes(s.id) && <span className="text-sm font-medium text-lab-700">Recorded ✓</span>}
              </div>
              {done && <p className="font-mono text-sm text-slate-700">pH = {s.pH.toFixed(1)} &nbsp;|&nbsp; [H⁺] = {hydrogenConcentration(s.pH).toExponential(1)} mol/L &nbsp;|&nbsp; {classify(s.pH)}</p>}
            </>
          )}
        </div>
      ) : <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Click a test tube to begin.</p>}
      <Feedback fb={fb} />

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">pH scale</h3>
        <svg viewBox="0 0 420 92" className="w-full" role="img" aria-label="The pH scale from 0 to 14 with the samples you have checked">
          {CHART.map((c) => <rect key={c.pH} x={20 + c.pH * 27.14} y="38" width="27.4" height="20" fill={c.hex} />)}
          {CHART.map((c) => <text key={c.pH} x={20 + c.pH * 27.14 + 13.5} y="72" fontSize="10" textAnchor="middle" fill="#475569">{c.pH}</text>)}
          <text x="20" y="14" fontSize="10" fill="#475569">acidic</text>
          <text x="210" y="14" fontSize="10" textAnchor="middle" fill="#475569">neutral</text>
          <text x="400" y="14" fontSize="10" textAnchor="end" fill="#475569">basic</text>
          {SAMPLES.filter((x) => revealed[x.id] !== undefined).map((x, n) => {
            const px = 20 + (x.pH + 0.5) * 27.14;
            return (
              <g key={x.id}>
                <line x1={px} x2={px} y1="22" y2="38" stroke="#0f172a" />
                <circle cx={px} cy="22" r="3.5" fill="#0f172a" />
                <text x={px} y={n % 2 ? 86 : 88} fontSize="9" textAnchor="middle" fill="#0f172a" fontWeight="600" transform={`rotate(0 ${px} 86)`}>{x.short}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
