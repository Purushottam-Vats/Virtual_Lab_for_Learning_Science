import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../context/I18nContext';
import DifficultyBadge from './DifficultyBadge';

const CHIP_STYLES = {
  assigned: 'bg-brand-50 text-brand-700',
  beginner: 'bg-green-50 text-green-700',
  next: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-50 text-amber-700',
  completed: 'bg-lab-50 text-lab-700',
};

export default function ExperimentCard({ experiment: e, chip }) {
  const t = useT();
  const chipTexts = {
    assigned: t('card.assigned', 'Assigned by your teacher'),
    beginner: t('card.beginner', 'Good place to start'),
    next: t('card.next', 'Up next'),
    in_progress: t('card.inProgress', 'In progress'),
    completed: t('card.completed', 'Completed'),
  };
  const chipText = chipTexts[chip];
  const chipStyle = CHIP_STYLES[chip];
  return (
    <Link to={`/experiments/${e.slug}`} className="card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: e.subject?.color }} aria-hidden="true" />
          {e.subject?.name}
        </span>
        <DifficultyBadge level={e.difficulty} />
      </div>
      <h3 className="mt-3 font-semibold text-slate-900 group-hover:text-brand-700">{e.title}</h3>
      <p className="mt-1 text-xs text-slate-500">{e.topic}</p>
      <p className="mt-2 line-clamp-3 text-sm text-slate-600">{e.objective}</p>
      <div className="mt-auto flex items-center justify-between pt-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" /> {t('card.minutes', '{n} min', { n: e.estimatedMinutes })}</span>
        {chipText && <span className={`rounded-full px-2.5 py-0.5 font-medium ${chipStyle}`}>{chipText}</span>}
      </div>
    </Link>
  );
}
