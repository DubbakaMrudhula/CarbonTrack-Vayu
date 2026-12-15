export const MEDAL_SPECS = {
  FIRST_ACTIVITY: {
    shape: 'medallion',
    shelfIndex: 0,
    metalColor: 0x16a34a,
    accentColor: 0xf2c14e,
    ringCount: 1,
    emblem: 'prism'
  },
  STREAK_7_DAYS: {
    shape: 'octagram',
    shelfIndex: 0,
    metalColor: 0x15803d,
    accentColor: 0xf2c14e,
    ringCount: 2,
    emblem: 'diamond'
  },
  FIRST_GOAL_ACHIEVED: {
    shape: 'hex',
    shelfIndex: 0,
    metalColor: 0x22c55e,
    accentColor: 0xf2c14e,
    ringCount: 2,
    emblem: 'ring'
  },
  REDUCTION_10_KG: {
    shape: 'medallion',
    shelfIndex: 1,
    metalColor: 0x166534,
    accentColor: 0x86efac,
    ringCount: 1,
    emblem: 'droplet'
  },
  REDUCTION_25_KG: {
    shape: 'hex',
    shelfIndex: 1,
    metalColor: 0x15803d,
    accentColor: 0xf2c14e,
    ringCount: 2,
    emblem: 'core'
  },
  REDUCTION_50_KG: {
    shape: 'shield',
    shelfIndex: 1,
    metalColor: 0x14532d,
    accentColor: 0xf2c14e,
    ringCount: 3,
    emblem: 'crown'
  },
  CHALLENGE_FIRST: {
    shape: 'pentagon',
    shelfIndex: 2,
    metalColor: 0x16a34a,
    accentColor: 0xf2c14e,
    ringCount: 1,
    emblem: 'star'
  },
  CHALLENGE_FIVE: {
    shape: 'octagram',
    shelfIndex: 2,
    metalColor: 0x14532d,
    accentColor: 0xf2c14e,
    ringCount: 3,
    emblem: 'star'
  }
};

export function getMedalSpec(code, index = 0) {
  if (code && MEDAL_SPECS[code]) {
    return MEDAL_SPECS[code];
  }
  const shapes = ['medallion', 'hex', 'pentagon', 'octagram'];
  return {
    shape: shapes[index % shapes.length],
    shelfIndex: Math.floor(index / 4) % 3,
    metalColor: 0x15803d,
    accentColor: 0xf2c14e,
    ringCount: 1,
    emblem: 'core'
  };
}
