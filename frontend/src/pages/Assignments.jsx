import { useState } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert';
import AssignmentForm from '../components/AssignmentForm';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import useAsync from '../hooks/useAsync';
import { getErrorMessage } from '../services/api';
import { labService } from '../services/labService';
import { formatDate, tomorrowISO } from '../utils/validation';

/* ------------------------------ student ------------------------------ */
function StudentAssignments() {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(() => labService.assignments({ limit: 100 }), []);
  const [tab, setTab] = useState('todo');
  const tabs = [
    { id: 'todo', label: t('asg.todo', 'To do'), match: ['assigned', 'in_progress'] },
    { id: 'submitted', label: t('status.submitted', 'Submitted'), match: ['submitted'] },
    { id: 'reviewed', label: t('status.reviewed', 'Reviewed'), match: ['reviewed'] },
    { id: 'all', label: t('asg.all', 'All'), match: null },
  ];
  const current = tabs.find((x) => x.id === tab);
  const list = (data?.assignments || []).filter((a) => !current.match || current.match.includes(a.status));

  return (
    <>
      <Alert>{error}</Alert>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('asg.filter', 'Assignment filter')}>
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${tab === x.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
            {x.label}
          </button>
        ))}
      </div>
      {loading && !data ? <Spinner /> : list.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t('asg.nothing', 'Nothing here')}>{t('asg.nothingHelp', 'No assignments in this list.')}</EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.map((a) => (
            <li key={a.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link to={`/experiments/${a.experiment?.slug}`} className="font-semibold text-slate-900 hover:text-brand-700">{a.experiment?.title}</Link>
                  <p className="mt-0.5 text-xs text-slate-500">{t('asg.meta', '{subject} - from {teacher} - due {date}', { subject: a.subject?.name, teacher: a.teacher?.name, date: formatDate(a.dueDate) })}</p>
                </div>
                <StatusBadge status={a.status} overdue={a.isOverdue} />
              </div>
              {a.instructions && <p className="mt-3 text-sm text-slate-600">{a.instructions}</p>}
              {a.status === 'reviewed' && (
                <div className="mt-3 rounded-xl bg-lab-50 p-3 text-sm text-slate-700">
                  <p className="font-medium text-lab-700">{a.marks != null ? t('asg.feedbackMarks', 'Teacher feedback - {n} marks', { n: a.marks }) : t('asg.feedback', 'Teacher feedback')}</p>
                  <p className="mt-1">{a.feedback}</p>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {['assigned', 'in_progress'].includes(a.status) && (
                  <>
                    <Link to={`/experiments/${a.experiment?.slug}`} className="btn-secondary !py-2">{t('asg.open', 'Open experiment')}</Link>
                    <Link to="/records" className="btn-primary !py-2">{t('asg.writeRecord', 'Write practical record')}</Link>
                  </>
                )}
                {a.practicalRecord && <Link to={`/records/${a.practicalRecord}`} className="btn-secondary !py-2">{t('asg.viewRecord', 'View my practical record')}</Link>}
              </div>
              {['assigned', 'in_progress'].includes(a.status) && <p className="mt-2 text-xs text-slate-500">{t('asg.howToSubmit', 'To hand in this assignment, finish the experiment, then write and submit your practical record.')}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ------------------------------ teacher ------------------------------ */
function TeacherAssignments() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(params.get('status') || '');
  const [showForm, setShowForm] = useState(Boolean(params.get('experiment') || params.get('new')));
  const [dialog, setDialog] = useState(null); // { type: 'review' | 'edit' | 'delete', a }
  const [feedback, setFeedback] = useState('');
  const [marks, setMarks] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const { data, loading, error, reload } = useAsync(() => labService.assignments({ limit: 100, status: status || undefined }), [status]);

  const open = (type, a) => {
    setDialogError('');
    setFeedback(''); setMarks(''); setDue(a.dueDate.slice(0, 10)); setNote(a.instructions || '');
    setDialog({ type, a });
  };
  const close = () => setDialog(null);

  const run = async (fn) => {
    setBusy(true);
    setDialogError('');
    try { await fn(); close(); reload(); } catch (err) { setDialogError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  const review = () => {
    if (!feedback.trim()) return setDialogError('Write some feedback for the student');
    const m = marks === '' ? undefined : Number(marks);
    if (m !== undefined && (Number.isNaN(m) || m < 0 || m > 100)) return setDialogError('Marks must be between 0 and 100');
    return run(() => labService.reviewAssignment(dialog.a.id, { feedback: feedback.trim(), marks: m }));
  };
  const saveEdit = () => {
    const d = new Date(`${due}T23:59:00`);
    if (!due || d.getTime() <= Date.now()) return setDialogError('Choose a due date in the future');
    return run(() => labService.updateAssignment(dialog.a.id, { dueDate: d.toISOString(), instructions: note.trim() }));
  };

  const closeForm = () => { setShowForm(false); params.delete('experiment'); params.delete('new'); setParams(params, { replace: true }); };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In progress</option>
          <option value="submitted">Submitted - awaiting review</option>
          <option value="reviewed">Reviewed</option>
        </select>
        {!showForm && <button type="button" className="btn-primary" onClick={() => setShowForm(true)}><Plus size={16} aria-hidden="true" /> New assignment</button>}
      </div>

      {showForm && <AssignmentForm initialExperimentId={params.get('experiment') || ''} onCreated={reload} onCancel={closeForm} />}

      <Alert>{error}</Alert>
      {loading && !data ? <Spinner /> : (data?.assignments.length ?? 0) === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments found">Create an assignment to give an experiment to your students.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-slate-100 text-xs text-slate-500">
              <tr>
                {['Student', 'Experiment', 'Due', 'Status', ''].map((h) => <th key={h || 'actions'} scope="col" className="px-5 py-3 font-medium">{h || <span className="sr-only">Actions</span>}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assignments.map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-3">
                    <Link to={`/teacher/students/${a.student?.id}`} className="font-medium text-slate-900 hover:text-brand-700">{a.student?.name}</Link>
                    <p className="text-xs text-slate-500">{a.student?.grade ? `Class ${a.student.grade}${a.student.section || ''}` : ''}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{a.experiment?.title}</td>
                  <td className="px-5 py-3 text-slate-700">{formatDate(a.dueDate)}</td>
                  <td className="px-5 py-3"><StatusBadge status={a.status} overdue={a.isOverdue} /></td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {a.practicalRecord && <><Link to={`/records/${a.practicalRecord}`} className="btn-secondary !px-3 !py-1.5 text-xs">View record</Link>{' '}</>}
                    {a.status === 'submitted' && <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => open('review', a)}>Review</button>}
                    {['assigned', 'in_progress'].includes(a.status) && (
                      <>
                        <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => open('edit', a)}>Edit</button>{' '}
                        <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs text-red-600" onClick={() => open('delete', a)}>Delete</button>
                      </>
                    )}
                    {a.status === 'reviewed' && <span className="text-xs text-slate-500">{a.marks != null ? `${a.marks} marks` : 'Reviewed'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.type === 'review' && (
        <Modal title={`Review: ${dialog.a.student?.name}`} onClose={close}
          footer={<><button type="button" className="btn-secondary" onClick={close}>Cancel</button><button type="button" className="btn-primary" disabled={busy} onClick={review}>Save review</button></>}>
          <p className="mb-4 text-sm text-slate-600">{dialog.a.experiment?.title}</p>
          <Alert>{dialogError}</Alert>
          <div className="space-y-4">
            <div><label htmlFor="rv-fb" className="label">Feedback</label><textarea id="rv-fb" rows={4} maxLength={1000} className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} /></div>
            <div><label htmlFor="rv-marks" className="label">Marks (0-100, optional)</label><input id="rv-marks" type="number" min="0" max="100" className="input" value={marks} onChange={(e) => setMarks(e.target.value)} /></div>
          </div>
        </Modal>
      )}
      {dialog?.type === 'edit' && (
        <Modal title="Edit assignment" onClose={close}
          footer={<><button type="button" className="btn-secondary" onClick={close}>Cancel</button><button type="button" className="btn-primary" disabled={busy} onClick={saveEdit}>Save changes</button></>}>
          <Alert>{dialogError}</Alert>
          <div className="space-y-4">
            <div><label htmlFor="ed-due" className="label">Due date</label><input id="ed-due" type="date" min={tomorrowISO()} className="input" value={due} onChange={(e) => setDue(e.target.value)} /></div>
            <div><label htmlFor="ed-note" className="label">Instructions</label><input id="ed-note" maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          </div>
        </Modal>
      )}
      {dialog?.type === 'delete' && (
        <Modal title="Delete this assignment?" onClose={close}
          footer={<><button type="button" className="btn-secondary" onClick={close}>Keep it</button><button type="button" className="btn-primary !bg-red-600 hover:!bg-red-700" disabled={busy} onClick={() => run(() => labService.deleteAssignment(dialog.a.id))}>Delete</button></>}>
          <Alert>{dialogError}</Alert>
          <p className="text-sm text-slate-600">{dialog.a.experiment?.title} will be removed from {dialog.a.student?.name}'s list.</p>
        </Modal>
      )}
    </>
  );
}

export default function Assignments() {
  const { user } = useAuth();
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('nav.assignments', 'Assignments')}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {user.role === 'teacher' ? 'Assign experiments, follow submissions and give feedback.' : t('asg.subtitle', 'Experiments your teachers have given you.')}
        </p>
      </div>
      {user.role === 'teacher' ? <TeacherAssignments /> : <StudentAssignments />}
    </div>
  );
}
