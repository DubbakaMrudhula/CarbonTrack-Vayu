import React from 'react';

/**
 * Simple 3‑D (fallback) alert for electricity/energy activities.
 * Currently we do not have a complex 3‑D scene, so we display a static
 * emoji/illustration with the same UI pattern as Vehicle3DAlert.
 */
export default function Energy3DAlert({
  activityLabel = '',
  unit = '',
  factorKgCo2e = null,
  onDismiss = null,
  className = ''
}) {
  const badge = '⚡️ ELECTRICITY ENERGY';
  const title = 'Electricity Consumption: Powering Your Life';
  const tip = 'Choose renewable sources and reduce usage to lower CO₂e emissions. Smart meters and energy‑efficiency upgrades can make a big difference.';

  return (
    <div role="alert" aria-live="polite" className={`alert energy-3d-alert ${className}`}>
      <div className="energy-3d-alert-header">
        <div className="energy-3d-alert-badge">
          <span className="energy-3d-status-dot" aria-hidden="true" />
          <span>{badge}</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            className="energy-3d-alert-close"
            onClick={onDismiss}
            aria-label="Dismiss 3D energy alert"
            title="Dismiss this visual preview"
          >
            ✕
          </button>
        )}
      </div>

      <div className="energy-3d-alert-body">
        <div className="energy-3d-alert-content">
          <h3 className="energy-3d-alert-title">{title}</h3>
          <p className="energy-3d-alert-subtitle">
            <strong>Selected:</strong> {activityLabel || 'Electricity Usage'}
            {factorKgCo2e !== null && factorKgCo2e !== undefined && (
              <span className="energy-3d-factor-tag"> • {Number(factorKgCo2e).toFixed(4)} kg CO₂e / {unit || 'unit'}</span>
            )}
          </p>
          <div className="energy-3d-alert-tip">
            <span className="energy-3d-tip-icon" aria-hidden="true">💡</span>
            <span>{tip}</span>
          </div>
          <p className="energy-3d-alert-hint">Consider switching to green tariffs or installing solar panels.</p>
        </div>
        {/* Placeholder for future 3‑D canvas – currently shows a simple bulb emoji */}
        <div className="energy-3d-alert-viewport" style={{fontSize: '48px', textAlign: 'center'}}>
          ⚡️
        </div>
      </div>
    </div>
  );
}
