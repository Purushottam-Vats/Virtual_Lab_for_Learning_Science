import { CheckCircle2, Clock, FlaskConical, HelpCircle, Lightbulb, PlayCircle, Sprout, UserPlus, Wrench } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import DifficultyBadge from '../components/DifficultyBadge';
import ReadAloud, { VoiceNotice } from '../components/ReadAloud';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/I18nContext';
import useAsync from '../hooks/useAsync';
import useContentLang from '../hooks/useContentLang';
import { useSpeaking } from '../utils/speech';
import { labService } from '../services/labService';

function Section({ icon: Icon, title, children, listen }) {
  return (
    <section className="card p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">{Icon && <Icon size={18} className="text-lab-600" aria-hidden="true" />} {title}</h2>
        {listen}
      </div>
      {children}
    </section>
  );
}

export default function ExperimentDetails() {
  const { slug } = useParams();
  const { user } = useAuth();
  const t = useT();
  const navigate = useNavigate();
  const [lang] = useContentLang();
  const isStudent = user.role === 'student';
  const { data: exp, loading, error } = useAsync(() => labService.experiment(slug, lang), [slug, lang]);
  const progress = useAsync(() => (isStudent ? labService.myProgress(lang) : Promise.resolve([])), [isStudent]);
  const myStatus = progress.data?.find((p) => p.experiment?.slug === slug)?.status;
  const stepsSpeech = useSpeaking('steps');

  if (loading && !exp) return <Spinner />;
  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <Link to="/experiments" className="btn-secondary">{t('details.backLibrary', 'Back to the library')}</Link>
      </div>
    );
  }
  if (!exp) return null;
  const c = exp.content;
  const statusText = { in_progress: t('details.started', 'You have started this experiment.'), completed: t('details.completed', 'You have completed this experiment.') };

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1 text-sm text-slate-500">
          <Link to="/experiments" className="hover:underline">{t('nav.experiments', 'Experiments')}</Link> / <Link to={`/subjects/${exp.subject.key}`} className="hover:underline">{exp.subject.name}</Link>
        </p>
        <h1 className="text-2xl font-semibold text-slate-900">{c.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <DifficultyBadge level={exp.difficulty} />
          <span>{exp.topic}</span>
          <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" /> {t('card.minutes', '{n} min', { n: exp.estimatedMinutes })}</span>
          <ReadAloud id="intro" items={[c.title, c.objective, c.introduction]} label={t('details.listenIntro', 'Listen to the introduction')} />
        </div>
      </div>
      <VoiceNotice />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Section title={t('details.objective', 'Objective')}><p className="text-slate-700">{c.objective}</p></Section>
          <Section title={t('details.intro', 'Introduction')}><p className="leading-relaxed text-slate-700">{c.introduction}</p></Section>
          <Section icon={Wrench} title={t('details.equipment', 'Virtual equipment')}>
            <ul className="grid gap-2 sm:grid-cols-2">{c.equipment.map((item) => <li key={item} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{item}</li>)}</ul>
          </Section>
          <Section title={t('details.procedure', 'Procedure')} listen={<ReadAloud id="steps" items={c.steps} label={t('details.listenSteps', 'Listen to the steps')} />}>
            <ol className="space-y-3">
              {c.steps.map((step, i) => (
                <li key={step} className={`flex gap-3 rounded-lg px-2 py-1 transition ${stepsSpeech.index === i ? 'bg-brand-50' : ''}`}>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                  <span className="text-slate-700">{step}</span>
                </li>
              ))}
            </ol>
          </Section>
          <Section icon={Lightbulb} title={t('details.explanation', 'Scientific explanation')} listen={<ReadAloud id="explain" items={[c.explanation]} label={t('details.listenExplain', 'Listen to the explanation')} />}>
            <p className="leading-relaxed text-slate-700">{c.explanation}</p>
          </Section>
          {c.ruralContext && (
            <section className="rounded-2xl bg-lab-50 p-6 ring-1 ring-lab-100">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-semibold text-lab-700"><Sprout size={18} aria-hidden="true" /> {t('details.rural', 'Science around you')}</h2>
                <ReadAloud id="rural" items={[c.ruralContext]} label={t('details.listenRural', 'Listen to this example')} />
              </div>
              <p className="leading-relaxed text-slate-700">{c.ruralContext}</p>
            </section>
          )}
          <Section icon={HelpCircle} title={t('details.think', 'Think about it')}>
            <ul className="list-disc space-y-2 pl-5 text-slate-700">{c.relatedQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
          </Section>
        </div>

        <aside className="lg:col-span-1">
          <div className="card space-y-4 p-6 lg:sticky lg:top-24">
            <h2 className="font-semibold text-slate-900">{t('details.doIt', 'Do this experiment')}</h2>
            {isStudent ? (
              <>
                {myStatus && <p className="flex items-center gap-2 text-sm text-lab-700"><CheckCircle2 size={16} aria-hidden="true" /> {statusText[myStatus] || ''}</p>}
                <Link to={`/experiments/${exp.slug}/lab`} className="btn-primary w-full">
                  <PlayCircle size={18} aria-hidden="true" />
                  {myStatus === 'completed' ? t('details.review', 'Review experiment') : myStatus ? t('details.continue', 'Continue experiment') : t('details.start', 'Start experiment')}
                </Link>
                <p className="text-xs text-slate-500">{t('details.opensLab', 'Opens the virtual lab. Your observations are saved automatically as you work.')}</p>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">{t('details.teacherHelp', 'Try the simulation yourself, or give this experiment to a student or a whole class.')}</p>
                <Link to={`/experiments/${exp.slug}/lab`} className="btn-secondary w-full"><FlaskConical size={18} aria-hidden="true" /> {t('details.preview', 'Preview the simulation')}</Link>
                <button type="button" className="btn-primary w-full" onClick={() => navigate(`/assignments?experiment=${exp.id}`)}><UserPlus size={18} aria-hidden="true" /> {t('details.assign', 'Assign this experiment')}</button>
              </>
            )}
            <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{t('details.subject', 'Subject')}</dt><dd className="font-medium text-slate-800">{exp.subject.name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('details.topic', 'Topic')}</dt><dd className="text-right font-medium text-slate-800">{exp.topic}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('details.quiz', 'Quiz questions')}</dt><dd className="font-medium text-slate-800">{exp.quiz.length}</dd></div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
