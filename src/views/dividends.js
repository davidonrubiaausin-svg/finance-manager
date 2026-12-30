// Pestaña 6: Dividendos (alimentación EXCLUSIVA mediante subida de plantilla Excel, 25 columnas intactas, contabiliza únicamente In Portfolio === "Yes", selector de columnas, tick Visualización móvil y filtros por mes, acción y Dividend stage)
import {
  formatCurrencyEU,
  formatNumberEU,
  formatPctEU,
  formatDateEU,
  formatMonthLabelEU,
  convertCurrency
} from '../core/formatters.js';
import {
  DEFAULT_DIVIDENDS_VISIBLE_COLS,
  MOBILE_DIVIDENDS_COLS
} from '../state/store.js';
import { DISTRIBUTION_PALETTE, escapeAttr } from '../components/charts.js';

const DIV_DATE_COLS = new Set(['I', 'J']);
const DIV_PCT_RATIO_COLS = new Set(['P', 'X']);
const DIV_LOCAL_CUR_COLS = new Set(['H', 'N', 'O', 'Q', 'R', 'S']);
const DIV_EUR_CUR_COLS = new Set(['U', 'V', 'W']);

function isNumericDivCol(colKey) {
  return colKey === 'G' || colKey === 'T' || DIV_PCT_RATIO_COLS.has(colKey) || DIV_LOCAL_CUR_COLS.has(colKey) || DIV_EUR_CUR_COLS.has(colKey);
}

function sortDividendRows(rows, divSort) {
  if (!divSort || !divSort.key) return rows;
  const colKey = divSort.key;
  const dirMul = divSort.dir === 'asc' ? 1 : -1;
  const numericCol = isNumericDivCol(colKey);
  const dateCol = DIV_DATE_COLS.has(colKey);

  return [...rows].sort((a, b) => {
    const av = a[colKey];
    const bv = b[colKey];
    const aEmpty = av === null || av === undefined || av === '';
    const bEmpty = bv === null || bv === undefined || bv === '';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;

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

function formatDividendCell(colKey, row) {
  const val = row[colKey];
  if (val === null || val === undefined || val === '') return '—';
  const localCur = row.M || 'EUR';

  if (colKey === 'D') {
    const isYes = String(val).trim().toLowerCase() === 'yes';
    return `<span class="ag-badge ${isYes ? 'ag-badge-pos' : 'ag-badge-neutral'}">${isYes ? 'Yes (En cartera)' : 'No (Watchlist)'}</span>`;
  }
  if (colKey === 'K') {
    const s = String(val);
    const cls = s.toLowerCase() === 'paid' ? 'ag-badge-pos' : s.toLowerCase().includes('awaiting') ? 'ag-badge-amber' : 'ag-badge-info';
    return `<span class="ag-badge ${cls}">${s}</span>`;
  }
  if (colKey === 'L') {
    const isOff = String(val).toLowerCase() === 'official';
    return `<span class="ag-badge ${isOff ? 'ag-badge-info' : 'ag-badge-neutral'}">${val}</span>`;
  }
  if (DIV_DATE_COLS.has(colKey)) return formatDateEU(val);
  if (colKey === 'G') return formatNumberEU(val, 0);
  if (colKey === 'T') return formatNumberEU(val, 4);
  if (DIV_PCT_RATIO_COLS.has(colKey)) return formatPctEU(val, 2, true);
  if (DIV_LOCAL_CUR_COLS.has(colKey)) {
    const dec = colKey === 'N' ? 4 : 2;
    return formatCurrencyEU(val, localCur, dec);
  }
  if (DIV_EUR_CUR_COLS.has(colKey)) {
    if (colKey === 'W') {
      const inPort = String(row.D || '').trim().toLowerCase() === 'yes';
      return `<strong style="color:${inPort && Number(val) > 0 ? 'var(--ag-positive)' : 'var(--ag-text-muted)'}">${formatCurrencyEU(val, 'EUR', 2)}</strong>`;
    }
    return formatCurrencyEU(val, 'EUR', 2);
  }
  if (colKey === 'Y') {
    const s = String(val);
    return `<span class="block max-w-xs truncate" title="${escapeAttr(s)}">${s}</span>`;
  }
  if (colKey === 'Z') {
    const s = String(val);
    return `<span class="block max-w-sm truncate" title="${escapeAttr(s)}">${s}</span>`;
  }
  return String(val);
}

export function renderDividendsView(data, ui) {
  const globalCur = data.meta.displayCurrency;
  const fx = data.meta.usdToEur;
  const divState = data.dividends;
  const allRows = divState.rows || [];
  const allCols = divState.columns || [];
  const mobileView = Boolean(divState.mobileView);
  const effectiveVisibleSet = mobileView
    ? new Set(MOBILE_DIVIDENDS_COLS)
    : new Set(divState.visibleColumns || DEFAULT_DIVIDENDS_VISIBLE_COLS);
  const flt = ui.dividendsFilter;
  const divSort = ui.divSort || { key: null, dir: 'asc' };

  // Opciones dinámicas para filtros: Mes, Acción, Dividend Stage
  const monthsSet = new Set();
  const tickersSet = new Set();
  const stagesSet = new Set();

  allRows.forEach((r) => {
    const dt = r.J || r.I || '';
    if (dt.length >= 7) monthsSet.add(dt.slice(0, 7));
    if (r.B) tickersSet.add(String(r.B).trim());
    if (r.K) stagesSet.add(String(r.K).trim());
  });

  const months = Array.from(monthsSet).sort();
  const tickers = Array.from(tickersSet).sort();
  const stages = Array.from(stagesSet).sort();

  const filteredRows = allRows.filter((r) => {
    const dt = r.J || r.I || '';
    const ym = dt.slice(0, 7);
    if (flt.month !== 'ALL' && ym !== flt.month) return false;
    if (flt.ticker !== 'ALL' && String(r.B).trim() !== flt.ticker) return false;
    if (flt.stage !== 'ALL' && String(r.K).trim() !== flt.stage) return false;
    if (flt.inPortfolio !== 'ALL' && String(r.D).trim().toLowerCase() !== flt.inPortfolio.toLowerCase()) return false;
    return true;
  });

  // REGLA CRÍTICA: Contabilizar los dividendos netos ÚNICAMENTE de los marcados como "Yes" en "In portfolio" (columna D)
  let grossEurYes = 0;
  let whtEurYes = 0;
  let netEurYes = 0;
  let paidNetEurYes = 0;
  let pendingNetEurYes = 0;
  let yesCount = 0;
  let watchlistExcludedCount = 0;
  const byCompanyNetEur = new Map();

  filteredRows.forEach((r) => {
    const isYes = String(r.D || '').trim().toLowerCase() === 'yes';
    if (!isYes) {
      watchlistExcludedCount += 1;
      return;
    }
    yesCount += 1;
    const g = Number(r.U) || 0;
    const w = Number(r.V) || 0;
    const n = Number(r.W) || 0;
    grossEurYes += g;
    whtEurYes += w;
    netEurYes += n;

    if (String(r.K || '').trim().toLowerCase() === 'paid') {
      paidNetEurYes += n;
    } else {
      pendingNetEurYes += n;
    }
    const label = `${r.B} · ${r.C || ''}`;
    byCompanyNetEur.set(label, (byCompanyNetEur.get(label) || 0) + n);
  });

  const effWhtPct = grossEurYes > 0 ? (whtEurYes / grossEurYes) * 100 : 0;
  const netDisplay = convertCurrency(netEurYes, 'EUR', globalCur, fx);
  const grossDisplay = convertCurrency(grossEurYes, 'EUR', globalCur, fx);
  const whtDisplay = convertCurrency(whtEurYes, 'EUR', globalCur, fx);
  const paidDisplay = convertCurrency(paidNetEurYes, 'EUR', globalCur, fx);
  const pendingDisplay = convertCurrency(pendingNetEurYes, 'EUR', globalCur, fx);

  const companyRank = Array.from(byCompanyNetEur.entries())
    .map(([label, valEur]) => ({
      label,
      valDisplay: convertCurrency(valEur, 'EUR', globalCur, fx),
      pct: netEurYes > 0 ? (valEur / netEurYes) * 100 : 0
    }))
    .sort((a, b) => b.valDisplay - a.valDisplay);

  const activeCols = allCols.filter(([colKey]) => effectiveVisibleSet.has(colKey));
  const sortedRows = sortDividendRows(filteredRows, divSort);
  const collapsed = ui.divCollapsed || { company: false, list: false };
  const renderCollapseBtn = (sectionKey, isClosed) => `
    <button
      type="button"
      class="ag-btn py-1 px-2.5 text-xs shrink-0"
      data-action="toggle-div-section"
      data-section="${sectionKey}"
      aria-expanded="${isClosed ? 'false' : 'true'}"
      title="${isClosed ? 'Expandir bloque' : 'Contraer bloque'}"
    >
      <span>${isClosed ? '▾ Expandir' : '▴ Contraer'}</span>
    </button>
  `;

  return `
    <div class="space-y-5">
      <!-- Zona EXCLUSIVA de Subida de Plantilla Excel de Dividendos -->
      <div class="ag-upload-zone" id="dividends-dropzone">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="ag-badge ag-badge-pos">Feed exclusivo por Excel</span>
            <h2 class="text-base font-semibold m-0">Sincronización de Plantilla — Dividend Tracker</h2>
          </div>
          <p class="text-xs m-0 mt-1" style="color:var(--ag-text-secondary)">
            Sube tu archivo Excel de Dividendos. Se conservan las 25 columnas originales y <strong>solo se contabilizan los dividendos con <code>In Portfolio = Yes</code></strong>.
          </p>
          <div class="text-xs mt-1" style="color:var(--ag-text-muted)">
            Fuente activa: <strong>${divState.lastUploadName || 'Plantilla precargada'}</strong> · ${formatDateEU(divState.lastUploadAt)} · ${allRows.length} registros (${yesCount} en cartera · ${watchlistExcludedCount} watchlist excluidos del cómputo)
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
          <button type="button" class="ag-btn" data-action="export-dividends-csv">Exportar vista CSV</button>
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
            <span>Subir Excel Dividendos</span>
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="hidden" data-action="upload-dividends-xlsx"/>
          </label>
        </div>
      </div>

      <!-- KPIs de Dividendos (solo In Portfolio = Yes) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="ag-card">
          <div class="flex items-center justify-between">
            <span class="ag-kpi-label">Dividendos NETOS (In Portfolio = Yes)</span>
            <span class="ag-badge ag-badge-pos">Neto</span>
          </div>
          <div class="ag-kpi-value" style="color:var(--ag-positive)">${formatCurrencyEU(netDisplay, globalCur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            ${yesCount} pagos en cartera (${watchlistExcludedCount} watchlist no sumados)
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Dividendos Brutos y Retención</div>
          <div class="ag-kpi-value">${formatCurrencyEU(grossDisplay, globalCur)}</div>
          <div class="text-xs mt-1.5 tabular-nums" style="color:var(--ag-text-muted)">
            Retención origen: -${formatCurrencyEU(whtDisplay, globalCur)} (${formatPctEU(effWhtPct, 2)})
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Dividendos Netos Cobrados (Paid)</div>
          <div class="ag-kpi-value">${formatCurrencyEU(paidDisplay, globalCur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Abonados ya en cuenta de bróker
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-kpi-label">Pendientes Netos (Ex-Div + Upcoming)</div>
          <div class="ag-kpi-value" style="color:var(--ag-amber)">${formatCurrencyEU(pendingDisplay, globalCur)}</div>
          <div class="text-xs mt-1.5" style="color:var(--ag-text-muted)">
            Ex-Div pasado o próximo devengo en cartera
          </div>
        </div>
      </div>

      <!-- 1) Desglose por Empresa en Cartera (una columna vertical, numerada y ordenada de mayor a menor) -->
      <div class="ag-card" id="div-company-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.company ? '' : 'mb-3'}">
          <h3 class="text-base font-semibold m-0">Dividendos Netos por Empresa en Cartera (<code>In Portfolio = Yes</code>)</h3>
          ${renderCollapseBtn('company', Boolean(collapsed.company))}
        </div>
        ${
          collapsed.company
            ? ''
            : `
          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-muted)">Ordenadas de mayor a menor · Las empresas en Watchlist (<code>No</code>) quedan automáticamente excluidas del total</p>
          <div class="space-y-2.5" id="div-company-list">
            ${companyRank
              .map((c, idx) => {
                const rankNum = idx + 1;
                const color = DISTRIBUTION_PALETTE[idx % DISTRIBUTION_PALETTE.length];
                const tip = escapeAttr(`
                  <div style="font-weight:600">#${rankNum} · ${c.label}</div>
                  <div style="margin-top:3px">Dividendo Neto: <strong class="tabular-nums">${formatCurrencyEU(c.valDisplay, globalCur)}</strong> (${formatPctEU(c.pct, 1)})</div>
                `);
                return `
                  <div data-tooltip-html="${tip}" data-div-rank-row="${rankNum}" class="flex items-center gap-3 cursor-pointer">
                    <span class="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums shrink-0" style="background:var(--ag-surface-2);color:var(--ag-text-secondary);border:1px solid var(--ag-border)">${rankNum}</span>
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center justify-between text-xs mb-1 gap-2">
                        <span class="font-medium truncate">${c.label}</span>
                        <span class="tabular-nums font-semibold shrink-0">${formatCurrencyEU(c.valDisplay, globalCur)} (${formatPctEU(c.pct, 1)})</span>
                      </div>
                      <div class="w-full h-2 rounded-full overflow-hidden" style="background:var(--ag-surface-2)">
                        <div style="width:${Math.min(100, c.pct).toFixed(1)}%;background:${color};height:100%"></div>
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

      <!-- 2) Listado Completo de Dividendos (Filtros, Selector de Columnas, Visualización Móvil y Tabla) -->
      <div class="ag-card" id="div-list-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.list ? '' : 'mb-3'}">
          <h3 class="text-base font-semibold m-0">Listado Completo de Dividendos</h3>
          ${renderCollapseBtn('list', Boolean(collapsed.list))}
        </div>
        ${
          collapsed.list
            ? ''
            : `
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div class="flex flex-wrap items-center gap-2">
              <!-- Filtro por Mes -->
              <select id="div-filter-month" class="ag-select text-xs" aria-label="Filtrar dividendos por mes">
                <option value="ALL" ${flt.month === 'ALL' ? 'selected' : ''}>Mes: Todos (${allRows.length})</option>
                ${months.map((m) => `<option value="${m}" ${flt.month === m ? 'selected' : ''}>${formatMonthLabelEU(m)}</option>`).join('')}
              </select>

              <!-- Filtro por Acción -->
              <select id="div-filter-ticker" class="ag-select text-xs" aria-label="Filtrar dividendos por acción">
                <option value="ALL" ${flt.ticker === 'ALL' ? 'selected' : ''}>Acción: Todas</option>
                ${tickers.map((tk) => `<option value="${escapeAttr(tk)}" ${flt.ticker === tk ? 'selected' : ''}>${tk}</option>`).join('')}
              </select>

              <!-- Filtro por Dividend Stage -->
              <select id="div-filter-stage" class="ag-select text-xs" aria-label="Filtrar por Dividend stage">
                <option value="ALL" ${flt.stage === 'ALL' ? 'selected' : ''}>Dividend stage: Todos</option>
                ${stages.map((st) => `<option value="${escapeAttr(st)}" ${flt.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>

              <!-- Filtro In Portfolio -->
              <select id="div-filter-inport" class="ag-select text-xs" aria-label="Filtrar por In Portfolio">
                <option value="ALL" ${flt.inPortfolio === 'ALL' ? 'selected' : ''}>Cartera + Watchlist</option>
                <option value="Yes" ${flt.inPortfolio === 'Yes' ? 'selected' : ''}>Solo In Portfolio = Yes</option>
                <option value="No" ${flt.inPortfolio === 'No' ? 'selected' : ''}>Solo Watchlist (No)</option>
              </select>

              ${
                flt.month !== 'ALL' || flt.ticker !== 'ALL' || flt.stage !== 'ALL' || flt.inPortfolio !== 'ALL'
                  ? `<button type="button" class="ag-btn text-xs" data-action="reset-dividends-filters">Limpiar filtros</button>`
                  : ''
              }
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <!-- Tick de Visualización Móvil (filtra las 5 columnas más relevantes) -->
              <label class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer px-3 py-1.5 rounded-lg" style="background:${mobileView ? 'var(--ag-primary-soft)' : 'var(--ag-surface-2)'};border:1px solid ${mobileView ? 'var(--ag-primary)' : 'var(--ag-border)'}" title="Muestra únicamente las 5 columnas más relevantes para lectura móvil">
                <input type="checkbox" data-action="toggle-dividends-mobile" ${mobileView ? 'checked' : ''}/>
                <span>Visualización móvil</span>
              </label>

              <!-- Desplegable de Columnas (25 columnas originales) -->
              <div class="ag-dropdown-wrap">
                <button type="button" class="ag-btn" data-action="toggle-dropdown" data-dropdown-id="div-columns">
                  <span>Columnas (${activeCols.length}/${allCols.length}${mobileView ? ' · Móvil' : ''})</span>
                  <span>▾</span>
                </button>
                ${
                  ui.openDropdown === 'div-columns'
                    ? `
                  <div class="ag-dropdown-panel">
                    <div class="flex items-center justify-between gap-2 pb-2 mb-2" style="border-bottom:1px solid var(--ag-border)">
                      <span class="text-xs font-semibold">Columnas Dividend Tracker</span>
                      <div class="flex items-center gap-2">
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-primary)" data-action="div-cols-preset" data-preset="ALL">Todas (25)</button>
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-text-secondary)" data-action="div-cols-preset" data-preset="DEFAULT">Estándar</button>
                        <button type="button" class="text-xs underline bg-transparent border-0 cursor-pointer" style="color:var(--ag-text-secondary)" data-action="div-cols-preset" data-preset="COMPACT">Esenciales</button>
                      </div>
                    </div>
                    <div class="space-y-1.5">
                      ${allCols
                        .map(
                          ([colKey, colLabel]) => `
                        <label class="flex items-center gap-2 text-xs py-1 px-1.5 rounded cursor-pointer" style="background:var(--ag-surface-2)">
                          <input type="checkbox" data-action="div-toggle-col" data-col="${colKey}" ${effectiveVisibleSet.has(colKey) ? 'checked' : ''}/>
                          <span class="truncate"><strong style="color:var(--ag-text-muted)">${colKey}</strong> · ${colLabel}</span>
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
                      const isSorted = divSort.key === colKey;
                      const sortIcon = isSorted ? (divSort.dir === 'asc' ? '▲' : '▼') : '⇅';
                      const ariaSort = isSorted ? (divSort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                      return `
                        <th
                          class="${isNumericDivCol(colKey) ? 'num' : ''} ag-sortable ${isSorted ? 'is-sorted' : ''}"
                          data-action="sort-div-column"
                          data-col="${colKey}"
                          aria-sort="${ariaSort}"
                          title="Haz clic para ordenar por ${escapeAttr(colLabel)} (ascendente / descendente)"
                        >
                          <span class="inline-flex items-center gap-1">${colLabel}<span style="font-size:10px;opacity:${isSorted ? '1' : '0.42'}">${sortIcon}</span></span>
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
                        .map((row) => {
                          const isYes = String(row.D || '').trim().toLowerCase() === 'yes';
                          return `
                            <tr style="opacity:${isYes ? '1' : '0.68'}">
                              ${activeCols
                                .map(
                                  ([colKey]) =>
                                    `<td class="${isNumericDivCol(colKey) ? 'num' : ''}">${formatDividendCell(colKey, row)}</td>`
                                )
                                .join('')}
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="${Math.max(1, activeCols.length)}" class="text-center py-8 text-xs" style="color:var(--ag-text-muted)">No hay registros que coincidan con los filtros seleccionados.</td></tr>`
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
