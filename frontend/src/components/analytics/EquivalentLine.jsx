import React from 'react';

/**
 * Factual equivalent comparison line based on petrol car emissions.
 * Uses official benchmark factor of 0.170 kg CO2e per km.
 */
export default function EquivalentLine({
  petrolCarKm = 0,
  totalKg = null,
  className = ''
}) {
  const kmNum = Number(petrolCarKm) || 0;

  if (kmNum <= 0) {
    return null;
  }

  return (
    <div className={`equivalent-line ${className}`}>
      <span className="equivalent-text">
        Equivalent to driving <strong>{kmNum.toLocaleString(undefined, { maximumFractionDigits: 1 })} km</strong> in an average petrol car.
      </span>
    </div>
  );
}

