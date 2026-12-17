import React from 'react';
import { useTranslation } from 'react-i18next';

export default function HabitCard({ habits = [], tips = [] }) {
  const { t } = useTranslation();

  if (!Array.isArray(habits) || habits.length === 0) {
    return null;
  }

  return (
    <section className="studio-panel" style={{ marginTop: '20px' }} aria-labelledby="habits-heading">
      <h2 id="habits-heading" className="section-title" style={{ marginBottom: '10px' }}>
        {t('habits.heading')}
      </h2>
      <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {habits.map((h) => (
          <li key={`${h.category}-${h.modeGroup}`} style={{ fontSize: '14px', color: 'var(--color-text)' }}>
            {t(`habits.share.${h.shareBucket}`, {
              category: t(`habits.categories.${h.category}`, h.category),
              group: h.modeGroup
            })}
          </li>
        ))}
      </ul>

      {Array.isArray(tips) && tips.length > 0 && (
        <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--color-border)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', color: 'var(--color-text)' }}>
            {t('habits.tipsHeading')}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {tips.map((tip, idx) => (
              <div
                key={`${tip.title}-${idx}`}
                style={{
                  padding: '10px 12px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '4px',
                  backgroundColor: 'var(--color-surface-subtle)'
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--color-text)' }}>
                  {tip.title}
                </div>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  {tip.body}
                </p>
                {tip.comparisonNote && (
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {tip.comparisonNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
