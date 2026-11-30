import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useT } from '../context/I18nContext';
import { labService } from '../services/labService';
import { timeAgo } from '../utils/validation';

export default function NotificationBell() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const ref = useRef(null);

  const load = useCallback(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    labService.notifications().then(setData).catch(() => {}); // notifications are non-critical
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const onDoc = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);

  const markRead = async (n) => {
    if (n.read) return;
    setData((d) => ({ unreadCount: Math.max(0, d.unreadCount - 1), notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }));
    labService.markNotificationRead(n.id).catch(load);
  };
  const markAll = () => {
    setData((d) => ({ unreadCount: 0, notifications: d.notifications.map((x) => ({ ...x, read: true })) }));
    labService.markAllNotificationsRead().catch(load);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn-secondary relative !px-2.5 !py-2" onClick={() => { setOpen((o) => !o); if (!open) load(); }} aria-label={t('notif.label', 'Notifications, {n} unread', { n: data.unreadCount })} aria-expanded={open}>
        <Bell size={18} aria-hidden="true" />
        {data.unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white">{data.unreadCount}</span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 z-30 mt-2 w-80 max-w-[85vw] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">{t('notif.title', 'Notifications')}</p>
            {data.unreadCount > 0 && <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={markAll}>{t('notif.markAll', 'Mark all read')}</button>}
          </div>
          {data.notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">{t('notif.empty', 'You are all caught up.')}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {data.notifications.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => markRead(n)} className={`block w-full px-4 py-3 text-left text-sm hover:bg-slate-50 ${n.read ? '' : 'bg-brand-50/50'}`}>
                    <p className="font-medium text-slate-900">{n.title}</p>
                    {n.message && <p className="mt-0.5 text-slate-600">{n.message}</p>}
                    <p className="mt-1 text-xs text-slate-500">{timeAgo(n.createdAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
