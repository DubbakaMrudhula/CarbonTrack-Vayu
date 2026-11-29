import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatCO2e, formatNumber } from '../../utils/formatters';
import StrengthLabel from './StrengthLabel';
import BadgesModal from './BadgesModal';

export default function LeaderboardTable({ entries = [] }) {
  const { t } = useTranslation();
  const [modalEntry, setModalEntry] = useState(null);

  if (!Array.isArray(entries) || entries.length === 0) {
    return null;
  }

  return (
    <>
      <div className="data-table-container">
        <table className="data-table" aria-label={t('leaderboard.tableLabel')}>
          <thead>
            <tr>
              <th>{t('leaderboard.colRank')}</th>
              <th>{t('leaderboard.colUsername')}</th>
              <th className="col-right">{t('leaderboard.colAvgKg')}</th>
              <th className="col-right">{t('leaderboard.colDaysLogged')}</th>
              <th>{t('leaderboard.colBadges')}</th>
              <th>{t('leaderboard.colStrengths')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, idx) => (
              <tr key={`${entry.username}-${idx}`}>
                <td>
                  <strong>#{entry.rank}</strong>
                </td>
                <td>
                  <Link to={`/community/u/${encodeURIComponent(entry.username)}`}>
                    {entry.username}
                  </Link>
                </td>
                <td className="col-right td-strong">
                  {formatCO2e(entry.avgKgPerLoggedDay)}
                </td>
                <td className="col-right">
                  {formatNumber(entry.daysLogged, 0)}
                </td>
                <td>
                  {entry.badgeCount !== null && entry.badgeCount !== undefined ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setModalEntry(entry)}
                    >
                      {t('leaderboard.viewBadgesCount', { count: entry.badgeCount })}
                    </button>
                  ) : (
                    <span style={{ color: 'var(--color-text-muted)' }}>{t('leaderboard.hiddenValue')}</span>
                  )}
                </td>
                <td>
                  {Array.isArray(entry.strengths) && entry.strengths.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {entry.strengths.map((cat) => (
                        <StrengthLabel key={cat} category={cat} />
                      ))}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--color-text-muted)' }}>-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BadgesModal
        isOpen={Boolean(modalEntry)}
        onClose={() => setModalEntry(null)}
        username={modalEntry?.username || ''}
        badges={modalEntry?.badges || []}
      />
    </>
  );
}
