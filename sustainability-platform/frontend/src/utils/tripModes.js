/**
 * Pure transportation mode strategy and manual distance helpers for Trip Map.
 * Groups come from emission_factors.mode_group.
 */

export function resolveTripModeStrategy(factor) {
  if (!factor) {
    return { strategy: 'MANUAL', noteKey: 'tripmap.noteManual' };
  }
  const group = String(factor.modeGroup || '').trim().toLowerCase();
  const type = String(factor.activityType || '').trim().toUpperCase();

  if (group === 'air') {
    return { strategy: 'STRAIGHT_LINE', noteKey: 'tripmap.noteAir' };
  }
  if (
    group === 'car (own)' ||
    group === 'cab or taxi' ||
    group === 'two-wheeler' ||
    group === 'three-wheeler' ||
    group === 'bus'
  ) {
    return { strategy: 'CAR', noteKey: 'tripmap.noteCarRoad' };
  }
  if (group === 'walking and cycling') {
    if (type.includes('CYCL') || type.includes('BIKE') || type.includes('BICYCLE')) {
      return { strategy: 'BIKE', noteKey: 'tripmap.noteBike' };
    }
    if (type.includes('WALK')) {
      return { strategy: 'FOOT', noteKey: 'tripmap.noteFoot' };
    }
    return { strategy: 'FOOT', noteKey: 'tripmap.noteFoot' };
  }
  // Rail and metro, Water, or any unknown mode group
  return { strategy: 'MANUAL', noteKey: 'tripmap.noteManual' };
}

export function validateManualDistance(rawValue, maxKm = 20000) {
  const cleaned = String(rawValue ?? '').trim();
  if (!cleaned) {
    return { valid: false, errorKey: 'tripmap.manualRequired', value: null };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return { valid: false, errorKey: 'tripmap.manualDecimals', value: null };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > maxKm) {
    return { valid: false, errorKey: 'tripmap.manualBounds', value: null };
  }
  return { valid: true, errorKey: null, value: num };
}

export function computeTripSummary({ oneWayKm = 0, roundTrip = false, factorKgCo2e = 0 }) {
  const baseKm = Number(oneWayKm) || 0;
  const effectiveKm = Number((roundTrip ? baseKm * 2 : baseKm).toFixed(2));
  const rate = Number(factorKgCo2e) || 0;
  const estimatedKgCo2e = Number((effectiveKm * rate).toFixed(4));
  return {
    oneWayKm: Number(baseKm.toFixed(2)),
    effectiveKm,
    estimatedKgCo2e
  };
}
