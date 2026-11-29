import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import organizationService from '../../api/organizationService';
import InputField from '../common/InputField';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Modal from '../common/Modal';

export default function OrgJoinView({ defaultDisplayName = '', onJoined }) {
  const { t } = useTranslation();
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleJoin(e) {
    e.preventDefault();
    setError('');
    if (!consentAccepted) {
      setError(t('org.consentRequiredError'));
      return;
    }
    setSubmitting(true);
    try {
      const joined = await organizationService.join({
        inviteCode: inviteCode.trim(),
        displayName: displayName.trim(),
        consentAccepted: true
      });
      if (onJoined) onJoined(joined);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="studio-panel" style={{ maxWidth: '580px' }} aria-labelledby="org-join-heading">
      <h2 id="org-join-heading" className="section-title" style={{ marginBottom: '6px' }}>
        {t('org.joinHeading')}
      </h2>
      <p className="section-note" style={{ marginBottom: '16px' }}>
        {t('org.joinNote')}
      </p>

      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={handleJoin} noValidate>
        <InputField
          id="org-invite-code"
          label={t('org.inviteCodeLabel')}
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          maxLength={10}
          required
        />

        <InputField
          id="org-display-name"
          label={t('org.displayNameLabel')}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={60}
          required
        />

        <div style={{ marginBottom: '16px', padding: '12px', border: '1px solid var(--color-border)', borderRadius: '4px', backgroundColor: 'var(--color-surface-subtle)' }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
            />
            <span style={{ fontSize: '13.5px' }}>{t('org.consentCheckbox')}</span>
          </label>
          <div style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setConsentModalOpen(true)}
            >
              {t('org.reviewSharingDetails')}
            </button>
          </div>
          <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: 'var(--color-text-muted)' }}>
            {t('org.leaveAnytimeNote')}
          </p>
        </div>

        <Button type="submit" variant="primary" loading={submitting} disabled={!consentAccepted}>
          {t('org.joinButton')}
        </Button>
      </form>

      <Modal
        isOpen={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        title={t('org.consentModalTitle')}
        actions={(
          <Button type="button" variant="primary" onClick={() => setConsentModalOpen(false)}>
            {t('common.close')}
          </Button>
        )}
      >
        <p style={{ marginTop: 0 }}>{t('org.consentModalBody')}</p>
        <ul style={{ paddingLeft: '18px', margin: 0 }}>
          <li>{t('org.consentItemMonthly')}</li>
          <li>{t('org.consentItemName')}</li>
          <li>{t('org.consentItemNeverEntries')}</li>
        </ul>
      </Modal>
    </section>
  );
}
