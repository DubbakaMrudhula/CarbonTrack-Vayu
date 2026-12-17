import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatCO2e } from '../../utils/formatters';

function getOrdinalLabel(rank, t) {
  if (rank === 1) return t('leaderboard.rankFirst');
  if (rank === 2) return t('leaderboard.rankSecond');
  return t('leaderboard.rankThird');
}

export default function Podium({ entries = [] }) {
  const { t } = useTranslation();
  const topThree = entries.slice(0, 3);
  if (topThree.length === 0) return null;

  const displayOrder = topThree.length === 3
    ? [topThree[1], topThree[0], topThree[2]]
    : topThree;

  return (
    <section className="fun-surface" style={{ marginBottom: '20px' }} aria-label={t('leaderboard.podiumLabel')}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t('leaderboard.topThreeHeading')}
        </h2>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {t('leaderboard.lowestAvgLabel')}
        </span>
      </div>

      <div className="fun-podium-grid">
        {displayOrder.map((entry, idx) => {
          const visualTier = Math.min(3, Math.max(1, entry.rank));
          return (
            <div
              key={`${entry.username}-${idx}`}
              className={`fun-podium-step rank-${visualTier}`}
            >
              <svg
                width="38"
                height="38"
                viewBox="0 0 38 38"
                aria-hidden="true"
                style={{ marginBottom: '6px' }}
              >
                <circle
                  cx="19"
                  cy="19"
                  r="16"
                  fill={visualTier === 1 ? '#166534' : visualTier === 2 ? '#2E6B56' : '#5D9E7B'}
                />
                <text
                  x="19"
                  y="23"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="700"
                >
                  #{entry.rank}
                </text>
              </svg>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
                {getOrdinalLabel(entry.rank, t)} (Rank {entry.rank})
              </div>
              <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '4px' }}>
                <Link to={`/community/u/${encodeURIComponent(entry.username)}`}>
                  {entry.username}
                </Link>
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--color-text)', marginTop: '4px' }}>
                {formatCO2e(entry.avgKgPerLoggedDay)} {t('common.perDay')}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                {t('leaderboard.daysLoggedValue', { count: entry.daysLogged })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
