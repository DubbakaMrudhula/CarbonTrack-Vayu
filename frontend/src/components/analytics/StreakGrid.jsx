import React from 'react';
import ChartAxisLegend from '../common/ChartAxisLegend';

/**
 * 28-day activity streak grid arranged with Monday first.
 * Displays 3 shades without gradients and includes a screen-reader accessible list.
 */
export default function StreakGrid({
  breakdown = [],
  currentStreak = 0,
  longestStreak = 0,
  className = ''
}) {
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  // Ensure 28 days of data (supports both boolean[] and StreakDayDto[])
  const gridDays = Array.isArray(breakdown) && breakdown.length === 28
    ? breakdown.map((item) => (typeof item === 'object' && item !== null ? Boolean(item.logged) : Boolean(item)))
    : Array(28).fill(false);

  return (
    <div className={`streak-grid-wrapper ${className}`}>
      <div className="streak-stats-row">
        <div className="streak-stat">
          <span className="streak-stat-number">{currentStreak}</span>
          <span className="streak-stat-label">Current streak (days)</span>
        </div>
        <div className="streak-stat">
          <span className="streak-stat-number">{longestStreak}</span>
          <span className="streak-stat-label">Best streak (days)</span>
        </div>
      </div>

      <div className="streak-grid-container" aria-hidden="true">
        <div className="streak-grid-header">
          {dayLabels.map((lbl, idx) => (
            <span key={idx} className="streak-grid-col-label">
              {lbl}
            </span>
          ))}
        </div>
        <div className="streak-squares-grid">
          {gridDays.map((isLogged, idx) => {
            const isToday = idx === 27;
            const shadeClass = isLogged ? 'logged' : 'unlogged';
            const todayClass = isToday ? 'is-today' : '';
            return (
              <div
                key={idx}
                className={`streak-square ${shadeClass} ${todayClass}`}
                title={`Day ${idx + 1}: ${isLogged ? 'Activity logged' : 'No activity logged'}${isToday ? ' (Today)' : ''}`}
              />
            );
          })}
        </div>
      </div>

      <ChartAxisLegend
        xAxis="Day of week (Monday - Sunday)"
        yAxis="Rolling 4-week timeline (28 days)"
        compact
      />

      {/* Visually hidden accessible list for screen readers */}
      <ul className="sr-only">
        {gridDays.map((isLogged, idx) => (
          <li key={idx}>
            Day {idx + 1}: {isLogged ? 'Activity logged' : 'No activity logged'}
            {idx === 27 ? ' (Today)' : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

