import React from 'react';
import SegmentedControl from '../common/SegmentedControl';
import Button from '../common/Button';
import Alert from '../common/Alert';
import { CategoryIcon } from '../common/VayuIcons';

export const PRESET_OPTIONS = [
  { value: '7', label: 'Past 7 days' },
  { value: '30', label: 'Past 30 days' },
  { value: '90', label: 'Past 90 days' }
];

export const GRANULARITY_OPTIONS = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' }
];

export const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All categories' },
  { value: 'TRANSPORTATION', label: 'Transportation' },
  { value: 'ELECTRICITY', label: 'Electricity' },
  { value: 'FOOD', label: 'Food' },
  { value: 'SHOPPING', label: 'Shopping' }
];

export const CATEGORY_LABELS = {
  TRANSPORTATION: 'Transportation',
  ELECTRICITY: 'Electricity',
  FOOD: 'Food and diet',
  SHOPPING: 'Shopping and goods'
};

export function computeDaysInclusive(fromStr, toStr) {
  if (!fromStr || !toStr) return 30;
  const start = new Date(`${fromStr}T00:00:00`);
  const end = new Date(`${toStr}T00:00:00`);
  const diffMs = end.getTime() - start.getTime();
  return Math.max(1, Math.round(diffMs / 86400000) + 1);
}

export default function AnalyticsFilterBar({
  idPrefix = 'analytics',
  ariaLabel = 'Analytics filters',
  preset,
  onPresetChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  todayMax,
  selectedCategory,
  onCategoryChange,
  granularity,
  onGranularityChange,
  onReset,
  filterError = '',
  presetOptions = PRESET_OPTIONS
}) {
  return (
    <section className="studio-panel" style={{ padding: '16px 20px', marginBottom: '24px' }} aria-label={ariaLabel}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
          <div>
            <span style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Quick range
            </span>
            <SegmentedControl
              options={presetOptions}
              value={preset === 'CUSTOM' ? '' : preset}
              onChange={onPresetChange}
              ariaLabel="Quick date range presets"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-from-date`} style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              From date
            </label>
            <input
              id={`${idPrefix}-from-date`}
              type="date"
              className="form-input"
              value={fromDate}
              max={toDate || todayMax}
              onChange={(e) => onFromDateChange(e.target.value)}
              style={{ height: '36px', padding: '0 10px', fontSize: '13px' }}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-to-date`} style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              To date
            </label>
            <input
              id={`${idPrefix}-to-date`}
              type="date"
              className="form-input"
              value={toDate}
              min={fromDate}
              max={todayMax}
              onChange={(e) => onToDateChange(e.target.value)}
              style={{ height: '36px', padding: '0 10px', fontSize: '13px' }}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-category-filter`} style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Category
            </label>
            <select
              id={`${idPrefix}-category-filter`}
              className="form-select"
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              style={{ height: '36px', padding: '0 28px 0 10px', fontSize: '13px', minWidth: '155px' }}
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Granularity
            </span>
            <SegmentedControl
              options={GRANULARITY_OPTIONS}
              value={granularity}
              onChange={onGranularityChange}
              ariaLabel="Trend granularity"
            />
          </div>
        </div>

        <Button variant="secondary" onClick={onReset}>
          Reset filters
        </Button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--color-border)', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginRight: '4px' }}>
          Filter by category:
        </span>
        {CATEGORY_OPTIONS.map((opt) => {
          const active = selectedCategory === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onCategoryChange(opt.value)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                fontSize: '12.5px',
                fontWeight: active ? 600 : 500,
                borderRadius: '4px',
                cursor: 'pointer',
                border: `1px solid ${active ? 'var(--color-green-700, #1D3A33)' : 'var(--color-border)'}`,
                backgroundColor: active ? 'var(--color-green-50)' : 'var(--color-surface)',
                color: active ? 'var(--color-green-800)' : 'var(--color-text-muted)',
                transition: 'background-color 120ms ease, border-color 120ms ease'
              }}
            >
              {opt.value !== 'ALL' && <CategoryIcon category={opt.value} size={13} />}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {filterError && (
        <div style={{ marginTop: '12px' }}>
          <Alert variant="danger">{filterError}</Alert>
        </div>
      )}
    </section>
  );
}
