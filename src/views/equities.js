// Pestaña 2: Acciones (4 KPIs activables/desactivables, encabezados fijos no editables, cotización oficial al cierre del día anterior no editable, Deshacer últimos 5 cambios, confirmación al eliminar y Base 100 vs S&P 500, MSCI World y Nasdaq 100)
import {
  formatCurrencyEU,
  formatNumberEU,
  formatPctEU,
  formatDateEU
} from '../core/formatters.js';
import {
  computeGlobalPortfolio,
  filterAndNormalizeSeries
} from '../core/quant.js';
import {
  DEFAULT_EQUITY_HEADERS,
  DEFAULT_EQUITY_KPIS
} from '../state/store.js';
import {
  SERIES_PALETTE,
  mountNormalizedChart,
  escapeAttr
} from '../components/charts.js';

export const ALL_EQUITY_COLUMNS = [
  { key: 'ticker', num: false },
  { key: 'sector', num: false },
  { key: 'currency', num: false },
  { key: 'shares', num: true },
  { key: 'avgPrice', num: true },
  { key: 'costBasis', num: true },
  { key: 'currentPrice', num: true },
  { key: 'marketValue', num: true },
  { key: 'weight', num: true },
  { key: 'weightPortfolio', num: true },
  { key: 'unrealizedPnl', num: true },
  { key: 'broker', num: false },
  { key: 'totalReturn', num: true }
];

function getEquitySortValue(pos, key) {
  switch (key) {
    case 'ticker':
      return String(pos.ticker || '');
    case 'sector':
      return String(pos.sector || '');
    case 'currency':
      return String(pos.currency || '');
    case 'broker':
      return String(pos.broker || '');
    case 'shares':
      return Number(pos.shares) || 0;
    case 'avgPrice':
      return Number(pos.avgPrice) || 0;
    case 'costBasis':
      return Number(pos.costEur) || 0;
    case 'currentPrice':
      return pos.quoteStatus === 'PENDING' || !(Number(pos.currentPrice) > 0)
        ? Number(pos.avgPrice) || 0
        : Number(pos.currentPrice) || 0;
    case 'marketValue':
      return Number(pos.marketEur) || 0;
    case 'weight':
      return Number(pos.weightEquitiesPct) || 0;
    case 'weightPortfolio':
      return Number(pos.weightPortfolioPct) || 0;
    case 'unrealizedPnl':
      return Number(pos.unrealizedEur) || 0;
    case 'totalReturn':
      return Number(pos.totalReturnExclIncomePct) || 0;
    default:
      return Number(pos.marketEur) || 0;
  }
}

function sortEquityPositions(positions, sortState) {
  const key = sortState?.key || 'marketValue';
  const dir = sortState?.dir === 'asc' ? 'asc' : 'desc';
  const colDef = ALL_EQUITY_COLUMNS.find((c) => c.key === key);
  const isNum = colDef ? colDef.num : true;
  const factor = dir === 'asc' ? 1 : -1;

  return [...positions].sort((a, b) => {
    const va = getEquitySortValue(a, key);
    const vb = getEquitySortValue(b, key);
    let cmp = 0;
    if (isNum) {
      cmp = Number(va) - Number(vb);
    } else {
      cmp = String(va).localeCompare(String(vb), 'es', { sensitivity: 'base' });
    }
    if (cmp !== 0) return cmp * factor;
    return String(a.ticker || '').localeCompare(String(b.ticker || ''), 'es', { sensitivity: 'base' });
  });
}

function buildBrokerHoverTooltip(pos) {
  const lots = Array.isArray(pos.lots) && pos.lots.length
    ? pos.lots
    : [{ pre2027: pos.pre2027, date: pos.purchaseDate, shares: pos.shares, price: pos.avgPrice, currency: pos.currency, broker: pos.broker }];

  const lotLines = lots
    .map((lot, idx) => {
      const dateText = lot.pre2027 || !lot.date ? 'Compra anterior a 2027' : formatDateEU(lot.date);
      return `
        <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px">
          <span>Lote ${idx + 1} (${dateText}):</span>
          <strong class="tabular-nums">${formatNumberEU(lot.shares, 2)} acc. × ${formatCurrencyEU(lot.price, lot.currency || pos.currency)}</strong>
        </div>
      `;
    })
    .join('');

  const mainDate = pos.pre2027 || !pos.purchaseDate ? 'Compra anterior a 2027' : formatDateEU(pos.purchaseDate);

  return escapeAttr(`
    <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:4px">
      Bróker: ${pos.broker} · ${pos.ticker}
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px">
      <span>Fecha de compra:</span>
      <strong style="color:var(--ag-primary)">${mainDate}</strong>
    </div>
    ${lots.length > 1 ? `<div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11.5px;color:var(--ag-text-secondary)">Historial de compras:${lotLines}</div>` : ''}
  `);
}

function buildOfficialQuoteTooltip(pos) {
  const hasOfficial = pos.quoteStatus !== 'PENDING' && Number(pos.currentPrice) > 0;
  const priceTxt = hasOfficial ? formatCurrencyEU(pos.currentPrice, pos.currency) : 'Pendiente sincronización';
  return escapeAttr(`
    <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:4px">
      Cotización Oficial · ${pos.ticker}
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px">
      <span>Cierre día anterior:</span>
      <strong class="tabular-nums">${priceTxt}</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span>Fecha sesión cierre:</span>
      <strong>${pos.prevCloseDate ? formatDateEU(pos.prevCloseDate) : '—'}</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span>Mercado / Fuente:</span>
      <span>${pos.quoteSource || pos.quoteExchange || 'Feed Oficial'}</span>
    </div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px;color:var(--ag-text-muted)">
      Campo no editable manualmente: toma el cierre oficial del día bursátil anterior.
    </div>
  `);
}

function formatEqNormVal(val) {
  const n = Number(val) || 100;
  return n.toFixed(1).replace('.', ',');
}

export function renderEquitiesView(data, ui) {
  const globalCur = data.meta.displayCurrency;
  const gp = computeGlobalPortfolio(data);
  const eq = gp.equities;
  const cfg = data.equitiesConfig || {};
  const visibleSet = new Set(cfg.visibleColumns || []);
  const mvMode = cfg.marketValueMode || 'EUR'; // 'ORIGINAL' | 'EUR'
  const kpiVis = { ...DEFAULT_EQUITY_KPIS, ...(cfg.visibleKpis || {}) };
  const undoHistory = Array.isArray(cfg.undoHistory) ? cfg.undoHistory : [];
  const undoCount = undoHistory.length;
  const lastUndoLabel = undoCount > 0 ? undoHistory[undoCount - 1].label : '';
  const eqSort = ui.eqSort || { key: 'marketValue', dir: 'desc' };

  const query = (ui.eqSearch || '').trim().toLowerCase();
  const filteredPositions = sortEquityPositions(
    eq.sortedPositions.filter(
      (p) =>
        !query ||
        p.ticker.toLowerCase().includes(query) ||
        (p.name || '').toLowerCase().includes(query) ||
        (p.broker || '').toLowerCase().includes(query) ||
        (p.sector || '').toLowerCase().includes(query)
    ),
    eqSort
  );

  const activeCols = ALL_EQUITY_COLUMNS.filter((c) => visibleSet.has(c.key));

  const renderCell = (pos, colKey) => {
    switch (colKey) {
      case 'ticker':
        return `
          <td>
            <div class="font-semibold">${pos.ticker}</div>
            <div class="text-xs truncate" style="color:var(--ag-text-muted);max-width:140px" title="${escapeAttr(pos.name || '')}">${pos.name || ''}</div>
          </td>
        `;
      case 'sector':
        return `<td><span class="ag-badge ag-badge-neutral">${pos.sector || '—'}</span></td>`;
      case 'currency':
        return `<td><span class="ag-badge ag-badge-info">${pos.currency}</span></td>`;
      case 'shares':
        return `<td class="num">${formatNumberEU(pos.shares, Number.isInteger(pos.shares) ? 0 : 2)}</td>`;
      case 'avgPrice':
        return `<td class="num">${formatCurrencyEU(pos.avgPrice, pos.currency)}</td>`;
      case 'costBasis':
        return `<td class="num">${
          mvMode === 'ORIGINAL'
            ? formatCurrencyEU(pos.costLocal, pos.currency)
            : formatCurrencyEU(globalCur === 'USD' ? pos.costDisplay : pos.costEur, globalCur === 'USD' && mvMode !== 'EUR' ? 'USD' : 'EUR')
        }</td>`;
      case 'currentPrice': {
        // Precio NO editable: muestra exclusivamente la cotización oficial del cierre del día anterior
        const quoteTip = buildOfficialQuoteTooltip(pos);
        const isPending = pos.quoteStatus === 'PENDING' || !(Number(pos.currentPrice) > 0);
        const closeShort = pos.prevCloseDate ? formatDateEU(pos.prevCloseDate).slice(0, 5) : 'Oficial';
        return `
          <td class="num cursor-help" data-tooltip-html="${quoteTip}">
            <div class="font-medium tabular-nums">${isPending ? formatCurrencyEU(pos.avgPrice, pos.currency) : formatCurrencyEU(pos.currentPrice, pos.currency)}</div>
            <div class="text-xs" style="color:${isPending ? 'var(--ag-amber)' : 'var(--ag-text-muted)'}">
              ${isPending ? 'Pend. cierre' : `Cierre ${closeShort}`}
            </div>
          </td>
        `;
      }
      case 'marketValue': {
        const valShown = mvMode === 'ORIGINAL' ? pos.marketLocal : pos.marketEur;
        const curShown = mvMode === 'ORIGINAL' ? pos.currency : 'EUR';
        const subHint =
          mvMode === 'ORIGINAL' && pos.currency !== 'EUR'
            ? `<div class="text-xs" style="color:var(--ag-text-muted)">${formatCurrencyEU(pos.marketEur, 'EUR')}</div>`
            : '';
        return `<td class="num font-semibold">${formatCurrencyEU(valShown, curShown)}${subHint}</td>`;
      }
      case 'weight':
        return `<td class="num">${formatPctEU(pos.weightEquitiesPct, 2)}</td>`;
      case 'weightPortfolio':
        return `<td class="num">${formatPctEU(pos.weightPortfolioPct, 2)}</td>`;
      case 'unrealizedPnl': {
        const pnlVal = globalCur === 'EUR' ? pos.unrealizedEur : pos.unrealizedDisplay;
        const cls = pnlVal >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
        return `
          <td class="num">
            <div class="font-semibold" style="color:${cls}">${formatCurrencyEU(pnlVal, globalCur, 2, true)}</div>
            <div class="text-xs" style="color:${cls}">${formatPctEU(pos.unrealizedPct, 2, false, true)}</div>
          </td>
        `;
      }
      case 'broker': {
        const tip = buildBrokerHoverTooltip(pos);
        return `
          <td>
            <span class="ag-broker-hover" data-tooltip-html="${tip}">
              <span>${pos.broker}</span>
            </span>
          </td>
        `;
      }
      case 'totalReturn': {
        const retVal = globalCur === 'EUR'
          ? pos.unrealizedEur + (pos.realizedPnlLocal ? pos.totalReturnDisplay - pos.unrealizedDisplay : 0)
          : pos.totalReturnDisplay;
        const cls = pos.totalReturnExclIncomePct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
        return `
          <td class="num">
            <span class="ag-badge ${pos.totalReturnExclIncomePct >= 0 ? 'ag-badge-pos' : 'ag-badge-neg'}">
              ${formatPctEU(pos.totalReturnExclIncomePct, 2, false, true)}
            </span>
            <div class="text-xs mt-0.5 tabular-nums" style="color:${cls}">${formatCurrencyEU(retVal, globalCur, 2, true)}</div>
          </td>
        `;
      }
      default:
        return '<td>—</td>';
    }
  };

  // KPIs activables/desactivables
  const eqKpiToggles = [
    { key: 'totalMarket', label: 'Valor cartera' },
    { key: 'totalCost', label: 'Coste invertido' },
    { key: 'unrealizedPnl', label: 'P&L no realizado' },
    { key: 'top5Conc', label: 'Concentración Top 5' }
  ];

  const activeKpiCards = [];
  if (kpiVis.totalMarket) {
    activeKpiCards.push(`
      <div class="ag-card">
        <div class="ag-kpi-label">Valor Cartera de Acciones</div>
        <div class="ag-kpi-value">${formatCurrencyEU(eq.totalMarketDisplay, globalCur)}</div>
        <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
          ${eq.positions.length} posiciones · ${formatPctEU(gp.weights.equitiesPct, 1)} del Patrimonio Neto
        </div>
      </div>
    `);
  }
  if (kpiVis.totalCost) {
    activeKpiCards.push(`
      <div class="ag-card">
        <div class="ag-kpi-label">Coste Total Invertido</div>
        <div class="ag-kpi-value">${formatCurrencyEU(eq.totalCostDisplay, globalCur)}</div>
        <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
          Precio medio ponderado por lotes
        </div>
      </div>
    `);
  }
  if (kpiVis.unrealizedPnl) {
    activeKpiCards.push(`
      <div class="ag-card">
        <div class="ag-kpi-label">P&amp;L No Realizado Total</div>
        <div class="ag-kpi-value" style="color:${eq.totalUnrealizedDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
          ${formatCurrencyEU(eq.totalUnrealizedDisplay, globalCur, 2, true)}
        </div>
        <div class="text-xs mt-1.5" style="color:${eq.totalUnrealizedPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
          ${formatPctEU(eq.totalUnrealizedPct, 2, false, true)} sobre coste
        </div>
      </div>
    `);
  }
  if (kpiVis.top5Conc) {
    activeKpiCards.push(`
      <div class="ag-card">
        <div class="ag-kpi-label">Concentración Top 5 Posiciones</div>
        <div class="ag-kpi-value">${formatPctEU(eq.top5WeightPct, 1)}</div>
        <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
          Índice HHI: ${formatNumberEU(eq.hhi * 10000, 0)} pts (${eq.hhi > 0.25 ? 'Alta' : 'Moderada'})
        </div>
      </div>
    `);
  }

  const eqKpiGridCls =
    activeKpiCards.length === 1
      ? 'grid grid-cols-1 gap-4'
      : activeKpiCards.length === 2
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
      : activeKpiCards.length === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
      : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4';

  const eqRanges = [
    { id: '1M', label: '1M' },
    { id: '3M', label: '3M' },
    { id: 'YTD', label: 'YTD' },
    { id: '1A', label: '1A' },
    { id: '3A', label: '3A' },
    { id: '5A', label: '5A' },
    { id: 'ALL', label: 'Todo' }
  ];

  const eqNorm = filterAndNormalizeSeries(data.performanceSeries, ui.eqRange, data.meta.benchmarkHorizon);
  const eqLastPt = eqNorm.points[eqNorm.points.length - 1] || {};
  const eqIndsState = ui.eqIndicators || { equities: true, sp500: true, msciWorld: true, nasdaq100: true };
  const eqIndicatorsList = [
    { key: 'equities', label: 'Cartera de Acciones', color: SERIES_PALETTE.equities },
    { key: 'sp500', label: 'S&P 500', color: SERIES_PALETTE.sp500 },
    { key: 'msciWorld', label: 'MSCI World', color: SERIES_PALETTE.msciWorld },
    { key: 'nasdaq100', label: 'Nasdaq 100', color: SERIES_PALETTE.nasdaq100 }
  ];

  const providerLabel = cfg.quotesConfig?.provider === 'TWELVEDATA'
    ? 'Twelve Data'
    : (cfg.quotesConfig?.provider === 'FINNHUB' || cfg.quotesConfig?.provider === 'HYBRID_FINNHUB_TV')
    ? 'Híbrido EE.UU.+EU'
    : 'Catálogo Oficial';

  return `
    <div class="space-y-5">
      <!-- Barra de activación/desactivación de las 4 Tarjetas KPI -->
      <div class="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl" style="background:var(--ag-surface);border:1px solid var(--ag-border)">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold mr-1" style="color:var(--ag-text-secondary)">Tarjetas KPI:</span>
          ${eqKpiToggles
            .map((t) => {
              const active = Boolean(kpiVis[t.key]);
              return `
                <button
                  type="button"
                  data-action="toggle-eq-kpi"
                  data-kpi="${t.key}"
                  class="ag-btn py-1 px-2.5 text-xs"
                  style="opacity:${active ? '1' : '0.45'};border-color:${active ? 'var(--ag-primary)' : 'var(--ag-border)'};background:${active ? 'var(--ag-primary-soft)' : 'var(--ag-surface-2)'}"
                >
                  <span>${active ? '✓' : '+'}</span>
                  <span>${t.label}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="ag-btn py-1 px-2.5 text-xs"
            data-action="sync-official-quotes"
            ${ui.eqQuoteSyncing ? 'disabled' : ''}
            title="Sincronizar cotizaciones oficiales al cierre del día anterior (${providerLabel})"
          >
            <span>${ui.eqQuoteSyncing ? 'Sincronizando…' : '↻ Cierres oficiales'}</span>
          </button>
          <button
            type="button"
            class="ag-btn py-1 px-2 text-xs"
            data-action="open-quotes-config-modal"
            title="Configurar feed automático de cierres oficiales (Twelve Data, Finnhub o CSV)"
          >
            ⚙ Feed (${providerLabel})
          </button>
        </div>
      </div>

      <!-- KPIs superiores Cartera de Acciones -->
      ${
        activeKpiCards.length
          ? `<div class="${eqKpiGridCls}">${activeKpiCards.join('')}</div>`
          : `<div class="ag-card py-4 text-center text-xs" style="color:var(--ag-text-muted)">
              Las 4 tarjetas KPI están desactivadas. Pulsa cualquier botón en <strong>Tarjetas KPI</strong> para volver a activarlas.
            </div>`
      }

      <!-- Tabla Interactiva de Acciones -->
      <div class="ag-card">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-semibold m-0">Posiciones en Renta Variable</h2>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              Cotización oficial al cierre del día anterior (no editable) · Haz clic en cualquier encabezado para ordenar · Pasa el cursor sobre el <strong>Bróker</strong> para ver fecha de compra
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <input
              type="search"
              id="eq-search-input"
              class="ag-input text-xs"
              placeholder="Buscar ticker, bróker, sector..."
              value="${escapeAttr(ui.eqSearch)}"
            />

            <!-- Selector Valor de Mercado: En su divisa vs Todo en EUR -->
            <div class="ag-seg-group" title="Modo de divisa en la columna Valor de mercado">
              <button type="button" class="ag-seg-btn ${mvMode === 'EUR' ? 'active' : ''}" data-action="set-eq-mv-mode" data-mode="EUR">
                Valor: Todo en EUR
              </button>
              <button type="button" class="ag-seg-btn ${mvMode === 'ORIGINAL' ? 'active' : ''}" data-action="set-eq-mv-mode" data-mode="ORIGINAL">
                En su divisa
              </button>
            </div>

            <!-- Desplegable añadir/quitar columnas -->
            <div class="ag-dropdown-wrap">
              <button type="button" class="ag-btn" data-action="toggle-dropdown" data-dropdown-id="eq-columns">
                <span>Columnas (${activeCols.length}/${ALL_EQUITY_COLUMNS.length})</span>
                <span>▾</span>
              </button>
              ${
                ui.openDropdown === 'eq-columns'
                  ? `
                <div class="ag-dropdown-panel">
                  <div class="flex items-center justify-between pb-2 mb-2" style="border-bottom:1px solid var(--ag-border)">
                    <span class="text-xs font-semibold">Mostrar / Ocultar Columnas</span>
                  </div>
                  <div class="space-y-1.5">
                    ${ALL_EQUITY_COLUMNS.map(
                      (c) => `
                      <label class="flex items-center gap-2 text-xs py-1 px-1.5 rounded cursor-pointer" style="background:var(--ag-surface-2)">
                        <input type="checkbox" data-action="eq-toggle-col" data-col="${c.key}" ${visibleSet.has(c.key) ? 'checked' : ''}/>
                        <span>${DEFAULT_EQUITY_HEADERS[c.key]}</span>
                      </label>
                    `
                    ).join('')}
                  </div>
                </div>
              `
                  : ''
              }
            </div>

            <button type="button" class="ag-btn" data-action="export-equities-csv">Exportar CSV</button>
            <button
              type="button"
              class="ag-btn"
              data-action="export-movements-xlsx"
              data-scope="EQUITIES"
              title="Descargar Excel (.xlsx) con el histórico detallado de movimientos y lotes de Acciones"
              style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
            >
              <span>📥 Histórico mov. (.xlsx)</span>
            </button>
            <label class="ag-btn cursor-pointer">
              <span>Importar CSV</span>
              <input type="file" accept=".csv,text/csv" class="hidden" data-action="import-equities-csv"/>
            </label>
            <button type="button" class="ag-btn ag-btn-primary" data-action="open-add-equity-modal">
              + Añadir acción
            </button>
            <button
              type="button"
              class="ag-btn"
              data-action="undo-equity-change"
              ${undoCount === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}
              title="${undoCount > 0 ? escapeAttr(`Deshacer último cambio: ${lastUndoLabel} (${undoCount}/5 disponibles)`) : 'No hay cambios recientes para deshacer (máx. 5)'}"
            >
              ↶ Deshacer${undoCount > 0 ? ` (${undoCount})` : ''}
            </button>
          </div>
        </div>

        <div class="ag-table-wrap">
          <table class="ag-table">
            <thead>
              <tr>
                ${activeCols
                  .map((col) => {
                    const label = DEFAULT_EQUITY_HEADERS[col.key];
                    const isSorted = eqSort.key === col.key;
                    const sortIcon = isSorted ? (eqSort.dir === 'asc' ? '▲' : '▼') : '⇅';
                    const ariaSort = isSorted ? (eqSort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                    return `
                      <th
                        class="${col.num ? 'num' : ''} ag-sortable ${isSorted ? 'is-sorted' : ''}"
                        data-action="sort-eq-column"
                        data-col="${col.key}"
                        aria-sort="${ariaSort}"
                        title="Haz clic para ordenar por ${escapeAttr(label)} (ascendente / descendente)"
                      >
                        <span class="inline-flex items-center gap-1">${label}<span style="font-size:10px;opacity:${isSorted ? '1' : '0.42'}">${sortIcon}</span></span>
                      </th>
                    `;
                  })
                  .join('')}
                <th class="num">Operativa</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredPositions.length
                  ? filteredPositions
                      .map(
                        (pos) => `
                  <tr>
                    ${activeCols.map((col) => renderCell(pos, col.key)).join('')}
                    <td class="num">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          class="ag-btn py-1 px-2 text-xs"
                          data-action="open-update-equity-modal"
                          data-id="${pos.id}"
                          title="Registrar nueva compra/venta o actualizar parámetros de esta acción"
                        >
                          Actualizar
                        </button>
                        <button
                          type="button"
                          class="ag-btn ag-btn-danger py-1 px-2 text-xs"
                          data-action="delete-equity"
                          data-id="${pos.id}"
                          title="Eliminar posición (con confirmación)"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                `
                      )
                      .join('')
                  : `<tr><td colspan="${activeCols.length + 1}" class="text-center py-8 text-xs" style="color:var(--ag-text-muted)">No hay acciones que coincidan con el filtro actual.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Evolución de la Cartera de Acciones en Base 100 (con comparativa S&P 500, MSCI World y Nasdaq 100) -->
      <div class="ag-card">
        <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-base font-semibold m-0">Evolución de la Cartera de Acciones (Base 100)</h3>
              <span class="ag-badge ag-badge-info">Desde 01/01/2027</span>
            </div>
            <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
              ${
                eqNorm.points.length
                  ? `Ventana: ${formatDateEU(eqNorm.startDate)} → ${formatDateEU(eqNorm.endDate)} · Compara con S&amp;P 500, MSCI World y Nasdaq 100`
                  : 'Pendiente de inicio (01/01/2027) · Gráfica en blanco hasta el inicio de 2027'
              }
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="ag-seg-group">
              ${eqRanges
                .map(
                  (r) => `
                <button type="button" class="ag-seg-btn ${ui.eqRange === r.id ? 'active' : ''}" data-action="set-eq-range" data-range="${r.id}">
                  ${r.label}
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        </div>

        <!-- Toggles individuales: Cartera Acciones + S&P 500 + MSCI World + Nasdaq 100 -->
        <div class="flex flex-wrap items-center gap-2 mb-3">
          ${eqIndicatorsList
            .map((ind) => {
              const isActive = Boolean(eqIndsState[ind.key]);
              const hasPts = eqNorm.points.length > 0;
              const val = hasPts ? (Number(eqLastPt[ind.key]) || 100) : null;
              const diffPct = val !== null ? val - 100 : null;
              return `
                <button
                  type="button"
                  data-action="toggle-eq-indicator"
                  data-indicator="${ind.key}"
                  class="ag-btn"
                  style="opacity:${isActive ? '1' : '0.45'};border-color:${isActive ? ind.color : 'var(--ag-border)'}"
                >
                  <span style="width:9px;height:9px;border-radius:50%;background:${ind.color};display:inline-block"></span>
                  <span>${ind.label}</span>
                  ${
                    hasPts
                      ? `<span class="tabular-nums font-semibold" style="color:${diffPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
                          ${formatEqNormVal(val)} (${formatPctEU(diffPct, 1, false, true)})
                        </span>`
                      : `<span class="tabular-nums font-semibold" style="color:var(--ag-text-muted)">—</span>`
                  }
                </button>
              `;
            })
            .join('')}
        </div>

        <div id="equities-normalized-chart" class="w-full"></div>
      </div>
    </div>
  `;
}

export function mountEquitiesCharts(rootShell, data, ui) {
  const norm = filterAndNormalizeSeries(data.performanceSeries, ui.eqRange, data.meta.benchmarkHorizon);
  const st = ui.eqIndicators || { equities: true, sp500: true, msciWorld: true, nasdaq100: true };
  const configs = [
    { key: 'equities', label: 'Cartera de Acciones', color: SERIES_PALETTE.equities, active: Boolean(st.equities), primary: true },
    { key: 'sp500', label: 'S&P 500', color: SERIES_PALETTE.sp500, active: Boolean(st.sp500) },
    { key: 'msciWorld', label: 'MSCI World', color: SERIES_PALETTE.msciWorld, active: Boolean(st.msciWorld) },
    { key: 'nasdaq100', label: 'Nasdaq 100', color: SERIES_PALETTE.nasdaq100, active: Boolean(st.nasdaq100) }
  ];
  mountNormalizedChart(rootShell.querySelector('#equities-normalized-chart'), norm.points, configs, rootShell);
}
