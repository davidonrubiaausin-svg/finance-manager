// Formateador numérico europeo estricto (punto de miles, coma decimal) y conversión multidivisa EUR/USD

export function formatNumberEU(value, decimals = 2, showPlus = false) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';

  const factor = Math.pow(10, decimals);
  const rounded = Math.round((Math.abs(num) + Number.EPSILON) * factor) / factor;
  const fixed = rounded.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const withThousands = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = num < -1e-9 ? '-' : (showPlus && num > 1e-9 ? '+' : '');
  return decimals > 0 ? `${sign}${withThousands},${decPart}` : `${sign}${withThousands}`;
}

export function getCurrencySymbol(currency = 'EUR') {
  const c = String(currency || 'EUR').toUpperCase();
  if (c === 'USD') return '$';
  if (c === 'GBP') return '£';
  if (c === 'CHF') return 'CHF';
  return '€';
}

export function formatCurrencyEU(value, currency = 'EUR', decimals = 2, showPlus = false) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  const formatted = formatNumberEU(value, decimals, showPlus);
  if (formatted === '—') return '—';
  return `${formatted} ${getCurrencySymbol(currency)}`;
}

export function formatCompactCurrencyEU(value, currency = 'EUR') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const num = Number(value);
  const abs = Math.abs(num);
  const sym = getCurrencySymbol(currency);
  if (abs >= 1_000_000) {
    return `${formatNumberEU(num / 1_000_000, 2)} M ${sym}`;
  }
  if (abs >= 10_000) {
    return `${formatNumberEU(num / 1_000, 1)} mil ${sym}`;
  }
  return formatCurrencyEU(num, currency, 2);
}

export function formatPctEU(value, decimals = 2, isRatio = false, showPlus = false) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  const pct = isRatio ? Number(value) * 100 : Number(value);
  const formatted = formatNumberEU(pct, decimals, showPlus);
  return formatted === '—' ? '—' : `${formatted} %`;
}

export function formatBtcEU(value, decimals = 6) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `${formatNumberEU(value, decimals)} BTC`;
}

export function formatDateEU(isoStr) {
  if (!isoStr) return '—';
  const s = String(isoStr).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return s;
}

export function formatMonthLabelEU(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '—';
  const [y, m] = ym.split('-');
  const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return `${names[parseInt(m, 10) - 1] || m} ${y}`;
}

/**
 * Convierte un importe desde `fromCurrency` a `toCurrency` usando `usdToEur` (1 USD = usdToEur EUR).
 */
export function convertCurrency(amount, fromCurrency = 'EUR', toCurrency = 'EUR', usdToEur = 0.92) {
  const val = Number(amount) || 0;
  const from = String(fromCurrency || 'EUR').toUpperCase();
  const to = String(toCurrency || 'EUR').toUpperCase();
  if (from === to) return val;

  const rate = Number(usdToEur) > 0 ? Number(usdToEur) : 0.92;
  // Paso intermedio a EUR (moneda base)
  let inEur = val;
  if (from === 'USD') {
    inEur = val * rate;
  }
  if (to === 'EUR') return inEur;
  if (to === 'USD') return inEur / rate;
  return inEur;
}

export function parseNumberFlexible(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw === null || raw === undefined) return 0;
  let s = String(raw).trim().replace(/[€$£%\s]/g, '');
  if (!s) return 0;
  // Si contiene coma y punto, determinar cuál es decimal
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
