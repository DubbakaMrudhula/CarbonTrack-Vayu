import React from 'react';
import {
  CategoryIcon,
  VayuMark,
  TrendingUpIcon,
  ShieldCheckIcon,
  TargetIcon,
  GlobeIcon
} from '../common/VayuIcons';
import ChartAxisLegend from '../common/ChartAxisLegend';

export function ImpactCategoryIcon({ category }) {
  return <CategoryIcon category={category} size={18} />;
}

// Deterministic halftone dot coordinates forming continents inside a globe circle
const GLOBE_DOTS = (() => {
  const dots = [];
  const cx = 130;
  const cy = 130;
  const r = 92;
  const step = 8;
  for (let y = cy - r; y <= cy + r; y += step) {
    for (let x = cx - r; x <= cx + r; x += step) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > (r - 4) * (r - 4)) continue;
      const nx = dx / r;
      const ny = dy / r;
      // Organic continent-like silhouettes (Europe/Africa + Americas + Asia hint)
      const c1 = Math.hypot(nx - 0.12, (ny + 0.18) * 1.15) < 0.44;
      const c2 = Math.hypot((nx - 0.08) * 1.3, (ny - 0.34) * 0.9) < 0.32;
      const c3 = Math.hypot((nx + 0.56) * 1.25, (ny + 0.05) * 0.85) < 0.28;
      const c4 = Math.hypot((nx - 0.55) * 1.1, (ny + 0.02) * 1.1) < 0.30;
      const band = ny > 0.78;
      const wave = Math.sin(nx * 9 + ny * 7) > -0.25;
      if ((c1 || c2 || c3 || c4 || band) && wave) {
        dots.push({ x, y, bright: c1 || c2 });
      }
    }
  }
  return dots;
})();

export function DottedCommunityGlobe({ size = 260 }) {
  return (
    <svg
      viewBox="0 0 260 260"
      width={size}
      height={size}
      className="dotted-globe-svg"
      role="img"
      aria-label="Community globe dot matrix visual"
    >
      <defs>
        <radialGradient id="vayuGlobeBody" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#134E44" stopOpacity="0.9" />
          <stop offset="58%" stopColor="#082824" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#031312" stopOpacity="1" />
        </radialGradient>
        <radialGradient id="vayuGlobeHalo" cx="50%" cy="50%" r="50%">
          <stop offset="68%" stopColor="#34D399" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="130" cy="130" r="122" fill="url(#vayuGlobeHalo)" />
      <circle cx="130" cy="130" r="94" fill="url(#vayuGlobeBody)" stroke="#2DD4BF" strokeOpacity="0.4" strokeWidth="1.2" />

      <ellipse cx="130" cy="130" rx="122" ry="38" fill="none" stroke="#5EEAD4" strokeOpacity="0.22" strokeWidth="1" transform="rotate(-18 130 130)" />
      <ellipse cx="130" cy="130" rx="116" ry="34" fill="none" stroke="#34D399" strokeOpacity="0.18" strokeWidth="1" transform="rotate(24 130 130)" />

      {GLOBE_DOTS.map((d, i) => (
        <circle
          key={i}
          cx={d.x}
          cy={d.y}
          r={d.bright ? 2.1 : 1.5}
          fill={d.bright ? '#5EEAD4' : '#2DD4BF'}
          fillOpacity={d.bright ? 0.85 : 0.45}
        />
      ))}

      <circle cx="104" cy="96" r="2.8" fill="#FFFFFF" />
      <circle cx="142" cy="112" r="2.8" fill="#A7F3D0" />
      <circle cx="122" cy="156" r="2.6" fill="#FFFFFF" />
      <circle cx="174" cy="126" r="2.5" fill="#6EE7B7" />
    </svg>
  );
}

export function ImpactShowcaseMockup() {
  return (
    <div className="showcase-composition" aria-label="Vayu workspace interface preview">
      {/* Floating Card: Top-Left Pill */}
      <div className="float-card float-chip-tl" aria-hidden="true">
        <span className="float-chip-dot" />
        <span>Make progress personal</span>
      </div>

      {/* Floating Card: Bottom-Left Goal Ring */}
      <div className="float-card float-ring-bl" aria-hidden="true">
        <div className="float-card-head">
          <TargetIcon size={14} />
          <span>Monthly Goal</span>
        </div>
        <div className="mini-ring-wrap">
          <svg viewBox="0 0 64 64" width="64" height="64">
            <circle cx="32" cy="32" r="25" fill="none" stroke="rgba(94, 234, 212, 0.16)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r="25"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="107 157"
              transform="rotate(-90 32 32)"
            />
          </svg>
          <span className="mini-ring-val">68%</span>
        </div>
        <span className="float-card-caption">Illustrative preview</span>
      </div>

      {/* Floating Card: Right Category Bars */}
      <div className="float-card float-bars-tr" aria-hidden="true">
        <div className="float-card-head">
          <TrendingUpIcon size={14} />
          <span>Emissions by category</span>
        </div>
        <div className="mini-bars-list">
          <span style={{ height: '38%' }} />
          <span style={{ height: '66%' }} />
          <span style={{ height: '52%' }} />
          <span style={{ height: '84%' }} />
          <span style={{ height: '72%' }} />
          <span style={{ height: '92%' }} />
          <span style={{ height: '60%' }} />
        </div>
        <span className="float-card-caption">X: Category · Y: Share (%)</span>
      </div>

      {/* Floating Card: Bottom Recommendations */}
      <div className="float-card float-tips-bc" aria-hidden="true">
        <div className="float-card-head">
          <ShieldCheckIcon size={14} />
          <span>Recommendations</span>
        </div>
        <div className="skeleton-line wide" />
        <div className="skeleton-line mid" />
      </div>

      {/* Central Workspace Frame */}
      <div className="mockup-window">
        <div className="mockup-window-bar" aria-hidden="true">
          <div className="mockup-window-dots">
            <span />
            <span />
            <span />
          </div>
          <span className="mockup-window-title">Vayu Workspace</span>
          <span className="mockup-window-sub">Illustrative preview: sample telemetry</span>
        </div>

        <div className="mockup-frame">
          <div className="mockup-sidebar" aria-hidden="true">
            <div className="mockup-brand">
              <VayuMark size={15} />
            </div>
            <div className="mockup-nav-dot active" />
            <div className="mockup-nav-dot" />
            <div className="mockup-nav-dot" />
            <div className="mockup-nav-dot" />
          </div>

          <div className="mockup-main">
            <div className="mockup-main-head">
              <div>
                <div className="mockup-eyebrow-sm">EVERYDAY ACTIONS. LASTING CHANGE.</div>
                <div className="mockup-heading">Your impact, in perspective</div>
              </div>
            </div>

            <div className="mockup-tiles-row">
              <div className="mockup-stat-box">
                <span className="mockup-stat-title">Recorded emissions</span>
                <span className="mockup-stat-value">
                  32.8 <small>kg CO2e</small>
                </span>
              </div>
              <div className="mockup-stat-box">
                <span className="mockup-stat-title">Activities logged</span>
                <span className="mockup-stat-value">12</span>
              </div>
              <div className="mockup-stat-box">
                <span className="mockup-stat-title">Goal allowance used</span>
                <span className="mockup-stat-value">68%</span>
              </div>
            </div>

            <div className="mockup-bottom-grid">
              <div className="mockup-chart-card">
                <div className="mockup-chart-head">
                  <span className="mockup-chart-label">Your emissions over time</span>
                </div>
                <svg viewBox="0 0 320 100" fill="none" className="mockup-chart-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="showcaseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M8 78 C30 76, 42 60, 58 62 C76 64, 86 80, 102 76 C120 72, 130 42, 146 46 C164 50, 174 70, 190 66 C208 62, 220 26, 236 30 C254 34, 264 58, 280 50 C296 42, 304 16, 314 14 L314 96 L8 96 Z"
                    fill="url(#showcaseAreaGrad)"
                  />
                  <path
                    d="M8 78 C30 76, 42 60, 58 62 C76 64, 86 80, 102 76 C120 72, 130 42, 146 46 C164 50, 174 70, 190 66 C208 62, 220 26, 236 30 C254 34, 264 58, 280 50 C296 42, 304 16, 314 14"
                    stroke="#5EEAD4"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <ChartAxisLegend
                  xAxis="Time (daily entries)"
                  yAxis="Emissions (kg CO2e)"
                  compact
                />
              </div>

              <div className="mockup-chart-card">
                <div className="mockup-chart-head">
                  <span className="mockup-chart-label">Emissions by category</span>
                </div>
                <div className="mockup-cat-bars" aria-hidden="true">
                  <span style={{ height: '32%' }} />
                  <span style={{ height: '56%' }} />
                  <span style={{ height: '42%' }} />
                  <span style={{ height: '72%' }} />
                  <span style={{ height: '58%' }} />
                  <span style={{ height: '82%' }} />
                  <span style={{ height: '64%' }} />
                </div>
                <ChartAxisLegend
                  xAxis="Activity category"
                  yAxis="Share (%)"
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BentoWaveSparkline() {
  return (
    <div className="bento-wave-wrap">
      <svg viewBox="0 0 340 110" fill="none" className="bento-wave-svg" aria-hidden="true">
        <defs>
          <linearGradient id="bentoWaveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path
          d="M10 92 C32 88, 44 66, 62 70 C80 74, 92 92, 110 86 C128 80, 138 46, 158 50 C176 54, 186 78, 206 72 C226 66, 236 28, 256 32 C276 36, 286 68, 306 52 C320 40, 326 16, 334 12 L334 106 L10 106 Z"
          fill="url(#bentoWaveFill)"
        />
        <path
          d="M10 92 C32 88, 44 66, 62 70 C80 74, 92 92, 110 86 C128 80, 138 46, 158 50 C176 54, 186 78, 206 72 C226 66, 236 28, 256 32 C276 36, 286 68, 306 52 C320 40, 326 16, 334 12"
          stroke="#5EEAD4"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <ChartAxisLegend xAxis="Logged dates" yAxis="kg CO2e" compact />
    </div>
  );
}

export function AuroraHorizonBackdrop() {
  return (
    <svg
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMax slice"
      className="horizon-aurora-svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="horizonGlow" cx="50%" cy="88%" r="72%">
          <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.45" />
          <stop offset="42%" stopColor="#0D9488" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#031211" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="auroraCurtain" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.02" />
          <stop offset="50%" stopColor="#5EEAD4" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
        </linearGradient>
        <radialGradient id="planetBody" cx="50%" cy="18%" r="85%">
          <stop offset="0%" stopColor="#0D3B38" />
          <stop offset="45%" stopColor="#051D1C" />
          <stop offset="100%" stopColor="#020D0D" />
        </radialGradient>
      </defs>

      <rect width="1440" height="420" fill="url(#horizonGlow)" />
      <path d="M120 40 C380 180, 560 90, 740 240 L740 420 L120 420 Z" fill="url(#auroraCurtain)" />
      <path d="M580 10 C820 150, 1020 60, 1280 220 L1280 420 L580 420 Z" fill="url(#auroraCurtain)" />

      {/* Curved planetary Earth horizon */}
      <path d="M-120 420 Q720 185 1560 420 Z" fill="url(#planetBody)" />
      <path d="M-120 420 Q720 185 1560 420" fill="none" stroke="#5EEAD4" strokeOpacity="0.55" strokeWidth="2" />
      <path d="M-120 420 Q720 177 1560 420" fill="none" stroke="#34D399" strokeOpacity="0.20" strokeWidth="8" />

      {/* Subtle warm horizon cluster dots */}
      <circle cx="430" cy="364" r="1.8" fill="#FDE68A" fillOpacity="0.7" />
      <circle cx="445" cy="370" r="1.4" fill="#FDE68A" fillOpacity="0.5" />
      <circle cx="720" cy="336" r="2" fill="#A7F3D0" fillOpacity="0.65" />
      <circle cx="965" cy="356" r="1.8" fill="#FDE68A" fillOpacity="0.6" />
      <circle cx="1010" cy="370" r="1.5" fill="#FDE68A" fillOpacity="0.5" />
    </svg>
  );
}

// Keep export alias cleanly for any callers expecting Globe icon wrapper
export function GlobeBadgeIcon() {
  return <GlobeIcon size={16} />;
}
