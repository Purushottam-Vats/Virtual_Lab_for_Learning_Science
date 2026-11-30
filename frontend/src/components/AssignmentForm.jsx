import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Alert from './Alert';
import useAsync from '../hooks/useAsync';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../services/api';
import { labService } from '../services/labService';
import { tomorrowISO } from '../utils/validation';

const GRADES = ['6', '7', '8', '9', '10', '11', '12'];

export default function AssignmentForm({ initialExperimentId = '', onCreated, onCancel }) {
  const [subjectKey, setSubjectKey] = useState('');
  const [experimentId, setExperimentId] = useState(initialExperimentId);
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Map()); // id -> name, kept while filters change
  const [dueDate, setDueDate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounce(search.trim(), 300);

  const experiments = useAsync(() => labService.experiments({ limit: 100 }), []);
  const students = useAsync(
    () => labService.students({ limit: 100, grade: grade || undefined, section: section.trim() || undefined, q: q || undefined }),
    [grade, section, q]
  );

  const visibleExperiments = useMemo(
    () => (experiments.data?.experiments || []).filter((e) => !subjectKey || e.subject?.key === subjectKey),
    [experiments.data, subjectKey]
  );
  const shown = students.data?.students || [];
  const allShownSelected = shown.length > 0 && shown.every((s) => selected.has(s.id));

  const toggle = (s) => setSelected((m) => { const n = new Map(m); n.has(s.id) ? n.delete(s.id) : n.set(s.id, s.name); return n; });
  const toggleAll = () => setSelected((m) => {
    const n = new Map(m);
    shown.forEach((s) => (allShownSelected ? n.delete(s.id) : n.set(s.id, s.name)));
    return n;
  });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    if (!experimentId) return setError('Choose an experiment');
    if (selected.size === 0) return setError('Select at least one student');
    if (!dueDate) return setError('Choose a due date');
    const due = new Date(`${dueDate}T23:59:00`);
    if (due.getTime() <= Date.now()) return setError('The due date must be in the future');

    setBusy(true);
    try {
      const res = await labService.createAssignment({
        studentIds: [...selected.keys()],
        experimentId,
        dueDate: due.toISOString(),
        instructions: instructions.trim() || undefined,
      });
      setResult({ created: res.created.length, skipped: res.skipped.length });
      setSelected(new Map());
      onCreated?.();
    } catch (err) {
      // 409 from the API means every selected student already had it
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="card space-y-5 p-6" aria-label="New assignment">
      <h2 className="font-semibold text-slate-900">New assignment</h2>
      <Alert>{error}</Alert>
      {result && (
        <Alert type="success">
          Assigned to {result.created} student{result.created === 1 ? '' : 's'}.{result.skipped ? ` ${result.skipped} skipped (already assigned).` : ''}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="af-subject" className="label">Subject</label>
          <select id="af-subject" className="input" value={subjectKey} onChange={(e) => { setSubjectKey(e.target.value); setExperimentId(''); }}>
            <option value="">All subjects</option>
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
          </select>
        </div>
        <div>
          <label htmlFor="af-exp" className="label">Experiment</label>
          <select id="af-exp" className="input" value={experimentId} onChange={(e) => setExperimentId(e.target.value)}>
            <option value="">Select an experiment</option>
            {visibleExperiments.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="label">Students <span className="font-normal text-slate-500">({selected.size} selected)</span></legend>
        <div className="mb-3 grid gap-3 sm:grid-cols-4">
          <select className="input" aria-label="Filter by class" value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">All classes</option>
            {GRADES.map((g) => <option key={g} value={g}>Class {g}</option>)}
          </select>
          <input className="input" aria-label="Filter by section" placeholder="Section" maxLength={5} value={section} onChange={(e) => setSection(e.target.value)} />
          <input className="input sm:col-span-2" type="search" aria-label="Search students" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
          {students.loading && !students.data ? (
            <p className="p-4 text-sm text-slate-500">Loading students...</p>
          ) : shown.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No students match these filters.</p>
          ) : (
            <>
              <label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={allShownSelected} onChange={toggleAll} className="h-4 w-4 accent-brand-600" />
                Select all shown ({shown.length})
              </label>
              <ul className="divide-y divide-slate-100">
                {shown.map((s) => (
                  <li key={s.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50">
                      <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s)} className="h-4 w-4 accent-brand-600" />
                      <span className="font-medium text-slate-800">{s.name}</span>
                      <span className="text-xs text-slate-500">{s.grade ? `Class ${s.grade}${s.section || ''}` : ''}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="af-due" className="label">Due date</label>
          <input id="af-due" type="date" className="input" min={tomorrowISO()} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="af-note" className="label">Instructions <span className="font-normal text-slate-400">(optional)</span></label>
          <input id="af-note" className="input" maxLength={500} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>Close</button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Assign experiment
        </button>
      </div>
    </form>
  );
}
