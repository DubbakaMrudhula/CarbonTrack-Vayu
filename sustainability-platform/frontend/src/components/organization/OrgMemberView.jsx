import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import organizationService from '../../api/organizationService';
import InputField from '../common/InputField';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Modal from '../common/Modal';
import { formatDate, formatNumber } from '../../utils/formatters';

export default function OrgMemberView({ org, onUpdated, onLeft }) {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState(org.displayName || '');
  const [shareWithOrg, setShareWithOrg] = useState(Boolean(org.shareWithOrg));
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const updated = await organizationService.updateMe({
        displayName: displayName.trim(),
        shareWithOrg
      });
      setSuccess(t('org.settingsUpdated'));
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setSaving(false);
    }
  }

  async function confirmLeave() {
    setLeaving(true);
    setError('');
    try {
      await organizationService.leave();
      setLeaveModalOpen(false);
      if (onLeft) onLeft();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
      setLeaving(false);
    }
  }

  return (
    <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="org-membership-heading">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
        <div>
          <h2 id="org-membership-heading" className="section-title" style={{ marginBottom: '4px' }}>
            {org.name}
          </h2>
          <p className="section-note" style={{ margin: 0 }}>
            {t('org.memberMeta', {
              role: t(`org.roles.${org.role}`, org.role),
              count: formatNumber(org.memberCount, 0),
              date: formatDate(org.joinedAt)
            })}
          </p>
        </div>

        <Button type="button" variant="danger" className="btn-sm" onClick={() => setLeaveModalOpen(true)}>
          {t('org.leaveButton')}
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <form onSubmit={handleSave} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '480px' }}>
        <InputField
          id="org-member-display-name"
          label={t('org.displayNameLabel')}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={60}
          required
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={shareWithOrg}
            onChange={(e) => setShareWithOrg(e.target.checked)}
          />
          <span>{t('org.shareMonthlyTotalsLabel')}</span>
        </label>

        <div>
          <Button type="submit" variant="primary" loading={saving}>
            {t('common.save')}
          </Button>
        </div>
      </form>

      <Modal
        isOpen={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        title={t('org.leaveModalTitle')}
        actions={(
          <>
            <Button type="button" variant="danger" loading={leaving} onClick={confirmLeave}>
              {t('org.confirmLeave')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setLeaveModalOpen(false)} disabled={leaving}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <p style={{ margin: 0 }}>{t('org.leaveModalBody')}</p>
      </Modal>
    </section>
  );
}
