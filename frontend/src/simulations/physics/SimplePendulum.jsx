import { useMemo, useRef, useState } from 'react';
import LineGraph from '../shared/LineGraph';
import { Feedback, ReadoutCard, Select, SimButton, Slider, useAnimationFrame, useFeedback } from '../shared/controls';
import { L_MAX, L_MIN, OSCILLATIONS, PLACES, advance, createRun, observationFor, periodSmallAngle, readings } from './pendulum.logic';

const PIVOT = { x: 210, y: 28 };
const PX_PER_M = 125;

export default function SimplePendulum({ api }) {
  const [L, setL] = useState(1);
  const [theta0, setTheta0] = useState(10);
  const [place, setPlace] = useState('earth');
  const [speed, setSpeed] = useState(5);
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [, force] = useState(0);
  const run = useRef(null);
  const [fb, show] = useFeedback();
  const g = PLACES[place].g;

  useAnimationFrame((dt) => {
    advance(run.current, dt * speed);
    if (run.current.done) setPhase('done');
    force((n) => n + 1);
  }, phase === 'running');

  const start = () => { run.current = createRun({ L, g, theta0Deg: theta0 }); setPhase('running'); };
  const stop = () => { run.current = null; setPhase('idle'); };

  const theta = phase === 'idle' || !run.current ? (theta0 * Math.PI) / 180 : run.current.theta;
  const len = L * PX_PER_M;
  const bob = { x: PIVOT.x + len * Math.sin(theta), y: PIVOT.y + len * Math.cos(theta) };
  const r = run.current;
  const T = phase === 'done' ? r.measuredTime / r.target : null;

  const same = useMemo(() => readings(api.observations).filter((o) => o.data.g === g), [api.observations, g]);
  const pts = same.map((o) => ({ x: o.data.L, y: o.data.T * o.data.T, color: '#0d9488' }));
  const yMax = Math.max(8, Math.ceil(Math.max(0, ...pts.map((p) => p.y), periodSmallAngle(L_MAX, g) ** 2 * 0.5)));
  const slope = (4 * Math.PI * Math.PI) / g;
  const line = { x1: 0, y1: 0, x2: Math.min(L_MAX, yMax / slope), y2: Math.min(yMax, slope * L_MAX), dashed: true, color: '#2563eb' };

  const record = () => {
    const res = api.record(observationFor({ L, placeKey: place, theta0Deg: theta0, run: run.current }));
    if (res.ok) show(`Recorded: T = ${T.toFixed(3)} s for L = ${L.toFixed(2)} m.`, 'good');
    else show('You already recorded this length. Choose another length.', 'warn');
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 320" className="w-full" role="img" aria-label={`Simple pendulum of length ${L.toFixed(2)} metres released from ${theta0} degrees`}>
          <rect x="130" y="14" width="160" height="10" rx="3" fill="#475569" />
          {/* metre ruler */}
          {Array.from({ length: Math.floor(L_MAX * 4) + 1 }, (_, i) => i * 0.25).map((m) => (
            <g key={m}>
              <line x1="36" x2={m % 1 === 0 ? 52 : 44} y1={PIVOT.y + m * PX_PER_M} y2={PIVOT.y + m * PX_PER_M} stroke="#94a3b8" />
              {m % 1 === 0 && <text x="30" y={PIVOT.y + m * PX_PER_M + 4} fontSize="10" textAnchor="end" fill="#64748b">{m} m</text>}
            </g>
          ))}
          <line x1="52" y1={PIVOT.y} x2="52" y2={PIVOT.y + L_MAX * PX_PER_M} stroke="#cbd5e1" />
          {/* rest position and arc */}
          <line x1={PIVOT.x} y1={PIVOT.y} x2={PIVOT.x} y2={PIVOT.y + len + 18} stroke="#cbd5e1" strokeDasharray="4 4" />
          <path d={`M${PIVOT.x - len * Math.sin((theta0 * Math.PI) / 180)},${PIVOT.y + len * Math.cos((theta0 * Math.PI) / 180)} A${len},${len} 0 0 0 ${PIVOT.x + len * Math.sin((theta0 * Math.PI) / 180)},${PIVOT.y + len * Math.cos((theta0 * Math.PI) / 180)}`} fill="none" stroke="#e2e8f0" strokeDasharray="3 4" />
          {/* string and bob */}
          <line x1={PIVOT.x} y1={PIVOT.y} x2={bob.x} y2={bob.y} stroke="#334155" strokeWidth="2" />
          <circle cx={PIVOT.x} cy={PIVOT.y} r="4" fill="#0f172a" />
          <circle cx={bob.x} cy={bob.y} r="14" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
          <text x="400" y="30" fontSize="11" textAnchor="end" fill="#64748b">{PLACES[place].name}: g = {g} m/s²</text>
        </svg>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider id="pd-l" label="Length of pendulum (L)" unit="m" value={L} min={L_MIN} max={L_MAX} step={0.05} decimals={2} disabled={phase === 'running'} onChange={(v) => { setL(v); if (phase === 'done') stop(); }} />
        <Slider id="pd-a" label="Starting angle" unit="°" value={theta0} min={3} max={45} step={1} disabled={phase === 'running'} onChange={(v) => { setTheta0(v); if (phase === 'done') stop(); }} />
        <Select id="pd-place" label="Where is the experiment done?" value={place} disabled={phase === 'running'} onChange={(v) => { setPlace(v); stop(); }}
          options={Object.entries(PLACES).map(([k, p]) => ({ value: k, label: `${p.name} (g = ${p.g} m/s²)` }))} />
        <Select id="pd-speed" label="Simulation speed" value={String(speed)} onChange={(v) => setSpeed(Number(v))}
          options={[{ value: '1', label: 'Real time (1×)' }, { value: '5', label: 'Fast (5×)' }, { value: '10', label: 'Very fast (10×)' }]} />
      </div>
      {theta0 > 15 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">Amplitudes above about 15° make the period slightly longer than 2π√(L/g). For this experiment keep the angle small.</p>}

      <div className="grid grid-cols-3 gap-3">
        <ReadoutCard label="Stopwatch" value={(r?.t ?? 0).toFixed(2)} unit="s" tone="blue" />
        <ReadoutCard label="Oscillations" value={`${r?.count ?? 0} / ${OSCILLATIONS}`} />
        <ReadoutCard label="Time period T" value={T ? T.toFixed(3) : '–'} unit={T ? 's' : ''} tone="teal" />
      </div>

      <div className="flex flex-wrap gap-2">
        {phase === 'running' ? <SimButton onClick={stop}>Stop</SimButton> : <SimButton variant="primary" onClick={start}>{phase === 'done' ? 'Swing again' : `Start swinging (${OSCILLATIONS} oscillations)`}</SimButton>}
        <SimButton onClick={record} disabled={phase !== 'done'}>Record time period</SimButton>
      </div>
      <Feedback fb={fb} />

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">T² against L</h3>
        <LineGraph title="Square of time period against length" xLabel="Length L (m)" yLabel="T² (s²)" xMax={L_MAX} yMax={yMax} points={pts} lines={[line]} xDecimals={1} yDecimals={0} />
        <p className="mt-1 text-xs text-slate-500">The dashed line is the theory T² = (4π²/g) × L for {PLACES[place].name}. Record several lengths and see whether your dots follow it.</p>
      </div>
    </div>
  );
}
