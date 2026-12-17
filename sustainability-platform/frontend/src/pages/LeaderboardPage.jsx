import React, { useEffect, useState, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import communityService from '../api/communityService';
import leaderboardService from '../api/leaderboardService';
import PageHeader from '../components/common/PageHeader';
import SegmentedControl from '../components/common/SegmentedControl';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import MyStanding from '../components/leaderboard/MyStanding';
import Podium from '../components/leaderboard/Podium';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable';
import CommunityStatsPanel from '../components/community/CommunityStatsPanel';
import CommunityChallengeCard from '../components/community/CommunityChallengeCard';
import { todayISO } from '../utils/formatters';

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const initialTab = location.hash === '#community' ? 'community' : 'leaderboard';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [windowKey, setWindowKey] = useState('LAST_30_DAYS');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [board, setBoard] = useState(null);
  const [standing, setStanding] = useState(null);
  const [stats, setStats] = useState(null);
  const [challenge, setChallenge] = useState(null);

  useEffect(() => {
    document.title = `${t('leaderboard.pageTitle')} | Vayu`;
  }, [t]);

  useEffect(() => {
    setActiveTab(location.hash === '#community' ? 'community' : 'leaderboard');
  }, [location.hash]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const today = todayISO();
    try {
      if (activeTab === 'leaderboard') {
        const [boardRes, standingRes] = await Promise.all([
          leaderboardService.getLeaderboard(windowKey, today),
          leaderboardService.getMyStanding(windowKey, today)
        ]);
        setBoard(boardRes);
        setStanding(standingRes);
      } else {
        const [statsRes, challengeRes] = await Promise.all([
          communityService.getStats(30, today),
          communityService.getChallenge(today)
        ]);
        setStats(statsRes);
        setChallenge(challengeRes);
      }
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, windowKey, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function switchTab(tab) {
    setActiveTab(tab);
    navigate(`/leaderboard#${tab}`, { replace: true });
  }

  async function handleJoinChallenge(templateId) {
    const today = todayISO();
    await communityService.joinChallenge(templateId, today);
    const updated = await communityService.getChallenge(today);
    setChallenge(updated);
  }

  const windowOptions = [
    { value: 'LAST_7_DAYS', label: t('leaderboard.last7Days') },
    { value: 'LAST_30_DAYS', label: t('leaderboard.last30Days') }
  ];

  return (
    <div className="page-container">
      <PageHeader
        title={t('leaderboard.pageTitle')}
        description={t('leaderboard.pageSubtitle')}
      />

      <div role="tablist" aria-label={t('leaderboard.tabsAriaLabel')} className="tab-list" style={{ marginBottom: '20px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'leaderboard'}
          className={`tab-btn ${activeTab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => switchTab('leaderboard')}
        >
          {t('leaderboard.tabLeaderboard')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'community'}
          className={`tab-btn ${activeTab === 'community' ? 'active' : ''}`}
          onClick={() => switchTab('community')}
        >
          {t('leaderboard.tabCommunity')}
        </button>
      </div>

      {error && !loading && (
        <div style={{ marginBottom: '20px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button type="button" variant="secondary" onClick={loadData}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      {loading && <Spinner label={t('common.loading')} />}

      {!loading && !error && activeTab === 'leaderboard' && (
        <div role="tabpanel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
            <SegmentedControl
              options={windowOptions}
              value={windowKey}
              onChange={setWindowKey}
              ariaLabel={t('leaderboard.windowAriaLabel')}
            />
            {standing && standing.reason !== 'NOT_OPTED_IN' && (
              <Link to="/settings" className="btn btn-secondary btn-sm">
                {t('leaderboard.openCommunitySettings')}
              </Link>
            )}
          </div>

          <MyStanding standing={standing} />

          {standing && standing.reason === 'NOT_OPTED_IN' && (
            <section className="studio-panel" style={{ marginBottom: '20px' }} aria-label={t('leaderboard.optInPromptTitle')}>
              <h2 className="section-title" style={{ marginBottom: '6px' }}>{t('leaderboard.optInPromptTitle')}</h2>
              <p className="section-note" style={{ marginBottom: '12px' }}>{t('leaderboard.optInPromptBody')}</p>
              <Link to="/settings" className="btn btn-primary btn-sm">
                {t('leaderboard.openCommunitySettings')}
              </Link>
            </section>
          )}

          {board && !board.available ? (
            <section className="studio-panel" aria-live="polite">
              <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: 'var(--color-text)' }}>
                {t('leaderboard.needsMoreParticipants', { count: 10 })}
              </p>
              <Link to="/settings" className="btn btn-secondary btn-sm">
                {t('leaderboard.openCommunitySettings')}
              </Link>
            </section>
          ) : board && board.available ? (
            <>
              <Podium entries={board.entries || []} />

              {Array.isArray(board.entries) && board.entries.length > 0 && (
                <section className="studio-panel" aria-labelledby="leaderboard-rest-heading" style={{ marginBottom: '16px' }}>
                  <h2 id="leaderboard-rest-heading" className="section-title" style={{ marginBottom: '12px' }}>
                    {t('leaderboard.standingsTableTitle')}
                  </h2>
                  <LeaderboardTable entries={board.entries.length > 3 ? board.entries.slice(3) : board.entries} />
                </section>
              )}

              <p style={{ margin: '12px 0 0 0', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                {t('leaderboard.fairnessNote')}
              </p>
            </>
          ) : null}
        </div>
      )}

      {!loading && !error && activeTab === 'community' && (
        <div role="tabpanel">
          <CommunityStatsPanel stats={stats} />
          <CommunityChallengeCard challenge={challenge} onJoin={handleJoinChallenge} />
        </div>
      )}
    </div>
  );
}
