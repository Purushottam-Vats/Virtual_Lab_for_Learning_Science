import { useT } from '../context/I18nContext';

const STYLES = { beginner: 'bg-green-50 text-green-700', intermediate: 'bg-amber-50 text-amber-700', advanced: 'bg-red-50 text-red-700' };

export default function DifficultyBadge({ level }) {
  const t = useT();
  const labels = {
    beginner: t('diff.beginner', 'Beginner'),
    intermediate: t('diff.intermediate', 'Intermediate'),
    advanced: t('diff.advanced', 'Advanced'),
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[level] || STYLES.beginner}`}>{labels[level] || level}</span>;
}
