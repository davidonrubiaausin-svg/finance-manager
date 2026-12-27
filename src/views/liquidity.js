// Pestaña 4: Liquidez (desglose por cuenta/bróker y divisa, 100% manual e independiente de opciones, sin Saldo Original, encabezados ordenables, Undo 5 pasos y confirmación al eliminar)
import {
  formatCurrencyEU,
  formatNumberEU,
  formatPctEU,
  formatDateEU,
  convertCurrency
} from '../core/formatters.js';
import { computeGlobalPortfolio, computeCashEvolutionSeries } from '../core/quant.js';
import { DISTRIBUTION_PALETTE, escapeAttr, mountCashEvolutionChart } from '../components/charts.js';

const CASH_CHART_RANGES = [
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: 'YTD', label: 'YTD' },
  { id: '1A', label: '1A' },
  { id: '3A', label: '3A' },
  { id: 'ALL', label: 'Todo' }
];

function getLiquiditySortCols(displayCur) {
  return [
    { key: 'broker', label: 'Entidad / Bróker', num: false },
    { key: 'accountName', label: 'Cuenta', num: false },
    { key: 'currency', label: 'Divisa', num: false },
    { key: 'valueEur', label: `Valor en ${displayCur}`, num: true },
    { key: 'weightLiquidityPct', label: 'Peso Liquidez %', num: true },
    { key: 'apy', label: 'Remuneración', num: true },
    { key: 'includeInReturn', label: 'En Rentabilidad', num: false },
    { key: 'lastUpdated', label: 'Última Actualización', num: false }
  ];
}

function getLiqSortValue(acc, colKey) {
  switch (colKey) {
    case 'broker':
      return String(acc.broker || '');
    case 'accountName':
      return String(acc.accountName || '');
    case 'currency':
      return String(acc.currency || 'EUR');
    case 'valueEur':
      return Number(acc.valueEur) || 0;
    case 'weightLiquidityPct':
      return Number(acc.weightLiquidityPct) || 0;
    case 'apy':
      return Number(acc.apy) || 0;
    case 'includeInReturn':
      return acc.includeInReturn !== false ? 1 : 0;
    case 'lastUpdated':
      return String(acc.lastUpdated || '');
    default:
      return Number(acc.valueEur) || 0;
  }
}

function sortLiquidityAccounts(accounts, sortState) {
  const key = sortState?.key || 'valueEur';
  const dir = sortState?.dir === 'asc' ? 'asc' : 'desc';
  const isNum = key === 'valueEur' || key === 'weightLiquidityPct' || key === 'apy' || key === 'includeInReturn';
  const factor = dir === 'asc' ? 1 : -1;

  return [...accounts].sort((a, b) => {
    const va = getLiqSortValue(a, key);
    const vb = getLiqSortValue(b, key);
    let cmp = 0;
    if (isNum) {
      cmp = Number(va) - Number(vb);
    } else {
      cmp = String(va).localeCompare(String(vb), 'es', { sensitivity: 'base' });
    }
    if (cmp !== 0) return cmp * factor;
    return String(a.broker || '').localeCompare(String(b.broker || ''), 'es', { sensitivity: 'base' });
  });
}

export function renderLiquidityView(data, ui = {}) {
  const cur = data.meta.displayCurrency;
  const fx = Number(data.meta.usdToEur) || 0.92421;
  const gp = computeGlobalPortfolio(data);
  const liq = gp.liquidity;

  const liqSort = ui.liqSort || { key: 'valueEur', dir: 'desc' };
  const chartUi = ui.liqChart || { mode: 'BOTH', scope: 'TOTAL', range: 'ALL', collapsed: false };
  const chartMode = chartUi.mode === 'CASH' || chartUi.mode === 'PCT' ? chartUi.mode : 'BOTH';
  const chartScope = chartUi.scope === 'INVESTED' && liq.personalCashEur > 0.01 ? 'INVESTED' : 'TOTAL';
  const chartRange = chartUi.range || 'ALL';
  const cashSeries = computeCashEvolutionSeries(data, { range: chartRange, scope: chartScope });
  const cSum = cashSeries.summary;
  const isInvestedScope = chartScope === 'INVESTED';

  const undoHistory = Array.isArray(data.liquidityConfig?.undoHistory) ? data.liquidityConfig.undoHistory : [];
  const undoCount = undoHistory.length;
  const lastUndoLabel = undoCount > 0 ? undoHistory[undoCount - 1].label : '';

  const eurCashEur = liq.byCurrencyEur.EUR || 0;
  const usdCashEur = liq.byCurrencyEur.USD || 0;
  const eurCashDisplay = convertCurrency(eurCashEur, 'EUR', cur, fx);
  const usdCashDisplay = convertCurrency(usdCashEur, 'EUR', cur, fx);
  const usdOriginal = usdCashEur / fx;

  const brokerEntries = Object.entries(liq.byBrokerEur)
    .map(([broker, valEur]) => ({
      broker,
      valDisplay: convertCurrency(valEur, 'EUR', cur, fx),
      pct: liq.totalEur > 0 ? (valEur / liq.totalEur) * 100 : 0
    }))
    .sort((a, b) => b.valDisplay - a.valDisplay);

  const currencyEntries = Object.entries(liq.byCurrencyEur)
    .map(([c, valEur]) => ({
      currency: c,
      valDisplay: convertCurrency(valEur, 'EUR', cur, fx),
      pct: liq.totalEur > 0 ? (valEur / liq.totalEur) * 100 : 0
    }))
    .sort((a, b) => b.valDisplay - a.valDisplay);

  const cols = getLiquiditySortCols(cur);
  const sortedAccounts = sortLiquidityAccounts(liq.accounts, liqSort);

  const deltaCashColor = cSum.deltaCashDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
  const deltaPpColor = cSum.deltaPctPp >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';

  return `
    <div class="space-y-5">
      <!-- KPIs Liquidez -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="ag-card">
          <div class="flex items-center justify-between">
            <span class="ag-kpi-label">Liquidez Total Disponible</span>
            <span class="ag-badge ag-badge-info">${cur}</span>
          </div>
          <div class="ag-kpi-value">${formatCurrencyEU(liq.totalDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Peso s/ Patrimonio Neto: <strong style="color:var(--ag-text)">${formatPctEU(gp.weights.liquidityPct, 2)}</strong>
          </div>
          ${
            liq.personalCashEur > 0
              ? `<div class="text-xs mt-1" style="color:var(--ag-text-secondary)">
                  Inversión: <strong>${formatCurrencyEU(liq.investedCashDisplay, cur)}</strong> · Personal excl.: <strong style="color:var(--ag-amber)">${formatCurrencyEU(liq.personalCashDisplay, cur)}</strong>
                </div>`
              : `<div class="text-xs mt-1" style="color:var(--ag-text-muted)">
                  100 % incluida en Capital de Inversión
                </div>`
          }
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Efectivo Denominado en EUR</div>
          <div class="ag-kpi-value">${formatCurrencyEU(eurCashDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Original: ${formatCurrencyEU(eurCashEur, 'EUR')} (${formatPctEU(liq.totalEur > 0 ? (eurCashEur / liq.totalEur) * 100 : 0, 1)})
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Efectivo Denominado en USD</div>
          <div class="ag-kpi-value">${formatCurrencyEU(usdCashDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Original: ${formatCurrencyEU(usdOriginal, 'USD')} (${formatPctEU(liq.totalEur > 0 ? (usdCashEur / liq.totalEur) * 100 : 0, 1)})
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Remuneración Media Ponderada</div>
          <div class="ag-kpi-value" style="color:var(--ag-positive)">${formatPctEU(liq.weightedApy, 2)} TAE</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Renta pasiva anual est.: ${formatCurrencyEU(liq.totalDisplay * (liq.weightedApy / 100), cur)}
          </div>
        </div>
      </div>

      <!-- Gráfico de Evolución Histórica del Efectivo y % sobre Cartera -->
      <div class="ag-card" id="liq-cash-evolution-card">
        <div class="flex flex-wrap items-start justify-between gap-3 ${chartUi.collapsed ? '' : 'mb-3'}">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-semibold m-0">Evolución del Efectivo y % sobre Cartera</h2>
              <span class="ag-badge ag-badge-info">Desde ${formatDateEU(cashSeries.startDate)}</span>
              <span class="ag-badge ag-badge-neutral">${cashSeries.points.length} ${cashSeries.points.length === 1 ? 'corte' : 'cortes'}</span>
            </div>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Evolución del efectivo acumulado y comparativa histórica de su peso porcentual sobre ${isInvestedScope ? 'el Capital de Inversión' : 'tu Patrimonio Neto Total'}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${
              !chartUi.collapsed
                ? `
                  <div class="ag-seg-group" role="group" aria-label="Modo de visualización efectivo">
                    <button type="button" class="ag-seg-btn ${chartMode === 'BOTH' ? 'active' : ''}" data-action="set-liq-chart-mode" data-mode="BOTH">Ambos</button>
                    <button type="button" class="ag-seg-btn ${chartMode === 'CASH' ? 'active' : ''}" data-action="set-liq-chart-mode" data-mode="CASH">Efectivo (${cur})</button>
                    <button type="button" class="ag-seg-btn ${chartMode === 'PCT' ? 'active' : ''}" data-action="set-liq-chart-mode" data-mode="PCT">% s/ Cartera</button>
                  </div>
                  ${
                    cashSeries.hasExcludedCash
                      ? `
                        <div class="ag-seg-group" role="group" aria-label="Base de cálculo liquidez">
                          <button type="button" class="ag-seg-btn ${!isInvestedScope ? 'active' : ''}" data-action="set-liq-chart-scope" data-scope="TOTAL" title="Toda la liquidez frente al Patrimonio Neto Total">Total</button>
                          <button type="button" class="ag-seg-btn ${isInvestedScope ? 'active' : ''}" data-action="set-liq-chart-scope" data-scope="INVESTED" title="Solo liquidez de inversión/colateral frente al Capital de Inversión">Inversión</button>
                        </div>
                      `
                      : ''
                  }
                  <button
                    type="button"
                    class="ag-btn py-1 px-2.5 text-xs"
                    data-action="open-cash-history-modal"
                    title="Añadir o editar un corte histórico de efectivo para fechas pasadas"
                  >
                    + Registrar fecha
                  </button>
                `
                : ''
            }
            <button
              type="button"
              class="ag-btn py-1 px-2.5 text-xs shrink-0"
              data-action="toggle-liq-chart-collapse"
              aria-expanded="${chartUi.collapsed ? 'false' : 'true'}"
              title="${chartUi.collapsed ? 'Expandir gráfica' : 'Contraer gráfica'}"
            >
              <span>${chartUi.collapsed ? '▾ Expandir' : '▴ Contraer'}</span>
            </button>
          </div>
        </div>

        ${
          chartUi.collapsed
            ? ''
            : `
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div class="flex flex-wrap items-center gap-3 text-xs" style="color:var(--ag-text-secondary)">
              ${
                chartMode !== 'PCT'
                  ? `<span class="inline-flex items-center gap-1.5"><span style="width:9px;height:9px;border-radius:999px;background:#22c58b;display:inline-block"></span><span>${isInvestedScope ? 'Efectivo Inversión' : 'Efectivo Total'} (${cur})</span></span>`
                  : ''
              }
              ${
                chartMode !== 'CASH'
                  ? `<span class="inline-flex items-center gap-1.5"><span style="width:14px;height:2px;background:#f59e0b;display:inline-block;${chartMode === 'BOTH' ? 'border-top:2px dashed #f59e0b;background:transparent' : ''}"></span><span>% s/ ${isInvestedScope ? 'Cap. Inversión' : 'Cartera'}</span></span>`
                  : ''
              }
            </div>
            <div class="ag-seg-group" role="group" aria-label="Rango temporal efectivo">
              ${CASH_CHART_RANGES.map(
                (r) => `
                <button type="button" class="ag-seg-btn ${chartRange === r.id ? 'active' : ''}" data-action="set-liq-chart-range" data-range="${r.id}">
                  ${r.label}
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 mb-3">
            <div class="px-3 py-2 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div style="color:var(--ag-text-muted)">${isInvestedScope ? 'Efectivo Inversión Actual' : 'Efectivo Actual'}</div>
              <div class="flex items-baseline justify-between gap-2 mt-0.5">
                <strong class="text-sm tabular-nums">${formatCurrencyEU(cSum.currentCashDisplay, cur, 0)}</strong>
                ${
                  cashSeries.points.length > 1
                    ? `<span class="tabular-nums font-semibold" style="color:${deltaCashColor}">${formatCurrencyEU(cSum.deltaCashDisplay, cur, 0, true)} (${formatPctEU(cSum.deltaCashPct, 1, false, true)})</span>`
                    : `<span style="color:var(--ag-text-muted)">Inicio registro</span>`
                }
              </div>
            </div>

            <div class="px-3 py-2 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div style="color:var(--ag-text-muted)">Peso Actual s/ ${isInvestedScope ? 'Cap. Inversión' : 'Cartera'}</div>
              <div class="flex items-baseline justify-between gap-2 mt-0.5">
                <strong class="text-sm tabular-nums" style="color:#f59e0b">${formatPctEU(cSum.currentPct, 2)}</strong>
                ${
                  cashSeries.points.length > 1
                    ? `<span class="tabular-nums font-semibold" style="color:${deltaPpColor}">${cSum.deltaPctPp >= 0 ? '+' : ''}${formatNumberEU(cSum.deltaPctPp, 1)} pp</span>`
                    : `<span style="color:var(--ag-text-muted)">vs inicio</span>`
                }
              </div>
            </div>

            <div class="px-3 py-2 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div style="color:var(--ag-text-muted)">Media Histórica (${chartRange === 'ALL' ? 'Todo' : chartRange})</div>
              <div class="flex items-baseline justify-between gap-2 mt-0.5">
                <strong class="text-sm tabular-nums">${formatPctEU(cSum.avgPct, 1)}</strong>
                <span class="tabular-nums" style="color:var(--ag-text-secondary)">${formatCurrencyEU(cSum.avgCashDisplay, cur, 0)}</span>
              </div>
            </div>

            <div class="px-3 py-2 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div style="color:var(--ag-text-muted)">Rango Histórico (% / Efectivo)</div>
              <div class="flex items-baseline justify-between gap-2 mt-0.5 tabular-nums">
                <strong>${formatPctEU(cSum.minPct, 1)} – ${formatPctEU(cSum.maxPct, 1)}</strong>
                <span style="color:var(--ag-text-secondary)">${formatCurrencyEU(cSum.minCashDisplay, cur, 0)} – ${formatCurrencyEU(cSum.maxCashDisplay, cur, 0)}</span>
              </div>
            </div>
          </div>

          <div id="liquidity-cash-chart" class="w-full"></div>
        `
        }
      </div>

      <!-- Aviso de Gestión Manual Independiente de Opciones -->
      <div class="ag-card py-3 px-4" style="background:var(--ag-surface-2)">
        <div class="text-xs" style="color:var(--ag-text-secondary)">
          <strong style="color:var(--ag-text)">Gestión manual de efectivo:</strong> Los saldos son independientes de <em>Opciones</em> y <em>Dividendos</em>. Pulsa en <strong>En Rentabilidad</strong> para alternar cada cuenta entre <em>Inversión / Colateral</em> (incluida en TWR, TIR y % de rentas) y <em>Personal excl.</em> (solo suma en Patrimonio Neto Total).
        </div>
      </div>

      <!-- Desglose Visual por Bróker y por Divisa -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="ag-card">
          <h3 class="text-base font-semibold m-0 mb-1">Liquidez por Cuenta / Bróker</h3>
          <p class="text-xs m-0 mb-4" style="color:var(--ag-text-muted)">Distribución de saldos por entidad depositaria</p>
          <div class="space-y-3">
            ${brokerEntries
              .map((b, idx) => {
                const color = DISTRIBUTION_PALETTE[idx % DISTRIBUTION_PALETTE.length];
                const tip = escapeAttr(`
                  <div style="font-weight:600">${b.broker}</div>
                  <div style="margin-top:3px">Efectivo equivalente: <strong class="tabular-nums">${formatCurrencyEU(b.valDisplay, cur)}</strong> (${formatPctEU(b.pct, 2)})</div>
                `);
                return `
                  <div data-tooltip-html="${tip}" class="cursor-pointer">
                    <div class="flex items-center justify-between text-xs mb-1">
                      <span class="font-medium">${b.broker}</span>
                      <span class="tabular-nums font-semibold">${formatCurrencyEU(b.valDisplay, cur)} (${formatPctEU(b.pct, 1)})</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full overflow-hidden" style="background:var(--ag-surface-2)">
                      <div style="width:${b.pct.toFixed(2)}%;background:${color};height:100%"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="ag-card">
          <h3 class="text-base font-semibold m-0 mb-1">Liquidez por Divisa</h3>
          <p class="text-xs m-0 mb-4" style="color:var(--ag-text-muted)">Exposición cambiaria de la tesorería</p>
          <div class="space-y-3">
            ${currencyEntries
              .map((c, idx) => {
                const color = c.currency === 'EUR' ? '#2b8ff3' : '#22c58b';
                const tip = escapeAttr(`
                  <div style="font-weight:600">Divisa ${c.currency}</div>
                  <div style="margin-top:3px">Valor en ${cur}: <strong class="tabular-nums">${formatCurrencyEU(c.valDisplay, cur)}</strong> (${formatPctEU(c.pct, 2)})</div>
                `);
                return `
                  <div data-tooltip-html="${tip}" class="cursor-pointer">
                    <div class="flex items-center justify-between text-xs mb-1">
                      <span class="font-medium">${c.currency}</span>
                      <span class="tabular-nums font-semibold">${formatCurrencyEU(c.valDisplay, cur)} (${formatPctEU(c.pct, 1)})</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full overflow-hidden" style="background:var(--ag-surface-2)">
                      <div style="width:${c.pct.toFixed(2)}%;background:${color || DISTRIBUTION_PALETTE[idx]};height:100%"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>

      <!-- Tabla de Cuentas de Liquidez (sin Saldo Original, ordenable, Deshacer 5 pasos y confirmación al eliminar) -->
      <div class="ag-card">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 class="text-base font-semibold m-0">Detalle de Cuentas de Efectivo</h2>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Haz clic en cualquier encabezado para ordenar ascendente o descendente
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="ag-btn" data-action="export-liquidity-csv">Exportar CSV</button>
            <button
              type="button"
              class="ag-btn"
              data-action="export-movements-xlsx"
              data-scope="LIQUIDITY"
              title="Descargar Excel (.xlsx) con el histórico detallado de movimientos de Liquidez y evolución diaria del efectivo (% s/ cartera)"
              style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
            >
              <span>📥 Histórico mov. (.xlsx)</span>
            </button>
            <button type="button" class="ag-btn ag-btn-primary" data-action="open-cash-modal">
              + Añadir cuenta / bróker
            </button>
            <button
              type="button"
              class="ag-btn"
              data-action="undo-liquidity-change"
              ${undoCount === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}
              title="${undoCount > 0 ? escapeAttr(`Deshacer último cambio: ${lastUndoLabel} (${undoCount}/5 disponibles)`) : 'No hay cambios recientes en Liquidez para deshacer (máx. 5)'}"
            >
              ↶ Deshacer${undoCount > 0 ? ` (${undoCount})` : ''}
            </button>
          </div>
        </div>

        <div class="ag-table-wrap">
          <table class="ag-table">
            <thead>
              <tr>
                ${cols
                  .map((col) => {
                    const isSorted = liqSort.key === col.key;
                    const sortIcon = isSorted ? (liqSort.dir === 'asc' ? '▲' : '▼') : '⇅';
                    const ariaSort = isSorted ? (liqSort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                    return `
                      <th
                        class="${col.num ? 'num' : ''} ag-sortable ${isSorted ? 'is-sorted' : ''}"
                        data-action="sort-liq-column"
                        data-col="${col.key}"
                        aria-sort="${ariaSort}"
                        title="Haz clic para ordenar por ${escapeAttr(col.label)} (ascendente / descendente)"
                      >
                        <span class="inline-flex items-center gap-1">${col.label}<span style="font-size:10px;opacity:${isSorted ? '1' : '0.42'}">${sortIcon}</span></span>
                      </th>
                    `;
                  })
                  .join('')}
                <th class="num">Operativa Manual</th>
              </tr>
            </thead>
            <tbody>
              ${
                sortedAccounts.length
                  ? sortedAccounts
                      .map((acc) => {
                        const valTip = escapeAttr(
                          `Saldo en divisa de la cuenta (${acc.currency}): <strong>${formatCurrencyEU(acc.balance, acc.currency)}</strong>`
                        );
                        return `
                          <tr>
                            <td class="font-semibold">${acc.broker}</td>
                            <td>
                              <div>${acc.accountName}</div>
                              ${acc.notes ? `<div class="text-xs" style="color:var(--ag-text-muted)">${acc.notes}</div>` : ''}
                            </td>
                            <td><span class="ag-badge ag-badge-info">${acc.currency}</span></td>
                            <td class="num font-semibold cursor-help" data-tooltip-html="${valTip}">${formatCurrencyEU(acc.valueDisplay, cur)}</td>
                            <td class="num">${formatPctEU(acc.weightLiquidityPct, 2)}</td>
                            <td class="num">${formatPctEU(acc.apy, 2)}</td>
                            <td>
                              <button
                                type="button"
                                class="ag-badge cursor-pointer ${acc.includeInReturn !== false ? 'ag-badge-pos' : 'ag-badge-warn'}"
                                style="border:none"
                                data-action="toggle-cash-include-return"
                                data-id="${acc.id}"
                                title="${acc.includeInReturn !== false ? 'Incluida en Capital de Inversión (TWR, TIR y % de rentas). Pulsa para excluir como liquidez personal.' : 'Excluida de rentabilidad (solo suma en Patrimonio Neto Total). Pulsa para incluir como colateral / inversión.'}"
                              >
                                ${acc.includeInReturn !== false ? '✓ Inversión' : 'Excluida'}
                              </button>
                            </td>
                            <td>${formatDateEU(acc.lastUpdated)}</td>
                            <td class="num">
                              <div class="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  class="ag-btn py-1 px-2 text-xs"
                                  data-action="quick-adjust-cash"
                                  data-id="${acc.id}"
                                  title="Ajustar saldo manual en ${acc.currency}"
                                >
                                  Saldo ✎
                                </button>
                                <button type="button" class="ag-btn py-1 px-2 text-xs" data-action="edit-cash-account" data-id="${acc.id}">Editar</button>
                                <button
                                  type="button"
                                  class="ag-btn ag-btn-danger py-1 px-2 text-xs"
                                  data-action="delete-cash-account"
                                  data-id="${acc.id}"
                                  title="Eliminar cuenta (con confirmación)"
                                >
                                  ✕
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
                  : `<tr><td colspan="${cols.length + 1}" class="text-center py-8 text-xs" style="color:var(--ag-text-muted)">No hay cuentas de liquidez registradas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function mountLiquidityCharts(rootShell, data, ui = {}) {
  const chartUi = ui.liqChart || { mode: 'BOTH', scope: 'TOTAL', range: 'ALL', collapsed: false };
  if (chartUi.collapsed) return;

  const container = rootShell.querySelector('#liquidity-cash-chart');
  if (!container) return;

  const mode = chartUi.mode === 'CASH' || chartUi.mode === 'PCT' ? chartUi.mode : 'BOTH';
  const gp = computeGlobalPortfolio(data);
  const scope = chartUi.scope === 'INVESTED' && (gp.liquidity?.personalCashEur || 0) > 0.01 ? 'INVESTED' : 'TOTAL';
  const range = chartUi.range || 'ALL';

  const cashSeries = computeCashEvolutionSeries(data, { range, scope });
  mountCashEvolutionChart(container, cashSeries, { mode }, rootShell);
}

