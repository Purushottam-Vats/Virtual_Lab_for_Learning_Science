import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Feedback, SimButton, useFeedback } from '../shared/controls';
import { INDICATORS, SAMPLES, indicatorById, observationFor, sampleById, testOutcome } from './indicators.logic';

const TUBE_W = 36;
const cx = (k) => 42 + k * 56;

export default function AcidBaseIndicators({ api }) {
  const [selected, setSelected] = useState(INDICATORS[0].id);
  const [tubes, setTubes] = useState({}); // sampleId -> indicatorId
  const [fb, show] = useFeedback();

  const tested = SAMPLES.filter((s) => tubes[s.id]);
  const recorded = (sampleId) => api.observations.some((o) => o.data?.sample === sampleId && o.data?.indicator === tubes[sampleId]);

  const addIndicator = (s) => {
    if (tubes[s.id]) return show(`${s.name} already has an indicator in it. Press "Fresh sample" to test it again with a different one.`, 'warn');
    setTubes((t) => ({ ...t, [s.id]: selected }));
    show(`Added ${indicatorById(selected).name} to ${s.name}.`, 'info');
  };
  const rinse = (id) => setTubes((t) => { const n = { ...t }; delete n[id]; return n; });
  const record = (s) => {
    const res = api.record(observationFor(s.id, tubes[s.id]));
    show(res.ok ? `Recorded: ${s.name} + ${indicatorById(tubes[s.id]).name}.` : 'This test is already in your observations.', res.ok ? 'good' : 'warn');
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700" id="ind-label">1. Choose an indicator</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="ind-label">
          {INDICATORS.map((i) => (
            <button key={i.id} type="button" role="radio" aria-checked={selected === i.id} onClick={() => setSelected(i.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${selected === i.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
              {i.name}
            </button>
          ))}
        </div>
      </div>

      <p className="text-sm font-medium text-slate-700">2. Click a test tube to add two drops (or a strip) of the chosen indicator</p>
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 235" className="w-full" role="group" aria-label="Rack of seven test tubes with sample solutions">
          <rect x="14" y="108" width="392" height="9" rx="4" fill="#cbd5e1" />
          {SAMPLES.map((s, k) => {
            const ind = tubes[s.id] ? testOutcome(s.id, tubes[s.id]) : null;
            const liquid = ind && ind.kind === 'solution' ? ind.hex : s.tint;
            const x = cx(k) - TUBE_W / 2;
            return (
              <g key={s.id} role="button" tabIndex={0} aria-label={`${s.name}${ind ? `, tested with ${ind.indicator.name}: ${ind.name}` : ', untested. Add indicator'}`}
                style={{ cursor: 'pointer' }} onClick={() => addIndicator(s)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), addIndicator(s))}>
                <rect x={x - 6} y="30" width={TUBE_W + 12} height="172" fill="transparent" />
                <clipPath id={`tube-${s.id}`}><path d={`M${x},40 V170 a${TUBE_W / 2},${TUBE_W / 2} 0 0 0 ${TUBE_W},0 V40 z`} /></clipPath>
                <g clipPath={`url(#tube-${s.id})`}>
                  <rect x={x} y="100" width={TUBE_W} height="110" fill={liquid} style={{ transition: 'fill .8s' }} />
                </g>
                <path d={`M${x},40 V170 a${TUBE_W / 2},${TUBE_W / 2} 0 0 0 ${TUBE_W},0 V40`} fill="none" stroke="#64748b" strokeWidth="2.5" />
                <ellipse cx={cx(k)} cy="40" rx={TUBE_W / 2 + 3} ry="3" fill="none" stroke="#64748b" strokeWidth="2" />
                {ind && ind.kind === 'paper' && <rect x={cx(k) - 5} y="22" width="10" height="100" rx="2" fill={ind.hex} stroke="#475569" strokeWidth="1" style={{ transition: 'fill .8s' }} />}
                {ind && ind.kind === 'paper' && <rect x={cx(k) - 5} y="22" width="10" height="22" fill="#fff" opacity=".55" />}
                <text x={cx(k)} y="222" fontSize="10.5" textAnchor="middle" fill="#334155">{s.short}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <Feedback fb={fb} />

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">3. Observe and record</h3>
        {tested.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">No tests yet. Pick an indicator and click a test tube.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-100">
            {tested.map((s) => {
              const o = testOutcome(s.id, tubes[s.id]);
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-slate-300" style={{ background: o.hex }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{s.name} + {o.indicator.name}</p>
                    <p className="text-slate-600">Colour: <strong>{o.name}</strong> - so {o.says}.</p>
                  </div>
                  <div className="flex gap-2">
                    {recorded(s.id)
                      ? <span className="inline-flex items-center gap-1 text-xs font-medium text-lab-700"><CheckCircle2 size={14} aria-hidden="true" /> Recorded</span>
                      : <SimButton variant="primary" onClick={() => record(s)}>Record</SimButton>}
                    <SimButton onClick={() => rinse(s.id)} aria-label={`Fresh sample of ${s.name}`}>Fresh sample</SimButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-slate-500">Some colours fit more than one kind of solution (for example phenolphthalein is colourless in acids <em>and</em> in water). Test each sample with more than one indicator before you decide.</p>
      </div>
    </div>
  );
}
