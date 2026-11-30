import { useMemo, useRef, useState } from 'react';
import LineGraph from '../shared/LineGraph';
import { Feedback, ReadoutCard, SimButton, Slider, Tabs, useAnimationFrame, useFeedback } from '../shared/controls';
import { D_MAX, D_MIN, RATE_MAX, STARCH_STEPS, bubbleRate, bubblesIn, leafColor, observationFor, relativeIntensity, starchObservation } from './photosynthesis.logic';

const RUN_SECONDS = 60;
const SPEEDUP = 6; // 60 simulated seconds take 10 real seconds
const lampX = (d) => 128 - ((d - D_MIN) / (D_MAX - D_MIN)) * 104;

function LightExperiment({ api }) {
  const [d, setD] = useState(30);
  const [bicarb, setBicarb] = useState(true);
  const [phase, setPhase] = useState('idle'); // idle | counting | done
  const [simTime, setSimTime] = useState(0);
  const [bubbles, setBubbles] = useState([]); // ids of bubbles currently rising
  const [result, setResult] = useState(null);
  const [fb, show] = useFeedback();
  const spawned = useRef(0);
  const nextId = useRef(0);

  const opts = { bicarbonate: bicarb };
  const rate = bubbleRate(d, opts);
  const intensity = relativeIntensity(d);
  const glow = Math.min(0.85, 0.12 + Math.sqrt(intensity) * 0.75);

  // The simulated clock lives in a ref and is advanced inside the frame callback (never inside a setState
  // updater, which React may run twice in development and would double-count bubbles).
  const clock = useRef(0);
  useAnimationFrame((dt) => {
    const next = Math.min(RUN_SECONDS, clock.current + dt * SPEEDUP);
    clock.current = next;
    const shouldHave = Math.floor((rate * next) / 60);
    while (spawned.current < shouldHave) {
      spawned.current += 1;
      const id = nextId.current++;
      setBubbles((b) => [...b.slice(-12), id]);
      setTimeout(() => setBubbles((b) => b.filter((x) => x !== id)), 2200);
    }
    setSimTime(next);
    if (next >= RUN_SECONDS) {
      setPhase('done');
      setResult({ d, bicarbonate: bicarb, count: bubblesIn(d, RUN_SECONDS, opts), seconds: RUN_SECONDS });
    }
  }, phase === 'counting');

  const start = () => { spawned.current = 0; clock.current = 0; setSimTime(0); setBubbles([]); setResult(null); setPhase('counting'); };
  const reset = () => { clock.current = 0; setPhase('idle'); setSimTime(0); setResult(null); setBubbles([]); };
  const counted = phase === 'done' ? result.count : Math.floor((rate * simTime) / 60);

  const record = () => {
    const res = api.record(observationFor(result));
    show(res.ok ? `Recorded: ${result.count} bubbles in one minute with the lamp at ${d} cm.` : 'You already recorded this setting. Move the lamp to another distance.', res.ok ? 'good' : 'warn');
  };

  const pts = useMemo(() => api.observations.filter((o) => o.data?.bicarbonate === true && typeof o.data.d === 'number').map((o) => ({ x: o.data.d, y: o.data.rate })), [api.observations]);
  const curve = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const a = D_MIN + i * 5; const b = a + 5;
    return { x1: a, y1: bubbleRate(a), x2: b, y2: bubbleRate(b), dashed: true, color: '#2563eb' };
  }).slice(0, 18).filter((l) => l.x2 <= D_MAX), []);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 300" className="w-full" role="img" aria-label={`Hydrilla in water with a lamp ${d} centimetres away releasing ${Math.round(rate)} oxygen bubbles per minute`}>
          <defs><linearGradient id="beam" x1="0" x2="1"><stop offset="0" stopColor="#fde047" stopOpacity={glow} /><stop offset="1" stopColor="#fde047" stopOpacity="0" /></linearGradient></defs>
          <rect x="0" y="262" width="420" height="10" fill="#e2e8f0" />
          {/* lamp and beam */}
          <g>
            <polygon points={`${lampX(d) + 18},170 150,120 150,250`} fill="url(#beam)" />
            <rect x={lampX(d) - 8} y="168" width="26" height="40" rx="6" fill="#475569" />
            <circle cx={lampX(d) + 22} cy="188" r="12" fill="#fde047" stroke="#f59e0b" strokeWidth="2" />
            <rect x={lampX(d) + 2} y="208" width="6" height="54" fill="#64748b" />
            <text x={lampX(d) + 5} y="286" fontSize="11" textAnchor="middle" fill="#334155">{d} cm</text>
          </g>
          {/* ruler */}
          <line x1="24" y1="272" x2="128" y2="272" stroke="#94a3b8" />
          {/* beaker with water */}
          <path d="M150,100 V252 Q150,262 160,262 H280 Q290,262 290,252 V100" fill="none" stroke="#64748b" strokeWidth="3" />
          <rect x="152" y="130" width="136" height="130" fill="#bae6fd" opacity=".6" />
          {/* Hydrilla */}
          <g stroke="#2e7d32" strokeWidth="2.5" fill="none" strokeLinecap="round">
            <path d="M200,258 C196,230 206,210 200,190" /><path d="M220,258 C226,232 214,214 222,186" /><path d="M240,258 C236,234 246,218 240,196" />
          </g>
          <g fill="#43a047">
            {[[200, 232], [204, 214], [199, 198], [223, 232], [219, 214], [222, 198], [240, 236], [244, 220], [240, 204]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="9" ry="3.5" transform={`rotate(${i % 2 ? 25 : -25} ${x} ${y})`} />)}
          </g>
          {/* funnel and gas-collecting tube */}
          <polygon points="190,186 252,186 232,150 210,150" fill="#e2e8f0" fillOpacity=".7" stroke="#64748b" strokeWidth="2" />
          <rect x="213" y="40" width="16" height="112" rx="3" fill="#fff" fillOpacity=".5" stroke="#64748b" strokeWidth="2" />
          <rect x="214" y="41" width="14" height={Math.min(104, counted * 3.2)} fill="#cbd5e1" />
          <text x="236" y="44" fontSize="10" fill="#475569">gas (O₂)</text>
          {/* rising bubbles */}
          {bubbles.map((id) => <circle key={id} cx={216 + (id % 3) * 5} cy="184" r="3" fill="#fff" stroke="#0ea5e9" strokeWidth="1.2" className="sim-bubble" />)}
        </svg>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider id="ps-d" label="Distance of lamp from the plant" unit="cm" value={d} min={D_MIN} max={D_MAX} step={5} disabled={phase === 'counting'} onChange={(v) => { setD(v); if (phase === 'done') reset(); }} />
        <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-lab-600" checked={bicarb} disabled={phase === 'counting'} onChange={(e) => { setBicarb(e.target.checked); if (phase === 'done') reset(); }} />
          Add sodium bicarbonate (extra carbon dioxide) to the water
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <ReadoutCard label="Light intensity (10 cm = 1.00)" value={intensity.toFixed(2)} tone="blue" />
        <ReadoutCard label="Time" value={`${Math.round(phase === 'done' ? RUN_SECONDS : simTime)} / ${RUN_SECONDS}`} unit="s" />
        <ReadoutCard label="Bubbles counted" value={counted} tone="teal" />
      </div>

      <div className="flex flex-wrap gap-2">
        <SimButton variant="primary" onClick={start} disabled={phase === 'counting'}>{phase === 'counting' ? 'Counting...' : 'Count bubbles for 1 minute (fast-forward)'}</SimButton>
        <SimButton onClick={record} disabled={phase !== 'done'}>Record result</SimButton>
        <SimButton onClick={reset} disabled={phase === 'idle'}>Clear count</SimButton>
      </div>
      <Feedback fb={fb} />

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">Rate of photosynthesis against distance</h3>
        <LineGraph title="Bubbles per minute against lamp distance" xLabel="Lamp distance (cm)" yLabel="Bubbles per minute" xMax={D_MAX} yMax={Math.ceil(RATE_MAX / 8) * 8} points={pts} lines={curve} xDecimals={0} yDecimals={0} />
        <p className="mt-1 text-xs text-slate-500">Dots are your results with sodium bicarbonate. The dashed curve is the expected trend: the closer the lamp, the faster the plant photosynthesises, until the rate levels off.</p>
      </div>
    </div>
  );
}

function StarchTest({ api }) {
  const [step, setStep] = useState(0);
  const [fb, show] = useFeedback();
  const recorded = (leaf) => api.observations.some((o) => o.data?.leaf === leaf);
  const recordBoth = () => {
    const a = api.record(starchObservation('light'));
    const b = api.record(starchObservation('dark'));
    show(a.ok || b.ok ? 'Recorded the iodine test for both leaves.' : 'Both leaves are already recorded.', a.ok || b.ok ? 'good' : 'warn');
  };
  const Leaf = ({ leaf, x, title }) => (
    <g>
      <path d={`M${x},230 C${x - 70},170 ${x - 50},80 ${x},40 C${x + 50},80 ${x + 70},170 ${x},230 Z`} fill={leafColor(leaf, step)} stroke="#33691e" strokeWidth="2.5" style={{ transition: 'fill 1s' }} />
      <path d={`M${x},230 V50 M${x},170 L${x - 30},140 M${x},170 L${x + 30},140 M${x},120 L${x - 24},92 M${x},120 L${x + 24},92`} stroke={step >= 2 ? '#d9dcc0' : '#2e7d32'} strokeWidth="1.5" fill="none" />
      <text x={x} y="256" fontSize="12" textAnchor="middle" fill="#334155" fontWeight="600">{title}</text>
    </g>
  );
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 270" className="w-full" role="img" aria-label={`Two leaves at step ${step + 1} of 5 of the starch test`}>
          <Leaf leaf="light" x={115} title="Kept in sunlight" />
          <Leaf leaf="dark" x={305} title="Kept in the dark" />
          {step === 4 && <><text x="115" y="140" fontSize="11" textAnchor="middle" fill="#fff" fontWeight="700">blue-black</text><text x="305" y="140" fontSize="11" textAnchor="middle" fill="#fff" fontWeight="700">brown</text></>}
        </svg>
      </div>
      <ol className="space-y-2">
        {STARCH_STEPS.map((s, i) => (
          <li key={s} className={`flex gap-3 rounded-lg px-3 py-2 text-sm ${i === step ? 'bg-brand-50 text-brand-800' : i < step ? 'text-slate-500' : 'text-slate-400'}`} aria-current={i === step ? 'step' : undefined}>
            <span className="font-semibold">{i + 1}.</span><span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <SimButton variant="primary" onClick={() => setStep((n) => Math.min(4, n + 1))} disabled={step === 4}>Do the next step</SimButton>
        <SimButton onClick={() => setStep(0)} disabled={step === 0}>Start again</SimButton>
        {step === 4 && <SimButton variant="primary" onClick={recordBoth} disabled={recorded('light') && recorded('dark')}>{recorded('light') && recorded('dark') ? 'Recorded ✓' : 'Record the result for both leaves'}</SimButton>}
      </div>
      <Feedback fb={fb} />
      {step === 4 && <p className="rounded-xl bg-lab-50 px-4 py-3 text-sm text-lab-700">Iodine turns blue-black when starch is present. The leaf kept in sunlight made glucose by photosynthesis and stored it as starch; the leaf kept in the dark could not.</p>}
    </div>
  );
}

export default function Photosynthesis({ api }) {
  const [tab, setTab] = useState('light');
  return (
    <div className="space-y-4">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'light', label: 'Light intensity (Hydrilla)' }, { id: 'starch', label: 'Starch test on leaves' }]} />
      {tab === 'light' ? <LightExperiment api={api} /> : <StarchTest api={api} />}
    </div>
  );
}
