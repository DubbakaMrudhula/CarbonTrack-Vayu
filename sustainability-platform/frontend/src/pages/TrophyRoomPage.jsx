import React, { useEffect, useState, useMemo, Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import BadgeMark from '../components/badges/BadgeMark';
import StudioEffectsToggle from '../components/three/StudioEffectsToggle';
import useQualityTier from '../components/three/useQualityTier';
import badgeService from '../api/badgeService';
import { formatDate, formatNumber } from '../utils/formatters';
import '../styles/fun.css';

const TrophyStage = lazy(() => import('../components/trophy/TrophyStage'));

function readSeenCodes(userId) {
  if (!userId) return [];
  try {
    const raw = window.localStorage.getItem(`vayu.trophies.seen.${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSeenCodes(userId, codes) {
  if (!userId) return;
  try {
    window.localStorage.setItem(`vayu.trophies.seen.${userId}`, JSON.stringify(Array.from(new Set(codes))));
  } catch {
    // Ignore storage limits
  }
}

export default function TrophyRoomPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { tier, prefersReducedMotion, reducedEffects, webglAvailable } = useQualityTier();

  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCode, setSelectedCode] = useState(null);
  const [paused, setPaused] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [newCodesOnVisit, setNewCodesOnVisit] = useState([]);

  useEffect(() => {
    document.title = `${t('trophies.pageTitle')} | Vayu`;
  }, [t]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    badgeService.getBadges()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : [];
        setBadges(list);

        if (user?.id) {
          const seen = new Set(readSeenCodes(user.id));
          const earnedNow = list.filter((b) => b.earned).map((b) => b.code);
          const unseen = earnedNow.filter((code) => !seen.has(code));
          setNewCodesOnVisit(unseen);
          if (earnedNow.length > 0) {
            writeSeenCodes(user.id, [...seen, ...earnedNow]);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || t('errors.generic'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, t]);

  const displayedBadges = useMemo(() => badges.slice(0, 12), [badges]);
  const selectedBadge = useMemo(
    () => displayedBadges.find((b) => b.code === selectedCode) || null,
    [displayedBadges, selectedCode]
  );

  const canRender3D = webglAvailable && tier !== 'off' && !contextLost;
  const motionDisabled = prefersReducedMotion || reducedEffects;

  return (
    <div className="page-container">
      <PageHeader
        eyebrow={t('trophies.eyebrow')}
        title={t('trophies.pageTitle')}
        subtitle={t('trophies.subtitle')}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <StudioEffectsToggle />
          {canRender3D && !motionDisabled && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
            >
              {paused ? t('trophies.resumeRotation') : t('trophies.pauseRotation')}
            </Button>
          )}
          <Link to="/badges" className="btn btn-secondary">
            {t('trophies.allMilestonesLink')}
          </Link>
        </div>
      </PageHeader>

      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : displayedBadges.length === 0 ? (
        <div className="studio-panel" style={{ padding: '24px' }}>
          <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>{t('trophies.empty')}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="fun-surface">
            {canRender3D ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <Suspense fallback={<Spinner label={t('common.loading')} />}>
                  <TrophyStage
                    badges={displayedBadges}
                    tier={tier}
                    reducedMotion={motionDisabled}
                    selectedCode={selectedCode}
                    onSelectBadge={setSelectedCode}
                    newlyEarnedCodes={newCodesOnVisit}
                    paused={paused}
                    onContextLost={() => setContextLost(true)}
                    onContextRestored={() => setContextLost(false)}
                    ariaLabel={t('trophies.stageAria')}
                  />
                </Suspense>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                  <span>{t('trophies.controlsHint')}</span>
                  {selectedBadge && (
                    <Button type="button" variant="secondary" onClick={() => setSelectedCode(null)}>
                      {t('trophies.backToShelf')}
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div>
                {contextLost && (
                  <Alert variant="warning">{t('trophies.contextLostNotice')}</Alert>
                )}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                    gap: '12px'
                  }}
                >
                  {displayedBadges.map((b) => {
                    const isNew = newCodesOnVisit.includes(b.code);
                    const active = selectedCode === b.code;
                    return (
                      <button
                        key={b.code}
                        type="button"
                        onClick={() => setSelectedCode(active ? null : b.code)}
                        aria-pressed={active}
                        style={{
                          padding: '14px 12px',
                          borderRadius: '10px',
                          border: `2px solid ${active ? '#15803D' : '#C7DBD0'}`,
                          backgroundColor: b.earned ? '#FFFFFF' : '#F3F6F4',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px',
                          textAlign: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <BadgeMark code={b.code} earned={Boolean(b.earned)} size={52} />
                        <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-text)' }}>
                          {b.name}
                        </span>
                        {isNew && (
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: '4px',
                              backgroundColor: '#F2C14E',
                              color: '#142924'
                            }}
                          >
                            {t('trophies.newLabel')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            aria-live="polite"
            className="studio-panel"
            style={{ padding: '16px 20px' }}
          >
            {selectedBadge ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '17px' }}>{selectedBadge.name}</h2>
                    {newCodesOnVisit.includes(selectedBadge.code) && (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          backgroundColor: '#F2C14E',
                          color: '#142924'
                        }}
                      >
                        {t('trophies.newLabel')}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '4px 0 0 0', fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
                    {selectedBadge.description}
                  </p>
                  <div style={{ marginTop: '6px', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                    {selectedBadge.earned ? (
                      <span>
                        {t('trophies.earnedStatus')}
                        {selectedBadge.earnedAt ? ` | ${formatDate(selectedBadge.earnedAt.slice(0, 10))}` : ''}
                      </span>
                    ) : (
                      <span>
                        {t('trophies.lockedStatus', {
                          current: formatNumber(selectedBadge.currentProgress ?? 0, 0),
                          target: formatNumber(selectedBadge.targetProgress ?? selectedBadge.criteriaValue ?? 1, 0)
                        })}
                      </span>
                    )}
                  </div>
                </div>
                {canRender3D && (
                  <Button type="button" variant="secondary" onClick={() => setSelectedCode(null)}>
                    {t('trophies.backToShelf')}
                  </Button>
                )}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
                {t('trophies.selectPrompt')}
              </p>
            )}
          </div>

          <div
            role="list"
            aria-label={t('trophies.badgeListAria')}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: '10px'
            }}
          >
            {displayedBadges.map((b) => {
              const isNew = newCodesOnVisit.includes(b.code);
              const isSelected = selectedCode === b.code;
              return (
                <button
                  key={b.code}
                  type="button"
                  role="listitem"
                  onClick={() => setSelectedCode(isSelected ? null : b.code)}
                  aria-pressed={isSelected}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '4px',
                    border: `1px solid ${isSelected ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    backgroundColor: isSelected ? 'var(--color-green-50)' : 'var(--color-surface)',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>{b.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      {b.earned ? t('trophies.earnedShort') : t('trophies.lockedShort')}
                    </div>
                  </div>
                  {isNew && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '4px',
                        backgroundColor: '#F2C14E',
                        color: '#142924',
                        flexShrink: 0
                      }}
                    >
                      {t('trophies.newLabel')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
