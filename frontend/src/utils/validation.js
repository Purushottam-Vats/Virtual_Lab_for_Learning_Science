import { getCurrentLang, tr } from '../translations';

// Mirrors the backend rules (backend/validators/auth.js) so students get instant feedback.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordProblem(pw) {
  if (pw.length < 8) return tr('val.pwShort', 'Password must be at least 8 characters');
  if (pw.length > 72) return tr('val.pwLong', 'Password must be at most 72 characters');
  if (!/[A-Za-z]/.test(pw)) return tr('val.pwLetter', 'Password must contain at least one letter');
  if (!/\d/.test(pw)) return tr('val.pwNumber', 'Password must contain at least one number');
  return null;
}

export function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString(getCurrentLang() === 'en' ? undefined : `${getCurrentLang()}-IN`, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(value) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return tr('time.now', 'just now');
  if (m < 60) return tr('time.min', '{n} min ago', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? tr('time.hour', '1 hour ago') : tr('time.hours', '{n} hours ago', { n: h });
  const d = Math.floor(h / 24);
  return d === 1 ? tr('time.day', '1 day ago') : tr('time.days', '{n} days ago', { n: d });
}

// yyyy-mm-dd of tomorrow, for <input type="date" min=...>
export function tomorrowISO() {
  const d = new Date(Date.now() + 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
