import { Bot } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert';
import AssistantChat from '../components/AssistantChat';
import { useI18n } from '../context/I18nContext';
import useAsync from '../hooks/useAsync';
import { labService } from '../services/labService';

export default function Assistant() {
  const { t, lang } = useI18n();
  const [params, setParams] = useSearchParams();
  const slug = params.get('experiment') || '';
  const list = useAsync(() => labService.experiments({ limit: 100, lang }), [lang]);
  const exp = useAsync(() => (slug ? labService.experiment(slug, lang) : Promise.resolve(null)), [slug, lang]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900"><Bot size={24} className="text-lab-600" aria-hidden="true" /> {t('assistant.title', 'AI tutor')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('assistant.subtitle', 'Ask questions, get hints and revise. The tutor answers in your language.')}</p>
      </div>
      <div className="card space-y-4 p-5">
        <div>
          <label htmlFor="as-exp" className="label">{t('assistant.which', 'Which experiment are you working on?')}</label>
          <select id="as-exp" className="input" value={slug} onChange={(e) => (e.target.value ? setParams({ experiment: e.target.value }) : setParams({}))}>
            <option value="">{t('assistant.general', 'General science question')}</option>
            {(list.data?.experiments || []).map((e) => <option key={e.id} value={e.slug}>{e.title}</option>)}
          </select>
        </div>
        <Alert>{exp.error}</Alert>
        <AssistantChat key={`${slug}-${lang}`} slug={slug || null} content={exp.data?.content || null} />
      </div>
    </div>
  );
}
