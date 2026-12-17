import React from 'react';
import ChartAxisLegend from './ChartAxisLegend';

const GRANULARITY_X_LABELS = {
  DAILY: 'Date (Daily)',
  WEEKLY: 'Time period (Weekly)',
  MONTHLY: 'Time period (Monthly)'
};

function extractBucketLabel(item, index) {
  if (!item || typeof item !== 'object') return `#${index + 1}`;
  return item.periodKey || item.date || item.startDate || `#${index + 1}`;
}

/**
 * Clean SVG trend line graph showing emissions over time with explicit X/Y axes,
 * scale ticks, optional baseline reference line, and axis criteria legend.
 */
export default function Sparkline({
  data = [],
  baseline = null,
  width = 260,
  height = 70,
  strokeColor = '#166534',
  granularity = '',
  xAxisLabel = '',
  yAxisLabel = 'Emissions (kg CO2e)',
  className = ''
}) {
  if (!data || data.length === 0) {
    return (
      <div className={`sparkline-empty ${className}`}>
        <span>No trend data available</span>
      </div>
    );
  }

  // Extract numerical values from either numbers or TrendBucket DTOs
  const values = data.map((d) => {
    if (typeof d === 'number') return d;
    if (d && d.totalKgCo2e !== undefined && d.totalKgCo2e !== null) return Number(d.totalKgCo2e) || 0;
    if (d && d.totalKg !== undefined && d.totalKg !== null) return Number(d.totalKg) || 0;
    return 0;
  });
  const baselineVal = baseline !== null && baseline !== undefined ? Number(baseline) : null;

  const allValues = baselineVal !== null ? [...values, baselineVal] : values;
  const minVal = Math.min(0, ...allValues);
  const maxVal = Math.max(1, ...allValues);
  const range = maxVal - minVal || 1;

  const padLeft = 40;
  const padRight = 12;
  const padTop = 12;
  const padBottom = 22;
  const graphWidth = Math.max(40, width - padLeft - padRight);
  const graphHeight = Math.max(24, height - padTop - padBottom);

  const getX = (index) => {
    if (values.length <= 1) return padLeft + graphWidth / 2;
    return padLeft + (index / (values.length - 1)) * graphWidth;
  };

  const getY = (val) => {
    return padTop + graphHeight - ((val - minVal) / range) * graphHeight;
  };

  // Generate SVG path
  const points = values.map((val, idx) => `${getX(idx).toFixed(1)},${getY(val).toFixed(1)}`);
  const pathD = points.length > 0 ? `M ${points.join(' L ')}` : '';

  const lastIndex = values.length - 1;
  const lastX = getX(lastIndex);
  const lastY = getY(values[lastIndex]);
  const lastVal = values[lastIndex];

  const baselineY = baselineVal !== null ? getY(baselineVal) : null;
  const axisBottomY = padTop + graphHeight;
  const firstTick = extractBucketLabel(data[0], 0);
  const lastTick = extractBucketLabel(data[lastIndex], lastIndex);
  const resolvedXAxis =
    xAxisLabel ||
    GRANULARITY_X_LABELS[String(granularity || '').toUpperCase()] ||
    'Time period (chronological dates)';

  return (
    <div className={`sparkline-wrapper ${className}`}>
      <svg
        role="img"
        aria-label={`Trend graph showing ${yAxisLabel} on Y-axis versus ${resolvedXAxis} on X-axis (${values.length} points, latest ${lastVal.toFixed(1)} kg)`}
        viewBox={`0 0 ${width} ${height}`}
        className="sparkline-svg"
      >
        {/* Y-axis and X-axis reference lines */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={axisBottomY}
          stroke="#CBD5E1"
          strokeWidth="1"
        />
        <line
          x1={padLeft}
          y1={axisBottomY}
          x2={width - padRight}
          y2={axisBottomY}
          stroke="#CBD5E1"
          strokeWidth="1"
        />

        {/* Y-axis min/max scale labels */}
        <text x={padLeft - 4} y={padTop + 4} textAnchor="end" className="sparkline-axis-tick">
          {maxVal >= 100 ? maxVal.toFixed(0) : maxVal.toFixed(1)}
        </text>
        <text x={padLeft - 4} y={axisBottomY} textAnchor="end" className="sparkline-axis-tick">
          {minVal.toFixed(0)}
        </text>

        {/* X-axis start/end labels */}
        <text x={padLeft} y={height - 5} textAnchor="start" className="sparkline-axis-tick">
          {firstTick}
        </text>
        {values.length > 1 && lastTick !== firstTick && (
          <text x={width - padRight} y={height - 5} textAnchor="end" className="sparkline-axis-tick">
            {lastTick}
          </text>
        )}

        {/* Optional baseline reference line */}
        {baselineY !== null && (
          <line
            x1={padLeft}
            y1={baselineY}
            x2={width - padRight}
            y2={baselineY}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* Trend line */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Last data point marker */}
        {values.length > 0 && (
          <circle
            cx={lastX}
            cy={lastY}
            r="3.5"
            fill={strokeColor}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        )}
      </svg>
      <div className="sparkline-footer">
        <span className="sparkline-last-value">Latest: {lastVal.toFixed(2)} kg</span>
        {baselineVal !== null && (
          <span className="sparkline-baseline-label">Baseline: {baselineVal.toFixed(2)} kg</span>
        )}
      </div>
      <ChartAxisLegend xAxis={resolvedXAxis} yAxis={yAxisLabel} compact />
    </div>
  );
}

