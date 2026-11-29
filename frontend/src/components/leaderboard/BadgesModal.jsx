import React from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { formatDate } from '../../utils/formatters';

export default function BadgesModal({ isOpen, onClose, username, badges = [] }) {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('leaderboard.badgesModalTitle', { username })}
      actions={(
        <Button type="button" variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      )}
    >
      {badges.length === 0 ? (
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
          {t('leaderboard.noBadgesEarned')}
        </p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {badges.map((b) => (
            <li key={b.code}>
              <strong>{b.name}</strong>
              {b.awardedAt && (
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginLeft: '6px' }}>
                  ({formatDate(b.awardedAt)})
                </span>
              )}
              <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>{b.description}</div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
