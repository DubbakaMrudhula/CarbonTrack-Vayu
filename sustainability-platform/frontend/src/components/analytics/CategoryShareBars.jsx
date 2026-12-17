import React from 'react';
import ChartAxisLegend from '../common/ChartAxisLegend';

const CATEGORY_META = {
  TRANSPORTATION: {
    label: 'Transportation',
    color: 'var(--color-cat-transport, #15803D)'
  },
  ELECTRICITY: {
    label: 'Electricity',
    color: 'var(--color-cat-electricity, #D97706)'
  },
  FOOD: {
    label: 'Food and diet',
    color: 'var(--color-cat-food, #0D9488)'
  },
  SHOPPING: {
    label: 'Shopping and goods',
    color: 'var(--color-cat-shopping, #475569)'
  }
};

/**
 * Clean category share bars showing breakdown of emissions across categories.
 * Solid fills, clear percentages, no gradients.
 */
export default function CategoryShareBars({
  categories = {},
  totalKg = 0,
  xAxisLabel = 'Share of total emissions (% and kg CO2e)',
  yAxisLabel = 'Activity category',
  className = ''
}) {
  const total = Number(totalKg) || 0;

  // Normalize entries: handle either object { TRANSPORTATION: 10 } or array
  const entries = Object.keys(CATEGORY_META).map((key) => {
    const rawVal = categories[key] !== undefined ? categories[key] : 0;
    const kg = Number(rawVal) || 0;
    const pct = total > 0 ? (kg / total) * 100 : 0;
    return {
      key,
      label: CATEGORY_META[key].label,
      color: CATEGORY_META[key].color,
      kg,
      pct
    };
  });

  return (
    <div className={`category-share-wrapper ${className}`}>
      {/* Stacked aggregate bar */}
      <div className="category-share-composite" role="progressbar" aria-label="Category emissions distribution">
        {entries.map((cat) => (
          <div
            key={cat.key}
            className="category-share-segment"
            style={{
              width: `${cat.pct}%`,
              backgroundColor: cat.color
            }}
            title={`${cat.label}: ${cat.kg.toFixed(1)} kg (${cat.pct.toFixed(0)}%)`}
          />
        ))}
      </div>

      {/* Individual category breakdown list */}
      <div className="category-share-list">
        {entries.map((cat) => (
          <div key={cat.key} className="category-share-item">
            <div className="category-share-meta">
              <span className="category-share-bullet" style={{ backgroundColor: cat.color }} />
              <span className="category-share-name">{cat.label}</span>
              <span className="category-share-value">{cat.kg.toFixed(1)} kg</span>
              <span className="category-share-pct">{cat.pct.toFixed(1)}%</span>
            </div>
            <div className="category-share-bar-bg">
              <div
                className="category-share-bar-fill"
                style={{
                  width: `${cat.pct}%`,
                  backgroundColor: cat.color
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <ChartAxisLegend xAxis={xAxisLabel} yAxis={yAxisLabel} compact />
    </div>
  );
}

