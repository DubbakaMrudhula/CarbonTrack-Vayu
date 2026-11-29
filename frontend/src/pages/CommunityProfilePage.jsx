import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import communityService from '../api/communityService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import StrengthLabel from '../components/leaderboard/StrengthLabel';
import HabitCard from '../components/leaderboard/HabitCard';
import { formatCO2e, formatDate, todayISO } from '../utils/formatters';

export default function CommunityProfilePage() {
  const { username } = useParams();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    document.title = `${username} | ${t('community.profilePageTitle')}`;
    loadProfile();
  }, [username]);

  async function loadProfile() {
    setLoading(true);
    setNotFound(false);
    setError('');
    try {
      const data = await communityService.getPublicProfile(username, todayISO());
      setProfile(data);
    } catch (err) {
      if (err?.status === 404) {
        setNotFound(true);
      } else {
        setError(err?.message || t('errors.generic'));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title={profile ? profile.username : t('community.profilePageTitle')}
        description={t('community.profilePageSubtitle')}
      >
        <Link to="/leaderboard" className="btn btn-secondary">
          {t('common.back')}
        </Link>
      </PageHeader>

      {loading && <Spinner label={t('common.loading')} />}

      {!loading && notFound && (
        <section className="studio-panel" role="status">
          <h2 className="section-title" style={{ marginBottom: '6px' }}>{t('community.profileNotFound')}</h2>
          <Link to="/leaderboard" className="btn btn-secondary btn-sm">
            {t('leaderboard.tabLeaderboard')}
          </Link>
        </section>
      )}

      {!loading && error && <Alert variant="danger">{error}</Alert>}

      {!loading && profile && (
        <>
          <div className="stat-cards-row" style={{ marginBottom: '20px' }}>
            <div className="stat-card">
              <span className="stat-label">{t('leaderboard.colRank')}</span>
              <div className="stat-value">#{profile.rank}</div>
              <span className="stat-meta">{t('leaderboard.last30Days')}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('leaderboard.colAvgKg')}</span>
              <div className="stat-value">{formatCO2e(profile.avgKgPerLoggedDay)} {t('common.perDay')}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('community.memberSinceLabel')}</span>
              <div className="stat-value">{profile.memberSince}</div>
            </div>
          </div>

          <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="profile-strengths-heading">
            <h2 id="profile-strengths-heading" className="section-title" style={{ marginBottom: '10px' }}>
              {t('leaderboard.colStrengths')}
            </h2>
            {Array.isArray(profile.strengths) && profile.strengths.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {profile.strengths.map((cat) => (
                  <StrengthLabel key={cat} category={cat} />
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
                {t('community.noStrengthsYet')}
              </p>
            )}
          </section>

          {Array.isArray(profile.badges) && profile.badges.length > 0 && (
            <section className="studio-panel" style={{ marginBottom: '20px' }} aria-labelledby="profile-badges-heading">
              <h2 id="profile-badges-heading" className="section-title" style={{ marginBottom: '12px' }}>
                {t('leaderboard.colBadges')}
              </h2>
              <div className="profile-badges-grid">
                {profile.badges.map((b) => (
                  <div
                    key={b.code}
                    style={{
                      padding: '12px',
                      border: '1px solid var(--color-border)',
                      borderRadius: '4px',
                      backgroundColor: 'var(--color-surface-subtle)'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>{b.name}</div>
                    <p style={{ margin: '4px 0', fontSize: '13px', color: 'var(--color-text-muted)' }}>
                      {b.description}
                    </p>
                    {b.awardedAt && (
                      <span style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
                        {formatDate(b.awardedAt)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <HabitCard habits={profile.habits || []} tips={profile.tips || []} />
        </>
      )}
    </div>
  );
}
