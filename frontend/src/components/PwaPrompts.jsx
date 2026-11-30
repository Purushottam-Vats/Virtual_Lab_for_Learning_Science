import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useT } from '../context/I18nContext';
import { applyUpdate, onUpdateReady } from '../pwa/register';

// "A new version is ready". Never reloads by itself: only when the student presses the button, after typed text was saved.
export function UpdatePrompt() {
  const t = useT();
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => onUpdateReady(setReady), []);
  if (!ready || hidden) return null;
  const go = async () => { setBlocked(!(await applyUpdate())); };
  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md space-y-2 rounded-2xl bg-white p-4 text-sm shadow-card ring-1 ring-brand-200 print:hidden" role="status">
      <p className="font-medium text-slate-900">{t('pwa.updateReady', 'A new version of Virtual Lab is ready.')}</p>
      <p className="text-xs text-slate-600">{t('pwa.updateHelp', 'Your work is saved first. The page reloads only when you press the button.')}</p>
      {blocked && <p className="text-xs text-red-700" role="alert">{t('pwa.updateBlocked', 'Please finish or fix what you are typing first, then press Update now.')}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" onClick={go}><RefreshCw size={14} aria-hidden="true" /> {t('pwa.updateNow', 'Update now')}</button>
        <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => setHidden(true)}>{t('pwa.later', 'Later')}</button>
      </div>
    </div>
  );
}

const DISMISSED = 'vl_install_dismissed';
const VISITS = 'vl_visits';
const QUIET_DAYS = 30;
const standalone = () => (typeof window !== 'undefined') && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

// Offers to install the app. It does not nag: never when already installed, only from the second visit, and after
// "Not now" it stays quiet for 30 days.
export function InstallPrompt() {
  const t = useT();
  const [event, setEvent] = useState(null);
  useEffect(() => {
    const visits = Number(localStorage.getItem(VISITS) || 0) + 1;
    localStorage.setItem(VISITS, String(visits));
    const onPrompt = (e) => {
      e.preventDefault();
      const dismissed = Number(localStorage.getItem(DISMISSED) || 0);
      const quiet = dismissed && Date.now() - dismissed < QUIET_DAYS * 86400000;
      if (visits >= 2 && !quiet && !standalone()) setEvent(e);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  if (!event) return null;
  const dismiss = () => { localStorage.setItem(DISMISSED, String(Date.now())); setEvent(null); };
  const install = async () => { event.prompt(); try { await event.userChoice; } finally { setEvent(null); } };
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md space-y-2 rounded-2xl bg-white p-4 text-sm shadow-card ring-1 ring-slate-200 print:hidden" role="region" aria-label={t('pwa.installTitle', 'Install Virtual Lab')}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-slate-900">{t('pwa.installText', 'Install Virtual Lab on this device to open it like an app, even without internet.')}</p>
        <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label={t('pwa.notNow', 'Not now')} onClick={dismiss}><X size={16} aria-hidden="true" /></button>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" onClick={install}><Download size={14} aria-hidden="true" /> {t('pwa.install', 'Install')}</button>
        <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={dismiss}>{t('pwa.notNow', 'Not now')}</button>
      </div>
    </div>
  );
}
