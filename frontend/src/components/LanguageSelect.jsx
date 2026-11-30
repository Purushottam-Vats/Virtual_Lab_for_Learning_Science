import { Languages } from 'lucide-react';
import { LANGUAGES } from '../hooks/useContentLang';

export default function LanguageSelect({ value, onChange }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate-600">
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">Content language</span>
      <select className="input !w-auto !py-1.5" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Content language">
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  );
}
