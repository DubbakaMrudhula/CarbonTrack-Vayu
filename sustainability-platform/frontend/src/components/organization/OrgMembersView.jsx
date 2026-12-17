import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import organizationService from '../../api/organizationService';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';
import { formatDate } from '../../utils/formatters';

export default function OrgMembersView({ currentDisplayName }) {
  const { t } = useTranslation();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    loadMembers();
  }, []);

  async function loadMembers() {
    setLoading(true);
    setError('');
    try {
      const data = await organizationService.listMembers();
      setMembers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    setError('');
    try {
      await organizationService.removeMember(removeTarget.id);
      setRemoveTarget(null);
      await loadMembers();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="studio-panel" aria-labelledby="org-members-list-heading">
      <h3 id="org-members-list-heading" className="section-title" style={{ marginBottom: '12px' }}>
        {t('org.membersHeading')}
      </h3>

      {error && <Alert variant="danger">{error}</Alert>}
      {loading && <Spinner label={t('common.loading')} />}

      {!loading && (
        <div className="data-table-container">
          <table className="data-table" aria-label={t('org.membersHeading')}>
            <thead>
              <tr>
                <th>{t('org.colMemberName')}</th>
                <th>{t('org.colRole')}</th>
                <th>{t('org.colSharing')}</th>
                <th>{t('org.colJoined')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><strong>{m.displayName}</strong></td>
                  <td>{t(`org.roles.${m.role}`, m.role)}</td>
                  <td>{m.shareWithOrg ? t('org.sharingOn') : t('org.sharingOff')}</td>
                  <td>{formatDate(m.joinedAt)}</td>
                  <td className="col-right">
                    <Button
                      type="button"
                      variant="secondary"
                      className="btn-sm"
                      disabled={m.role === 'MANAGER' && m.displayName === currentDisplayName}
                      onClick={() => setRemoveTarget(m)}
                    >
                      {t('org.removeMember')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={t('org.removeModalTitle')}
        actions={(
          <>
            <Button type="button" variant="danger" loading={removing} onClick={confirmRemove}>
              {t('org.removeMember')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setRemoveTarget(null)} disabled={removing}>
              {t('common.cancel')}
            </Button>
          </>
        )}
      >
        <p style={{ margin: 0 }}>
          {t('org.removeModalBody', { name: removeTarget?.displayName || '' })}
        </p>
      </Modal>
    </section>
  );
}
