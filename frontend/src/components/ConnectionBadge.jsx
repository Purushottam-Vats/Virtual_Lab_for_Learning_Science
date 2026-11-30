import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CloudUpload, KeyRound, Loader2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import useOnlineStatus from '../hooks/useOnlineStatus';
import useSyncState from '../offline/useSyncState';
import { syncNow } from '../offline/runtime';
import OfflineHelp from './OfflineHelp';

const TONES = {
  online: 'bg-lab-50 text-lab-700',
  synced: 'bg-lab-50 text-lab-700',
  syncing: 'bg-brand-50 text-brand-700',
  pending: 'bg-amber-50 text-amber-700',
  offline: 'bg-amber-50 text-amber-700',
  error: 'bg-red-50 text-red-700',
  auth: 'bg-red-50 text-red-700',
};

// Shows: online / offline / syncing / "N changes waiting" / sync problem / sign in to sync. Press it for the details,
// a "Sync now" button and what works offline. The text is announced politely to screen readers when it changes.
export default function ConnectionBadge() {
  const online = useOnlineStatus();
  const sync = useSyncState();
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onDown = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  const n = sync.pending;
  let kind = 'online';
  if (!online) kind = 'offline';
  else if (sync.active) {
    if (sync.status === 'auth') kind = 'auth';
    else if (sync.syncing) kind = 'syncing';
    else if (sync.status === 'error') kind = 'error';
    else if (n > 0) kind = 'pending';
    else kind = 'synced';
  }

  const waiting = n === 1 ? t('conn.waitingOne', '1 change waiting') : t('conn.waiting', '{n} changes waiting', { n });
  const labels = {
    online: t('conn.online', 'Online'),
    synced: t('conn.online', 'Online'),
    syncing: t('conn.syncing', 'Syncing...'),
    pending: waiting,
    offline: n > 0 ? t('conn.offlineWaiting', 'Offline - {n} waiting', { n }) : t('conn.offline', 'Offline'),
    error: t('conn.syncError', 'Sync problem'),
    auth: t('conn.signInToSync', 'Sign in to sync'),
  };
  const Icon = { online: Wifi, synced: Wifi, syncing: Loader2, pending: CloudUpload, offline: WifiOff, error: AlertTriangle, auth: KeyRound }[kind];
  const when = sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleTimeString(lang === 'en' ? 'en-IN' : `${lang}-IN`, { hour: '2-digit', minute: '2-digit' }) : null;

  const detail = {
    online: t('conn.dOnline', 'Connected to the internet.'),
    synced: n === 0 ? t('conn.dSynced', 'All changes are saved on the server.') : '',
    syncing: t('conn.dSyncing', 'Sending your changes to the server...'),
    pending: t('conn.dPending', 'Your changes are saved on this device and will be sent shortly.'),
    offline: t('conn.dOffline', 'No internet connection. You can keep working: your changes are saved on this device and sent when you are back online.'),
    error: t('conn.dError', 'Your changes are safe on this device, but they could not be sent. We will try again automatically.'),
    auth: t('conn.dAuth', 'Your sign-in has expired. Your work is safe on this device. Sign in again to send it.'),
  }[kind];

  return (
    <span ref={root} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${TONES[kind]}`}
        title={online ? t('conn.onlineTitle', 'Connected to the internet') : t('conn.offlineTitle', 'No internet connection')}
      >
        <Icon size={14} className={kind === 'syncing' ? 'animate-spin' : ''} aria-hidden="true" />
        <span>{labels[kind]}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">{labels[kind]}</span>

      {open && (
        <div id={panelId} role="region" aria-label={t('conn.panel', 'Connection and saving')} className="absolute right-0 top-full z-30 mt-2 w-72 space-y-3 rounded-2xl bg-white p-4 text-left shadow-card ring-1 ring-slate-200">
          <p className="text-sm font-medium text-slate-900">{labels[kind]}</p>
          {detail && <p className="text-xs text-slate-600">{detail}</p>}
          {sync.active && when && <p className="text-xs text-slate-500">{t('conn.lastSynced', 'Last synced at {time}', { time: when })}</p>}
          {sync.active && sync.lastError && kind === 'error' && <p className="text-xs text-red-700">{sync.lastError}</p>}
          {sync.active && sync.storage === 'memory' && <p className="text-xs text-amber-700">{t('conn.memoryOnly', 'This browser cannot keep offline data. Your work is kept only while this page stays open.')}</p>}
          {sync.active && (kind === 'error' || kind === 'pending' || kind === 'offline' || kind === 'synced' || kind === 'syncing') && (
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" disabled={!online || sync.syncing} onClick={() => syncNow()}>
              <RefreshCw size={14} aria-hidden="true" /> {kind === 'error' ? t('conn.retry', 'Try again') : t('conn.syncNow', 'Sync now')}
            </button>
          )}
          <hr className="border-slate-100" />
          <OfflineHelp />
        </div>
      )}
    </span>
  );
}
