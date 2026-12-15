import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axiosInstance';
import badgeService from '../api/badgeService';
import offsetService from '../api/offsetService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import EcoWorldScene from '../components/three/EcoWorldScene';

export default function EcoWorldPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [stats, setStats] = useState({
    ecoDays: 1,
    earnedBadges: 0,
    treesPlanted: 0,
    smogClearedPct: 15
  });

  useEffect(() => {
    document.title = '3D Personal Eco-World | Vayu';
    let active = true;
    setLoading(true);
    Promise.allSettled([
      api.get('/analytics/streak').then((r) => r.data),
      badgeService.getBadges(),
      offsetService.getSummary()
    ])
      .then(([streakRes, badgesRes, offsetRes]) => {
        if (!active) return;
        const streakData = streakRes.status === 'fulfilled' ? streakRes.value : {};
        const badgesList = badgesRes.status === 'fulfilled' && Array.isArray(badgesRes.value) ? badgesRes.value : [];
        const offsetData = offsetRes.status === 'fulfilled' ? offsetRes.value : {};

        const ecoDays = Math.max(1, Number(streakData?.totalActiveDays || streakData?.currentStreak || 1));
        const earnedBadges = badgesList.filter((b) => b.earned).length;
        const treesPlanted = Number(offsetData?.totalTreesPlanted || 0);
        const smogClearedPct = Math.min(100, Math.round(ecoDays * 4 + earnedBadges * 10 + treesPlanted * 8));

        setStats({ ecoDays, earnedBadges, treesPlanted, smogClearedPct });
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not load Eco-World stats.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="page-container">
      <PageHeader
        title="Personal 3D Eco-World"
        description="Every eco-friendly day grows trees, every earned badge adds a clean wind turbine, and consistent action clears the island haze."
      />

      {error && <Alert variant="warning">{error}</Alert>}

      <div className="kpi-grid" style={{ marginBottom: '16px' }}>
        <div className="kpi-card">
          <div className="kpi-label">Trees Grown</div>
          <div className="kpi-value">{Math.min(36, stats.ecoDays + stats.treesPlanted * 2)}</div>
          <div className="kpi-meta">From {stats.ecoDays} active days + {stats.treesPlanted} planted</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Wind Turbines</div>
          <div className="kpi-value">{Math.min(10, stats.earnedBadges)}</div>
          <div className="kpi-meta">{stats.earnedBadges} earned sustainability badges</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Island Haze Cleared</div>
          <div className="kpi-value">{stats.smogClearedPct}%</div>
          <div className="kpi-meta">{stats.smogClearedPct >= 25 ? 'Solar Array unlocked' : 'Reach 25% to unlock Solar'}</div>
        </div>
      </div>

      {selected && (
        <Alert variant="info" style={{ marginBottom: '14px' }}>
          <strong>{selected.label}:</strong> {selected.detail}
        </Alert>
      )}

      {loading ? (
        <Spinner label="Growing your 3D Eco-World..." />
      ) : (
        <EcoWorldScene
          ecoDays={stats.ecoDays}
          earnedBadges={stats.earnedBadges}
          treesPlanted={stats.treesPlanted}
          smogClearedPct={stats.smogClearedPct}
          onSelectItem={setSelected}
        />
      )}

      <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
        <Link to="/log-activity" className="btn btn-primary btn-sm">Log Eco Action</Link>
        <Link to="/offsets" className="btn btn-secondary btn-sm">Plant Verified Trees</Link>
        <Link to="/trophies" className="btn btn-secondary btn-sm">View 3D Trophy Room</Link>
      </div>
    </div>
  );
}
