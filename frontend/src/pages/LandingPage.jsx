import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import EarthGlobe3D from '../components/landing/EarthGlobe3D';
import OfflineBanner from '../components/common/OfflineBanner';
import UpdateBanner from '../components/common/UpdateBanner';
import InstallPrompt from '../components/common/InstallPrompt';
import LanguageSelect from '../components/common/LanguageSelect';
import {
  ImpactShowcaseMockup,
  BentoWaveSparkline,
  DottedCommunityGlobe,
  AuroraHorizonBackdrop,
  ImpactCategoryIcon
} from '../components/landing/LandingIllustrations';
import {
  VayuMark,
  ArrowRightIcon,
  UserIcon,
  CalendarIcon,
  BarChartIcon,
  LeafIcon,
  ShieldCheckIcon,
  LightbulbIcon,
  TargetIcon,
  GlobeIcon,
  TrendingUpIcon
} from '../components/common/VayuIcons';
import ChartAxisLegend from '../components/common/ChartAxisLegend';
import '../styles/landing.css';

const STEPS = [
  {
    num: '01',
    title: 'Create Your Account',
    desc: 'Set up your private workspace in seconds',
    icon: <UserIcon size={19} />
  },
  {
    num: '02',
    title: 'Log Your Activities',
    desc: 'Record commutes, energy, food, and purchases',
    icon: <CalendarIcon size={19} />
  },
  {
    num: '03',
    title: 'View Insights',
    desc: 'Inspect daily totals and category trends',
    icon: <BarChartIcon size={19} />
  },
  {
    num: '04',
    title: 'Reduce Emissions',
    desc: 'Build lasting habits with goals and badges',
    icon: <LeafIcon size={19} />
  }
];

const CATEGORIES = [
  {
    id: 'TRANSPORTATION',
    title: 'Transportation',
    tabLabel: 'Transport',
    desc: 'Commutes, drives & rail travel measured in km or passenger-km.',
    share: 64
  },
  {
    id: 'ELECTRICITY',
    title: 'Electricity',
    tabLabel: 'Energy',
    desc: 'Household grid power, renewable mix, and everyday appliance use.',
    share: 52
  },
  {
    id: 'FOOD',
    title: 'Food',
    tabLabel: 'Meals',
    desc: 'Prepared meals, produce, and ingredient footprints by serving or kg.',
    share: 38
  },
  {
    id: 'SHOPPING',
    title: 'Shopping',
    tabLabel: 'Purchases',
    desc: 'Apparel, electronics, and discretionary spend in INR or USD.',
    share: 28
  }
];

const IMPACT_BARS = [42, 68, 46, 78, 54, 70, 88, 60, 82, 56];

export default function LandingPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('TRANSPORTATION');
  const primaryTarget = isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = isAuthenticated ? (isAdmin ? 'Open Admin' : 'Open Dashboard') : 'Get started';
  const selectedCatObj = CATEGORIES.find((c) => c.id === selectedCategory) || CATEGORIES[0];

  useEffect(() => {
    document.title = 'Vayu | Personal Carbon Footprint Tracker';
  }, []);

  return (
    <div className="landing-page">
      <UpdateBanner />
      <OfflineBanner />

      <header className="landing-header-bar">
        <div className="landing-nav">
          <Link to="/" className="landing-brand" aria-label="Vayu home">
            <span className="landing-brand-icon" aria-hidden="true">
              <VayuMark size={22} />
            </span>
            <span className="landing-brand-text">Vayu</span>
          </Link>

          <nav className="landing-nav-pill" aria-label="Primary sections">
            <a href="#hero" className="landing-nav-link active">Home</a>
            <a href="#features" className="landing-nav-link">Features</a>
            <a href="#how-it-works" className="landing-nav-link">How it works</a>
            <a href="#collective" className="landing-nav-link">Collective impact</a>
          </nav>

          <div className="landing-nav-actions">
            <InstallPrompt variant="button" />
            {!isAuthenticated && (
              <Link to="/login" className="landing-signin-link">
                Log in
              </Link>
            )}
            <div className="landing-lang-wrap">
              <LanguageSelect />
            </div>
            <Link to={primaryTarget} className="landing-cta-pill">
              <span>{primaryLabel}</span>
              <ArrowRightIcon size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Aurora Hero with Borderless 3D Earth */}
        <section id="hero" className="landing-hero-band">
          <div className="landing-aurora-glow hero-aurora" aria-hidden="true" />
          <div className="landing-hero">
            <div className="landing-hero-left">
              <div className="landing-eyebrow-pill">
                <span className="eyebrow-diamond" aria-hidden="true" />
                <span>A LITTLE AWARENESS. A LASTING DIFFERENCE.</span>
              </div>

              <h1 className="landing-hero-title">
                A Greener Tomorrow.
                <span className="landing-hero-highlight">Starts With You</span>
              </h1>

              <p className="landing-hero-desc">
                Measure, understand and reduce your environmental impact with intelligent carbon
                analytics and offline activity logging.
              </p>

              <div className="landing-hero-buttons">
                <Link to={primaryTarget} className="landing-btn-primary">
                  <span>{isAuthenticated ? 'Go to Workspace' : 'Start Tracking'}</span>
                  <ArrowRightIcon size={14} />
                </Link>
                <a href="#features" className="landing-btn-secondary">
                  <span>Explore Vayu</span>
                  <ArrowRightIcon size={14} />
                </a>
              </div>

              <div className="hero-micro-meta">
                <span>
                  <ShieldCheckIcon size={13} />
                  Private by design
                </span>
                <span className="meta-dot" aria-hidden="true" />
                <span>Free personal workspace</span>
                <span className="meta-dot" aria-hidden="true" />
                <span>Installable PWA</span>
              </div>

              <a href="#showcase" className="hero-scroll-cue">
                <span>Scroll to discover</span>
                <ArrowRightIcon size={12} />
              </a>
            </div>

            <div className="landing-hero-right">
              <EarthGlobe3D variant="dark" showHint={false} />
            </div>
          </div>
        </section>

        {/* 2. Floating Aurora Workspace Showcase */}
        <section id="showcase" className="landing-showcase-band">
          <div className="landing-aurora-glow showcase-aurora" aria-hidden="true" />
          <div className="landing-container">
            <div className="section-center-head">
              <span className="section-eyebrow">A LITTLE CLARITY CHANGES EVERYTHING</span>
              <h2 className="section-display-title">
                Your impact. <span className="title-mint">Made visible.</span>
              </h2>
            </div>

            <ImpactShowcaseMockup />
          </div>
        </section>

        {/* 3. Dark Bento Feature Grid */}
        <section id="features" className="landing-bento-band">
          <div className="landing-container">
            <div className="section-center-head">
              <span className="section-eyebrow">FEATURES</span>
              <h2 className="section-display-title">
                Small actions. <span className="title-mint">A clearer tomorrow.</span>
              </h2>
              <p className="section-subcopy">
                A clear picture of your footprint, and a practical path forward.
              </p>
            </div>

            <div className="bento-grid">
              {/* Row 1: Two Wide Bento Cards */}
              <article className="bento-card bento-wide">
                <div className="bento-card-meta">
                  <TrendingUpIcon size={16} />
                  <span>01</span>
                </div>
                <div className="bento-icon-quartet" aria-hidden="true">
                  <span><TrendingUpIcon size={16} /></span>
                  <span><BarChartIcon size={16} /></span>
                  <span><LightbulbIcon size={16} /></span>
                  <span><TargetIcon size={16} /></span>
                </div>
                <h3 className="bento-title">Track the everyday</h3>
                <p className="bento-desc">
                  Log transport, energy, meals and purchases with transparent,
                  administrator-configured emission factors.
                </p>
              </article>

              <article className="bento-card bento-wide">
                <div className="bento-card-meta">
                  <BarChartIcon size={16} />
                  <span>02</span>
                </div>
                <BentoWaveSparkline />
                <h3 className="bento-title">Find your perspective</h3>
                <p className="bento-desc">
                  See actual activity totals and category trends. Discover where
                  your everyday choices have the biggest impact.
                </p>
              </article>

              {/* Row 2: Three Square Bento Cards */}
              <article className="bento-card bento-third">
                <div className="bento-card-meta">
                  <LightbulbIcon size={16} />
                  <span>03</span>
                </div>
                <div className="bento-wireframe-box" aria-hidden="true">
                  <LightbulbIcon size={15} />
                  <div className="wire-lines">
                    <span className="w1" />
                    <span className="w2" />
                  </div>
                </div>
                <h3 className="bento-title">Recommendations</h3>
                <p className="bento-desc">
                  Practical next steps, personalized explanations and clear emission assumptions.
                </p>
              </article>

              <article className="bento-card bento-third">
                <div className="bento-card-meta">
                  <TargetIcon size={16} />
                  <span>04</span>
                </div>
                <div className="bento-ring-center" aria-hidden="true">
                  <svg viewBox="0 0 80 80" width="76" height="76">
                    <circle cx="40" cy="40" r="30" fill="none" stroke="rgba(94,234,212,0.16)" strokeWidth="6" />
                    <circle
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke="#6EE7B7"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray="130 189"
                      transform="rotate(-90 40 40)"
                    />
                  </svg>
                  <span className="bento-ring-inner">
                    <TargetIcon size={18} />
                  </span>
                </div>
                <h3 className="bento-title">Make progress personal</h3>
                <p className="bento-desc">
                  Set a daily emissions budget, track badges and streaks, and build mindful habits.
                </p>
              </article>

              <article className="bento-card bento-third">
                <div className="bento-card-meta">
                  <GlobeIcon size={16} />
                  <span>05</span>
                </div>
                <div className="bento-globe-center">
                  <DottedCommunityGlobe size={136} />
                </div>
                <h3 className="bento-title">Community Globe</h3>
                <p className="bento-desc">
                  A shared purpose. Opt-in leaderboard standings and privacy by choice.
                </p>
              </article>

              {/* Row 3: Full-Width Track Every Impact Card */}
              <article className="bento-card bento-full">
                <div className="bento-full-left">
                  <div className="bento-card-meta">
                    <LeafIcon size={16} />
                    <span>06</span>
                  </div>
                  <h3 className="bento-title bento-title-lg">Track Every Impact</h3>
                  <p className="bento-desc">
                    From transportation to shopping, monitor your footprint across all four core
                    categories of daily life.
                  </p>
                  <div className="bento-category-links">
                    {CATEGORIES.map((cat) => (
                      <Link
                        key={cat.id}
                        to={isAuthenticated ? (isAdmin ? '/admin' : `/log-activity?category=${cat.id}`) : '/register'}
                        className="bento-cat-pill"
                      >
                        <ImpactCategoryIcon category={cat.id} />
                        <span>{cat.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="bento-full-right">
                  <div className="impact-bars-stage" aria-hidden="true">
                    {IMPACT_BARS.map((pct, idx) => (
                      <span key={idx} style={{ height: `${pct}%` }} />
                    ))}
                  </div>
                  <ChartAxisLegend
                    xAxis="Activity category entries"
                    yAxis="Estimated emissions (kg CO2e)"
                    compact
                  />
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 4. Horizontal Node Timeline: A Simple 4-Step Journey */}
        <section id="how-it-works" className="landing-timeline-band">
          <div className="landing-container">
            <div className="section-center-head">
              <span className="section-eyebrow">HOW IT WORKS</span>
              <h2 className="section-display-title">
                A Simple 4-Step Journey
              </h2>
            </div>

            <div className="timeline-nodes-grid">
              {STEPS.map((step) => (
                <div key={step.num} className="timeline-step">
                  <div className="timeline-badge-circle">{step.num}</div>
                  <span className="timeline-step-icon" aria-hidden="true">
                    {step.icon}
                  </span>
                  <h3 className="timeline-step-title">{step.title}</h3>
                  <p className="timeline-step-desc">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Collective Impact Split with Dotted Globe */}
        <section id="collective" className="landing-collective-band">
          <div className="landing-container collective-grid">
            <div className="collective-left">
              <span className="section-eyebrow">COLLECTIVE IMPACT</span>
              <h2 className="collective-title">
                A personal journey.
                <span className="title-mint">A shared planet.</span>
              </h2>
              <p className="section-subcopy">
                Connect everyday choices with a bigger picture. Track what matters and make your
                next step a little greener.
              </p>

              <div className="collective-pills" role="group" aria-label="Filter lifestyle category preview">
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`collective-pill-btn${active ? ' is-active' : ''}`}
                      onClick={() => setSelectedCategory(cat.id)}
                    >
                      {cat.tabLabel}
                    </button>
                  );
                })}
              </div>

              <div className="collective-progress-card">
                <div className="collective-progress-top">
                  <span>{selectedCatObj.title} focus</span>
                  <span>{selectedCatObj.share}% typical impact share</span>
                </div>
                <div className="collective-progress-track">
                  <span style={{ width: `${selectedCatObj.share}%` }} />
                </div>
                <p className="collective-progress-note">{selectedCatObj.desc}</p>
                <p className="collective-disclaimer">
                  Illustrative preview: not actual personal measurements
                </p>
              </div>

              <a href="#features" className="collective-feature-link">
                <span>Features</span>
                <ArrowRightIcon size={13} />
              </a>
            </div>

            <div className="collective-right">
              <DottedCommunityGlobe size={320} />
              <div className="collective-globe-caption">
                <strong>Community Globe</strong>
                <span>Opt-in pseudonymous leaderboard and privacy-first cohort averages.</span>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Horizon Aurora Closing CTA */}
        <section id="contact" className="landing-cta-horizon">
          <AuroraHorizonBackdrop />
          <div className="landing-cta-foreground">
            <span className="section-eyebrow">YOUR NEXT CHAPTER</span>
            <h2 className="landing-cta-title">
              Be the <span className="title-mint">Change</span>
            </h2>
            <p className="landing-cta-sub">
              Start tracking your carbon footprint today and be part of a sustainable future.
            </p>
            <Link to={primaryTarget} className="landing-btn-horizon">
              <span>{primaryLabel}</span>
              <ArrowRightIcon size={14} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer-bar">
        <div className="landing-footer">
          <div className="landing-footer-brand">
            <span className="landing-brand-icon" aria-hidden="true">
              <VayuMark size={18} />
            </span>
            <div>
              <div className="landing-footer-name">Vayu</div>
              <div className="landing-footer-tagline">Small Changes. Big Impact.</div>
            </div>
          </div>

          <nav className="landing-footer-links" aria-label="Footer navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#collective">Collective impact</a>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </nav>

          <div className="landing-footer-note">
            Personal Carbon Ledger
          </div>
        </div>
      </footer>
    </div>
  );
}
