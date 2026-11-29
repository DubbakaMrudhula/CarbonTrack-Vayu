import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { changeAppLanguage, SUPPORTED_LANGS, LANG_STORAGE_KEY } from '../i18n';

const LANGUAGE_STORAGE_KEY = 'vayu_language';

export const INDIAN_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', short: 'EN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', short: 'HI' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', short: 'TA' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', short: 'TE' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', short: 'KN' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', short: 'ML' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', short: 'BN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', short: 'MR' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', short: 'GU' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', short: 'PA' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', short: 'OR' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', short: 'AS' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', short: 'UR' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', short: 'SA' },
  { code: 'mai', name: 'Maithili', nativeName: 'मैथिली', short: 'MAI' },
  { code: 'kok', name: 'Konkani', nativeName: 'कोंकणी', short: 'KOK' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', short: 'NE' },
  { code: 'sd', name: 'Sindhi', nativeName: 'सिन्धी', short: 'SD' },
  { code: 'doi', name: 'Dogri', nativeName: 'डोगरी', short: 'DOI' },
  { code: 'mni-Mtei', name: 'Manipuri', nativeName: 'মৈতৈলোন্', short: 'MNI' },
  { code: 'sat', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', short: 'SAT' },
  { code: 'brx', name: 'Bodo', nativeName: 'बोड़ो', short: 'BRX' },
  { code: 'ks', name: 'Kashmiri', nativeName: 'कॉशुर', short: 'KS' }
];

const INCLUDED_CODES = INDIAN_LANGUAGES.map((l) => l.code).join(',');

const LanguageContext = createContext({
  language: 'en',
  activeLanguageObj: INDIAN_LANGUAGES[0],
  isTranslated: false,
  translating: false,
  selectLanguage: () => {},
  resetToEnglish: () => {},
  reapplyLanguage: () => {}
});

function isTestEnvironment() {
  return (
    typeof window === 'undefined' ||
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test') ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || ''))
  );
}

function isSupportedLanguage(code) {
  return INDIAN_LANGUAGES.some((l) => l.code === code);
}

function readInitialLanguage() {
  try {
    const savedToggle = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (savedToggle && isSupportedLanguage(savedToggle)) {
      return savedToggle;
    }
    const savedAppLang = localStorage.getItem(LANG_STORAGE_KEY);
    if (savedAppLang && isSupportedLanguage(savedAppLang)) {
      return savedAppLang;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function setGoogleTranslateCookie(langCode) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  if (!langCode || langCode === 'en') {
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    if (host && host !== 'localhost') {
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${host};`;
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${host};`;
    }
  } else {
    const val = `/en/${langCode}`;
    document.cookie = `googtrans=${val}; path=/;`;
    if (host && host !== 'localhost' && host.includes('.')) {
      document.cookie = `googtrans=${val}; path=/; domain=.${host};`;
    }
  }
}

function ensureTranslateContainer() {
  let container = document.getElementById('google_translate_element');
  if (!container) {
    container = document.createElement('div');
    container.id = 'google_translate_element';
    container.className = 'google-translate-hidden notranslate';
    container.setAttribute('aria-hidden', 'true');
    document.body.appendChild(container);
  }
  return container;
}

function isGoogleComboReady(targetCode) {
  const combo = document.querySelector('.goog-te-combo');
  if (!combo) return null;
  if (!targetCode || targetCode === 'en') return combo;
  const hasOption = Array.from(combo.options || []).some((opt) => opt.value === targetCode);
  return hasOption ? combo : null;
}

function loadGoogleTranslateScript() {
  if (isTestEnvironment()) return Promise.resolve(false);

  if (document.querySelector('.goog-te-combo')) {
    return Promise.resolve(true);
  }
  if (window.google?.translate?.TranslateElement) {
    ensureTranslateContainer();
    try {
      if (!document.querySelector('.goog-te-combo')) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            includedLanguages: INCLUDED_CODES,
            autoDisplay: false
          },
          'google_translate_element'
        );
      }
      return Promise.resolve(true);
    } catch {
      // Fall through to script loader
    }
  }

  if (window.__vayuGtScriptPromise) {
    return window.__vayuGtScriptPromise;
  }

  ensureTranslateContainer();

  window.__vayuGtScriptPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (!ok) {
        window.__vayuGtScriptPromise = null;
      }
      resolve(ok);
    };

    const timeoutId = setTimeout(() => finish(false), 8000);

    window.googleTranslateElementInit = () => {
      try {
        if (window.google?.translate?.TranslateElement) {
          ensureTranslateContainer();
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'en',
              includedLanguages: INCLUDED_CODES,
              autoDisplay: false
            },
            'google_translate_element'
          );
          clearTimeout(timeoutId);
          finish(true);
          return;
        }
      } catch {
        // Ignore initialization errors
      }
      clearTimeout(timeoutId);
      finish(false);
    };

    const existing = document.getElementById('vayu-google-translate-script');
    if (existing) {
      if (window.google?.translate?.TranslateElement) {
        window.googleTranslateElementInit();
      }
      return;
    }

    const script = document.createElement('script');
    script.id = 'vayu-google-translate-script';
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    script.onerror = () => {
      clearTimeout(timeoutId);
      finish(false);
    };
    document.body.appendChild(script);
  });

  return window.__vayuGtScriptPromise;
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(readInitialLanguage);
  const [translating, setTranslating] = useState(false);

  const targetLangRef = useRef(language);
  const comboTimerRef = useRef(null);
  const busyTimerRef = useRef(null);

  const clearPendingTimers = useCallback(() => {
    if (comboTimerRef.current) {
      clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    if (busyTimerRef.current) {
      clearTimeout(busyTimerRef.current);
      busyTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  const triggerGoogleCombo = useCallback((langCode, attempt = 0) => {
    if (targetLangRef.current !== langCode) {
      return;
    }

    const targetValue = langCode === 'en' ? '' : langCode;
    const combo = isGoogleComboReady(langCode);

    if (combo) {
      combo.value = targetValue;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
      busyTimerRef.current = setTimeout(() => setTranslating(false), 350);
      return;
    }

    if (attempt < 45) {
      comboTimerRef.current = setTimeout(() => {
        triggerGoogleCombo(langCode, attempt + 1);
      }, 150);
    } else {
      setTranslating(false);
    }
  }, []);

  const applyLanguage = useCallback(async (code, { fromUser = false } = {}) => {
    const valid = isSupportedLanguage(code) ? code : 'en';
    targetLangRef.current = valid;
    clearPendingTimers();

    setLanguage(valid);
    // Keep i18next aligned for en/hi/te, and reset to en for other Google-translated languages
    // so Google Translate always receives consistent English base copy for non-i18n languages.
    changeAppLanguage(SUPPORTED_LANGS.includes(valid) ? valid : 'en');
    document.documentElement.lang = valid;

    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, valid);
    } catch {
      // Ignore storage failures
    }

    if (isTestEnvironment()) {
      return;
    }

    setGoogleTranslateCookie(valid);

    if (valid === 'en') {
      const hasTranslatedDom =
        document.documentElement.classList.contains('translated-ltr') ||
        document.documentElement.classList.contains('translated-rtl') ||
        Boolean(document.querySelector('font[style], .goog-te-banner-frame, .VIpgJd-ZVi9od-ORHb-OEVmcd')) ||
        Boolean(document.querySelector('.goog-te-combo')?.value);

      triggerGoogleCombo('en');
      setTranslating(false);

      if (fromUser && hasTranslatedDom) {
        // Restore pristine React DOM text nodes when switching back to English
        window.location.reload();
      }
      return;
    }

    setTranslating(true);
    try {
      await loadGoogleTranslateScript();
      if (targetLangRef.current === valid) {
        triggerGoogleCombo(valid, 0);
      } else {
        setTranslating(false);
      }
    } catch {
      setTranslating(false);
    }
  }, [clearPendingTimers, triggerGoogleCombo]);

  useEffect(() => {
    if (isTestEnvironment()) return;
    if (language !== 'en') {
      applyLanguage(language, { fromUser: false });
    } else {
      setGoogleTranslateCookie('en');
    }
    // Only apply initial stored language on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reapplyLanguage = useCallback(() => {
    if (isTestEnvironment()) return;
    const active = targetLangRef.current;
    if (active && active !== 'en') {
      clearPendingTimers();
      loadGoogleTranslateScript().then(() => {
        if (targetLangRef.current === active) {
          triggerGoogleCombo(active, 0);
        }
      });
    }
  }, [clearPendingTimers, triggerGoogleCombo]);

  const selectLanguage = useCallback(
    (code) => {
      applyLanguage(code, { fromUser: true });
    },
    [applyLanguage]
  );

  const resetToEnglish = useCallback(() => {
    applyLanguage('en', { fromUser: true });
  }, [applyLanguage]);

  const activeLanguageObj =
    INDIAN_LANGUAGES.find((l) => l.code === language) || INDIAN_LANGUAGES[0];

  return (
    <LanguageContext.Provider
      value={{
        language,
        activeLanguageObj,
        isTranslated: language !== 'en',
        translating,
        selectLanguage,
        resetToEnglish,
        reapplyLanguage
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
