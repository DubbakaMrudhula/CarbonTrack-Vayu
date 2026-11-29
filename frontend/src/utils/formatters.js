// Date formatting: DD/MM/YYYY
export function formatDate(dateStr) {
  if (!dateStr) return '';
  const datePart = String(dateStr).slice(0, 10);
  const d = new Date(datePart + 'T00:00:00');
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function todayISO() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function currentMonthLabel() {
  const now = new Date();
  return now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

// Number formatting using en-IN locale with Latin digits in every language
export function formatNumber(value, decimalPlaces = 4) {
  if (value === null || value === undefined) return '0';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('en-IN', {
    numberingSystem: 'latn',
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces
  }).format(num);
}

// CO2e values always shown to 4 decimal places
export function formatCO2e(value) {
  return formatNumber(value, 4);
}

// Quantity values to 4 decimal places
export function formatQuantity(value) {
  return formatNumber(value, 4);
}

// Emission factor formatting: en-IN number, up to 6 decimals, trailing zeros trimmed, never scientific notation
export function formatFactor(value) {
  if (value === null || value === undefined || value === '') return '';
  const num = typeof value === 'number' ? value : Number(value);
  if (isNaN(num)) return '';
  return new Intl.NumberFormat('en-IN', {
    numberingSystem: 'latn',
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
    useGrouping: true
  }).format(num);
}

// Emission factor with unit suffix: for example "0.171 kg CO2e per km"
export function formatFactorWithUnit(value, unit) {
  const formatted = formatFactor(value);
  if (!formatted) return '';
  const unitSuffix = unit ? ` kg CO2e per ${unit}` : ' kg CO2e';
  return `${formatted}${unitSuffix}`;
}

// Initials from user name
export function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Resolve localized activity or factor display name with English fallback
export function getLocalizedDisplayName(item, lang = 'en') {
  if (!item) return '';
  if (lang === 'hi' && item.displayNameHi) return item.displayNameHi;
  if (lang === 'te' && item.displayNameTe) return item.displayNameTe;
  return item.displayName || item.activityType || '';
}
