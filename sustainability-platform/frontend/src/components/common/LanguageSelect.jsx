import React from 'react';
import { useTranslation } from 'react-i18next';
import { AVAILABLE_LANGUAGES, useLanguage } from '../../context/LanguageContext';

export default function LanguageSelect({ className = '' }) {
  const { i18n, t } = useTranslation();
  const { selectLanguage } = useLanguage();
  const current = AVAILABLE_LANGUAGES.some((language) => language.code === i18n.language)
    ? i18n.language
    : 'en';

  function handleChange(e) {
    selectLanguage(e.target.value);
  }

  return (
    <select
      aria-label={t('common.languageLabel')}
      className={`language-select notranslate ${className}`}
      value={current}
      onChange={handleChange}
    >
      {AVAILABLE_LANGUAGES.map((language) => (
        <option key={language.code} value={language.code}>
          {language.nativeName}
        </option>
      ))}
    </select>
  );
}
