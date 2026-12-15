import React from 'react';

/**
 * Geometric SVG badge marks for the 5 platform milestones.
 * Strictly geometric, no emoji, distinct earned and locked visual states.
 */
export default function BadgeMark({
  code,
  earned = false,
  size = 44,
  className = ''
}) {
  const strokeColor = earned ? '#166534' : '#94A3B8';
  const fillColor = earned ? '#E3EDE7' : '#F1F5F3';
  const accentColor = earned ? '#2E6B56' : '#CBD5E1';

  const renderShape = () => {
    switch (code) {
      case 'FIRST_ACTIVITY':
        // Geometric rising sprout emblem inside precision circle
        return (
          <g>
            <circle
              cx="24"
              cy="24"
              r="18"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <polygon
              points="24,10 34,26 27,26 27,36 21,36 21,26 14,26"
              fill={accentColor}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'STREAK_7_DAYS':
        // Geometric 8-pointed star / diamond facet
        return (
          <g>
            <polygon
              points="24,4 30,18 44,24 30,30 24,44 18,30 4,24 18,18"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="24" r="5" fill={accentColor} />
          </g>
        );

      case 'FIRST_GOAL_ACHIEVED':
        // Geometric nested concentric diamonds
        return (
          <g>
            <rect
              x="8"
              y="8"
              width="32"
              height="32"
              transform="rotate(45 24 24)"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="14"
              y="14"
              width="20"
              height="20"
              transform="rotate(45 24 24)"
              fill="none"
              stroke={accentColor}
              strokeWidth="2"
            />
            <circle cx="24" cy="24" r="3" fill={strokeColor} />
          </g>
        );

      case 'REDUCTION_10_KG':
        // Geometric seed chevron
        return (
          <g>
            <circle
              cx="24"
              cy="24"
              r="18"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <path
              d="M 24,10 C 24,10 14,20 14,28 C 14,33 18,38 24,38 C 30,38 34,33 34,28 C 34,20 24,10 24,10 Z"
              fill="none"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="24" y1="16" x2="24" y2="34" stroke={strokeColor} strokeWidth="1.5" />
          </g>
        );

      case 'REDUCTION_25_KG':
        // Geometric double hexagon
        return (
          <g>
            <polygon
              points="24,6 39,15 39,33 24,42 9,33 9,15"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="24,14 33,19 33,29 24,34 15,29 15,19"
              fill="none"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="24" r="3" fill={strokeColor} />
          </g>
        );

      case 'REDUCTION_50_KG':
        // Geometric layered shield
        return (
          <g>
            <path
              d="M 24,6 L 40,12 L 40,26 C 40,35 24,42 24,42 C 24,42 8,35 8,26 L 8,12 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M 24,14 L 34,18 L 34,26 C 34,31 24,35 24,35 C 24,35 14,31 14,26 L 14,18 Z"
              fill="none"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line x1="24" y1="14" x2="24" y2="35" stroke={strokeColor} strokeWidth="1.5" />
          </g>
        );

      case 'CHALLENGE_FIRST':
        return (
          <g>
            <polygon
              points="24,6 40,18 34,38 14,38 8,18"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="24,14 31,20 28,29 20,29 17,20"
              fill={accentColor}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'CHALLENGE_FIVE':
        return (
          <g>
            <polygon
              points="24,4 39,12 39,28 24,42 9,28 9,12"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="24,12 33,18 30,29 18,29 15,18"
              fill="none"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="22" r="3" fill={strokeColor} />
          </g>
        );

      default:
        // Default geometric circle mark
        return (
          <circle
            cx="24"
            cy="24"
            r="18"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
          />
        );
    }
  };

  return (
    <div
      className={`badge-mark-wrapper ${earned ? 'earned' : 'locked'} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        role="img"
        aria-label={`${code} badge (${earned ? 'Earned' : 'Locked'})`}
      >
        {renderShape()}
      </svg>
    </div>
  );
}

