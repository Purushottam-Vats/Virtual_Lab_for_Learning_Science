import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Alert from '../components/Alert';
import AuthLayout from '../layouts/AuthLayout';
import { homePathFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { LANGS } from '../translations';
import { getErrorMessage } from '../services/api';
import { EMAIL_RE, passwordProblem } from '../utils/validation';

const GRADES = ['6', '7', '8', '9', '10', '11', '12'];

export default function Register() {
  const { user, register } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    role: 'student', name: '', email: '', password: '', confirm: '',
    school: '', grade: '', section: '', preferredLanguage: lang, inviteCode: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homePathFor(user.role)} replace />;

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const isTeacher = form.role === 'teacher';

  const validate = () => {
    if (form.name.trim().length < 2) return t('val.name', 'Enter your full name');
    if (!EMAIL_RE.test(form.email.trim())) return t('val.email', 'Enter a valid email address');
    const pw = passwordProblem(form.password);
    if (pw) return pw;
    if (form.password !== form.confirm) return t('val.pwMatch', 'Passwords do not match');
    if (isTeacher && !form.inviteCode.trim()) return t('val.invite', 'Enter the teacher invite code given by your school');
    return null;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const problem = validate();
    if (problem) return setError(problem);
    const payload = { role: form.role, name: form.name.trim(), email: form.email.trim(), password: form.password, preferredLanguage: form.preferredLanguage };
    if (form.school.trim()) payload.school = form.school.trim();
    if (!isTeacher && form.grade) payload.grade = form.grade;
    if (!isTeacher && form.section.trim()) payload.section = form.section.trim();
    if (isTeacher) payload.inviteCode = form.inviteCode.trim();

    setBusy(true);
    try {
      const u = await register(payload);
      navigate(homePathFor(u.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={t('reg.title', 'Create your account')}
      subtitle={t('reg.subtitle', 'Students and teachers each get their own dashboard.')}
      footer={<>{t('reg.already', 'Already registered?')} <Link to="/login" className="font-medium text-brand-600 hover:underline">{t('landing.login', 'Log in')}</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Alert>{error}</Alert>
        <fieldset>
          <legend className="label">{t('reg.iAm', 'I am a')}</legend>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {[['student', t('reg.student', 'student')], ['teacher', t('reg.teacher', 'teacher')]].map(([r, text]) => (
              <label key={r} className={`cursor-pointer rounded-lg py-2 text-center text-sm font-medium capitalize transition ${form.role === r ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
                <input type="radio" name="role" value={r} checked={form.role === r} onChange={set('role')} className="sr-only" />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        <div><label htmlFor="name" className="label">{t('field.fullName', 'Full name')}</label><input id="name" className="input" autoComplete="name" value={form.name} onChange={set('name')} /></div>
        <div><label htmlFor="email" className="label">{t('field.email', 'Email')}</label><input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="password" className="label">{t('field.password', 'Password')}</label><input id="password" type="password" className="input" autoComplete="new-password" value={form.password} onChange={set('password')} /></div>
          <div><label htmlFor="confirm" className="label">{t('field.confirmPassword', 'Confirm password')}</label><input id="confirm" type="password" className="input" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></div>
        </div>
        <p className="-mt-2 text-xs text-slate-500">{t('reg.pwHint', 'At least 8 characters, with a letter and a number.')}</p>
        <div><label htmlFor="school" className="label">{t('field.school', 'School')} <span className="font-normal text-slate-400">{t('field.optional', '(optional)')}</span></label><input id="school" className="input" value={form.school} onChange={set('school')} /></div>
        {!isTeacher && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="grade" className="label">{t('field.class', 'Class')}</label>
              <select id="grade" className="input" value={form.grade} onChange={set('grade')}>
                <option value="">{t('field.select', 'Select')}</option>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div><label htmlFor="section" className="label">{t('field.section', 'Section')}</label><input id="section" className="input" maxLength={5} placeholder="A" value={form.section} onChange={set('section')} /></div>
          </div>
        )}
        {isTeacher && (
          <div>
            <label htmlFor="inviteCode" className="label">{t('reg.invite', 'Teacher invite code')}</label>
            <input id="inviteCode" className="input" autoComplete="off" value={form.inviteCode} onChange={set('inviteCode')} />
            <p className="mt-1 text-xs text-slate-500">{t('reg.inviteHint', 'Teacher accounts need a code from your school administrator.')}</p>
          </div>
        )}
        <div>
          <label htmlFor="lang" className="label">{t('field.preferredLanguage', 'Preferred language')}</label>
          <select id="lang" className="input" value={form.preferredLanguage} onChange={set('preferredLanguage')}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {busy ? t('reg.busy', 'Creating account...') : t('landing.register', 'Create account')}
        </button>
      </form>
    </AuthLayout>
  );
}
