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
import publicFactorService from '../api/publicFactorService';
import { filterEligibleGameFactors } from '../components/game/gameLogic';
import solixWindHillsImg from '../assets/solix-wind-hills.jpg';
import vayuHeroTreeImg from '../assets/vayu-hero-tree.jpg';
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
  const [showGameSection, setShowGameSection] = useState(false);
  const [solutionAudience, setSolutionAudience] = useState('INDIVIDUAL');
  const primaryTarget = isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = isAuthenticated ? (isAdmin ? 'Open Admin' : 'Open Dashboard') : 'Get started';
  const selectedCatObj = CATEGORIES.find((c) => c.id === selectedCategory) || CATEGORIES[0];

  useEffect(() => {
    document.title = 'Vayu | Personal Carbon Footprint Tracker';
    let active = true;
    publicFactorService.getPublicFactors()
      .then((list) => {
        if (active && filterEligibleGameFactors(Array.isArray(list) ? list : []).length >= 4) {
          setShowGameSection(true);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <div className="landing-page">
      <UpdateBanner />
      <OfflineBanner />

      <header className="landing-header-bar ecollide-compact-header">
        <div className="landing-nav">
          <Link to="/" className="landing-brand" aria-label="Vayu home">
            <span className="landing-brand-icon" aria-hidden="true">
              <VayuMark size={22} />
            </span>
            <span className="landing-brand-text">Vayu</span>
          </Link>

          <nav className="landing-nav-pill" aria-label="Primary sections">
            <a href="#hero" className="landing-nav-link active">Home</a>
            <a href="#ecosystem" className="landing-nav-link">Ecosystem</a>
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
        {/* 1. Primary Solix-Inspired Wind-Hills Hero with White Cutout Stats */}
        <section id="hero" className="solix-showcase-section solix-primary-hero" aria-label="Carbon Solutions for a Greener Planet">
          <div className="solix-card">
            <div
              className="solix-card-bg"
              style={{ backgroundImage: `url(${solixWindHillsImg})` }}
              aria-hidden="true"
            />
            <div className="solix-card-scrim" aria-hidden="true" />

            <div className="solix-card-top">
              <Link to="/" className="solix-brand">
                <span className="solix-brand-icon" aria-hidden="true">
                  <VayuMark size={18} />
                </span>
                <span>Vayu</span>
              </Link>
              <nav className="solix-nav" aria-label="Showcase links">
                <a href="#hero">Home</a>
                <a href="#carbon-tree">Footprint</a>
                <a href="#features-grid">Features</a>
                <a href="#solutions">Solutions</a>
                <a href="#collective">About Us</a>
              </nav>
              <div className="solix-top-right">
                {!isAuthenticated && (
                  <Link to="/login" className="solix-login-link">
                    Log in
                  </Link>
                )}
                <LanguageSelect className="solix-lang-select" />
                <Link to="/support" className="solix-contact-pill">
                  <span>Contact Us</span>
                  <span className="solix-circle-arrow light" aria-hidden="true">
                    <ArrowRightIcon size={12} />
                  </span>
                </Link>
              </div>
            </div>

            <div className="solix-card-body">
              <div className="solix-eyebrow">New AI Technology 2026</div>
              <h1 className="solix-title">
                Carbon Solutions for
                <br />
                a Greener Planet
              </h1>
              <p className="solix-desc">
                <strong>Starts With You</strong> - Discover personal &amp; team sustainability with our Gemini AI eco-coach and photo scanner.
              </p>
              <Link to={primaryTarget} className="solix-get-started">
                <span>{isAuthenticated ? 'Go to Workspace' : 'Start Tracking'}</span>
                <span className="solix-circle-arrow dark" aria-hidden="true">
                  <ArrowRightIcon size={12} />
                </span>
              </Link>
            </div>

            <div className="solix-stats-cutout">
              <div className="solix-stat-item">
                <div className="solix-stat-value">100</div>
                <div className="solix-stat-label">Indian &amp; global languages supported</div>
              </div>
              <div className="solix-stat-item">
                <div className="solix-stat-value">4</div>
                <div className="solix-stat-label">Core footprint categories tracked</div>
              </div>
              <div className="solix-stat-item">
                <div className="solix-stat-value">24/7</div>
                <div className="solix-stat-label">Gemini Eco-Coach &amp; Photo Scan</div>
              </div>
            </div>
          </div>
        </section>

        {/* 1a. Centered Dark Carbon Footprint Hero + 3D Tree */}
        <section id="carbon-tree" className="vayu-tree-hero">
          <div className="vayu-tree-inner">
            <h2 className="vayu-tree-heading">
              YOUR <span className="vayu-tree-mint">CARBON</span> FOOTPRINT
            </h2>
            <p className="vayu-tree-sub">
              Join a global movement toward sustainability. Monitor your carbon emissions in real time
              and discover practical ways to reduce your daily footprint.
            </p>
            <div className="vayu-tree-actions">
              <Link to={primaryTarget} className="vayu-tree-btn-primary">
                Calculate Footprints
              </Link>
              <Link to={isAuthenticated ? primaryTarget : '/register'} className="vayu-tree-btn-outline">
                Get Started
              </Link>
            </div>
            <div className="vayu-tree-stage">
              <img src={vayuHeroTreeImg} alt="Stylized green sustainability tree" className="vayu-tree-img" />
            </div>
          </div>
        </section>

        {/* 1b. Features We Provide 2x2 Bento */}
        <section id="features-grid" className="vayu-features-provide">
          <div className="landing-container">
            <h2 className="vayu-steps-heading">FEATURES WE PROVIDE</h2>
            <p className="vayu-steps-sub">All-in-one carbon tracking for individuals, families, and organizations.</p>
            <div className="vayu-provide-grid">
              <article className="vayu-provide-card">
                <div>
                  <h3>REAL-TIME EMISSION CALCULATOR</h3>
                  <p>Calculate transport, power, food, and shopping CO2e with transparent emission factors.</p>
                </div>
                <span className="vayu-provide-icon" aria-hidden="true"><BarChartIcon size={20} /></span>
              </article>
              <article className="vayu-provide-card">
                <div>
                  <h3>SUSTAINABILITY DASHBOARD</h3>
                  <p>Visual heatmaps, monthly CSV sheets, Wrapped cards, and 7-day email digests.</p>
                </div>
                <span className="vayu-provide-icon" aria-hidden="true"><TrendingUpIcon size={20} /></span>
              </article>
              <article className="vayu-provide-card">
                <div>
                  <h3>GEMINI AI PHOTO SCAN &amp; CHAT</h3>
                  <p>Upload any photo for automatic emission estimation or chat live with Vayu Eco-Coach.</p>
                </div>
                <span className="vayu-provide-icon" aria-hidden="true"><LightbulbIcon size={20} /></span>
              </article>
              <article className="vayu-provide-card is-dark">
                <div>
                  <h3>ORGANIZATION &amp; SUPPORT HUB</h3>
                  <p>Team invite codes, shared org analytics, and two-tier member-to-admin ticket escalation.</p>
                </div>
                <span className="vayu-provide-icon" aria-hidden="true"><ShieldCheckIcon size={20} /></span>
              </article>
            </div>
          </div>
        </section>

        {/* 1d. Solutions Built For Everyone */}
        <section id="solutions" className="vayu-solutions-band">
          <div className="landing-container vayu-solutions-inner">
            <h2 className="vayu-solutions-heading">SOLUTIONS BUILT FOR EVERYONE</h2>
            <p className="vayu-solutions-sub">Whether you are a personal tracker or an organization, Vayu scales with you.</p>

            <div className="vayu-audience-switch" role="group" aria-label="Select audience">
              <button
                type="button"
                className={solutionAudience === 'INDIVIDUAL' ? 'is-active' : ''}
                onClick={() => setSolutionAudience('INDIVIDUAL')}
              >
                INDIVIDUAL
              </button>
              <button
                type="button"
                className={solutionAudience === 'BUSINESS' ? 'is-active' : ''}
                onClick={() => setSolutionAudience('BUSINESS')}
              >
                ORGANIZATION
              </button>
            </div>

            <div className="vayu-solutions-cards">
              <article className={`vayu-solution-box ${solutionAudience === 'INDIVIDUAL' ? 'is-selected' : ''}`}>
                <h3>INDIVIDUAL</h3>
                <p>Track daily emissions, commute impact, diet footprint, goals, and eco-badges across 100 languages.</p>
              </article>
              <article className={`vayu-solution-box ${solutionAudience === 'BUSINESS' ? 'is-selected' : ''}`}>
                <h3>ORGANIZATION</h3>
                <p>Generate team emission reports, invite members with codes, and manage member support tickets.</p>
              </article>
            </div>

            <div className="vayu-tree-actions" style={{ marginTop: '24px' }}>
              <Link to={primaryTarget} className="vayu-tree-btn-primary">
                Explore Workspace
              </Link>
              <Link to="/support" className="vayu-tree-btn-outline">
                Contact Support
              </Link>
            </div>
          </div>
        </section>

        {/* 1b. Ecollide-Inspired Eco-System Pillar Strip */}
        <section id="ecosystem" className="landing-ecosystem-band">
          <div className="landing-container">
            <div className="ecosystem-grid">
              <article className="ecosystem-node">
                <span className="ecosystem-num">01</span>
                <h3>Personal Carbon Ledger</h3>
                <p>Track commutes, power, meals, and purchases online or offline with transparent factors.</p>
              </article>
              <article className="ecosystem-node">
                <span className="ecosystem-num">02</span>
                <h3>Gemini AI &amp; Photo Scan</h3>
                <p>Upload any photo for instant CO2e estimation or chat live with Vayu Eco-Coach.</p>
              </article>
              <article className="ecosystem-node">
                <span className="ecosystem-num">03</span>
                <h3>Organization Carbon Hub</h3>
                <p>Unite teams with invite codes, shared dashboards, and two-tier support routing.</p>
              </article>
              <article className="ecosystem-node">
                <span className="ecosystem-num">04</span>
                <h3>Wrapped &amp; Weekly Digests</h3>
                <p>Receive 7-day HTML summaries, monthly CSV sheets, and interactive Wrapped cards.</p>
              </article>
            </div>
          </div>
        </section>

        {/* 1c. Interactive 3D Earth Showcase */}
        <section className="landing-earth-showcase">
          <div className="landing-container landing-earth-grid">
            <div>
              <span className="section-eyebrow">LIVE PLANETARY CONTEXT</span>
              <h2 className="section-display-title">
                See Every Choice <span className="title-mint">In Context.</span>
              </h2>
              <p className="section-subcopy" style={{ margin: '12px 0 0 0', textAlign: 'left' }}>
                Explore how daily transport, clean energy, food, and mindful consumption connect to a shared global footprint.
              </p>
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

        {showGameSection && (
          <section className="landing-section" aria-labelledby="landing-game-heading">
            <div className="landing-section-inner" style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto', padding: '48px 24px' }}>
              <span className="section-eyebrow">INTERACTIVE QUIZ</span>
              <h2 id="landing-game-heading" className="landing-cta-title" style={{ fontSize: '28px', marginBottom: '12px' }}>
                Guess the footprint
              </h2>
              <p className="landing-cta-sub" style={{ marginBottom: '20px' }}>
                Compare everyday transport, electricity, and meal options using published active and verified emission factors.
              </p>
              <Link to="/game" className="landing-btn-horizon">
                <span>Play the 5-round quiz</span>
                <ArrowRightIcon size={14} />
              </Link>
            </div>
          </section>
        )}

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
