import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Mic, MicOff, Send, Trash2, User } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import useOnlineStatus from '../hooks/useOnlineStatus';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import { findHint } from '../offline/hints';
import { aiErrorCode, aiService } from '../services/aiService';
import ReadAloud, { VoiceNotice } from './ReadAloud';

const MAX_LEN = 500;

// The AI science tutor. `slug` and `content` (the experiment text in the current language) give it context;
// `observations` / `calculations` are the student's own lab readings. When the AI cannot be used (offline, not
// configured, busy, error) it answers from the saved hints in offline/hints.js, so the student is never left without help.
export default function AssistantChat({ slug = null, content = null, observations = [], calculations = [], compact = false }) {
  const { t, lang } = useI18n();
  const online = useOnlineStatus();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(null); // null = not known yet
  const [notice, setNotice] = useState('');
  const nextId = useRef(0);
  const endRef = useRef(null);
  const mic = useSpeechRecognition({ lang, onText: (text) => setInput(text.slice(0, MAX_LEN)) });

  useEffect(() => {
    if (!online) return;
    aiService.status().then(setConfigured).catch(() => setConfigured(null));
  }, [online]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [messages, loading]);

  const reasons = {
    NETWORK: t('tutor.offline', 'You are offline, so I am sharing a saved hint for this experiment. Ask again when you are online for a full answer.'),
    AI_NOT_CONFIGURED: t('tutor.notConfigured', 'The AI tutor has not been set up on this server yet, so here is a saved hint instead.'),
    AI_RATE_LIMITED: t('tutor.rateLimited', 'You have asked many questions in a short time. Please wait a few minutes. Here is a saved hint for now.'),
    AI_BUSY: t('tutor.busy', 'The AI tutor is very busy right now. Here is a saved hint instead.'),
    AI_UNAVAILABLE: t('tutor.unavailable', 'The AI tutor is not available right now. Here is a saved hint instead.'),
  };

  const savedAnswer = (question, mode) => {
    if (mode === 'revision' && content?.relatedQuestions?.length) {
      return `${t('tutor.revisionIntro', 'Try to answer these questions:')}\n${content.relatedQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`;
    }
    const hint = findHint(slug, question, lang, mode);
    if (hint) return hint.text;
    if (content?.explanation) return content.explanation;
    return t('tutor.noSaved', 'I do not have a saved hint for that. Choose an experiment, or ask again when you are online.');
  };

  const push = (m) => setMessages((list) => [...list, { id: nextId.current++, ...m }]);

  const ask = async (text, mode = 'chat', shown = text) => {
    const question = text.trim();
    if (loading || (mode === 'chat' && !question)) return;
    const history = messages.filter((m) => m.role === 'user' || m.source === 'ai').slice(-8).map((m) => ({ role: m.role, content: m.text }));
    push({ role: 'user', text: shown || question });
    setInput('');
    setNotice('');
    setLoading(true);
    try {
      if (!online) throw Object.assign(new Error('offline'), { offline: true });
      if (configured === false) throw Object.assign(new Error('not configured'), { code: 'AI_NOT_CONFIGURED' });
      const reply = await aiService.chat({
        message: question || undefined, mode, experiment: slug || undefined, language: lang, history,
        observations: observations.slice(-20).map((o) => ({ label: o.label, value: o.value, unit: o.unit || '' })),
        calculations: calculations.slice(0, 10).map((c) => ({ label: c.label, expression: c.expression || '', value: c.value })),
      });
      push({ role: 'assistant', text: reply, source: 'ai' });
    } catch (err) {
      const code = err.offline ? 'NETWORK' : err.code && err.code.startsWith('AI_') ? err.code : aiErrorCode(err);
      setNotice(reasons[code] || reasons.AI_UNAVAILABLE);
      push({ role: 'assistant', text: savedAnswer(question, mode), source: 'saved' });
    } finally {
      setLoading(false);
    }
  };

  const quick = [
    { mode: 'hint', label: t('tutor.qHint', 'Give me a hint') },
    { mode: 'explain_result', label: t('tutor.qResult', 'Explain my results') },
    { mode: 'formula', label: t('tutor.qIdea', 'Explain the main idea') },
    { mode: 'revision', label: t('tutor.qQuiz', 'Quiz me') },
  ];
  const micBlocked = t('tutor.micBlocked', 'Microphone access is blocked. Allow it in the browser address bar, or type your question.');
  const micErrors = {
    'not-allowed': micBlocked, 'service-not-allowed': micBlocked,
    'audio-capture': t('tutor.micNone', 'No microphone was found. Please type your question.'),
    network: t('tutor.micNetwork', 'Voice input needs an internet connection in this browser. Please type your question.'),
    'language-not-supported': t('tutor.micLang', 'This browser cannot understand voice in this language. Please type your question.'),
    'no-speech': t('tutor.micSilent', 'I did not hear anything. Press the microphone and try again.'),
    failed: t('tutor.micFailed', 'Voice input did not work. Please type your question.'),
  };
  const savedMode = !online || configured === false;
  const inputId = `tutor-input-${compact ? 'c' : 'p'}`;

  return (
    <div className="space-y-3">
      {savedMode && (
        <p role="note" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
          {!online
            ? t('tutor.modeOffline', 'You are offline. I can still share saved hints for this experiment.')
            : t('tutor.modeSaved', 'The AI tutor is not set up on this server, so I will share saved hints.')}
        </p>
      )}
      <VoiceNotice />

      <div className={`overflow-y-auto rounded-2xl bg-slate-50 p-3 ${compact ? 'max-h-64' : 'max-h-[28rem] min-h-[14rem]'}`} aria-live="polite" aria-label={t('tutor.conversation', 'Conversation')}>
        {messages.length === 0 && !loading && (
          <p className="px-2 py-6 text-center text-sm text-slate-500">
            {slug ? t('tutor.emptyExp', 'Ask me anything about this experiment, or tap a button below.') : t('tutor.emptyGeneral', 'Ask me a science question. Choose an experiment above to get hints about it.')}
          </p>
        )}
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-lab-600 text-white'}`} aria-hidden="true">
                {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
              </span>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-white text-slate-800 ring-1 ring-slate-100'}`}>
                <p className="whitespace-pre-line">{m.text}</p>
                {m.role === 'assistant' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <ReadAloud id={`tutor-${m.id}`} items={[m.text]} />
                    {m.source === 'saved' && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">{t('tutor.savedTag', 'Saved hint')}</span>}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        {loading && (
          <div role="status" className="mt-3 flex items-center gap-2 px-2 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" /> {t('tutor.thinking', 'Thinking...')}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {notice && <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">{notice}</p>}

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('tutor.quick', 'Quick questions')}>
        {quick.map((q) => (
          <button key={q.mode} type="button" disabled={loading || !slug} onClick={() => ask('', q.mode, q.label)}
            className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
            {q.label}
          </button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="space-y-2">
        <label htmlFor={inputId} className="sr-only">{t('tutor.inputLabel', 'Your question')}</label>
        <div className="flex items-end gap-2">
          <textarea id={inputId} rows={2} maxLength={MAX_LEN} className="input flex-1 resize-none" value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
            placeholder={t('tutor.placeholder', 'Ask a science question...')} />
          {mic.supported && (
            <button type="button" onClick={() => (mic.listening ? mic.stop() : mic.start())} aria-pressed={mic.listening}
              aria-label={mic.listening ? t('tutor.micStop', 'Stop listening') : t('tutor.micStart', 'Speak your question')}
              className={`btn-secondary !px-3 !py-2.5 ${mic.listening ? '!bg-red-50 !text-red-600' : ''}`}>
              {mic.listening ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
            </button>
          )}
          <button type="submit" className="btn-primary !px-3.5 !py-2.5" disabled={loading || !input.trim()} aria-label={t('tutor.send', 'Send')}>
            <Send size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{input.length} / {MAX_LEN}</span>
          {messages.length > 0 && (
            <button type="button" className="inline-flex items-center gap-1 underline" onClick={() => { setMessages([]); setNotice(''); }}>
              <Trash2 size={12} aria-hidden="true" /> {t('tutor.clear', 'Clear conversation')}
            </button>
          )}
        </div>
        {mic.listening && <p role="status" className="text-xs font-medium text-red-600">{t('tutor.listening', 'Listening... speak your question.')}</p>}
        {mic.error && <p role="alert" className="text-xs text-amber-700">{micErrors[mic.error] || micErrors.failed}</p>}
        {!mic.supported && <p className="text-xs text-slate-500">{t('tutor.micUnsupported', 'Voice input is not supported in this browser (try Chrome or Edge). You can type your question.')}</p>}
      </form>
      <p className="text-xs text-slate-500">{t('tutor.disclaimer', 'The AI tutor can make mistakes. Check important things with your teacher or your textbook.')}</p>
    </div>
  );
}
