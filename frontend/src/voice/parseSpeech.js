import { todayISO } from '../utils/formatters';

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19
};

const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

const UNIT_ALIASES = [
  ['passenger-km', 'passenger-km'],
  ['passenger km', 'passenger-km'],
  ['kilowatt hours', 'kWh'],
  ['kilowatt hour', 'kWh'],
  ['kilowatt-hour', 'kWh'],
  ['kilowatt-hours', 'kWh'],
  ['kwh', 'kWh'],
  ['units', 'kWh'],
  ['unit', 'kWh'],
  ['kilometres', 'km'],
  ['kilometre', 'km'],
  ['kilometers', 'km'],
  ['kilometer', 'km'],
  ['kms', 'km'],
  ['km', 'km'],
  ['litres', 'litre'],
  ['litre', 'litre'],
  ['liters', 'litre'],
  ['liter', 'litre'],
  ['kilograms', 'kg'],
  ['kilogram', 'kg'],
  ['kgs', 'kg'],
  ['kg', 'kg'],
  ['servings', 'serving'],
  ['serving', 'serving'],
  ['plates', 'serving'],
  ['plate', 'serving'],
  ['cups', 'cup'],
  ['cup', 'cup'],
  ['pieces', 'piece'],
  ['piece', 'piece'],
  ['rupees', 'INR'],
  ['rupee', 'INR'],
  ['inr', 'INR'],
  ['dollars', 'USD'],
  ['dollar', 'USD'],
  ['usd', 'USD']
];

const KEYWORD_ALIASES = {
  metro: ['metro', 'rail'],
  bus: ['bus'],
  train: ['train', 'rail'],
  auto: ['auto', 'rickshaw', 'three-wheeler'],
  rickshaw: ['rickshaw', 'auto', 'three-wheeler'],
  taxi: ['cab', 'taxi'],
  cab: ['cab', 'taxi'],
  flight: ['flight', 'air'],
  plane: ['flight', 'air'],
  car: ['car', 'petrol', 'diesel', 'cng', 'hybrid', 'electric'],
  bike: ['two-wheeler', 'motorcycle', 'scooter', 'cycling'],
  scooter: ['scooter', 'two-wheeler'],
  motorcycle: ['motorcycle', 'two-wheeler'],
  thali: ['thali'],
  rice: ['rice', 'biryani'],
  milk: ['milk'],
  tea: ['tea'],
  coffee: ['coffee']
};

function shiftDays(isoDate, delta) {
  const base = new Date(`${isoDate}T00:00:00`);
  base.setDate(base.getDate() + delta);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractNumber(transcript) {
  if (!transcript) return null;
  const digitMatch = transcript.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) {
    const n = parseFloat(digitMatch[1]);
    if (!isNaN(n) && n > 0 && n <= 100000) return n;
  }

  const tokens = transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let found = false;
  let total = 0;
  let current = 0;

  for (const tok of tokens) {
    if (tok === 'and' && found) continue;
    if (ONES[tok] !== undefined) {
      current += ONES[tok];
      found = true;
    } else if (TENS[tok] !== undefined) {
      current += TENS[tok];
      found = true;
    } else if (tok === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      found = true;
    } else if (found) {
      break;
    }
  }

  total += current;
  if (found && total > 0 && total <= 999) return total;
  return null;
}

export function extractUnitHint(transcript) {
  if (!transcript) return null;
  const normalized = transcript.toLowerCase();
  for (const [phrase, unit] of UNIT_ALIASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|\\s|\\d)${escaped}($|\\s|[.,])`, 'i');
    if (re.test(normalized)) {
      return unit;
    }
  }
  return null;
}

export function extractDate(transcript, referenceToday = todayISO()) {
  if (!transcript) return null;
  const lower = transcript.toLowerCase();
  if (lower.includes('yesterday') || lower.includes('कल') || lower.includes('నిన్న')) {
    return shiftDays(referenceToday, -1);
  }
  if (lower.includes('today') || lower.includes('आज') || lower.includes('ఈరోజు')) {
    return referenceToday;
  }
  return null;
}

function tokenize(str) {
  if (!str) return [];
  return String(str)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 2);
}

export function parseSpeech(transcript, factors = [], lang = 'en', referenceToday = todayISO()) {
  const cleanTranscript = (transcript || '').trim();
  const quantity = extractNumber(cleanTranscript);
  const unitHint = extractUnitHint(cleanTranscript);
  const logDate = extractDate(cleanTranscript, referenceToday);

  const spokenTokens = tokenize(cleanTranscript);
  const expandedTokens = new Set(spokenTokens);
  for (const tok of spokenTokens) {
    if (KEYWORD_ALIASES[tok]) {
      KEYWORD_ALIASES[tok].forEach((a) => expandedTokens.add(a));
    }
  }

  const activeFactors = (factors || []).filter((f) => f && f.active !== false);
  const scored = [];

  for (const f of activeFactors) {
    const hayTokens = new Set([
      ...tokenize(f.displayName),
      ...tokenize(f.displayNameHi),
      ...tokenize(f.displayNameTe),
      ...tokenize(f.modeGroup),
      ...tokenize((f.activityType || '').replace(/_/g, ' '))
    ]);

    let score = 0;
    for (const tok of spokenTokens) {
      if (hayTokens.has(tok)) {
        score += 2;
      }
    }
    for (const tok of expandedTokens) {
      if (!spokenTokens.includes(tok) && hayTokens.has(tok)) {
        score += 1;
      }
    }
    if (score > 0 && unitHint && f.unit === unitHint) {
      score += 0.5;
    }
    if (score > 0) {
      scored.push({ factor: f, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  let status = 'NONE';
  let selected = null;
  let candidates = [];

  if (scored.length === 1) {
    status = 'MATCHED';
    selected = scored[0].factor;
    candidates = [scored[0].factor];
  } else if (scored.length > 1) {
    const top = scored[0];
    const second = scored[1];
    if (top.score >= second.score + 1.0) {
      status = 'MATCHED';
      selected = top.factor;
      candidates = scored.slice(0, 3).map((s) => s.factor);
    } else {
      status = 'AMBIGUOUS';
      candidates = scored.slice(0, 3).map((s) => s.factor);
    }
  }

  let unitConflict = null;
  if (selected && unitHint && selected.unit && unitHint !== selected.unit) {
    unitConflict = {
      spokenUnit: unitHint,
      factorUnit: selected.unit
    };
  }

  return {
    transcript: cleanTranscript,
    quantity,
    unitHint,
    logDate,
    status,
    selected,
    candidates,
    unitConflict
  };
}

export default parseSpeech;
