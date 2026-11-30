import { ArrowRight, ClipboardList, History, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import ConnectionBadge from '../components/ConnectionBadge';
import EmptyState from '../components/EmptyState';
import ExperimentCard from '../components/ExperimentCard';
import ProgressBar from '../components/ProgressBar';
import Spinner from '../components/Spinner';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import SubjectIcon from '../components/SubjectIcon';
import { useAuth } from '../context/AuthContext';
import useAsync from '../hooks/useAsync';
import { labService } from '../services/labService';
import { formatDate, timeAgo } from '../utils/validation';
import { useT } from '../context/I18nContext';

export default function StudentDashboard() {
  const { user } = useAuth();
  const t = useT();
  const { data, loading, error } = useAsync(() => labService.studentDashboard(user.preferredLanguage), [user.preferredLanguage]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('dash.hello', 'Hello, {name}', { name: user.name.split(' ')[0] })}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user.grade ? t('common.classOf', 'Class {grade}{section}', { grade: user.grade, section: user.section || '' }) : t('role.student', 'Student')}{user.school ? ` - ${user.school}` : ''}
          </p>
        </div>
        <ConnectionBadge />
      </div>

      <Alert>{error}</Alert>
      {loading && <Spinner />}

      {data && (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label={t('dash.available', 'Experiments available')} value={data.stats.totalExperiments} />
            <StatCard label={t('dash.completed', 'Completed')} value={data.stats.completed} hint={data.stats.inProgress ? t('dash.nInProgress', '{n} in progress', { n: data.stats.inProgress }) : undefined} tone="good" />
            <StatCard
              label={t('dash.pending', 'Pending assignments')}
              value={data.stats.pendingAssignments}
              hint={data.stats.overdueAssignments ? t('dash.nOverdue', '{n} overdue', { n: data.stats.overdueAssignments }) : undefined}
              tone={data.stats.overdueAssignments ? 'bad' : 'default'}
            />
            <div className="card p-5">
              <p className="text-3xl font-semibold text-slate-900">{data.stats.learningProgress}%</p>
              <p className="mb-3 mt-1 text-sm text-slate-600">{t('dash.progress', 'Learning progress')}</p>
              <ProgressBar value={data.stats.learningProgress} label={t('dash.progress', 'Learning progress')} />
            </div>
          </section>

          <section aria-labelledby="continue-h">
            <h2 id="continue-h" className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><History size={18} aria-hidden="true" /> {t('dash.recent', 'Recently accessed')}</h2>
            {data.recent.length === 0 ? (
              <EmptyState icon={History} title={t('dash.noneOpened', 'You have not opened any experiment yet')}>
                {t('dash.noneOpenedHelp', 'Pick a subject below or try a recommended experiment to get started.')}
              </EmptyState>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.recent.map((e) => (
                  <div key={e.id}>
                    <ExperimentCard experiment={e} chip={e.status === 'completed' ? 'completed' : 'in_progress'} />
                    <p className="mt-1.5 px-1 text-xs text-slate-500">{t('dash.opened', 'Opened {when}', { when: timeAgo(e.lastAccessedAt) })}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="subjects-h">
            <h2 id="subjects-h" className="mb-3 font-semibold text-slate-900">{t('nav.subjects', 'Subjects')}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {data.subjectProgress.map((s) => (
                <Link key={s.id} to={`/subjects/${s.key}`} className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-center gap-3">
                    <SubjectIcon name={s.icon} color={s.color} />
                    <div>
                      <h3 className="font-semibold text-slate-900">{s.name}</h3>
                      <p className="text-xs text-slate-500">{t('dash.nExperiments', '{n} experiments', { n: s.total })}</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs text-slate-600"><span>{t('dash.ofCompleted', '{done} of {total} completed', { done: s.completed, total: s.total })}</span><span>{s.percent}%</span></div>
                    <ProgressBar value={s.percent} color={s.color} label={`${s.name} progress`} />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid gap-8 lg:grid-cols-5">
            <section aria-labelledby="assign-h" className="lg:col-span-3">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="assign-h" className="flex items-center gap-2 font-semibold text-slate-900"><ClipboardList size={18} aria-hidden="true" /> {t('dash.upcoming', 'Upcoming assignments')}</h2>
                <Link to="/assignments" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">{t('dash.viewAll', 'View all')} <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
              {data.upcoming.length === 0 ? (
                <EmptyState icon={ClipboardList} title={t('dash.noPending', 'No pending assignments')}>{t('dash.noPendingHelp', 'Experiments your teacher assigns will show up here.')}</EmptyState>
              ) : (
                <ul className="card divide-y divide-slate-100">
                  {data.upcoming.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                      <div>
                        <Link to={`/experiments/${a.experiment?.slug}`} className="font-medium text-slate-900 hover:text-brand-700">{a.experiment?.title}</Link>
                        <p className="text-xs text-slate-500">{t('dash.fromDue', 'From {teacher} - due {date}', { teacher: a.teacherName, date: formatDate(a.dueDate) })}</p>
                      </div>
                      <StatusBadge status={a.status} overdue={a.isOverdue} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="rec-h" className="lg:col-span-2">
              <h2 id="rec-h" className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><Sparkles size={18} aria-hidden="true" /> {t('dash.recommended', 'Recommended for you')}</h2>
              {data.recommended.length === 0 ? (
                <EmptyState title={t('dash.allStarted', 'You have started every experiment')}>{t('dash.allStartedHelp', 'Great work! New experiments will appear here.')}</EmptyState>
              ) : (
                <ul className="space-y-3">
                  {data.recommended.map((e) => (
                    <li key={e.id}>
                      <Link to={`/experiments/${e.slug}`} className="card flex items-center gap-3 p-4 transition hover:shadow-lg">
                        <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: e.subject?.color }} aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{e.title}</p>
                          <p className="text-xs text-slate-500">
                            {e.subject?.name} - {t('card.minutes', '{n} min', { n: e.estimatedMinutes })}
                            {e.reason === 'assigned' && ` - ${t('dash.assignedBy', 'assigned by your teacher')}`}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
