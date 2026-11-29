import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatCO2e, formatNumber } from '../../utils/formatters';

export default function MyStanding({ standing }) {
  const { t } = useTranslation();

  if (!standing) {
    return null;
  }

  const renderReasonMessage = () => {
    if (standing.reason === 'NOT_ENOUGH_DAYS') {
      const remaining = Math.max(1, (standing.daysNeeded || 0) - (standing.daysLogged || 0));
      return t('reasons.NOT_ENOUGH_DAYS', { count: remaining, needed: standing.daysNeeded || 0 });
    }
    return t(`reasons.${standing.reason}`, standing.reason || '');
  };

  return (
    <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="my-standing-heading">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 id="my-standing-heading" className="section-title" style={{ marginBottom: '4px' }}>
            {t('leaderboard.myStandingTitle')}
          </h2>
          {standing.eligible ? (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text)' }}>
              <strong>#{standing.rank}</strong> {t('leaderboard.ofParticipants', { count: standing.participantCount })}{' '}
              ({formatCO2e(standing.avgKgPerLoggedDay)} {t('leaderboard.avgUnit')}).{' '}
              {t('leaderboard.lowerThanPct', { pct: formatNumber(standing.lowerThanPct ?? 0, 1) })}
            </p>
          ) : (
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
              {renderReasonMessage()}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {!standing.eligible && standing.reason === 'NOT_OPTED_IN' && (
            <Link to="/settings" className="btn btn-primary btn-sm">
              {t('leaderboard.openCommunitySettings')}
            </Link>
          )}
          {!standing.eligible && (standing.reason === 'NOT_ENOUGH_DAYS' || standing.reason === 'NOT_ENOUGH_CATEGORIES') && (
            <Link to="/log-activity" className="btn btn-secondary btn-sm">
              {t('nav.logActivity')}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
