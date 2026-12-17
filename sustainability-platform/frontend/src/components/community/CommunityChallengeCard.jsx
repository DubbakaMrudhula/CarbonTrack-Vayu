import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';
import Alert from '../common/Alert';
import { formatDate, formatNumber } from '../../utils/formatters';

export default function CommunityChallengeCard({ challenge, onJoin }) {
  const { t } = useTranslation();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  if (!challenge || !challenge.templateId) {
    return null;
  }

  async function handleJoin() {
    setJoining(true);
    setError('');
    try {
      await onJoin(challenge.templateId);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setJoining(false);
    }
  }

  return (
    <section className="studio-panel" aria-labelledby="community-challenge-heading">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 id="community-challenge-heading" className="section-title" style={{ marginBottom: '4px' }}>
            {t('community.challengeHeading')}
          </h2>
          <p className="section-note" style={{ marginBottom: '8px' }}>
            {t('community.weekStarting', { date: formatDate(challenge.weekStart) })}
          </p>
        </div>
        <span className="status-label">
          {t(`community.challengeStatus.${challenge.myStatus}`, challenge.myStatus)}
        </span>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '6px 0' }}>{challenge.title}</h3>
      <p style={{ margin: '0 0 12px 0', fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
        {challenge.description}
      </p>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
          {challenge.participantCount !== null && challenge.participantCount !== undefined ? (
            <span>
              {t('community.challengeCounts', {
                participants: formatNumber(challenge.participantCount, 0),
                completed: formatNumber(challenge.completedCount ?? 0, 0)
              })}
            </span>
          ) : (
            <span>{t('community.challengeCountsHidden')}</span>
          )}
        </div>

        {challenge.myStatus === 'NOT_JOINED' && (
          <Button type="button" variant="primary" loading={joining} onClick={handleJoin}>
            {t('community.joinChallenge')}
          </Button>
        )}
      </div>
    </section>
  );
}
