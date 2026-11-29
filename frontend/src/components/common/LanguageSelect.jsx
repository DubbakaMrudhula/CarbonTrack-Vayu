import React from 'react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import { useLanguage } from '../../context/LanguageContext';

export default function LanguageSelect({ className = '' }) {
  const { i18n, t } = useTranslation();
  const { selectLanguage } = useLanguage();
  const current = ['en', 'hi', 'te'].includes(i18n.language) ? i18n.language : 'en';

  function handleChange(e) {
    const nextLang = e.target.value;
    changeAppLanguage(nextLang);
    selectLanguage(nextLang);
  }

  return (
    <select
      aria-label={t('common.languageLabel')}
      className={`language-select notranslate ${className}`}
      value={current}
      onChange={handleChange}
    >
      <option value="en">English</option>
      <option value="hi">हिन्दी</option>
      <option value="te">తెలుగు</option>
    </select>
  );
}
