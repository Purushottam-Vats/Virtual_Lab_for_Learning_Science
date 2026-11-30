import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isLang, isLoaded, loadDictionary, setCurrentLang, translate } from '../translations';
import { authService } from '../services/authService';
import { useAuth } from './AuthContext';

const KEY = 'vl_lang';
// Without a provider (small component tests) everything simply renders in English.
const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (key, fallback, vars) => translate('en', key, fallback, vars) });

const stored = () => { const v = localStorage.getItem(KEY); return isLang(v) ? v : null; };

export function I18nProvider({ children }) {
  const { user, updateUser } = useAuth();
  // `wanted` is the chosen language; `lang` is the one on screen. They differ only while a Kannada/Hindi dictionary is still
  // downloading (English is shown meanwhile, and stays if the download fails, e.g. offline for the very first time).
  const initial = stored() || 'en';
  const [wanted, setWanted] = useState(initial);
  const [lang, setLangState] = useState(() => (isLoaded(initial) ? initial : 'en'));

  useEffect(() => {
    let alive = true;
    if (isLoaded(wanted)) { setLangState(wanted); return undefined; }
    loadDictionary(wanted).then(() => alive && setLangState(wanted)).catch(() => {});
    return () => { alive = false; };
  }, [wanted]);

  // A signed-in person's saved preference wins (also when they change it on the Profile page).
  const preferred = user?.preferredLanguage;
  useEffect(() => { if (isLang(preferred)) setWanted(preferred); }, [preferred]);

  useEffect(() => {
    setCurrentLang(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l) => {
    if (!isLang(l)) return;
    localStorage.setItem(KEY, l);
    setWanted(l);
    if (user && user.preferredLanguage !== l && navigator.onLine !== false) {
      // remember it on the account; a failure (e.g. offline) is harmless because the choice is already applied locally
      Promise.resolve(authService.updateProfile({ preferredLanguage: l })).then((u) => u && updateUser(u)).catch(() => {});
    }
  }, [user, updateUser]);

  const t = useCallback((key, fallback, vars) => translate(lang, key, fallback, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
