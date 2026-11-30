import { useState } from 'react';
import { CheckCircle2, Cloud, CloudOff, Loader2, Trash2, XCircle } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useSpeaking } from '../../utils/speech';
import Alert from '../Alert';
import ReadAloud from '../ReadAloud';

export function Panel({ title, children, right, id }) {
  return (
    <section className="card p-5" aria-labelledby={id}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={id} className="font-semibold text-slate-900">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function SaveStatus({ status, onRetry, readOnly }) {
  const { t } = useI18n();
  if (readOnly) return <span className="text-xs text-slate-500">{t('ws.previewNoSave', 'Preview - nothing is saved')}</span>;
  const map = {
    idle: [Cloud, 'text-slate-500', t('ws.allSaved', 'All changes saved')],
    pending: [Loader2, 'text-slate-500', t('ws.savingSoon', 'Saving soon...')],
    saving: [Loader2, 'text-slate-500', t('ws.saving', 'Saving...')],
    saved: [Cloud, 'text-lab-700', t('ws.saved', 'Saved')],
    error: [CloudOff, 'text-red-600', t('ws.notSaved', 'Not saved')],
  };
  const [Icon, tone, text] = map[status] || map.idle;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone}`} role="status">
      <Icon size={14} className={status === 'saving' || status === 'pending' ? 'animate-spin' : ''} aria-hidden="true" /> {text}
      {status === 'error' && <button type="button" className="underline" onClick={onRetry}>{t('ws.tryAgain', 'Try again')}</button>}
    </span>
  );
}

export function InstructionsPanel({ steps, done, onToggle }) {
  const { t } = useI18n();
  const { index } = useSpeaking('ws-steps');
  return (
    <Panel id="ws-instructions" title={t('ws.instructions', 'Instructions')}
      right={<span className="flex items-center gap-2"><span className="text-xs text-slate-500">{t('ws.stepsCount', '{done} of {total} steps', { done: done.size, total: steps.length })}</span><ReadAloud id="ws-steps" items={steps} label={t('details.listenSteps', 'Listen to the steps')} /></span>}>
      <ol className="space-y-2">
        {steps.map((step, i) => (
          <li key={step}>
            <label className={`flex cursor-pointer gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 ${index === i ? 'bg-brand-50' : ''} ${done.has(i) ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-lab-600" checked={done.has(i)} onChange={() => onToggle(i)} />
              <span><span className="font-semibold">{i + 1}.</span> {step}</span>
            </label>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function ObservationsPanel({ observations, min, onRemove, onClear, onAdd, readOnly }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ label: '', value: '', unit: '' });
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const enough = observations.length >= min;

  const add = (e) => {
    e.preventDefault();
    if (!form.label.trim() || !form.value.trim()) return setError(t('obs.needBoth', 'Enter what you observed and its value'));
    const res = onAdd({ label: form.label.trim().slice(0, 100), value: form.value.trim().slice(0, 200), unit: form.unit.trim().slice(0, 20) });
    if (!res.ok) return setError(res.reason === 'duplicate' ? t('obs.duplicate', 'You already have an observation with that name') : t('obs.limit', 'You have reached the limit of observations'));
    setError('');
    setForm({ label: '', value: '', unit: '' });
  };

  return (
    <Panel id="ws-observations" title={t('ws.observations', 'Observations')}
      right={<span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${enough ? 'bg-lab-50 text-lab-700' : 'bg-amber-50 text-amber-700'}`}>{t('obs.needed', '{n} / {min} needed', { n: observations.length, min })}</span>}>
      {observations.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-4 text-sm text-slate-500">{t('obs.empty', 'Nothing recorded yet. Use the record buttons in the simulation, or add your own observation below.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500"><tr><th className="py-1.5 pr-2 font-medium">#</th><th className="py-1.5 pr-2 font-medium">{t('obs.observation', 'Observation')}</th><th className="py-1.5 pr-2 font-medium">{t('obs.value', 'Value')}</th><th className="py-1.5"><span className="sr-only">{t('obs.remove', 'Remove')}</span></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {observations.map((o, i) => (
                <tr key={o.label}>
                  <td className="py-2 pr-2 text-slate-400">{i + 1}</td>
                  <td className="py-2 pr-2 text-slate-800">{o.label}</td>
                  <td className="py-2 pr-2 text-slate-700">{o.value} {o.unit}</td>
                  <td className="py-2 text-right"><button type="button" onClick={() => onRemove(o.label)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('obs.removeOne', 'Remove observation: {label}', { label: o.label })}><Trash2 size={15} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {observations.length > 0 && (
        <div className="mt-2 text-right">
          {confirmClear ? (
            <span className="text-sm text-slate-600">{t('obs.removeAll', 'Remove all?')} <button type="button" className="font-semibold text-red-600 underline" onClick={() => { onClear(); setConfirmClear(false); }}>{t('obs.yesClear', 'Yes, clear')}</button> <button type="button" className="ml-2 underline" onClick={() => setConfirmClear(false)}>{t('common.cancel', 'Cancel')}</button></span>
          ) : <button type="button" className="text-xs text-slate-500 underline" onClick={() => setConfirmClear(true)}>{t('obs.clearAll', 'Clear all observations')}</button>}
        </div>
      )}
      <details className="mt-4 rounded-lg bg-slate-50 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">{t('obs.addOwn', 'Add your own observation')}</summary>
        <form onSubmit={add} className="mt-3 space-y-3" noValidate aria-label={t('obs.addForm', 'Add observation')}>
          <Alert>{error}</Alert>
          <div><label htmlFor="ob-label" className="label">{t('obs.whatObserved', 'What did you observe?')}</label><input id="ob-label" className="input" maxLength={100} value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2"><label htmlFor="ob-value" className="label">{t('obs.value', 'Value')}</label><input id="ob-value" className="input" maxLength={200} value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} /></div>
            <div><label htmlFor="ob-unit" className="label">{t('obs.unit', 'Unit')}</label><input id="ob-unit" className="input" maxLength={20} value={form.unit} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} /></div>
          </div>
          <button type="submit" className="btn-secondary !py-2">{t('obs.addButton', 'Add observation')}</button>
        </form>
      </details>
      {readOnly && <p className="mt-3 text-xs text-slate-500">{t('obs.previewNote', 'Preview mode: observations stay on this page only.')}</p>}
    </Panel>
  );
}

export function ResultsPanel({ calculations, result, suggestion, edited, onChange, onUseSuggestion }) {
  const { t } = useI18n();
  return (
    <Panel id="ws-results" title={t('ws.results', 'Calculations and result')}>
      {calculations.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">{t('res.empty', 'Calculations appear here as you record observations.')}</p>
      ) : (
        <dl className="space-y-2">
          {calculations.map((c) => (
            <div key={c.label} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <dt className="text-slate-600">{c.label}</dt>
              <dd className="mt-0.5 flex flex-wrap items-baseline justify-between gap-2"><span className="font-mono text-xs text-slate-500">{c.expression}</span><span className="font-mono font-semibold text-slate-900">{c.value}</span></dd>
            </div>
          ))}
        </dl>
      )}
      <label htmlFor="ws-result" className="label mt-4">{t('res.label', 'Result / conclusion (you can edit this)')}</label>
      <textarea id="ws-result" rows={4} maxLength={2000} className="input" value={result} onChange={(e) => onChange(e.target.value)} placeholder={t('res.placeholder', 'Record enough observations and a suggested conclusion will appear here.')} />
      {edited && suggestion && suggestion !== result && <button type="button" className="mt-2 text-xs font-medium text-brand-600 underline" onClick={onUseSuggestion}>{t('res.useSuggestion', 'Use the suggested conclusion again')}</button>}
    </Panel>
  );
}

export function QuizPanel({ quiz, onScore, disabled }) {
  const { t, lang } = useI18n();
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState(false);
  const correct = quiz.filter((q, i) => answers[i] === q.correctIndex).length;
  const pct = Math.round((correct / quiz.length) * 100);
  const check = () => { setChecked(true); onScore(pct); };
  if (!quiz.length) return null;
  return (
    <Panel id="ws-quiz" title={t('ws.quiz', 'Check your understanding')} right={checked && <span className="text-sm font-semibold text-lab-700">{t('quiz.correct', '{n} / {total} correct', { n: correct, total: quiz.length })}</span>}>
      {lang !== 'en' && <p className="mb-3 text-xs text-slate-500">{t('quiz.englishNote', 'The quiz questions are in English for now.')}</p>}
      <div className="space-y-5">
        {quiz.map((q, qi) => (
          <fieldset key={q.question} disabled={checked || disabled}>
            <legend className="mb-2 text-sm font-medium text-slate-800">{qi + 1}. {q.question}</legend>
            <div className="space-y-1.5">
              {q.options.map((opt, oi) => {
                const picked = answers[qi] === oi;
                const isRight = checked && oi === q.correctIndex;
                const isWrong = checked && picked && oi !== q.correctIndex;
                return (
                  <label key={opt} className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 ${isRight ? 'bg-lab-50 ring-lab-200' : isWrong ? 'bg-red-50 ring-red-200' : picked ? 'bg-brand-50 ring-brand-200' : 'ring-slate-200 hover:bg-slate-50'}`}>
                    <input type="radio" name={`q${qi}`} className="accent-brand-600" checked={picked} onChange={() => setAnswers((a) => ({ ...a, [qi]: oi }))} />
                    <span className="flex-1">{opt}</span>
                    {isRight && <CheckCircle2 size={16} className="text-lab-600" aria-label={t('quiz.rightAnswer', 'correct answer')} />}
                    {isWrong && <XCircle size={16} className="text-red-600" aria-label={t('quiz.wrongAnswer', 'wrong answer')} />}
                  </label>
                );
              })}
            </div>
            {checked && <p className="mt-1.5 text-xs text-slate-600">{q.explanation}</p>}
          </fieldset>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {!checked ? (
          <button type="button" className="btn-secondary" onClick={check} disabled={Object.keys(answers).length < quiz.length}>{t('quiz.check', 'Check my answers')}</button>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => { setAnswers({}); setChecked(false); }}>{t('quiz.again', 'Try the quiz again')}</button>
        )}
      </div>
    </Panel>
  );
}
