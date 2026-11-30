import { Suspense, lazy, useMemo, useState } from 'react';
import { Feedback, SimButton, Tabs, useFeedback } from '../shared/controls';
import { PARTS, PROMPTS, observationFor, partById } from './plantCell.logic';
import { hasWebGL } from '../shared/webgl';

const PlantCell3D = lazy(() => import('./PlantCell3D')); // three.js is only downloaded when 3D is opened

const CHLOROPLASTS = [[110, 80], [170, 72], [300, 66], [336, 150], [310, 226], [190, 230], [110, 222]];

function Part({ id, selected, dim, onSelect, children, label }) {
  const part = partById(id);
  return (
    <g role="button" tabIndex={0} aria-pressed={selected === id} aria-label={`${part.name}. ${label || 'Select to read about it.'}`} style={{ cursor: 'pointer', opacity: dim ? 0.3 : 1, transition: 'opacity .3s' }}
      onClick={(e) => { e.stopPropagation(); onSelect(id); }} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(id))}>
      {children}
    </g>
  );
}

export default function PlantCell({ api }) {
  const [selected, setSelected] = useState(null);
  const [showLabels, setShowLabels] = useState(true);
  const [animal, setAnimal] = useState(false);
  const [view, setView] = useState('2d');
  const [quiz, setQuiz] = useState(null); // { index, score, asked }
  const [fb, show] = useFeedback();
  const webgl = useMemo(() => hasWebGL(), []);
  const part = selected ? partById(selected) : null;
  const ring = (id) => (selected === id ? { stroke: '#f59e0b', strokeWidth: 4 } : {});
  const dim = (id) => animal && partById(id).plantOnly;

  const select = (id) => {
    if (quiz && quiz.index !== null) {
      const target = PROMPTS[quiz.index].partId;
      const ok = id === target;
      setQuiz((q) => ({ ...q, score: q.score + (ok ? 1 : 0), asked: q.asked + 1, index: null }));
      show(ok ? `Correct! That is the ${partById(id).name.toLowerCase()}.` : `Not quite - that is the ${partById(id).name.toLowerCase()}. The answer was the ${partById(target).name.toLowerCase()}.`, ok ? 'good' : 'warn');
    }
    setSelected(id);
  };
  const startQuiz = () => { setQuiz({ index: 0, score: 0, asked: 0 }); setSelected(null); };
  const nextQ = () => setQuiz((q) => ({ ...q, index: q.asked % PROMPTS.length }));
  const record = () => {
    const res = api.record(observationFor(part));
    show(res.ok ? `Recorded: ${part.name}.` : `${part.name} is already in your observations.`, res.ok ? 'good' : 'warn');
  };

  const L = ({ x, y, anchor = 'start', children, x2, y2 }) => showLabels && (
    <g pointerEvents="none">
      <line x1={x2 ?? x} y1={y2 ?? y} x2={x} y2={y} stroke="#94a3b8" strokeWidth="1" />
      <text x={x} y={y} textAnchor={anchor} fontSize="10.5" fontWeight="600" fill="#334155" dy={y < 40 ? -3 : 12}>{children}</text>
    </g>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onChange={setView} label="View" tabs={[{ id: '2d', label: '2D diagram' }, { id: '3d', label: '3D model' }]} />
        <div className="flex flex-wrap gap-2">
          {view === '2d' && <SimButton onClick={() => setShowLabels((s) => !s)} aria-pressed={showLabels}>{showLabels ? 'Hide labels' : 'Show labels'}</SimButton>}
          <SimButton onClick={() => setAnimal((a) => !a)} aria-pressed={animal}>{animal ? 'Show whole plant cell' : 'Compare with animal cell'}</SimButton>
          <SimButton onClick={startQuiz}>{quiz ? 'Restart quiz' : 'Quiz me'}</SimButton>
        </div>
      </div>

      {view === '3d' ? (
        webgl ? (
          <Suspense fallback={<p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">Loading the 3D model...</p>}>
            <PlantCell3D selected={selected} onSelect={select} />
          </Suspense>
        ) : <p className="rounded-xl bg-amber-50 px-4 py-6 text-sm text-amber-700">3D graphics are not available on this device or browser, so the 2D diagram is shown. Switch to the 2D diagram tab.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-lab-50 to-white ring-1 ring-slate-100">
          <svg viewBox="0 0 420 300" className="w-full" role="group" aria-label="Plant cell diagram" onClick={() => setSelected(null)}>
            <Part id="cell-wall" selected={selected} dim={dim('cell-wall')} onSelect={select}><rect x="70" y="34" width="300" height="232" rx="26" fill="#9ccc65" {...ring('cell-wall')} /></Part>
            <Part id="cytoplasm" selected={selected} onSelect={select}><rect x="82" y="46" width="276" height="208" rx="18" fill="#e8f5e9" {...ring('cytoplasm')} /></Part>
            <Part id="cell-membrane" selected={selected} onSelect={select}><rect x="82" y="46" width="276" height="208" rx="18" fill="none" stroke="#f06292" strokeWidth="4" pointerEvents="stroke" {...(selected === 'cell-membrane' ? { stroke: '#f59e0b', strokeWidth: 6 } : {})} /></Part>
            <Part id="vacuole" selected={selected} dim={dim('vacuole')} onSelect={select}><ellipse cx="235" cy="150" rx="82" ry="66" fill="#b3e5fc" stroke="#4fc3f7" strokeWidth="2" {...ring('vacuole')} /></Part>
            <Part id="nucleus" selected={selected} onSelect={select}>
              <circle cx="125" cy="160" r="30" fill="#b39ddb" stroke="#7e57c2" strokeWidth="3" {...ring('nucleus')} />
              <circle cx="132" cy="154" r="9" fill="#5e35b1" />
            </Part>
            {CHLOROPLASTS.map(([x, y], i) => (
              <Part key={i} id="chloroplast" selected={selected} dim={dim('chloroplast')} onSelect={select} label={`Chloroplast ${i + 1} of ${CHLOROPLASTS.length}.`}>
                <g className="sim-drift" style={{ animationDelay: `${i * 0.7}s` }}>
                  <ellipse cx={x} cy={y} rx="19" ry="10.5" fill="#43a047" stroke="#1b5e20" strokeWidth="2" {...ring('chloroplast')} />
                  <path d={`M${x - 11},${y} h22 M${x - 9},${y - 4} h18 M${x - 9},${y + 4} h18`} stroke="#a5d6a7" strokeWidth="1.5" />
                </g>
              </Part>
            ))}
            <L x={6} y={24} x2={74} y2={38}>Cell wall</L>
            <L x={414} y={24} anchor="end" x2={348} y2={50}>Cell membrane</L>
            <L x={6} y={170} x2={96} y2={162}>Nucleus</L>
            <L x={414} y={290} anchor="end" x2={318} y2={232}>Chloroplast</L>
            <L x={235} y={18} anchor="middle" x2={235} y2={92}>Large central vacuole</L>
            <L x={150} y={286} anchor="middle" x2={150} y2={246}>Cytoplasm</L>
          </svg>
        </div>
      )}
      {animal && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">Faded parts (cell wall, chloroplasts and the large central vacuole) are <strong>not found</strong> in a typical animal cell.</p>}

      {quiz && (
        <div className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800" role="status">
          {quiz.index !== null ? <p><strong>Question {quiz.asked + 1}:</strong> {PROMPTS[quiz.index].prompt}</p> : <p>Score: <strong>{quiz.score} / {quiz.asked}</strong> <SimButton onClick={nextQ} className="ml-2">Next question</SimButton></p>}
        </div>
      )}
      <Feedback fb={fb} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Parts of the plant cell">
        {PARTS.map((p) => (
          <button key={p.id} type="button" aria-pressed={selected === p.id} onClick={() => select(p.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${selected === p.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{p.name}</button>
        ))}
      </div>

      {part ? (
        <div className="rounded-xl bg-slate-50 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900"><span className="h-3 w-3 rounded-full" style={{ background: part.color }} aria-hidden="true" />{part.name}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${part.plantOnly ? 'bg-lab-50 text-lab-700' : 'bg-slate-200 text-slate-700'}`}>{part.plantOnly ? 'Plant cells only (large/rigid)' : 'Also in animal cells'}</span>
          </div>
          <p className="mt-2 text-sm text-slate-700"><strong>Function:</strong> {part.does}</p>
          <p className="mt-1 text-sm text-slate-600"><strong>Did you know?</strong> {part.fact}</p>
          <div className="mt-3"><SimButton variant="primary" onClick={record}>Record in observations</SimButton></div>
        </div>
      ) : <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Click any part of the cell (or choose one above) to learn what it does.</p>}
    </div>
  );
}
