import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import orgPortalService from '../../api/orgPortalService';
import PageHeader from '../../components/common/PageHeader';
import InputField from '../../components/common/InputField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import { validateEmail } from '../../utils/validators';
import { formatDate } from '../../utils/formatters';

export default function OrgPortalMembersPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [regenBusy, setRegenBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteResult, setInviteResult] = useState(null);
  const [sendingInvite, setSendingInvite] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, memRes] = await Promise.all([
        orgPortalService.getSummary(),
        orgPortalService.listMembers()
      ]);
      setSummary(sumRes);
      setMembers(Array.isArray(memRes) ? memRes : []);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    document.title = `${t('orgPortal.membersPageTitle')} | Vayu`;
    loadAll();
  }, [loadAll, t]);

  async function handleCopy(label, val) {
    if (!val) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        setCopiedCode(label);
      }
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleRegenerateMemberCode() {
    setRegenBusy(true);
    setError('');
    try {
      const res = await orgPortalService.regenerateMemberCode();
      setSummary((prev) => (prev ? { ...prev, memberInviteCode: res.memberInviteCode } : prev));
      setCopiedCode('');
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setRegenBusy(false);
    }
  }

  async function handleRemoveMember(id) {
    setRemovingId(id);
    setError('');
    try {
      await orgPortalService.removeMember(id);
      await loadAll();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setRemovingId(null);
    }
  }

  async function handleSendInvite(e) {
    e.preventDefault();
    setInviteError('');
    setInviteResult(null);
    const emailErr = validateEmail(inviteEmail);
    if (emailErr) {
      setInviteError(emailErr);
      return;
    }
    setSendingInvite(true);
    try {
      const res = await orgPortalService.sendInviteEmail({
        recipientEmail: inviteEmail.trim().toLowerCase(),
        message: inviteNote.trim()
      });
      setInviteResult(res);
      setInviteEmail('');
      setInviteNote('');
    } catch (err) {
      setInviteError(err?.message || t('errors.generic'));
    } finally {
      setSendingInvite(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title={t('orgPortal.membersPageTitle')}
        description={t('orgPortal.membersPageSubtitle')}
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : summary && summary.verificationStatus !== 'VERIFIED' ? (
        <section className="studio-panel" style={{ padding: '24px' }}>
          <h2 className="section-title" style={{ marginBottom: '8px' }}>
            Member Invites Locked Until Verified
          </h2>
          <p style={{ margin: '0 0 14px 0', fontSize: '14px', color: 'var(--color-text-muted)' }}>
            {summary.verificationStatus === 'PENDING'
              ? 'Your verification document is awaiting Admin approval. Invite codes and member onboarding will unlock once verified.'
              : 'Submit your organization verification document in Organization Account for Admin approval before inviting or accepting members.'}
          </p>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px' }}>
            <strong>Current Status:</strong> {summary.verificationStatus || 'UNSUBMITTED'}
          </p>
          <Link to="/org/account" className="btn btn-primary">
            Go to Organization Account
          </Link>
        </section>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {summary && (
            <section className="studio-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h2 className="section-title" style={{ margin: 0 }}>{t('orgPortal.inviteCodesHeading')}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                <div style={{ padding: '12px 14px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('orgPortal.memberCodeLabel')}</div>
                  <strong style={{ fontSize: '17px', letterSpacing: '0.08em', display: 'block', margin: '4px 0 8px' }}>
                    {summary.memberInviteCode}
                  </strong>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <Button type="button" variant="secondary" className="btn-sm" onClick={() => handleCopy('member', summary.memberInviteCode)}>
                      {copiedCode === 'member' ? t('org.copied') : t('org.copyCode')}
                    </Button>
                    <Button type="button" variant="secondary" className="btn-sm" loading={regenBusy} onClick={handleRegenerateMemberCode}>
                      {t('org.regenerateMemberCode')}
                    </Button>
                  </div>
                </div>

                <div style={{ padding: '12px 14px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('orgPortal.managerCodeLabel')}</div>
                  <strong style={{ fontSize: '17px', letterSpacing: '0.08em', display: 'block', margin: '4px 0 8px' }}>
                    {summary.managerInviteCode}
                  </strong>
                  <Button type="button" variant="secondary" className="btn-sm" onClick={() => handleCopy('manager', summary.managerInviteCode)}>
                    {copiedCode === 'manager' ? t('org.copied') : t('org.copyCode')}
                  </Button>
                </div>
              </div>
            </section>
          )}

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '6px' }}>{t('orgPortal.sendEmailHeading')}</h2>
            <p className="section-note" style={{ marginBottom: '14px' }}>
              {t('orgPortal.sendEmailNote')}
            </p>

            {inviteError && <Alert variant="danger">{inviteError}</Alert>}
            {inviteResult && (
              <Alert variant={inviteResult.sent ? 'success' : 'warning'}>
                {inviteResult.detailMessage}
              </Alert>
            )}

            <form onSubmit={handleSendInvite} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '520px' }}>
              <InputField
                id="org-invite-email"
                label={t('orgPortal.recipientEmailLabel')}
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="org-invite-message">
                  {t('orgPortal.inviteMessageLabel')}
                </label>
                <textarea
                  id="org-invite-message"
                  rows={3}
                  maxLength={500}
                  className="form-input"
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  placeholder={t('orgPortal.inviteMessagePlaceholder')}
                />
              </div>
              <div>
                <Button type="submit" variant="primary" loading={sendingInvite}>
                  {t('orgPortal.sendEmailButton')}
                </Button>
              </div>
            </form>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>
              {t('orgPortal.membersListHeading')} ({members.length})
            </h2>
            {members.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '14px' }}>
                {t('orgPortal.noMembersYet')}
              </p>
            ) : (
              <table className="data-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>{t('orgPortal.colMemberName')}</th>
                    <th>{t('orgPortal.colMemberRole')}</th>
                    <th>{t('orgPortal.colSharing')}</th>
                    <th>{t('orgPortal.colJoined')}</th>
                    <th style={{ textAlign: 'right' }}>{t('common.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td>{m.displayName}</td>
                      <td>{m.role}</td>
                      <td>{m.shareWithOrg ? t('orgPortal.sharingYes') : t('orgPortal.sharingNo')}</td>
                      <td>{m.joinedAt ? formatDate(m.joinedAt) : ''}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Button
                          type="button"
                          variant="danger"
                          className="btn-sm"
                          loading={removingId === m.id}
                          onClick={() => handleRemoveMember(m.id)}
                        >
                          {t('orgPortal.removeBtn')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
