import { Link, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import useAsync from '../hooks/useAsync';
import { labService } from '../services/labService';
import { formatDate, timeAgo } from '../utils/validation';
import { ACTIVITY_TEXT } from './TeacherDashboard';

const PROGRESS_LABEL = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };

export default function StudentDetail() {
  const { id } = useParams();
  const { data, loading, error } = useAsync(() => labService.teacherStudent(id, 'en'), [id]);

  if (loading && !data) return <Spinner />;
  if (error) return <div className="space-y-4"><Alert>{error}</Alert><Link to="/teacher/students" className="btn-secondary">Back to students</Link></div>;
  if (!data) return null;
  const { student, assignments, progress, activities, records = [] } = data;

  return (
    <div className="space-y-8">
      <div>
        <p className="mb-1 text-sm text-slate-500"><Link to="/teacher/students" className="hover:underline">Students</Link> / {student.name}</p>
        <h1 className="text-2xl font-semibold text-slate-900">{student.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {student.grade ? `Class ${student.grade}${student.section || ''}` : 'Student'}{student.school ? ` - ${student.school}` : ''} - {student.email}
        </p>
      </div>

      <section aria-labelledby="as-h">
        <h2 id="as-h" className="mb-3 font-semibold text-slate-900">Your assignments for this student</h2>
        {assignments.length === 0 ? <EmptyState title="Nothing assigned yet" /> : (
          <ul className="card divide-y divide-slate-100">
            {assignments.map((a) => (
              <li key={a.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="font-medium text-slate-900">{a.experiment?.title}</p><p className="text-xs text-slate-500">Due {formatDate(a.dueDate)}{a.marks != null ? ` - ${a.marks} marks` : ''}</p></div>
                  <StatusBadge status={a.status} overdue={a.isOverdue} />
                </div>
                {a.feedback && <p className="mt-2 text-sm text-slate-600">Feedback: {a.feedback}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="rc-h">
        <h2 id="rc-h" className="mb-3 font-semibold text-slate-900">Practical records</h2>
        {records.length === 0 ? <EmptyState title="No submitted records yet" /> : (
          <ul className="card divide-y divide-slate-100">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <Link to={`/records/${r.id}`} className="font-medium text-slate-900 hover:text-brand-700">{r.title}</Link>
                <span className="text-xs text-slate-500">{r.status === 'reviewed' ? `Reviewed${r.marks != null ? ` - ${r.marks} marks` : ''}` : 'Waiting for review'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pr-h">
        <h2 id="pr-h" className="mb-3 font-semibold text-slate-900">Experiment progress and observations</h2>
        {progress.length === 0 ? <EmptyState title="No experiments opened yet" /> : (
          <div className="space-y-3">
            {progress.map((p) => (
              <div key={p.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="font-medium text-slate-900">{p.experiment.title}</p><p className="text-xs text-slate-500">{p.experiment.subject?.name} - last opened {timeAgo(p.lastAccessedAt)}</p></div>
                  <div className="text-right text-xs text-slate-600">
                    <p className="font-medium">{PROGRESS_LABEL[p.status]}</p>
                    {p.quizScore != null && <p>Quiz score {p.quizScore}%</p>}
                  </div>
                </div>
                {p.observations?.length > 0 ? (
                  <table className="mt-3 w-full text-left text-sm">
                    <thead className="text-xs text-slate-500"><tr><th className="py-1 font-medium">Observation</th><th className="py-1 font-medium">Value</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {p.observations.map((o, i) => <tr key={i}><td className="py-1.5 text-slate-700">{o.label}</td><td className="py-1.5 text-slate-700">{o.value} {o.unit}</td></tr>)}
                    </tbody>
                  </table>
                ) : <p className="mt-3 text-sm text-slate-500">No observations recorded yet.</p>}
                {p.result && <p className="mt-3 text-sm text-slate-700"><span className="font-medium">Result:</span> {p.result}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="ac-h">
        <h2 id="ac-h" className="mb-3 font-semibold text-slate-900">Recent activity</h2>
        {activities.length === 0 ? <EmptyState title="No activity yet" /> : (
          <ul className="card divide-y divide-slate-100">
            {activities.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm">
                <span className="text-slate-700">{ACTIVITY_TEXT[a.type] || a.type}{a.experiment ? <> <span className="font-medium">{a.experiment.title}</span></> : ''}</span>
                <span className="text-xs text-slate-500">{timeAgo(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
