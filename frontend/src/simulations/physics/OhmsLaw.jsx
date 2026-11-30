import { useMemo, useState } from 'react';
import LineGraph from '../shared/LineGraph';
import { Feedback, ReadoutCard, SimButton, Slider, useFeedback } from '../shared/controls';
import { R_MAX, R_MIN, V_MAX, V_MIN, V_STEP, current, observationFor, readings } from './ohm.logic';

const LOOP = 'M50,140 V60 H370 V240 H50 V158'; // conventional current: battery (+) -> top wire -> resistor -> bottom wire -> battery (-)

export default function OhmsLaw({ api }) {
  const [V, setV] = useState(6);
  const [R, setR] = useState(10);
  const [closed, setClosed] = useState(true);
  const [fb, show] = useFeedback();

  const I = current(V, R, closed);
  const Vmeter = closed ? V : 0; // voltmeter across the resistor reads 0 when no current flows
  const pts = useMemo(() => readings(api.observations).map((o) => ({ x: o.data.I, y: o.data.V, color: '#0d9488' })), [api.observations]);

  const maxI = Math.max(0.5, I, ...pts.map((p) => p.x)) * 1.15;
  const xMax = Math.ceil(maxI * 10) / 10;
  const yMax = 12;
  const line = { x1: 0, y1: 0, x2: Math.min(xMax, yMax / R), y2: Math.min(yMax, R * xMax), dashed: true, color: '#2563eb' };

  const record = () => {
    if (!closed) return show('Close the switch first so that current can flow.', 'warn');
    if (V === 0) return show('Raise the voltage above 0 V before recording.', 'warn');
    const res = api.record(observationFor({ V, R, closed }));
    if (res.ok) show(`Recorded: I = ${I.toFixed(3)} A at ${V.toFixed(1)} V and ${R} Ω.`, 'good');
    else show('You already recorded this reading. Change the voltage or the resistance.', 'warn');
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 290" className="w-full" role="img" aria-label={`Electric circuit: ${V.toFixed(1)} volt battery, ${R} ohm resistor, ammeter reads ${I.toFixed(2)} ampere`}>
          {/* wires */}
          <path d={LOOP} fill="none" stroke="#475569" strokeWidth="3" strokeLinejoin="round" />
          {closed && I > 0 && (
            <path d={LOOP} fill="none" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 15" className="sim-flow"
              style={{ animationDuration: `${(2.6 / (1 + I * 3)).toFixed(2)}s` }} />
          )}
          {/* voltmeter wires (parallel) */}
          <path d="M370,100 H300 V128 M370,200 H300 V172" fill="none" stroke="#475569" strokeWidth="2" />
          {/* battery */}
          <rect x="30" y="128" width="40" height="42" fill="#f8fafc" />
          <line x1="35" y1="140" x2="65" y2="140" stroke="#0f172a" strokeWidth="4" />
          <line x1="42" y1="158" x2="58" y2="158" stroke="#0f172a" strokeWidth="4" />
          <text x="76" y="138" fontSize="13" fill="#dc2626" fontWeight="700">+</text>
          <text x="76" y="166" fontSize="13" fill="#2563eb" fontWeight="700">−</text>
          <text x="50" y="186" fontSize="12" textAnchor="middle" fill="#334155">{V.toFixed(1)} V</text>
          {/* switch */}
          <rect x="108" y="48" width="40" height="22" fill="#fff" />
          <circle cx="110" cy="60" r="3.5" fill="#0f172a" />
          <circle cx="146" cy="60" r="3.5" fill="#0f172a" />
          <line x1="110" y1="60" x2={closed ? 146 : 136} y2={closed ? 60 : 36} stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <text x="128" y="28" fontSize="11" textAnchor="middle" fill="#64748b">{closed ? 'switch closed' : 'switch open'}</text>
          {/* ammeter in series */}
          <circle cx="230" cy="60" r="24" fill="#fff" stroke="#0f172a" strokeWidth="2.5" />
          <text x="230" y="55" fontSize="11" textAnchor="middle" fontWeight="700" fill="#0f172a">A</text>
          <text x="230" y="72" fontSize="12" textAnchor="middle" fontFamily="ui-monospace, monospace" fill="#b45309">{I.toFixed(2)}</text>
          {/* resistor */}
          <rect x="352" y="100" width="36" height="100" fill="#fff" />
          <polyline points="370,100 370,110 380,118 360,134 380,150 360,166 380,182 370,190 370,200" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <text x="396" y="154" fontSize="12" fill="#334155" textAnchor="start" transform="rotate(90 396 154)">{R} Ω</text>
          {/* voltmeter in parallel */}
          <circle cx="300" cy="150" r="24" fill="#fff" stroke="#0f172a" strokeWidth="2.5" />
          <text x="300" y="145" fontSize="11" textAnchor="middle" fontWeight="700" fill="#0f172a">V</text>
          <text x="300" y="162" fontSize="12" textAnchor="middle" fontFamily="ui-monospace, monospace" fill="#1d4ed8">{Vmeter.toFixed(1)}</text>
          <text x="210" y="262" fontSize="11" textAnchor="middle" fill="#64748b">Conventional current flows clockwise from the + terminal</text>
        </svg>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider id="ohm-v" label="Battery voltage (V)" unit="V" value={V} min={V_MIN} max={V_MAX} step={V_STEP} decimals={1} onChange={setV} />
        <Slider id="ohm-r" label="Resistance (R)" unit="Ω" value={R} min={R_MIN} max={R_MAX} step={1} onChange={setR} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <ReadoutCard label="Voltmeter" value={Vmeter.toFixed(2)} unit="V" tone="blue" />
        <ReadoutCard label="Ammeter" value={I.toFixed(3)} unit="A" tone="teal" />
        <ReadoutCard label="V ÷ I" value={I > 0 ? (Vmeter / I).toFixed(2) : '–'} unit={I > 0 ? 'Ω' : ''} />
      </div>

      <div className="flex flex-wrap gap-2">
        <SimButton onClick={() => setClosed((c) => !c)} aria-pressed={closed}>{closed ? 'Open the switch' : 'Close the switch'}</SimButton>
        <SimButton variant="primary" onClick={record}>Record reading</SimButton>
      </div>
      <Feedback fb={fb} />

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">V-I graph</h3>
        <LineGraph title="Voltage against current" xLabel="Current I (A)" yLabel="Voltage V (V)" xMax={xMax} yMax={yMax} points={pts} lines={[line]} live={closed && I > 0 ? { x: I, y: V } : null} xDecimals={2} yDecimals={0} />
        <p className="mt-1 text-xs text-slate-500">Dots are your recorded readings; the dashed line is V = I × R for the resistance you have set; the ring marks the present reading.</p>
      </div>
    </div>
  );
}
