import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';
import te from './locales/te.json';
import { RTL_LANGUAGE_CODES } from './languages';

export const LANG_STORAGE_KEY = 'vayu.lang';

const LANGUAGE_STORAGE_KEY = 'vayu_language';
const EAGER_LOCALES = ['en', 'hi', 'te'];
const localeModules = import.meta.glob([
  './locales/*.json',
  '!./locales/en.json',
  '!./locales/hi.json',
  '!./locales/te.json'
]);
const localePaths = [
  ...EAGER_LOCALES.map((language) => `./locales/${language}.json`),
  ...Object.keys(localeModules)
];
const RTL_LANGUAGES = RTL_LANGUAGE_CODES;

export const SUPPORTED_LANGS = localePaths
  .map((path) => path.split('/').pop().replace(/\.json$/, ''))
  .sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)));

const localeBackend = {
  type: 'backend',
  init() {},
  read(language, namespace, callback) {
    const loadLocale = localeModules[`./locales/${language}.json`];
    if (!loadLocale) {
      callback(new Error(`Missing translation file for language "${language}"`), null);
      return;
    }

    loadLocale().then(
      (module) => callback(null, module.default),
      (error) => callback(error, null)
    );
  }
};

function resolveLanguage(code) {
  if (SUPPORTED_LANGS.includes(code)) return code;
  const baseLanguage = code?.split('-')[0];
  return SUPPORTED_LANGS.includes(baseLanguage) ? baseLanguage : 'en';
}

function findSupportedLanguage(code) {
  if (SUPPORTED_LANGS.includes(code)) return code;
  const baseLanguage = code?.split('-')[0];
  return SUPPORTED_LANGS.includes(baseLanguage) ? baseLanguage : null;
}

function updateDocumentLanguage(code) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = code;
  document.documentElement.dir = RTL_LANGUAGES.has(code.split('-')[0]) ? 'rtl' : 'ltr';
}

export function resolveInitialLanguage() {
  try {
    const savedLanguages = [
      localStorage.getItem(LANGUAGE_STORAGE_KEY),
      localStorage.getItem(LANG_STORAGE_KEY)
    ];
    for (const saved of savedLanguages) {
      const supported = findSupportedLanguage(saved);
      if (supported) return supported;
    }
  } catch {
    // Ignore storage errors.
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    return resolveLanguage(navigator.language.trim());
  }
  return 'en';
}

const initialLng = resolveInitialLanguage();

i18n
  .use(localeBackend)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      te: { translation: te }
    },
    partialBundledLanguages: true,
    lng: initialLng,
    fallbackLng: 'en',
    defaultNS: 'translation',
    react: {
      useSuspense: false
    },
    interpolation: {
      escapeValue: false
    }
  });

updateDocumentLanguage(initialLng);

export function changeAppLanguage(lng) {
  const safe = resolveLanguage(lng);
  const languageChange = i18n.changeLanguage(safe);
  updateDocumentLanguage(safe);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, safe);
  } catch {
    // Ignore storage errors.
  }
  return languageChange;
}

export default i18n;
