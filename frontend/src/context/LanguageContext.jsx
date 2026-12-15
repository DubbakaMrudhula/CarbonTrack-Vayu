import React, { Suspense, createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  changeAppLanguage,
  LANG_STORAGE_KEY,
  resolveInitialLanguage,
  SUPPORTED_LANGS
} from '../i18n';
import { LANGUAGE_DETAILS } from '../i18n/languages';

const LANGUAGE_STORAGE_KEY = 'vayu_language';

export const AVAILABLE_LANGUAGES = SUPPORTED_LANGS.map((code) => ({
  code,
  ...(LANGUAGE_DETAILS[code] || { name: code, nativeName: code, region: 'global' }),
  short: code.split('-')[0].toUpperCase()
}));

const LanguageContext = createContext({
  language: 'en',
  activeLanguageObj: AVAILABLE_LANGUAGES[0],
  isTranslated: false,
  translating: false,
  selectLanguage: () => {},
  resetToEnglish: () => {}
});

function isSupportedLanguage(code) {
  return SUPPORTED_LANGS.includes(code);
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(resolveInitialLanguage);

  const applyLanguage = useCallback((code) => {
    const valid = isSupportedLanguage(code) ? code : 'en';
    setLanguage(valid);
    changeAppLanguage(valid);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage failures.
    }
  }, [language]);

  const selectLanguage = useCallback((code) => {
    applyLanguage(code);
  }, [applyLanguage]);

  const resetToEnglish = useCallback(() => {
    applyLanguage('en');
  }, [applyLanguage]);

  const activeLanguageObj =
    AVAILABLE_LANGUAGES.find((item) => item.code === language) || AVAILABLE_LANGUAGES[0];

  return (
    <LanguageContext.Provider
      value={{
        language,
        activeLanguageObj,
        isTranslated: language !== 'en',
        translating: false,
        selectLanguage,
        resetToEnglish
      }}
    >
      <Suspense fallback={<div className="route-loading" role="status">Loading language…</div>}>
        {children}
      </Suspense>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export default LanguageContext;
