import React from 'react';
import ChartAxisLegend from './ChartAxisLegend';

/**
 * Horizontal progress track showing goal progress against weekly ticks,
 * expected pace marker, and total carbon allowance limit.
 */
export default function ProgressTrack({
  periodDays = 30,
  daysElapsed = 1,
  actualTotal = 0,
  expectedTotal = 0,
  allowanceTotal = 0,
  status = 'ON_TRACK',
  className = ''
}) {
  const allowanceNum = Number(allowanceTotal) || 0;
  const actualNum = Number(actualTotal) || 0;
  const expectedNum = Number(expectedTotal) || 0;

  // Maximum scale value for visualization
  const maxScale = Math.max(allowanceNum * 1.25, actualNum * 1.05, 1);
  const actualPct = Math.min(100, Math.max(0, (actualNum / maxScale) * 100));
  const expectedPct = Math.min(100, Math.max(0, (expectedNum / maxScale) * 100));
  const allowancePct = Math.min(100, Math.max(0, (allowanceNum / maxScale) * 100));

  // Generate weekly tick marks
  const weeksCount = Math.floor(periodDays / 7);
  const weeklyTicks = [];
  for (let w = 1; w <= weeksCount; w++) {
    const day = w * 7;
    const tickPct = (day / periodDays) * 100;
    weeklyTicks.push({ week: w, day, tickPct });
  }

  // Map status to semantic color
  let statusClass = 'status-on-track';
  let statusText = 'On track';
  if (status === 'TOO_EARLY') {
    statusClass = 'status-early';
    statusText = 'Early in period';
  } else if (status === 'AT_RISK') {
    statusClass = 'status-at-risk';
    statusText = 'At risk';
  } else if (status === 'OFF_TRACK') {
    statusClass = 'status-off-track';
    statusText = 'Off track';
  }

  return (
    <div className={`progress-track-wrapper ${className}`}>
      <div className="progress-track-header">
        <div className="progress-track-legend">
          <span className="legend-item">
            <span className="legend-indicator legend-actual"></span>
            Actual: {actualNum.toFixed(1)} kg CO2e
          </span>
          <span className="legend-item">
            <span className="legend-indicator legend-expected"></span>
            Expected to date: {expectedNum.toFixed(1)} kg CO2e
          </span>
          <span className="legend-item">
            <span className="legend-indicator legend-allowance"></span>
            Total allowance: {allowanceNum.toFixed(1)} kg CO2e
          </span>
        </div>
        <span className={`progress-status-badge ${statusClass}`}>
          {statusText}
        </span>
      </div>

      <div className="progress-track-container" aria-label="Goal progress track">
        <div
          className={`progress-fill ${statusClass}`}
          style={{ width: `${actualPct}%` }}
        />

        {expectedPct > 0 && (
          <div
            className="progress-marker marker-expected"
            style={{ left: `${expectedPct}%` }}
            title={`Expected to date: ${expectedNum.toFixed(1)} kg`}
          />
        )}

        {allowancePct > 0 && (
          <div
            className="progress-marker marker-allowance"
            style={{ left: `${allowancePct}%` }}
            title={`Allowance ceiling: ${allowanceNum.toFixed(1)} kg`}
          />
        )}
      </div>

      <div className="progress-ticks-container">
        <span className="progress-tick-label tick-start">Day 1</span>
        {weeklyTicks.map((tick) => (
          <span
            key={tick.week}
            className="progress-tick-label tick-week"
            style={{ left: `${tick.tickPct}%` }}
          >
            W{tick.week}
          </span>
        ))}
        <span className="progress-tick-label tick-end">Day {periodDays}</span>
      </div>

      <ChartAxisLegend
        xAxis={`Cumulative emissions (0 - ${maxScale.toFixed(0)} kg CO2e) vs goal timeline (Day 1 - Day ${periodDays})`}
        yAxis="Goal series (Actual vs Expected pace & Allowance ceiling)"
        compact
      />
    </div>
  );
}

