import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';
import { drawShareCard, exportShareCardPng, exportShareCardWebm } from './shareCardCanvas';
import { formatDate, formatNumber, getLocalizedDisplayName } from '../../utils/formatters';
import '../../styles/fun.css';

function renderSlideVisual(slide, data, t) {
  if (!slide || !data) return null;

  switch (slide.id) {
    case 'intro': {
      const daysLogged = Math.max(0, Number(data.daysLogged || 0));
      const daysInPeriod = Math.max(1, Number(data.daysInPeriod || 30));
      const ratio = Math.min(1, daysLogged / daysInPeriod);
      const radius = 52;
      const circ = 2 * Math.PI * radius;
      const offset = circ * (1 - ratio);
      const pct = Math.round(ratio * 100);

      return (
        <div className="wrapped-visual-card">
          <svg viewBox="0 0 140 140" className="wrapped-ring-svg" aria-hidden="true">
            <circle cx="70" cy="70" r={radius} className="wrapped-ring-track" />
            <circle
              cx="70"
              cy="70"
              r={radius}
              className="wrapped-ring-progress"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              transform="rotate(-90 70 70)"
            />
            <text x="70" y="68" textAnchor="middle" className="wrapped-ring-value">{pct}%</text>
            <text x="70" y="88" textAnchor="middle" className="wrapped-ring-sub">
              {formatNumber(daysLogged, 0)} / {formatNumber(daysInPeriod, 0)}
            </text>
          </svg>
          <div className="wrapped-visual-caption">
            <strong>{formatNumber(data.activityCount || 0, 0)}</strong>
            <span>{t('wrapped.visualEntriesLogged', 'Logged entries')}</span>
          </div>
        </div>
      );
    }

    case 'total': {
      const avgPerDay = data.daysLogged > 0 ? Number(data.totalKg || 0) / Number(data.daysLogged) : 0;
      return (
        <div className="wrapped-visual-card">
          <div className="wrapped-big-stat">
            <span className="wrapped-big-number">{formatNumber(data.totalKg, 2)}</span>
            <span className="wrapped-big-unit">kg CO2e</span>
          </div>
          <div className="wrapped-mini-metrics">
            <div className="wrapped-mini-tile">
              <span>{t('wrapped.visualActiveDays', 'Active days')}</span>
              <strong>{formatNumber(data.daysLogged || 0, 0)}</strong>
            </div>
            <div className="wrapped-mini-tile">
              <span>{t('wrapped.visualDailyAvg', 'Per logged day')}</span>
              <strong>{formatNumber(avgPerDay, 2)} kg</strong>
            </div>
          </div>
        </div>
      );
    }

    case 'topMode': {
      const sharePct = Math.max(0, Math.min(100, Number(data.topModeGroup?.sharePct || 0)));
      const radius = 50;
      const circ = 2 * Math.PI * radius;
      const offset = circ * (1 - sharePct / 100);
      return (
        <div className="wrapped-visual-card">
          <svg viewBox="0 0 132 132" className="wrapped-ring-svg" aria-hidden="true">
            <circle cx="66" cy="66" r={radius} className="wrapped-ring-track" />
            <circle
              cx="66"
              cy="66"
              r={radius}
              className="wrapped-ring-progress wrapped-ring-sun"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              transform="rotate(-90 66 66)"
            />
            <text x="66" y="72" textAnchor="middle" className="wrapped-ring-value">{formatNumber(sharePct, 0)}%</text>
          </svg>
          {data.topModeGroup && (
            <div className="wrapped-visual-caption">
              <strong>{formatNumber(data.topModeGroup.kg, 2)} kg</strong>
              <span>{data.topModeGroup.name}</span>
            </div>
          )}
        </div>
      );
    }

    case 'bestDay': {
      const lowKg = Number(data.lowestDay?.totalKg || 0);
      const highKg = Number(data.highestDay?.totalKg || 0);
      const maxVal = Math.max(lowKg, highKg, 0.01);
      const lowPct = Math.max(10, Math.round((lowKg / maxVal) * 100));
      const highPct = Math.max(10, Math.round((highKg / maxVal) * 100));
      return (
        <div className="wrapped-visual-card wrapped-contrast-card">
          {data.lowestDay && (
            <div className="wrapped-bar-item">
              <div className="wrapped-bar-head">
                <span>{formatDate(data.lowestDay.date)}</span>
                <strong>{formatNumber(lowKg, 2)} kg</strong>
              </div>
              <div className="wrapped-bar-track">
                <div className="wrapped-bar-fill wrapped-bar-low" style={{ width: `${lowPct}%` }} />
              </div>
            </div>
          )}
          {data.highestDay && (
            <div className="wrapped-bar-item">
              <div className="wrapped-bar-head">
                <span>{formatDate(data.highestDay.date)}</span>
                <strong>{formatNumber(highKg, 2)} kg</strong>
              </div>
              <div className="wrapped-bar-track">
                <div className="wrapped-bar-fill wrapped-bar-high" style={{ width: `${highPct}%` }} />
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'streak': {
      return (
        <div className="wrapped-visual-card">
          <svg viewBox="0 0 120 120" className="wrapped-emblem-svg" aria-hidden="true">
            <circle cx="60" cy="60" r="34" fill="rgba(242, 193, 78, 0.18)" stroke="#F2C14E" strokeWidth="2.5" />
            <circle cx="60" cy="60" r="22" fill="#F2C14E" />
            <text x="60" y="66" textAnchor="middle" fill="#0B2E22" fontSize="18" fontWeight="800">
              {formatNumber(data.longestStreak, 0)}
            </text>
          </svg>
          <div className="wrapped-visual-caption">
            <strong>{formatNumber(data.longestStreak, 0)} {t('wrapped.shareCard.daysUnit')}</strong>
            <span>{t('wrapped.shareCard.streakLabel')}</span>
          </div>
        </div>
      );
    }

    case 'milestones': {
      return (
        <div className="wrapped-visual-card">
          <div className="wrapped-milestone-grid">
            <div className="wrapped-mini-tile">
              <span>{t('nav.goals')}</span>
              <strong>{formatNumber(data.goalsCompleted || 0, 0)}</strong>
            </div>
            <div className="wrapped-mini-tile">
              <span>{t('nav.challenges')}</span>
              <strong>{formatNumber(data.challengesCompleted || 0, 0)}</strong>
            </div>
            <div className="wrapped-mini-tile">
              <span>{t('nav.badges')}</span>
              <strong>{formatNumber((data.badgesEarned || []).length, 0)}</strong>
            </div>
          </div>
        </div>
      );
    }

    case 'persona': {
      return (
        <div className="wrapped-visual-card">
          <svg viewBox="0 0 120 120" className="wrapped-emblem-svg" aria-hidden="true">
            <rect x="18" y="18" width="84" height="84" rx="22" fill="rgba(52, 211, 153, 0.14)" stroke="#6EE7B7" strokeWidth="2" />
            <path
              d="M60 34C76 38 84 52 80 68C76 80 64 86 50 84C42 74 42 54 60 34Z"
              fill="#34D399"
              opacity="0.9"
            />
            <path d="M52 82C56 68 62 56 68 46" stroke="#0B2E22" strokeWidth="3" strokeLinecap="round" fill="none" />
          </svg>
          <div className="wrapped-visual-caption">
            <strong>{data.persona ? t(`personas.${data.persona.code}.title`, data.persona.code) : ''}</strong>
            <span>{data.value}</span>
          </div>
        </div>
      );
    }

    default: {
      return (
        <div className="wrapped-visual-card">
          <div className="wrapped-mini-metrics">
            <div className="wrapped-mini-tile">
              <span>{t('wrapped.shareCard.totalLabel')}</span>
              <strong>{formatNumber(data.totalKg, 2)} kg</strong>
            </div>
            <div className="wrapped-mini-tile">
              <span>{t('wrapped.shareCard.topModeLabel')}</span>
              <strong>{data.topModeGroup?.name || t('wrapped.shareCard.none')}</strong>
            </div>
            <div className="wrapped-mini-tile">
              <span>{t('wrapped.shareCard.streakLabel')}</span>
              <strong>{formatNumber(data.longestStreak || 0, 0)} {t('wrapped.shareCard.daysUnit')}</strong>
            </div>
          </div>
        </div>
      );
    }
  }
}

export default function WrappedStory({ data, userFirstName }) {
  const { t, i18n } = useTranslation();
  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [includeName, setIncludeName] = useState(false);
  const canvasRef = useRef(null);

  const slides = useMemo(() => {
    if (!data || !data.available) return [];
    const list = [];

    list.push({
      id: 'intro',
      tag: t('wrapped.monthOption'),
      title: t('wrapped.slides.introTitle', { value: data.value }),
      body: t('wrapped.slides.introBody', {
        daysLogged: formatNumber(data.daysLogged, 0),
        daysInPeriod: formatNumber(data.daysInPeriod, 0),
        count: formatNumber(data.activityCount, 0)
      })
    });

    list.push({
      id: 'total',
      tag: t('wrapped.shareCard.totalLabel'),
      title: t('wrapped.slides.totalTitle', { kg: formatNumber(data.totalKg, 2) }),
      body: t('wrapped.slides.totalBody', { count: formatNumber(data.activityCount, 0) }),
      extra: data.equivalentKmPetrolCar
        ? t('wrapped.slides.equivalentPetrol', {
            km: formatNumber(data.equivalentKmPetrolCar.km, 1),
            factor: formatNumber(data.equivalentKmPetrolCar.factorKgPerKm, 5),
            source: [data.equivalentKmPetrolCar.sourceName, data.equivalentKmPetrolCar.sourceYear].filter(Boolean).join(' ')
          })
        : null,
      change: data.changeVsPreviousPct !== null && data.changeVsPreviousPct !== undefined
        ? t('wrapped.slides.changePrevious', { pct: `${data.changeVsPreviousPct > 0 ? '+' : ''}${formatNumber(data.changeVsPreviousPct, 1)}` })
        : null
    });

    if (data.topModeGroup || data.topType) {
      const topTypeName = data.topType
        ? getLocalizedDisplayName(
            { displayName: data.topType.displayName, displayNameHi: data.topType.displayNameHi, displayNameTe: data.topType.displayNameTe, activityType: data.topType.activityType },
            i18n.language
          )
        : '';
      list.push({
        id: 'topMode',
        tag: t('wrapped.shareCard.topModeLabel'),
        title: t('wrapped.slides.topModeTitle', { group: data.topModeGroup?.name || topTypeName }),
        body: data.topModeGroup
          ? t('wrapped.slides.topModeBody', {
              kg: formatNumber(data.topModeGroup.kg, 2),
              share: formatNumber(data.topModeGroup.sharePct, 1)
            })
          : '',
        extra: data.topType
          ? t('wrapped.slides.topTypeLine', {
              name: topTypeName,
              kg: formatNumber(data.topType.kg, 2)
            })
          : null
      });
    }

    if (data.lowestDay || data.highestDay) {
      list.push({
        id: 'bestDay',
        tag: t('wrapped.slides.daysTitle'),
        title: t('wrapped.slides.daysTitle'),
        body: data.lowestDay
          ? t('wrapped.slides.lowestDayLine', {
              date: formatDate(data.lowestDay.date),
              kg: formatNumber(data.lowestDay.totalKg, 2)
            })
          : '',
        extra: data.highestDay
          ? t('wrapped.slides.highestDayLine', {
              date: formatDate(data.highestDay.date),
              kg: formatNumber(data.highestDay.totalKg, 2)
            })
          : null
      });
    }

    if (data.longestStreak > 0) {
      list.push({
        id: 'streak',
        tag: t('wrapped.shareCard.streakLabel'),
        title: t('wrapped.slides.streakTitle', { days: formatNumber(data.longestStreak, 0) }),
        body: t('wrapped.slides.streakBody', { days: formatNumber(data.longestStreak, 0) })
      });
    }

    if ((data.goalsCompleted || 0) > 0 || (data.challengesCompleted || 0) > 0 || (data.badgesEarned || []).length > 0) {
      list.push({
        id: 'milestones',
        tag: t('nav.badges'),
        title: t('wrapped.slides.milestonesTitle'),
        body: t('wrapped.slides.milestonesBody', {
          goals: formatNumber(data.goalsCompleted || 0, 0),
          challenges: formatNumber(data.challengesCompleted || 0, 0),
          badges: formatNumber((data.badgesEarned || []).length, 0)
        }),
        extra: (data.badgesEarned || []).length > 0
          ? data.badgesEarned.map((b) => `${b.name} (${formatDate(b.awardedAt)})`).join(', ')
          : null
      });
    }

    if (data.persona) {
      list.push({
        id: 'persona',
        tag: t('wrapped.eyebrow'),
        title: t(`personas.${data.persona.code}.title`, data.persona.code),
        body: t(`personas.${data.persona.code}.description`, ''),
        reasons: (data.persona.reasons || []).map((r) => t(`reasons.${r.code}`, r.params || {}))
      });
    }

    list.push({
      id: 'summary',
      tag: data.value,
      title: t('wrapped.slides.summaryTitle'),
      body: t('wrapped.slides.summaryBody', {
        kg: formatNumber(data.totalKg, 2),
        days: formatNumber(data.daysLogged, 0),
        persona: data.persona ? t(`personas.${data.persona.code}.title`, data.persona.code) : ''
      })
    });

    return list;
  }, [data, i18n.language, t]);

  useEffect(() => {
    setSlideIndex(0);
  }, [data?.period, data?.value]);

  useEffect(() => {
    if (!autoPlay || paused || slides.length <= 1) return undefined;
    const reduced = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlay, paused, slides.length]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (slides.length <= 1) return;
      if (e.key === 'ArrowRight') {
        setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((prev) => Math.max(0, prev - 1));
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides.length]);

  const cardOptions = useMemo(() => {
    if (!data || !data.available) return null;
    return {
      periodLabel: data.value,
      personaTitle: data.persona ? t(`personas.${data.persona.code}.title`, data.persona.code) : '',
      totalLabel: t('wrapped.shareCard.totalLabel'),
      totalValue: `${formatNumber(data.totalKg, 2)} kg CO2e`,
      topModeLabel: t('wrapped.shareCard.topModeLabel'),
      topModeValue: data.topModeGroup?.name || t('wrapped.shareCard.none'),
      streakLabel: t('wrapped.shareCard.streakLabel'),
      streakValue: `${formatNumber(data.longestStreak, 0)} ${t('wrapped.shareCard.daysUnit')}`,
      footnote: t('wrapped.shareCard.footnote'),
      includeFirstName: includeName,
      firstName: userFirstName
    };
  }, [data, includeName, t, userFirstName]);

  useEffect(() => {
    if (canvasRef.current && cardOptions) {
      drawShareCard(canvasRef.current, cardOptions);
    }
  }, [cardOptions]);

  if (!slides.length) return null;

  const activeSlide = slides[Math.min(slideIndex, slides.length - 1)];

  const [exportingVideo, setExportingVideo] = useState(false);

  async function handleDownloadCard() {
    if (!cardOptions) return;
    const canvas = canvasRef.current || document.createElement('canvas');
    await exportShareCardPng(canvas, cardOptions, `vayu-wrapped-${data.value}.png`);
  }

  async function handleDownloadStoryVideo() {
    if (!cardOptions) return;
    setExportingVideo(true);
    try {
      await exportShareCardWebm(cardOptions, `vayu-wrapped-${data.value}.webm`);
    } finally {
      setExportingVideo(false);
    }
  }

  return (
    <div className="wrapped-story">
      <div className="wrapped-story-toolbar">
        <div className="wrapped-slide-nav wrapped-story-progress" role="tablist" aria-label={t('wrapped.slideProgressLabel')}>
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              id={`wrapped-slide-tab-${s.id}`}
              aria-controls="wrapped-slide-panel"
              aria-selected={idx === slideIndex}
              onClick={() => setSlideIndex(idx)}
              className={`wrapped-slide-tab${idx === slideIndex ? ' active' : ''}${idx < slideIndex ? ' completed' : ''}`}
              aria-label={`${idx + 1} / ${slides.length}`}
            >
              <span className="sr-only">{idx + 1}</span>
            </button>
          ))}
        </div>

        <div className="wrapped-autoplay-controls">
          <label className="wrapped-autoplay-toggle">
            <input
              type="checkbox"
              checked={autoPlay}
              onChange={(e) => {
                setAutoPlay(e.target.checked);
                setPaused(false);
              }}
            />
            <span>{t('wrapped.autoPlay')}</span>
          </label>
          {autoPlay && (
            <Button type="button" variant="secondary" className="wrapped-pause-button" onClick={() => setPaused((p) => !p)}>
              {paused ? t('wrapped.resume') : t('wrapped.pause')}
            </Button>
          )}
        </div>
      </div>

      <div className="fun-surface wrapped-story-surface">
        <div
          className="fun-wrapped-stage wrapped-slide-stage wrapped-stage-dark"
          role="tabpanel"
          id="wrapped-slide-panel"
          aria-labelledby={`wrapped-slide-tab-${activeSlide.id}`}
          aria-live="polite"
        >
          <div key={activeSlide.id} className="fun-wrapped-slide wrapped-stage-grid">
            <div className="wrapped-slide-copy">
              <div className="wrapped-slide-meta">
                <span className="wrapped-period-chip">{data.value}</span>
                {activeSlide.tag && <span className="wrapped-tag-chip">{activeSlide.tag}</span>}
                <span className="wrapped-slide-counter">{slideIndex + 1} / {slides.length}</span>
              </div>
              <h2 className="wrapped-slide-title">
                {activeSlide.title}
              </h2>
              <p className="wrapped-slide-body">
                {activeSlide.body}
              </p>
              {activeSlide.extra && (
                <p className="wrapped-slide-extra">
                  {activeSlide.extra}
                </p>
              )}
              {activeSlide.change && (
                <p className="wrapped-slide-change">
                  {activeSlide.change}
                </p>
              )}
              {Array.isArray(activeSlide.reasons) && activeSlide.reasons.length > 0 && (
                <ul className="wrapped-slide-reasons">
                  {activeSlide.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="wrapped-slide-visual">
              {renderSlideVisual(activeSlide, data, t)}
            </div>
          </div>

          <div className="wrapped-story-navigation">
            <Button
              type="button"
              variant="secondary"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            >
              {t('wrapped.prev')}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={slideIndex >= slides.length - 1}
              onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
            >
              {t('wrapped.next')}
            </Button>
          </div>
        </div>
      </div>

      <div className="studio-panel wrapped-share-panel">
        <div className="wrapped-share-copy">
          <h3 className="section-title">{t('wrapped.shareTitle')}</h3>
          <p className="wrapped-share-description">{t('wrapped.shareCard.footnote')}</p>
          <div className="wrapped-share-actions">
            <label className="wrapped-share-name-toggle">
              <input
                type="checkbox"
                checked={includeName}
                onChange={(e) => setIncludeName(e.target.checked)}
              />
              <span>{t('wrapped.includeFirstName')}</span>
            </label>
            <Button type="button" variant="primary" className="wrapped-download-button" onClick={handleDownloadCard}>
              {t('wrapped.downloadCard')}
            </Button>
            <Button type="button" variant="secondary" loading={exportingVideo} onClick={handleDownloadStoryVideo}>
              Export Story Video (WebM)
            </Button>
          </div>
        </div>
        <div className="fun-surface wrapped-share-preview-wrap">
          <canvas
            ref={canvasRef}
            className="fun-share-card-preview"
            aria-label={t('wrapped.shareTitle')}
          />
        </div>
      </div>
    </div>
  );
}
