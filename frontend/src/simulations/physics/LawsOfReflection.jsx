import { useRef, useState } from 'react';
import { Feedback, ReadoutCard, SimButton, Slider, Tabs, useFeedback } from '../shared/controls';
import { D_MAX, D_MIN, I_MAX, I_MIN, angleFromPointer, angleObservation, imageDistance, imageObservation, rayGeometry, reflectedAngle } from './reflection.logic';

const P = { x: 210, y: 215 }; // point of incidence in SVG coordinates

function Angles({ api }) {
  const [i, setI] = useState(35);
  const [measured, setMeasured] = useState(null); // the incidence angle at which ∠r was last measured
  const [showNormal, setShowNormal] = useState(true);
  const [fb, show] = useFeedback();
  const svg = useRef(null);
  const g = rayGeometry(i, 150);
  const r = reflectedAngle(i);
  const S = { x: P.x + g.source.x, y: P.y - g.source.y };
  const E = { x: P.x + g.reflectedEnd.x, y: P.y - g.reflectedEnd.y };
  const canRecord = measured === i;

  const onPointer = (e) => {
    if (e.buttons === 0 && e.type === 'pointermove') return;
    const rect = svg.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 420) / rect.width;
    const y = ((e.clientY - rect.top) * 260) / rect.height;
    setI(angleFromPointer(x - P.x, P.y - y));
  };

  const arc = (deg, side, radius) => {
    const a = (deg * Math.PI) / 180;
    return `M${P.x},${P.y - radius} A${radius},${radius} 0 0 ${side > 0 ? 1 : 0} ${P.x + side * radius * Math.sin(a)},${P.y - radius * Math.cos(a)}`;
  };

  const record = () => {
    if (!canRecord) return show('Measure the angle of reflection with the protractor first.', 'warn');
    const res = api.record(angleObservation(i));
    if (res.ok) show(`Recorded: ∠i = ${i}°, ∠r = ${r}°.`, 'good');
    else show('You already recorded this angle. Try a different angle of incidence.', 'warn');
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg ref={svg} viewBox="0 0 420 260" className="w-full touch-none select-none" role="img" aria-label={`A ray strikes a plane mirror at ${i} degrees and reflects at ${measured === i ? r : 'an unmeasured'} degrees`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); onPointer(e); }} onPointerMove={onPointer}>
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#f59e0b" /></marker>
          </defs>
          {/* mirror */}
          <rect x="50" y={P.y} width="320" height="8" fill="#94a3b8" />
          <rect x="50" y={P.y + 8} width="320" height="18" fill="#e2e8f0" />
          {Array.from({ length: 17 }, (_, k) => <line key={k} x1={58 + k * 19} y1={P.y + 26} x2={48 + k * 19} y2={P.y + 8} stroke="#94a3b8" />)}
          {/* protractor scale on the reflected side */}
          {measured === i && Array.from({ length: 19 }, (_, k) => k * 5).map((d) => {
            const a = (d * Math.PI) / 180;
            return <line key={d} x1={P.x + 100 * Math.sin(a)} y1={P.y - 100 * Math.cos(a)} x2={P.x + (d % 10 === 0 ? 110 : 106) * Math.sin(a)} y2={P.y - (d % 10 === 0 ? 110 : 106) * Math.cos(a)} stroke="#cbd5e1" />;
          })}
          {showNormal && <line x1={P.x} y1={P.y} x2={P.x} y2={P.y - 175} stroke="#64748b" strokeDasharray="5 4" />}
          {showNormal && <text x={P.x + 6} y={P.y - 168} fontSize="11" fill="#64748b">normal</text>}
          {/* rays */}
          <line x1={S.x} y1={S.y} x2={P.x} y2={P.y} stroke="#f59e0b" strokeWidth="3" markerEnd="url(#arr)" />
          <line x1={P.x} y1={P.y} x2={E.x} y2={E.y} stroke="#f59e0b" strokeWidth="3" markerEnd="url(#arr)" />
          {i > 4 && <path d={arc(i, -1, 52)} fill="none" stroke="#2563eb" strokeWidth="2" />}
          {i > 4 && <text x={P.x - 78 * Math.sin((i * Math.PI) / 360) - 8} y={P.y - 62 * Math.cos((i * Math.PI) / 360) } fontSize="12" fill="#1d4ed8" fontWeight="600">i = {i}°</text>}
          {measured === i && r > 4 && <path d={arc(r, 1, 40)} fill="none" stroke="#0d9488" strokeWidth="2" />}
          {measured === i && r > 4 && <text x={P.x + 46 * Math.sin((r * Math.PI) / 360)} y={P.y - 46 * Math.cos((r * Math.PI) / 360) - 6} fontSize="12" fill="#0f766e" fontWeight="600">r = {r}°</text>}
          {/* draggable light source */}
          <g tabIndex={0} role="slider" aria-label="Angle of incidence" aria-valuemin={I_MIN} aria-valuemax={I_MAX} aria-valuenow={i} style={{ cursor: 'grab' }}
            onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setI((v) => Math.min(I_MAX, v + 1)); if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setI((v) => Math.max(I_MIN, v - 1)); }}>
            <circle cx={S.x} cy={S.y} r="16" fill="#fff" stroke="#f59e0b" strokeWidth="3" />
            <circle cx={S.x} cy={S.y} r="6" fill="#f59e0b" />
          </g>
          <text x="210" y="252" fontSize="11" textAnchor="middle" fill="#64748b">Drag the light source, or use the slider</text>
        </svg>
      </div>

      <Slider id="rf-i" label="Angle of incidence (∠i)" unit="°" value={i} min={I_MIN} max={I_MAX} step={1} onChange={setI} />
      <div className="grid grid-cols-2 gap-3">
        <ReadoutCard label="Angle of incidence ∠i" value={i} unit="°" tone="blue" />
        <ReadoutCard label="Angle of reflection ∠r" value={measured === i ? r : '?'} unit={measured === i ? '°' : ''} tone="teal" />
      </div>
      <div className="flex flex-wrap gap-2">
        <SimButton onClick={() => { setMeasured(i); show(`Protractor reading: ∠r = ${r}°. Compare it with ∠i.`, 'info'); }}>Measure ∠r with the protractor</SimButton>
        <SimButton variant="primary" onClick={record}>Record reading</SimButton>
        <SimButton onClick={() => setShowNormal((s) => !s)} aria-pressed={showNormal}>{showNormal ? 'Hide' : 'Show'} the normal</SimButton>
      </div>
      <Feedback fb={fb} />
    </div>
  );
}

function Image({ api }) {
  const [d, setD] = useState(6);
  const [fb, show] = useFeedback();
  const SC = 11; // px per cm
  const XM = 250; // mirror x
  const xo = XM - d * SC;
  const di = imageDistance(d);
  const xi = XM + di * SC;
  const yTop = 90;
  const yBase = 190;
  const rays = [yTop + 30, yTop + 85].map((yM) => {
    const dx = XM - xo; const dy = yM - yTop;
    return { yM, endX: 50, endY: yM + (dy / dx) * (XM - 50) };
  });
  const record = () => {
    const res = api.record(imageObservation(d));
    show(res.ok ? `Recorded: object ${d} cm in front, image ${di} cm behind the mirror.` : 'You already recorded this distance. Move the object.', res.ok ? 'good' : 'warn');
  };
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-slate-50 to-white ring-1 ring-slate-100">
        <svg viewBox="0 0 420 260" className="w-full" role="img" aria-label={`Object ${d} centimetres in front of a plane mirror; its virtual image appears ${di} centimetres behind it`}>
          <rect x={XM} y="40" width="8" height="190" fill="#94a3b8" />
          <rect x={XM + 8} y="40" width="18" height="190" fill="#e2e8f0" />
          <line x1="20" y1={yBase} x2="400" y2={yBase} stroke="#e2e8f0" />
          {/* rays and their virtual extensions */}
          {rays.map((ry, k) => (
            <g key={k}>
              <polyline points={`${xo},${yTop} ${XM},${ry.yM} ${ry.endX},${ry.endY}`} fill="none" stroke="#f59e0b" strokeWidth="2" />
              <line x1={XM} y1={ry.yM} x2={xi} y2={yTop} stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 4" />
            </g>
          ))}
          {/* object (solid) and image (dashed) */}
          <line x1={xo} y1={yBase} x2={xo} y2={yTop} stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
          <circle cx={xo} cy={yTop - 8} r="6" fill="#f59e0b" />
          <line x1={xi} y1={yBase} x2={xi} y2={yTop} stroke="#0f172a" strokeWidth="5" strokeLinecap="round" strokeDasharray="6 6" opacity=".55" />
          <circle cx={xi} cy={yTop - 8} r="6" fill="none" stroke="#f59e0b" strokeDasharray="3 3" />
          <text x={xo} y={yBase + 16} fontSize="11" textAnchor="middle" fill="#334155">object</text>
          <text x={xi} y={yBase + 16} fontSize="11" textAnchor="middle" fill="#334155">virtual image</text>
          {/* distance markers */}
          <line x1={xo} y1="225" x2={XM} y2="225" stroke="#2563eb" markerStart="url(#d)" />
          <line x1={XM + 8} y1="225" x2={xi} y2="225" stroke="#0d9488" />
          <text x={(xo + XM) / 2} y="244" fontSize="11" textAnchor="middle" fill="#1d4ed8">{d} cm</text>
          <text x={(XM + 8 + xi) / 2} y="244" fontSize="11" textAnchor="middle" fill="#0f766e">{di} cm</text>
        </svg>
      </div>
      <Slider id="im-d" label="Distance of the object from the mirror" unit="cm" value={d} min={D_MIN} max={D_MAX} step={1} onChange={setD} />
      <div className="grid grid-cols-2 gap-3">
        <ReadoutCard label="Object distance" value={d} unit="cm" tone="blue" />
        <ReadoutCard label="Image distance" value={di} unit="cm" tone="teal" />
      </div>
      <div className="flex flex-wrap gap-2"><SimButton variant="primary" onClick={record}>Record reading</SimButton></div>
      <Feedback fb={fb} />
      <p className="text-xs text-slate-500">Solid lines are real light rays. Dashed lines are only where the rays <em>appear</em> to come from, so the image cannot be caught on a screen: it is virtual.</p>
    </div>
  );
}

export default function LawsOfReflection({ api }) {
  const [tab, setTab] = useState('angles');
  return (
    <div className="space-y-4">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'angles', label: 'Angles of reflection' }, { id: 'image', label: 'Image in a mirror' }]} />
      {tab === 'angles' ? <Angles api={api} /> : <Image api={api} />}
    </div>
  );
}
