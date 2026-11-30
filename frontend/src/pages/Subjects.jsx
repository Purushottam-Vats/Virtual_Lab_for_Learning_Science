import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import SubjectIcon from '../components/SubjectIcon';
import useAsync from '../hooks/useAsync';
import useContentLang from '../hooks/useContentLang';
import { labService } from '../services/labService';
import { useT } from '../context/I18nContext';

export default function Subjects() {
  const t = useT();
  const [lang] = useContentLang();
  const { data: subjects, loading, error } = useAsync(() => labService.subjects(lang), [lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('subjects.title', 'Choose a subject')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('subjects.subtitle', 'Each subject has its own experiment library.')}</p>
        </div>
      </div>
      <Alert>{error}</Alert>
      {loading && <Spinner />}
      {subjects && (
        <div className="grid gap-5 md:grid-cols-3">
          {subjects.map((s) => (
            <Link key={s.id} to={`/subjects/${s.key}`} className="card group flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
              <SubjectIcon name={s.icon} color={s.color} className="!h-12 !w-12" size={24} />
              <h2 className="mt-5 text-lg font-semibold text-slate-900">{s.name}</h2>
              <p className="mt-2 text-sm text-slate-600">{s.description}</p>
              <p className="mt-auto flex items-center justify-between pt-6 text-sm font-medium text-brand-600">
                {t('dash.nExperiments', '{n} experiments', { n: s.experimentCount })} <ArrowRight size={16} className="transition group-hover:translate-x-1" aria-hidden="true" />
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
