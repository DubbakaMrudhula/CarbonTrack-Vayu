import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';
import te from './locales/te.json';

export const LANG_STORAGE_KEY = 'vayu.lang';
export const SUPPORTED_LANGS = ['en', 'hi', 'te'];

export function resolveInitialLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    const browserLang = navigator.language.trim().toLowerCase();
    if (browserLang === 'hi' || browserLang === 'te') {
      return browserLang;
    }
  }
  return 'en';
}

const initialLng = resolveInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    te: { translation: te }
  },
  lng: initialLng,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false
  }
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng;
}

export function changeAppLanguage(lng) {
  const safe = SUPPORTED_LANGS.includes(lng) ? lng : 'en';
  i18n.changeLanguage(safe);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = safe;
  }
  try {
    localStorage.setItem(LANG_STORAGE_KEY, safe);
  } catch {
    // Ignore storage errors
  }
}

export default i18n;
