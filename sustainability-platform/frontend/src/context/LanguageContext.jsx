import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import i18n, {
  changeAppLanguage,
  LANG_STORAGE_KEY,
  resolveInitialLanguage,
  SUPPORTED_LANGS
} from '../i18n';
import { LANGUAGE_DETAILS } from '../i18n/languages';
import { resetPageTranslations, startPageTranslationObserver, translatePageContent } from '../i18n/pageTranslator';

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
  const [translating, setTranslating] = useState(false);
  const languageRef = useRef(language);
  languageRef.current = language;

  const applyLanguage = useCallback(async (code) => {
    const valid = isSupportedLanguage(code) ? code : 'en';
    resetPageTranslations();
    setLanguage(valid);
    languageRef.current = valid;
    setTranslating(true);
    try {
      await changeAppLanguage(valid);
      await translatePageContent(valid);
    } finally {
      setTranslating(false);
    }
  }, []);

  useEffect(() => {
    const stopObserver = startPageTranslationObserver(() => languageRef.current);
    const onChanged = (lng) => {
      if (lng && isSupportedLanguage(lng)) {
        setLanguage(lng);
        languageRef.current = lng;
        translatePageContent(lng);
      }
    };
    i18n.on('languageChanged', onChanged);
    if (languageRef.current && languageRef.current !== 'en') {
      translatePageContent(languageRef.current);
    }
    return () => {
      stopObserver();
      i18n.off('languageChanged', onChanged);
    };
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
        translating,
        selectLanguage,
        resetToEnglish
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export default LanguageContext;
