export const STANDARD_QUANTITIES = {
  km: 10,
  'passenger-km': 10,
  kWh: 5,
  serving: 1,
  kg: 1,
  litre: 1,
  cup: 1,
  piece: 1,
  SCM: 1
};

export function filterEligibleGameFactors(factors = []) {
  return (factors || []).filter((f) => {
    if (!f || f.category === 'SHOPPING') return false;
    const stdQty = STANDARD_QUANTITIES[f.unit];
    if (!stdQty) return false;
    const val = Number(f.factorKgCo2e);
    return Number.isFinite(val) && val > 0 && Boolean(f.activityType);
  });
}

export function buildGameRounds(factors = [], maxRounds = 5) {
  const eligible = filterEligibleGameFactors(factors);
  if (eligible.length < 4) {
    return [];
  }

  const pairs = [];
  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i];
      const b = eligible[j];
      if (a.activityType === b.activityType) continue;
      const qA = STANDARD_QUANTITIES[a.unit];
      const qB = STANDARD_QUANTITIES[b.unit];
      const eA = qA * Number(a.factorKgCo2e);
      const eB = qB * Number(b.factorKgCo2e);
      const hi = Math.max(eA, eB);
      const lo = Math.min(eA, eB);
      if (lo > 0 && hi / lo >= 1.25) {
        pairs.push({
          left: { factor: a, quantity: qA, kg: eA },
          right: { factor: b, quantity: qB, kg: eB }
        });
      }
    }
  }

  if (pairs.length === 0) {
    return [];
  }

  // Deterministic well-distributed selection preferring varied pairs across list
  const selected = [];
  const usedPairs = new Set();
  const stride = Math.max(1, Math.floor(pairs.length / maxRounds));
  for (let idx = 0; idx < pairs.length && selected.length < maxRounds; idx += stride) {
    selected.push(pairs[idx]);
    usedPairs.add(idx);
  }
  for (let idx = 0; idx < pairs.length && selected.length < maxRounds; idx++) {
    if (!usedPairs.has(idx)) {
      selected.push(pairs[idx]);
    }
  }
  return selected;
}
