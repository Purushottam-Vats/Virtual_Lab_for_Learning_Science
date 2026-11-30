import { Square, Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { speak, speechSupported, stopSpeech, useSpeaking, useStopOnUnmount, useVoiceStatus } from '../utils/speech';

// "Listen" button for any text (or list of items). Shows a clear message when voice is not available.
export default function ReadAloud({ id, items, label, className = '' }) {
  const { t, lang } = useI18n();
  const { speaking } = useSpeaking(id);
  useStopOnUnmount();
  if (!speechSupported()) {
    return (
      <button type="button" disabled title={t('voice.unsupported', 'Your browser cannot read text aloud. Try Chrome or Edge. You can still read the text on screen.')}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 ${className}`}>
        <VolumeX size={14} aria-hidden="true" /> {t('voice.listen', 'Listen')}
      </button>
    );
  }
  return (
    <button type="button" aria-pressed={speaking}
      onClick={() => (speaking ? stopSpeech() : speak(id, items, { lang }))}
      aria-label={speaking ? t('voice.stop', 'Stop listening') : (label || t('voice.listen', 'Listen'))}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${speaking ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'} ${className}`}>
      {speaking ? <Square size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
      {speaking ? t('voice.stopShort', 'Stop') : t('voice.listen', 'Listen')}
    </button>
  );
}

// A short explanation shown once per page when voice cannot work in the current language.
export function VoiceNotice() {
  const { t, lang } = useI18n();
  const status = useVoiceStatus(lang);
  if (status === 'unsupported') {
    return <p role="note" className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{t('voice.unsupportedNote', 'Read-aloud is not available in this browser. The text is shown on screen; try Chrome or Edge to listen.')}</p>;
  }
  if (status === 'missing') {
    return <p role="note" className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">{t('voice.missingNote', 'This device has no voice installed for this language, so the sound may be in a different language. On Windows: Settings > Time & language > Speech > Add voices. The text is always shown on screen.')}</p>;
  }
  return null;
}
