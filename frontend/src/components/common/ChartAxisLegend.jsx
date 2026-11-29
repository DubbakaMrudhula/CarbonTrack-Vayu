import React from 'react';

/**
 * Displays explicit X-axis and Y-axis criteria for charts, bar plots,
 * sparklines, and activity grids across Vayu.
 */
export default function ChartAxisLegend({
  xAxis,
  yAxis,
  className = '',
  compact = false
}) {
  if (!xAxis && !yAxis) return null;

  return (
    <div
      className={`chart-axis-legend ${compact ? 'is-compact' : ''} ${className}`.trim()}
      aria-label={`Chart axes: X-axis is ${xAxis || 'not specified'}; Y-axis is ${yAxis || 'not specified'}`}
    >
      {xAxis && (
        <span className="chart-axis-item">
          <strong className="chart-axis-tag">X-axis:</strong> {xAxis}
        </span>
      )}
      {yAxis && (
        <span className="chart-axis-item">
          <strong className="chart-axis-tag">Y-axis:</strong> {yAxis}
        </span>
      )}
    </div>
  );
}
