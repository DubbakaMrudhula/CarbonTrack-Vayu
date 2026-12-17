import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../utils/formatters';

export default function ActivityNotes({ notesData, compact = false }) {
  const { t } = useTranslation();
  const notes = notesData?.notes || [];
  const reason = notesData?.reason;

  if (compact) {
    if (notes.length === 0) return null;
    const first = notes[0];
    return (
      <div
        className="studio-panel"
        style={{ padding: '12px 16px', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
        aria-label={t('insights.notesTitle')}
      >
        <span className="source-tag" style={{ marginLeft: 0 }}>
          {first.direction === 'HIGHER' ? t('insights.higher') : t('insights.lower')}
        </span>
        <span style={{ fontSize: '13px', color: 'var(--color-text)' }}>{first.message}</span>
      </div>
    );
  }

  return (
    <section className="studio-panel" style={{ marginTop: '24px' }} aria-labelledby="activity-notes-heading">
      <div className="section-header">
        <div>
          <h2 id="activity-notes-heading" className="section-title">
            {t('insights.notesTitle')}
          </h2>
          <p className="section-note">{t('insights.notesSubtitle')}</p>
        </div>
      </div>

      {notes.length === 0 ? (
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-muted)' }}>
          {reason || t('common.noData')}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {notes.map((n, idx) => (
            <div
              key={`${n.category}-${idx}`}
              style={{
                padding: '12px 14px',
                border: '1px solid var(--color-border)',
                borderRadius: '4px',
                backgroundColor: 'var(--color-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="source-tag" style={{ marginLeft: 0 }}>
                    {n.direction === 'HIGHER' ? t('insights.higher') : t('insights.lower')}
                  </span>
                  <strong style={{ fontSize: '13.5px', color: 'var(--color-text)' }}>
                    {n.category}
                  </strong>
                </div>
                <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                  {formatNumber(n.currentKg, 2)} kg vs {formatNumber(n.averageKg, 2)} kg avg
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-muted)' }}>
                {n.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
