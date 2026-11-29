import React from 'react';
import { useTranslation } from 'react-i18next';

export default function StrengthLabel({ category }) {
  const { t } = useTranslation();
  if (!category) return null;
  return (
    <span className="strength-tag">
      {t(`habits.strengths.${category}`, category)}
    </span>
  );
}
