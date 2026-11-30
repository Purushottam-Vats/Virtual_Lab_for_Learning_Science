import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '../context/I18nContext';

export default function Pagination({ pagination, onPage }) {
  const t = useT();
  if (!pagination || pagination.pages <= 1) return null;
  const { page, pages } = pagination;
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label={t('page.label', 'Pagination')}>
      <button type="button" className="btn-secondary !px-3 !py-2" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" /> {t('page.prev', 'Previous')}
      </button>
      <span className="text-sm text-slate-600">{t('page.of', 'Page {page} of {pages}', { page, pages })}</span>
      <button type="button" className="btn-secondary !px-3 !py-2" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t('page.next', 'Next')} <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
