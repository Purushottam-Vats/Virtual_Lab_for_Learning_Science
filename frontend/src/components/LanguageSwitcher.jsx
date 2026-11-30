import { Languages } from 'lucide-react';
import { LANGS } from '../translations';
import { useI18n } from '../context/I18nContext';

export default function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label className={`inline-flex items-center gap-1.5 text-sm text-slate-600 ${className}`}>
      <Languages size={16} aria-hidden="true" />
      <select className="input !w-auto !py-1.5 !pr-8" value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('lang.label', 'Language')}>
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  );
}
