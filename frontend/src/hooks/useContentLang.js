import { useI18n } from '../context/I18nContext';

export { LANGS as LANGUAGES } from '../translations';

// Experiment content is shown in the app's current language (chosen with the language switcher).
export default function useContentLang() {
  const { lang, setLang } = useI18n();
  return [lang, setLang];
}
