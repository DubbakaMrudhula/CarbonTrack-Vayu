import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import exploreService from '../../api/exploreService';
import Button from '../common/Button';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import { formatDate, formatNumber, todayISO } from '../../utils/formatters';
import '../../styles/fun.css';

function PlantSvg({ state, label }) {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={label}>
      {/* Pot */}
      <polygon points="18,44 46,44 42,58 22,58" fill="#D1DDD6" stroke="#2E6B56" strokeWidth="1.5" />
      <rect x="16" y="42" width="32" height="4" rx="1" fill="#94B5A3" />

      {state === 'SEED' && (
        <ellipse cx="32" cy="40" rx="5" ry="3.5" fill="#166534" />
      )}

      {state === 'THRIVING' && (
        <g className="fun-plant-thriving">
          <circle cx="52" cy="12" r="5" fill="#F2C14E" />
          <line x1="32" y1="42" x2="32" y2="18" stroke="#166534" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="23" cy="28" rx="9" ry="5" transform="rotate(-24 23 28)" fill="#22C55E" />
          <ellipse cx="41" cy="24" rx="9" ry="5" transform="rotate(24 41 24)" fill="#16A34A" />
          <ellipse cx="32" cy="14" rx="6" ry="8" fill="#15803D" />
        </g>
      )}

      {state === 'STEADY' && (
        <g>
          <path d="M32 42 Q33 30 37 22" fill="none" stroke="#166534" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="25" cy="30" rx="7" ry="4" transform="rotate(-12 25 30)" fill="#4ADE80" />
          <ellipse cx="40" cy="25" rx="7" ry="4" transform="rotate(30 40 25)" fill="#22C55E" />
        </g>
      )}

      {state === 'DRY' && (
        <g>
          <path d="M32 42 Q28 32 24 26" fill="none" stroke="#854D0E" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 34 Q39 30 43 26" fill="none" stroke="#A16207" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="26" r="2.5" fill="#CA8A04" />
        </g>
      )}
    </svg>
  );
}

export default function Garden() {
  const { t } = useTranslation();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    exploreService.getGarden(date)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || t('garden.loadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [date, t]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 className="section-title">{t('garden.title')}</h2>
          {data?.available && (
            <p className="section-note">
              {data.referenceSource === 'GOAL'
                ? t('garden.refGoal', { kg: formatNumber(data.referenceKg, 2) })
                : t('garden.refOwnAverage', { kg: formatNumber(data.referenceKg, 2) })}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label htmlFor="garden-date-input" className="form-label" style={{ margin: 0 }}>
            {t('explore.dateLabel')}
          </label>
          <input
            id="garden-date-input"
            type="date"
            className="form-input"
            value={date}
            max={todayISO()}
            onChange={(e) => setDate(e.target.value)}
            style={{ width: 'auto' }}
          />
          <Button type="button" variant="secondary" onClick={() => setPaused((p) => !p)}>
            {paused ? t('wrapped.resume') : t('wrapped.pause')}
          </Button>
        </div>
      </div>

      {loading && <Spinner label={t('common.loading')} />}
      {error && <Alert variant="danger">{error}</Alert>}

      {!loading && data && !data.available && (
        <div className="empty-state">
          <p className="empty-state-text">{t('garden.unavailable')}</p>
        </div>
      )}

      {!loading && data && data.available && (
        <>
          <div className={`fun-surface${paused ? ' is-paused' : ''}`}>
            <div className="fun-garden-grid">
              {(data.cells || []).map((cell) => {
                const stateLabel = t(`garden.states.${cell.state}`, cell.state);
                const fullLabel = `${formatDate(cell.date)}: ${stateLabel} (${formatNumber(cell.totalKg, 2)} kg)`;
                return (
                  <div key={cell.date} className="fun-garden-pot">
                    <PlantSvg state={cell.state} label={fullLabel} />
                    <div style={{ fontSize: '11.5px', fontWeight: 700, marginTop: '4px' }}>
                      {formatDate(cell.date).slice(0, 5)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                      {stateLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '12px', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
            <span><strong>{t('garden.states.SEED')}:</strong> {t('garden.legendSeed')}</span>
            <span><strong>{t('garden.states.THRIVING')}:</strong> {t('garden.legendThriving')}</span>
            <span><strong>{t('garden.states.STEADY')}:</strong> {t('garden.legendSteady')}</span>
            <span><strong>{t('garden.states.DRY')}:</strong> {t('garden.legendDry')}</span>
          </div>

          <ul className="visually-hidden" aria-label={t('garden.accessibleList')}>
            {(data.cells || []).map((cell) => (
              <li key={cell.date}>
                {formatDate(cell.date)}: {t(`garden.states.${cell.state}`)} - {formatNumber(cell.totalKg, 2)} kg CO2e
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
