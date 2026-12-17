import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useAuth from '../hooks/useAuth';
import organizationService from '../api/organizationService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import OrgJoinView from '../components/organization/OrgJoinView';
import OrgMemberView from '../components/organization/OrgMemberView';
import OrgDashboardView from '../components/organization/OrgDashboardView';
import OrgMembersView from '../components/organization/OrgMembersView';
import OrgInviteCodesView from '../components/organization/OrgInviteCodesView';

export default function OrganizationPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [org, setOrg] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    document.title = `${t('org.pageTitle')} | Vayu`;
    loadMine();
  }, []);

  async function loadMine() {
    setLoading(true);
    setError('');
    try {
      const data = await organizationService.getMine();
      setOrg(data);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title={t('org.pageTitle')}
        description={t('org.pageSubtitle')}
      />

      {loading && <Spinner label={t('common.loading')} />}

      {!loading && error && (
        <div style={{ marginBottom: '20px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button type="button" variant="secondary" onClick={loadMine}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      {!loading && !error && !org && (
        <OrgJoinView defaultDisplayName={user?.name || ''} onJoined={setOrg} />
      )}

      {!loading && !error && org && (
        <>
          <OrgMemberView org={org} onUpdated={setOrg} onLeft={() => setOrg(null)} />

          {org.role === 'MANAGER' && (
            <div>
              <div role="tablist" aria-label={t('org.managerTabsLabel')} className="tab-list" style={{ marginBottom: '20px' }}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'dashboard'}
                  className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
                  onClick={() => setActiveTab('dashboard')}
                >
                  {t('org.tabDashboard')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'members'}
                  className={`tab-btn ${activeTab === 'members' ? 'active' : ''}`}
                  onClick={() => setActiveTab('members')}
                >
                  {t('org.tabMembers')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'invites'}
                  className={`tab-btn ${activeTab === 'invites' ? 'active' : ''}`}
                  onClick={() => setActiveTab('invites')}
                >
                  {t('org.tabInvites')}
                </button>
              </div>

              {activeTab === 'dashboard' && <OrgDashboardView />}
              {activeTab === 'members' && <OrgMembersView currentDisplayName={org.displayName} />}
              {activeTab === 'invites' && <OrgInviteCodesView />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
