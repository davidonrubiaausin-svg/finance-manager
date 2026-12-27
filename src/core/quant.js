// Motor de finanzas cuantitativas: Valoración Patrimonial, TWR, TIR (XIRR), Max Drawdown, Base 100 (>= 01/01/2027) y Rentas Netas
import { convertCurrency } from './formatters.js';

export const BENCHMARK_START_FLOOR = '2027-01-01';

/**
 * Calcula métricas detalladas de la cartera de Acciones.
 * Excluye explícitamente dividendos y primas de opciones.
 */
export function computeEquitiesMetrics(equities = [], displayCurrency = 'EUR', usdToEur = 0.92) {
  let totalMarketEur = 0;
  let totalCostEur = 0;
  let totalRealizedEur = 0;

  const enriched = equities.map((item) => {
    const shares = Number(item.shares) || 0;
    const avgPrice = Number(item.avgPrice) || 0;
    const hasOfficialPrice = item.currentPrice !== null && item.currentPrice !== undefined && Number(item.currentPrice) > 0 && item.quoteStatus !== 'PENDING';
    const currentPrice = hasOfficialPrice ? Number(item.currentPrice) : avgPrice;
    const cur = (item.currency || 'EUR').toUpperCase();

    const costLocal = shares * avgPrice;
    const marketLocal = shares * currentPrice;
    const unrealizedLocal = marketLocal - costLocal;
    const realizedLocal = Number(item.realizedPnlLocal) || 0;
    const unrealizedPct = costLocal > 0 ? (unrealizedLocal / costLocal) * 100 : 0;
    // Rentabilidad total excluyendo dividendos y opciones
    const totalReturnExclIncomeLocal = unrealizedLocal + realizedLocal;
    const totalReturnExclIncomePct = costLocal > 0 ? (totalReturnExclIncomeLocal / costLocal) * 100 : 0;

    const marketEur = convertCurrency(marketLocal, cur, 'EUR', usdToEur);
    const costEur = convertCurrency(costLocal, cur, 'EUR', usdToEur);
    const unrealizedEur = marketEur - costEur;
    const realizedEur = convertCurrency(realizedLocal, cur, 'EUR', usdToEur);

    const marketDisplay = convertCurrency(marketLocal, cur, displayCurrency, usdToEur);
    const costDisplay = convertCurrency(costLocal, cur, displayCurrency, usdToEur);
    const unrealizedDisplay = marketDisplay - costDisplay;
    const totalReturnDisplay = unrealizedDisplay + convertCurrency(realizedLocal, cur, displayCurrency, usdToEur);

    totalMarketEur += marketEur;
    totalCostEur += costEur;
    totalRealizedEur += realizedEur;

    return {
      ...item,
      costLocal,
      marketLocal,
      unrealizedLocal,
      unrealizedPct,
      totalReturnExclIncomeLocal,
      totalReturnExclIncomePct,
      marketEur,
      costEur,
      unrealizedEur,
      marketDisplay,
      costDisplay,
      unrealizedDisplay,
      totalReturnDisplay,
      weightEquitiesPct: 0,
      weightPortfolioPct: 0
    };
  });

  enriched.forEach((pos) => {
    pos.weightEquitiesPct = totalMarketEur > 0 ? (pos.marketEur / totalMarketEur) * 100 : 0;
  });

  // Concentración Top 5 e índice Herfindahl-Hirschman (HHI)
  const sorted = [...enriched].sort((a, b) => b.marketEur - a.marketEur);
  const top5 = sorted.slice(0, 5);
  const top5WeightPct = top5.reduce((acc, p) => acc + p.weightEquitiesPct, 0);
  const hhi = enriched.reduce((acc, p) => acc + Math.pow(p.weightEquitiesPct / 100, 2), 0);

  // Exposición sectorial
  const sectorMap = new Map();
  sorted.forEach((p) => {
    const sec = p.sector || 'Otros';
    const prev = sectorMap.get(sec) || { sector: sec, valueEur: 0, valueDisplay: 0, tickers: [] };
    prev.valueEur += p.marketEur;
    prev.valueDisplay += p.marketDisplay;
    prev.tickers.push(p.ticker);
    sectorMap.set(sec, prev);
  });
  const sectors = Array.from(sectorMap.values())
    .map((s) => ({
      ...s,
      weightPct: totalMarketEur > 0 ? (s.valueEur / totalMarketEur) * 100 : 0
    }))
    .sort((a, b) => b.valueEur - a.valueEur);

  const totalMarketDisplay = convertCurrency(totalMarketEur, 'EUR', displayCurrency, usdToEur);
  const totalCostDisplay = convertCurrency(totalCostEur, 'EUR', displayCurrency, usdToEur);
  const totalUnrealizedEur = totalMarketEur - totalCostEur;
  const totalUnrealizedDisplay = totalMarketDisplay - totalCostDisplay;
  const totalUnrealizedPct = totalCostEur > 0 ? (totalUnrealizedEur / totalCostEur) * 100 : 0;
  const totalReturnExclEur = totalUnrealizedEur + totalRealizedEur;
  const totalReturnExclPct = totalCostEur > 0 ? (totalReturnExclEur / totalCostEur) * 100 : 0;

  return {
    positions: enriched,
    sortedPositions: sorted,
    top5,
    top5WeightPct,
    restWeightPct: Math.max(0, 100 - top5WeightPct),
    hhi,
    sectors,
    totalMarketEur,
    totalCostEur,
    totalUnrealizedEur,
    totalUnrealizedPct,
    totalReturnExclEur,
    totalReturnExclPct,
    totalMarketDisplay,
    totalCostDisplay,
    totalUnrealizedDisplay
  };
}

/**
 * Calcula métricas de Bitcoin por coste medio ponderado (WAC) con soporte multidivisa en lotes.
 */
export function computeBitcoinMetrics(bitcoinState = {}, displayCurrency = 'EUR', usdToEur = 0.92421) {
  const spotEur = Number(bitcoinState.spotEur) || 44945.77;
  const spotDisplay = convertCurrency(spotEur, 'EUR', displayCurrency, usdToEur);
  const txs = [...(bitcoinState.transactions || [])];

  // Ordenar cronológicamente (anteriores a 2027 primero)
  const ordered = [...txs].sort((a, b) => {
    const da = a.pre2027 || !a.date ? '2026-00-00' : a.date;
    const db = b.pre2027 || !b.date ? '2026-00-00' : b.date;
    return da.localeCompare(db);
  });

  let runningBtc = 0;
  let runningCostEur = 0;
  let realizedPnlEur = 0;
  const byCurrencyBoughtEur = { EUR: 0, USD: 0 };

  const enrichedTxs = ordered.map((tx) => {
    const qty = Math.max(0, Number(tx.amountBtc) || 0);
    const price = Math.max(0, Number(tx.unitPrice) || 0);
    const fee = Math.max(0, Number(tx.fee) || 0);
    const cur = (tx.currency || 'EUR').toUpperCase();
    const rate = cur === 'USD' ? (Number(tx.fxToEur) || usdToEur) : 1;

    const grossLocal = qty * price;
    const grossEur = cur === 'EUR' ? grossLocal : grossLocal * rate;
    const feeEur = cur === 'EUR' ? fee : fee * rate;

    let txRealizedEur = 0;
    if ((tx.type || 'BUY').toUpperCase() === 'SELL') {
      const avgBeforeEur = runningBtc > 0 ? runningCostEur / runningBtc : 0;
      const soldQty = Math.min(qty, runningBtc);
      const proceedsEur = grossEur - feeEur;
      const costBasisSold = soldQty * avgBeforeEur;
      txRealizedEur = proceedsEur - costBasisSold;
      realizedPnlEur += txRealizedEur;
      runningBtc = Math.max(0, runningBtc - soldQty);
      runningCostEur = Math.max(0, runningCostEur - costBasisSold);
    } else {
      runningBtc += qty;
      runningCostEur += grossEur + feeEur;
      byCurrencyBoughtEur[cur] = (byCurrencyBoughtEur[cur] || 0) + (grossEur + feeEur);
    }

    const currentValueEur = qty * spotEur;
    return {
      ...tx,
      grossLocal,
      grossEur,
      feeEur,
      txRealizedEur,
      runningBtcAfter: runningBtc,
      avgCostAfterEur: runningBtc > 0 ? runningCostEur / runningBtc : 0,
      currentValueDisplay: convertCurrency(currentValueEur, 'EUR', displayCurrency, usdToEur),
      grossDisplay: convertCurrency(grossEur, 'EUR', displayCurrency, usdToEur)
    };
  });

  const avgBuyPriceEur = runningBtc > 0 ? runningCostEur / runningBtc : 0;
  const avgBuyPriceDisplay = convertCurrency(avgBuyPriceEur, 'EUR', displayCurrency, usdToEur);
  const currentValueEur = runningBtc * spotEur;
  const currentValueDisplay = convertCurrency(currentValueEur, 'EUR', displayCurrency, usdToEur);
  const unrealizedPnlEur = currentValueEur - runningCostEur;
  const unrealizedPnlDisplay = convertCurrency(unrealizedPnlEur, 'EUR', displayCurrency, usdToEur);
  const unrealizedPct = runningCostEur > 0 ? (unrealizedPnlEur / runningCostEur) * 100 : 0;
  const totalPnlEur = unrealizedPnlEur + realizedPnlEur;
  const totalPnlDisplay = convertCurrency(totalPnlEur, 'EUR', displayCurrency, usdToEur);

  // Divisa predominante de compra
  const dominantBuyCurrency = (byCurrencyBoughtEur.USD || 0) > (byCurrencyBoughtEur.EUR || 0) ? 'USD' : 'EUR';

  return {
    totalBtc: runningBtc,
    spotEur,
    spotDisplay,
    costBasisEur: runningCostEur,
    costBasisDisplay: convertCurrency(runningCostEur, 'EUR', displayCurrency, usdToEur),
    avgBuyPriceEur,
    avgBuyPriceDisplay,
    currentValueEur,
    currentValueDisplay,
    unrealizedPnlEur,
    unrealizedPnlDisplay,
    unrealizedPct,
    realizedPnlEur,
    realizedPnlDisplay: convertCurrency(realizedPnlEur, 'EUR', displayCurrency, usdToEur),
    totalPnlEur,
    totalPnlDisplay,
    byCurrencyBoughtEur,
    dominantBuyCurrency,
    transactions: enrichedTxs
  };
}

/**
 * Calcula métricas de Liquidez (efectivo manual, independiente de opciones).
 */
export function computeLiquidityMetrics(accounts = [], displayCurrency = 'EUR', usdToEur = 0.92) {
  let totalEur = 0;
  let investedCashEur = 0;
  let personalCashEur = 0;
  let investedCount = 0;
  let personalCount = 0;
  let weightedApyNumerator = 0;
  const byCurrencyEur = {};
  const byBrokerEur = {};

  const enriched = accounts.map((acc) => {
    const bal = Number(acc.balance) || 0;
    const cur = (acc.currency || 'EUR').toUpperCase();
    const apy = Number(acc.apy) || 0;
    const includeInReturn = acc.includeInReturn !== false;
    const valEur = convertCurrency(bal, cur, 'EUR', usdToEur);
    const valDisplay = convertCurrency(bal, cur, displayCurrency, usdToEur);

    totalEur += valEur;
    if (includeInReturn) {
      investedCashEur += valEur;
      investedCount += 1;
    } else {
      personalCashEur += valEur;
      personalCount += 1;
    }
    weightedApyNumerator += valEur * apy;
    byCurrencyEur[cur] = (byCurrencyEur[cur] || 0) + valEur;
    const br = acc.broker || 'Otros';
    byBrokerEur[br] = (byBrokerEur[br] || 0) + valEur;

    return {
      ...acc,
      includeInReturn,
      valueEur: valEur,
      valueDisplay: valDisplay,
      weightLiquidityPct: 0
    };
  });

  enriched.forEach((a) => {
    a.weightLiquidityPct = totalEur > 0 ? (a.valueEur / totalEur) * 100 : 0;
  });

  return {
    accounts: enriched,
    totalEur,
    totalDisplay: convertCurrency(totalEur, 'EUR', displayCurrency, usdToEur),
    investedCashEur,
    investedCashDisplay: convertCurrency(investedCashEur, 'EUR', displayCurrency, usdToEur),
    personalCashEur,
    personalCashDisplay: convertCurrency(personalCashEur, 'EUR', displayCurrency, usdToEur),
    investedCount,
    personalCount,
    weightedApy: totalEur > 0 ? weightedApyNumerator / totalEur : 0,
    byCurrencyEur,
    byBrokerEur
  };
}

/**
 * Calcula el Patrimonio Neto Total (Acciones + Bitcoin + Liquidez) y las distribuciones unificadas.
 * REGLA ESTRICTA: NO suma las rentas generadas por dividendos ni primas de opciones.
 */
export function computeGlobalPortfolio(state) {
  const displayCurrency = state.meta?.displayCurrency || 'EUR';
  const usdToEur = Number(state.meta?.usdToEur) || 0.92;

  const eq = computeEquitiesMetrics(state.equities, displayCurrency, usdToEur);
  const btc = computeBitcoinMetrics(state.bitcoin, displayCurrency, usdToEur);
  const liq = computeLiquidityMetrics(state.liquidity, displayCurrency, usdToEur);

  const netWorthEur = eq.totalMarketEur + btc.currentValueEur + liq.totalEur;
  const netWorthDisplay = convertCurrency(netWorthEur, 'EUR', displayCurrency, usdToEur);

  eq.positions.forEach((p) => {
    p.weightPortfolioPct = netWorthEur > 0 ? (p.marketEur / netWorthEur) * 100 : 0;
  });
  eq.sortedPositions.forEach((p) => {
    p.weightPortfolioPct = netWorthEur > 0 ? (p.marketEur / netWorthEur) * 100 : 0;
  });

  const eqWeightPct = netWorthEur > 0 ? (eq.totalMarketEur / netWorthEur) * 100 : 0;
  const btcWeightPct = netWorthEur > 0 ? (btc.currentValueEur / netWorthEur) * 100 : 0;
  const liqWeightPct = netWorthEur > 0 ? (liq.totalEur / netWorthEur) * 100 : 0;

  // 1) Distribución por Clase de Activo (tonos institucionales sincronizados con las pestañas archivador)
  const byAssetClass = [
    { key: 'Acciones', label: 'Acciones', valueEur: eq.totalMarketEur, valueDisplay: eq.totalMarketDisplay, pct: eqWeightPct, group: 'Acciones', color: '#2A628F' },
    { key: 'Bitcoin', label: 'Bitcoin', valueEur: btc.currentValueEur, valueDisplay: btc.currentValueDisplay, pct: btcWeightPct, group: 'Bitcoin', color: '#B37424' },
    { key: 'Liquidez', label: 'Liquidez', valueEur: liq.totalEur, valueDisplay: liq.totalDisplay, pct: liqWeightPct, group: 'Liquidez', color: '#216E5D' }
  ];

  // 2) Exposición por Divisa (según divisa subyacente de cada activo; BTC se clasifica en USD o divisa de adquisición/mercado; aquí desglosamos por divisa original de los lotes/cuentas/acciones)
  const currencyBucketsEur = { EUR: 0, USD: 0 };
  eq.positions.forEach((p) => {
    const c = (p.currency || 'EUR').toUpperCase();
    currencyBucketsEur[c] = (currencyBucketsEur[c] || 0) + p.marketEur;
  });
  // Para Bitcoin repartimos proporcionalmente a la divisa en que fue comprado (o EUR si no hay compras)
  const totalBoughtBtcCost = (btc.byCurrencyBoughtEur.EUR || 0) + (btc.byCurrencyBoughtEur.USD || 0);
  if (totalBoughtBtcCost > 0) {
    const eurShare = (btc.byCurrencyBoughtEur.EUR || 0) / totalBoughtBtcCost;
    const usdShare = (btc.byCurrencyBoughtEur.USD || 0) / totalBoughtBtcCost;
    currencyBucketsEur.EUR += btc.currentValueEur * eurShare;
    currencyBucketsEur.USD += btc.currentValueEur * usdShare;
  } else {
    currencyBucketsEur.EUR += btc.currentValueEur;
  }
  liq.accounts.forEach((a) => {
    const c = (a.currency || 'EUR').toUpperCase();
    currencyBucketsEur[c] = (currencyBucketsEur[c] || 0) + a.valueEur;
  });

  const byCurrency = Object.entries(currencyBucketsEur)
    .filter(([, v]) => v > 0.01)
    .map(([cur, vEur]) => ({
      key: cur,
      label: cur === 'EUR' ? 'Euro (EUR)' : cur === 'USD' ? 'Dólar estadounidense (USD)' : cur,
      valueEur: vEur,
      valueDisplay: convertCurrency(vEur, 'EUR', displayCurrency, usdToEur),
      pct: netWorthEur > 0 ? (vEur / netWorthEur) * 100 : 0
    }))
    .sort((a, b) => b.valueEur - a.valueEur);

  // 3) Distribución por Posición Individual
  const byPosition = [
    ...eq.sortedPositions.map((p) => ({
      key: p.ticker,
      label: `${p.ticker} (${p.name})`,
      shortLabel: p.ticker,
      category: 'Acciones',
      valueEur: p.marketEur,
      valueDisplay: p.marketDisplay,
      pct: netWorthEur > 0 ? (p.marketEur / netWorthEur) * 100 : 0
    })),
    ...(btc.currentValueEur > 0
      ? [{
          key: 'BTC',
          label: 'Bitcoin (BTC)',
          shortLabel: 'BTC',
          category: 'Bitcoin',
          valueEur: btc.currentValueEur,
          valueDisplay: btc.currentValueDisplay,
          pct: btcWeightPct
        }]
      : []),
    ...liq.accounts.map((a) => ({
      key: `CASH:${a.id}`,
      label: `Liquidez · ${a.broker} (${a.currency})`,
      shortLabel: `${a.broker} ${a.currency}`,
      category: 'Liquidez',
      valueEur: a.valueEur,
      valueDisplay: a.valueDisplay,
      pct: netWorthEur > 0 ? (a.valueEur / netWorthEur) * 100 : 0
    }))
  ].sort((a, b) => b.valueEur - a.valueEur);

  const investmentCapitalEur = eq.totalMarketEur + btc.currentValueEur + liq.investedCashEur;
  const investmentCapitalDisplay = convertCurrency(investmentCapitalEur, 'EUR', displayCurrency, usdToEur);
  const invEqPct = investmentCapitalEur > 0 ? (eq.totalMarketEur / investmentCapitalEur) * 100 : 0;
  const invBtcPct = investmentCapitalEur > 0 ? (btc.currentValueEur / investmentCapitalEur) * 100 : 0;
  const invCashPct = investmentCapitalEur > 0 ? (liq.investedCashEur / investmentCapitalEur) * 100 : 0;

  return {
    netWorthEur,
    netWorthDisplay,
    investmentCapitalEur,
    investmentCapitalDisplay,
    personalCashEur: liq.personalCashEur,
    personalCashDisplay: liq.personalCashDisplay,
    equities: eq,
    bitcoin: btc,
    liquidity: liq,
    weights: {
      equitiesPct: eqWeightPct,
      bitcoinPct: btcWeightPct,
      liquidityPct: liqWeightPct
    },
    investmentWeights: {
      equitiesPct: invEqPct,
      bitcoinPct: invBtcPct,
      investedCashPct: invCashPct
    },
    distributions: {
      assetClass: byAssetClass,
      currency: byCurrency,
      position: byPosition
    }
  };
}

export function getCurrentSpainDateIso() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Filtra y re-normaliza a Base 100 una serie temporal asegurando que SIEMPRE arranque >= 01/01/2027
 * y permanezca en blanco antes del 01/01/2027 (tanto para la cartera como para los índices).
 * Soporta rangos: '1M', '3M', 'YTD', '1A', '3A', '5A', 'ALL'
 */
export function filterAndNormalizeSeries(rawSeries = [], range = 'YTD', horizonMode = '2027', refDateIso = null) {
  const todayIso = refDateIso || getCurrentSpainDateIso();
  if (todayIso < BENCHMARK_START_FLOOR) {
    return {
      points: [],
      clampedToFloor: true,
      pre2027: true,
      startDate: BENCHMARK_START_FLOOR,
      endDate: todayIso
    };
  }

  const valid = rawSeries
    .filter((pt) => pt.date && pt.date >= BENCHMARK_START_FLOOR && pt.date <= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (valid.length === 0) {
    return {
      points: [],
      clampedToFloor: true,
      pre2027: false,
      startDate: BENCHMARK_START_FLOOR,
      endDate: todayIso
    };
  }

  // Si horizonMode === '2027', acotamos el extremo final al primer ejercicio (hasta dic 2027) salvo que el usuario elija vista multianual 5Y
  const horizonCap = horizonMode === '2027' ? '2027-12-31' : '9999-12-31';
  const capped = valid.filter((pt) => pt.date <= horizonCap);
  const working = capped.length >= 2 ? capped : valid;

  const endPt = working[working.length - 1];
  const [ey, em, ed] = endPt.date.split('-').map(Number);
  const endObj = new Date(Date.UTC(ey, em - 1, ed));

  let cutoffIso = BENCHMARK_START_FLOOR;
  let requestedBeforeFloor = false;

  if (range === '1M') {
    const d = new Date(endObj);
    d.setUTCMonth(d.getUTCMonth() - 1);
    cutoffIso = d.toISOString().slice(0, 10);
  } else if (range === '3M') {
    const d = new Date(endObj);
    d.setUTCMonth(d.getUTCMonth() - 3);
    cutoffIso = d.toISOString().slice(0, 10);
  } else if (range === 'YTD') {
    cutoffIso = `${ey}-01-01`;
  } else if (range === '1A') {
    const d = new Date(endObj);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    cutoffIso = d.toISOString().slice(0, 10);
  } else if (range === '3A') {
    const d = new Date(endObj);
    d.setUTCFullYear(d.getUTCFullYear() - 3);
    cutoffIso = d.toISOString().slice(0, 10);
  } else if (range === '5A') {
    const d = new Date(endObj);
    d.setUTCFullYear(d.getUTCFullYear() - 5);
    cutoffIso = d.toISOString().slice(0, 10);
  } else {
    cutoffIso = BENCHMARK_START_FLOOR;
  }

  if (cutoffIso < BENCHMARK_START_FLOOR) {
    cutoffIso = BENCHMARK_START_FLOOR;
    requestedBeforeFloor = true;
  }

  let sliced = working.filter((pt) => pt.date >= cutoffIso);
  if (sliced.length < 2) sliced = working;

  const base = sliced[0];
  const keys = ['portfolio', 'equities', 'sp500', 'msciWorld', 'nasdaq100'];
  const points = sliced.map((pt) => {
    const norm = { date: pt.date };
    keys.forEach((k) => {
      const bVal = Number(base[k]) || 100;
      const curVal = Number(pt[k]) || 100;
      norm[k] = (curVal / bVal) * 100;
    });
    return norm;
  });

  return {
    points,
    clampedToFloor: requestedBeforeFloor || points[0].date === BENCHMARK_START_FLOOR,
    pre2027: false,
    startDate: points[0].date,
    endDate: points[points.length - 1].date
  };
}

/**
 * Calcula Máximo Drawdown y curva Underwater (%) de una serie Base 100.
 */
export function computeDrawdownStats(points = [], seriesKey = 'portfolio') {
  if (!points.length) {
    return { maxDrawdownPct: 0, peakDate: null, troughDate: null, currentDrawdownPct: 0, curve: [] };
  }
  let peak = -Infinity;
  let currentPeakDate = points[0].date;
  let maxDd = 0; // negativo o cero
  let bestPeakDate = points[0].date;
  let bestTroughDate = points[0].date;

  const curve = points.map((pt) => {
    const val = Number(pt[seriesKey]) || 100;
    if (val >= peak) {
      peak = val;
      currentPeakDate = pt.date;
    }
    const dd = peak > 0 ? ((val - peak) / peak) * 100 : 0;
    if (dd < maxDd) {
      maxDd = dd;
      bestPeakDate = currentPeakDate;
      bestTroughDate = pt.date;
    }
    return {
      date: pt.date,
      drawdownPct: dd
    };
  });

  return {
    maxDrawdownPct: maxDd,
    peakDate: bestPeakDate,
    troughDate: bestTroughDate,
    currentDrawdownPct: curve[curve.length - 1]?.drawdownPct || 0,
    curve
  };
}

/**
 * Devuelve los años concretos (>= 2027) disponibles para seleccionar en los KPIs y marcadores.
 */
export function getAvailableKpiYears(state = {}) {
  const yearCounts = new Map();
  (state.performanceSeries || []).forEach((pt) => {
    const yr = pt.date ? pt.date.slice(0, 4) : '';
    if (yr >= '2027') yearCounts.set(yr, (yearCounts.get(yr) || 0) + 1);
  });

  const years = new Set(['2027', '2028', '2029', '2030', '2031']);
  for (const [yr, cnt] of yearCounts.entries()) {
    if (cnt >= 2) years.add(yr);
  }
  (state.options?.rows || []).forEach((r) => {
    const dt = getOptionEffectiveDate(r);
    if (dt && dt.slice(0, 4) >= '2027') years.add(dt.slice(0, 4));
  });
  (state.dividends?.rows || []).forEach((r) => {
    const dt = r.J || r.I || '';
    if (dt && dt.slice(0, 4) >= '2027') years.add(dt.slice(0, 4));
  });
  const realYr = new Date().getUTCFullYear();
  if (realYr >= 2027) years.add(String(realYr));

  return Array.from(years).sort();
}

/**
 * Filtra y re-normaliza a Base 100 una serie temporal para un periodo KPI ('YTD', 'ALL' o año concreto >= '2027').
 * Antes del 01/01/2027 devuelve hasData: false para dejar las tarjetas sin completar hasta el inicio de la medición.
 */
export function filterAndNormalizeByPeriod(rawSeries = [], period = 'YTD', horizonMode = '2027', refDateIso = null) {
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const isAllPeriod = String(period).toUpperCase() === 'ALL';
  const isExplicitYear = /^\d{4}$/.test(String(period)) && String(period) >= '2027';

  if (todayIso < BENCHMARK_START_FLOOR) {
    return {
      points: [],
      hasData: false,
      pre2027: true,
      startDate: BENCHMARK_START_FLOOR,
      endDate: todayIso,
      label: isAllPeriod ? 'Total' : (isExplicitYear ? String(period) : 'Pendiente 2027'),
      effectiveYear: isAllPeriod ? 'ALL' : (isExplicitYear ? String(period) : '2027')
    };
  }

  const valid = rawSeries
    .filter((pt) => pt.date && pt.date >= BENCHMARK_START_FLOOR && pt.date <= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));

  const realYear = Number(todayIso.slice(0, 4));
  let targetYear = String(realYear);
  let yStart = `${targetYear}-01-01`;
  let yEnd = todayIso;
  let label = `YTD (${targetYear})`;

  if (isAllPeriod) {
    targetYear = 'ALL';
    yStart = BENCHMARK_START_FLOOR;
    yEnd = todayIso;
    label = 'Total';
  } else if (isExplicitYear) {
    targetYear = String(period);
    yStart = `${targetYear}-01-01`;
    yEnd = `${targetYear}-12-31` < todayIso ? `${targetYear}-12-31` : todayIso;
    label = targetYear;
  }

  if (!valid.length || yStart > todayIso) {
    return { points: [], hasData: false, pre2027: false, startDate: yStart, endDate: yEnd, label, effectiveYear: targetYear };
  }

  const inWindow = valid.filter((pt) => pt.date >= yStart && pt.date <= yEnd);
  if (!inWindow.length) {
    return { points: [], hasData: false, pre2027: false, startDate: yStart, endDate: yEnd, label, effectiveYear: targetYear };
  }

  let sliced = [...inWindow];
  if (sliced[0].date > yStart) {
    const prior = [...valid].reverse().find((pt) => pt.date < yStart);
    if (prior) sliced = [prior, ...sliced];
  }

  if (sliced.length < 2) {
    return { points: [], hasData: false, pre2027: false, startDate: yStart, endDate: yEnd, label, effectiveYear: targetYear };
  }

  const base = sliced[0];
  const keys = ['portfolio', 'equities', 'sp500', 'msciWorld', 'nasdaq100'];
  const points = sliced.map((pt) => {
    const norm = { date: pt.date };
    keys.forEach((k) => {
      const bVal = Number(base[k]) || 100;
      const curVal = Number(pt[k]) || 100;
      norm[k] = (curVal / bVal) * 100;
    });
    return norm;
  });

  return {
    points,
    hasData: true,
    pre2027: false,
    startDate: points[0].date,
    endDate: points[points.length - 1].date,
    label,
    effectiveYear: targetYear
  };
}

/**
 * Calcula TWR (Time-Weighted Return) y TIR / MWR para el periodo elegido ('YTD' o año concreto >= 2027).
 */
export function computePeriodPerformanceMetrics(rawSeries = [], cashFlows2027 = [], currentNetWorthEur = 330000, period = 'YTD', horizonMode = '2027', refDateIso = null) {
  const { points, hasData, pre2027, startDate, endDate, label, effectiveYear } = filterAndNormalizeByPeriod(rawSeries, period, horizonMode, refDateIso);
  if (!hasData || points.length < 2) {
    return {
      hasData: false,
      pre2027: Boolean(pre2027),
      twrPct: 0,
      tirPct: 0,
      twrYtdPct: 0,
      tirYtdPct: 0,
      netFlowsEur: 0,
      startDate,
      endDate,
      label,
      effectiveYear
    };
  }
  const startPt = points[0];
  const endPt = points[points.length - 1];
  const twrRatio = (endPt.portfolio / startPt.portfolio) - 1;
  const twrPct = twrRatio * 100;

  const startIso = startPt.date;
  const endIso = endPt.date;
  const relevantFlows = (cashFlows2027 || []).filter((cf) => cf.date >= startIso && cf.date <= endIso);
  const netFlowsEur = relevantFlows.reduce((s, f) => s + (Number(f.amountEur) || 0), 0);

  const daysTotal = Math.max(1, (Date.parse(endIso) - Date.parse(startIso)) / 86400000);
  let weightedFlowsFactor = 0;
  relevantFlows.forEach((cf) => {
    const remFrac = Math.max(0, (Date.parse(endIso) - Date.parse(cf.date)) / 86400000) / daysTotal;
    weightedFlowsFactor += (Number(cf.amountEur) || 0) * (1 + twrRatio * remFrac);
  });
  const impliedInitialWorth = Math.max(10000, (currentNetWorthEur - weightedFlowsFactor) / Math.max(0.2, 1 + twrRatio));

  const flows = [
    { days: 0, amount: -impliedInitialWorth },
    ...relevantFlows.map((cf) => ({
      days: Math.max(0, (Date.parse(cf.date) - Date.parse(startIso)) / 86400000),
      amount: -(Number(cf.amountEur) || 0)
    })),
    { days: daysTotal, amount: currentNetWorthEur }
  ];

  let r = twrRatio;
  for (let iter = 0; iter < 40; iter++) {
    let npv = 0;
    let dnpv = 0;
    for (const f of flows) {
      const tau = f.days / daysTotal;
      const base = Math.max(0.05, 1 + r);
      const disc = Math.pow(base, tau);
      npv += f.amount / disc;
      if (tau > 0) {
        dnpv -= (tau * f.amount) / (disc * base);
      }
    }
    if (Math.abs(npv) < 1e-5 || Math.abs(dnpv) < 1e-9) break;
    const nextR = r - npv / dnpv;
    r = Math.max(-0.9, Math.min(5, nextR));
  }

  return {
    hasData: true,
    pre2027: false,
    twrPct,
    tirPct: r * 100,
    twrYtdPct: twrPct,
    tirYtdPct: r * 100,
    netFlowsEur,
    startDate: startIso,
    endDate: endIso,
    label,
    effectiveYear
  };
}

export function computeYtdPerformanceMetrics(rawSeries = [], cashFlows2027 = [], currentNetWorthEur = 330000, horizonMode = '2027') {
  return computePeriodPerformanceMetrics(rawSeries, cashFlows2027, currentNetWorthEur, 'YTD', horizonMode);
}

/**
 * Obtiene la fecha efectiva de cómputo de una operación de opciones (igual que la pestaña 'Summary Options' del Excel):
 * Usa 'Date Closing' (U) si existe; si está abierta, usa 'Expiration Date' (H) (o 'Open date' B como último respaldo).
 */
export function getOptionEffectiveDate(optRow) {
  return optRow.U || optRow.H || optRow.B || null;
}

/**
 * Obtiene el estado normalizado de una opción ('Closed', 'Expired', 'Open').
 */
export function getOptionNormalizedStatus(optRow) {
  const t = String(optRow.T || '').trim();
  const o = String(optRow.O ?? '').trim();
  if (t.toLowerCase() === 'closed' || o.toLowerCase() === 'closed') return 'Closed';
  if (o.toLowerCase() === 'expired') return 'Expired';
  if (optRow.U && !t) return 'Expired';
  return 'Open';
}

/**
 * Calcula dinámicamente "Days to Maturity" (columna O de 'Tracker Options') replicando la fórmula exacta del Excel:
 * =IF(H="","",IF(T="Closed","Closed",IF(H<TODAY(),"Expired",H-TODAY())))
 * Evita valores desfasados por caché de Excel (.xlsx) o por abrir la app días después de la última carga.
 */
export function computeOptionDaysToMaturity(optRow, refDateIso = null) {
  if (!optRow) return null;
  const statusT = String(optRow.T ?? '').trim().toLowerCase();
  const rawO = optRow.O;
  const rawOStr = String(rawO ?? '').trim().toLowerCase();
  if (statusT === 'closed' || rawOStr === 'closed') return 'Closed';

  const expIso = typeof optRow.H === 'string' ? optRow.H.trim().slice(0, 10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expIso)) {
    return rawO ?? null;
  }

  const todayIso = refDateIso || getCurrentSpainDateIso();
  const expDay = isoDateToUtcDayNum(expIso);
  const todayDay = isoDateToUtcDayNum(todayIso);
  if (!Number.isFinite(expDay) || !Number.isFinite(todayDay)) {
    return rawO ?? null;
  }

  const diffDays = expDay - todayDay;
  if (diffDays < 0) return 'Expired';
  return diffDays;
}

/**
 * Escala oficial estatal + autonómica de la Base Liquidable del Ahorro IRPF España (AEAT 2025/2026/2027).
 */
export const SPAIN_SAVINGS_TAX_BRACKETS = [
  { from: 0, to: 6000, rate: 0.19, label: 'Hasta 6.000 € (19 %)' },
  { from: 6000, to: 50000, rate: 0.21, label: '6.000 € – 50.000 € (21 %)' },
  { from: 50000, to: 200000, rate: 0.23, label: '50.000 € – 200.000 € (23 %)' },
  { from: 200000, to: 300000, rate: 0.27, label: '200.000 € – 300.000 € (27 %)' },
  { from: 300000, to: Infinity, rate: 0.30, label: 'Más de 300.000 € (30 %)' }
];

/**
 * Calcula la cuota íntegra progresiva por tramos del ahorro en España para una base en EUR.
 */
export function computeProgressiveSavingsTaxSpain(grossEur = 0) {
  const base = Number(grossEur) || 0;
  if (base <= 0) {
    return {
      grossEur: base,
      taxEur: 0,
      netEur: base,
      effectiveRate: 0,
      marginalRate: 0.19,
      bracketsUsed: []
    };
  }

  let taxEur = 0;
  let marginalRate = 0.19;
  const bracketsUsed = [];

  for (const br of SPAIN_SAVINGS_TAX_BRACKETS) {
    if (base <= br.from) break;
    const taxable = Math.min(base, br.to) - br.from;
    if (taxable > 0) {
      const quota = taxable * br.rate;
      taxEur += quota;
      marginalRate = br.rate;
      bracketsUsed.push({
        label: br.label,
        rate: br.rate,
        taxableEur: taxable,
        taxEur: quota
      });
    }
  }

  return {
    grossEur: base,
    taxEur,
    netEur: base - taxEur,
    effectiveRate: taxEur / base,
    marginalRate,
    bracketsUsed
  };
}

/**
 * Calcula las Rentas NETAS Generadas:
 * - Opciones: CONTABILIZA ÚNICAMENTE operaciones Cerradas ('Closed') o Expiradas ('Expired'), aplicando IRPF progresivo por tramos del ahorro AEAT (o 21% fijo). Las opciones 'Open' se excluyen y devuelven aparte como informativas.
 * - Dividendos: ÚNICAMENTE aquellos con In Portfolio === 'Yes'.
 * Admite range ('YTD', '1M', '3M', '6M', '1A', '2A', 'ALL') o año concreto >= 2027 (ej. '2027', '2028').
 */
export function computeNetIncomeMetrics(state, rangeOrYear = 'YTD', anchorOverride = null) {
  const displayCurrency = state.meta?.displayCurrency || 'EUR';
  const usdToEur = Number(state.meta?.usdToEur) || 0.92;
  const irpfMode = state.meta?.irpfMode || 'PROGRESSIVE'; // 'PROGRESSIVE' | 'FLAT_21'
  const flatRate = Number(state.meta?.irpfOptionsRate ?? 0.21);
  const optCurrency = (state.options?.currency || 'USD').toUpperCase();

  const optionRows = state.options?.rows || [];
  const dividendRows = state.dividends?.rows || [];

  const now = new Date();
  const realYear = now.getUTCFullYear();
  const todayIso = now.toISOString().slice(0, 10);

  // Resolver si se pidió un año concreto ('2027', '2028'...) directamente o Total ('ALL')
  const isConcreteYear = /^\d{4}$/.test(String(rangeOrYear));
  const rawRange = isConcreteYear ? 'YTD' : String(rangeOrYear || 'YTD');

  let refSpec = isConcreteYear ? String(rangeOrYear) : (anchorOverride || state.meta?.incomeRefYear || 'YTD');
  const isAll = rawRange.toUpperCase() === 'ALL' || String(refSpec).toUpperCase() === 'ALL';
  const range = isAll ? 'ALL' : rawRange;
  let effectiveAnchor = todayIso;
  let effectivePeriodLabel = '';

  if (isAll) {
    effectiveAnchor = todayIso;
    effectivePeriodLabel = 'Total';
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(refSpec))) {
    effectiveAnchor = String(refSpec);
    effectivePeriodLabel = effectiveAnchor.slice(0, 4);
  } else if (/^\d{4}$/.test(String(refSpec)) && String(refSpec) !== '2026') {
    const yr = String(refSpec);
    effectiveAnchor = `${yr}-12-31`;
    effectivePeriodLabel = yr;
  } else {
    // 'YTD' o '2026' legacy -> año calendario activo
    const activeCalYear = realYear >= 2027 ? realYear : 2026;
    effectiveAnchor = realYear >= 2027 ? todayIso : '2026-12-31';
    effectivePeriodLabel = `YTD (${activeCalYear})`;
  }

  const [ay, am, ad] = effectiveAnchor.split('-').map(Number);
  const endObj = new Date(Date.UTC(ay, am - 1, ad));

  let startIso = `${ay}-01-01`;
  if (range === '1M') {
    startIso = `${ay}-${String(am).padStart(2, '0')}-01`;
  } else if (range === '3M') {
    const d = new Date(Date.UTC(ay, am - 3, 1));
    startIso = d.toISOString().slice(0, 10);
  } else if (range === '6M') {
    const d = new Date(Date.UTC(ay, am - 6, 1));
    startIso = d.toISOString().slice(0, 10);
  } else if (range === '1A') {
    const d = new Date(Date.UTC(ay - 1, am, 1));
    startIso = d.toISOString().slice(0, 10);
  } else if (range === '2A') {
    const d = new Date(Date.UTC(ay - 2, am, 1));
    startIso = d.toISOString().slice(0, 10);
  } else if (range === 'ALL') {
    startIso = '2000-01-01';
  }

  const endLimitIso = range === 'ALL' ? '2099-12-31' : endObj.toISOString().slice(0, 10);

  // 1) Opciones en el rango: SOLO Cerradas o Expiradas se contabilizan; las Abiertas se rastrean aparte sin sumarse
  let optionsGrossOriginal = 0;
  let optionsCount = 0;
  let optionsOpenCount = 0;
  let optionsOpenGrossOriginal = 0;
  const monthlyMap = new Map();

  optionRows.forEach((row) => {
    const effDate = getOptionEffectiveDate(row);
    if (!effDate || effDate < startIso || effDate > endLimitIso) return;
    const pnl = Number(row.Y) || 0;
    const st = getOptionNormalizedStatus(row);

    if (st === 'Open') {
      optionsOpenCount += 1;
      optionsOpenGrossOriginal += pnl;
      return;
    }

    optionsGrossOriginal += pnl;
    optionsCount += 1;

    const ym = effDate.slice(0, 7);
    const mEntry = monthlyMap.get(ym) || { ym, optGrossEur: 0, optTaxEur: 0, optNetEur: 0, divNetEur: 0 };
    const pnlEur = convertCurrency(pnl, optCurrency, 'EUR', usdToEur);
    mEntry.optGrossEur += pnlEur;
    monthlyMap.set(ym, mEntry);
  });

  // Ordenar meses cronológicamente y aplicar tramos progresivos acumulando base dentro de cada ejercicio fiscal (YYYY)
  const sortedMonths = Array.from(monthlyMap.values()).sort((a, b) => a.ym.localeCompare(b.ym));
  const yearCumBase = new Map(); // year -> cumulative gross EUR
  let optionsTaxEur = 0;

  sortedMonths.forEach((m) => {
    const yr = m.ym.slice(0, 4);
    const prevBase = yearCumBase.get(yr) || 0;
    const nextBase = prevBase + m.optGrossEur;
    yearCumBase.set(yr, nextBase);

    let mTax = 0;
    if (irpfMode === 'FLAT_21') {
      const tBefore = prevBase > 0 ? prevBase * flatRate : 0;
      const tAfter = nextBase > 0 ? nextBase * flatRate : 0;
      mTax = tAfter - tBefore;
    } else {
      const taxBefore = computeProgressiveSavingsTaxSpain(Math.max(0, prevBase)).taxEur;
      const taxAfter = computeProgressiveSavingsTaxSpain(Math.max(0, nextBase)).taxEur;
      mTax = taxAfter - taxBefore;
    }
    m.optTaxEur = mTax;
    m.optNetEur = m.optGrossEur - mTax;
    optionsTaxEur += mTax;
  });
  optionsTaxEur = Math.max(0, optionsTaxEur);

  const optionsGrossEur = convertCurrency(optionsGrossOriginal, optCurrency, 'EUR', usdToEur);
  const optionsNetEur = optionsGrossEur - optionsTaxEur;
  const effectiveIrpfRate = optionsGrossEur > 0 ? optionsTaxEur / optionsGrossEur : 0;

  const optionsOpenGrossEur = convertCurrency(optionsOpenGrossOriginal, optCurrency, 'EUR', usdToEur);

  // Desglose por tramos sobre la base contabilizada (cerradas/expiradas)
  const bracketSummaryMap = new Map();
  let highestMarginalRate = 0.19;
  if (irpfMode === 'FLAT_21') {
    if (optionsGrossEur > 0) {
      bracketSummaryMap.set('Tipo fijo (21 %)', {
        label: 'Tipo fijo (21 %)',
        rate: flatRate,
        taxableDisplay: convertCurrency(optionsGrossEur, 'EUR', displayCurrency, usdToEur),
        taxDisplay: convertCurrency(optionsTaxEur, 'EUR', displayCurrency, usdToEur)
      });
      highestMarginalRate = flatRate;
    }
  } else {
    for (const [, yrBase] of yearCumBase.entries()) {
      if (yrBase <= 0) continue;
      const calc = computeProgressiveSavingsTaxSpain(yrBase);
      if (calc.marginalRate > highestMarginalRate) highestMarginalRate = calc.marginalRate;
      calc.bracketsUsed.forEach((b) => {
        const prev = bracketSummaryMap.get(b.label) || { label: b.label, rate: b.rate, taxableEur: 0, taxEur: 0 };
        prev.taxableEur += b.taxableEur;
        prev.taxEur += b.taxEur;
        bracketSummaryMap.set(b.label, prev);
      });
    }
  }

  const bracketsBreakdown = Array.from(bracketSummaryMap.values()).map((b) => ({
    label: b.label,
    rate: b.rate,
    taxableDisplay: b.taxableDisplay ?? convertCurrency(b.taxableEur, 'EUR', displayCurrency, usdToEur),
    taxDisplay: b.taxDisplay ?? convertCurrency(b.taxEur, 'EUR', displayCurrency, usdToEur)
  }));

  // 2) Dividendos en el rango: ÚNICAMENTE aquellos con In Portfolio (columna D) === "Yes"
  let dividendsNetEur = 0;
  let dividendsGrossEur = 0;
  let dividendsCount = 0;
  let dividendsPaidNetEur = 0;
  let dividendsPendingNetEur = 0;

  dividendRows.forEach((row) => {
    const inPortfolio = String(row.D || '').trim().toLowerCase() === 'yes';
    if (!inPortfolio) return;

    const payDate = row.J || row.I || null;
    if (!payDate || payDate < startIso || payDate > endLimitIso) return;

    const netEur = row.W !== null && row.W !== undefined && row.W !== ''
      ? Number(row.W) || 0
      : (Number(row.S) || 0) * (Number(row.T) || 1);
    const grossEur = row.U !== null && row.U !== undefined && row.U !== ''
      ? Number(row.U) || 0
      : (Number(row.O) || 0) * (Number(row.T) || 1);

    dividendsNetEur += netEur;
    dividendsGrossEur += grossEur;
    dividendsCount += 1;

    if (String(row.K || '').toLowerCase() === 'paid') {
      dividendsPaidNetEur += netEur;
    } else {
      dividendsPendingNetEur += netEur;
    }

    const ym = payDate.slice(0, 7);
    const mEntry = monthlyMap.get(ym) || { ym, optGrossEur: 0, optTaxEur: 0, optNetEur: 0, divNetEur: 0 };
    mEntry.divNetEur += netEur;
    monthlyMap.set(ym, mEntry);
  });

  const totalNetEur = optionsNetEur + dividendsNetEur;

  const monthlyBreakdown = Array.from(monthlyMap.values())
    .sort((a, b) => a.ym.localeCompare(b.ym))
    .map((m) => ({
      ym: m.ym,
      optGrossDisplay: convertCurrency(m.optGrossEur, 'EUR', displayCurrency, usdToEur),
      optTaxDisplay: convertCurrency(m.optTaxEur, 'EUR', displayCurrency, usdToEur),
      optEffRate: m.optGrossEur > 0 ? m.optTaxEur / m.optGrossEur : 0,
      optNetDisplay: convertCurrency(m.optNetEur, 'EUR', displayCurrency, usdToEur),
      divNetDisplay: convertCurrency(m.divNetEur, 'EUR', displayCurrency, usdToEur),
      totalNetDisplay: convertCurrency(m.optNetEur + m.divNetEur, 'EUR', displayCurrency, usdToEur)
    }));

  return {
    range,
    effectivePeriodLabel,
    startIso,
    endIso: endLimitIso,
    irpfMode,
    irpfRate: effectiveIrpfRate,
    effectiveIrpfRate,
    marginalIrpfRate: highestMarginalRate,
    bracketsBreakdown,
    optionsCount,
    optionsClosedCount: optionsCount,
    optionsOpenCount,
    optionsGrossEur,
    optionsTaxEur,
    optionsNetEur,
    optionsOpenGrossEur,
    optionsGrossDisplay: convertCurrency(optionsGrossEur, 'EUR', displayCurrency, usdToEur),
    optionsTaxDisplay: convertCurrency(optionsTaxEur, 'EUR', displayCurrency, usdToEur),
    optionsNetDisplay: convertCurrency(optionsNetEur, 'EUR', displayCurrency, usdToEur),
    optionsClosedNetDisplay: convertCurrency(optionsNetEur, 'EUR', displayCurrency, usdToEur),
    optionsOpenGrossDisplay: convertCurrency(optionsOpenGrossEur, 'EUR', displayCurrency, usdToEur),
    dividendsCount,
    dividendsGrossEur,
    dividendsNetEur,
    dividendsGrossDisplay: convertCurrency(dividendsGrossEur, 'EUR', displayCurrency, usdToEur),
    dividendsNetDisplay: convertCurrency(dividendsNetEur, 'EUR', displayCurrency, usdToEur),
    dividendsPaidNetDisplay: convertCurrency(dividendsPaidNetEur, 'EUR', displayCurrency, usdToEur),
    dividendsPendingNetDisplay: convertCurrency(dividendsPendingNetEur, 'EUR', displayCurrency, usdToEur),
    totalNetEur,
    totalNetDisplay: convertCurrency(totalNetEur, 'EUR', displayCurrency, usdToEur),
    monthlyBreakdown
  };
}

function isoDateToUtcDayNum(iso) {
  if (!iso || typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function utcDayNumToIsoDate(dayNum) {
  const dt = new Date(dayNum * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekLabel(isoDate) {
  const dayNum = isoDateToUtcDayNum(isoDate);
  if (dayNum === null) return isoDate;
  const d = new Date(dayNum * 86400000);
  const dayOfWeek = d.getUTCDay() || 7; // 1=Mon..7=Sun
  d.setUTCDate(d.getUTCDate() + 4 - dayOfWeek);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const weekNo = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `S${String(weekNo).padStart(2, '0')} ${d.getUTCFullYear()}`;
}

/**
 * Calcula la serie histórica de Capital en Riesgo en Opciones (% sobre Patrimonio Neto Total e importe)
 * desde la primera operación registrada en el Excel "Tracker Options" hasta hoy.
 * Soporta granularidad:
 * - 'WEEKLY': media semanal ponderada por días + pico máximo diario de cada semana (recomendada)
 * - 'DAILY': exposición diaria exacta día a día
 * - 'MONTHLY': media mensual ponderada por días + pico máximo diario del mes
 * Soporta métrica:
 * - 'TOTAL': Columna Z (Capital at risk total)
 * - 'EXCL_CC': Columna AA (Capital at risk excl. Covered Calls)
 */
export const OPTIONS_RISK_CUSTOM_MIN_DATE = '2026-09-15';

export function computeOptionsRiskExposureSeries(
  state,
  {
    granularity = 'WEEKLY',
    riskMode = 'TOTAL',
    baseMode = 'PORTFOLIO',
    periodMode = 'ALL',
    customStart = OPTIONS_RISK_CUSTOM_MIN_DATE,
    customEnd = null,
    refDateIso = null
  } = {}
) {
  const usdToEur = Number(state?.meta?.usdToEur) || 0.92421;
  const displayCurrency = state?.meta?.displayCurrency || 'EUR';
  const optCurrency = (state?.options?.currency || 'USD').toUpperCase();
  const rows = state?.options?.rows || [];
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const todayNum = isoDateToUtcDayNum(todayIso);

  const gp = computeGlobalPortfolio(state);
  const netWorthEur = Math.max(0, Number(gp?.netWorthEur) || 0);
  const netWorthDisplay = convertCurrency(netWorthEur, 'EUR', displayCurrency, usdToEur);
  const liquidityEur = Math.max(0, Number(gp?.liquidity?.totalEur) || 0);
  const liquidityDisplay = convertCurrency(liquidityEur, 'EUR', displayCurrency, usdToEur);

  const normalizedBase = baseMode === 'LIQUIDITY' ? 'LIQUIDITY' : 'PORTFOLIO';
  const normalizedPeriod = periodMode === 'CUSTOM' ? 'CUSTOM' : 'ALL';
  const denomEur = normalizedBase === 'LIQUIDITY' ? liquidityEur : netWorthEur;
  const denomDisplay = normalizedBase === 'LIQUIDITY' ? liquidityDisplay : netWorthDisplay;

  // Construir intervalos exactos de actividad [startNum, endNum] por operación
  const intervals = [];
  let minStartNum = Infinity;

  rows.forEach((r) => {
    const openIso = typeof r.B === 'string' ? r.B.trim().slice(0, 10) : '';
    const startNum = isoDateToUtcDayNum(openIso);
    if (startNum === null || startNum > todayNum) return;

    const status = getOptionNormalizedStatus(r);
    const expIso = typeof r.H === 'string' ? r.H.trim().slice(0, 10) : '';
    const closeIso = typeof r.U === 'string' ? r.U.trim().slice(0, 10) : '';

    let rawEndIso = todayIso;
    if (status === 'Open') {
      rawEndIso = expIso && expIso < todayIso ? expIso : todayIso;
    } else {
      rawEndIso = closeIso || expIso || openIso;
    }
    let endNum = isoDateToUtcDayNum(rawEndIso);
    if (endNum === null) endNum = startNum;
    if (endNum > todayNum) endNum = todayNum;
    if (endNum < startNum) endNum = startNum;

    const qty = Math.abs(Number(r.L) || 0);
    const strike = Math.abs(Number(r.K) || 0);
    const multip = Number(r.R) || 100;
    const prem = Number(r.I) || 0;
    const sideLower = String(r.G || 'Sell').toLowerCase();
    const stratLower = String(r.E || '').toLowerCase();

    let totalRiskOrig = Number(r.Z);
    if (!Number.isFinite(totalRiskOrig) || totalRiskOrig < 0) {
      totalRiskOrig = strike > 0 && qty > 0
        ? Math.max(0, strike * multip * qty - (sideLower === 'sell' ? prem * multip * qty : 0))
        : 0;
    }

    let exclCcOrig;
    if (r.AA !== null && r.AA !== undefined && r.AA !== '' && Number.isFinite(Number(r.AA))) {
      exclCcOrig = Math.max(0, Number(r.AA));
    } else if (stratLower.includes('covered call') || stratLower === 'cc') {
      exclCcOrig = 0;
    } else {
      exclCcOrig = totalRiskOrig;
    }

    const totalRiskEur = convertCurrency(totalRiskOrig, optCurrency, 'EUR', usdToEur);
    const exclCcEur = convertCurrency(exclCcOrig, optCurrency, 'EUR', usdToEur);

    if (startNum < minStartNum) minStartNum = startNum;
    intervals.push({
      startNum,
      endNum,
      ticker: String(r.C || '—').trim(),
      strategy: String(r.E || '').trim(),
      status,
      totalRiskEur,
      exclCcEur
    });
  });

  if (!intervals.length || !Number.isFinite(minStartNum)) {
    return {
      granularity,
      riskMode,
      baseMode: normalizedBase,
      periodMode: normalizedPeriod,
      firstDate: null,
      windowStartDate: null,
      windowEndDate: todayIso,
      endDate: todayIso,
      totalDays: 0,
      netWorthEur,
      netWorthDisplay,
      liquidityEur,
      liquidityDisplay,
      denomEur,
      denomDisplay,
      displayCurrency,
      points: [],
      summary: {
        avgRiskDisplay: 0,
        avgPct: 0,
        avgPctPortfolio: 0,
        avgPctLiquidity: 0,
        maxPeakDisplay: 0,
        maxPeakPct: 0,
        maxPeakPctPortfolio: 0,
        maxPeakPctLiquidity: 0,
        maxPeakDate: null,
        currentDisplay: 0,
        currentPct: 0,
        currentPctPortfolio: 0,
        currentPctLiquidity: 0,
        currentOpenCount: 0,
        daysWithExposurePct: 0
      }
    };
  }

  // Ventana temporal: completa desde 1ª operación o periodo concreto desde 15/09/2026
  const customFloorNum = isoDateToUtcDayNum(OPTIONS_RISK_CUSTOM_MIN_DATE);
  let windowStartNum = minStartNum;
  let windowEndNum = todayNum;

  if (normalizedPeriod === 'CUSTOM') {
    const reqStartNum = isoDateToUtcDayNum(customStart);
    const reqEndNum = isoDateToUtcDayNum(customEnd);
    windowStartNum = reqStartNum !== null ? Math.max(customFloorNum, reqStartNum) : customFloorNum;
    windowEndNum = reqEndNum !== null ? Math.min(todayNum, reqEndNum) : todayNum;
    if (windowStartNum > todayNum) windowStartNum = todayNum;
    if (windowEndNum < windowStartNum) windowEndNum = windowStartNum;
  }

  // Barrido diario exacto sobre la ventana elegida (conservando operaciones abiertas con anterioridad)
  const dailyRecords = [];
  let sumSelectedEur = 0;
  let maxPeakEur = 0;
  let maxPeakDate = utcDayNumToIsoDate(windowStartNum);
  let daysWithExposure = 0;

  for (let dNum = windowStartNum; dNum <= windowEndNum; dNum++) {
    let dayTotalEur = 0;
    let dayExclCcEur = 0;
    let activeCount = 0;
    const activeTickersSet = new Set();

    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i];
      let isActiveOnDay = false;
      if (iv.status === 'Open') {
        isActiveOnDay = dNum >= iv.startNum && dNum <= iv.endNum;
      } else if (dNum === todayNum) {
        // Las operaciones cerradas o expiradas hoy ya no están activas en la exposición actual
        isActiveOnDay = false;
      } else if (iv.endNum > iv.startNum) {
        // Excluir el día de cierre para evitar doble cómputo con nuevas posiciones y reflejar cierre real
        isActiveOnDay = dNum >= iv.startNum && dNum < iv.endNum;
      } else {
        // Operación histórica abierta y cerrada el mismo día pasado
        isActiveOnDay = dNum === iv.startNum;
      }

      if (isActiveOnDay) {
        dayTotalEur += iv.totalRiskEur;
        dayExclCcEur += iv.exclCcEur;
        const activeVal = riskMode === 'EXCL_CC' ? iv.exclCcEur : iv.totalRiskEur;
        if (activeVal > 0) {
          activeCount += 1;
          activeTickersSet.add(iv.ticker);
        }
      }
    }

    const selectedEur = riskMode === 'EXCL_CC' ? dayExclCcEur : dayTotalEur;
    const pctPortfolio = netWorthEur > 0 ? (selectedEur / netWorthEur) * 100 : 0;
    const pctLiquidity = liquidityEur > 0 ? (selectedEur / liquidityEur) * 100 : 0;
    const pct = normalizedBase === 'LIQUIDITY' ? pctLiquidity : pctPortfolio;
    const dateIso = utcDayNumToIsoDate(dNum);

    sumSelectedEur += selectedEur;
    if (selectedEur > 0) daysWithExposure += 1;
    if (selectedEur >= maxPeakEur && (selectedEur > maxPeakEur || dNum === windowStartNum)) {
      maxPeakEur = selectedEur;
      maxPeakDate = dateIso;
    }

    dailyRecords.push({
      dayNum: dNum,
      date: dateIso,
      selectedEur,
      totalRiskEur: dayTotalEur,
      exclCcEur: dayExclCcEur,
      pct,
      pctPortfolio,
      pctLiquidity,
      activeCount,
      tickers: Array.from(activeTickersSet)
    });
  }

  const totalDays = dailyRecords.length;
  const globalAvgEur = totalDays > 0 ? sumSelectedEur / totalDays : 0;
  const lastDay = dailyRecords[dailyRecords.length - 1];

  // Agrupación según granularidad elegida
  const points = [];
  if (granularity === 'DAILY') {
    dailyRecords.forEach((dr) => {
      const avgDisplay = convertCurrency(dr.selectedEur, 'EUR', displayCurrency, usdToEur);
      points.push({
        key: dr.date,
        date: dr.date,
        startDate: dr.date,
        endDate: dr.date,
        label: dr.date,
        daysCount: 1,
        avgEur: dr.selectedEur,
        avgDisplay,
        avgPct: dr.pct,
        avgPctPortfolio: dr.pctPortfolio,
        avgPctLiquidity: dr.pctLiquidity,
        peakEur: dr.selectedEur,
        peakDisplay: avgDisplay,
        peakPct: dr.pct,
        peakPctPortfolio: dr.pctPortfolio,
        peakPctLiquidity: dr.pctLiquidity,
        peakDate: dr.date,
        avgTotalDisplay: convertCurrency(dr.totalRiskEur, 'EUR', displayCurrency, usdToEur),
        avgExclCcDisplay: convertCurrency(dr.exclCcEur, 'EUR', displayCurrency, usdToEur),
        avgOpenCount: dr.activeCount,
        maxOpenCount: dr.activeCount,
        tickers: dr.tickers
      });
    });
  } else {
    const buckets = new Map();
    dailyRecords.forEach((dr) => {
      let bucketKey;
      let bucketLabel;
      if (granularity === 'MONTHLY') {
        bucketKey = dr.date.slice(0, 7);
        bucketLabel = bucketKey;
      } else {
        // Semana ISO empezando en lunes (1970-01-01 fue jueves -> offset +3)
        const dowMon0 = (((dr.dayNum + 3) % 7) + 7) % 7;
        const monDayNum = dr.dayNum - dowMon0;
        const monIso = utcDayNumToIsoDate(monDayNum);
        bucketKey = monIso;
        bucketLabel = getIsoWeekLabel(monIso);
      }

      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, {
          key: bucketKey,
          label: bucketLabel,
          startDate: dr.date,
          endDate: dr.date,
          daysCount: 0,
          sumSelectedEur: 0,
          sumTotalEur: 0,
          sumExclCcEur: 0,
          sumPct: 0,
          sumPctPortfolio: 0,
          sumPctLiquidity: 0,
          sumOpenCount: 0,
          maxOpenCount: 0,
          peakEur: -1,
          peakPct: 0,
          peakPctPortfolio: 0,
          peakPctLiquidity: 0,
          peakDate: dr.date,
          tickersSet: new Set()
        });
      }
      const b = buckets.get(bucketKey);
      b.endDate = dr.date;
      b.daysCount += 1;
      b.sumSelectedEur += dr.selectedEur;
      b.sumTotalEur += dr.totalRiskEur;
      b.sumExclCcEur += dr.exclCcEur;
      b.sumPct += dr.pct;
      b.sumPctPortfolio += dr.pctPortfolio;
      b.sumPctLiquidity += dr.pctLiquidity;
      b.sumOpenCount += dr.activeCount;
      if (dr.activeCount > b.maxOpenCount) b.maxOpenCount = dr.activeCount;
      if (dr.selectedEur > b.peakEur) {
        b.peakEur = dr.selectedEur;
        b.peakPct = dr.pct;
        b.peakPctPortfolio = dr.pctPortfolio;
        b.peakPctLiquidity = dr.pctLiquidity;
        b.peakDate = dr.date;
      }
      dr.tickers.forEach((t) => b.tickersSet.add(t));
    });

    Array.from(buckets.values()).forEach((b) => {
      const avgEur = b.daysCount > 0 ? b.sumSelectedEur / b.daysCount : 0;
      const avgTotalEur = b.daysCount > 0 ? b.sumTotalEur / b.daysCount : 0;
      const avgExclCcEur = b.daysCount > 0 ? b.sumExclCcEur / b.daysCount : 0;
      const peakEur = Math.max(0, b.peakEur);
      points.push({
        key: b.key,
        date: b.startDate,
        startDate: b.startDate,
        endDate: b.endDate,
        label: b.label,
        daysCount: b.daysCount,
        avgEur,
        avgDisplay: convertCurrency(avgEur, 'EUR', displayCurrency, usdToEur),
        avgPct: b.daysCount > 0 ? b.sumPct / b.daysCount : 0,
        avgPctPortfolio: b.daysCount > 0 ? b.sumPctPortfolio / b.daysCount : 0,
        avgPctLiquidity: b.daysCount > 0 ? b.sumPctLiquidity / b.daysCount : 0,
        peakEur,
        peakDisplay: convertCurrency(peakEur, 'EUR', displayCurrency, usdToEur),
        peakPct: b.peakPct,
        peakPctPortfolio: b.peakPctPortfolio,
        peakPctLiquidity: b.peakPctLiquidity,
        peakDate: b.peakDate,
        avgTotalDisplay: convertCurrency(avgTotalEur, 'EUR', displayCurrency, usdToEur),
        avgExclCcDisplay: convertCurrency(avgExclCcEur, 'EUR', displayCurrency, usdToEur),
        avgOpenCount: b.daysCount > 0 ? b.sumOpenCount / b.daysCount : 0,
        maxOpenCount: b.maxOpenCount,
        tickers: Array.from(b.tickersSet).sort()
      });
    });
  }

  return {
    granularity,
    riskMode,
    baseMode: normalizedBase,
    periodMode: normalizedPeriod,
    firstDate: utcDayNumToIsoDate(minStartNum),
    windowStartDate: utcDayNumToIsoDate(windowStartNum),
    windowEndDate: utcDayNumToIsoDate(windowEndNum),
    endDate: todayIso,
    totalDays,
    netWorthEur,
    netWorthDisplay,
    liquidityEur,
    liquidityDisplay,
    denomEur,
    denomDisplay,
    displayCurrency,
    points,
    summary: {
      avgRiskDisplay: convertCurrency(globalAvgEur, 'EUR', displayCurrency, usdToEur),
      avgPct: denomEur > 0 ? (globalAvgEur / denomEur) * 100 : 0,
      avgPctPortfolio: netWorthEur > 0 ? (globalAvgEur / netWorthEur) * 100 : 0,
      avgPctLiquidity: liquidityEur > 0 ? (globalAvgEur / liquidityEur) * 100 : 0,
      maxPeakDisplay: convertCurrency(maxPeakEur, 'EUR', displayCurrency, usdToEur),
      maxPeakPct: denomEur > 0 ? (maxPeakEur / denomEur) * 100 : 0,
      maxPeakPctPortfolio: netWorthEur > 0 ? (maxPeakEur / netWorthEur) * 100 : 0,
      maxPeakPctLiquidity: liquidityEur > 0 ? (maxPeakEur / liquidityEur) * 100 : 0,
      maxPeakDate,
      currentDisplay: convertCurrency(lastDay?.selectedEur || 0, 'EUR', displayCurrency, usdToEur),
      currentPct: lastDay?.pct || 0,
      currentPctPortfolio: lastDay?.pctPortfolio || 0,
      currentPctLiquidity: lastDay?.pctLiquidity || 0,
      currentOpenCount: lastDay?.activeCount || 0,
      daysWithExposurePct: totalDays > 0 ? (daysWithExposure / totalDays) * 100 : 0
    }
  };
}

/**
 * Registra o actualiza la instantánea diaria del Patrimonio Neto Total real (EUR, sin ponderar)
 * únicamente a partir del 01/01/2027. Antes de esa fecha no escribe puntos de serie.
 */
export function syncTodayWealthSnapshot(data, refDateIso = null) {
  if (!data) return null;
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const gp = computeGlobalPortfolio(data);
  const roundedTotal = Math.round((Number(gp.netWorthEur) || 0) * 100) / 100;

  // Registrar siempre la instantánea diaria de efectivo + % s/ cartera (sin tope 2027)
  syncTodayCashSnapshot(data, todayIso, gp);

  if (todayIso < BENCHMARK_START_FLOOR) {
    if (data.meta) {
      data.meta.pre2027RefWorth = { date: todayIso, totalEur: roundedTotal };
    }
    return null;
  }

  if (!Array.isArray(data.wealthHistory)) data.wealthHistory = [];

  if (data.wealthHistory.length === 0 && todayIso > BENCHMARK_START_FLOOR) {
    const baseTotal = Number(data.meta?.pre2027RefWorth?.totalEur);
    data.wealthHistory.push({
      date: BENCHMARK_START_FLOOR,
      totalEur: Number.isFinite(baseTotal) && baseTotal > 0 ? baseTotal : roundedTotal
    });
  }

  const snap = {
    date: todayIso,
    totalEur: roundedTotal,
    equitiesEur: Math.round((Number(gp.equities?.totalMarketEur) || 0) * 100) / 100,
    bitcoinEur: Math.round((Number(gp.bitcoin?.currentValueEur) || 0) * 100) / 100,
    liquidityEur: Math.round((Number(gp.liquidity?.totalEur) || 0) * 100) / 100
  };

  const idx = data.wealthHistory.findIndex((p) => p && p.date === todayIso);
  if (idx >= 0) {
    data.wealthHistory[idx] = { ...data.wealthHistory[idx], ...snap };
  } else {
    data.wealthHistory.push(snap);
    data.wealthHistory.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  return snap;
}

/**
 * Registra un evento patrimonial (entrada/salida de efectivo o hito con comentario)
 * para mostrarlo al pasar el cursor en la gráfica de Evolución de la Cartera (Montante Total).
 */
export function recordWealthEvent(
  data,
  { date = null, deltaEur = 0, totalAfterEur = null, type = 'MANUAL', source = 'Usuario', comment = '' } = {},
  refDateIso = null
) {
  if (!data) return null;
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const evDate = date && /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? String(date) : todayIso;
  const cleanComment = String(comment || '').trim();
  const cleanDelta = Number(deltaEur) || 0;
  const cleanTotalAfter =
    totalAfterEur !== null && totalAfterEur !== undefined && Number.isFinite(Number(totalAfterEur))
      ? Math.max(0, Math.round(Number(totalAfterEur) * 100) / 100)
      : null;

  if (!Array.isArray(data.wealthEvents)) data.wealthEvents = [];
  const ev = {
    id: `wev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: evDate,
    deltaEur: Math.round(cleanDelta * 100) / 100,
    totalAfterEur: cleanTotalAfter,
    type: String(type || 'MANUAL'),
    source: String(source || 'Usuario'),
    comment: cleanComment
  };
  data.wealthEvents.push(ev);
  data.wealthEvents.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  if (evDate >= BENCHMARK_START_FLOOR) {
    if ((ev.type === 'CASH_IN' || ev.type === 'CASH_OUT') && Math.abs(cleanDelta) > 0.01) {
      if (!Array.isArray(data.cashFlows2027)) data.cashFlows2027 = [];
      data.cashFlows2027.push({
        date: evDate,
        amountEur: ev.deltaEur,
        note: cleanComment || ev.source,
        sourceEventId: ev.id
      });
      data.cashFlows2027.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    }

    if (!Array.isArray(data.wealthHistory)) data.wealthHistory = [];
    if (cleanTotalAfter !== null) {
      const idx = data.wealthHistory.findIndex((p) => p && p.date === evDate);
      if (idx >= 0) {
        data.wealthHistory[idx] = { ...data.wealthHistory[idx], totalEur: cleanTotalAfter };
      } else {
        data.wealthHistory.push({ date: evDate, totalEur: cleanTotalAfter });
        data.wealthHistory.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      }
    } else if (evDate === todayIso) {
      syncTodayWealthSnapshot(data, todayIso);
    }
  }

  return ev;
}

/**
 * Calcula la serie de Evolución de la Cartera por Montante Total (EUR / USD, SIN ponderar)
 * empezando el 01/01/2027. Detecta saltos significativos en la variación (cantidad y %)
 * y adjunta comentarios de entradas/salidas de efectivo o hitos registrados.
 */
export function computePortfolioWealthEvolutionSeries(data = {}, range = 'ALL', refDateIso = null) {
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const displayCurrency = data.meta?.displayCurrency || 'EUR';
  const usdToEur = Number(data.meta?.usdToEur) || 0.92421;

  if (todayIso < BENCHMARK_START_FLOOR) {
    return {
      points: [],
      pre2027: true,
      startDate: BENCHMARK_START_FLOOR,
      endDate: todayIso,
      displayCurrency,
      significantCount: 0,
      commentedCount: 0,
      firstTotalDisplay: 0,
      lastTotalDisplay: 0,
      totalDeltaDisplay: 0,
      totalDeltaPct: 0
    };
  }

  const gp = computeGlobalPortfolio(data);
  const liveNetWorthEur = Math.max(0, Number(gp.netWorthEur) || 0);

  const userEvents = (Array.isArray(data.wealthEvents) ? data.wealthEvents : [])
    .filter((ev) => ev && ev.date && ev.date >= BENCHMARK_START_FLOOR && ev.date <= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));

  const realHistory = (Array.isArray(data.wealthHistory) ? data.wealthHistory : [])
    .filter((p) => p && p.date && p.date >= BENCHMARK_START_FLOOR && p.date <= todayIso && Number.isFinite(Number(p.totalEur)))
    .sort((a, b) => a.date.localeCompare(b.date));

  const useRealSource = realHistory.length > 0 || Boolean(data.meta?.hasUserChanges);
  let rawTimeline = [];

  if (useRealSource) {
    const map = new Map();
    realHistory.forEach((p) => {
      map.set(p.date, {
        date: p.date,
        totalEur: Math.max(0, Number(p.totalEur) || 0),
        events: []
      });
    });

    // Asegurar punto actual en vivo para hoy
    const prevToday = map.get(todayIso);
    map.set(todayIso, {
      date: todayIso,
      totalEur: liveNetWorthEur,
      events: prevToday ? prevToday.events : []
    });

    userEvents.forEach((ev) => {
      if (map.has(ev.date)) {
        map.get(ev.date).events.push(ev);
      } else {
        const sortedSoFar = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
        const prior = [...sortedSoFar].reverse().find((p) => p.date < ev.date);
        const estTotal =
          ev.totalAfterEur !== null && ev.totalAfterEur !== undefined && Number.isFinite(Number(ev.totalAfterEur))
            ? Number(ev.totalAfterEur)
            : prior
            ? Math.max(0, prior.totalEur + (Number(ev.deltaEur) || 0))
            : liveNetWorthEur;
        map.set(ev.date, {
          date: ev.date,
          totalEur: estTotal,
          events: [ev]
        });
      }
    });

    rawTimeline = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  } else {
    // Modo demostración puro (>= 2027 sin cambios reales todavía): reconstruye montante total sin ponderar desde performanceSeries + cashFlows2027
    const perfValid = (Array.isArray(data.performanceSeries) ? data.performanceSeries : [])
      .filter((p) => p && p.date && p.date >= BENCHMARK_START_FLOOR && p.date <= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    const demoFlows = (Array.isArray(data.cashFlows2027) ? data.cashFlows2027 : [])
      .filter((cf) => cf && cf.date && cf.date >= BENCHMARK_START_FLOOR && cf.date <= todayIso)
      .map((cf, i) => ({
        id: `cf-demo-${i}`,
        date: cf.date,
        deltaEur: Number(cf.amountEur) || 0,
        type: (Number(cf.amountEur) || 0) >= 0 ? 'CASH_IN' : 'CASH_OUT',
        source: 'Liquidez',
        comment: String(cf.note || '').trim()
      }));

    const allEvents = [...demoFlows, ...userEvents].sort((a, b) => a.date.localeCompare(b.date));

    if (!perfValid.length) {
      rawTimeline = [{ date: todayIso, totalEur: liveNetWorthEur, events: allEvents }];
    } else {
      const interpTwr = (targetDate) => {
        if (targetDate <= perfValid[0].date) return Number(perfValid[0].portfolio) || 100;
        const lastP = perfValid[perfValid.length - 1];
        if (targetDate >= lastP.date) return Number(lastP.portfolio) || 100;
        for (let i = 1; i < perfValid.length; i++) {
          const p0 = perfValid[i - 1];
          const p1 = perfValid[i];
          if (targetDate === p1.date) return Number(p1.portfolio) || 100;
          if (targetDate > p0.date && targetDate < p1.date) {
            const t0 = isoDateToUtcDayNum(p0.date);
            const t1 = isoDateToUtcDayNum(p1.date);
            const tx = isoDateToUtcDayNum(targetDate);
            const alpha = t1 > t0 ? (tx - t0) / (t1 - t0) : 0;
            const v0 = Number(p0.portfolio) || 100;
            const v1 = Number(p1.portfolio) || 100;
            return v0 + (v1 - v0) * alpha;
          }
        }
        return 100;
      };

      const allDatesSet = new Set([
        ...perfValid.map((p) => p.date),
        ...allEvents.map((e) => e.date),
        todayIso
      ]);
      const allDates = Array.from(allDatesSet).filter((d) => d >= BENCHMARK_START_FLOOR && d <= todayIso).sort();
      const eventsByDate = new Map();
      allEvents.forEach((ev) => {
        if (!eventsByDate.has(ev.date)) eventsByDate.set(ev.date, []);
        eventsByDate.get(ev.date).push(ev);
      });

      const baseTwr = Number(interpTwr(allDates[0])) || 100;
      const endTwr = Number(interpTwr(allDates[allDates.length - 1])) || 100;
      let compoundedFlowsAtEnd = 0;
      allEvents.forEach((ev) => {
        const fTwr = Number(interpTwr(ev.date)) || 100;
        compoundedFlowsAtEnd += (Number(ev.deltaEur) || 0) * (endTwr / Math.max(0.01, fTwr));
      });
      const initialW = Math.max(10000, (liveNetWorthEur - compoundedFlowsAtEnd) / Math.max(0.2, endTwr / baseTwr));

      let runningW = initialW;
      let prevTwr = baseTwr;
      rawTimeline = allDates.map((d, idx) => {
        const curTwr = Number(interpTwr(d)) || prevTwr;
        if (idx > 0) {
          runningW = runningW * (curTwr / Math.max(0.01, prevTwr));
        }
        const dayEvs = eventsByDate.get(d) || [];
        dayEvs.forEach((ev) => {
          runningW += Number(ev.deltaEur) || 0;
        });
        prevTwr = curTwr;
        return {
          date: d,
          totalEur: Math.max(0, Math.round(runningW * 100) / 100),
          events: dayEvs
        };
      });
      if (rawTimeline.length) {
        rawTimeline[rawTimeline.length - 1].totalEur = Math.round(liveNetWorthEur * 100) / 100;
      }
    }
  }

  // Aplicar filtro de rango temporal acotado a >= 01/01/2027
  let sliced = rawTimeline;
  if (rawTimeline.length > 1 && range !== 'ALL') {
    const endIso = rawTimeline[rawTimeline.length - 1].date;
    const [ey, em, ed] = endIso.split('-').map(Number);
    const endObj = new Date(Date.UTC(ey, em - 1, ed));
    let cutoffIso = BENCHMARK_START_FLOOR;
    if (range === '1M') {
      const d = new Date(endObj);
      d.setUTCMonth(d.getUTCMonth() - 1);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '3M') {
      const d = new Date(endObj);
      d.setUTCMonth(d.getUTCMonth() - 3);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === 'YTD') {
      cutoffIso = `${ey}-01-01`;
    } else if (range === '1A') {
      const d = new Date(endObj);
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '3A') {
      const d = new Date(endObj);
      d.setUTCFullYear(d.getUTCFullYear() - 3);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '5A') {
      const d = new Date(endObj);
      d.setUTCFullYear(d.getUTCFullYear() - 5);
      cutoffIso = d.toISOString().slice(0, 10);
    }
    if (cutoffIso < BENCHMARK_START_FLOOR) cutoffIso = BENCHMARK_START_FLOOR;
    const filtered = rawTimeline.filter((p) => p.date >= cutoffIso);
    if (filtered.length >= 1) sliced = filtered;
  }

  const firstEur = sliced[0]?.totalEur || 0;
  const firstDisplay = convertCurrency(firstEur, 'EUR', displayCurrency, usdToEur);
  let significantCount = 0;
  let commentedCount = 0;

  const points = sliced.map((pt, idx) => {
    const prev = idx > 0 ? sliced[idx - 1] : null;
    const totalEur = Number(pt.totalEur) || 0;
    const totalDisplay = convertCurrency(totalEur, 'EUR', displayCurrency, usdToEur);
    const deltaEur = prev ? totalEur - prev.totalEur : 0;
    const prevDisplay = prev ? convertCurrency(prev.totalEur, 'EUR', displayCurrency, usdToEur) : totalDisplay;
    const deltaDisplay = prev ? totalDisplay - prevDisplay : 0;
    const deltaPct = prev && prev.totalEur > 0 ? (deltaEur / prev.totalEur) * 100 : 0;
    const cumDeltaEur = totalEur - firstEur;
    const cumDeltaDisplay = totalDisplay - firstDisplay;
    const cumDeltaPct = firstEur > 0 ? (cumDeltaEur / firstEur) * 100 : 0;

    const events = (pt.events || []).map((ev) => ({
      ...ev,
      deltaDisplay: convertCurrency(Number(ev.deltaEur) || 0, 'EUR', displayCurrency, usdToEur)
    }));
    const hasEvents = events.length > 0;
    const hasComment = events.some((ev) => Boolean(String(ev.comment || '').trim()));
    const isLargeJump = idx > 0 && (Math.abs(deltaPct) >= 2.0 || Math.abs(deltaEur) >= 3000);
    const isSignificantJump = Boolean(isLargeJump || hasEvents);

    if (isSignificantJump) significantCount += 1;
    if (hasComment) commentedCount += 1;

    return {
      date: pt.date,
      totalEur,
      totalDisplay,
      deltaEur,
      deltaDisplay,
      deltaPct,
      cumDeltaEur,
      cumDeltaDisplay,
      cumDeltaPct,
      events,
      hasEvents,
      hasComment,
      isSignificantJump
    };
  });

  const lastPt = points[points.length - 1] || {};
  return {
    points,
    pre2027: false,
    startDate: points[0]?.date || BENCHMARK_START_FLOOR,
    endDate: lastPt.date || todayIso,
    displayCurrency,
    significantCount,
    commentedCount,
    firstTotalDisplay: firstDisplay,
    lastTotalDisplay: lastPt.totalDisplay || 0,
    totalDeltaDisplay: lastPt.cumDeltaDisplay || 0,
    totalDeltaPct: lastPt.cumDeltaPct || 0
  };
}

/**
 * Registra o actualiza la instantánea diaria de efectivo (Liquidez Total, Inversión, Personal)
 * junto con el Patrimonio Neto Total y Capital de Inversión (EUR) sin restricción de fecha 2027.
 */
export function syncTodayCashSnapshot(data, refDateIso = null, precomputedGp = null) {
  if (!data) return null;
  const todayIso = refDateIso || getCurrentSpainDateIso();
  const gp = precomputedGp || computeGlobalPortfolio(data);

  if (!Array.isArray(data.cashHistory)) data.cashHistory = [];

  const totalCashEur = Math.round((Number(gp.liquidity?.totalEur) || 0) * 100) / 100;
  const investedCashEur = Math.round((Number(gp.liquidity?.investedCashEur) || 0) * 100) / 100;
  const personalCashEur = Math.round((Number(gp.liquidity?.personalCashEur) || 0) * 100) / 100;
  const portfolioEur = Math.round((Number(gp.netWorthEur) || 0) * 100) / 100;
  const investmentCapitalEur = Math.round((Number(gp.investmentCapitalEur) || 0) * 100) / 100;
  const eurCashEur = Math.round((Number(gp.liquidity?.byCurrencyEur?.EUR) || 0) * 100) / 100;
  const usdCashEur = Math.round((Number(gp.liquidity?.byCurrencyEur?.USD) || 0) * 100) / 100;

  const idx = data.cashHistory.findIndex((p) => p && p.date === todayIso);
  const existingNote = idx >= 0 && data.cashHistory[idx]?.note ? String(data.cashHistory[idx].note) : '';
  const snap = {
    date: todayIso,
    totalCashEur,
    investedCashEur,
    personalCashEur,
    portfolioEur,
    investmentCapitalEur,
    eurCashEur,
    usdCashEur,
    source: 'AUTO',
    ...(existingNote ? { note: existingNote } : {})
  };

  if (idx >= 0) {
    data.cashHistory[idx] = { ...data.cashHistory[idx], ...snap, manual: false };
  } else {
    data.cashHistory.push(snap);
    data.cashHistory.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  return snap;
}

/**
 * Inserta o actualiza manualmente un punto histórico de efectivo (y opcionalmente patrimonio total) en cashHistory.
 */
export function upsertManualCashHistoryPoint(
  data,
  { date, totalCashEur, portfolioEur = null, note = '' } = {}
) {
  if (!data || !date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return null;
  if (!Array.isArray(data.cashHistory)) data.cashHistory = [];

  const cleanCash = Math.max(0, Math.round((Number(totalCashEur) || 0) * 100) / 100);
  const cleanPort =
    portfolioEur !== null && portfolioEur !== undefined && portfolioEur !== '' && Number.isFinite(Number(portfolioEur)) && Number(portfolioEur) > 0
      ? Math.round(Number(portfolioEur) * 100) / 100
      : null;
  const cleanNote = String(note || '').trim();

  const entry = {
    date: String(date),
    totalCashEur: cleanCash,
    investedCashEur: cleanCash,
    personalCashEur: 0,
    portfolioEur: cleanPort,
    investmentCapitalEur: cleanPort,
    manual: true,
    source: 'MANUAL',
    ...(cleanNote ? { note: cleanNote } : {})
  };

  const idx = data.cashHistory.findIndex((p) => p && p.date === entry.date);
  if (idx >= 0) {
    data.cashHistory[idx] = { ...data.cashHistory[idx], ...entry };
  } else {
    data.cashHistory.push(entry);
    data.cashHistory.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  return entry;
}

/**
 * Elimina un punto concreto de cashHistory por fecha.
 */
export function deleteCashHistoryPoint(data, date) {
  if (!data || !Array.isArray(data.cashHistory) || !date) return false;
  const before = data.cashHistory.length;
  data.cashHistory = data.cashHistory.filter((p) => p && p.date !== date);
  return data.cashHistory.length !== before;
}

function shiftIsoDateDays(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Construye la serie histórica completa de evolución del efectivo y su porcentaje sobre la cartera
 * "desde que se tiene registro", combinando:
 * 1) Instantáneas diarias persistidas en data.cashHistory (automáticas y manuales)
 * 2) Instantáneas históricas en data.wealthHistory (con liquidityEur)
 * 3) Reconstrucción retroactiva desde data.wealthEvents de liquidez anteriores al primer corte guardado
 * 4) Valor en vivo actual para el día de hoy
 */
export function computeCashEvolutionSeries(data = {}, options = {}) {
  const todayIso = options.refDateIso || getCurrentSpainDateIso();
  const range = String(options.range || 'ALL').toUpperCase();
  const scope = String(options.scope || 'TOTAL').toUpperCase() === 'INVESTED' ? 'INVESTED' : 'TOTAL';
  const displayCurrency = data.meta?.displayCurrency || 'EUR';
  const usdToEur = Number(data.meta?.usdToEur) || 0.92421;

  const gp = computeGlobalPortfolio(data);
  const liveTotalCashEur = Math.max(0, Number(gp.liquidity?.totalEur) || 0);
  const liveInvestedCashEur = Math.max(0, Number(gp.liquidity?.investedCashEur) || 0);
  const livePersonalCashEur = Math.max(0, Number(gp.liquidity?.personalCashEur) || 0);
  const livePortfolioEur = Math.max(0, Number(gp.netWorthEur) || 0);
  const liveInvCapEur = Math.max(0, Number(gp.investmentCapitalEur) || 0);
  const liveEurCashEur = Math.max(0, Number(gp.liquidity?.byCurrencyEur?.EUR) || 0);
  const liveUsdCashEur = Math.max(0, Number(gp.liquidity?.byCurrencyEur?.USD) || 0);

  // Recoger eventos de liquidez para adjuntarlos al tooltip y reconstruir fechas previas
  const liquidityEvents = (Array.isArray(data.wealthEvents) ? data.wealthEvents : [])
    .filter(
      (ev) =>
        ev &&
        ev.date &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(ev.date)) &&
        ev.date <= todayIso &&
        (/^Liquidez/i.test(String(ev.source || '')) || ev.type === 'CASH_IN' || ev.type === 'CASH_OUT')
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const eventsByDate = new Map();
  liquidityEvents.forEach((ev) => {
    if (!eventsByDate.has(ev.date)) eventsByDate.set(ev.date, []);
    eventsByDate.get(ev.date).push(ev);
  });

  const pointMap = new Map();

  // 1) Cargar data.wealthHistory con liquidityEur como base histórica
  const wHist = (Array.isArray(data.wealthHistory) ? data.wealthHistory : [])
    .filter((p) => p && p.date && p.date <= todayIso && Number.isFinite(Number(p.liquidityEur)))
    .sort((a, b) => a.date.localeCompare(b.date));

  wHist.forEach((p) => {
    const cEur = Math.max(0, Number(p.liquidityEur) || 0);
    const pEur = Number.isFinite(Number(p.totalEur)) && Number(p.totalEur) > 0 ? Number(p.totalEur) : null;
    pointMap.set(p.date, {
      date: p.date,
      totalCashEur: cEur,
      investedCashEur: cEur,
      personalCashEur: 0,
      portfolioEur: pEur,
      investmentCapitalEur: pEur,
      eurCashEur: null,
      usdCashEur: null,
      manual: false,
      reconstructed: false,
      note: ''
    });
  });

  // 2) Sobrescribir / enriquecer con data.cashHistory (tiene prioridad y desglose inversión/personal)
  const cHist = (Array.isArray(data.cashHistory) ? data.cashHistory : [])
    .filter((p) => p && p.date && p.date <= todayIso && Number.isFinite(Number(p.totalCashEur)))
    .sort((a, b) => a.date.localeCompare(b.date));

  cHist.forEach((p) => {
    const existing = pointMap.get(p.date);
    const totalCashEur = Math.max(0, Number(p.totalCashEur) || 0);
    const hasSplit = Number.isFinite(Number(p.investedCashEur)) && Number.isFinite(Number(p.personalCashEur));
    const investedCashEur = hasSplit ? Math.max(0, Number(p.investedCashEur)) : totalCashEur;
    const personalCashEur = hasSplit ? Math.max(0, Number(p.personalCashEur)) : 0;
    const portfolioEur =
      Number.isFinite(Number(p.portfolioEur)) && Number(p.portfolioEur) > 0
        ? Number(p.portfolioEur)
        : existing?.portfolioEur ?? null;
    const investmentCapitalEur =
      Number.isFinite(Number(p.investmentCapitalEur)) && Number(p.investmentCapitalEur) > 0
        ? Number(p.investmentCapitalEur)
        : portfolioEur;

    pointMap.set(p.date, {
      date: p.date,
      totalCashEur,
      investedCashEur,
      personalCashEur,
      portfolioEur,
      investmentCapitalEur,
      eurCashEur: Number.isFinite(Number(p.eurCashEur)) ? Number(p.eurCashEur) : null,
      usdCashEur: Number.isFinite(Number(p.usdCashEur)) ? Number(p.usdCashEur) : null,
      manual: Boolean(p.manual),
      reconstructed: false,
      note: String(p.note || '').trim()
    });
  });

  // 3) Asegurar el punto en vivo de hoy
  const existingToday = pointMap.get(todayIso);
  pointMap.set(todayIso, {
    date: todayIso,
    totalCashEur: liveTotalCashEur,
    investedCashEur: liveInvestedCashEur,
    personalCashEur: livePersonalCashEur,
    portfolioEur: livePortfolioEur,
    investmentCapitalEur: liveInvCapEur,
    eurCashEur: liveEurCashEur,
    usdCashEur: liveUsdCashEur,
    manual: false,
    reconstructed: false,
    isToday: true,
    note: existingToday?.note || ''
  });

  // 4) Reconstrucción retroactiva desde wealthEvents anteriores al primer corte guardado
  const recordedDates = Array.from(pointMap.keys()).sort();
  const earliestRecordedDate = recordedDates[0] || todayIso;
  const anchor = pointMap.get(earliestRecordedDate);

  const priorEventDates = Array.from(eventsByDate.keys())
    .filter((d) => d < earliestRecordedDate)
    .sort()
    .reverse();

  if (priorEventDates.length > 0 && anchor) {
    let runningCash = anchor.totalCashEur;
    let runningPort = anchor.portfolioEur !== null ? anchor.portfolioEur : livePortfolioEur;
    let earliestNetDelta = 0;

    priorEventDates.forEach((d, idx) => {
      const dayEvs = eventsByDate.get(d) || [];
      const dayNetDelta = dayEvs.reduce((acc, ev) => acc + (Number(ev.deltaEur) || 0), 0);
      if (idx === priorEventDates.length - 1) earliestNetDelta = dayNetDelta;

      pointMap.set(d, {
        date: d,
        totalCashEur: Math.max(0, Math.round(runningCash * 100) / 100),
        investedCashEur: Math.max(0, Math.round(runningCash * 100) / 100),
        personalCashEur: 0,
        portfolioEur: Math.max(runningCash, Math.round(runningPort * 100) / 100),
        investmentCapitalEur: Math.max(runningCash, Math.round(runningPort * 100) / 100),
        eurCashEur: null,
        usdCashEur: null,
        manual: false,
        reconstructed: true,
        note: ''
      });

      runningCash = Math.max(0, runningCash - dayNetDelta);
      runningPort = Math.max(runningCash, runningPort - dayNetDelta);
    });

    if (Math.abs(earliestNetDelta) > 0.01) {
      const firstEvDate = priorEventDates[priorEventDates.length - 1];
      const baseDate = shiftIsoDateDays(firstEvDate, -1);
      if (!pointMap.has(baseDate)) {
        pointMap.set(baseDate, {
          date: baseDate,
          totalCashEur: Math.max(0, Math.round(runningCash * 100) / 100),
          investedCashEur: Math.max(0, Math.round(runningCash * 100) / 100),
          personalCashEur: 0,
          portfolioEur: Math.max(runningCash, Math.round(runningPort * 100) / 100),
          investmentCapitalEur: Math.max(runningCash, Math.round(runningPort * 100) / 100),
          eurCashEur: null,
          usdCashEur: null,
          manual: false,
          reconstructed: true,
          note: 'Saldo previo reconstruido'
        });
      }
    }
  }

  let rawTimeline = Array.from(pointMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  // Rellenar portfolioEur si algún punto manual no lo especificó (interpolación lineal o vecino más cercano)
  rawTimeline.forEach((pt, idx) => {
    if (pt.portfolioEur !== null && pt.portfolioEur > 0) {
      pt.portfolioEstimated = false;
      return;
    }
    let prevValid = null;
    for (let i = idx - 1; i >= 0; i--) {
      if (rawTimeline[i].portfolioEur !== null && rawTimeline[i].portfolioEur > 0) {
        prevValid = rawTimeline[i];
        break;
      }
    }
    let nextValid = null;
    for (let i = idx + 1; i < rawTimeline.length; i++) {
      if (rawTimeline[i].portfolioEur !== null && rawTimeline[i].portfolioEur > 0) {
        nextValid = rawTimeline[i];
        break;
      }
    }
    let est = livePortfolioEur;
    if (prevValid && nextValid) {
      const t0 = isoDateToUtcDayNum(prevValid.date);
      const t1 = isoDateToUtcDayNum(nextValid.date);
      const tx = isoDateToUtcDayNum(pt.date);
      const alpha = t1 > t0 ? (tx - t0) / (t1 - t0) : 0.5;
      est = prevValid.portfolioEur + (nextValid.portfolioEur - prevValid.portfolioEur) * alpha;
    } else if (nextValid) {
      est = nextValid.portfolioEur;
    } else if (prevValid) {
      est = prevValid.portfolioEur;
    }
    pt.portfolioEur = Math.max(pt.totalCashEur, Math.round(est * 100) / 100);
    pt.investmentCapitalEur = pt.portfolioEur;
    pt.portfolioEstimated = true;
  });

  // Aplicar filtro de rango temporal
  let sliced = rawTimeline;
  if (rawTimeline.length > 1 && range !== 'ALL') {
    const endIso = rawTimeline[rawTimeline.length - 1].date;
    const [ey, em, ed] = endIso.split('-').map(Number);
    const endObj = new Date(Date.UTC(ey, em - 1, ed));
    let cutoffIso = rawTimeline[0].date;

    if (range === '1M') {
      const d = new Date(endObj);
      d.setUTCMonth(d.getUTCMonth() - 1);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '3M') {
      const d = new Date(endObj);
      d.setUTCMonth(d.getUTCMonth() - 3);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '6M') {
      const d = new Date(endObj);
      d.setUTCMonth(d.getUTCMonth() - 6);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === 'YTD') {
      cutoffIso = `${ey}-01-01`;
    } else if (range === '1A') {
      const d = new Date(endObj);
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      cutoffIso = d.toISOString().slice(0, 10);
    } else if (range === '3A') {
      const d = new Date(endObj);
      d.setUTCFullYear(d.getUTCFullYear() - 3);
      cutoffIso = d.toISOString().slice(0, 10);
    }

    const filtered = rawTimeline.filter((p) => p.date >= cutoffIso);
    if (filtered.length >= 1) sliced = filtered;
  }

  // Construir puntos finales con métricas derivadas
  let reconstructedCount = 0;
  let manualCount = 0;

  const firstCashEur = sliced.length
    ? (scope === 'INVESTED' ? sliced[0].investedCashEur : sliced[0].totalCashEur)
    : 0;
  const firstCashDisplay = convertCurrency(firstCashEur, 'EUR', displayCurrency, usdToEur);
  const firstPortEur = sliced.length
    ? (scope === 'INVESTED' ? sliced[0].investmentCapitalEur : sliced[0].portfolioEur)
    : 0;
  const firstPct = firstPortEur > 0 ? (firstCashEur / firstPortEur) * 100 : 0;

  const points = sliced.map((pt, idx) => {
    const prev = idx > 0 ? sliced[idx - 1] : null;
    const cashEur = scope === 'INVESTED' ? pt.investedCashEur : pt.totalCashEur;
    const portfolioEur = scope === 'INVESTED' ? pt.investmentCapitalEur : pt.portfolioEur;
    const prevCashEur = prev ? (scope === 'INVESTED' ? prev.investedCashEur : prev.totalCashEur) : cashEur;
    const prevPortEur = prev ? (scope === 'INVESTED' ? prev.investmentCapitalEur : prev.portfolioEur) : portfolioEur;

    const cashDisplay = convertCurrency(cashEur, 'EUR', displayCurrency, usdToEur);
    const portfolioDisplay = convertCurrency(portfolioEur, 'EUR', displayCurrency, usdToEur);
    const prevCashDisplay = convertCurrency(prevCashEur, 'EUR', displayCurrency, usdToEur);

    const pctPortfolio = portfolioEur > 0 ? (cashEur / portfolioEur) * 100 : 0;
    const prevPctPortfolio = prevPortEur > 0 ? (prevCashEur / prevPortEur) * 100 : pctPortfolio;

    const deltaCashEur = prev ? cashEur - prevCashEur : 0;
    const deltaCashDisplay = prev ? cashDisplay - prevCashDisplay : 0;
    const deltaCashPct = prev && prevCashEur > 0 ? (deltaCashEur / prevCashEur) * 100 : 0;

    const cumDeltaCashEur = cashEur - firstCashEur;
    const cumDeltaCashDisplay = cashDisplay - firstCashDisplay;
    const cumDeltaCashPct = firstCashEur > 0 ? (cumDeltaCashEur / firstCashEur) * 100 : 0;

    const deltaPctPp = prev ? pctPortfolio - prevPctPortfolio : 0;
    const cumDeltaPctPp = pctPortfolio - firstPct;

    const dayEvents = (eventsByDate.get(pt.date) || []).map((ev) => ({
      ...ev,
      deltaDisplay: convertCurrency(Number(ev.deltaEur) || 0, 'EUR', displayCurrency, usdToEur)
    }));

    if (pt.reconstructed) reconstructedCount += 1;
    if (pt.manual) manualCount += 1;

    return {
      date: pt.date,
      cashEur,
      cashDisplay,
      totalCashEur: pt.totalCashEur,
      investedCashEur: pt.investedCashEur,
      personalCashEur: pt.personalCashEur,
      investedCashDisplay: convertCurrency(pt.investedCashEur, 'EUR', displayCurrency, usdToEur),
      personalCashDisplay: convertCurrency(pt.personalCashEur, 'EUR', displayCurrency, usdToEur),
      portfolioEur,
      portfolioDisplay,
      pctPortfolio,
      eurCashDisplay: pt.eurCashEur !== null ? convertCurrency(pt.eurCashEur, 'EUR', displayCurrency, usdToEur) : null,
      usdCashDisplay: pt.usdCashEur !== null ? convertCurrency(pt.usdCashEur, 'EUR', displayCurrency, usdToEur) : null,
      deltaCashEur,
      deltaCashDisplay,
      deltaCashPct,
      cumDeltaCashEur,
      cumDeltaCashDisplay,
      cumDeltaCashPct,
      deltaPctPp,
      cumDeltaPctPp,
      events: dayEvents,
      hasEvents: dayEvents.length > 0,
      note: pt.note || '',
      manual: Boolean(pt.manual),
      reconstructed: Boolean(pt.reconstructed),
      portfolioEstimated: Boolean(pt.portfolioEstimated),
      isToday: Boolean(pt.isToday)
    };
  });

  // Estadísticas resumen sobre el rango visible
  let sumCash = 0;
  let sumPct = 0;
  let minCashDisplay = Infinity;
  let minCashDate = null;
  let maxCashDisplay = -Infinity;
  let maxCashDate = null;
  let minPct = Infinity;
  let minPctDate = null;
  let maxPct = -Infinity;
  let maxPctDate = null;

  points.forEach((pt) => {
    sumCash += pt.cashDisplay;
    sumPct += pt.pctPortfolio;
    if (pt.cashDisplay < minCashDisplay) {
      minCashDisplay = pt.cashDisplay;
      minCashDate = pt.date;
    }
    if (pt.cashDisplay > maxCashDisplay) {
      maxCashDisplay = pt.cashDisplay;
      maxCashDate = pt.date;
    }
    if (pt.pctPortfolio < minPct) {
      minPct = pt.pctPortfolio;
      minPctDate = pt.date;
    }
    if (pt.pctPortfolio > maxPct) {
      maxPct = pt.pctPortfolio;
      maxPctDate = pt.date;
    }
  });

  const count = points.length;
  const lastPt = count > 0 ? points[count - 1] : null;
  const firstPt = count > 0 ? points[0] : null;

  return {
    points,
    totalRecordedCount: rawTimeline.length,
    reconstructedCount,
    manualCount,
    scope,
    range,
    displayCurrency,
    hasExcludedCash: livePersonalCashEur > 0.01,
    startDate: firstPt?.date || todayIso,
    endDate: lastPt?.date || todayIso,
    summary: {
      currentCashDisplay: lastPt?.cashDisplay || 0,
      startCashDisplay: firstPt?.cashDisplay || 0,
      deltaCashDisplay: lastPt?.cumDeltaCashDisplay || 0,
      deltaCashPct: lastPt?.cumDeltaCashPct || 0,
      avgCashDisplay: count > 0 ? sumCash / count : 0,
      minCashDisplay: Number.isFinite(minCashDisplay) ? minCashDisplay : 0,
      minCashDate,
      maxCashDisplay: Number.isFinite(maxCashDisplay) ? maxCashDisplay : 0,
      maxCashDate,
      currentPct: lastPt?.pctPortfolio || 0,
      startPct: firstPt?.pctPortfolio || 0,
      deltaPctPp: lastPt?.cumDeltaPctPp || 0,
      avgPct: count > 0 ? sumPct / count : 0,
      minPct: Number.isFinite(minPct) ? minPct : 0,
      minPctDate,
      maxPct: Number.isFinite(maxPct) ? maxPct : 0,
      maxPctDate
    }
  };
}


