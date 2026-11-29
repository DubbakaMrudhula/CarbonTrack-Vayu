import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatCO2e, formatNumber } from '../../utils/formatters';
import ChartAxisLegend from '../common/ChartAxisLegend';

export default function CommunityStatsPanel({ stats }) {
  const { t } = useTranslation();

  if (!stats) return null;

  if (!stats.available) {
    return (
      <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="community-stats-heading">
        <h2 id="community-stats-heading" className="section-title" style={{ marginBottom: '8px' }}>
          {t('community.statsTitle')}
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
          {t('community.needsMoreParticipants', { count: 10 })}
        </p>
      </section>
    );
  }

  const categoryAvgs = stats.categoryDailyAverages || {};
  const topGroups = Array.isArray(stats.topModeGroups) ? stats.topModeGroups : [];

  return (
    <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="community-stats-heading">
      <h2 id="community-stats-heading" className="section-title" style={{ marginBottom: '6px' }}>
        {t('community.statsTitle')}
      </h2>
      <p className="section-note" style={{ marginBottom: '16px' }}>
        {t('community.statsSubtitle', { count: stats.activeUserCount })}
      </p>

      <div className="stat-cards-row" style={{ marginBottom: '18px' }}>
        <div className="stat-card">
          <span className="stat-label">{t('community.overallDailyAvg')}</span>
          <div className="stat-value">{formatCO2e(stats.overallDailyAvgKg)} {t('common.perDay')}</div>
        </div>
        {Object.entries(categoryAvgs).map(([cat, avg]) => (
          <div key={cat} className="stat-card">
            <span className="stat-label">{t(`habits.categories.${cat}`, cat)}</span>
            <div className="stat-value">{formatCO2e(avg)} {t('common.perDay')}</div>
          </div>
        ))}
      </div>

      {topGroups.length > 0 && (
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', color: 'var(--color-text)' }}>
            {t('community.topGroupsHeading')}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {topGroups.map((item) => {
              const pct = Number(item.sharePct || 0);
              return (
                <div key={item.modeGroup}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                    <span>{item.modeGroup}</span>
                    <strong>{formatNumber(pct, 1)}%</strong>
                  </div>
                  <div style={{ height: '10px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, backgroundColor: 'var(--color-green-600)' }} />
                  </div>
                </div>
              );
            })}
          </div>
          <ChartAxisLegend
            xAxis={t('community.modeShareXAxis')}
            yAxis={t('community.modeShareYAxis')}
            compact
          />
        </div>
      )}
    </section>
  );
}
