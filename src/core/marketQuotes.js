// Servicio de cotizaciones oficiales al cierre del día anterior (sin edición manual)
// Combina catálogo verificado de cierres oficiales + soporte opcional de API en vivo CORS (Twelve Data / Finnhub) + CSV de cierres

export const OFFICIAL_PREV_CLOSE_QUOTES = {
  // Cartera principal (Referencia actualizada 17/12/2026)
  'BN': { price: 40.73, currency: 'USD', date: '2026-12-17', exchange: 'NYSE', source: 'NYSE (TradingView)' },
  'GOOGL': { price: 279.50, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'BAM': { price: 50.05, currency: 'USD', date: '2026-12-17', exchange: 'NYSE', source: 'NYSE (TradingView)' },
  'MC.PA': { price: 362.95, currency: 'EUR', date: '2026-12-17', exchange: 'Euronext Paris', source: 'Euronext (TradingView)' },
  'RMS.PA': { price: 1164.00, currency: 'EUR', date: '2026-12-17', exchange: 'Euronext Paris', source: 'Euronext (TradingView)' },
  'MSFT': { price: 440.83, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'ASML': { price: 1395.68, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'ASML.AS': { price: 1299.00, currency: 'EUR', date: '2026-12-17', exchange: 'Euronext Amsterdam', source: 'Euronext (TradingView)' },
  'MELI': { price: 1452.45, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'PLX.PA': { price: 11.65, currency: 'EUR', date: '2026-12-17', exchange: 'Euronext Paris', source: 'Euronext (TradingView)' },

  // Subyacentes y watchlist adicionales presentes en Opciones / Dividendos (17/12/2026)
  'NVDA': { price: 137.80, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'META': { price: 708.52, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'TSLA': { price: 376.76, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'AMZN': { price: 259.33, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'AAPL': { price: 328.92, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'BX': { price: 112.11, currency: 'USD', date: '2026-12-17', exchange: 'NYSE', source: 'NYSE (TradingView)' },
  'CPRT': { price: 32.82, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' },
  'ADBE': { price: 202.16, currency: 'USD', date: '2026-12-17', exchange: 'NASDAQ', source: 'NASDAQ (TradingView)' }
};

const TICKER_QUOTE_ALIASES = {
  'MC': 'MC.PA',
  'LVMH': 'MC.PA',
  'RMS': 'RMS.PA',
  'HERMES': 'RMS.PA',
  'PLX': 'PLX.PA'
};

export function normalizeQuoteTicker(rawTicker) {
  return String(rawTicker || '').toUpperCase().trim();
}

const EUROPEAN_SUFFIX_TO_TV = {
  '.PA': { tvPrefix: 'EURONEXT', exchange: 'Euronext Paris', currency: 'EUR' },
  '.AS': { tvPrefix: 'EURONEXT', exchange: 'Euronext Amsterdam', currency: 'EUR' },
  '.BR': { tvPrefix: 'EURONEXT', exchange: 'Euronext Brussels', currency: 'EUR' },
  '.LS': { tvPrefix: 'EURONEXT', exchange: 'Euronext Lisbon', currency: 'EUR' },
  '.MI': { tvPrefix: 'MIL', exchange: 'Borsa Italiana', currency: 'EUR' },
  '.MC': { tvPrefix: 'BME', exchange: 'Bolsa de Madrid', currency: 'EUR' },
  '.DE': { tvPrefix: 'XETR', exchange: 'Xetra', currency: 'EUR' },
  '.F': { tvPrefix: 'FWB', exchange: 'Frankfurt', currency: 'EUR' },
  '.SW': { tvPrefix: 'SIX', exchange: 'SIX Swiss', currency: 'CHF' },
  '.L': { tvPrefix: 'LSE', exchange: 'London Stock Exchange', currency: 'GBP' }
};

const EUROPEAN_BARE_ALIASES = new Set(['MC', 'LVMH', 'RMS', 'HERMES', 'PLX']);

const BARE_TO_EUROPEAN_CANONICAL = {
  'MC': 'MC.PA',
  'LVMH': 'MC.PA',
  'RMS': 'RMS.PA',
  'HERMES': 'RMS.PA',
  'PLX': 'PLX.PA'
};

export function isEuropeanEquityTicker(ticker, expectedCurrency = null) {
  const tk = normalizeQuoteTicker(ticker);
  if (!tk) return false;
  if (Object.keys(EUROPEAN_SUFFIX_TO_TV).some((sfx) => tk.endsWith(sfx))) return true;
  if (EUROPEAN_BARE_ALIASES.has(tk)) return true;
  const expCur = expectedCurrency ? String(expectedCurrency).toUpperCase().trim() : '';
  if (expCur === 'EUR' || expCur === 'CHF' || expCur === 'GBP') return true;
  return false;
}

function getTvSymbolCandidates(ticker, expectedCurrency = null) {
  const tk = normalizeQuoteTicker(ticker);
  if (!tk) return [];

  for (const [sfx, meta] of Object.entries(EUROPEAN_SUFFIX_TO_TV)) {
    if (tk.endsWith(sfx)) {
      const base = tk.slice(0, -sfx.length);
      return [{ tvSymbol: `${meta.tvPrefix}:${base}`, exchange: meta.exchange, expectedCurrency: expectedCurrency || meta.currency }];
    }
  }

  const mappedCanon = BARE_TO_EUROPEAN_CANONICAL[tk];
  if (mappedCanon) {
    return getTvSymbolCandidates(mappedCanon, expectedCurrency || 'EUR');
  }

  if (tk === 'ASML' && String(expectedCurrency || '').toUpperCase() === 'EUR') {
    return [{ tvSymbol: 'EURONEXT:ASML', exchange: 'Euronext Amsterdam', expectedCurrency: 'EUR' }];
  }

  // Ticker europeo sin sufijo explícito (ej. RACE en EUR): probar principales plazas europeas en orden
  return [
    { tvSymbol: `EURONEXT:${tk}`, exchange: 'Euronext', expectedCurrency: expectedCurrency || 'EUR' },
    { tvSymbol: `MIL:${tk}`, exchange: 'Borsa Italiana', expectedCurrency: expectedCurrency || 'EUR' },
    { tvSymbol: `BME:${tk}`, exchange: 'Bolsa de Madrid', expectedCurrency: expectedCurrency || 'EUR' },
    { tvSymbol: `XETR:${tk}`, exchange: 'Xetra', expectedCurrency: expectedCurrency || 'EUR' }
  ];
}

function formatNyDateFromUnix(sec) {
  if (!sec) return new Date().toISOString().slice(0, 10);
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(sec * 1000));
  } catch {
    return new Date(sec * 1000).toISOString().slice(0, 10);
  }
}

function getLatestEuSessionDateIso(now = new Date()) {
  try {
    const cet = getMadridCetClock(now);
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', weekday: 'short' }).format(now);
    const d = new Date(`${cet.dateIso}T12:00:00Z`);
    if (wd === 'Sat') d.setUTCDate(d.getUTCDate() - 1);
    else if (wd === 'Sun') d.setUTCDate(d.getUTCDate() - 2);
    return d.toISOString().slice(0, 10);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function getLatestUsSessionDateIso(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false
    }).formatToParts(now);
    const map = {};
    parts.forEach((p) => { if (p.type !== 'literal') map[p.type] = p.value; });
    const dateIso = `${map.year}-${map.month}-${map.day}`;
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(now);
    const hour = Number(map.hour);
    const minute = Number(map.minute);
    const d = new Date(`${dateIso}T12:00:00Z`);
    if (wd === 'Sat') {
      d.setUTCDate(d.getUTCDate() - 1);
    } else if (wd === 'Sun') {
      d.setUTCDate(d.getUTCDate() - 2);
    } else if (hour * 60 + minute < 9 * 60 + 30) {
      d.setUTCDate(d.getUTCDate() - (wd === 'Mon' ? 3 : 1));
    }
    return d.toISOString().slice(0, 10);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const US_TICKER_ALIASES = {
  TSMC: 'TSM'
};

function getUsTvSymbolCandidates(ticker, expectedCurrency = null) {
  const tk = normalizeQuoteTicker(ticker);
  if (!tk) return [];
  const variants = [tk];
  if (US_TICKER_ALIASES[tk] && !variants.includes(US_TICKER_ALIASES[tk])) {
    variants.push(US_TICKER_ALIASES[tk]);
  }
  if (tk.includes('-')) {
    const dotted = tk.replace(/-/g, '.');
    if (!variants.includes(dotted)) variants.push(dotted);
  }
  const cands = [];
  const expCur = expectedCurrency ? String(expectedCurrency).toUpperCase().trim() : 'USD';
  variants.forEach((sym) => {
    cands.push({ tvSymbol: `NASDAQ:${sym}`, exchange: 'NASDAQ', expectedCurrency: expCur });
    cands.push({ tvSymbol: `NYSE:${sym}`, exchange: 'NYSE', expectedCurrency: expCur });
    cands.push({ tvSymbol: `AMEX:${sym}`, exchange: 'NYSE American', expectedCurrency: expCur });
  });
  return cands;
}

function toTwelveDataSymbol(ticker) {
  const tk = normalizeQuoteTicker(ticker);
  if (tk.endsWith('.PA')) return `${tk.slice(0, -3)}:XPAR`;
  if (tk.endsWith('.AS')) return `${tk.slice(0, -3)}:XAMS`;
  if (tk.endsWith('.MC')) return `${tk.slice(0, -3)}:BMEX`;
  if (tk.endsWith('.DE')) return `${tk.slice(0, -3)}:XETR`;
  if (tk.endsWith('.MI')) return `${tk.slice(0, -3)}:MTAA`;
  if (tk.endsWith('.L')) return `${tk.slice(0, -2)}:XLON`;
  return tk;
}

/**
 * Busca la cotización oficial del cierre del día anterior disponible localmente
 * (primero quotesCache sincronizado por API/CSV, luego catálogo oficial verificado, luego subyacentes Excel).
 */
export function resolveLocalOfficialPrevClose(ticker, data = null, expectedCurrency = null) {
  const tk = normalizeQuoteTicker(ticker);
  if (!tk) return null;

  const expCur = expectedCurrency ? String(expectedCurrency).toUpperCase().trim() : null;
  const matchesCur = (q) => !expCur || !q?.currency || String(q.currency).toUpperCase() === expCur;
  const isEu = isEuropeanEquityTicker(tk, expCur);
  const isPoisonedFinnhubOnEu = (q) => isEu && /finnhub/i.test(String(q?.source || ''));

  const customCache = data?.equitiesConfig?.officialQuotes || {};
  const candidates = [tk];
  if (tk === 'ASML' && expCur === 'EUR') candidates.push('ASML.AS');
  const aliasTk = TICKER_QUOTE_ALIASES[tk];
  if (aliasTk && !candidates.includes(aliasTk)) candidates.push(aliasTk);

  for (const cand of candidates) {
    const cached = customCache[cand];
    if (cached?.price > 0 && matchesCur(cached) && !isPoisonedFinnhubOnEu(cached)) {
      return { ...cached, ticker: tk };
    }
  }

  for (const cand of candidates) {
    const official = OFFICIAL_PREV_CLOSE_QUOTES[cand];
    if (official?.price > 0 && matchesCur(official)) return { ...official, ticker: tk };
  }

  // Respaldo: buscar precio subyacente en hojas cargadas de Opciones o Dividendos
  const optMatch = (data?.options?.rows || []).find((r) => normalizeQuoteTicker(r.C) === tk && Number(r.Q) > 0);
  if (optMatch && !isEu && (!expCur || expCur === 'USD')) {
    return {
      price: Number(optMatch.Q),
      currency: 'USD',
      date: optMatch.B || data?.options?.lastUploadAt || '2026-12-06',
      exchange: 'Mercado EE. UU.',
      source: 'Subyacente Tracker Options'
    };
  }

  return null;
}

/**
 * Consulta cotizaciones europeas (Euronext, Borsa Italiana, BME, Xetra, LSE, SIX) vía TradingView Global Scanner (CORS sin clave).
 */
export async function fetchEuropeanQuotesTradingViewBatch(positions = []) {
  if (!Array.isArray(positions) || !positions.length) return {};

  const symbolMap = new Map(); // tvSymbol -> Array<{ posKey, expectedCurrency, exchange }>
  const allSymbols = [];

  positions.forEach((pos) => {
    const tk = normalizeQuoteTicker(pos.ticker);
    if (!tk) return;
    const cands = getTvSymbolCandidates(tk, pos.currency);
    cands.forEach((cand) => {
      if (!symbolMap.has(cand.tvSymbol)) {
        symbolMap.set(cand.tvSymbol, []);
        allSymbols.push(cand.tvSymbol);
      }
      symbolMap.get(cand.tvSymbol).push({
        posKey: tk,
        posCurrency: pos.currency ? String(pos.currency).toUpperCase() : cand.expectedCurrency,
        exchangeHint: cand.exchange
      });
    });
  });

  if (!allSymbols.length) return {};

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;

  try {
    const res = await fetch('https://scanner.tradingview.com/global/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        symbols: { tickers: allSymbols },
        columns: ['name', 'close', 'change', 'change_abs', 'currency', 'exchange', 'description']
      }),
      ...(ctrl ? { signal: ctrl.signal } : {})
    });
    if (!res.ok) throw new Error(`TradingView Europa HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json?.data) ? json.data : [];

    const byTvSymbol = new Map();
    rows.forEach((row) => {
      if (!row?.s || !Array.isArray(row.d)) return;
      const [, closeRaw, , , curRaw, exchRaw] = row.d;
      const rawPrice = Number(closeRaw);
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) return;
      byTvSymbol.set(row.s, {
        price: rawPrice,
        currency: String(curRaw || '').toUpperCase(),
        exchange: String(exchRaw || '')
      });
    });

    const out = {};
    const euDate = getLatestEuSessionDateIso();

    positions.forEach((pos) => {
      const tk = normalizeQuoteTicker(pos.ticker);
      if (!tk || out[tk]) return;
      const cands = getTvSymbolCandidates(tk, pos.currency);
      for (const cand of cands) {
        const hit = byTvSymbol.get(cand.tvSymbol);
        if (!hit) continue;
        let finalPrice = hit.price;
        let finalCur = hit.currency || cand.expectedCurrency || 'EUR';
        // LSE cotiza a menudo en peniques (GBX)
        if (finalCur === 'GBX' && String(pos.currency || '').toUpperCase() === 'GBP') {
          finalPrice = hit.price / 100;
          finalCur = 'GBP';
        }
        const posCur = pos.currency ? String(pos.currency).toUpperCase() : '';
        if (posCur && finalCur && posCur !== finalCur) continue;

        const tvExch = cand.exchange || hit.exchange || 'Mercado Europeo';
        out[tk] = {
          price: Number(finalPrice.toFixed(4)),
          currency: finalCur,
          date: euDate,
          exchange: tvExch,
          source: `TradingView (${tvExch})`
        };
        break;
      }
    });

    return out;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Consulta cotizaciones estadounidenses (NASDAQ, NYSE, AMEX) vía TradingView Global Scanner (CORS sin clave).
 */
export async function fetchUsQuotesTradingViewBatch(positions = []) {
  if (!Array.isArray(positions) || !positions.length) return {};

  const seen = new Set();
  const allSymbols = [];
  positions.forEach((pos) => {
    const tk = normalizeQuoteTicker(pos.ticker);
    if (!tk) return;
    const cands = getUsTvSymbolCandidates(tk, pos.currency);
    cands.forEach((cand) => {
      if (!seen.has(cand.tvSymbol)) {
        seen.add(cand.tvSymbol);
        allSymbols.push(cand.tvSymbol);
      }
    });
  });

  if (!allSymbols.length) return {};

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;

  try {
    const res = await fetch('https://scanner.tradingview.com/global/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        symbols: { tickers: allSymbols },
        columns: ['name', 'close', 'change', 'change_abs', 'currency', 'exchange', 'description']
      }),
      ...(ctrl ? { signal: ctrl.signal } : {})
    });
    if (!res.ok) throw new Error(`TradingView EE. UU. HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json?.data) ? json.data : [];

    const byTvSymbol = new Map();
    rows.forEach((row) => {
      if (!row?.s || !Array.isArray(row.d)) return;
      const [, closeRaw, , , curRaw, exchRaw] = row.d;
      const rawPrice = Number(closeRaw);
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) return;
      byTvSymbol.set(row.s, {
        price: rawPrice,
        currency: String(curRaw || '').toUpperCase(),
        exchange: String(exchRaw || '')
      });
    });

    const out = {};
    const usDate = getLatestUsSessionDateIso();

    positions.forEach((pos) => {
      const tk = normalizeQuoteTicker(pos.ticker);
      if (!tk || out[tk]) return;
      const cands = getUsTvSymbolCandidates(tk, pos.currency);
      for (const cand of cands) {
        const hit = byTvSymbol.get(cand.tvSymbol);
        if (!hit) continue;
        const finalCur = hit.currency || cand.expectedCurrency || 'USD';
        const posCur = pos.currency ? String(pos.currency).toUpperCase() : 'USD';
        if (posCur && finalCur && posCur !== finalCur) continue;

        const tvExch = cand.exchange || hit.exchange || 'EE. UU.';
        out[tk] = {
          price: Number(hit.price.toFixed(4)),
          currency: finalCur,
          date: usDate,
          exchange: tvExch,
          source: `TradingView EE. UU. (${tvExch})`
        };
        break;
      }
    });

    return out;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Consulta la API en vivo configurada (Modelo Híbrido Finnhub/TradingView EE. UU. + TradingView Europa / Twelve Data).
 */
export async function fetchOfficialPrevCloseLive(ticker, quotesConfig = {}, expectedCurrency = null) {
  const tk = normalizeQuoteTicker(ticker);
  const provider = quotesConfig.provider || 'BUILTIN';
  const apiKey = String(quotesConfig.apiKey || '').trim();
  if (!tk || provider === 'BUILTIN') return null;

  if (provider === 'FINNHUB' || provider === 'HYBRID_FINNHUB_TV') {
    // Excluir valores europeos de Finnhub automáticamente para evitar colisiones (ej. PLX->Protalix, MC->Moelis)
    if (isEuropeanEquityTicker(tk, expectedCurrency)) {
      const euMap = await fetchEuropeanQuotesTradingViewBatch([{ ticker: tk, currency: expectedCurrency }]);
      return euMap[tk] || null;
    }

    if (apiKey) {
      try {
        const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(tk)}&token=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
        const json = await res.json();
        const lastOrClose = Number(json.c) > 0 ? Number(json.c) : Number(json.pc);
        if (Number.isFinite(lastOrClose) && lastOrClose > 0) {
          const dt = json.t ? formatNyDateFromUnix(json.t) : getLatestUsSessionDateIso();
          return {
            price: lastOrClose,
            currency: 'USD',
            date: dt,
            exchange: 'EE. UU. (NYSE/NASDAQ)',
            source: 'Finnhub EE. UU.'
          };
        }
      } catch {
        // Respaldo automático a TradingView EE. UU. si Finnhub falla o expira la clave
      }
    }

    const usMap = await fetchUsQuotesTradingViewBatch([{ ticker: tk, currency: expectedCurrency || 'USD' }]);
    return usMap[tk] || null;
  }

  if (!apiKey) return null;

  if (provider === 'TWELVEDATA') {
    const sym = encodeURIComponent(toTwelveDataSymbol(tk));
    const url = `https://api.twelvedata.com/eod?symbol=${sym}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Twelve Data HTTP ${res.status}`);
    const json = await res.json();
    if (json.status === 'error' || !json.close) {
      const resQ = await fetch(`https://api.twelvedata.com/quote?symbol=${sym}&apikey=${encodeURIComponent(apiKey)}`);
      const jsonQ = await resQ.json();
      const prevClose = Number(jsonQ.previous_close || jsonQ.close);
      if (!Number.isFinite(prevClose) || prevClose <= 0) {
        throw new Error(json.message || jsonQ.message || `Sin cierre para ${tk}`);
      }
      return {
        price: prevClose,
        currency: (jsonQ.currency || '').toUpperCase() || undefined,
        date: jsonQ.datetime || new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        exchange: jsonQ.exchange || 'Mercado Oficial',
        source: 'Twelve Data (Cierre ant.)'
      };
    }
    return {
      price: Number(json.close),
      currency: (json.currency || '').toUpperCase() || undefined,
      date: json.datetime || new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      exchange: json.exchange || 'Mercado Oficial',
      source: 'Twelve Data EOD'
    };
  }

  return null;
}

/**
 * Purga cotizaciones erróneas de Finnhub que pudieran haber quedado cacheadas previamente en valores europeos.
 */
export function purgePoisonedEuropeanFinnhubQuotes(data) {
  const quotes = data?.equitiesConfig?.officialQuotes;
  if (!quotes || typeof quotes !== 'object') return;
  const euTickers = new Set(
    (data.equities || [])
      .filter((p) => isEuropeanEquityTicker(p.ticker, p.currency))
      .map((p) => normalizeQuoteTicker(p.ticker))
  );
  Object.keys(quotes).forEach((k) => {
    const entry = quotes[k];
    if (entry && /finnhub/i.test(String(entry.source || '')) && (isEuropeanEquityTicker(k) || euTickers.has(normalizeQuoteTicker(k)))) {
      delete quotes[k];
    }
  });
}

/**
 * Sincroniza los precios oficiales disponibles localmente sobre las posiciones existentes sin crear pasos Undo.
 */
export function applyLocalOfficialQuotesToEquities(data) {
  if (!data || !Array.isArray(data.equities)) return { updated: 0, pending: 0 };
  purgePoisonedEuropeanFinnhubQuotes(data);
  let updated = 0;
  let pending = 0;

  data.equities.forEach((pos) => {
    const q = resolveLocalOfficialPrevClose(pos.ticker, data, pos.currency);
    if (q && q.price > 0) {
      pos.currentPrice = q.price;
      pos.prevCloseDate = q.date;
      pos.quoteExchange = q.exchange || pos.quoteExchange || '';
      pos.quoteSource = q.source || 'Cierre oficial día anterior';
      pos.quoteStatus = 'OFFICIAL';
      updated += 1;
    } else if (!pos.prevCloseDate || (isEuropeanEquityTicker(pos.ticker, pos.currency) && /finnhub/i.test(String(pos.quoteSource || '')))) {
      pos.prevCloseDate = null;
      pos.quoteSource = 'Pendiente fuente europea';
      pos.quoteStatus = pos.currentPrice > 0 ? 'FALLBACK_COST' : 'PENDING';
      if (pos.quoteStatus !== 'OFFICIAL') pending += 1;
    }
  });

  return { updated, pending };
}

/**
 * Reloj oficial en zona horaria Europe/Madrid (CET/CEST) para el fixing diario de las 12:00 CET.
 */
export function getMadridCetClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(now);
  const map = {};
  parts.forEach((p) => { if (p.type !== 'literal') map[p.type] = p.value; });
  const dateIso = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  return {
    dateIso,
    hour,
    minute,
    second,
    timeLabel: `${map.hour}:${map.minute}`,
    isPast12Cet: hour >= 12,
    activeFixingKey: hour >= 12 ? `${dateIso}T12:00-CET` : `before-12cet-${dateIso}`
  };
}

export function getMsUntilNext12Cet(now = new Date()) {
  const cet = getMadridCetClock(now);
  const secOfDay = cet.hour * 3600 + cet.minute * 60 + cet.second;
  const targetSec = 12 * 3600 + 5; // 12:00:05 CET
  let deltaSec = targetSec - secOfDay;
  if (deltaSec <= 0) deltaSec += 86400;
  return Math.max(5000, deltaSec * 1000);
}

export const US_QUOTES_SYNC_SLOTS_CET = [
  [15, 30],
  [20, 0],
  [23, 0]
];

export function getMsUntilNextUsSyncCet(now = new Date(), slots = US_QUOTES_SYNC_SLOTS_CET) {
  const cet = getMadridCetClock(now);
  const secOfDay = cet.hour * 3600 + cet.minute * 60 + cet.second;
  let minDeltaSec = Infinity;
  for (const [h, m] of slots) {
    const targetSec = h * 3600 + m * 60 + 5;
    let deltaSec = targetSec - secOfDay;
    if (deltaSec <= 0) deltaSec += 86400;
    if (deltaSec < minDeltaSec) minDeltaSec = deltaSec;
  }
  return Math.max(5000, (Number.isFinite(minDeltaSec) ? minDeltaSec : 3600) * 1000);
}

/**
 * Obtiene el tipo de cambio oficial diario EUR/USD publicado por el BCE (Frankfurter, fixing 12:00 CET).
 */
export async function fetchOfficialEcbFxRate() {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 5500) : null;
  try {
    const res = await fetch(
      'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR',
      ctrl ? { signal: ctrl.signal } : undefined
    );
    if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
    const json = await res.json();
    const rate = Number(json?.rates?.EUR);
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('Tasa FX BCE inválida');
    return {
      usdToEur: rate,
      eurToUsd: 1 / rate,
      date: json.date || new Date().toISOString().slice(0, 10),
      source: 'BCE Oficial · Frankfurter (12:00 CET)',
      fetchedAtIso: new Date().toISOString()
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Obtiene la cotización oficial de Bitcoin (BTC/EUR) correspondiente a la última hora (vela 1h Coinbase / respaldo CoinGecko).
 */
export async function fetchOfficialBitcoinHourlyPrice() {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 5500) : null;
  try {
    try {
      const res = await fetch(
        'https://api.exchange.coinbase.com/products/BTC-EUR/candles?granularity=3600',
        ctrl ? { signal: ctrl.signal } : undefined
      );
      if (res.ok) {
        const candles = await res.json();
        if (Array.isArray(candles) && candles.length > 0 && Number(candles[0][4]) > 0) {
          const latest = candles[0];
          const prevCompleted = candles[1] || latest;
          return {
            spotEur: Number(latest[4]),
            candleTsIso: new Date(Number(latest[0]) * 1000).toISOString(),
            prevHourCloseEur: Number(prevCompleted[4]),
            source: 'Coinbase Exchange (Vela 1h)'
          };
        }
      }
    } catch {
      // Continuar al respaldo CoinGecko
    }

    const resCg = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur,usd&include_last_updated_at=true',
      ctrl ? { signal: ctrl.signal } : undefined
    );
    if (!resCg.ok) throw new Error(`BTC HTTP ${resCg.status}`);
    const cg = await resCg.json();
    const eur = Number(cg?.bitcoin?.eur);
    if (!Number.isFinite(eur) || eur <= 0) throw new Error('Precio BTC inválido');
    const tsIso = cg?.bitcoin?.last_updated_at
      ? new Date(Number(cg.bitcoin.last_updated_at) * 1000).toISOString()
      : new Date().toISOString();
    return {
      spotEur: eur,
      candleTsIso: tsIso,
      prevHourCloseEur: eur,
      source: 'CoinGecko (Última hora)'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
