import { AlertTriangle, KeyRound } from 'lucide-react';
import { useT } from '../context/I18nContext';
import useSyncState from '../offline/useSyncState';
import { dismissRejected } from '../offline/runtime';

// Messages that need a decision from the student: the login expired, the server refused something, or storage is limited.
export default function SyncBanner({ onSignIn }) {
  const t = useT();
  const sync = useSyncState();
  if (!sync.active) return null;
  return (
    <div className="space-y-2">
      {sync.status === 'auth' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
          <KeyRound size={18} aria-hidden="true" />
          <span className="flex-1">{t('banner.auth', 'Your sign-in has expired. Your work is safe on this device ({n} waiting). Sign in again and it will be sent.', { n: sync.pending })}</span>
          <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" onClick={onSignIn}>{t('banner.signIn', 'Sign in again')}</button>
        </div>
      )}
      {sync.rejected > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <span className="flex-1">{t('banner.rejected', '{n} change(s) made offline could not be applied by the server (for example, a record that was already submitted). Your own text is still on this device.', { n: sync.rejected })}</span>
          <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={dismissRejected}>{t('common.dismiss', 'Dismiss')}</button>
        </div>
      )}
      {sync.storage === 'memory' && (
        <div className="rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800" role="status">{t('banner.memory', 'This browser does not allow offline storage (private mode?). The app works, but your work is kept only while this page is open.')}</div>
      )}
    </div>
  );
}
