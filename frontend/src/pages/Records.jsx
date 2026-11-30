import { useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import RecordStatus from '../components/RecordStatus';
import Spinner from '../components/Spinner';
import { useI18n } from '../context/I18nContext';
import useAsync from '../hooks/useAsync';
import { getErrorMessage } from '../services/api';
import { labService } from '../services/labService';
import * as repo from '../offline/repository';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/validation';

export default function Records() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const records = useAsync(() => repo.listRecords(user), [user]);
  const progress = useAsync(() => labService.myProgress(lang), [lang]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const haveRecord = new Set((records.data || []).map((r) => r.experiment.slug));
  const ready = (progress.data || []).filter((p) => p.status === 'completed' && !haveRecord.has(p.experiment.slug));

  const create = async (p) => {
    setBusy(p.experiment.id);
    setError('');
    try {
      const rec = await repo.ensureRecord(user, p.experiment, lang);
      navigate(`/records/${rec.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy('');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('records.title', 'Practical records')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('records.subtitle', 'Your observations, calculations and conclusions, ready to print or download.')}</p>
      </div>
      <Alert>{records.error || progress.error || error}</Alert>

      {ready.length > 0 && (
        <section aria-labelledby="ready-h">
          <h2 id="ready-h" className="mb-3 font-semibold text-slate-900">{t('records.ready', 'Experiments you finished')}</h2>
          <ul className="card divide-y divide-slate-100">
            {ready.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div><p className="font-medium text-slate-900">{p.experiment.title}</p><p className="text-xs text-slate-500">{p.experiment.subject?.name}</p></div>
                <button type="button" className="btn-primary !py-2" disabled={busy === p.experiment.id} onClick={() => create(p)}>
                  <Plus size={16} aria-hidden="true" /> {busy === p.experiment.id ? t('records.creating', 'Creating...') : t('records.create', 'Create practical record')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="mine-h">
        <h2 id="mine-h" className="mb-3 font-semibold text-slate-900">{t('records.mine', 'My records')}</h2>
        {records.loading && !records.data ? <Spinner /> : (records.data || []).length === 0 ? (
          <EmptyState icon={FileText} title={t('records.none', 'No practical records yet')}>
            {t('records.noneHelp', 'Finish an experiment in the lab. You can then create its practical record here.')}
          </EmptyState>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {records.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <Link to={`/records/${r.id}`} className="font-medium text-slate-900 hover:text-brand-700">{r.title}</Link>
                  <p className="text-xs text-slate-500">{t('records.performed', 'Performed on {date}', { date: formatDate(r.performedOn) })}{r.marks != null ? ` - ${t('records.marks', '{n} marks', { n: r.marks })}` : ''}</p>
                </div>
                <div className="flex items-center gap-3"><RecordStatus status={r.status} /><Link to={`/records/${r.id}`} className="btn-secondary !py-1.5 text-xs">{t('records.open', 'Open')}</Link></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
