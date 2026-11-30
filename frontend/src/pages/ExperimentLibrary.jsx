import { useEffect, useState } from 'react';
import { FlaskConical, Search } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import ExperimentCard from '../components/ExperimentCard';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';
import useAsync from '../hooks/useAsync';
import useContentLang from '../hooks/useContentLang';
import useDebounce from '../hooks/useDebounce';
import { labService } from '../services/labService';
import { useT } from '../context/I18nContext';

const PAGE_SIZE = 12;

export default function ExperimentLibrary() {
  const { key } = useParams(); // present on /subjects/:key, absent on /experiments
  const t = useT();
  const [lang] = useContentLang();
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search.trim(), 300);

  const subjects = useAsync(() => labService.subjects(lang), [lang]);
  useEffect(() => setPage(1), [key, q, difficulty]);

  const { data, loading, error } = useAsync(
    () => labService.experiments({ subject: key || undefined, q: q || undefined, difficulty: difficulty || undefined, lang, page, limit: PAGE_SIZE }),
    [key, q, difficulty, lang, page]
  );

  const subject = subjects.data?.find((s) => s.key === key);
  const filtering = Boolean(q || difficulty);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {key && <p className="mb-1 text-sm text-slate-500"><Link to="/subjects" className="hover:underline">{t('nav.subjects', 'Subjects')}</Link> / {subject?.name || key}</p>}
          <h1 className="text-2xl font-semibold text-slate-900">{key ? t('lib.subjectTitle', '{subject} experiments', { subject: subject?.name || t('lib.subject', 'Subject') }) : t('lib.title', 'Experiment library')}</h1>
          {subject && <p className="mt-1 text-sm text-slate-500">{subject.description}</p>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('lib.filterSubject', 'Filter by subject')}>
        {[{ key: '', name: t('lib.all', 'All subjects') }, ...(subjects.data || [])].map((s) => {
          const active = (s.key || '') === (key || '');
          return (
            <Link
              key={s.key || 'all'}
              to={s.key ? `/subjects/${s.key}` : '/experiments'}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${active ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
            >
              {s.name}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            className="input !pl-10"
            placeholder={t('lib.searchPlaceholder', 'Search experiments, topics or keywords')}
            aria-label={t('lib.search', 'Search experiments')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input sm:!w-48" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label={t('lib.filterDifficulty', 'Filter by difficulty')}>
          <option value="">{t('lib.anyDifficulty', 'Any difficulty')}</option>
          <option value="beginner">{t('diff.beginner', 'Beginner')}</option>
          <option value="intermediate">{t('diff.intermediate', 'Intermediate')}</option>
          <option value="advanced">{t('diff.advanced', 'Advanced')}</option>
        </select>
      </div>

      <Alert>{error}</Alert>
      {loading && !data && <Spinner />}
      {data && (
        <>
          <p className="text-sm text-slate-500" aria-live="polite">
            {filtering ? t('lib.matches', '{n} matching experiments', { n: data.pagination.total }) : t('lib.count', '{n} experiments', { n: data.pagination.total })}
          </p>
          {data.experiments.length === 0 ? (
            <EmptyState icon={FlaskConical} title={t('lib.none', 'No experiments found')}>{t('lib.noneHelp', 'Try a different word or clear the filters.')}</EmptyState>
          ) : (
            <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
              {data.experiments.map((e) => <ExperimentCard key={e.id} experiment={e} />)}
            </div>
          )}
          <Pagination pagination={data.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
