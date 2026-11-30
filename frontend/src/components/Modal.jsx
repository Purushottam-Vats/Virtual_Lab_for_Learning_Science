import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useT } from '../context/I18nContext';

export default function Modal({ title, onClose, children, footer }) {
  const t = useT();
  const titleId = useId();
  const ref = useRef(null);

  // Keep the latest onClose in a ref so the effect below runs ONCE (when the dialog opens).
  // Re-running it on every parent re-render would steal focus from the field the user is typing in.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement;
    const el = ref.current;
    (el?.querySelector('input, textarea, select')
      || el?.querySelector('button:not([data-close])')
      || el?.querySelector('button'))?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">{title}</h2>
          <button type="button" data-close onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label={t('common.closeDialog', 'Close dialog')}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
