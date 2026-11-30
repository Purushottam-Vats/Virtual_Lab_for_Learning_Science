import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { activate, deactivate } from '../offline/runtime';
import { prefetchCatalogue } from '../offline/prefetch';
import { registerServiceWorker } from '../pwa/register';
import { InstallPrompt, UpdatePrompt } from './PwaPrompts';

// Mounted once, above the pages: starts/stops offline sync for the signed-in student, saves the catalogue for offline use,
// registers the service worker and shows the update/install prompts.
export default function OfflineLayer() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const studentId = user && user.role === 'student' ? user.id : null;

  useEffect(() => { registerServiceWorker(); }, []);

  useEffect(() => {
    if (!studentId) { deactivate(); return undefined; }
    activate(user);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return undefined;
    const id = setTimeout(() => prefetchCatalogue(studentId, lang), 3000); // after the page has settled
    const onOnline = () => prefetchCatalogue(studentId, lang);
    window.addEventListener('online', onOnline);
    return () => { clearTimeout(id); window.removeEventListener('online', onOnline); };
  }, [studentId, lang]);

  return (<><UpdatePrompt /><InstallPrompt /></>);
}
