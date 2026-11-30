import { useT } from '../context/I18nContext';

const STYLES = {
  assigned: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-50 text-amber-700',
  submitted: 'bg-brand-50 text-brand-700',
  reviewed: 'bg-lab-50 text-lab-700',
  overdue: 'bg-red-50 text-red-700',
};

export default function StatusBadge({ status, overdue }) {
  const t = useT();
  const key = overdue ? 'overdue' : status;
  const labels = {
    assigned: t('status.assigned', 'Assigned'),
    in_progress: t('status.in_progress', 'In progress'),
    submitted: t('status.submitted', 'Submitted'),
    reviewed: t('status.reviewed', 'Reviewed'),
    overdue: t('status.overdue', 'Overdue'),
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[key]}`}>{labels[key]}</span>;
}
