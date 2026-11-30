import { useT } from '../context/I18nContext';

const STYLES = { draft: 'bg-slate-100 text-slate-700', submitted: 'bg-brand-50 text-brand-700', reviewed: 'bg-lab-50 text-lab-700' };

export default function RecordStatus({ status }) {
  const t = useT();
  const labels = { draft: t('rec.statusDraft', 'Draft'), submitted: t('status.submitted', 'Submitted'), reviewed: t('status.reviewed', 'Reviewed') };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status]}`}>{labels[status] || status}</span>;
}
