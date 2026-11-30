import { Activity, ArrowRight, ClipboardCheck, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import ProgressBar from '../components/ProgressBar';
import Spinner from '../components/Spinner';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import useAsync from '../hooks/useAsync';
import { labService } from '../services/labService';
import { formatDate, timeAgo } from '../utils/validation';

export const ACTIVITY_TEXT = {
  login: 'logged in',
  experiment_started: 'started',
  experiment_completed: 'completed',
  observation_saved: 'saved observations for',
  quiz_attempted: 'attempted the quiz for',
  record_created: 'created a practical record for',
  record_downloaded: 'downloaded the record for',
  assignment_submitted: 'submitted',
  ai_question: 'asked the AI tutor about',
};

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useAsync(() => labService.teacherDashboard('en'), []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Welcome, {user.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{user.school || 'Teacher'}</p>
        </div>
        <Link to="/assignments?new=1" className="btn-primary"><Plus size={16} aria-hidden="true" /> Assign experiment</Link>
      </div>

      <Alert>{error}</Alert>
      {loading && <Spinner />}

      {data && (
        <>
          {data.stats.overdue > 0 && (
            <Alert>{data.stats.overdue} assignment{data.stats.overdue > 1 ? 's are' : ' is'} overdue. <Link to="/assignments?status=assigned" className="font-semibold underline">Review them</Link></Alert>
          )}

          <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Registered students" value={data.stats.totalStudents} />
            <StatCard label="Experiments" value={data.stats.totalExperiments} />
            <StatCard label="Assigned" value={data.stats.assigned} />
            <StatCard label="Completed" value={data.stats.completed} tone="good" hint="submitted or reviewed" />
            <StatCard label="Pending submissions" value={data.stats.pendingSubmissions} tone={data.stats.overdue ? 'warn' : 'default'} />
            <StatCard label="Awaiting review" value={data.stats.awaitingReview} tone={data.stats.awaitingReview ? 'warn' : 'default'} />
          </section>

          <div className="grid gap-8 lg:grid-cols-5">
            <section className="lg:col-span-3" aria-labelledby="sp-h">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="sp-h" className="font-semibold text-slate-900">Student-wise progress</h2>
                <Link to="/teacher/students" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">All students <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
              {data.studentProgress.length === 0 ? (
                <EmptyState title="No assignments yet">Progress appears here once you assign experiments.</EmptyState>
              ) : (
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[30rem] text-left text-sm">
                    <thead className="border-b border-slate-100 text-xs text-slate-500">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-medium">Student</th>
                        <th scope="col" className="px-5 py-3 font-medium">Completed</th>
                        <th scope="col" className="w-40 px-5 py-3 font-medium">Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.studentProgress.map((s) => (
                        <tr key={s.id}>
                          <td className="px-5 py-3">
                            <Link to={`/teacher/students/${s.id}`} className="font-medium text-slate-900 hover:text-brand-700">{s.name}</Link>
                            <p className="text-xs text-slate-500">{s.grade ? `Class ${s.grade}${s.section || ''}` : ''}</p>
                          </td>
                          <td className="px-5 py-3 text-slate-700">{s.completed} / {s.assigned}</td>
                          <td className="px-5 py-3"><div className="flex items-center gap-2"><ProgressBar value={s.percent} label={`${s.name} progress`} /><span className="w-9 text-right text-xs text-slate-600">{s.percent}%</span></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="space-y-8 lg:col-span-2">
              <section aria-labelledby="sub-h">
                <h2 id="sub-h" className="mb-3 font-semibold text-slate-900">Subject-wise progress</h2>
                {data.subjectProgress.length === 0 ? <EmptyState title="No data yet" /> : (
                  <div className="card space-y-4 p-5">
                    {data.subjectProgress.map((s) => (
                      <div key={s.key}>
                        <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-slate-800">{s.name}</span><span className="text-slate-500">{s.completed} / {s.assigned} - {s.percent}%</span></div>
                        <ProgressBar value={s.percent} color={s.color} label={`${s.name} completion`} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="rev-h">
                <h2 id="rev-h" className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><ClipboardCheck size={18} aria-hidden="true" /> Waiting for your review</h2>
                {data.pendingReviews.length === 0 ? <EmptyState title="Nothing to review">Submitted work will appear here.</EmptyState> : (
                  <ul className="card divide-y divide-slate-100">
                    {data.pendingReviews.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <div><p className="font-medium text-slate-900">{r.student?.name}</p><p className="text-xs text-slate-500">{r.experiment?.title} - {formatDate(r.submittedAt)}</p></div>
                        <Link to="/assignments?status=submitted" className="btn-primary !px-3 !py-1.5 text-xs">Review</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          <section aria-labelledby="act-h">
            <h2 id="act-h" className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><Activity size={18} aria-hidden="true" /> Recent student activity</h2>
            {data.recentActivities.length === 0 ? <EmptyState title="No activity yet" /> : (
              <ul className="card divide-y divide-slate-100">
                {data.recentActivities.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                    <p className="text-slate-700">
                      <Link to={`/teacher/students/${a.student.id}`} className="font-medium text-slate-900 hover:text-brand-700">{a.student.name}</Link>{' '}
                      {ACTIVITY_TEXT[a.type] || a.type}{a.experiment ? <> <span className="font-medium">{a.experiment.title}</span></> : ''}
                    </p>
                    <span className="text-xs text-slate-500">{timeAgo(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
