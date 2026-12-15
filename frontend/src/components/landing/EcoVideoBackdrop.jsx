import React from 'react';
import aerialForestRoad from '../../assets/aerial-forest-road.jpg';

export default function EcoVideoBackdrop({ playing = true }) {
  return (
    <div className={`eco-video-stage ${playing ? 'is-playing' : 'is-paused'}`} aria-hidden="true">
      <div
        className="eco-aerial-road-bg"
        style={{ backgroundImage: `url(${aerialForestRoad})` }}
      />

      {/* Top-down white EV car driving smoothly up the aerial forest road */}
      <div className="eco-aerial-car-lane">
        <svg
          className="eco-aerial-car"
          viewBox="0 0 60 120"
          width="34"
          height="68"
        >
          <defs>
            <linearGradient id="aerialBeam" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="rgba(236, 253, 245, 0.55)" />
              <stop offset="100%" stopColor="rgba(236, 253, 245, 0)" />
            </linearGradient>
          </defs>
          {/* Soft headlight cone */}
          <polygon points="16,24 44,24 54,0 6,0" fill="url(#aerialBeam)" />
          {/* Shadow */}
          <rect x="11" y="24" width="38" height="74" rx="13" fill="rgba(0,0,0,0.34)" />
          {/* Car body */}
          <rect x="13" y="22" width="34" height="72" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
          {/* Panoramic roof & windshield */}
          <rect x="17" y="34" width="26" height="40" rx="7" fill="#0F172A" />
          <rect x="19" y="42" width="22" height="20" rx="4" fill="#1E293B" />
          {/* Headlights & taillights */}
          <rect x="16" y="23" width="7" height="3" rx="1.5" fill="#A7F3D0" />
          <rect x="37" y="23" width="7" height="3" rx="1.5" fill="#A7F3D0" />
          <rect x="17" y="91" width="6" height="2.5" rx="1" fill="#F87171" />
          <rect x="37" y="91" width="6" height="2.5" rx="1" fill="#F87171" />
        </svg>
      </div>

      <div className="eco-aerial-vignette" />
    </div>
  );
}
