// Pestaña 1: Resumen Global (Dashboard)
import {
  formatCurrencyEU,
  formatPctEU,
  formatDateEU
} from '../core/formatters.js';
import {
  computeGlobalPortfolio,
  filterAndNormalizeSeries,
  filterAndNormalizeByPeriod,
  computeDrawdownStats,
  computePeriodPerformanceMetrics,
  computeNetIncomeMetrics,
  computePortfolioWealthEvolutionSeries,
  getAvailableKpiYears
} from '../core/quant.js';
import {
  SERIES_PALETTE,
  mountNormalizedChart,
  mountMonthlyIncomeChart,
  mountWealthEvolutionChart,
  renderUnifiedDistributionHtml,
  escapeAttr
} from '../components/charts.js';

function formatNumberEUFromBase(val) {
  const n = Number(val) || 100;
  return n.toFixed(1).replace('.', ',');
}

function renderPeriodOptionsHtml(selectedVal, availableYears) {
  const opts = [
    { id: 'YTD', label: 'YTD' },
    ...availableYears.map((yr) => ({ id: yr, label: yr })),
    { id: 'ALL', label: 'Total' }
  ];
  return opts
    .map((o) => `<option value="${o.id}" ${selectedVal === o.id ? 'selected' : ''}>${o.label}</option>`)
    .join('');
}

export function renderDashboardView(data, ui) {
  const cur = data.meta.displayCurrency;
  const gp = computeGlobalPortfolio(data);
  const availableYears = getAvailableKpiYears(data);

  const kpiVis = data.meta.dashboardKpis || {
    netWorth: true,
    returnPerf: true,
    netIncome: true,
    maxDrawdown: true
  };
  const kpiPeriods = data.meta.dashboardKpiPeriods || {
    returnPerf: 'YTD',
    netIncome: 'YTD',
    maxDrawdown: 'YTD'
  };

  const returnPeriod = kpiPeriods.returnPerf || 'YTD';
  const incomePeriod = kpiPeriods.netIncome || 'YTD';
  const ddPeriod = kpiPeriods.maxDrawdown || 'YTD';
  const allPeriodsMatch = returnPeriod === incomePeriod && incomePeriod === ddPeriod;
  const globalPeriodVal = allPeriodsMatch ? returnPeriod : 'CUSTOM';

  // Cálculos independientes según el periodo seleccionado para cada tarjeta KPI
  // Usa Capital de Inversión (Acciones + BTC + liquidez marcada como inversión/colateral), excluyendo colchón personal.
  const invCapEur = gp.investmentCapitalEur > 0 ? gp.investmentCapitalEur : gp.netWorthEur;
  const perfMetrics = computePeriodPerformanceMetrics(
    data.performanceSeries,
    data.cashFlows2027,
    invCapEur,
    returnPeriod,
    data.meta.benchmarkHorizon
  );
  const kpiIncome = computeNetIncomeMetrics(data, incomePeriod, incomePeriod === 'YTD' ? 'YTD' : null);
  const kpiIncomeYieldPct = invCapEur > 0 ? (kpiIncome.totalNetEur / invCapEur) * 100 : 0;
  const kpiOptYieldPct = invCapEur > 0 ? (kpiIncome.optionsNetEur / invCapEur) * 100 : 0;
  const kpiDivYieldPct = invCapEur > 0 ? (kpiIncome.dividendsNetEur / invCapEur) * 100 : 0;
  const hasExcludedCash = gp.personalCashEur > 0;

  const ddSeries = filterAndNormalizeByPeriod(data.performanceSeries, ddPeriod, data.meta.benchmarkHorizon);
  const ddPort = computeDrawdownStats(ddSeries.points, 'portfolio');
  const ddSp = computeDrawdownStats(ddSeries.points, 'sp500');
  const ddDiff = ddPort.maxDrawdownPct - ddSp.maxDrawdownPct;

  // Marcador inferior filtrable (YTD/año ref >= 2027/Total + ventanas 1M..2A/Total)
  const incomeRef = data.meta.incomeRefYear || 'YTD';
  const effectiveIncomeRange = incomeRef === 'ALL' ? 'ALL' : ui.incomeRange;
  const markerIncome = computeNetIncomeMetrics(data, effectiveIncomeRange, incomeRef);
  const activeCalYear = new Date().getUTCFullYear() >= 2027 ? new Date().getUTCFullYear() : 2026;

  // Serie normalizada Base 100 (>= 01/01/2027) para gráfico principal
  const normSeries = filterAndNormalizeSeries(data.performanceSeries, ui.benchRange, data.meta.benchmarkHorizon);

  // Serie de evolución por montante total sin ponderar (>= 01/01/2027)
  const wealthSeries = computePortfolioWealthEvolutionSeries(data, ui.wealthRange || 'ALL');

  const collapsed = ui.dashCollapsed || { dist: false, norm: false, wealth: false, income: false };
  const renderCollapseBtn = (sectionKey, isClosed) => `
    <button
      type="button"
      class="ag-btn py-1 px-2.5 text-xs shrink-0"
      data-action="toggle-dash-section"
      data-section="${sectionKey}"
      aria-expanded="${isClosed ? 'false' : 'true'}"
      title="${isClosed ? 'Expandir bloque' : 'Contraer bloque'}"
    >
      <span>${isClosed ? '▾ Expandir' : '▴ Contraer'}</span>
    </button>
  `;

  // Distribución unificada según concepto y filtro de subconceptos
  const concept = ui.distConcept || 'assetClass';
  const allConceptItems = gp.distributions[concept] || [];
  let selectedKeys = ui.distSelectedKeys[concept];
  if (!Array.isArray(selectedKeys)) {
    selectedKeys = allConceptItems.map((it) => it.key);
  }
  const activeSet = new Set(selectedKeys);
  const filteredDistItems = allConceptItems.filter((it) => activeSet.has(it.key));

  const conceptLabels = {
    assetClass: 'Distribución por Clase de Activo',
    currency: 'Exposición por Divisa',
    position: 'Distribución por Posición Individual'
  };

  const netWorthTip = escapeAttr(`
    <div style="font-weight:600;margin-bottom:4px">Desglose Patrimonio Neto Total</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Acciones (${formatPctEU(gp.weights.equitiesPct, 1)}):</span><strong class="tabular-nums">${formatCurrencyEU(gp.equities.totalMarketDisplay, cur)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Bitcoin (${formatPctEU(gp.weights.bitcoinPct, 1)}):</span><strong class="tabular-nums">${formatCurrencyEU(gp.bitcoin.currentValueDisplay, cur)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Liquidez (${formatPctEU(gp.weights.liquidityPct, 1)}):</span><strong class="tabular-nums">${formatCurrencyEU(gp.liquidity.totalDisplay, cur)}</strong></div>
    ${hasExcludedCash ? `
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
      <div style="display:flex;justify-content:space-between;gap:14px"><span>Capital de Inversión (base rentab.):</span><strong class="tabular-nums">${formatCurrencyEU(gp.investmentCapitalDisplay, cur)}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:14px;color:var(--ag-amber)"><span>Liquidez personal excl.:</span><strong class="tabular-nums">${formatCurrencyEU(gp.personalCashDisplay, cur)}</strong></div>
    </div>` : ''}
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);color:var(--ag-text-secondary)">
      No suma automáticamente dividendos ni primas de opciones para evitar doble contabilización con Liquidez.
    </div>
  `);

  const perfTip = escapeAttr(
    perfMetrics.hasData
      ? `
    <div style="font-weight:600;margin-bottom:4px">Rentabilidad (${perfMetrics.label}) · Capital de Inversión</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>TWR (Time-Weighted):</span><strong class="tabular-nums">${formatPctEU(perfMetrics.twrPct, 2, false, true)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>TIR / MWR (ponderada capital):</span><strong class="tabular-nums">${formatPctEU(perfMetrics.tirPct, 2, false, true)}</strong></div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
      <div style="display:flex;justify-content:space-between;gap:14px"><span>Acciones (s/ coste, excl. rentas):</span><strong class="tabular-nums">${formatPctEU(gp.equities.totalUnrealizedPct, 2, false, true)}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:14px"><span>Bitcoin (s/ coste medio WAC):</span><strong class="tabular-nums">${formatPctEU(gp.bitcoin.unrealizedPct, 2, false, true)}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:14px;color:var(--ag-text-secondary)"><span>Base Capital Inversión:</span><span class="tabular-nums">${formatCurrencyEU(gp.investmentCapitalDisplay, cur)}</span></div>
    </div>
    <div style="margin-top:4px;color:var(--ag-text-secondary)">Ventana: ${formatDateEU(perfMetrics.startDate)} → ${formatDateEU(perfMetrics.endDate)}</div>
  `
      : `
    <div style="font-weight:600;margin-bottom:4px">Rentabilidad · Pendiente de inicio</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Acciones (s/ coste, excl. rentas):</span><strong class="tabular-nums">${formatPctEU(gp.equities.totalUnrealizedPct, 2, false, true)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Bitcoin (s/ coste medio WAC):</span><strong class="tabular-nums">${formatPctEU(gp.bitcoin.unrealizedPct, 2, false, true)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;color:var(--ag-text-secondary)"><span>Base Capital Inversión:</span><span class="tabular-nums">${formatCurrencyEU(gp.investmentCapitalDisplay, cur)}</span></div>
    <div style="margin-top:4px;color:var(--ag-text-secondary)">${perfMetrics.pre2027 ? 'La medición TWR y TIR comenzará el 01/01/2027.' : 'Sin datos registrados en el periodo seleccionado.'}</div>
  `
  );

  const formatBracketsHtml = (inc) => {
    if (!inc.bracketsBreakdown || !inc.bracketsBreakdown.length) return '';
    return `
      <div style="margin-top:4px;padding:5px 7px;border-radius:6px;background:var(--ag-surface-2);font-size:11px">
        <div style="font-weight:600;margin-bottom:2px;color:var(--ag-text-secondary)">
          Desglose IRPF Ahorro (${inc.irpfMode === 'FLAT_21' ? 'Fijo 21 %' : `Progresivo · Tipo ef. ${formatPctEU(inc.effectiveIrpfRate, 2, true)}`}):
        </div>
        ${inc.bracketsBreakdown
          .map(
            (b) => `
          <div style="display:flex;justify-content:space-between;gap:10px">
            <span>${b.label}:</span>
            <span class="tabular-nums">${formatCurrencyEU(b.taxableDisplay, cur)} → <strong>-${formatCurrencyEU(b.taxDisplay, cur)}</strong></span>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  };

  const kpiIncomeTip = escapeAttr(`
    <div style="font-weight:600;margin-bottom:4px">Rentas Netas Contabilizadas (${kpiIncome.effectivePeriodLabel})</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Opciones Cerr./Exp. Brutas (${kpiIncome.optionsCount}):</span><span class="tabular-nums">${formatCurrencyEU(kpiIncome.optionsGrossDisplay, cur)}</span></div>
    <div style="display:flex;justify-content:space-between;gap:14px;color:var(--ag-text-secondary)"><span>Cuota IRPF (${formatPctEU(kpiIncome.effectiveIrpfRate, 2, true)} ef.):</span><span class="tabular-nums">-${formatCurrencyEU(kpiIncome.optionsTaxDisplay, cur)}</span></div>
    ${formatBracketsHtml(kpiIncome)}
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:4px"><span>Opciones Cerr./Exp. Netas:</span><strong class="tabular-nums">${formatCurrencyEU(kpiIncome.optionsNetDisplay, cur)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px"><span>Dividendos Netos (In Portfolio = Yes):</span><strong class="tabular-nums">${formatCurrencyEU(kpiIncome.dividendsNetDisplay, cur)}</strong></div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
      <div style="display:flex;justify-content:space-between;gap:14px"><span>Yield s/ Capital Inversión:</span><strong class="tabular-nums">${formatPctEU(kpiIncomeYieldPct, 2)}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:14px;color:var(--ag-text-secondary)"><span>Primas ${formatPctEU(kpiOptYieldPct, 2)} · Div. ${formatPctEU(kpiDivYieldPct, 2)}</span><span class="tabular-nums">Base ${formatCurrencyEU(gp.investmentCapitalDisplay, cur)}</span></div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;color:var(--ag-text-muted)"><span>Opciones Abiertas (excluidas, ${kpiIncome.optionsOpenCount}):</span><span class="tabular-nums">${formatCurrencyEU(kpiIncome.optionsOpenGrossDisplay, cur)}</span></div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);color:var(--ag-amber)">
      Informativo: NO se suma al Patrimonio Neto Total (se actualiza manualmente en Liquidez).
    </div>
  `);

  const markerRangeLabel = markerIncome.range === 'ALL' ? 'Total' : ui.incomeRange;
  const markerOptTip = escapeAttr(`
    <div style="font-weight:600;margin-bottom:4px">Opciones Cerradas / Expiradas (${markerRangeLabel === markerIncome.effectivePeriodLabel ? markerRangeLabel : `${markerRangeLabel} · ${markerIncome.effectivePeriodLabel}`})</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Operaciones contabilizadas:</span><strong>${markerIncome.optionsCount} cerradas/exp.</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Rendimiento Bruto:</span><strong class="tabular-nums">${formatCurrencyEU(markerIncome.optionsGrossDisplay, cur)}</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Tipo Medio Efectivo / Marginal:</span><strong class="tabular-nums">${formatPctEU(markerIncome.effectiveIrpfRate, 2, true)} / ${formatPctEU(markerIncome.marginalIrpfRate, 0, true)}</strong></div>
    ${formatBracketsHtml(markerIncome)}
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
      <span>Renta Neta Contabilizada:</span>
      <strong class="tabular-nums" style="color:var(--ag-positive)">${formatCurrencyEU(markerIncome.optionsNetDisplay, cur)}</strong>
    </div>
  `);

  const markerOpenOptTip = escapeAttr(`
    <div style="font-weight:600;margin-bottom:4px">Opciones Abiertas — No Contabilizadas</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Posiciones abiertas en ventana:</span><strong>${markerIncome.optionsOpenCount} oper.</strong></div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Prima bruta latente:</span><strong class="tabular-nums">${formatCurrencyEU(markerIncome.optionsOpenGrossDisplay, cur)}</strong></div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);color:var(--ag-text-secondary)">
      Estas primas NO se contabilizan en el Marcador ni en Rentas Netas hasta que la operación cierre o expire.
    </div>
  `);

  const ddTip = escapeAttr(
    ddSeries.hasData
      ? `
    <div style="font-weight:600;margin-bottom:4px">Máximo Drawdown (${ddSeries.label})</div>
    <div style="display:flex;justify-content:space-between;gap:14px"><span>Mi Cartera:</span><strong class="tabular-nums" style="color:var(--ag-negative)">${formatPctEU(ddPort.maxDrawdownPct, 2)}</strong></div>
    <div style="font-size:11px;color:var(--ag-text-muted)">Pico ${formatDateEU(ddPort.peakDate)} → Valle ${formatDateEU(ddPort.troughDate)}</div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-top:4px"><span>S&amp;P 500:</span><strong class="tabular-nums">${formatPctEU(ddSp.maxDrawdownPct, 2)}</strong></div>
    <div style="font-size:11px;color:var(--ag-text-muted)">Pico ${formatDateEU(ddSp.peakDate)} → Valle ${formatDateEU(ddSp.troughDate)}</div>
  `
      : `
    <div style="font-weight:600;margin-bottom:4px">Máximo Drawdown · Pendiente de inicio</div>
    <div style="color:var(--ag-text-secondary)">${ddSeries.pre2027 ? 'La medición del Drawdown frente al S&amp;P 500 comenzará el 01/01/2027.' : 'Sin datos registrados en el periodo seleccionado.'}</div>
  `
  );

  const kpiTogglesMeta = [
    { key: 'netWorth', label: 'Patrimonio neto total' },
    { key: 'returnPerf', label: 'Rentabilidad' },
    { key: 'netIncome', label: 'Rentas netas generadas' },
    { key: 'maxDrawdown', label: 'Máximo Drawdown' }
  ];

  const activeKpiCards = [];
  if (kpiVis.netWorth) {
    activeKpiCards.push(`
      <div class="ag-card" data-tooltip-html="${netWorthTip}">
        <div class="flex items-center justify-between gap-2">
          <span class="ag-kpi-label">Patrimonio Neto Total</span>
          <span class="ag-badge ag-badge-info">${cur}</span>
        </div>
        <div class="ag-kpi-value">${formatCurrencyEU(gp.netWorthDisplay, cur)}</div>
        <div class="mt-2 flex flex-wrap items-center gap-2 text-xs" style="color:var(--ag-text-muted)">
          <span>Acc. ${formatPctEU(gp.weights.equitiesPct, 1)} · BTC ${formatPctEU(gp.weights.bitcoinPct, 1)} · Liq. ${formatPctEU(gp.weights.liquidityPct, 1)}</span>
        </div>
        <div class="mt-1.5 text-xs" style="color:var(--ag-text-muted)">
          ${hasExcludedCash ? `Cap. Inv.: <strong style="color:var(--ag-text-secondary)">${formatCurrencyEU(gp.investmentCapitalDisplay, cur)}</strong> · Pers. excl.: ${formatCurrencyEU(gp.personalCashDisplay, cur)}` : 'Excluye rentas anuales (se actualizan en Liquidez)'}
        </div>
      </div>
    `);
  }

  if (kpiVis.returnPerf) {
    activeKpiCards.push(`
      <div class="ag-card" data-tooltip-html="${perfTip}">
        <div class="flex items-center justify-between gap-2">
          <span class="ag-kpi-label whitespace-nowrap">Rentabilidad</span>
          <div class="flex items-center gap-1.5">
            <select class="ag-select py-0.5 px-1.5 text-xs" data-action="set-dash-card-period" data-kpi="returnPerf" aria-label="Periodo cálculo rentabilidad">
              ${renderPeriodOptionsHtml(returnPeriod, availableYears)}
            </select>
            <span class="ag-badge ${perfMetrics.hasData ? (perfMetrics.twrPct >= 0 ? 'ag-badge-pos' : 'ag-badge-neg') : 'ag-badge-neutral'}">TWR</span>
          </div>
        </div>
        <div class="ag-kpi-value" style="color:${perfMetrics.hasData ? (perfMetrics.twrPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)') : 'var(--ag-text-muted)'}">
          ${perfMetrics.hasData ? formatPctEU(perfMetrics.twrPct, 2, false, true) : '—'}
        </div>
        <div class="mt-2 flex items-center justify-between text-xs">
          <span style="color:var(--ag-text-secondary)">TIR / MWR ponderada:</span>
          <strong class="tabular-nums" style="color:${perfMetrics.hasData ? (perfMetrics.tirPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)') : 'var(--ag-text-muted)'}">
            ${perfMetrics.hasData ? formatPctEU(perfMetrics.tirPct, 2, false, true) : '—'}
          </strong>
        </div>
        <div class="mt-1 flex items-center justify-between text-xs" style="color:var(--ag-text-muted)">
          <span>Acc.: <strong class="tabular-nums" style="color:${gp.equities.totalUnrealizedPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">${formatPctEU(gp.equities.totalUnrealizedPct, 1, false, true)}</strong></span>
          <span>BTC: <strong class="tabular-nums" style="color:${gp.bitcoin.unrealizedPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">${formatPctEU(gp.bitcoin.unrealizedPct, 1, false, true)}</strong></span>
        </div>
      </div>
    `);
  }

  if (kpiVis.netIncome) {
    activeKpiCards.push(`
      <div class="ag-card" data-tooltip-html="${kpiIncomeTip}">
        <div class="flex items-center justify-between gap-2">
          <span class="ag-kpi-label whitespace-nowrap">Rentas Netas</span>
          <div class="flex items-center gap-1.5">
            <select class="ag-select py-0.5 px-1.5 text-xs" data-action="set-dash-card-period" data-kpi="netIncome" aria-label="Periodo cálculo rentas netas">
              ${renderPeriodOptionsHtml(incomePeriod, availableYears)}
            </select>
            <span class="ag-badge ag-badge-pos">${data.meta.irpfMode === 'FLAT_21' ? 'Fijo 21%' : 'Tramos'}</span>
          </div>
        </div>
        <div class="ag-kpi-value">${formatCurrencyEU(kpiIncome.totalNetDisplay, cur)}</div>
        <div class="mt-2 flex items-center justify-between text-xs" style="color:var(--ag-text-secondary)">
          <span>Opc. cerr. (-${formatPctEU(kpiIncome.effectiveIrpfRate, 1, true)}): <strong class="tabular-nums">${formatCurrencyEU(kpiIncome.optionsNetDisplay, cur)}</strong></span>
          <span>Div.: <strong class="tabular-nums">${formatCurrencyEU(kpiIncome.dividendsNetDisplay, cur)}</strong></span>
        </div>
        <div class="mt-1 flex items-center justify-between text-xs">
          <span style="color:var(--ag-text-muted)">Yield s/ Cap. Inv.: <strong class="tabular-nums" style="color:var(--ag-positive)">${formatPctEU(kpiIncomeYieldPct, 2)}</strong></span>
          <span style="color:var(--ag-amber)">${kpiIncome.effectivePeriodLabel} · ${kpiIncome.optionsOpenCount} ab. excl.</span>
        </div>
      </div>
    `);
  }

  if (kpiVis.maxDrawdown) {
    activeKpiCards.push(`
      <div class="ag-card" data-tooltip-html="${ddTip}">
        <div class="flex items-center justify-between gap-2">
          <span class="ag-kpi-label whitespace-nowrap">Máx. Drawdown</span>
          <div class="flex items-center gap-1.5">
            <select class="ag-select py-0.5 px-1.5 text-xs" data-action="set-dash-card-period" data-kpi="maxDrawdown" aria-label="Periodo cálculo máximo drawdown">
              ${renderPeriodOptionsHtml(ddPeriod, availableYears)}
            </select>
            <span class="ag-badge ${ddSeries.hasData ? (ddDiff >= 0 ? 'ag-badge-pos' : 'ag-badge-neg') : 'ag-badge-neutral'}">
              ${ddSeries.hasData ? (ddDiff >= 0 ? 'vs S&P +' : 'vs S&P -') : '—'}
            </span>
          </div>
        </div>
        <div class="ag-kpi-value" style="color:${ddSeries.hasData ? 'var(--ag-negative)' : 'var(--ag-text-muted)'}">
          ${ddSeries.hasData ? formatPctEU(ddPort.maxDrawdownPct, 2) : '—'}
        </div>
        <div class="mt-2 flex items-center justify-between text-xs" style="color:var(--ag-text-secondary)">
          <span>S&amp;P 500 Max DD: <strong class="tabular-nums" style="color:${ddSeries.hasData ? 'inherit' : 'var(--ag-text-muted)'}">${ddSeries.hasData ? formatPctEU(ddSp.maxDrawdownPct, 2) : '—'}</strong></span>
          <span>Spread: <strong class="tabular-nums" style="color:${ddSeries.hasData ? (ddDiff >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)') : 'var(--ag-text-muted)'}">${ddSeries.hasData ? formatPctEU(ddDiff, 2, false, true) : '—'}</strong></span>
        </div>
        <div class="mt-1 text-xs" style="color:var(--ag-text-muted)">
          ${ddSeries.hasData ? `Valle cartera: ${formatDateEU(ddPort.troughDate)}` : (ddSeries.pre2027 ? 'Medición inicia el 01/01/2027' : 'Sin serie en el periodo elegido')}
        </div>
      </div>
    `);
  }

  const kpiGridCls =
    activeKpiCards.length === 1
      ? 'grid grid-cols-1 gap-4'
      : activeKpiCards.length === 2
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
      : activeKpiCards.length === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
      : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4';

  const benchRanges = [
    { id: '1M', label: '1M' },
    { id: '3M', label: '3M' },
    { id: 'YTD', label: 'YTD' },
    { id: '1A', label: '1A' },
    { id: '3A', label: '3A' },
    { id: '5A', label: '5A' },
    { id: 'ALL', label: 'Todo' }
  ];

  const incomeRanges = [
    { id: 'YTD', label: 'YTD' },
    { id: '1M', label: '1M' },
    { id: '3M', label: '3M' },
    { id: '6M', label: '6M' },
    { id: '1A', label: '1A' },
    { id: '2A', label: '2A' },
    { id: 'ALL', label: 'Total' }
  ];

  const indicators = [
    { key: 'portfolio', label: 'Mi Cartera', color: SERIES_PALETTE.portfolio },
    { key: 'sp500', label: 'S&P 500', color: SERIES_PALETTE.sp500 },
    { key: 'msciWorld', label: 'MSCI World', color: SERIES_PALETTE.msciWorld },
    { key: 'nasdaq100', label: 'Nasdaq 100', color: SERIES_PALETTE.nasdaq100 }
  ];

  const lastPt = normSeries.points[normSeries.points.length - 1] || {};

  return `
    <div class="space-y-5">
      <!-- Barra de control de Tarjetas KPI (activar/desactivar + periodo YTD / año concreto >= 2027 / Total) -->
      <div class="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl" style="background:var(--ag-surface);border:1px solid var(--ag-border)">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold mr-1" style="color:var(--ag-text-secondary)">Tarjetas KPI:</span>
          ${kpiTogglesMeta
            .map((t) => {
              const active = Boolean(kpiVis[t.key]);
              return `
                <button
                  type="button"
                  data-action="toggle-dash-kpi"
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

        <div class="flex flex-wrap items-center gap-2">
          <label for="dash-global-kpi-period" class="text-xs font-medium" style="color:var(--ag-text-secondary)">
            Período cálculo KPIs:
          </label>
          <select id="dash-global-kpi-period" class="ag-select py-1 px-2 text-xs" title="Cambia simultáneamente el periodo de Rentabilidad, Rentas netas generadas y Máximo Drawdown">
            ${globalPeriodVal === 'CUSTOM' ? `<option value="CUSTOM" selected disabled>Personalizado (por tarjeta)</option>` : ''}
            <option value="YTD" ${globalPeriodVal === 'YTD' ? 'selected' : ''}>YTD (Año en curso)</option>
            ${availableYears.map((yr) => `<option value="${yr}" ${globalPeriodVal === yr ? 'selected' : ''}>Año ${yr}</option>`).join('')}
            <option value="ALL" ${globalPeriodVal === 'ALL' ? 'selected' : ''}>Total</option>
          </select>
          <button
            type="button"
            id="btn-export-change-track"
            class="ag-btn py-1 px-2.5 text-xs"
            data-action="export-change-track-xlsx"
            title="Descargar Excel (.xlsx) con dos hojas: Historial de Cambios de Cartera y Evolución de la App desde su subida inicial"
            style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
          >
            <span>📥</span>
            <span>Track cambios (.xlsx)</span>
          </button>
          <button
            type="button"
            class="ag-btn py-1 px-2.5 text-xs"
            data-action="export-movements-xlsx"
            data-scope="ALL"
            title="Descargar Excel (.xlsx) con el histórico detallado de movimientos de Acciones, Bitcoin y Liquidez"
            style="border-color:var(--ag-positive);background:var(--ag-positive-soft);color:var(--ag-text)"
          >
            <span>📥</span>
            <span>Histórico mov. (.xlsx)</span>
          </button>
        </div>
      </div>

      <!-- 1. Tarjetas KPI Superiores -->
      ${
        activeKpiCards.length
          ? `<div class="${kpiGridCls}">${activeKpiCards.join('')}</div>`
          : `<div class="ag-card py-4 text-center text-xs" style="color:var(--ag-text-muted)">
              Todas las tarjetas KPI están desactivadas. Pulsa cualquier botón en <strong>Tarjetas KPI</strong> para volver a activarlas.
            </div>`
      }

      <!-- 2. Gráfico Unificado de Distribución (Barra Horizontal Ancho Completo) -->
      <div class="ag-card" id="dash-dist-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.dist ? '' : 'mb-3'}">
          <h2 class="text-base font-semibold m-0">Distribución Patrimonial Unificada</h2>
          ${renderCollapseBtn('dist', Boolean(collapsed.dist))}
        </div>
        ${
          collapsed.dist
            ? ''
            : `
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p class="text-xs m-0" style="color:var(--ag-text-muted)">
              Barra horizontal a ancho completo · Pasa el cursor sobre cada bloque para inspeccionar importes y pesos
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <!-- Desplegable 1: Concepto principal -->
              <select id="dist-concept-select" class="ag-select" aria-label="Concepto de distribución">
                <option value="assetClass" ${concept === 'assetClass' ? 'selected' : ''}>Clase de activo</option>
                <option value="currency" ${concept === 'currency' ? 'selected' : ''}>Exposición por Divisa</option>
                <option value="position" ${concept === 'position' ? 'selected' : ''}>Distribución por posición</option>
              </select>

              <!-- Desplegable 2: Subconceptos dinámicos con selección parcial o total -->
              <div class="ag-dropdown-wrap">
                <button type="button" class="ag-btn" data-action="toggle-dropdown" data-dropdown-id="dist-subconcepts">
                  <span>Filtrar ${concept === 'assetClass' ? 'clases' : concept === 'currency' ? 'divisas' : 'posiciones'} (${filteredDistItems.length}/${allConceptItems.length})</span>
                  <span>▾</span>
                </button>
                ${
                  ui.openDropdown === 'dist-subconcepts'
                    ? `
                  <div class="ag-dropdown-panel">
                    <div class="flex items-center justify-between gap-2 pb-2 mb-2" style="border-bottom:1px solid var(--ag-border)">
                      <span class="text-xs font-semibold">${conceptLabels[concept]}</span>
                      <div class="flex items-center gap-1.5">
                        <button type="button" class="text-xs underline cursor-pointer bg-transparent border-0" style="color:var(--ag-primary)" data-action="dist-select-all">Todos</button>
                        ${
                          concept === 'position'
                            ? `<button type="button" class="text-xs underline cursor-pointer bg-transparent border-0" style="color:var(--ag-text-secondary)" data-action="dist-select-top5">Top 5</button>`
                            : ''
                        }
                      </div>
                    </div>
                    <div class="space-y-1.5">
                      ${allConceptItems
                        .map(
                          (item) => `
                        <label class="flex items-center justify-between gap-2 text-xs py-1 px-1.5 rounded cursor-pointer hover:opacity-90" style="background:var(--ag-surface-2)">
                          <span class="flex items-center gap-2 min-w-0">
                            <input type="checkbox" data-action="dist-toggle-key" data-key="${escapeAttr(item.key)}" ${activeSet.has(item.key) ? 'checked' : ''}/>
                            <span class="truncate">${item.label}</span>
                          </span>
                          <span class="tabular-nums" style="color:var(--ag-text-muted)">${formatPctEU(item.pct, 1)}</span>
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

          ${renderUnifiedDistributionHtml(filteredDistItems, gp.netWorthDisplay, cur)}
        `
        }
      </div>

      <!-- 3. Evolución Patrimonial Normalizada (Base 100 desde 01/01/2027) -->
      <div class="ag-card" id="dash-norm-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.norm ? '' : 'mb-3'}">
          <h2 class="text-base font-semibold m-0">Evolución Patrimonial Normalizada (Base 100)</h2>
          ${renderCollapseBtn('norm', Boolean(collapsed.norm))}
        </div>
        ${
          collapsed.norm
            ? ''
            : `
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="ag-badge ag-badge-info">Inicio fijo: 01/01/2027</span>
              </div>
              <p class="text-xs m-0 mt-1" style="color:var(--ag-text-muted)">
                ${
                  normSeries.points.length
                    ? `Ventana activa: ${formatDateEU(normSeries.startDate)} → ${formatDateEU(normSeries.endDate)} · Activa o desactiva cualquiera de los 4 indicadores`
                    : 'Pendiente de inicio (01/01/2027) · La cartera y los índices permanecerán en blanco hasta el 01/01/2027'
                }
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <select id="bench-horizon-select" class="ag-select text-xs" title="Horizonte de datos desde el 01/01/2027">
                <option value="2027" ${data.meta.benchmarkHorizon === '2027' ? 'selected' : ''}>Serie 2027 (Año 1)</option>
                <option value="5Y" ${data.meta.benchmarkHorizon === '5Y' ? 'selected' : ''}>Serie Multianual (2027–2032)</option>
              </select>

              <button type="button" class="ag-btn" data-action="open-snapshot-modal" title="Añadir un corte de valoración real a partir del 01/01/2027">
                + Corte 2027+
              </button>

              <div class="ag-seg-group" role="group" aria-label="Rango temporal evolución">
                ${benchRanges
                  .map(
                    (r) => `
                  <button type="button" class="ag-seg-btn ${ui.benchRange === r.id ? 'active' : ''}" data-action="set-bench-range" data-range="${r.id}">
                    ${r.label}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <!-- Toggles individuales de los 4 indicadores -->
          <div class="flex flex-wrap items-center gap-2 mb-3">
            ${indicators
              .map((ind) => {
                const isActive = Boolean(ui.activeIndicators[ind.key]);
                const hasPts = normSeries.points.length > 0;
                const val = hasPts ? (Number(lastPt[ind.key]) || 100) : null;
                const diffPct = val !== null ? val - 100 : null;
                return `
                  <button
                    type="button"
                    data-action="toggle-indicator"
                    data-indicator="${ind.key}"
                    class="ag-btn"
                    style="opacity:${isActive ? '1' : '0.45'};border-color:${isActive ? ind.color : 'var(--ag-border)'}"
                  >
                    <span style="width:9px;height:9px;border-radius:50%;background:${ind.color};display:inline-block"></span>
                    <span>${ind.label}</span>
                    ${
                      hasPts
                        ? `<span class="tabular-nums font-semibold" style="color:${diffPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
                            ${formatNumberEUFromBase(val)} (${formatPctEU(diffPct, 1, false, true)})
                          </span>`
                        : `<span class="tabular-nums font-semibold" style="color:var(--ag-text-muted)">—</span>`
                    }
                  </button>
                `;
              })
              .join('')}
          </div>

          <div id="dashboard-normalized-chart" class="w-full"></div>
        `
        }
      </div>

      <!-- 4. Evolución de la Cartera (Montante Total sin ponderar, desde 01/01/2027) -->
      <div class="ag-card" id="dash-wealth-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.wealth ? '' : 'mb-3'}">
          <h2 class="text-base font-semibold m-0">Evolución de la Cartera (Montante Total)</h2>
          ${renderCollapseBtn('wealth', Boolean(collapsed.wealth))}
        </div>
        ${
          collapsed.wealth
            ? ''
            : `
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="ag-badge ag-badge-info">Sin ponderar · Inicio fijo: 01/01/2027</span>
                ${
                  wealthSeries.points.length && wealthSeries.significantCount > 0
                    ? `<span class="ag-badge ag-badge-pos">${wealthSeries.significantCount} saltos destacados</span>`
                    : ''
                }
              </div>
              <p class="text-xs m-0 mt-1" style="color:var(--ag-text-muted)">
                ${
                  wealthSeries.points.length
                    ? `Ventana: ${formatDateEU(wealthSeries.startDate)} → ${formatDateEU(wealthSeries.endDate)} · Pasa el cursor sobre cualquier punto o salto para ver importe, % de variación y comentarios de entradas de efectivo`
                    : 'Pendiente de inicio (01/01/2027) · Mostrará el montante total sin ponderar desde el 01/01/2027 con saltos y comentarios'
                }
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="ag-btn" data-action="open-wealth-event-modal" title="Registrar entrada/salida de efectivo o comentario en la evolución desde 01/01/2027">
                + Movimiento / Comentario
              </button>

              <div class="ag-seg-group" role="group" aria-label="Rango temporal montante total">
                ${benchRanges
                  .map(
                    (r) => `
                  <button type="button" class="ag-seg-btn ${(ui.wealthRange || 'ALL') === r.id ? 'active' : ''}" data-action="set-wealth-range" data-range="${r.id}">
                    ${r.label}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div id="dashboard-wealth-chart" class="w-full"></div>
        `
        }
      </div>

      <!-- 5. Marcador de Rentas Netas Generadas (Ancho completo · Solo lectura · Diferencia Opciones Cerradas/Exp. vs Abiertas) -->
      <div class="ag-card" id="dash-income-card">
        <div class="flex items-center justify-between gap-3 ${collapsed.income ? '' : 'mb-3'}">
          <h2 class="text-base font-semibold m-0">Marcador de Rentas Netas Generadas</h2>
          ${renderCollapseBtn('income', Boolean(collapsed.income))}
        </div>
        ${
          collapsed.income
            ? ''
            : `
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="ag-badge ag-badge-neutral" title="Este marcador no es editable directamente; se calcula en tiempo real desde las pestañas Opciones y Dividendos">
                  Solo lectura · Sync Opciones + Dividendos
                </span>
              </div>
              <p class="text-xs m-0 mt-1" style="color:var(--ag-text-muted)">
                Contabiliza únicamente primas de opciones <strong>cerradas o expiradas</strong> (${data.meta.irpfMode === 'FLAT_21' ? '21% fijo' : `IRPF tramos · ${formatPctEU(markerIncome.effectiveIrpfRate, 2, true)} ef.`}) + dividendos NETOS con <code>In Portfolio = Yes</code> (${markerIncome.range === 'ALL' ? 'Histórico completo' : `${formatDateEU(markerIncome.startIso)} → ${formatDateEU(markerIncome.endIso)}`}). Las opciones abiertas quedan excluidas.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <select class="ag-select text-xs" data-action="change-irpf-mode" title="Método de cálculo de IRPF sobre primas de opciones">
                <option value="PROGRESSIVE" ${data.meta.irpfMode !== 'FLAT_21' ? 'selected' : ''}>IRPF: Tramos ahorro (19–30%)</option>
                <option value="FLAT_21" ${data.meta.irpfMode === 'FLAT_21' ? 'selected' : ''}>IRPF: Tipo fijo (21%)</option>
              </select>
              <select id="income-ref-year-select" class="ag-select text-xs" title="Periodo o año de referencia para el marcador de rentas">
                <option value="YTD" ${incomeRef === 'YTD' || incomeRef === '2026' ? 'selected' : ''}>Ref: YTD (${activeCalYear})</option>
                ${availableYears.map((yr) => `<option value="${yr}" ${incomeRef === yr ? 'selected' : ''}>Año ${yr}</option>`).join('')}
                <option value="ALL" ${incomeRef === 'ALL' ? 'selected' : ''}>Total</option>
              </select>
              <div class="ag-seg-group" role="group" aria-label="Filtro temporal rentas">
                ${incomeRanges
                  .map(
                    (r) => `
                  <button type="button" class="ag-seg-btn ${effectiveIncomeRange === r.id ? 'active' : ''}" data-action="set-income-range" data-range="${r.id}">
                    ${r.label}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
            <div class="p-3 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="flex items-center justify-between gap-2 text-xs" style="color:var(--ag-text-secondary)">
                <span>Total Rentas NETAS (${markerRangeLabel})</span>
                <span class="ag-badge ag-badge-pos">Contabilizado</span>
              </div>
              <div class="text-lg font-bold tabular-nums mt-1" style="color:var(--ag-positive)">
                ${formatCurrencyEU(markerIncome.totalNetDisplay, cur)}
              </div>
              <div class="text-xs mt-0.5" style="color:var(--ag-text-muted)">
                ${markerIncome.optionsCount} opc. cerr./exp. + ${markerIncome.dividendsCount} div.
              </div>
            </div>

            <div class="p-3 rounded-lg cursor-help" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)" data-tooltip-html="${markerOptTip}">
              <div class="flex items-center justify-between text-xs" style="color:var(--ag-text-secondary)">
                <span><span style="color:#2b8ff3">●</span> Opciones Cerr./Expiradas</span>
                <span class="ag-badge ag-badge-info">Contabilizadas</span>
              </div>
              <div class="text-lg font-bold tabular-nums mt-1">
                ${formatCurrencyEU(markerIncome.optionsNetDisplay, cur)}
              </div>
              <div class="text-xs mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                Bruto: ${formatCurrencyEU(markerIncome.optionsGrossDisplay, cur)} · IRPF -${formatPctEU(markerIncome.effectiveIrpfRate, 1, true)} ⓘ
              </div>
            </div>

            <div class="p-3 rounded-lg cursor-help" style="background:var(--ag-surface-2);border:1px dashed var(--ag-border-strong);opacity:0.86" data-tooltip-html="${markerOpenOptTip}">
              <div class="flex items-center justify-between text-xs" style="color:var(--ag-text-secondary)">
                <span>Opciones Abiertas</span>
                <span class="ag-badge ag-badge-amber">No contabilizadas</span>
              </div>
              <div class="text-lg font-bold tabular-nums mt-1" style="color:var(--ag-text-secondary)">
                ${formatCurrencyEU(markerIncome.optionsOpenGrossDisplay, cur)}
              </div>
              <div class="text-xs mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                ${markerIncome.optionsOpenCount} oper. abiertas (excluidas del total) ⓘ
              </div>
            </div>

            <div class="p-3 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="flex items-center justify-between text-xs" style="color:var(--ag-text-secondary)">
                <span><span style="color:#22c58b">●</span> Dividendos Netos</span>
                <span class="ag-badge ag-badge-pos">In Port. = Yes</span>
              </div>
              <div class="text-lg font-bold tabular-nums mt-1">
                ${formatCurrencyEU(markerIncome.dividendsNetDisplay, cur)}
              </div>
              <div class="text-xs mt-0.5 tabular-nums" style="color:var(--ag-text-muted)">
                Cobrado: ${formatCurrencyEU(markerIncome.dividendsPaidNetDisplay, cur)}
              </div>
            </div>
          </div>

          <div id="dashboard-income-chart" class="w-full"></div>
        `
        }
      </div>
    </div>
  `;
}

export function mountDashboardCharts(rootShell, data, ui) {
  const collapsed = ui.dashCollapsed || { dist: false, norm: false, wealth: false, income: false };

  if (!collapsed.norm) {
    const normSeries = filterAndNormalizeSeries(data.performanceSeries, ui.benchRange, data.meta.benchmarkHorizon);
    const seriesConfigs = [
      { key: 'portfolio', label: 'Mi Cartera', color: SERIES_PALETTE.portfolio, active: ui.activeIndicators.portfolio, primary: true },
      { key: 'sp500', label: 'S&P 500', color: SERIES_PALETTE.sp500, active: ui.activeIndicators.sp500 },
      { key: 'msciWorld', label: 'MSCI World', color: SERIES_PALETTE.msciWorld, active: ui.activeIndicators.msciWorld },
      { key: 'nasdaq100', label: 'Nasdaq 100', color: SERIES_PALETTE.nasdaq100, active: ui.activeIndicators.nasdaq100 }
    ];
    mountNormalizedChart(
      rootShell.querySelector('#dashboard-normalized-chart'),
      normSeries.points,
      seriesConfigs,
      rootShell
    );
  }

  if (!collapsed.wealth) {
    const wealthSeries = computePortfolioWealthEvolutionSeries(data, ui.wealthRange || 'ALL');
    mountWealthEvolutionChart(
      rootShell.querySelector('#dashboard-wealth-chart'),
      wealthSeries,
      rootShell
    );
  }

  if (!collapsed.income) {
    const incomeRef = data.meta.incomeRefYear || 'YTD';
    const effectiveIncomeRange = incomeRef === 'ALL' ? 'ALL' : ui.incomeRange;
    const markerIncome = computeNetIncomeMetrics(data, effectiveIncomeRange, incomeRef);
    mountMonthlyIncomeChart(
      rootShell.querySelector('#dashboard-income-chart'),
      markerIncome.monthlyBreakdown,
      data.meta.displayCurrency,
      rootShell
    );
  }
}
