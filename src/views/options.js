// Pestaña 5: Opciones (alimentación EXCLUSIVA mediante subida de plantilla Excel pestaña "Tracker Options", 41 columnas originales, selector de columnas, tick Visualización móvil, filtros por mes/acción/estrategia y estadísticas)
import {
  formatCurrencyEU,
  formatNumberEU,
  formatPctEU,
  formatDateEU,
  formatMonthLabelEU,
  convertCurrency
} from '../core/formatters.js';
import {
  getOptionEffectiveDate,
  getOptionNormalizedStatus,
  computeOptionDaysToMaturity,
  computeProgressiveSavingsTaxSpain,
  computeOptionsRiskExposureSeries,
  OPTIONS_RISK_CUSTOM_MIN_DATE
} from '../core/quant.js';
import {
  DEFAULT_OPTIONS_VISIBLE_COLS,
  MOBILE_OPTIONS_COLS
} from '../state/store.js';
import { DISTRIBUTION_PALETTE, mountOptionsRiskChart, escapeAttr } from '../components/charts.js';

const PCT_RATIO_COLS = new Set(['M', 'N', 'S', 'AB', 'AD']);
const CURRENCY_USD_COLS = new Set(['I', 'J', 'K', 'Q', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AM', 'AN', 'AP', 'AQ', 'AR', 'AS']);
const INT_COLS = new Set(['L', 'P', 'R', 'AC', 'AL']);
const DATE_COLS = new Set(['B', 'H', 'U', 'AI', 'AO']);

function getOptionDtmDays(rawVal) {
  if (typeof rawVal === 'number' && Number.isFinite(rawVal)) return rawVal;
  if (typeof rawVal === 'string' && /^\s*-?\d+([.,]\d+)?\s*$/.test(rawVal)) {
    const parsed = Number(rawVal.trim().replace(',', '.'));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function getOptionDtmTierClass(days) {
  if (days <= 7) return 'ag-dtm-t1';
  if (days <= 15) return 'ag-dtm-t2';
  if (days <= 45) return 'ag-dtm-t3';
  if (days <= 105) return 'ag-dtm-t4';
  return 'ag-dtm-t5';
}

function renderOptionDtmBadge(rawVal) {
  const days = getOptionDtmDays(rawVal);
  if (days !== null) {
    const tierCls = getOptionDtmTierClass(days);
    return `<span class="ag-dtm-badge ${tierCls}">${formatNumberEU(days, 0)} D</span>`;
  }
  const s = String(rawVal);
  if (s.toLowerCase() === 'closed') return `<span class="ag-badge ag-badge-info">Closed</span>`;
  if (s.toLowerCase() === 'expired') return `<span class="ag-badge ag-badge-neutral">Expired</span>`;
  return s;
}

function formatOptionCell(colKey, rawVal, row = null) {
  if (colKey === 'O') {
    const dynamicVal = row ? computeOptionDaysToMaturity(row) : rawVal;
    if (dynamicVal === null || dynamicVal === undefined || dynamicVal === '') return '—';
    return renderOptionDtmBadge(dynamicVal);
  }
  if (rawVal === null || rawVal === undefined || rawVal === '') return '—';
  if (DATE_COLS.has(colKey)) return formatDateEU(rawVal);
  if (colKey === 'T') {
    return `<span class="ag-badge ag-badge-info">${rawVal}</span>`;
  }
  if (colKey === 'F') {
    const isPut = String(rawVal).toLowerCase() === 'put';
    return `<span class="ag-badge ${isPut ? 'ag-badge-amber' : 'ag-badge-info'}">${rawVal}</span>`;
  }
  if (PCT_RATIO_COLS.has(colKey)) {
    const n = Number(rawVal);
    if (!Number.isFinite(n)) return String(rawVal);
    const color = colKey === 'AB' || colKey === 'AD' ? (n >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)') : 'inherit';
    return `<span style="color:${color}">${formatPctEU(n, 2, true)}</span>`;
  }
  if (INT_COLS.has(colKey)) {
    return formatNumberEU(rawVal, 0);
  }
  if (CURRENCY_USD_COLS.has(colKey)) {
    const n = Number(rawVal);
    if (!Number.isFinite(n)) return String(rawVal);
    if (colKey === 'Y' || colKey === 'AS') {
      const cls = n >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
      return `<strong style="color:${cls}">${formatCurrencyEU(n, 'USD', 2, true)}</strong>`;
    }
    return formatCurrencyEU(n, 'USD', 2);
  }
  return String(rawVal);
}

function isNumericOptCol(colKey) {
  return PCT_RATIO_COLS.has(colKey) || CURRENCY_USD_COLS.has(colKey) || INT_COLS.has(colKey);
}

function sortOptionRows(rows, optSort) {
  if (!optSort || !optSort.key) return rows;
  const colKey = optSort.key;
  const dirMul = optSort.dir === 'asc' ? 1 : -1;
  const numericCol = isNumericOptCol(colKey);
  const dateCol = DATE_COLS.has(colKey);

  return [...rows].sort((a, b) => {
    const av = colKey === 'O' ? computeOptionDaysToMaturity(a) : a[colKey];
    const bv = colKey === 'O' ? computeOptionDaysToMaturity(b) : b[colKey];
    const aEmpty = av === null || av === undefined || av === '';
    const bEmpty = bv === null || bv === undefined || bv === '';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;

    // Days to Maturity (O): agrupar primero posiciones abiertas con días numéricos, luego Closed/Expired
    if (colKey === 'O') {
      const ad = getOptionDtmDays(av);
      const bd = getOptionDtmDays(bv);
      if (ad !== null && bd !== null) return (ad - bd) * dirMul;
      if (ad !== null) return -1;
      if (bd !== null) return 1;
      return String(av).localeCompare(String(bv), 'es', { sensitivity: 'base' }) * dirMul;
    }

    if (numericCol) {
      const an = Number(av);
      const bn = Number(bv);
      const aOk = Number.isFinite(an);
      const bOk = Number.isFinite(bn);
      if (aOk && bOk) return (an - bn) * dirMul;
      if (aOk) return -1;
      if (bOk) return 1;
    }

    if (dateCol) {
      return String(av).localeCompare(String(bv)) * dirMul;
    }

    return String(av).localeCompare(String(bv), 'es', { sensitivity: 'base', numeric: true }) * dirMul;
  });
}

export function renderOptionsView(data, ui) {
  const globalCur = data.meta.displayCurrency;
  const fx = data.meta.usdToEur;
  const irpf = Number(data.meta.irpfOptionsRate ?? 0.21);
  const optState = data.options;
  const allRows = optState.rows || [];
  const allCols = optState.columns || [];
  const mobileView = Boolean(optState.mobileView);
  const effectiveVisibleSet = mobileView
    ? new Set(MOBILE_OPTIONS_COLS)
    : new Set(optState.visibleColumns || DEFAULT_OPTIONS_VISIBLE_COLS);
  const flt = ui.optionsFilter;

  // Construir listas únicas para los filtros: Mes, Acción (Ticker), Estrategia
  const monthsSet = new Set();
  const tickersSet = new Set();
  const strategiesSet = new Set();

  allRows.forEach((r) => {
    const eff = getOptionEffectiveDate(r);
    if (eff && eff.length >= 7) monthsSet.add(eff.slice(0, 7));
    if (r.C) tickersSet.add(String(r.C).trim());
    if (r.E) strategiesSet.add(String(r.E).trim());
  });

  const months = Array.from(monthsSet).sort();
  const tickers = Array.from(tickersSet).sort();
  const strategies = Array.from(strategiesSet).sort();

  const filteredRows = allRows.filter((r) => {
    const eff = getOptionEffectiveDate(r) || '';
    const ym = eff.slice(0, 7);
    const st = getOptionNormalizedStatus(r);
    if (flt.month !== 'ALL' && ym !== flt.month) return false;
    if (flt.ticker !== 'ALL' && String(r.C).trim() !== flt.ticker) return false;
    if (flt.strategy !== 'ALL' && String(r.E).trim() !== flt.strategy) return false;
    if (flt.status !== 'ALL') {
      if (flt.status === 'CLOSED_EXPIRED' && st === 'Open') return false;
      if (flt.status === 'OPEN' && st !== 'Open') return false;
    }
    return true;
  });

  // Estadísticas sobre operaciones filtradas
  let totalGrossUsd = 0;
  let wins = 0;
  let closedOrExpiredCount = 0;
  let openCount = 0;
  let openCapRiskUsd = 0;
  let openCapRiskExclCcUsd = 0;
  const byTickerUsd = new Map();

  filteredRows.forEach((r) => {
    const pnl = Number(r.Y) || 0;
    totalGrossUsd += pnl;
    if (pnl >= 0) wins += 1;
    const st = getOptionNormalizedStatus(r);
    if (st === 'Open') {
      openCount += 1;
      openCapRiskUsd += Number(r.Z) || 0;
      openCapRiskExclCcUsd += Number(r.AA) || 0;
    } else {
      closedOrExpiredCount += 1;
    }
    const tk = r.C || 'Otros';
    byTickerUsd.set(tk, (byTickerUsd.get(tk) || 0) + pnl);
  });

  const totalGrossEur = convertCurrency(totalGrossUsd, 'USD', 'EUR', fx);
  const totalGrossDisplay = convertCurrency(totalGrossUsd, 'USD', globalCur, fx);
  const irpfMode = data.meta.irpfMode || 'PROGRESSIVE';

  let taxEur = 0;
  let effectiveRate = 0;
  let marginalRate = 0.19;
  let bracketsHtml = '';

  if (irpfMode === 'FLAT_21') {
    taxEur = totalGrossEur > 0 ? totalGrossEur * irpf : 0;
    effectiveRate = totalGrossEur > 0 ? irpf : 0;
    marginalRate = irpf;
  } else {
    const prog = computeProgressiveSavingsTaxSpain(totalGrossEur);
    taxEur = prog.taxEur;
    effectiveRate = prog.effectiveRate;
    marginalRate = prog.marginalRate;
    if (prog.bracketsUsed.length) {
      bracketsHtml = `
        <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
          <div style="font-weight:600;margin-bottom:2px;color:var(--ag-text-secondary)">Tramos Base del Ahorro aplicados:</div>
          ${prog.bracketsUsed
            .map(
              (b) => `
            <div style="display:flex;justify-content:space-between;gap:12px">
              <span>${b.label}:</span>
              <span class="tabular-nums">${formatCurrencyEU(convertCurrency(b.taxableEur, 'EUR', globalCur, fx), globalCur)} → <strong>-${formatCurrencyEU(convertCurrency(b.taxEur, 'EUR', globalCur, fx), globalCur)}</strong></span>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }
  }

  const totalTaxDisplay = convertCurrency(taxEur, 'EUR', globalCur, fx);
  const totalNetDisplay = totalGrossDisplay - totalTaxDisplay;
  const winRatePct = filteredRows.length > 0 ? (wins / filteredRows.length) * 100 : 0;
  const openCapRiskDisplay = convertCurrency(openCapRiskUsd, 'USD', globalCur, fx);
  const openCapRiskExclDisplay = convertCurrency(openCapRiskExclCcUsd, 'USD', globalCur, fx);

  const optTaxTooltip = escapeAttr(`
    <div style="font-weight:600;margin-bottom:4px">Liquidación IRPF Opciones (Filtro activo)</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Base Bruta:</span><strong class="tabular-nums">${formatCurrencyEU(totalGrossDisplay, globalCur)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Tipo Medio Efectivo:</span><strong class="tabular-nums">${formatPctEU(effectiveRate, 2, true)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Tipo Marginal:</span><strong class="tabular-nums">${formatPctEU(marginalRate, 0, true)}</strong></div>
    ${bracketsHtml}
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
      <span>Cuota Total IRPF:</span>
      <strong class="tabular-nums" style="color:var(--ag-negative)">-${formatCurrencyEU(totalTaxDisplay, globalCur)}</strong>
    </div>
  `);

  const tickerRank = Array.from(byTickerUsd.entries())
    .map(([ticker, usdVal]) => ({
      ticker,
      valDisplay: convertCurrency(usdVal, 'USD', globalCur, fx),
      netDisplay: convertCurrency(usdVal > 0 ? usdVal * (1 - effectiveRate) : usdVal, 'USD', globalCur, fx)
    }))
    .sort((a, b) => b.valDisplay - a.valDisplay);
  const maxTickerVal = Math.max(1, ...tickerRank.map((t) => Math.abs(t.valDisplay)));

  const activeCols = allCols.filter(([colKey]) => effectiveVisibleSet.has(colKey));
  const optSort = ui.optSort || { key: null, dir: 'asc' };
  const sortedRows = sortOptionRows(filteredRows, optSort);

  const collapsed = ui.optCollapsed || { risk: false, underlying: false, list: false };
  const riskCfg = ui.optRiskChart || {
    granularity: 'WEEKLY',
    riskMode: 'TOTAL',
    baseMode: 'PORTFOLIO',
    periodMode: 'ALL',
    customStart: OPTIONS_RISK_CUSTOM_MIN_DATE,
    customEnd: null,
    showPeak: true
  };
  const isLiqBase = riskCfg.baseMode === 'LIQUIDITY';
  const isCustomPeriod = riskCfg.periodMode === 'CUSTOM';
  const riskSeries = computeOptionsRiskExposureSeries(data, {
    granularity: riskCfg.granularity || 'WEEKLY',
    riskMode: riskCfg.riskMode || 'TOTAL',
    baseMode: isLiqBase ? 'LIQUIDITY' : 'PORTFOLIO',
    periodMode: isCustomPeriod ? 'CUSTOM' : 'ALL',
    customStart: riskCfg.customStart || OPTIONS_RISK_CUSTOM_MIN_DATE,
    customEnd: riskCfg.customEnd || null
  });
  const riskSum = riskSeries.summary;
  const riskPrimaryColor = isLiqBase ? '#17b8c8' : '#f59e0b';
  const customStartVal = riskCfg.customStart && riskCfg.customStart >= OPTIONS_RISK_CUSTOM_MIN_DATE
    ? riskCfg.customStart
    : OPTIONS_RISK_CUSTOM_MIN_DATE;
  const customEndVal = riskCfg.customEnd && riskCfg.customEnd <= riskSeries.endDate
    ? riskCfg.customEnd
    : riskSeries.endDate;
  const granLabels = [
    { id: 'WEEKLY', label: 'Semanal (Pond.)' },
    { id: 'DAILY', label: 'Diaria' },
    { id: 'MONTHLY', label: 'Mensual (Pond.)' }
  ];

  const renderCollapseBtn = (sectionKey, isClosed) => `
    <button
      type="button"
      class="ag-btn py-1 px-2.5 text-xs shrink-0"
      data-action="toggle-opt-section"
      data-section="${sectionKey}"
      aria-expanded="${isClosed ? 'false' : 'true'}"
      title="${isClosed ? 'Expandir bloque' : 'Contraer bloque'}"
    >
      <span>${isClosed ? '▾ Expandir' : '▴ Contraer'}</span>
    </button>
  `;

  return `
    <div class="space-y-5">
      <!-- Zona EXCLUSIVA de Subida de Plantilla Excel ("Tracker Options") -->
      <div class="ag-upload-zone" id="options-dropzone">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="ag-badge ag-badge-info">Feed exclusivo por Excel</span>
            <h2 class="text-base font-semibold m-0">Sincronización de Plantilla — Pestaña "Tracker Options"</h2>
          </div>
          <p class="text-xs m-0 mt-1" style="color:var(--ag-text-secondary)">
            Sube tu archivo <code>Máster - Option tracker.xlsx</code>. Se extrae únicamente la pestaña <strong>"Tracker Options"</strong> actualizando las operaciones previas e incorporando las nuevas.
          </p>
          <div class="text-xs mt-1" style="color:var(--ag-text-muted)">
            Fuente activa: <strong>${optState.lastUploadName || 'Plantilla precargada'}</strong> · ${formatDateEU(optState.lastUploadAt)} · ${allRows.length} operaciones registradas
          </div>
          ${
            flt.syncNotice
              ? `<div class="mt-2 text-xs font-medium px-3 py-1.5 rounded-lg inline-block" style="background:var(--ag-positive-soft);color:var(--ag-positive)">
                  ✓ ${flt.syncNotice}
                </div>`
              : ''
          }
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select class="ag-select text-xs" data-action="change-irpf-mode" title="Régimen fiscal IRPF sobre opciones">
            <option value="PROGRESSIVE" ${irpfMode !== 'FLAT_21' ? 'selected' : ''}>IRPF: Tramos ahorro (19–30%)</option>
            <option value="FLAT_21" ${irpfMode === 'FLAT_21' ? 'selected' : ''}>IRPF: Tipo fijo (21%)</option>
          </select>
          <button type="button" class="ag-btn" data-action="export-options-csv">Exportar vista CSV</button>
          <button
            type="button"
            class="ag-btn"
            data-action="export-movements-xlsx"
            data-scope="ALL"
            title="Descargar Excel (.xlsx) con el histórico detallado de movimientos de Acciones, Bitcoin y Liquidez"
            style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
          >
            <span>📥 Histórico mov. (.xlsx)</span>
          </button>
          <label class="ag-btn ag-btn-primary cursor-pointer">
            <span>Subir Excel ("Tracker Options")</span>
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="hidden" data-action="upload-options-xlsx"/>
          </label>
        </div>
      </div>

      <!-- KPIs Estadísticos de Opciones (recalculados en tiempo real según filtros) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="ag-card">
          <div class="ag-kpi-label">P&amp;L Bruto Opciones (Filtro)</div>
          <div class="ag-kpi-value" style="color:${totalGrossDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
            ${formatCurrencyEU(totalGrossDisplay, globalCur, 2, true)}
          </div>
          <div class="text-xs mt-1.5 tabular-nums" style="color:var(--ag-text-muted)">
            Original plantilla: ${formatCurrencyEU(totalGrossUsd, 'USD', 2, true)}
          </div>
        </div>

        <div class="ag-card cursor-help" data-tooltip-html="${optTaxTooltip}">
          <div class="flex items-center justify-between">
            <span class="ag-kpi-label">Renta NETA Opciones (${irpfMode === 'FLAT_21' ? 'Fijo 21%' : 'Tramos IRPF'})</span>
            <span class="ag-badge ag-badge-pos">-${formatPctEU(effectiveRate, 1, true)} ef.</span>
          </div>
          <div class="ag-kpi-value" style="color:${totalNetDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
            ${formatCurrencyEU(totalNetDisplay, globalCur, 2, true)}
          </div>
          <div class="text-xs mt-1.5 tabular-nums" style="color:var(--ag-text-muted)">
            Cuota IRPF: -${formatCurrencyEU(totalTaxDisplay, globalCur)} (Marg. ${formatPctEU(marginalRate, 0, true)}) ⓘ
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Tasa de Acierto (Win Rate)</div>
          <div class="ag-kpi-value">${formatPctEU(winRatePct, 1)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            ${filteredRows.length} oper. (${closedOrExpiredCount} cerradas/exp. · ${openCount} abiertas)
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Capital en Riesgo Actual (Abiertas)</div>
          <div class="ag-kpi-value">${formatCurrencyEU(openCapRiskDisplay, globalCur)}</div>
          <div class="text-xs mt-1.5 tabular-nums" style="color:var(--ag-text-muted)">
            Excl. Covered Calls: ${formatCurrencyEU(openCapRiskExclDisplay, globalCur)}
          </div>
        </div>
      </div>

      <!-- 1) Capital en Riesgo en Opciones (% sobre Cartera o Liquidez) -->
      <div class="ag-card" id="opt-risk-exposure-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.risk ? '' : 'mb-3'}">
          <h3 class="text-base font-semibold m-0">
            Capital en Riesgo en Opciones (${isLiqBase ? '% sobre Liquidez' : '% sobre Cartera'})
          </h3>
          ${renderCollapseBtn('risk', Boolean(collapsed.risk))}
        </div>
        ${
          collapsed.risk
            ? ''
            : `
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                ${
                  riskSeries.windowStartDate
                    ? `<span class="ag-badge ${isLiqBase ? 'ag-badge-info' : 'ag-badge-amber'}">${
                        isCustomPeriod
                          ? `${formatDateEU(riskSeries.windowStartDate)} → ${formatDateEU(riskSeries.windowEndDate)}`
                          : `Desde ${formatDateEU(riskSeries.firstDate)}`
                      }</span>`
                    : ''
                }
              </div>
              <p class="text-xs m-0 mt-1" style="color:var(--ag-text-muted)">
                ${
                  riskSeries.points.length
                    ? `Calculado día a día desde tu Excel "Tracker Options" (${riskSeries.totalDays} días) · ${
                        isLiqBase
                          ? `Ref. Liquidez total: ${formatCurrencyEU(riskSeries.liquidityDisplay, globalCur)} (≤ 100 % = Cash-Secured)`
                          : `Ref. Patrimonio Neto: ${formatCurrencyEU(riskSeries.netWorthDisplay, globalCur)}`
                      }`
                    : 'Sube tu Excel "Tracker Options" para calcular la exposición histórica de capital en riesgo'
                }
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <!-- Selector de referencia: Cartera Total vs Liquidez únicamente -->
              <div class="ag-seg-group" role="group" aria-label="Base de comparación del capital en riesgo">
                <button
                  type="button"
                  class="ag-seg-btn ${!isLiqBase ? 'active' : ''}"
                  data-action="set-opt-risk-base"
                  data-base="PORTFOLIO"
                  title="Porcentaje de capital en riesgo respecto al Patrimonio Neto Total"
                >
                  % s/ Cartera
                </button>
                <button
                  type="button"
                  class="ag-seg-btn ${isLiqBase ? 'active' : ''}"
                  data-action="set-opt-risk-base"
                  data-base="LIQUIDITY"
                  title="Porcentaje de capital en riesgo respecto a tu Liquidez únicamente (≤ 100 % cubierto en efectivo)"
                >
                  % s/ Liquidez
                </button>
              </div>

              <!-- Selector de granularidad: Semanal ponderado / Diaria / Mensual ponderado -->
              <div class="ag-seg-group" role="group" aria-label="Granularidad capital en riesgo">
                ${granLabels
                  .map(
                    (g) => `
                  <button
                    type="button"
                    class="ag-seg-btn ${riskCfg.granularity === g.id ? 'active' : ''}"
                    data-action="set-opt-risk-granularity"
                    data-granularity="${g.id}"
                  >
                    ${g.label}
                  </button>
                `
                  )
                  .join('')}
              </div>

              <!-- Selector de periodo: Todo vs Periodo concreto (desde 15/09/2026) -->
              <div class="ag-seg-group" role="group" aria-label="Periodo temporal capital en riesgo">
                <button
                  type="button"
                  class="ag-seg-btn ${!isCustomPeriod ? 'active' : ''}"
                  data-action="set-opt-risk-period"
                  data-period="ALL"
                  title="Mostrar histórico completo desde la primera operación"
                >
                  Todo
                </button>
                <button
                  type="button"
                  class="ag-seg-btn ${isCustomPeriod ? 'active' : ''}"
                  data-action="set-opt-risk-period"
                  data-period="CUSTOM"
                  title="Elegir un periodo concreto de fechas a partir del 15/09/2026"
                >
                  Periodo concreto
                </button>
              </div>

              <!-- Selector de métrica Excel: Columna Z (Total) vs Columna AA (Excl. Covered Calls) -->
              <div class="ag-seg-group" role="group" aria-label="Tipo de capital en riesgo">
                <button
                  type="button"
                  class="ag-seg-btn ${riskCfg.riskMode !== 'EXCL_CC' ? 'active' : ''}"
                  data-action="set-opt-risk-mode"
                  data-mode="TOTAL"
                  title="Incluye todas las operaciones (Columna Z del Excel)"
                >
                  Total (Col. Z)
                </button>
                <button
                  type="button"
                  class="ag-seg-btn ${riskCfg.riskMode === 'EXCL_CC' ? 'active' : ''}"
                  data-action="set-opt-risk-mode"
                  data-mode="EXCL_CC"
                  title="Excluye Covered Calls al estar respaldadas por acciones en cartera (Columna AA del Excel)"
                >
                  Excl. Covered Calls
                </button>
              </div>

              ${
                riskCfg.granularity !== 'DAILY'
                  ? `
                <button
                  type="button"
                  class="ag-btn py-1 px-2.5 text-xs"
                  data-action="toggle-opt-risk-peak"
                  style="opacity:${riskCfg.showPeak ? '1' : '0.48'};border-color:${riskCfg.showPeak ? '#ef4444' : 'var(--ag-border)'}"
                  title="Mostrar u ocultar el pico máximo diario alcanzado dentro de cada semana/mes"
                >
                  <span style="width:8px;height:8px;border-radius:50%;background:#ef4444;display:inline-block"></span>
                  <span>Pico máx.</span>
                </button>
              `
                  : ''
              }
            </div>
          </div>

          ${
            isCustomPeriod
              ? `
            <div class="flex flex-wrap items-center gap-2.5 p-2.5 rounded-lg mb-3 text-xs" id="opt-risk-custom-period-bar" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <span class="font-medium" style="color:var(--ag-text-secondary)">Periodo concreto (mín. 15/09/2026):</span>
              <label class="inline-flex items-center gap-1.5">
                <span style="color:var(--ag-text-muted)">Desde</span>
                <input
                  type="date"
                  id="opt-risk-custom-start"
                  class="ag-input py-1 px-2 text-xs tabular-nums"
                  min="${OPTIONS_RISK_CUSTOM_MIN_DATE}"
                  max="${riskSeries.endDate}"
                  value="${customStartVal}"
                />
              </label>
              <label class="inline-flex items-center gap-1.5">
                <span style="color:var(--ag-text-muted)">Hasta</span>
                <input
                  type="date"
                  id="opt-risk-custom-end"
                  class="ag-input py-1 px-2 text-xs tabular-nums"
                  min="${OPTIONS_RISK_CUSTOM_MIN_DATE}"
                  max="${riskSeries.endDate}"
                  value="${customEndVal}"
                />
              </label>
              <button
                type="button"
                class="ag-btn py-1 px-2 text-xs"
                data-action="reset-opt-risk-custom-dates"
                title="Restablecer periodo concreto del 15/09/2026 hasta hoy"
              >
                15/09/2026 → Hoy
              </button>
            </div>
          `
              : ''
          }

          <!-- Mini KPIs de resumen del histórico de riesgo -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div class="p-3 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="text-xs" style="color:var(--ag-text-secondary)">Media ponderada (${isLiqBase ? 's/ Liquidez' : 's/ Cartera'})</div>
              <div class="text-base font-bold tabular-nums mt-0.5" style="color:${riskPrimaryColor}">
                ${formatPctEU(riskSum.avgPct, 1)} <span class="text-xs font-medium" style="color:var(--ag-text-secondary)">(${formatCurrencyEU(riskSum.avgRiskDisplay, globalCur)})</span>
              </div>
              <div class="text-[11px] mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                ${isLiqBase ? `s/ Cartera: ${formatPctEU(riskSum.avgPctPortfolio, 1)}` : `s/ Liquidez: ${riskSeries.liquidityEur > 0 ? formatPctEU(riskSum.avgPctLiquidity, 1) : '—'}`} · ${formatPctEU(riskSum.daysWithExposurePct, 0)} días con riesgo
              </div>
            </div>

            <div class="p-3 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="text-xs" style="color:var(--ag-text-secondary)">Pico máximo (${isLiqBase ? 's/ Liquidez' : 's/ Cartera'})</div>
              <div class="text-base font-bold tabular-nums mt-0.5" style="color:var(--ag-negative)">
                ${formatPctEU(riskSum.maxPeakPct, 1)} <span class="text-xs font-medium" style="color:var(--ag-text-secondary)">(${formatCurrencyEU(riskSum.maxPeakDisplay, globalCur)})</span>
              </div>
              <div class="text-[11px] mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                ${riskSum.maxPeakDate ? `Alcanzado el ${formatDateEU(riskSum.maxPeakDate)}` : 'Sin datos'}${isLiqBase ? ` · s/ Cartera: ${formatPctEU(riskSum.maxPeakPctPortfolio, 1)}` : (riskSeries.liquidityEur > 0 ? ` · s/ Liquidez: ${formatPctEU(riskSum.maxPeakPctLiquidity, 1)}` : '')}
              </div>
            </div>

            <div class="p-3 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="text-xs" style="color:var(--ag-text-secondary)">${isCustomPeriod && riskSeries.windowEndDate !== riskSeries.endDate ? `Exposición al ${formatDateEU(riskSeries.windowEndDate)}` : 'Exposición actual hoy'} (${isLiqBase ? 's/ Liquidez' : 's/ Cartera'})</div>
              <div class="text-base font-bold tabular-nums mt-0.5">
                ${formatPctEU(riskSum.currentPct, 1)} <span class="text-xs font-medium" style="color:var(--ag-text-secondary)">(${formatCurrencyEU(riskSum.currentDisplay, globalCur)})</span>
              </div>
              <div class="text-[11px] mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                ${riskSum.currentOpenCount} ${riskSum.currentOpenCount === 1 ? 'operación activa' : 'operaciones activas'} · ${isLiqBase ? `s/ Cartera: ${formatPctEU(riskSum.currentPctPortfolio, 1)}` : `s/ Liquidez: ${riskSeries.liquidityEur > 0 ? formatPctEU(riskSum.currentPctLiquidity, 1) : '—'}`}
              </div>
            </div>
          </div>

          <div id="options-risk-chart" class="w-full"></div>

          <div class="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px]" style="color:var(--ag-text-muted)">
            <div class="flex flex-wrap items-center gap-3">
              <span><span style="color:${riskPrimaryColor}">▬</span> ${riskCfg.granularity === 'DAILY' ? `Exposición diaria (% ${isLiqBase ? 'liquidez' : 'cartera'})` : `Media ponderada (% ${isLiqBase ? 'liquidez' : 'cartera'})`}</span>
              ${riskCfg.granularity !== 'DAILY' && riskCfg.showPeak ? '<span><span style="color:#ef4444">┄</span> Pico máximo diario del periodo</span>' : ''}
              ${isLiqBase ? '<span><span style="color:#22c58b">┄</span> 100 % Liquidez (Cash-Secured)</span>' : ''}
              <span><span style="color:#2b8ff3">┄</span> Media del periodo</span>
            </div>
            <span>Pasa el cursor o toca la gráfica para inspeccionar ambos ratios y subyacentes</span>
          </div>
        `
        }
      </div>

      <!-- 2) Gráfico de Estadísticas por Subyacente (una columna vertical, numerada y ordenada de mayor a menor) -->
      <div class="ag-card" id="opt-underlying-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.underlying ? '' : 'mb-3'}">
          <h3 class="text-base font-semibold m-0">Primas Generadas por Subyacente (Filtro activo)</h3>
          ${renderCollapseBtn('underlying', Boolean(collapsed.underlying))}
        </div>
        ${
          collapsed.underlying
            ? ''
            : `
          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-muted)">Ordenadas de mayor a menor · Pasa el cursor sobre cada barra para ver importe bruto y neto (tipo efectivo ${formatPctEU(effectiveRate, 2, true)})</p>
          <div class="space-y-2.5" id="opt-underlying-list">
            ${tickerRank
              .map((t, idx) => {
                const rankNum = idx + 1;
                const color = t.valDisplay >= 0 ? DISTRIBUTION_PALETTE[idx % DISTRIBUTION_PALETTE.length] : 'var(--ag-negative)';
                const widthPct = Math.min(100, (Math.abs(t.valDisplay) / maxTickerVal) * 100);
                const tip = escapeAttr(`
                  <div style="font-weight:600">#${rankNum} · Subyacente: ${t.ticker}</div>
                  <div style="margin-top:3px">P&amp;L Bruto: <strong class="tabular-nums">${formatCurrencyEU(t.valDisplay, globalCur, 2, true)}</strong></div>
                  <div>P&amp;L Neto (-${formatPctEU(effectiveRate, 2, true)} IRPF): <strong class="tabular-nums" style="color:var(--ag-positive)">${formatCurrencyEU(t.netDisplay, globalCur, 2, true)}</strong></div>
                `);
                return `
                  <div data-tooltip-html="${tip}" data-opt-rank-row="${rankNum}" class="flex items-center gap-3 cursor-pointer">
                    <span class="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums shrink-0" style="background:var(--ag-surface-2);color:var(--ag-text-secondary);border:1px solid var(--ag-border)">${rankNum}</span>
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center justify-between text-xs mb-1 gap-2">
                        <span class="font-semibold">${t.ticker}</span>
                        <span class="tabular-nums font-medium">${formatCurrencyEU(t.valDisplay, globalCur, 2, true)} <span style="color:var(--ag-text-muted)">(Neto: ${formatCurrencyEU(t.netDisplay, globalCur)})</span></span>
                      </div>
                      <div class="w-full h-2 rounded-full overflow-hidden" style="background:var(--ag-surface-2)">
                        <div style="width:${widthPct.toFixed(1)}%;background:${color};height:100%"></div>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>

      <!-- 3) Listado Completo de Operaciones (Filtros, Selector de Columnas, Visualización Móvil y Tabla) -->
      <div class="ag-card" id="opt-list-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.list ? '' : 'mb-3'}">
          <h3 class="text-base font-semibold m-0">Listado Completo de Operaciones</h3>
          ${renderCollapseBtn('list', Boolean(collapsed.list))}
        </div>
        ${
          collapsed.list
            ? ''
            : `
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div class="flex flex-wrap items-center gap-2">
              <!-- Filtro por Mes -->
              <select id="opt-filter-month" class="ag-select text-xs" aria-label="Filtrar opciones por mes">
                <option value="ALL" ${flt.month === 'ALL' ? 'selected' : ''}>Mes: Todos (${allRows.length})</option>
                ${months.map((m) => `<option value="${m}" ${flt.month === m ? 'selected' : ''}>${formatMonthLabelEU(m)}</option>`).join('')}
              </select>

              <!-- Filtro por Acción (Ticker) -->
              <select id="opt-filter-ticker" class="ag-select text-xs" aria-label="Filtrar opciones por acción">
                <option value="ALL" ${flt.ticker === 'ALL' ? 'selected' : ''}>Acción: Todas</option>
                ${tickers.map((tk) => `<option value="${escapeAttr(tk)}" ${flt.ticker === tk ? 'selected' : ''}>${tk}</option>`).join('')}
              </select>

              <!-- Filtro por Estrategia -->
              <select id="opt-filter-strategy" class="ag-select text-xs" aria-label="Filtrar opciones por estrategia">
                <option value="ALL" ${flt.strategy === 'ALL' ? 'selected' : ''}>Estrategia: Todas</option>
                ${strategies.map((st) => `<option value="${escapeAttr(st)}" ${flt.strategy === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>

              <!-- Filtro Estado -->
              <select id="opt-filter-status" class="ag-select text-xs" aria-label="Filtrar opciones por estado">
                <option value="ALL" ${flt.status === 'ALL' ? 'selected' : ''}>Estado: Todas</option>
                <option value="CLOSED_EXPIRED" ${flt.status === 'CLOSED_EXPIRED' ? 'selected' : ''}>Cerradas / Expiradas</option>
                <option value="OPEN" ${flt.status === 'OPEN' ? 'selected' : ''}>Abiertas</option>
              </select>

              ${
                flt.month !== 'ALL' || flt.ticker !== 'ALL' || flt.strategy !== 'ALL' || flt.status !== 'ALL'
                  ? `<button type="button" class="ag-btn text-xs" data-action="reset-options-filters">Limpiar filtros</button>`
                  : ''
              }
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <!-- Tick de Visualización Móvil (filtra las 10 columnas más relevantes) -->
              <label class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer px-3 py-1.5 rounded-lg" style="background:${mobileView ? 'var(--ag-primary-soft)' : 'var(--ag-surface-2)'};border:1px solid ${mobileView ? 'var(--ag-primary)' : 'var(--ag-border)'}" title="Muestra únicamente las 10 columnas más relevantes para lectura móvil">
                <input type="checkbox" data-action="toggle-options-mobile" ${mobileView ? 'checked' : ''}/>
                <span>Visualización móvil</span>
              </label>

              <!-- Desplegable Activar / Desactivar Columnas -->
              <div class="ag-dropdown-wrap">
                <button type="button" class="ag-btn" data-action="toggle-dropdown" data-dropdown-id="opt-columns">
                  <span>Columnas (${activeCols.length}/${allCols.length}${mobileView ? ' · Móvil' : ''})</span>
                  <span>▾</span>
                </button>
                ${
                  ui.openDropdown === 'opt-columns'
                    ? `
                  <div class="ag-dropdown-panel">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2" style="border-bottom:1px solid var(--ag-border)">
                      <span class="text-xs font-semibold">Columnas Tracker Options</span>
                      <div class="flex items-center gap-2">
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-primary)" data-action="opt-cols-preset" data-preset="ALL">Todas (41)</button>
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-text-secondary)" data-action="opt-cols-preset" data-preset="DEFAULT">Estándar</button>
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-text-secondary)" data-action="opt-cols-preset" data-preset="COMPACT">Esenciales</button>
                      </div>
                    </div>
                    <div class="space-y-1.5">
                      ${allCols
                        .map(
                          ([colKey, colLabel]) => `
                        <label class="flex items-center gap-2 text-xs py-1 px-1.5 rounded cursor-pointer" style="background:var(--ag-surface-2)">
                          <input type="checkbox" data-action="opt-toggle-col" data-col="${colKey}" ${effectiveVisibleSet.has(colKey) ? 'checked' : ''}/>
                          <span class="truncate"><strong style="color:var(--ag-text-muted)">${colKey}</strong> · ${colLabel.replace(/\n/g, ' ')}</span>
                        </label>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                    : ''
                }
              </div>
            </div>
          </div>

          <div class="ag-table-wrap ag-table-sticky">
            <table class="ag-table">
              <thead>
                <tr>
                  ${activeCols
                    .map(([colKey, colLabel]) => {
                      const cleanLabel = colLabel.replace(/\n/g, ' ');
                      const isSorted = optSort.key === colKey;
                      const sortIcon = isSorted ? (optSort.dir === 'asc' ? '▲' : '▼') : '⇅';
                      const ariaSort = isSorted ? (optSort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                      return `
                        <th
                          class="${isNumericOptCol(colKey) ? 'num' : ''} ag-sortable ${isSorted ? 'is-sorted' : ''}"
                          data-action="sort-opt-column"
                          data-col="${colKey}"
                          aria-sort="${ariaSort}"
                          title="Haz clic para ordenar por ${escapeAttr(cleanLabel)} (ascendente / descendente)"
                        >
                          <span class="inline-flex items-center gap-1">${cleanLabel}<span style="font-size:10px;opacity:${isSorted ? '1' : '0.42'}">${sortIcon}</span></span>
                        </th>
                      `;
                    })
                    .join('')}
                </tr>
              </thead>
              <tbody>
                ${
                  sortedRows.length
                    ? sortedRows
                        .map(
                          (row) => `
                    <tr>
                      ${activeCols
                        .map(
                          ([colKey]) =>
                            `<td class="${isNumericOptCol(colKey) ? 'num' : ''}">${formatOptionCell(colKey, row[colKey], row)}</td>`
                        )
                        .join('')}
                    </tr>
                  `
                        )
                        .join('')
                    : `<tr><td colspan="${Math.max(1, activeCols.length)}" class="text-center py-8 text-xs" style="color:var(--ag-text-muted)">No hay operaciones que coincidan con los filtros seleccionados.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    </div>
  `;
}

export function mountOptionsCharts(rootShell, data, ui) {
  if (ui.optCollapsed?.risk) return;
  const riskCfg = ui.optRiskChart || {
    granularity: 'WEEKLY',
    riskMode: 'TOTAL',
    baseMode: 'PORTFOLIO',
    periodMode: 'ALL',
    customStart: OPTIONS_RISK_CUSTOM_MIN_DATE,
    customEnd: null,
    showPeak: true
  };
  const riskSeries = computeOptionsRiskExposureSeries(data, {
    granularity: riskCfg.granularity || 'WEEKLY',
    riskMode: riskCfg.riskMode || 'TOTAL',
    baseMode: riskCfg.baseMode === 'LIQUIDITY' ? 'LIQUIDITY' : 'PORTFOLIO',
    periodMode: riskCfg.periodMode === 'CUSTOM' ? 'CUSTOM' : 'ALL',
    customStart: riskCfg.customStart || OPTIONS_RISK_CUSTOM_MIN_DATE,
    customEnd: riskCfg.customEnd || null
  });
  mountOptionsRiskChart(
    rootShell.querySelector('#options-risk-chart'),
    riskSeries,
    { showPeak: Boolean(riskCfg.showPeak) },
    rootShell
  );
}
