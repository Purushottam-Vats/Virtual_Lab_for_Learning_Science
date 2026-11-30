import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Feedback, Select, SimButton, useFeedback } from '../shared/controls';
import { FOODS, ORGANS_EXTRA, STAGES, STATE_LABEL, journey, observationFor } from './digestive.logic';

// where the food is drawn at each stage (SVG coordinates)
const ANCHORS = [[210, 44], [210, 98], [228, 152], [210, 252], [264, 250], [236, 332]];
const STATE_STYLE = { intact: 'bg-slate-100 text-slate-700', partial: 'bg-amber-50 text-amber-700', absorbed: 'bg-lab-50 text-lab-700', waste: 'bg-orange-50 text-orange-700' };

export default function DigestiveSystem({ api }) {
  const [food, setFood] = useState('rice');
  const [stage, setStage] = useState(0);
  const [extra, setExtra] = useState(null); // liver / pancreas info
  const [fb, show] = useFeedback();
  const st = STAGES[stage];
  const rows = journey(food, stage);
  const [bx, by] = ANCHORS[stage];
  const active = (id) => (st.id === id ? { stroke: '#f59e0b', strokeWidth: 4 } : {});
  const go = (i) => { setStage(Math.max(0, Math.min(STAGES.length - 1, i))); setExtra(null); };

  const record = () => {
    const res = api.record(observationFor(food, stage));
    show(res.ok ? `Recorded: ${FOODS[food].name} in the ${st.name.toLowerCase()}.` : 'You already recorded this stage for this food.', res.ok ? 'good' : 'warn');
  };

  const Organ = ({ id, label, children }) => (
    <g role="button" tabIndex={0} aria-label={`${label}${st.id === id ? ' (current stage)' : ''}`} style={{ cursor: 'pointer' }}
      onClick={() => go(STAGES.findIndex((s) => s.id === id))} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go(STAGES.findIndex((s) => s.id === id)))}>
      {children}
    </g>
  );
  const Extra = ({ id, label, children }) => (
    <g role="button" tabIndex={0} aria-label={label} style={{ cursor: 'pointer' }} onClick={() => setExtra(ORGANS_EXTRA.find((o) => o.id === id))}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setExtra(ORGANS_EXTRA.find((o) => o.id === id)))}>
      {children}
    </g>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-end">
        <Select id="dg-food" label="Choose a food" value={food} onChange={(v) => { setFood(v); setStage(0); setExtra(null); }} options={Object.entries(FOODS).map(([k, f]) => ({ value: k, label: f.name }))} />
        <div className="flex flex-wrap gap-2">
          <SimButton onClick={() => go(stage - 1)} disabled={stage === 0}><ChevronLeft size={16} aria-hidden="true" /> Previous</SimButton>
          <SimButton variant="primary" onClick={() => go(stage + 1)} disabled={stage === STAGES.length - 1}>Next stage <ChevronRight size={16} aria-hidden="true" /></SimButton>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 365" className="w-full" role="group" aria-label={`Human digestive system. ${FOODS[food].name} is now in the ${st.name}`}>
          <rect x="120" y="14" width="180" height="344" rx="60" fill="#fdf2e9" stroke="#f1d9c4" strokeWidth="2" />
          {/* liver and pancreas */}
          <Extra id="liver" label="Liver"><path d="M110,120 C130,100 200,108 212,128 C215,160 196,182 150,176 C118,170 98,142 110,120 Z" fill="#a1473a" opacity=".85" /><text x="150" y="146" fontSize="10" fill="#fff" fontWeight="600" textAnchor="middle">Liver</text></Extra>
          <Extra id="pancreas" label="Pancreas"><path d="M196,196 C215,186 262,188 276,198 C262,208 214,210 196,196 Z" fill="#e9b872" /><text x="236" y="203" fontSize="8.5" fill="#5b3a0a" textAnchor="middle" fontWeight="600">Pancreas</text></Extra>
          {/* canal: oesophagus, stomach, intestines, rectum */}
          <Organ id="mouth" label="Mouth"><ellipse cx="210" cy="40" rx="30" ry="18" fill="#f48fb1" {...active('mouth')} /><path d="M192,40 Q210,52 228,40" fill="none" stroke="#880e4f" strokeWidth="2" /></Organ>
          <Organ id="oesophagus" label="Oesophagus"><path d="M210,58 V128" stroke="#e57373" strokeWidth="15" strokeLinecap="round" fill="none" /><path d="M210,58 V128" stroke={st.id === 'oesophagus' ? '#f59e0b' : 'transparent'} strokeWidth="19" strokeLinecap="round" fill="none" opacity=".5" /></Organ>
          <Organ id="stomach" label="Stomach"><path d="M206,126 C250,118 290,150 270,184 C252,206 220,190 214,170 C208,154 196,140 206,126 Z" fill="#ef9a9a" stroke="#c0392b" strokeWidth="2" {...active('stomach')} /></Organ>
          <Organ id="large-intestine" label="Large intestine"><path d="M162,312 V224 Q162,214 172,214 H254 Q264,214 264,224 V312" fill="none" stroke="#c8a27a" strokeWidth="17" strokeLinejoin="round" /><path d="M162,312 V224 Q162,214 172,214 H254 Q264,214 264,224 V312" fill="none" stroke={st.id === 'large-intestine' ? '#f59e0b' : 'transparent'} strokeWidth="21" strokeLinejoin="round" opacity=".45" /></Organ>
          <Organ id="small-intestine" label="Small intestine"><path d="M184,236 H238 Q246,236 246,244 Q246,252 238,252 H186 Q178,252 178,260 Q178,268 186,268 H238 Q246,268 246,276 Q246,284 238,284 H190 Q182,284 182,292 Q182,298 190,298 H234" fill="none" stroke="#f0a060" strokeWidth="11" strokeLinecap="round" /><path d="M184,236 H238 Q246,236 246,244 Q246,252 238,252 H186 Q178,252 178,260 Q178,268 186,268 H238 Q246,268 246,276 Q246,284 238,284 H190 Q182,284 182,292 Q182,298 190,298 H234" fill="none" stroke={st.id === 'small-intestine' ? '#f59e0b' : 'transparent'} strokeWidth="15" strokeLinecap="round" opacity=".5" /></Organ>
          <Organ id="rectum" label="Rectum"><path d="M264,312 Q264,326 238,332" stroke="#a1887f" strokeWidth="14" strokeLinecap="round" fill="none" /><path d="M264,312 Q264,326 238,332" stroke={st.id === 'rectum' ? '#f59e0b' : 'transparent'} strokeWidth="18" strokeLinecap="round" fill="none" opacity=".5" /></Organ>
          {/* labels */}
          <g fontSize="9.5" fill="#475569" pointerEvents="none">
            <text x="248" y="44">Mouth</text><text x="226" y="86">Oesophagus</text><text x="284" y="160">Stomach</text>
            <text x="276" y="268">Large</text><text x="276" y="279">intestine</text><text x="108" y="266" textAnchor="end">Small</text><text x="108" y="277" textAnchor="end">intestine</text><text x="272" y="345">Rectum</text>
          </g>
          {/* the food */}
          <g style={{ transform: `translate(${bx}px, ${by}px)`, transition: 'transform .9s ease-in-out' }} pointerEvents="none">
            <circle r="9" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
            <text y="3.5" fontSize="8" textAnchor="middle" fill="#fff" fontWeight="700">{FOODS[food].name[0]}</text>
          </g>
        </svg>
      </div>

      <div className="flex gap-1.5" aria-label="Stage progress" role="group">
        {STAGES.map((s, i) => (
          <button key={s.id} type="button" onClick={() => go(i)} aria-label={`Go to ${s.name}`} aria-current={i === stage ? 'step' : undefined}
            className={`h-2 flex-1 rounded-full ${i < stage ? 'bg-lab-500' : i === stage ? 'bg-amber-500' : 'bg-slate-200'}`} />
        ))}
      </div>

      {extra ? (
        <div className="rounded-xl bg-slate-50 p-4"><h3 className="font-semibold text-slate-900">{extra.name}</h3><p className="mt-1 text-sm text-slate-700">{extra.role}</p></div>
      ) : (
        <div className="rounded-xl bg-slate-50 p-4">
          <h3 className="font-semibold text-slate-900">Stage {stage + 1} of {STAGES.length}: {st.name}</h3>
          <p className="mt-1 text-sm text-slate-700">{st.role}</p>
          <p className="mt-1 text-sm text-slate-600"><strong>Digestive juices:</strong> {st.juice}</p>
          <ul className="mt-3 space-y-2">
            {rows.map((r) => (
              <li key={r.nutrient} className="rounded-lg bg-white p-3 text-sm ring-1 ring-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2"><strong>{r.name}</strong><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATE_STYLE[r.state]}`}>{STATE_LABEL[r.state]}</span></div>
                <p className="mt-1 text-slate-600">{r.text}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3"><SimButton variant="primary" onClick={record}>Record this stage</SimButton></div>
        </div>
      )}
      <Feedback fb={fb} />
      <p className="text-xs text-slate-500">Click an organ in the picture to jump to it. Click the liver or pancreas to read about the glands that help digestion.</p>
    </div>
  );
}
