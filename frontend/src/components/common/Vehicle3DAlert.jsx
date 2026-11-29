import React from 'react';
import Vehicle3DCanvas from './Vehicle3DCanvas';

/**
 * Robust detector that inspects group, type, and name to determine if
 * a transportation selection corresponds to 'train', 'plane', or 'car'.
 */
export function detectVehicleType({
  modeGroup = '',
  activityType = '',
  displayName = ''
} = {}) {
  const text = `${modeGroup} ${activityType} ${displayName}`.toLowerCase();

  // 1. Train / Rail / Metro
  if (
    text.includes('train') ||
    text.includes('rail') ||
    text.includes('metro') ||
    activityType === 'LOCAL_TRAIN' ||
    activityType === 'METRO' ||
    activityType === 'RAIL_LONG_DISTANCE'
  ) {
    return 'train';
  }

  // 2. Plane / Flight / Aviation / Air
  if (
    text.includes('flight') ||
    text.includes('plane') ||
    text.includes('air') ||
    text.includes('aviation') ||
    activityType.startsWith('FLIGHT')
  ) {
    return 'plane';
  }

  // 3. Car / Automobile
  if (
    text.includes('car') ||
    text.includes('cab') ||
    text.includes('taxi') ||
    activityType.startsWith('CAR_')
  ) {
    return 'car';
  }

  return null;
}

const VEHICLE_CONFIGS = {
  train: {
    badge: '🚆 ELECTRIC RAIL IN MOTION',
    title: 'Train in Motion: Low-Emission Rail Transit',
    tip: 'Rail transit produces up to 80% less CO₂e per passenger-km than driving solo. Electrified rail is one of the cleanest mass transit choices.',
    defaultSubtitle: 'Passenger Rail / Local Train Mode'
  },
  plane: {
    badge: '✈️ AVIATION IN FLIGHT',
    title: 'Aircraft in Flight: High-Altitude Air Travel',
    tip: 'Aviation emissions include high-altitude radiative forcing. Direct routing and choosing rail for trips under 500 km significantly cuts footprint.',
    defaultSubtitle: 'Aviation Flight Travel Mode'
  },
  car: {
    badge: '🚗 MOTOR VEHICLE IN MOTION',
    title: 'Vehicle on the Road: Personal Motor Transit',
    tip: 'Personal road vehicles are a primary driver of daily personal carbon. Carpooling, eco-driving, or switching to an EV cuts emissions substantially.',
    defaultSubtitle: 'Personal Automobile / Car Mode'
  }
};

/**
 * Vehicle3DAlert:
 * Alert-style banner component with an interactive moving 3D picture of
 * Train, Plane, or Car powered by Three.js.
 */
export default function Vehicle3DAlert({
  type,
  modeGroup = '',
  activityType = '',
  displayName = '',
  unit = '',
  factorKgCo2e = null,
  onDismiss = null,
  className = ''
}) {
  const resolvedType =
    type ||
    detectVehicleType({
      modeGroup,
      activityType,
      displayName
    });

  if (!resolvedType || !VEHICLE_CONFIGS[resolvedType]) {
    return null;
  }

  const config = VEHICLE_CONFIGS[resolvedType];
  const displayLabel = displayName || config.defaultSubtitle;

  return (
    <div
      role="region"
      aria-label={config.title}
      aria-live="polite"
      className={`alert vehicle-3d-alert vehicle-3d-alert-${resolvedType} ${className}`}
    >
      <div className="vehicle-3d-alert-header">
        <div className="vehicle-3d-alert-badge">
          <span className="vehicle-3d-status-dot" aria-hidden="true" />
          <span>{config.badge}</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            className="vehicle-3d-alert-close"
            onClick={onDismiss}
            aria-label="Dismiss 3D vehicle alert"
            title="Dismiss this visual preview"
          >
            ✕
          </button>
        )}
      </div>

      <div className="vehicle-3d-alert-body">
        <div className="vehicle-3d-alert-content">
          <h3 className="vehicle-3d-alert-title">{config.title}</h3>
          <p className="vehicle-3d-alert-subtitle">
            <strong>Selected:</strong> {displayLabel}
            {factorKgCo2e !== null && factorKgCo2e !== undefined && (
              <span className="vehicle-3d-factor-tag">
                {' '}• {Number(factorKgCo2e).toFixed(4)} kg CO₂e / {unit || 'unit'}
              </span>
            )}
          </p>

          <div className="vehicle-3d-alert-tip">
            <span className="vehicle-3d-tip-icon" aria-hidden="true">💡</span>
            <span>{config.tip}</span>
          </div>

          <p className="vehicle-3d-alert-hint">
            Drag the 3D scene to orbit and view from any angle.
          </p>
        </div>

        <div className="vehicle-3d-alert-viewport">
          <div className="vehicle-3d-stage-pill">
            <span className="vehicle-3d-live-dot" />
            <span>3D LIVE MOTION</span>
          </div>
          <Vehicle3DCanvas type={resolvedType} interactive={true} />
        </div>
      </div>
    </div>
  );
}
