import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatNumber, getLocalizedDisplayName } from '../../utils/formatters';
import ChartAxisLegend from '../common/ChartAxisLegend';

export default function ModeComparisonChart({
  rows = [],
  distance,
  unit = 'km',
  category = 'TRANSPORTATION'
}) {
  const { t, i18n } = useTranslation();
  if (!rows || rows.length === 0) return null;

  const maxEmission = Math.max(
    ...rows.map((r) => Number(r.emissionKgCo2e || 0)),
    0.0001
  );

  const logActionLabel =
    category === 'TRANSPORTATION'
      ? t('planner.logThisTrip')
      : t('planner.logThisActivity');

  return (
    <div>
      {/* Visually hidden accessible table for screen readers */}
      <table className="sr-only-table">
        <caption>Comparison for {distance} {unit}</caption>
        <thead>
          <tr>
            <th>Option</th>
            <th>Emissions (kg CO2e)</th>
            <th>Difference from lowest (kg CO2e)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.activityType}-${row.unit}`}>
              <td>{getLocalizedDisplayName(row, i18n.language)}</td>
              <td>{formatNumber(row.emissionKgCo2e, 2)}</td>
              <td>+{formatNumber(row.differenceFromLowestKg, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ChartAxisLegend
        xAxis={`Emissions for ${distance} ${unit} (kg CO2e)`}
        yAxis="Mode / activity options (ranked lowest to highest)"
        compact
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '6px', marginBottom: '8px' }}>
        <span>Scale: 0 {t('common.kgCo2e')}</span>
        <span>Max: {formatNumber(maxEmission, 2)} {t('common.kgCo2e')}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {rows.map((row, index) => {
          const val = Number(row.emissionKgCo2e || 0);
          const diff = Number(row.differenceFromLowestKg || 0);
          const isLowest = index === 0 || diff === 0;
          const pctWidth = maxEmission > 0 ? Math.max(2, (val / maxEmission) * 100) : 2;
          const label = getLocalizedDisplayName(row, i18n.language);

          return (
            <div
              key={`${row.activityType}-${row.unit}`}
              style={{
                padding: '12px 14px',
                border: '1px solid var(--color-border)',
                borderRadius: '4px',
                backgroundColor: 'var(--color-surface)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '14px', color: 'var(--color-text)' }}>{label}</strong>
                  {isLowest && (
                    <span className="source-tag" style={{ marginLeft: 0 }}>
                      {t('planner.lowestLabel')}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-text)' }}>
                  {formatNumber(val, 2)} {t('common.kgCo2e')}
                </span>
              </div>

              <div
                style={{
                  height: '12px',
                  width: '100%',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: '3px',
                  overflow: 'hidden',
                  marginBottom: '8px'
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${pctWidth}%`,
                    backgroundColor: isLowest ? 'var(--color-green-600)' : 'var(--color-green-300)'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                <div>
                  <span>
                    {isLowest
                      ? `${t('planner.lowestLabel')} (0.00 ${t('common.kgCo2e')})`
                      : `+${formatNumber(diff, 2)} ${t('common.kgCo2e')}`}
                  </span>
                  {row.note && <span> | {row.note}</span>}
                </div>
                <Link
                  to="/log-activity"
                  state={{
                    prefill: {
                      category,
                      activityType: row.activityType,
                      quantity: String(distance),
                      unit: row.unit
                    }
                  }}
                  style={{ fontWeight: 600, fontSize: '12.5px' }}
                >
                  {logActionLabel}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
