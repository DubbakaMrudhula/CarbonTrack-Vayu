import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';
import orgPortalService from '../../api/orgPortalService';
import OrgDashboardView from '../../components/organization/OrgDashboardView';
import StatCard from '../../components/common/StatCard';
import EarthGlobe3D from '../../components/landing/EarthGlobe3D';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import {
  ActivityIcon,
  ArrowRightIcon,
  CalendarIcon,
  FileTextIcon,
  PlusIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon
} from '../../components/common/VayuIcons';
import { formatDate, formatNumber, todayISO } from '../../utils/formatters';

export default function OrgPortalDashboardPage() {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await orgPortalService.getSummary();
      setSummary(data);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    document.title = `${t('orgPortal.dashboardTitle')} | Vayu`;
    loadSummary();
  }, [loadSummary, t]);

  async function handleCopyCode() {
    if (!summary?.memberInviteCode) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary.memberInviteCode);
        setCopied(true);
      }
    } catch {
      // Ignore clipboard failures
    }
  }

  const today = formatDate(todayISO());
  const isVerified = summary?.verificationStatus === 'VERIFIED';

  return (
    <div className="page-container">
      {/* Structured Workspace Hero matching User Dashboard */}
      <section className="dashboard-hero" aria-label={t('orgPortal.workspaceGroup')}>
        <div className="dashboard-hero-copy">
          <div className="hero-eyebrow-row">
            <span className="hero-date-chip">
              <CalendarIcon size={13} />
              <span>{today}</span>
            </span>
            <span className="admin-role-badge">{t('orgPortal.badgeLabel')}</span>
          </div>
          <h1 className="page-title dashboard-hero-title">
            {summary?.orgName || t('orgPortal.dashboardTitle')}
          </h1>
          <p className="dashboard-hero-sub">
            {t('orgPortal.dashboardSubtitle')}
          </p>
          <div className="hero-actions">
            {isVerified ? (
              <Link to="/org/members" className="btn btn-primary">
                <PlusIcon size={15} />
                <span>{t('orgPortal.inviteMembersBtn')}</span>
              </Link>
            ) : (
              <Link to="/org/account" className="btn btn-primary">
                <ShieldCheckIcon size={15} />
                <span>Verify Organization</span>
              </Link>
            )}
            <Link to="/org/support" className="btn btn-secondary">
              <FileTextIcon size={15} />
              <span>{t('orgPortal.navSupport')}</span>
            </Link>
          </div>
        </div>

        <div className="hero-stage">
          <EarthGlobe3D variant={isDark ? 'dark' : 'light'} compact showHint={false} />
        </div>
      </section>

      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : summary && !isVerified ? (
        <section className="studio-panel" style={{ padding: '24px' }}>
          <h2 className="section-title" style={{ marginBottom: '8px' }}>
            Organization Verification Required
          </h2>
          <p style={{ margin: '0 0 14px 0', fontSize: '14px', color: 'var(--color-text-muted)' }}>
            {summary.verificationStatus === 'PENDING'
              ? 'Your verification document is currently under Admin review. Your Organization Dashboard and member invites will unlock once verified.'
              : 'Upload your organization verification document in Organization Account for Admin approval before viewing the dashboard or inviting members.'}
          </p>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px' }}>
            <strong>Current Status:</strong> {summary.verificationStatus || 'UNSUBMITTED'}
          </p>
          <Link to="/org/account" className="btn btn-primary">
            Go to Organization Account
          </Link>
        </section>
      ) : summary ? (
        <>
          <div className="stat-cards-row" style={{ marginBottom: '24px' }}>
            <StatCard
              accent
              label={t('orgPortal.memberCodeLabel')}
              value={summary.memberInviteCode}
              icon={<ShieldCheckIcon size={16} />}
              meta={(
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Button type="button" variant="secondary" className="btn-sm" onClick={handleCopyCode}>
                    {copied ? t('org.copied') : t('org.copyCode')}
                  </Button>
                </span>
              )}
            />
            <StatCard
              label={t('orgPortal.totalMembersLabel')}
              value={formatNumber(summary.memberCount ?? 0, 0)}
              meta={t('orgPortal.membersPageSubtitle')}
              icon={<UsersIcon size={16} />}
            />
            <StatCard
              label={t('orgPortal.sharingMembersLabel')}
              value={`${formatNumber(summary.sharingMemberCount ?? 0, 0)} / ${formatNumber(summary.minSharingRequired ?? 3, 0)}`}
              meta={
                (summary.sharingMemberCount ?? 0) >= (summary.minSharingRequired ?? 3)
                  ? t('orgPortal.sharingYes')
                  : t('org.needsMoreMembers')
              }
              icon={<ActivityIcon size={16} />}
            />
          </div>

          {/* Quick Navigation Cards matching User Dashboard Bento */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px',
              marginBottom: '24px'
            }}
          >
            <Link
              to="/org/members"
              className="studio-panel"
              style={{
                padding: '16px 18px',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="section-header-emblem" aria-hidden="true">
                  <UsersIcon size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-text)' }}>
                    {t('orgPortal.navMembers')}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {t('orgPortal.sendEmailHeading')}
                  </div>
                </div>
              </div>
              <ArrowRightIcon size={15} />
            </Link>

            <Link
              to="/org/support"
              className="studio-panel"
              style={{
                padding: '16px 18px',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="section-header-emblem" aria-hidden="true">
                  <FileTextIcon size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-text)' }}>
                    {t('orgPortal.navSupport')}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {t('support.myTicketsHeading')}
                  </div>
                </div>
              </div>
              <ArrowRightIcon size={15} />
            </Link>

            <Link
              to="/org/account"
              className="studio-panel"
              style={{
                padding: '16px 18px',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="section-header-emblem" aria-hidden="true">
                  <SettingsIcon size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-text)' }}>
                    {t('orgPortal.navAccount')}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {t('orgPortal.detailsHeading')}
                  </div>
                </div>
              </div>
              <ArrowRightIcon size={15} />
            </Link>
          </div>
        </>
      ) : null}

      {isVerified && (
        <OrgDashboardView
          fetchDashboard={orgPortalService.getDashboard}
          exportCsv={orgPortalService.exportDashboardCsv}
        />
      )}
    </div>
  );
}
