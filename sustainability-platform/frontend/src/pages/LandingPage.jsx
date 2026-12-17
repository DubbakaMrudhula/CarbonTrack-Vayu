import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import experienceService from '../api/experienceService';
import LanguageSelect from '../components/common/LanguageSelect';
import InstallPrompt from '../components/common/InstallPrompt';
import UpdateBanner from '../components/common/UpdateBanner';
import OfflineBanner from '../components/common/OfflineBanner';
import ShareExperienceForm from '../components/common/ShareExperienceForm';
import Modal from '../components/common/Modal';
import { VayuMark, ArrowRightIcon } from '../components/common/VayuIcons';
import kaloloHeroCyclistImg from '../assets/kalolo-hero-cyclist.jpg';
import solixWindHillsImg from '../assets/solix-wind-hills.jpg';
import aerialForestRoadImg from '../assets/aerial-forest-road.jpg';
import vayuHeroTreeImg from '../assets/vayu-hero-tree.jpg';
import solutionSustainableImg from '../assets/solution-sustainable.jpg';
import ecoHorizonHeroImg from '../assets/eco-horizon-hero.jpg';
import rebootEarthIslandImg from '../assets/reboot-earth-island.jpg';
import '../styles/landing.css';

const MODE_SPECS = {
  personal: {
    title: 'Personal Carbon Specification',
    image: vayuHeroTreeImg,
    imageAlt: 'Lush green 3D sustainable ecosystem',
    ctaLabel: 'Start Tracking',
    rows: [
      { label: 'Categories', value: 'Transport, Energy, Food, Shopping' },
      { label: 'AI Photo Scan', value: 'Gemini Vision Auto-Logging' },
      { label: 'Audio & 3D', value: 'Indian Raga Week + Vayu City 3D' },
      { label: 'Languages', value: '100+ Global & Indian Languages' },
    ],
  },
  organization: {
    title: 'Organization Hub Specification',
    image: solutionSustainableImg,
    imageAlt: 'Clean renewable energy infrastructure',
    ctaLabel: 'Open Organization Hub',
    rows: [
      { label: 'Verification', value: 'Multi-File Admin Document Review' },
      { label: 'Team Support', value: 'Member to Org to Admin Escalation' },
      { label: 'Reporting', value: '7-Day Digest & 30-Day CSV Export' },
      { label: 'Analytics', value: 'Cohort Trends & Emission Factors' },
    ],
  },
};

const SUNTRIC_SLIDES = [
  {
    title: 'Vayu Clean Grid Intelligence',
    subtitle: 'Track home electricity, renewable shifts, and daily carbon savings with real-time clarity.',
    image: solutionSustainableImg,
  },
  {
    title: 'Vayu Smart Mobility Ledger',
    subtitle: 'Compare car, EV, metro, and cycling commutes with instant emission factor math.',
    image: kaloloHeroCyclistImg,
  },
  {
    title: 'Vayu Gemini Vision Logging',
    subtitle: 'Upload any meal, receipt, or utility bill photo to calculate and log emissions automatically.',
    image: solixWindHillsImg,
  },
  {
    title: 'Vayu Organization Governance',
    subtitle: 'Verify documents, manage team tickets, and export 30-day cohort CSV reports.',
    image: aerialForestRoadImg,
  },
];

const STARTER_EXPERIENCES = [
  {
    id: 'starter-1',
    authorName: 'Ananya Rao',
    authorRole: 'Daily Metro Commuter',
    headline: 'Cut my monthly commute footprint in half',
    story: 'Switching three weekly cab rides to metro after seeing the side-by-side emission breakdown made the impact feel immediate and tangible.',
    rating: 5,
    impactHighlight: 'Saved 54 kg CO2e in 30 days',
  },
  {
    id: 'starter-2',
    authorName: 'Rohan Mehta',
    authorRole: 'Organization Lead',
    headline: 'Our team turned sustainability into a friendly duel',
    story: 'Between 7-day carbon duels and the 30-day CSV digests, our office team stayed consistent without feeling overwhelmed.',
    rating: 5,
    impactHighlight: '320 kg team CO2e avoided',
  },
  {
    id: 'starter-3',
    authorName: 'Meera Nair',
    authorRole: 'Eco Explorer',
    headline: 'Watching my 3D Eco-World grow keeps me logging',
    story: 'Photo-scanning meals and utility bills takes seconds, and clearing the haze on my 3D island is the best daily habit loop.',
    rating: 5,
    impactHighlight: '21-day clean streak',
  },
];

const FEATURE_CARDS = [
  {
    title: 'Personal 3D Eco-World',
    description: 'Every eco-friendly day grows trees, unlocks solar arrays, and clears island haze.',
    to: '/eco-world',
    tag: '3D Experience',
  },
  {
    title: 'Vayu City 3D',
    description: 'Watch metro lines, rooftop solar, and city parks evolve with your weekly habits.',
    to: '/vayu-city',
    tag: 'Interactive City',
  },
  {
    title: 'Listen To Your Week',
    description: 'Hear your weekly footprint performed as continuous Indian raga-inspired music.',
    to: '/listen-week',
    tag: 'Audio Sonification',
  },
  {
    title: 'Future You 2035',
    description: 'Compare two 2035 worlds side by side: current pace versus your target goal.',
    to: '/future-you',
    tag: 'Projection',
  },
  {
    title: 'Carbon Duels',
    description: 'Challenge friends or teammates to friendly 7-day carbon-reduction duels.',
    to: '/duels',
    tag: 'Community',
  },
  {
    title: 'Vayu Wrapped',
    description: 'Explore your monthly story card with top habits, savings, and rank.',
    to: '/wrapped',
    tag: 'Monthly Story',
  },
];

export default function LandingPage() {
  const { isAuthenticated, isAdmin, isOrganization } = useAuth();
  const { t } = useTranslation();
  const [selectedMode, setSelectedMode] = useState('personal');
  const [activeSlide, setActiveSlide] = useState(0);
  const [experiences, setExperiences] = useState(STARTER_EXPERIENCES);
  const [activeExpIdx, setActiveExpIdx] = useState(0);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    experienceService.getPublicFeatured()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setExperiences(list);
          setActiveExpIdx(0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currentExp = experiences[activeExpIdx] || experiences[0];

  const primaryTarget = isAuthenticated
    ? isAdmin
      ? '/admin'
      : isOrganization
        ? '/org'
        : '/dashboard'
    : '/register';

  const primaryCtaText = isAuthenticated ? t('Go to Workspace') : t('Get Started');
  const activeSpec = MODE_SPECS[selectedMode];

  return (
    <div className="kalolo-page">
      <UpdateBanner />
      <OfflineBanner />
      <InstallPrompt />

      {/* 1. Full-bleed Hero Banner */}
      <section className="kalolo-hero">
        <img
          src={kaloloHeroCyclistImg}
          alt="Cyclist commuting on a tree-lined green road"
          className="kalolo-hero-bg"
        />
        <div className="kalolo-hero-scrim" aria-hidden="true" />

        <div className="kalolo-hero-inner">
          <header className="kalolo-nav">
            <Link to="/" className="kalolo-brand" aria-label="Vayu Home">
              <span className="kalolo-brand-mark">
                <VayuMark size={20} />
              </span>
              <span className="kalolo-brand-name">Vayu</span>
            </Link>

            <nav className="kalolo-nav-links" aria-label="Primary Navigation">
              <a href="#mission">{t('Our Mission')}</a>
              <a href="#why-vayu">{t('Why Vayu')}</a>
              <a href="#how-it-works">{t('How It Works')}</a>
              <a href="#features">{t('Features')}</a>
              <Link to="/explore">{t('Explore')}</Link>
            </nav>

            <div className="kalolo-nav-actions">
              <div className="kalolo-lang-wrap">
                <LanguageSelect />
              </div>
              {!isAuthenticated && (
                <Link to="/login" className="kalolo-login-link">
                  {t('Log in')}
                </Link>
              )}
              <Link to={primaryTarget} className="kalolo-btn-white">
                {primaryCtaText}
              </Link>
            </div>
          </header>

          <div className="kalolo-hero-body">
            <h1 className="kalolo-hero-title">
              {t("Let's Help")}
              <br />
              {t('The World')}
              <br />
              {t('Clean Again')}
            </h1>
            <p className="kalolo-hero-sub">
              {t('Every choice makes a difference. Track your daily carbon footprint, uncover AI insights, and build greener habits.')}
            </p>
            <div className="kalolo-hero-ctas">
              <a href="#features" className="kalolo-btn-white">
                {t('Explore Features')}
              </a>
              <a href="#mission" className="kalolo-btn-glass">
                {t('Learn More')}
              </a>
            </div>
          </div>

          <div className="kalolo-hero-metrics">
            <div className="kalolo-metric-item">
              <div className="kalolo-metric-value">2.6 Kg</div>
              <div className="kalolo-metric-label">{t('CO2e Saved Per Day')}</div>
            </div>
            <div className="kalolo-metric-item">
              <div className="kalolo-metric-value">950 Kg</div>
              <div className="kalolo-metric-label">{t('Annual emissions avoided')}</div>
            </div>
            <div className="kalolo-metric-item">
              <div className="kalolo-metric-value">450 G</div>
              <div className="kalolo-metric-label">{t('Carbon saved per trip')}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Warm Cream Mission Section */}
      <section id="mission" className="kalolo-section kalolo-mission">
        <div className="kalolo-container">
          <div className="kalolo-eyebrow">{t('Our Mission')}</div>
          <h2 className="kalolo-mission-headline">
            {t("We're Not Just Tracking Carbon Footprints, We're Building A Movement To Transform How The World Travels, Breathes, And Thrives.")}
          </h2>

          <div className="kalolo-mission-grid">
            <div className="kalolo-mission-card">
              <img
                src={solixWindHillsImg}
                alt="Green hills with clean wind energy"
                className="kalolo-mission-img"
              />
              <div className="kalolo-mission-caption">
                <h3>{t('Clean Mobility & Energy')}</h3>
                <p>{t('Verified emission factors across transit, home electricity, meals, and daily shopping.')}</p>
              </div>
            </div>

            <div className="kalolo-mission-card">
              <img
                src={aerialForestRoadImg}
                alt="Aerial view of road through green forest"
                className="kalolo-mission-img"
              />
              <div className="kalolo-mission-caption">
                <h3>{t('Measured Progress')}</h3>
                <p>{t('Turn everyday decisions into visible streaks, goals, badges, and 3D forest growth.')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Mode & Specification Showcase */}
      <section id="why-vayu" className="kalolo-section kalolo-specs-section">
        <div className="kalolo-container">
          <div className="kalolo-specs-layout">
            <div className="kalolo-specs-visual">
              <img
                src={activeSpec.image}
                alt={activeSpec.imageAlt}
                className="kalolo-specs-img"
              />
              <div className="kalolo-mode-toggle" role="tablist" aria-label="Platform Mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedMode === 'personal'}
                  className={`kalolo-mode-pill ${selectedMode === 'personal' ? 'is-active' : ''}`}
                  onClick={() => setSelectedMode('personal')}
                >
                  {t('Personal Tracker')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedMode === 'organization'}
                  className={`kalolo-mode-pill ${selectedMode === 'organization' ? 'is-active' : ''}`}
                  onClick={() => setSelectedMode('organization')}
                >
                  {t('Organization Hub')}
                </button>
              </div>
            </div>

            <div className="kalolo-specs-card">
              <h3 className="kalolo-specs-title">{t(activeSpec.title)}</h3>
              <div className="kalolo-specs-table">
                {activeSpec.rows.map((row) => (
                  <div className="kalolo-spec-row" key={row.label}>
                    <span className="kalolo-spec-label">{t(row.label)}</span>
                    <span className="kalolo-spec-value">{t(row.value)}</span>
                  </div>
                ))}
              </div>
              <Link to={primaryTarget} className="kalolo-btn-dark kalolo-btn-full">
                {isAuthenticated ? t('Go to Workspace') : t(activeSpec.ctaLabel)}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. How To Start Section */}
      <section id="how-it-works" className="kalolo-section kalolo-start-section">
        <div className="kalolo-container">
          <div className="kalolo-start-header">
            <div>
              <div className="kalolo-eyebrow">{t('How To Start')}</div>
              <h2 className="kalolo-section-heading">
                {t('Getting Started With Vayu')}
                <br />
                {t('Is Simple And Fast')}
              </h2>
            </div>
            <p className="kalolo-start-intro">
              {t("We've streamlined the entire experience from your first activity log to long-term climate impact in just a few steps.")}
            </p>
          </div>

          <div className="kalolo-start-card">
            <div className="kalolo-start-top">
              <div className="kalolo-start-copy">
                <h3>{t('Start Your Eco Ledger')}</h3>
                <p>
                  {t('Log commutes, electricity bills, meals, and UPI purchases in seconds. Upload a photo for Gemini Vision auto-logging or use one-tap routines.')}
                </p>
                <Link to={primaryTarget} className="kalolo-btn-dark">
                  {isAuthenticated ? t('Go to Workspace') : t('Start Tracking')}
                </Link>
              </div>
              <div className="kalolo-start-media">
                <img
                  src={ecoHorizonHeroImg}
                  alt="Clean sustainable horizon"
                  className="kalolo-start-img"
                />
              </div>
            </div>

            <div className="kalolo-start-steps">
              <div className="kalolo-step-col">
                <h4>{t('Log Daily Habits')}</h4>
                <p>{t('Record transport, energy, food, or shopping via quick form, voice, or photo scan.')}</p>
              </div>
              <div className="kalolo-step-col">
                <h4>{t('Review AI Advice')}</h4>
                <p>{t('Get tailored Gemini reduction plans and instant fallback insights anytime.')}</p>
              </div>
              <div className="kalolo-step-col">
                <h4>{t('Track Goals & Offsets')}</h4>
                <p>{t('Set daily or multi-day targets, earn badges, and grow your 3D Eco-World.')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Reboot Earth — Tomorrow Takes Root Editorial Showcase */}
      <section className="kalolo-reboot-section" aria-label="Reboot Earth">
        <img
          src={rebootEarthIslandImg}
          alt="Floating mossy eco-island with glass bio-terminal"
          className="kalolo-reboot-bg"
        />
        <div className="kalolo-reboot-scrim" aria-hidden="true" />

        <div className="kalolo-reboot-inner">
          <div className="kalolo-reboot-topbar">
            <div className="kalolo-reboot-brand">
              <span className="kalolo-reboot-emblem" aria-hidden="true">
                <VayuMark size={16} />
              </span>
              <span>{t('REBOOT EARTH')}</span>
            </div>
            <div className="kalolo-reboot-rule" aria-hidden="true" />
            <div className="kalolo-reboot-top-actions">
              <Link to="/explore">{t('Stories')}</Link>
              <a href="#features">{t('Initiatives')}</a>
              <Link to={primaryTarget} className="kalolo-reboot-pill">
                {isAuthenticated ? t('Go to Workspace') : t('Get Involved')} <ArrowRightIcon size={14} />
              </Link>
            </div>
          </div>

          <div className="kalolo-reboot-year" aria-hidden="true">
            <span className="kalolo-reboot-year-dot" />
            <span>2026</span>
          </div>

          <div className="kalolo-reboot-body">
            <h2 className="kalolo-reboot-title">
              {t('Tomorrow')}
              <br />
              {t('takes root.')}
            </h2>
            <p className="kalolo-reboot-sub">
              {t('People. Ideas. Action.')}
              <br />
              {t('A healthier planet is a brighter tomorrow.')}
            </p>
            <Link to="/explore" className="kalolo-reboot-explore">
              <span className="kalolo-reboot-circle">
                <ArrowRightIcon size={16} />
              </span>
              <span className="kalolo-reboot-explore-label">
                {t('EXPLORE')}
                <br />
                {t('THE STORIES')}
              </span>
            </Link>
          </div>

          <div className="kalolo-reboot-manifesto">
            <span className="kalolo-reboot-manifesto-line" aria-hidden="true" />
            <div>{t('CLEANER AIR')}</div>
            <div>{t('HEALTHIER COMMUNITIES')}</div>
            <div>{t('BRIGHTER TOMORROWS')}</div>
          </div>
        </div>
      </section>

      {/* 6. Suntric-Inspired Clean Innovation Showcase */}
      <section className="kalolo-suntric-section" aria-label="Carbon Innovation Showcase">
        <div className="kalolo-container">
          <div className="kalolo-suntric-banner">
            <img
              src={SUNTRIC_SLIDES[activeSlide].image}
              alt={SUNTRIC_SLIDES[activeSlide].title}
              className="kalolo-suntric-banner-img"
            />
            <div className="kalolo-suntric-banner-scrim" aria-hidden="true" />
            <div className="kalolo-suntric-banner-content">
              <div className="kalolo-suntric-banner-top">
                <h3 className="kalolo-suntric-slide-title">
                  {t(SUNTRIC_SLIDES[activeSlide].title)}
                </h3>
                <p className="kalolo-suntric-slide-sub">
                  {t(SUNTRIC_SLIDES[activeSlide].subtitle)}
                </p>
              </div>
              <div className="kalolo-suntric-bars" role="tablist" aria-label="Innovation slides">
                {SUNTRIC_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.title}
                    type="button"
                    role="tab"
                    aria-selected={activeSlide === idx}
                    aria-label={slide.title}
                    className={`kalolo-suntric-bar ${activeSlide === idx ? 'is-active' : ''}`}
                    onClick={() => setActiveSlide(idx)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="kalolo-suntric-header">
            <h2 className="kalolo-suntric-heading">
              {t('Empowering the Future')}
              <br />
              {t('with Carbon Clarity')}
            </h2>
            <div className="kalolo-suntric-header-right">
              <p>
                {t('Clean, reliable, and intelligent sustainability tools powered by verified science, designed for everyone.')}
              </p>
              <a href="#features" className="kalolo-btn-dark">
                {t('Explore Our Solutions')}
              </a>
            </div>
          </div>

          <div className="kalolo-suntric-manifesto">
            <div className="kalolo-suntric-note">
              <span className="kalolo-suntric-dot" aria-hidden="true" />
              <span>{t('We believe climate tracking should be effortless')}</span>
            </div>
            <div className="kalolo-suntric-statement">
              <p>
                <span className="is-muted">{t('We build intelligent carbon solutions that combine ')}</span>
                <strong className="is-strong">{t('high accuracy, smart AI monitoring, and modern ')}</strong>
                <span className="is-muted">{t('design empowering a greener and brighter future.')}</span>
              </p>
              <Link to={primaryTarget} className="kalolo-btn-dark">
                {isAuthenticated ? t('Go to Workspace') : t('Learn More')}
              </Link>
            </div>
          </div>

          <div className="kalolo-suntric-cards">
            <div className="kalolo-suntric-card">
              <div className="kalolo-suntric-card-icon">01</div>
              <h4>{t('Smart Energy Optimization')}</h4>
              <p>{t('Spots high-impact electricity and commute spikes automatically for faster reductions.')}</p>
            </div>
            <div className="kalolo-suntric-card">
              <div className="kalolo-suntric-card-icon">02</div>
              <h4>{t('Dual-Scope Accuracy')}</h4>
              <p>{t('Tracks both personal daily habits and organization-wide metrics in one unified ledger.')}</p>
            </div>
            <div className="kalolo-suntric-card">
              <div className="kalolo-suntric-card-icon">03</div>
              <h4>{t('Automated Digests & CSV')}</h4>
              <p>{t('Delivers 7-day email summaries, goal celebrations, and 30-day downloadable reports.')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Everything You Need To Track Smarter */}
      <section id="features" className="kalolo-section kalolo-features-section">
        <div className="kalolo-container">
          <div className="kalolo-eyebrow">{t('Interactive Suite')}</div>
          <h2 className="kalolo-section-heading">
            {t('Everything You Need')}
            <br />
            {t('To Track Smarter.')}
          </h2>

          <div className="kalolo-features-grid">
            {FEATURE_CARDS.map((card) => (
              <Link
                key={card.to}
                to={isAuthenticated ? card.to : '/login'}
                className="kalolo-feature-card"
              >
                <span className="kalolo-feature-tag">{t(card.tag)}</span>
                <h3 className="kalolo-feature-title">{t(card.title)}</h3>
                <p className="kalolo-feature-desc">{t(card.description)}</p>
                <span className="kalolo-feature-link">
                  {t('Open experience')} <ArrowRightIcon size={15} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Community Voices — Creative User Experiences Showcase */}
      <section id="experiences" className="kalolo-section kalolo-voices-section" aria-label="Community Experiences">
        <div className="kalolo-container">
          <div className="kalolo-voices-header">
            <div>
              <div className="kalolo-eyebrow">{t('Community Voices')}</div>
              <h2 className="kalolo-section-heading">
                {t('Real Stories From')}
                <br />
                {t('The Vayu Movement')}
              </h2>
            </div>
            {isAuthenticated ? (
              <button
                type="button"
                className="kalolo-btn-dark"
                onClick={() => setShareModalOpen(true)}
              >
                {t('Share Your Experience')}
              </button>
            ) : (
              <Link to="/login" className="kalolo-btn-dark">
                {t('Share Your Experience')}
              </Link>
            )}
          </div>

          <div className="kalolo-voices-stage">
            {/* Left: Featured Spotlight Card */}
            <div className="kalolo-voice-spotlight">
              <div className="kalolo-voice-top">
                <span className="kalolo-voice-stars" aria-label={`${currentExp.rating || 5} out of 5 stars`}>
                  {'★'.repeat(Math.max(1, Math.min(5, currentExp.rating || 5)))}
                </span>
                {currentExp.impactHighlight && (
                  <span className="kalolo-voice-impact">{currentExp.impactHighlight}</span>
                )}
              </div>

              <h3 className="kalolo-voice-headline">“{currentExp.headline}”</h3>
              <p className="kalolo-voice-story">{currentExp.story}</p>

              <div className="kalolo-voice-footer">
                <div className="kalolo-voice-author">
                  <span className="kalolo-voice-avatar" aria-hidden="true">
                    {(currentExp.authorName || 'V').slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div className="kalolo-voice-name">{currentExp.authorName}</div>
                    <div className="kalolo-voice-role">{currentExp.authorRole || t('Vayu Member')}</div>
                  </div>
                </div>

                {experiences.length > 1 && (
                  <div className="kalolo-voice-controls">
                    <button
                      type="button"
                      className="kalolo-voice-nav"
                      aria-label="Previous experience"
                      onClick={() => setActiveExpIdx((prev) => (prev - 1 + experiences.length) % experiences.length)}
                    >
                      ←
                    </button>
                    <span className="kalolo-voice-counter">
                      {String(activeExpIdx + 1).padStart(2, '0')} / {String(experiences.length).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      className="kalolo-voice-nav"
                      aria-label="Next experience"
                      onClick={() => setActiveExpIdx((prev) => (prev + 1) % experiences.length)}
                    >
                      →
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Interactive Staggered Story Deck */}
            <div className="kalolo-voice-deck" role="list" aria-label="Featured member stories">
              {experiences.map((exp, idx) => (
                <button
                  key={exp.id || idx}
                  type="button"
                  role="listitem"
                  onClick={() => setActiveExpIdx(idx)}
                  className={`kalolo-voice-tile ${idx === activeExpIdx ? 'is-active' : ''}`}
                >
                  <div className="kalolo-voice-tile-head">
                    <span className="kalolo-voice-tile-name">{exp.authorName}</span>
                    <span className="kalolo-voice-tile-rating">{exp.rating || 5} ★</span>
                  </div>
                  <div className="kalolo-voice-tile-title">{exp.headline}</div>
                  {exp.impactHighlight && (
                    <div className="kalolo-voice-tile-impact">{exp.impactHighlight}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Modal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title={t('Share Your Vayu Experience')}
      >
        <ShareExperienceForm
          onSubmitted={() => {
            setTimeout(() => setShareModalOpen(false), 1400);
          }}
        />
      </Modal>

      {/* 9. Editorial Footer */}
      <footer className="kalolo-footer">
        <div className="kalolo-container kalolo-footer-inner">
          <div className="kalolo-footer-brand">
            <div className="kalolo-footer-logo">
              <span className="kalolo-brand-mark kalolo-brand-mark-dark">
                <VayuMark size={18} />
              </span>
              <span>Vayu</span>
            </div>
            <p className="kalolo-footer-copy">
              {t('Personal and organizational carbon intelligence built for measurable climate action.')}
            </p>
          </div>

          <div className="kalolo-footer-links">
            <Link to="/explore">{t('Explore')}</Link>
            <Link to="/login">{t('Log in')}</Link>
            <Link to="/register">{t('Register')}</Link>
            <Link to="/support">{t('Support')}</Link>
            <Link to="/privacy">{t('Privacy')}</Link>
            <Link to="/terms">{t('Terms')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
