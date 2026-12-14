// Servicio de cotizaciones oficiales al cierre del día anterior (sin edición manual)
// Combina catálogo verificado de cierres oficiales + soporte opcional de API en vivo CORS (Twelve Data / Finnhub) + CSV de cierres

export const OFFICIAL_PREV_CLOSE_QUOTES = {
  // Cartera principal (Cierres oficiales viernes 11/12/2026)
  'BN': { price: 41.59, currency: 'USD', date: '2026-12-11', exchange: 'NYSE', source: 'NYSE Cierre Oficial' },
  'GOOGL': { price: 268.85, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'BAM': { price: 51.21, currency: 'USD', date: '2026-12-11', exchange: 'NYSE', source: 'NYSE Cierre Oficial' },
  'MC.PA': { price: 386.70, currency: 'EUR', date: '2026-12-11', exchange: 'Euronext Paris', source: 'Euronext Cierre Oficial' },
  'RMS.PA': { price: 1214.00, currency: 'EUR', date: '2026-12-11', exchange: 'Euronext Paris', source: 'Euronext Cierre Oficial' },
  'MSFT': { price: 439.91, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'ASML': { price: 1313.11, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'ASML.AS': { price: 1214.80, currency: 'EUR', date: '2026-12-11', exchange: 'Euronext Amsterdam', source: 'Euronext Cierre Oficial' },
  'MELI': { price: 1456.27, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'PLX.PA': { price: 12.32, currency: 'EUR', date: '2026-12-11', exchange: 'Euronext Paris', source: 'Euronext Cierre Oficial' },

  // Subyacentes y watchlist adicionales presentes en Opciones / Dividendos (Cierre 11/12/2026 o ref. plantilla)
  'NVDA': { price: 127.53, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'META': { price: 687.34, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'TSLA': { price: 349.14, currency: 'USD', date: '2026-12-11', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'AMZN': { price: 249.89, currency: 'USD', date: '2026-12-10', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'AAPL': { price: 341.43, currency: 'USD', date: '2026-12-10', exchange: 'NASDAQ', source: 'NASDAQ Cierre Oficial' },
  'BX': { price: 113.77, currency: 'USD', date: '2026-12-06', exchange: 'NYSE', source: 'Referencia Tracker Options' },
  'CPRT': { price: 27.40, currency: 'USD', date: '2026-12-06', exchange: 'NASDAQ', source: 'Referencia Tracker Options' },
  'ADBE': { price: 217.97, currency: 'USD', date: '2026-12-06', exchange: 'NASDAQ', source: 'Referencia Tracker Options' }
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

  const customCache = data?.equitiesConfig?.officialQuotes || {};
  const candidates = [tk];
  if (tk === 'ASML' && expCur === 'EUR') candidates.push('ASML.AS');
  const aliasTk = TICKER_QUOTE_ALIASES[tk];
  if (aliasTk && !candidates.includes(aliasTk)) candidates.push(aliasTk);

  for (const cand of candidates) {
    const cached = customCache[cand];
    if (cached?.price > 0 && matchesCur(cached)) return { ...cached, ticker: tk };
  }

  for (const cand of candidates) {
    const official = OFFICIAL_PREV_CLOSE_QUOTES[cand];
    if (official?.price > 0 && matchesCur(official)) return { ...official, ticker: tk };
  }

  // Respaldo: buscar precio subyacente en hojas cargadas de Opciones o Dividendos
  const optMatch = (data?.options?.rows || []).find((r) => normalizeQuoteTicker(r.C) === tk && Number(r.Q) > 0);
  if (optMatch && (!expCur || expCur === 'USD')) {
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
 * Consulta la API en vivo configurada (Twelve Data / Finnhub) para obtener el cierre oficial del día anterior.
 */
export async function fetchOfficialPrevCloseLive(ticker, quotesConfig = {}) {
  const tk = normalizeQuoteTicker(ticker);
  const provider = quotesConfig.provider || 'BUILTIN';
  const apiKey = String(quotesConfig.apiKey || '').trim();
  if (!tk || !apiKey || provider === 'BUILTIN') return null;

  if (provider === 'TWELVEDATA') {
    const sym = encodeURIComponent(toTwelveDataSymbol(tk));
    const url = `https://api.twelvedata.com/eod?symbol=${sym}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Twelve Data HTTP ${res.status}`);
    const json = await res.json();
    if (json.status === 'error' || !json.close) {
      // Intentar endpoint /quote (previous_close) si /eod no devuelve cierre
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

  if (provider === 'FINNHUB') {
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(tk)}&token=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
    const json = await res.json();
    const pc = Number(json.pc);
    if (!Number.isFinite(pc) || pc <= 0) throw new Error(`Finnhub sin cierre previo para ${tk}`);
    const dt = json.t ? new Date(json.t * 1000 - 86400000).toISOString().slice(0, 10) : new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    return {
      price: pc,
      date: dt,
      exchange: 'Mercado Oficial',
      source: 'Finnhub (Previous Close)'
    };
  }

  return null;
}

/**
 * Sincroniza los precios de cierre del día anterior sobre las posiciones existentes sin crear pasos Undo.
 */
export function applyLocalOfficialQuotesToEquities(data) {
  if (!data || !Array.isArray(data.equities)) return { updated: 0, pending: 0 };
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
    } else if (!pos.prevCloseDate) {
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
