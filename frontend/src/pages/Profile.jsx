import { useState } from 'react';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { LANGS } from '../translations';
import { getErrorMessage } from '../services/api';
import { authService } from '../services/authService';
import { passwordProblem } from '../utils/validation';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { t } = useI18n();
  const isStudent = user.role === 'student';
  const [form, setForm] = useState({ name: user.name, school: user.school || '', grade: user.grade || '', section: user.section || '', preferredLanguage: user.preferredLanguage || 'en' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const set = (f) => (e) => setForm((s) => ({ ...s, [f]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    if (form.name.trim().length < 2) return setMsg({ type: 'error', text: t('val.name', 'Enter your full name') });
    const payload = { name: form.name.trim(), school: form.school.trim(), preferredLanguage: form.preferredLanguage };
    if (isStudent) { if (form.grade) payload.grade = form.grade; payload.section = form.section.trim(); }
    setBusy(true);
    try {
      const updated = await authService.updateProfile(payload);
      updateUser(updated); // the app language follows the saved preference
      setMsg({ type: 'success', text: t('profile.saved', 'Profile saved.') });
    } catch (err) {
      setMsg({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    if (!pw.currentPassword) return setPwMsg({ type: 'error', text: t('profile.needCurrent', 'Enter your current password') });
    const problem = passwordProblem(pw.newPassword);
    if (problem) return setPwMsg({ type: 'error', text: problem });
    if (pw.newPassword !== pw.confirm) return setPwMsg({ type: 'error', text: t('profile.pwMismatch', 'The new passwords do not match') });
    setPwBusy(true);
    try {
      await authService.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      setPwMsg({ type: 'success', text: t('profile.pwUpdated', 'Password updated.') });
    } catch (err) {
      setPwMsg({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('profile.title', 'Profile and settings')}</h1>
        <p className="mt-1 text-sm text-slate-500">{user.role === 'teacher' ? t('profile.teacherAccount', 'Teacher account') : t('profile.studentAccount', 'Student account')} - {user.email}</p>
      </div>
      <form onSubmit={save} noValidate className="card space-y-4 p-6" aria-label={t('profile.formLabel', 'Profile')}>
        <h2 className="font-semibold text-slate-900">{t('profile.details', 'Your details')}</h2>
        <Alert type={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</Alert>
        <div><label htmlFor="pf-name" className="label">{t('field.fullName', 'Full name')}</label><input id="pf-name" className="input" value={form.name} onChange={set('name')} /></div>
        <div><label htmlFor="pf-school" className="label">{t('field.school', 'School')}</label><input id="pf-school" className="input" value={form.school} onChange={set('school')} /></div>
        {isStudent && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-grade" className="label">{t('field.class', 'Class')}</label>
              <select id="pf-grade" className="input" value={form.grade} onChange={set('grade')}>
                <option value="">{t('field.select', 'Select')}</option>
                {['6', '7', '8', '9', '10', '11', '12'].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div><label htmlFor="pf-section" className="label">{t('field.section', 'Section')}</label><input id="pf-section" className="input" maxLength={5} value={form.section} onChange={set('section')} /></div>
          </div>
        )}
        <div>
          <label htmlFor="pf-lang" className="label">{t('field.preferredLanguage', 'Preferred language')}</label>
          <select id="pf-lang" className="input" value={form.preferredLanguage} onChange={set('preferredLanguage')}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
        </div>
        <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={busy}>{busy ? t('rec.saving', 'Saving...') : t('profile.save', 'Save changes')}</button></div>
      </form>
      <form onSubmit={changePassword} noValidate className="card space-y-4 p-6" aria-label={t('profile.pwForm', 'Change password')}>
        <h2 className="font-semibold text-slate-900">{t('profile.pwForm', 'Change password')}</h2>
        <Alert type={pwMsg.type === 'success' ? 'success' : 'error'}>{pwMsg.text}</Alert>
        <div><label htmlFor="pw-cur" className="label">{t('profile.currentPw', 'Current password')}</label><input id="pw-cur" type="password" autoComplete="current-password" className="input" value={pw.currentPassword} onChange={(e) => setPw((s) => ({ ...s, currentPassword: e.target.value }))} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="pw-new" className="label">{t('profile.newPw', 'New password')}</label><input id="pw-new" type="password" autoComplete="new-password" className="input" value={pw.newPassword} onChange={(e) => setPw((s) => ({ ...s, newPassword: e.target.value }))} /></div>
          <div><label htmlFor="pw-conf" className="label">{t('profile.confirmNewPw', 'Confirm new password')}</label><input id="pw-conf" type="password" autoComplete="new-password" className="input" value={pw.confirm} onChange={(e) => setPw((s) => ({ ...s, confirm: e.target.value }))} /></div>
        </div>
        <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={pwBusy}>{pwBusy ? t('profile.updating', 'Updating...') : t('profile.updatePw', 'Update password')}</button></div>
      </form>
    </div>
  );
}
