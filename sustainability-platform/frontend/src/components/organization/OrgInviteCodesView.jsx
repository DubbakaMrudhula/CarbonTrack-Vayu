import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import organizationService from '../../api/organizationService';
import Button from '../common/Button';
import Alert from '../common/Alert';

export default function OrgInviteCodesView() {
  const { t } = useTranslation();
  const [newCode, setNewCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function handleRegenerate() {
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const res = await organizationService.regenerateMemberCode();
      setNewCode(res?.memberInviteCode || '');
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!newCode) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(newCode);
        setCopied(true);
      }
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <section className="studio-panel" aria-labelledby="org-invite-heading">
      <h3 id="org-invite-heading" className="section-title" style={{ marginBottom: '6px' }}>
        {t('org.inviteTabTitle')}
      </h3>
      <p className="section-note" style={{ marginBottom: '14px' }}>
        {t('org.memberInviteNote')}
      </p>

      {error && <Alert variant="danger">{error}</Alert>}

      <Button type="button" variant="primary" loading={busy} onClick={handleRegenerate}>
        {t('org.regenerateMemberCode')}
      </Button>

      {newCode && (
        <div
          style={{
            marginTop: '16px',
            padding: '12px 14px',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            backgroundColor: 'var(--color-surface-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              {t('org.shownOnceLabel')}
            </div>
            <strong style={{ fontSize: '16px', letterSpacing: '0.08em' }}>{newCode}</strong>
          </div>
          <Button type="button" variant="secondary" className="btn-sm" onClick={handleCopy}>
            {copied ? t('org.copied') : t('org.copyCode')}
          </Button>
        </div>
      )}
    </section>
  );
}
