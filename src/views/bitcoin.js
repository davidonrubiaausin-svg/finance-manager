// Pestaña 3: Bitcoin (seguimiento BTC, cotización oficial última hora no editable, sin tarjeta de custodia y tabla ordenable por clic)
import {
  formatCurrencyEU,
  formatBtcEU,
  formatPctEU,
  formatDateEU
} from '../core/formatters.js';
import { computeGlobalPortfolio } from '../core/quant.js';
import { BTC_HISTORY_RANGES, getCachedBitcoinHistoricalPrices } from '../core/marketQuotes.js';
import { escapeAttr, mountBitcoinHistoryChart } from '../components/charts.js';

const BTC_SORT_COLS = [
  { key: 'type', label: 'Tipo', num: false },
  { key: 'date', label: 'Fecha', num: false },
  { key: 'custody', label: 'Custodia / Bróker', num: false },
  { key: 'currency', label: 'Divisa Compra', num: false },
  { key: 'amountBtc', label: 'Cantidad BTC', num: true },
  { key: 'unitPrice', label: 'Precio Unitario', num: true },
  { key: 'grossEur', label: 'Importe Operación', num: true },
  { key: 'currentValue', label: 'Valor Actual / P&L', num: true }
];

function formatCetHourLabel(isoStr) {
  if (!isoStr) return 'Última hora';
  try {
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return 'Última hora';
    return new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(dt) + ' CET';
  } catch {
    return 'Última hora';
  }
}

function getBtcSortValue(tx, colKey, spotEur, fx) {
  const isSell = (tx.type || 'BUY').toUpperCase() === 'SELL';
  switch (colKey) {
    case 'type':
      return isSell ? 'Venta' : 'Compra';
    case 'date':
      return tx.pre2027 || !tx.date ? '0000-00-00' : String(tx.date);
    case 'custody':
      return String(tx.custody || '');
    case 'currency':
      return String(tx.currency || 'EUR');
    case 'amountBtc':
      return Number(tx.amountBtc) || 0;
    case 'unitPrice': {
      const rate = (tx.currency || 'EUR').toUpperCase() === 'USD' ? (Number(tx.fxToEur) || fx) : 1;
      return (Number(tx.unitPrice) || 0) * rate;
    }
    case 'grossEur':
      return Number(tx.grossEur) || 0;
    case 'currentValue':
      return isSell ? Number(tx.txRealizedEur) || 0 : (Number(tx.amountBtc) || 0) * spotEur;
    default:
      return tx.pre2027 || !tx.date ? '0000-00-00' : String(tx.date);
  }
}

function sortBtcTransactions(txs, sortState, spotEur, fx) {
  const key = sortState?.key || 'date';
  const dir = sortState?.dir === 'desc' ? 'desc' : 'asc';
  const colDef = BTC_SORT_COLS.find((c) => c.key === key);
  const isNum = colDef ? colDef.num : false;
  const factor = dir === 'asc' ? 1 : -1;

  return [...txs].sort((a, b) => {
    const va = getBtcSortValue(a, key, spotEur, fx);
    const vb = getBtcSortValue(b, key, spotEur, fx);
    let cmp = 0;
    if (isNum) {
      cmp = Number(va) - Number(vb);
    } else {
      cmp = String(va).localeCompare(String(vb), 'es', { sensitivity: 'base' });
    }
    if (cmp !== 0) return cmp * factor;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function renderBitcoinView(data, ui = {}) {
  const cur = data.meta.displayCurrency;
  const fx = Number(data.meta.usdToEur) || 0.92421;
  const gp = computeGlobalPortfolio(data);
  const btc = gp.bitcoin;
  const btcSort = ui.btcSort || { key: 'date', dir: 'asc' };

  const eurBoughtShare =
    (btc.byCurrencyBoughtEur.EUR || 0) + (btc.byCurrencyBoughtEur.USD || 0) > 0
      ? ((btc.byCurrencyBoughtEur.EUR || 0) / ((btc.byCurrencyBoughtEur.EUR || 0) + (btc.byCurrencyBoughtEur.USD || 0))) * 100
      : 100;

  const spotHourLabel = formatCetHourLabel(data.bitcoin?.spotHourTs);
  const spotSource = data.bitcoin?.spotSource || 'Coinbase Exchange (Vela 1h)';
  const spotUsdEquiv = btc.spotEur / fx;

  const btcSpotTip = escapeAttr(`
    <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:4px">
      Cotización Oficial Bitcoin · Última Hora
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px">
      <span>Referencia 1h (EUR):</span>
      <strong class="tabular-nums">${formatCurrencyEU(btc.spotEur, 'EUR')}</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span>Equivalente (USD):</span>
      <strong class="tabular-nums">${formatCurrencyEU(spotUsdEquiv, 'USD')}</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span>Vela / Hora ref.:</span>
      <span>${spotHourLabel}</span>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span>Fuente:</span>
      <span>${spotSource}</span>
    </div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px;color:var(--ag-text-muted)">
      Cotización automática de la última hora (no editable manualmente).
    </div>
  `);

  const sortedTxs = sortBtcTransactions(btc.transactions, btcSort, btc.spotEur, fx);

  const chartUi = ui.btcChart || {
    pair: 'BOTH',
    range: '1Y',
    logScale: false,
    showAvgBuy: true,
    collapsed: false,
    loading: false,
    error: null
  };
  const chartPair = chartUi.pair === 'USD' || chartUi.pair === 'EUR' ? chartUi.pair : 'BOTH';
  const chartRange = chartUi.range || '1Y';
  const chartPayload = getCachedBitcoinHistoricalPrices(chartRange);
  const usdStats = chartPayload?.stats?.usd || null;
  const eurStats = chartPayload?.stats?.eur || null;

  const renderPairStatPill = (label, color, stats, currency) => {
    if (!stats || !Number.isFinite(stats.end)) return '';
    const pctColor = stats.changePct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
    return `
      <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
        <div class="flex items-center gap-2">
          <span style="width:9px;height:9px;border-radius:999px;background:${color};display:inline-block;flex-shrink:0"></span>
          <span class="font-semibold">${label}</span>
          <strong class="tabular-nums">${formatCurrencyEU(stats.end, currency, 2)}</strong>
          <span class="tabular-nums font-semibold" style="color:${pctColor}">${formatPctEU(stats.changePct, 2, false, true)}</span>
        </div>
        <div class="tabular-nums" style="color:var(--ag-text-muted)">
          Mín: <strong style="color:var(--ag-text)">${formatCurrencyEU(stats.min, currency, 0)}</strong>
          · Máx: <strong style="color:var(--ag-text)">${formatCurrencyEU(stats.max, currency, 0)}</strong>
        </div>
      </div>
    `;
  };

  return `
    <div class="space-y-5">
      <!-- KPIs Bitcoin -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div class="ag-card">
          <div class="flex items-center justify-between">
            <span class="ag-kpi-label">Tenencia Total Bitcoin</span>
            <span class="ag-badge ag-badge-amber">BTC</span>
          </div>
          <div class="ag-kpi-value">${formatBtcEU(btc.totalBtc, 6)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            ${btc.transactions.length} operaciones registradas
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Precio Medio de Compra</div>
          <div class="ag-kpi-value">${formatCurrencyEU(btc.avgBuyPriceDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Divisas compra: ${formatPctEU(eurBoughtShare, 0)} EUR / ${formatPctEU(100 - eurBoughtShare, 0)} USD
          </div>
        </div>

        <div class="ag-card cursor-help" data-tooltip-html="${btcSpotTip}">
          <div class="flex items-center justify-between gap-2">
            <span class="ag-kpi-label">Cotización Actual BTC</span>
            <span class="ag-badge ag-badge-info">1h · Oficial</span>
          </div>
          <div class="ag-kpi-value">${formatCurrencyEU(btc.spotDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            ${spotHourLabel} · Coste: ${formatCurrencyEU(btc.costBasisDisplay, cur)}
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Valor Actual de Mercado</div>
          <div class="ag-kpi-value">${formatCurrencyEU(btc.currentValueDisplay, cur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Peso s/ Patrimonio: <strong style="color:var(--ag-text)">${formatPctEU(gp.weights.bitcoinPct, 2)}</strong>
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">P&amp;L Bitcoin (No Realizado)</div>
          <div class="ag-kpi-value" style="color:${btc.unrealizedPnlDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
            ${formatCurrencyEU(btc.unrealizedPnlDisplay, cur, 2, true)}
          </div>
          <div class="text-xs mt-1.5 flex items-center justify-between">
            <span style="color:${btc.unrealizedPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">${formatPctEU(btc.unrealizedPct, 2, false, true)}</span>
            <span style="color:var(--ag-text-muted)">Realizado: ${formatCurrencyEU(btc.realizedPnlDisplay, cur, 0, true)}</span>
          </div>
        </div>
      </div>

      <!-- Gráfico de Cotización Histórica BTC/USD y BTC/EUR -->
      <div class="ag-card">
        <div class="flex flex-wrap items-start justify-between gap-3 ${chartUi.collapsed ? '' : 'mb-3'}">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-semibold m-0">Cotización Histórica de Bitcoin (BTC/USD y BTC/EUR)</h2>
              ${
                chartPayload?.source
                  ? `<span class="ag-badge ag-badge-neutral">${chartPayload.source}${chartPayload.stale ? ' · caché' : ''}</span>`
                  : ''
              }
            </div>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Evolución histórica oficial en dólares y euros · Pasa el cursor o toca la gráfica para inspeccionar precios y tipo de cambio implícito
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${
              !chartUi.collapsed
                ? `
                  <div class="ag-seg-group" role="group" aria-label="Selector de par Bitcoin">
                    <button type="button" class="ag-seg-btn ${chartPair === 'BOTH' ? 'active' : ''}" data-action="set-btc-chart-pair" data-pair="BOTH">Ambos</button>
                    <button type="button" class="ag-seg-btn ${chartPair === 'USD' ? 'active' : ''}" data-action="set-btc-chart-pair" data-pair="USD">BTC / USD</button>
                    <button type="button" class="ag-seg-btn ${chartPair === 'EUR' ? 'active' : ''}" data-action="set-btc-chart-pair" data-pair="EUR">BTC / EUR</button>
                  </div>
                  <button
                    type="button"
                    class="ag-btn py-1 px-2.5 text-xs ${chartUi.logScale ? 'ag-btn-primary' : ''}"
                    data-action="toggle-btc-chart-log"
                    title="Alternar entre escala lineal y escala logarítmica"
                  >Log</button>
                  ${
                    btc.avgBuyPriceEur > 0
                      ? `<button
                          type="button"
                          class="ag-btn py-1 px-2.5 text-xs ${chartUi.showAvgBuy ? 'ag-btn-primary' : ''}"
                          data-action="toggle-btc-chart-avg"
                          title="Mostrar u ocultar línea de tu precio medio de compra"
                        >Precio medio</button>`
                      : ''
                  }
                  <button
                    type="button"
                    class="ag-btn py-1 px-2.5 text-xs"
                    data-action="refresh-btc-chart"
                    ${chartUi.loading ? 'disabled' : ''}
                    title="Actualizar datos históricos de BTC/USD y BTC/EUR"
                  >${chartUi.loading ? 'Cargando…' : '↻'}</button>
                `
                : ''
            }
            <button
              type="button"
              class="ag-btn py-1 px-2.5 text-xs shrink-0"
              data-action="toggle-btc-chart-collapse"
              aria-expanded="${chartUi.collapsed ? 'false' : 'true'}"
              title="${chartUi.collapsed ? 'Expandir gráfico histórico' : 'Contraer gráfico histórico'}"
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
                <div class="ag-seg-group flex-wrap" role="group" aria-label="Rango temporal Bitcoin">
                  ${BTC_HISTORY_RANGES.map(
                    (r) => `
                      <button
                        type="button"
                        class="ag-seg-btn ${chartRange === r.id ? 'active' : ''}"
                        data-action="set-btc-chart-range"
                        data-range="${r.id}"
                      >${r.label}</button>
                    `
                  ).join('')}
                </div>
                <div class="flex flex-wrap items-center gap-3 text-xs" style="color:var(--ag-text-muted)">
                  ${
                    chartPair === 'BOTH' || chartPair === 'USD'
                      ? `<span class="inline-flex items-center gap-1.5"><span style="width:9px;height:9px;border-radius:999px;background:#f59e0b;display:inline-block"></span>BTC / USD</span>`
                      : ''
                  }
                  ${
                    chartPair === 'BOTH' || chartPair === 'EUR'
                      ? `<span class="inline-flex items-center gap-1.5"><span style="width:9px;height:9px;border-radius:999px;background:#2b8ff3;display:inline-block"></span>BTC / EUR</span>`
                      : ''
                  }
                  ${
                    chartUi.showAvgBuy && btc.avgBuyPriceEur > 0
                      ? `<span class="inline-flex items-center gap-1.5"><span style="width:12px;height:0;border-top:2px dashed #22c58b;display:inline-block"></span>Precio medio</span>`
                      : ''
                  }
                </div>
              </div>

              ${
                chartPayload && (usdStats || eurStats)
                  ? `
                    <div class="grid grid-cols-1 ${chartPair === 'BOTH' ? 'lg:grid-cols-2' : ''} gap-2 mb-3">
                      ${chartPair === 'BOTH' || chartPair === 'USD' ? renderPairStatPill('BTC / USD', '#f59e0b', usdStats, 'USD') : ''}
                      ${chartPair === 'BOTH' || chartPair === 'EUR' ? renderPairStatPill('BTC / EUR', '#2b8ff3', eurStats, 'EUR') : ''}
                    </div>
                  `
                  : ''
              }

              ${
                chartUi.error && !chartPayload
                  ? `
                    <div class="py-10 text-center space-y-2">
                      <div class="text-xs" style="color:var(--ag-negative)">${chartUi.error}</div>
                      <button type="button" class="ag-btn text-xs" data-action="refresh-btc-chart">Reintentar carga</button>
                    </div>
                  `
                  : chartUi.loading && !chartPayload
                  ? `
                    <div class="py-12 text-center text-xs" style="color:var(--ag-text-muted)">
                      Cargando cotización histórica de BTC/USD y BTC/EUR (${chartRange})…
                    </div>
                  `
                  : `<div id="btc-history-chart" class="w-full" style="min-height:300px"></div>`
              }
            `
        }
      </div>

      <!-- Libro de Operaciones BTC (Ancho completo · sin tarjeta Distribución por custodia) -->
      <div class="ag-card">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-semibold m-0">Historial de Operaciones Bitcoin (Compras y Ventas)</h2>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Registra nuevas compras o ventas · Haz clic en cualquier encabezado para ordenar ascendente o descendente
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="ag-btn" data-action="export-btc-csv">Exportar CSV</button>
            <button
              type="button"
              class="ag-btn"
              data-action="export-movements-xlsx"
              data-scope="BITCOIN"
              title="Descargar Excel (.xlsx) con el histórico detallado de compras, ventas, saldo acumulado y auditoría de Bitcoin"
              style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
            >
              <span>📥 Histórico mov. (.xlsx)</span>
            </button>
            <button type="button" class="ag-btn ag-btn-primary" data-action="open-btc-tx-modal">
              + Registrar Compra / Venta
            </button>
          </div>
        </div>

        <div class="ag-table-wrap">
          <table class="ag-table">
            <thead>
              <tr>
                ${BTC_SORT_COLS.map((col) => {
                  const isSorted = btcSort.key === col.key;
                  const sortIcon = isSorted ? (btcSort.dir === 'asc' ? '▲' : '▼') : '⇅';
                  const ariaSort = isSorted ? (btcSort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                  return `
                    <th
                      class="${col.num ? 'num' : ''} ag-sortable ${isSorted ? 'is-sorted' : ''}"
                      data-action="sort-btc-column"
                      data-col="${col.key}"
                      aria-sort="${ariaSort}"
                      title="Haz clic para ordenar por ${escapeAttr(col.label)} (ascendente / descendente)"
                    >
                      <span class="inline-flex items-center gap-1">${col.label}<span style="font-size:10px;opacity:${isSorted ? '1' : '0.42'}">${sortIcon}</span></span>
                    </th>
                  `;
                }).join('')}
                <th class="num">Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${
                sortedTxs.length
                  ? sortedTxs
                      .map((tx) => {
                        const isSell = (tx.type || 'BUY').toUpperCase() === 'SELL';
                        const dateTxt = tx.pre2027 || !tx.date ? 'Anterior a 2027' : formatDateEU(tx.date);
                        return `
                          <tr>
                            <td>
                              <span class="ag-badge ${isSell ? 'ag-badge-neg' : 'ag-badge-pos'}">
                                ${isSell ? 'Venta' : 'Compra'}
                              </span>
                            </td>
                            <td>${dateTxt}</td>
                            <td>${tx.custody || '—'}</td>
                            <td><span class="ag-badge ag-badge-neutral">${tx.currency}</span></td>
                            <td class="num font-semibold">${formatBtcEU(tx.amountBtc, 6)}</td>
                            <td class="num">${formatCurrencyEU(tx.unitPrice, tx.currency)}</td>
                            <td class="num">${formatCurrencyEU(tx.grossLocal, tx.currency)}</td>
                            <td class="num">
                              ${
                                isSell
                                  ? `<span style="color:${tx.txRealizedEur >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">P&amp;L Realiz.: ${formatCurrencyEU(tx.txRealizedEur * (cur === 'USD' ? 1 / fx : 1), cur, 2, true)}</span>`
                                  : `<span class="tabular-nums">${formatCurrencyEU(tx.currentValueDisplay, cur)}</span>`
                              }
                            </td>
                            <td class="num">
                              <div class="inline-flex items-center gap-1">
                                <button type="button" class="ag-btn py-1 px-2 text-xs" data-action="edit-btc-tx" data-id="${tx.id}">Editar</button>
                                <button type="button" class="ag-btn ag-btn-danger py-1 px-2 text-xs" data-action="delete-btc-tx" data-id="${tx.id}">✕</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
                  : `<tr><td colspan="${BTC_SORT_COLS.length + 1}" class="text-center py-8 text-xs" style="color:var(--ag-text-muted)">No hay operaciones de Bitcoin registradas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function mountBitcoinCharts(rootNode, data, ui = {}) {
  const chartEl = rootNode?.querySelector('#btc-history-chart');
  if (!chartEl) return;

  const chartUi = ui.btcChart || {};
  if (chartUi.collapsed) return;

  const range = chartUi.range || '1Y';
  const payload = getCachedBitcoinHistoricalPrices(range);
  if (!payload || !Array.isArray(payload.points) || payload.points.length < 2) return;

  const fx = Number(data?.meta?.usdToEur) || 0.92421;
  const gp = computeGlobalPortfolio(data);
  const btc = gp.bitcoin;

  mountBitcoinHistoryChart(
    chartEl,
    payload,
    {
      pair: chartUi.pair || 'BOTH',
      logScale: Boolean(chartUi.logScale),
      showAvgBuy: chartUi.showAvgBuy !== false,
      avgBuyEur: btc.avgBuyPriceEur,
      avgBuyUsd: btc.avgBuyPriceEur > 0 ? btc.avgBuyPriceEur / fx : 0,
      transactions: btc.transactions
    },
    rootNode
  );
}
