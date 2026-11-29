import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import SegmentedControl from '../components/common/SegmentedControl';
import BadgeMark from '../components/badges/BadgeMark';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import badgeService from '../api/badgeService';
import {
  AwardIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircleIcon
} from '../components/common/VayuIcons';
import '../styles/badges.css';

const PINNED_STORAGE_KEY = 'vayu_pinned_badge_code';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All badges' },
  { value: 'EARNED', label: 'Unlocked' },
  { value: 'LOCKED', label: 'In progress' }
];

const CATEGORY_FILTERS = [
  { value: 'ALL', label: 'All tracks' },
  { value: 'CONSISTENCY', label: 'Consistency' },
  { value: 'GOALS', label: 'Goal mastery' },
  { value: 'IMPACT', label: 'Carbon impact' }
];

const BADGE_METADATA = {
  FIRST_ACTIVITY: {
    track: 'CONSISTENCY',
    trackLabel: 'Consistency',
    order: 0,
    unit: 'activity',
    actionLabel: 'Log activity',
    actionPath: '/log-activity',
    steps: [
      'Log any transport, electricity, food, or shopping activity.',
      'Your First Activity badge unlocks immediately after your first entry is saved.'
    ]
  },
  STREAK_7_DAYS: {
    track: 'CONSISTENCY',
    trackLabel: 'Consistency',
    order: 1,
    unit: 'days',
    actionLabel: 'Log daily activity',
    actionPath: '/log-activity',
    steps: [
      'Log at least one activity every day for 7 consecutive days.',
      'Check your 28-day logging grid on the Analytics page to verify no missed days.',
      'Your badge unlocks automatically once your streak reaches 7 days.'
    ]
  },
  FIRST_GOAL_ACHIEVED: {
    track: 'GOALS',
    trackLabel: 'Goal mastery',
    order: 2,
    unit: 'goal',
    actionLabel: 'Manage reduction goals',
    actionPath: '/goals',
    steps: [
      'Start a 7 to 90 day carbon reduction goal on the Goals page.',
      'Keep your cumulative emissions within your total allowance through the end date.',
      'Complete the goal period under target to achieve your first milestone.'
    ]
  },
  REDUCTION_10_KG: {
    track: 'IMPACT',
    trackLabel: 'Carbon impact',
    order: 3,
    unit: 'kg CO2e saved',
    actionLabel: 'View AI recommendations',
    actionPath: '/recommendations',
    steps: [
      'Set an active reduction goal so Vayu can measure savings against your baseline.',
      'Swap high-emission travel or power activities for lower-carbon alternatives.',
      'Accumulate at least 10 kg CO2e saved below baseline across your goals.'
    ]
  },
  REDUCTION_25_KG: {
    track: 'IMPACT',
    trackLabel: 'Carbon impact',
    order: 4,
    unit: 'kg CO2e saved',
    actionLabel: 'Inspect footprint analytics',
    actionPath: '/analytics',
    steps: [
      'Maintain lower daily emissions across consecutive weeks under active goals.',
      'Use category filters on Analytics to spot and trim your top carbon driver.',
      'Reach 25 kg CO2e in cumulative verified savings below your historical baseline.'
    ]
  },
  REDUCTION_50_KG: {
    track: 'IMPACT',
    trackLabel: 'Carbon impact',
    order: 5,
    unit: 'kg CO2e saved',
    actionLabel: 'Explore reduction swaps',
    actionPath: '/recommendations',
    steps: [
      'Sustain consistent low-carbon habits across travel, electricity, food, and shopping.',
      'Follow personalized Gemini AI recommendations to accelerate reductions.',
      'Reach 50 kg CO2e in cumulative savings below your baseline.'
    ]
  }
};

function getBadgeMeta(code) {
  return BADGE_METADATA[code] || {
    track: 'IMPACT',
    trackLabel: 'Milestone',
    order: 99,
    unit: 'units',
    actionLabel: 'Log activity',
    actionPath: '/log-activity',
    steps: ['Log activities consistently and track your reduction goals to unlock this milestone.']
  };
}

function getProgressPct(badge) {
  if (badge.earned) return 100;
  const current = Number(badge.currentProgress || 0);
  const target = Number(badge.targetProgress || 0);
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, (current / target) * 100));
}

function getEcoRank(earnedCount, totalCount) {
  if (totalCount > 0 && earnedCount >= totalCount) return 'Vayu Guardian';
  if (earnedCount >= 4) return 'Climate Champion';
  if (earnedCount >= 3) return 'Impact Reducer';
  if (earnedCount >= 2) return 'Carbon Navigator';
  if (earnedCount >= 1) return 'Steady Steward';
  return 'Seedling Tracker';
}

function formatProgressText(badge) {
  const meta = getBadgeMeta(badge.code);
  const cur = Number(badge.currentProgress || 0);
  const target = Number(badge.targetProgress || 0);
  if (meta.unit === 'days' || meta.unit === 'goal' || meta.unit === 'activity') {
    return `${Math.round(cur)} / ${Math.round(target)} ${meta.unit}`;
  }
  return `${cur.toFixed(1)} / ${target.toFixed(1)} ${meta.unit}`;
}

export default function BadgesPage() {
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [trackFilter, setTrackFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('TIER');
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');

  const [pinnedCode, setPinnedCode] = useState(() => {
    try {
      return localStorage.getItem(PINNED_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    document.title = 'Badges | Vayu';
    loadBadges(false);
  }, []);

  async function loadBadges(isRefresh) {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const res = await badgeService.getBadges();
      setBadges(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.message || 'Failed to load badges. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleTogglePin(e, code) {
    e.stopPropagation();
    const next = pinnedCode === code ? '' : code;
    setPinnedCode(next);
    try {
      if (next) {
        localStorage.setItem(PINNED_STORAGE_KEY, next);
      } else {
        localStorage.removeItem(PINNED_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }

  async function handleCopyMilestone(badge) {
    const text = badge.earned
      ? `Vayu Carbon Ledger Milestone Unlocked: ${badge.name} (${badge.description})`
      : `Vayu Carbon Ledger Milestone In Progress: ${badge.name} (${getProgressPct(badge).toFixed(0)}% complete)`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedCode(badge.code);
        setTimeout(() => setCopiedCode(''), 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  }

  const totalCount = badges.length;
  const earnedCount = badges.filter((b) => b.earned).length;
  const overallPct = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0;
  const ecoRank = getEcoRank(earnedCount, totalCount);

  // Closest locked badge OR pinned badge for hero spotlight
  const spotlightBadge = useMemo(() => {
    if (badges.length === 0) return null;
    if (pinnedCode) {
      const pinned = badges.find((b) => b.code === pinnedCode);
      if (pinned) return pinned;
    }
    const locked = badges.filter((b) => !b.earned);
    if (locked.length === 0) return badges[0];
    return [...locked].sort((a, b) => getProgressPct(b) - getProgressPct(a))[0];
  }, [badges, pinnedCode]);

  // Filtered and sorted badges
  const displayedBadges = useMemo(() => {
    let list = [...badges];
    if (statusFilter === 'EARNED') {
      list = list.filter((b) => b.earned);
    } else if (statusFilter === 'LOCKED') {
      list = list.filter((b) => !b.earned);
    }
    if (trackFilter !== 'ALL') {
      list = list.filter((b) => getBadgeMeta(b.code).track === trackFilter);
    }

    list.sort((a, b) => {
      // Always keep pinned badge first when viewing all
      if (pinnedCode && a.code === pinnedCode) return -1;
      if (pinnedCode && b.code === pinnedCode) return 1;

      if (sortBy === 'CLOSEST') {
        if (a.earned !== b.earned) return a.earned ? 1 : -1;
        return getProgressPct(b) - getProgressPct(a);
      }
      if (sortBy === 'UNLOCKED') {
        if (a.earned !== b.earned) return a.earned ? -1 : 1;
        return getBadgeMeta(a.code).order - getBadgeMeta(b.code).order;
      }
      return getBadgeMeta(a.code).order - getBadgeMeta(b.code).order;
    });
    return list;
  }, [badges, statusFilter, trackFilter, sortBy, pinnedCode]);

  const journeyBadges = useMemo(() => {
    return [...badges].sort((a, b) => getBadgeMeta(a.code).order - getBadgeMeta(b.code).order);
  }, [badges]);

  const heroRingRadius = 46;
  const heroRingCircumference = 2 * Math.PI * heroRingRadius;
  const heroRingOffset = heroRingCircumference * (1 - overallPct / 100);

  return (
    <div className="page-container">
      <PageHeader
        title="Milestone Badges"
        description="Track every consistency, goal mastery, and carbon reduction milestone. Click any badge to inspect progress and unlock steps."
      >
        <Button
          variant="secondary"
          onClick={() => loadBadges(true)}
          disabled={loading || refreshing}
        >
          {refreshing ? 'Refreshing...' : 'Refresh progress'}
        </Button>
      </PageHeader>

      {loading && <Spinner label="Loading milestone vault..." />}

      {error && !loading && (
        <div style={{ marginBottom: '24px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button variant="secondary" onClick={() => loadBadges(false)}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Vault Overview Hero */}
          <section className="badges-vault-hero" aria-label="Badge collection summary">
            <div className="badges-hero-ring-wrap">
              <svg className="badges-hero-ring-svg" width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
                <circle className="badges-hero-ring-track" cx="56" cy="56" r={heroRingRadius} />
                <circle
                  className="badges-hero-ring-fill"
                  cx="56"
                  cy="56"
                  r={heroRingRadius}
                  strokeDasharray={heroRingCircumference}
                  strokeDashoffset={heroRingOffset}
                />
              </svg>
              <div className="badges-hero-ring-center">
                <span className="badges-hero-ring-count">
                  {earnedCount}/{totalCount}
                </span>
                <span className="badges-hero-ring-sub">{overallPct}%</span>
              </div>
            </div>

            <div className="badges-hero-copy">
              <span className="badges-rank-tag">
                <ShieldCheckIcon size={13} />
                <span>Rank: {ecoRank}</span>
              </span>
              <h2 className="badges-hero-title">
                {earnedCount === totalCount && totalCount > 0
                  ? 'All platform milestones unlocked'
                  : earnedCount === 0
                    ? 'Start building your sustainability collection'
                    : `${earnedCount} ${earnedCount === 1 ? 'milestone' : 'milestones'} achieved`}
              </h2>
              <p className="badges-hero-desc">
                Every logged day, completed reduction goal, and verified kg CO2e saved automatically advances your badges. Pin a target badge below to keep it in focus.
              </p>
            </div>

            {spotlightBadge && (
              <div className="badges-hero-spotlight">
                <span className="badges-spotlight-label">
                  {pinnedCode === spotlightBadge.code
                    ? 'Pinned focus badge'
                    : spotlightBadge.earned
                      ? 'Latest achievement'
                      : 'Closest to unlock'}
                </span>
                <span className="badges-spotlight-name">{spotlightBadge.name}</span>
                <span className="badges-spotlight-meta">
                  {spotlightBadge.earned
                    ? `Unlocked on ${spotlightBadge.earnedAt ? new Date(spotlightBadge.earnedAt).toLocaleDateString() : 'record'}`
                    : `${formatProgressText(spotlightBadge)} (${getProgressPct(spotlightBadge).toFixed(0)}%)`}
                </span>
                <Link
                  to={getBadgeMeta(spotlightBadge.code).actionPath}
                  className="badges-spotlight-action"
                >
                  <span>{getBadgeMeta(spotlightBadge.code).actionLabel}</span>
                  <ArrowRightIcon size={13} />
                </Link>
              </div>
            )}
          </section>

          {/* Interactive Filter & Sort Toolbar */}
          <section className="studio-panel badges-toolbar" aria-label="Filter and sort badges">
            <div className="badges-toolbar-group">
              <SegmentedControl
                options={STATUS_FILTERS}
                value={statusFilter}
                onChange={setStatusFilter}
                ariaLabel="Filter badges by status"
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    className={`badges-category-btn ${trackFilter === cat.value ? 'active' : ''}`}
                    onClick={() => setTrackFilter(cat.value)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="badges-toolbar-group">
              <label htmlFor="badges-sort-select" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                Sort:
              </label>
              <select
                id="badges-sort-select"
                className="form-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ height: '34px', padding: '0 28px 0 10px', fontSize: '12.5px' }}
              >
                <option value="TIER">Milestone order</option>
                <option value="CLOSEST">Closest to unlock</option>
                <option value="UNLOCKED">Unlocked first</option>
              </select>
            </div>
          </section>

          {/* Interactive Badges Grid */}
          {displayedBadges.length === 0 ? (
            <section className="studio-panel" style={{ padding: '32px 24px', textAlign: 'center', marginBottom: '28px' }}>
              <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: 'var(--color-text-muted)' }}>
                No badges match the current filter selection.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setStatusFilter('ALL');
                  setTrackFilter('ALL');
                }}
              >
                Show all badges
              </Button>
            </section>
          ) : (
            <div className="badges-grid">
              {displayedBadges.map((badge) => {
                const meta = getBadgeMeta(badge.code);
                const pct = getProgressPct(badge);
                const isPinned = pinnedCode === badge.code;
                const ringR = 34;
                const ringC = 2 * Math.PI * ringR;
                const ringOffset = ringC * (1 - pct / 100);

                return (
                  <div
                    key={badge.id || badge.code}
                    role="button"
                    tabIndex={0}
                    className={`badge-vault-card ${badge.earned ? 'earned' : ''} ${isPinned ? 'pinned' : ''}`}
                    onClick={() => setSelectedBadge(badge)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedBadge(badge);
                      }
                    }}
                    aria-label={`Inspect ${badge.name} badge`}
                  >
                    <div>
                      <div className="badge-card-top">
                        <div className="badge-card-tags">
                          <span className="badge-tier-pill">{meta.trackLabel}</span>
                          <span className={`badge-status-tag ${badge.earned ? 'unlocked' : 'locked'}`}>
                            {badge.earned ? 'Unlocked' : `${pct.toFixed(0)}% complete`}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`badge-pin-btn ${isPinned ? 'active' : ''}`}
                          onClick={(e) => handleTogglePin(e, badge.code)}
                          aria-pressed={isPinned}
                        >
                          {isPinned ? 'Pinned' : 'Pin'}
                        </button>
                      </div>

                      <div className="badge-card-body" style={{ marginTop: '14px' }}>
                        <div className="badge-emblem-ring">
                          <svg className="badge-emblem-ring-svg" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
                            <circle
                              cx="38"
                              cy="38"
                              r={ringR}
                              fill="none"
                              stroke="#E2E8F0"
                              strokeWidth="4"
                            />
                            <circle
                              cx="38"
                              cy="38"
                              r={ringR}
                              fill="none"
                              stroke={badge.earned ? '#166534' : '#2E6B56'}
                              strokeWidth="4"
                              strokeDasharray={ringC}
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <BadgeMark code={badge.code} earned={badge.earned} size={46} />
                        </div>

                        <div className="badge-card-text">
                          <h3 className="badge-card-title">{badge.name}</h3>
                          <p className="badge-card-desc">{badge.description}</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="badge-card-progress">
                        <div className="badge-progress-row">
                          <span>{formatProgressText(badge)}</span>
                          <strong>{pct.toFixed(0)}%</strong>
                        </div>
                        <div className="badge-progress-bar-bg">
                          <div
                            className={`badge-progress-bar-fill ${badge.earned ? 'earned' : ''}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="badge-card-footer" style={{ marginTop: '12px' }}>
                        <span>
                          {badge.earned && badge.earnedAt
                            ? `Earned ${new Date(badge.earnedAt).toLocaleDateString()}`
                            : 'Click for unlock guide'}
                        </span>
                        <span className="badge-inspect-hint">Inspect &rarr;</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Interactive Milestone Progression Path */}
          {journeyBadges.length > 0 && (
            <section className="studio-panel badges-journey-panel" aria-labelledby="journey-heading">
              <div className="section-header" style={{ marginBottom: '8px' }}>
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <AwardIcon size={16} />
                  </span>
                  <div>
                    <h2 id="journey-heading" className="section-title">
                      Milestone progression path
                    </h2>
                    <p className="section-note">
                      Select any stage on your sustainability journey to inspect requirements and next steps.
                    </p>
                  </div>
                </div>
              </div>

              <div className="badges-journey-track">
                {journeyBadges.map((b, idx) => {
                  const pct = getProgressPct(b);
                  return (
                    <button
                      key={b.code}
                      type="button"
                      className={`badges-journey-node ${b.earned ? 'earned' : ''}`}
                      onClick={() => setSelectedBadge(b)}
                    >
                      <span className="badges-journey-step">Stage {idx + 1}</span>
                      <BadgeMark code={b.code} earned={b.earned} size={42} />
                      <span className="badges-journey-name">{b.name}</span>
                      <span className="badges-journey-pct">
                        {b.earned ? 'Unlocked' : `${pct.toFixed(0)}%`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Interactive Badge Detail Modal */}
          {selectedBadge && (() => {
            const meta = getBadgeMeta(selectedBadge.code);
            const pct = getProgressPct(selectedBadge);
            const cur = Number(selectedBadge.currentProgress || 0);
            const target = Number(selectedBadge.targetProgress || 0);
            const remaining = Math.max(0, target - cur);
            const isPinned = pinnedCode === selectedBadge.code;

            return (
              <Modal
                title={selectedBadge.name}
                isOpen={Boolean(selectedBadge)}
                onClose={() => setSelectedBadge(null)}
              >
                <div className="badge-modal-body">
                  <div className="badge-modal-showcase">
                    <BadgeMark code={selectedBadge.code} earned={selectedBadge.earned} size={76} />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: '6px', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span className="badge-tier-pill">{meta.trackLabel}</span>
                        <span className={`badge-status-tag ${selectedBadge.earned ? 'unlocked' : 'locked'}`}>
                          {selectedBadge.earned ? 'Unlocked' : `${pct.toFixed(0)}% complete`}
                        </span>
                      </div>
                      <p style={{ margin: '0 0 6px 0', fontSize: '13.5px', color: 'var(--color-text)', lineHeight: '1.45' }}>
                        {selectedBadge.description}
                      </p>
                      <div style={{ fontSize: '12.5px', color: 'var(--color-green-800)', fontWeight: 600 }}>
                        {selectedBadge.earned
                          ? `Earned on ${selectedBadge.earnedAt ? new Date(selectedBadge.earnedAt).toLocaleDateString() : 'record'}`
                          : `Remaining: ${meta.unit === 'days' || meta.unit === 'goal' ? Math.ceil(remaining) : remaining.toFixed(1)} ${meta.unit}`}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="badge-progress-row" style={{ marginBottom: '6px' }}>
                      <span>Current progress: <strong>{formatProgressText(selectedBadge)}</strong></span>
                      <strong>{pct.toFixed(0)}%</strong>
                    </div>
                    <div className="badge-progress-bar-bg">
                      <div
                        className={`badge-progress-bar-fill ${selectedBadge.earned ? 'earned' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <h4 style={{ margin: '0 0 8px 0', fontSize: '13.5px', fontWeight: 700, color: 'var(--color-text)' }}>
                      How to unlock this milestone
                    </h4>
                    <ol className="badge-modal-steps">
                      {meta.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="badge-modal-actions">
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Button
                        variant="secondary"
                        onClick={(e) => handleTogglePin(e, selectedBadge.code)}
                      >
                        {isPinned ? 'Unpin from spotlight' : 'Pin as focus'}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => handleCopyMilestone(selectedBadge)}
                      >
                        {copiedCode === selectedBadge.code ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <CheckCircleIcon size={14} />
                            <span>Copied</span>
                          </span>
                        ) : (
                          'Copy summary'
                        )}
                      </Button>
                    </div>
                    <Link
                      to={meta.actionPath}
                      className="btn btn-primary"
                      onClick={() => setSelectedBadge(null)}
                    >
                      <span>{meta.actionLabel}</span>
                    </Link>
                  </div>
                </div>
              </Modal>
            );
          })()}
        </>
      )}
    </div>
  );
}
