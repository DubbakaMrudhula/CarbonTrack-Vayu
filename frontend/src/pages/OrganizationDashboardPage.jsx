import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/common/PageHeader';
import OrgDashboardView from '../components/organization/OrgDashboardView';

export default function OrganizationDashboardPage() {
  const { t } = useTranslation();

  useEffect(() => {
    document.title = `${t('org.dashboardTitle')} | Vayu`;
  }, [t]);

  return (
    <div className="page-container">
      <PageHeader
        title={t('org.dashboardTitle')}
        description={t('org.pageSubtitle')}
      >
        <Link to="/organization" className="btn btn-secondary">
          {t('common.back')}
        </Link>
      </PageHeader>
      <OrgDashboardView />
    </div>
  );
}
