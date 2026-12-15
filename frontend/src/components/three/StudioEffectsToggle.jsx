import React from 'react';
import { useTranslation } from 'react-i18next';
import useQualityTier from './useQualityTier';

export default function StudioEffectsToggle() {
  const { t } = useTranslation();
  const { reducedEffects, setFxSetting } = useQualityTier();

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 10px',
        border: '1px solid var(--color-border)',
        borderRadius: '4px',
        backgroundColor: 'var(--color-surface)',
        fontSize: '13px',
        color: 'var(--color-text)',
        cursor: 'pointer'
      }}
    >
      <input
        type="checkbox"
        checked={reducedEffects}
        onChange={(e) => setFxSetting(e.target.checked ? 'off' : 'auto')}
      />
      <span>{t('trophies.reduceEffects')}</span>
    </label>
  );
}
