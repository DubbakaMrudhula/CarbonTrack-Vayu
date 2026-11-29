import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import adminCommunityService from '../../api/adminCommunityService';
import InputField from '../../components/common/InputField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import { formatDate, formatNumber } from '../../utils/formatters';

export default function AdminOrganizationsPage() {
  const { t } = useTranslation();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [createdCodes, setCreatedCodes] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedField, setCopiedField] = useState('');

  useEffect(() => {
    document.title = `${t('adminCommunity.orgsTitle')} | Vayu Admin`;
  }, [t]);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminCommunityService.listOrganizations();
      setOrgs(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadOrganizations();
  }, [loadOrganizations]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreateError('');
    if (!newName.trim() || newName.trim().length < 2) {
      setCreateError(t('adminCommunity.orgNameRequired'));
      return;
    }
    setCreating(true);
    try {
      const created = await adminCommunityService.createOrganization(newName.trim());
      setCreateOpen(false);
      setNewName('');
      setCreatedCodes({
        name: created.name,
        memberInviteCode: created.memberInviteCode,
        managerInviteCode: created.managerInviteCode
      });
      await loadOrganizations();
    } catch (err) {
      setCreateError(err?.message || t('errors.generic'));
    } finally {
      setCreating(false);
    }
  }

  async function handleRegenerateManagerCode(org) {
    setError('');
    try {
      const res = await adminCommunityService.regenerateManagerCode(org.id);
      setCreatedCodes({
        name: org.name,
        managerInviteCode: res.managerInviteCode,
        memberInviteCode: null
      });
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await adminCommunityService.deleteOrganization(deleteTarget.id);
      setDeleteTarget(null);
      await loadOrganizations();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setDeleting(false);
    }
  }

  async function copyValue(label, val) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        setCopiedField(label);
      }
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">{t('adminCommunity.eyebrow')}</span>
          <h1 className="page-title">{t('adminCommunity.orgsTitle')}</h1>
          <p className="page-sub">{t('adminCommunity.orgsSubtitle')}</p>
        </div>
        <Button type="button" variant="primary" onClick={() => { setNewName(''); setCreateError(''); setCreateOpen(true); }}>
          {t('adminCommunity.createOrgBtn')}
        </Button>
      </div>

      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      {createdCodes && (
        <section className="studio-panel" style={{ marginBottom: '20px' }} aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h2 className="section-title" style={{ margin: 0 }}>
              {t('adminCommunity.codesOnceTitle', { name: createdCodes.name })}
            </h2>
            <Button type="button" variant="secondary" className="btn-sm" onClick={() => setCreatedCodes(null)}>
              {t('common.close')}
            </Button>
          </div>
          <p className="section-note" style={{ marginBottom: '12px' }}>
            {t('adminCommunity.codesOnceNote')}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {createdCodes.managerInviteCode && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'block' }}>{t('adminCommunity.managerCodeLabel')}</span>
                  <strong>{createdCodes.managerInviteCode}</strong>
                </div>
                <Button type="button" variant="secondary" className="btn-sm" onClick={() => copyValue('manager', createdCodes.managerInviteCode)}>
                  {copiedField === 'manager' ? t('org.copied') : t('org.copyCode')}
                </Button>
              </div>
            )}

            {createdCodes.memberInviteCode && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'block' }}>{t('adminCommunity.memberCodeLabel')}</span>
                  <strong>{createdCodes.memberInviteCode}</strong>
                </div>
                <Button type="button" variant="secondary" className="btn-sm" onClick={() => copyValue('member', createdCodes.memberInviteCode)}>
                  {copiedField === 'member' ? t('org.copied') : t('org.copyCode')}
                </Button>
              </div>
            )}
          </div>
        </section>
      )}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : orgs.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">{t('adminCommunity.noOrgs')}</p>
        </div>
      ) : (
        <div className="data-table-container">
          <table className="data-table" aria-label={t('adminCommunity.orgsTitle')}>
            <thead>
              <tr>
                <th>{t('adminCommunity.colOrgName')}</th>
                <th className="col-right">{t('adminCommunity.colMembers')}</th>
                <th>{t('adminCommunity.colCreated')}</th>
                <th className="col-right">{t('adminCommunity.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((org) => (
                <tr key={org.id}>
                  <td><strong>{org.name}</strong></td>
                  <td className="col-right">{formatNumber(org.memberCount, 0)}</td>
                  <td>{formatDate(org.createdAt)}</td>
                  <td className="col-right">
                    <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <Button
                        type="button"
                        variant="secondary"
                        className="btn-sm"
                        onClick={() => handleRegenerateManagerCode(org)}
                      >
                        {t('adminCommunity.regenManagerCodeBtn')}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        className="btn-sm"
                        onClick={() => setDeleteTarget(org)}
                      >
                        {t('common.delete')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('adminCommunity.createOrgBtn')}
        actions={(
          <>
            <Button type="button" variant="primary" loading={creating} onClick={handleCreate}>
              {t('common.save')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleCreate} noValidate>
          <InputField
            id="admin-org-name"
            label={t('adminCommunity.colOrgName')}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            error={createError}
            maxLength={80}
            required
          />
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t('adminCommunity.deleteOrgTitle')}
        actions={(
          <>
            <Button type="button" variant="danger" loading={deleting} onClick={confirmDelete}>
              {t('common.delete')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <p style={{ margin: 0 }}>
          {t('adminCommunity.deleteOrgConfirm', { name: deleteTarget?.name || '' })}
        </p>
      </Modal>
    </div>
  );
}
