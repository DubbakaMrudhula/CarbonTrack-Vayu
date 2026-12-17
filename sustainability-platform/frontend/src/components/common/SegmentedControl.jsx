import React from 'react';

/**
 * Rectangular segmented control sharing an outer border with 4px radius.
 * No pill shapes, solid states, accessible keyboard and ARIA support.
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  name = 'segmented-control',
  ariaLabel = 'Select option',
  className = ''
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`segmented-control ${className}`}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={`segmented-control-btn ${isSelected ? 'active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

