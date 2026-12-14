// Pestaña 3: Bitcoin (seguimiento BTC, cotización oficial última hora no editable, sin tarjeta de custodia y tabla ordenable por clic)
import {
  formatCurrencyEU,
  formatBtcEU,
  formatPctEU,
  formatDateEU
} from '../core/formatters.js';
import { computeGlobalPortfolio } from '../core/quant.js';
import { escapeAttr } from '../components/charts.js';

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

      <!-- Libro de Operaciones BTC (Ancho completo · sin tarjeta Distribución por custodia) -->
      <div class="ag-card">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-semibold m-0">Historial de Operaciones Bitcoin (Compras y Ventas)</h2>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Registra nuevas compras o ventas · Haz clic en cualquier encabezado para ordenar ascendente o descendente
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="ag-btn" data-action="export-btc-csv">Exportar CSV</button>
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
