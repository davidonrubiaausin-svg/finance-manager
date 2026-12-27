// Motor de gráficos SVG interactivos de alta precisión con tooltips detallados al pasar el cursor
import {
  formatCurrencyEU,
  formatNumberEU,
  formatPctEU,
  formatDateEU,
  formatMonthLabelEU
} from '../core/formatters.js';
import { showTooltip, hideTooltip } from './tooltip.js';

export const SERIES_PALETTE = {
  portfolio: '#2b8ff3',   // Azul Zafiro
  equities: '#2b8ff3',    // Azul Zafiro
  sp500: '#f59e0b',       // Ámbar Institucional
  msciWorld: '#22c58b',   // Verde Esmeralda
  nasdaq100: '#17b8c8'    // Cian Cuantitativo
};

export const DISTRIBUTION_PALETTE = [
  '#2A628F', // Azul acero institucional (Acciones)
  '#B37424', // Bronce / Oro sobrio (Bitcoin)
  '#216E5D', // Verde esmeralda profundo (Liquidez)
  '#1B365D', // Azul navy ejecutivo
  '#3E7CB1', // Azul pizarra
  '#8C5A3C', // Cobre oscuro
  '#2E7D87', // Petróleo
  '#526071', // Pizarra grafito
  '#6B7B5C', // Oliva institucional
  '#4A6B82', // Acero grisáceo
  '#9A7B4F', // Arena dorada
  '#7A8899'  // Plata neutra
];

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * 1) Gráfico de Evolución Normalizada (Base 100) con crosshair interactivo y tooltip comparativo.
 */
export function mountNormalizedChart(container, points = [], seriesConfigs = [], rootShell) {
  if (!container) return;
  const activeSeries = seriesConfigs.filter((s) => s.active);

  const width = Math.max(320, container.clientWidth || 760);
  const height = 290;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  if (!points.length) {
    const emptyTicks = [90, 95, 100, 105, 110];
    const yEmpty = (v) => padT + plotH - ((v - 90) / 20) * plotH;
    container.innerHTML = `
      <svg data-chart-empty="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
        ${emptyTicks
          .map(
            (v) => `
          <line x1="${padL}" y1="${yEmpty(v).toFixed(1)}" x2="${width - padR}" y2="${yEmpty(v).toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
          <text x="${padL - 8}" y="${(yEmpty(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">${formatNumberEU(v, 0)}</text>
        `
          )
          .join('')}
        <line x1="${padL}" y1="${yEmpty(100).toFixed(1)}" x2="${width - padR}" y2="${yEmpty(100).toFixed(1)}" stroke="var(--ag-text-muted)" stroke-dasharray="4 4" stroke-opacity="0.45" stroke-width="1"/>
        <text x="${padL}" y="${height - 6}" text-anchor="start" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">01/01/2027</text>
        <text x="${(padL + plotW / 2).toFixed(1)}" y="${(padT + plotH / 2 - 14).toFixed(1)}" text-anchor="middle" font-size="12" fill="var(--ag-text-muted)">
          Gráfica en blanco hasta el 01/01/2027 (cartera e índices sin datos previos)
        </text>
      </svg>
    `;
    return;
  }

  if (!activeSeries.length) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">Activa al menos un indicador para visualizar la evolución desde el 01/01/2027.</div>`;
    return;
  }

  let minVal = 98;
  let maxVal = 102;
  points.forEach((pt) => {
    activeSeries.forEach((s) => {
      const v = Number(pt[s.key]) || 100;
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    });
  });
  const span = Math.max(4, maxVal - minVal);
  const yMin = Math.floor((minVal - span * 0.08) * 10) / 10;
  const yMax = Math.ceil((maxVal + span * 0.08) * 10) / 10;

  const xOf = (idx) => padL + (points.length <= 1 ? 0 : (idx / (points.length - 1)) * plotW);
  const yOf = (val) => padT + plotH - ((val - yMin) / Math.max(0.001, yMax - yMin)) * plotH;

  // Ticks eje Y (5 niveles, tamaño mínimo 12px)
  const yTicks = [];
  for (let i = 0; i <= 4; i++) {
    const v = yMin + ((yMax - yMin) * i) / 4;
    yTicks.push({ v, y: yOf(v) });
  }

  // Ticks eje X
  const xTickCount = width < 480 ? 4 : 6;
  const xTicks = [];
  for (let i = 0; i < xTickCount; i++) {
    const idx = Math.round((i * (points.length - 1)) / Math.max(1, xTickCount - 1));
    xTicks.push({ idx, x: xOf(idx), label: formatDateEU(points[idx].date).slice(0, 8) + points[idx].date.slice(2, 4) });
  }

  const pathsSvg = activeSeries
    .map((s) => {
      const d = points
        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(pt[s.key]).toFixed(1)}`)
        .join(' ');
      const strokeW = s.primary ? 2.6 : 1.75;
      let area = '';
      if (s.primary) {
        const areaD = `${d} L${xOf(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
        area = `<path d="${areaD}" fill="${s.color}" fill-opacity="0.09"></path>`;
      }
      return `${area}<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round"></path>`;
    })
    .join('');

  const y100 = yOf(100);
  const baseline100 =
    y100 >= padT && y100 <= padT + plotH
      ? `<line x1="${padL}" y1="${y100.toFixed(1)}" x2="${width - padR}" y2="${y100.toFixed(1)}" stroke="var(--ag-text-muted)" stroke-dasharray="4 4" stroke-opacity="0.55" stroke-width="1"/>`
      : '';

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
      ${yTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">${formatNumberEU(t.v, 0)}</text>
      `
        )
        .join('')}
      ${baseline100}
      ${pathsSvg}
      ${xTicks
        .map(
          (t, i) => `
        <text x="${t.x.toFixed(1)}" y="${height - 6}" text-anchor="${i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">${formatDateEU(points[t.idx].date)}</text>
      `
        )
        .join('')}
      <line class="ag-crosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-hover-dots"></g>
      <rect class="ag-hit-rect" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-hit-rect');
  const cross = svg.querySelector('.ag-crosshair');
  const dotsG = svg.querySelector('.ag-hover-dots');

  function handleMove(e) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (e.clientX - rect.left) * scaleX - padL;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, plotW)));
    const idx = Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const cx = xOf(idx);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    dotsG.innerHTML = activeSeries
      .map(
        (s) =>
          `<circle cx="${cx.toFixed(1)}" cy="${yOf(pt[s.key]).toFixed(1)}" r="${s.primary ? 4.8 : 3.8}" fill="${s.color}" stroke="var(--ag-surface)" stroke-width="1.8"/>`
      )
      .join('');

    const primaryKey = activeSeries[0]?.key;
    const primaryVal = Number(pt[primaryKey]) || 100;

    const rowsHtml = activeSeries
      .map((s) => {
        const val = Number(pt[s.key]) || 100;
        const retPct = val - 100;
        const diff = s.key !== primaryKey && (primaryKey === 'portfolio' || primaryKey === 'equities') ? primaryVal - val : null;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:4px">
            <span style="display:inline-flex;align-items:center;gap:6px">
              <span style="width:8px;height:8px;border-radius:50%;background:${s.color};display:inline-block"></span>
              <span>${s.label}</span>
            </span>
            <span class="tabular-nums" style="font-weight:600">
              ${formatNumberEU(val, 2)} <span style="color:${retPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">(${formatPctEU(retPct, 2, false, true)})</span>
              ${diff !== null ? `<span style="color:var(--ag-text-muted);font-weight:400;margin-left:3px">[α ${formatPctEU(diff, 1, false, true)}]</span>` : ''}
            </span>
          </div>
        `;
      })
      .join('');

    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:4px;display:flex;justify-content:space-between;gap:10px">
        <span>Fecha: ${formatDateEU(pt.date)}</span>
        <span style="color:var(--ag-text-muted)">Base 100 (01/01/2027+)</span>
      </div>
      ${rowsHtml}
    `;
    showTooltip(e.clientX, e.clientY, html, rootShell);
  }

  hit.addEventListener('mousemove', handleMove);
  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
}

/**
 * 2) Gráfico Underwater de Máximo Drawdown (Mi Cartera vs S&P 500)
 */
export function mountDrawdownChart(container, ddPortfolio, ddSp500, rootShell) {
  if (!container) return;
  const cPort = ddPortfolio?.curve || [];
  const cSp = ddSp500?.curve || [];
  if (!cPort.length) {
    container.innerHTML = '';
    return;
  }

  const width = Math.max(300, container.clientWidth || 560);
  const height = 185;
  const padL = 48;
  const padR = 14;
  const padT = 12;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let minDd = -2;
  cPort.forEach((p) => { if (p.drawdownPct < minDd) minDd = p.drawdownPct; });
  cSp.forEach((p) => { if (p.drawdownPct < minDd) minDd = p.drawdownPct; });
  const yMin = Math.floor(minDd * 1.15);
  const yMax = 0.5;

  const xOf = (idx) => padL + (cPort.length <= 1 ? 0 : (idx / (cPort.length - 1)) * plotW);
  const yOf = (val) => padT + plotH - ((val - yMin) / Math.max(0.01, yMax - yMin)) * plotH;

  const yTicks = [0, yMin / 2, yMin].map((v) => ({ v, y: yOf(v) }));

  const pathPort = cPort.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.drawdownPct).toFixed(1)}`).join(' ');
  const areaPort = `${pathPort} L${xOf(cPort.length - 1).toFixed(1)},${yOf(0).toFixed(1)} L${xOf(0).toFixed(1)},${yOf(0).toFixed(1)} Z`;
  const pathSp = cSp.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.drawdownPct).toFixed(1)}`).join(' ');

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none">
      ${yTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">${formatPctEU(t.v, 1)}</text>
      `
        )
        .join('')}
      <path d="${areaPort}" fill="#2b8ff3" fill-opacity="0.14"></path>
      <path d="${pathSp}" fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="4 3"></path>
      <path d="${pathPort}" fill="none" stroke="#2b8ff3" stroke-width="2.2"></path>
      <text x="${padL}" y="${height - 5}" font-size="12" fill="var(--ag-text-muted)">${formatDateEU(cPort[0].date)}</text>
      <text x="${width - padR}" y="${height - 5}" text-anchor="end" font-size="12" fill="var(--ag-text-muted)">${formatDateEU(cPort[cPort.length - 1].date)}</text>
      <line class="ag-dd-cross" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-dd-dots"></g>
      <rect class="ag-dd-hit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-dd-hit');
  const cross = svg.querySelector('.ag-dd-cross');
  const dots = svg.querySelector('.ag-dd-dots');

  hit.addEventListener('mousemove', (e) => {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (e.clientX - rect.left) * scaleX - padL;
    const idx = Math.round(Math.max(0, Math.min(1, relX / Math.max(1, plotW))) * (cPort.length - 1));
    const pPt = cPort[idx];
    const sPt = cSp[idx] || { drawdownPct: 0 };
    if (!pPt) return;

    const cx = xOf(idx);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    dots.innerHTML = `
      <circle cx="${cx.toFixed(1)}" cy="${yOf(pPt.drawdownPct).toFixed(1)}" r="4.2" fill="#2b8ff3" stroke="var(--ag-surface)" stroke-width="1.6"/>
      <circle cx="${cx.toFixed(1)}" cy="${yOf(sPt.drawdownPct).toFixed(1)}" r="3.6" fill="#f59e0b" stroke="var(--ag-surface)" stroke-width="1.6"/>
    `;

    const spread = pPt.drawdownPct - sPt.drawdownPct;
    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:5px">
        Caída desde máximos · ${formatDateEU(pPt.date)}
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px">
        <span><span style="color:#2b8ff3">●</span> Mi Cartera:</span>
        <strong class="tabular-nums" style="color:var(--ag-negative)">${formatPctEU(pPt.drawdownPct, 2)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px">
        <span><span style="color:#f59e0b">●</span> S&amp;P 500:</span>
        <strong class="tabular-nums">${formatPctEU(sPt.drawdownPct, 2)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px;margin-top:4px;padding-top:4px;border-top:1px solid var(--ag-border);color:var(--ag-text-secondary)">
        <span>Diferencial defensivo:</span>
        <strong class="tabular-nums" style="color:${spread >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">${formatPctEU(spread, 2, false, true)}</strong>
      </div>
    `;
    showTooltip(e.clientX, e.clientY, html, rootShell);
  });

  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dots.innerHTML = '';
    hideTooltip();
  });
}

/**
 * 3) Gráfico de Barras Mensuales Apiladas de Rentas Netas (Opciones Netas tras 21% IRPF + Dividendos Netos In Portfolio=Yes)
 */
export function mountMonthlyIncomeChart(container, monthly = [], displayCurrency = 'EUR', rootShell) {
  if (!container) return;
  if (!monthly.length) {
    container.innerHTML = `<div class="flex items-center justify-center text-center text-xs" style="height:165px;color:var(--ag-text-muted)">Sin rentas netas registradas en la ventana temporal seleccionada.</div>`;
    return;
  }

  const width = Math.max(280, container.clientWidth || 500);
  const height = 165;
  const padL = 52;
  const padR = 12;
  const padT = 12;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let maxTotal = 10;
  monthly.forEach((m) => {
    const tot = Math.max(0, m.optNetDisplay) + Math.max(0, m.divNetDisplay);
    if (tot > maxTotal) maxTotal = tot;
  });
  const yMax = maxTotal * 1.15;
  const yOf = (v) => padT + plotH - (Math.max(0, v) / yMax) * plotH;

  const slotW = plotW / monthly.length;
  const barW = Math.min(44, Math.max(14, slotW * 0.58));

  const barsSvg = monthly
    .map((m, idx) => {
      const cx = padL + slotW * idx + slotW / 2;
      const x = cx - barW / 2;
      const optV = Math.max(0, m.optNetDisplay);
      const divV = Math.max(0, m.divNetDisplay);
      const optH = (optV / yMax) * plotH;
      const divH = (divV / yMax) * plotH;
      const yOpt = padT + plotH - optH;
      const yDiv = yOpt - divH;

      const tipHtml = escapeAttr(`
        <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:4px">
          Rentas Netas · ${formatMonthLabelEU(m.ym)}
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px">
          <span>Opciones Bruto:</span>
          <span class="tabular-nums">${formatCurrencyEU(m.optGrossDisplay, displayCurrency)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;color:var(--ag-text-secondary)">
          <span>IRPF Opciones (${formatPctEU(m.optEffRate || 0, 2, true)} ef.):</span>
          <span class="tabular-nums">-${formatCurrencyEU(m.optTaxDisplay ?? Math.max(0, m.optGrossDisplay - m.optNetDisplay), displayCurrency)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span><span style="color:#2b8ff3">●</span> Opciones NETO:</span>
          <strong class="tabular-nums">${formatCurrencyEU(m.optNetDisplay, displayCurrency)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span><span style="color:#22c58b">●</span> Dividendos NETO:</span>
          <strong class="tabular-nums">${formatCurrencyEU(m.divNetDisplay, displayCurrency)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border)">
          <span>Total Mes Neto:</span>
          <strong class="tabular-nums" style="color:var(--ag-positive)">${formatCurrencyEU(m.totalNetDisplay, displayCurrency)}</strong>
        </div>
      `);

      return `
        <g data-tooltip-html="${tipHtml}" style="cursor:pointer">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent"/>
          <rect x="${x.toFixed(1)}" y="${yOpt.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, optH).toFixed(1)}" rx="2" fill="#2b8ff3"/>
          <rect x="${x.toFixed(1)}" y="${yDiv.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, divH).toFixed(1)}" rx="2" fill="#22c58b"/>
          <text x="${cx.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="12" fill="var(--ag-text-muted)">${formatMonthLabelEU(m.ym)}</text>
        </g>
      `;
    })
    .join('');

  const yTicks = [0, yMax / 2, yMax];

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="w-full block select-none">
      ${yTicks
        .map(
          (v) => `
        <line x1="${padL}" y1="${yOf(v).toFixed(1)}" x2="${width - padR}" y2="${yOf(v).toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 6}" y="${(yOf(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">${formatNumberEU(v, 0)}</text>
      `
        )
        .join('')}
      ${barsSvg}
    </svg>
  `;
}

/**
 * 4) Renderizador HTML para la Barra Horizontal Unificada a Ancho Completo (con tooltips ricos)
 */
export function renderUnifiedDistributionHtml(items = [], totalNetWorthDisplay = 0, displayCurrency = 'EUR') {
  const filteredTotal = items.reduce((s, it) => s + Math.max(0, it.valueDisplay), 0);
  if (!items.length || filteredTotal <= 0) {
    return `<div class="py-6 text-center text-xs" style="color:var(--ag-text-muted)">Selecciona al menos un subconcepto en el desplegable para visualizar la distribución.</div>`;
  }

  const segmentsHtml = items
    .map((it, idx) => {
      const color = it.color || DISTRIBUTION_PALETTE[idx % DISTRIBUTION_PALETTE.length];
      const shareSelectedPct = (it.valueDisplay / filteredTotal) * 100;
      const tip = escapeAttr(`
        <div style="font-weight:600;margin-bottom:4px;border-bottom:1px solid var(--ag-border);padding-bottom:3px">${it.label}</div>
        <div style="display:flex;justify-content:space-between;gap:14px">
          <span>Valor:</span>
          <strong class="tabular-nums">${formatCurrencyEU(it.valueDisplay, displayCurrency)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
          <span>Peso s/ selección:</span>
          <strong class="tabular-nums">${formatPctEU(shareSelectedPct, 2)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px;color:var(--ag-text-secondary)">
          <span>Peso s/ Patrimonio Total:</span>
          <span class="tabular-nums">${formatPctEU(it.pct, 2)}</span>
        </div>
      `);
      const showInlineLabel = shareSelectedPct >= 9;
      return `
        <div class="ag-dist-segment" style="width:${shareSelectedPct.toFixed(3)}%;background-color:${color}" data-tooltip-html="${tip}">
          ${showInlineLabel ? `<span class="truncate">${it.shortLabel || it.label} · ${formatPctEU(shareSelectedPct, 1)}</span>` : ''}
        </div>
      `;
    })
    .join('');

  const legendHtml = items
    .map((it, idx) => {
      const color = it.color || DISTRIBUTION_PALETTE[idx % DISTRIBUTION_PALETTE.length];
      const shareSelectedPct = (it.valueDisplay / filteredTotal) * 100;
      const tip = escapeAttr(`
        <div style="font-weight:600">${it.label}</div>
        <div class="tabular-nums" style="margin-top:3px">${formatCurrencyEU(it.valueDisplay, displayCurrency)} (${formatPctEU(it.pct, 2)} del patrimonio)</div>
      `);
      return `
        <div class="flex items-center justify-between gap-3 px-3 py-2 rounded-lg" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)" data-tooltip-html="${tip}">
          <div class="flex items-center gap-2 min-w-0">
            <span style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0"></span>
            <span class="text-xs font-medium truncate">${it.shortLabel || it.label}</span>
          </div>
          <div class="text-xs tabular-nums whitespace-nowrap">
            <span class="font-semibold">${formatCurrencyEU(it.valueDisplay, displayCurrency)}</span>
            <span style="color:var(--ag-text-muted);margin-left:4px">(${formatPctEU(shareSelectedPct, 1)})</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div>
      <div class="ag-dist-bar-track">${segmentsHtml}</div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs" style="color:var(--ag-text-muted)">
        <span>Subconjunto visualizado: <strong style="color:var(--ag-text)" class="tabular-nums">${formatCurrencyEU(filteredTotal, displayCurrency)}</strong></span>
        <span>Cobertura sobre Patrimonio Neto: <strong style="color:var(--ag-text)" class="tabular-nums">${formatPctEU(totalNetWorthDisplay > 0 ? (filteredTotal / totalNetWorthDisplay) * 100 : 0, 1)}</strong></span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
        ${legendHtml}
      </div>
    </div>
  `;
}

/**
 * 5) Gráfico de Evolución de Capital en Riesgo en Opciones (% sobre Patrimonio Neto Total)
 * Muestra media ponderada por días (Semanal / Mensual) o serie Diaria exacta + línea opcional de pico máximo.
 */
export function mountOptionsRiskChart(container, riskSeries, { showPeak = true } = {}, rootShell) {
  if (!container) return;
  const points = riskSeries?.points || [];
  const summary = riskSeries?.summary || {};
  const cur = riskSeries?.displayCurrency || 'EUR';
  const gran = riskSeries?.granularity || 'WEEKLY';
  const baseMode = riskSeries?.baseMode === 'LIQUIDITY' ? 'LIQUIDITY' : 'PORTFOLIO';
  const isLiqBase = baseMode === 'LIQUIDITY';
  const isAggregated = gran !== 'DAILY';
  const renderPeak = Boolean(showPeak && isAggregated);

  if (!points.length) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">Sube tu plantilla Excel "Tracker Options" con operaciones fechadas para visualizar la evolución del capital en riesgo.</div>`;
    return;
  }

  if ((riskSeries?.denomEur || 0) <= 0) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">${
      isLiqBase
        ? 'No hay saldo de Liquidez registrado (> 0) para calcular el porcentaje de capital en riesgo sobre liquidez.'
        : 'Sin patrimonio neto positivo registrado para calcular porcentajes sobre cartera.'
    }</div>`;
    return;
  }

  const width = Math.max(300, container.clientWidth || 760);
  const height = 270;
  const padL = 58;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let maxPct = isLiqBase ? 105 : 10;
  points.forEach((pt) => {
    const v = renderPeak ? Math.max(pt.avgPct, pt.peakPct) : pt.avgPct;
    if (v > maxPct) maxPct = v;
  });
  const stepY = maxPct <= 25 ? 5 : maxPct <= 60 ? 10 : maxPct <= 140 ? 20 : maxPct <= 300 ? 50 : 100;
  const yMax = Math.max(stepY, Math.ceil((maxPct * 1.12) / stepY) * stepY);
  const yMin = 0;

  const xOf = (idx) => padL + (points.length <= 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
  const yOf = (val) => padT + plotH - ((Math.max(yMin, val) - yMin) / Math.max(0.01, yMax - yMin)) * plotH;

  const yTicks = [];
  for (let i = 0; i <= 4; i++) {
    const v = (yMax * i) / 4;
    yTicks.push({ v, y: yOf(v) });
  }

  const xTickCount = Math.min(points.length, width < 480 ? 4 : 6);
  const xTicks = [];
  const usedIdx = new Set();
  for (let i = 0; i < xTickCount; i++) {
    const idx = xTickCount <= 1 ? 0 : Math.round((i * (points.length - 1)) / (xTickCount - 1));
    if (usedIdx.has(idx)) continue;
    usedIdx.add(idx);
    const pt = points[idx];
    const lbl = gran === 'MONTHLY'
      ? formatMonthLabelEU(pt.key)
      : formatDateEU(pt.startDate);
    xTicks.push({ idx, x: xOf(idx), label: lbl });
  }

  const primaryColor = isLiqBase ? '#17b8c8' : '#f59e0b';
  const avgPath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(pt.avgPct).toFixed(1)}`)
    .join(' ');
  const avgArea = points.length > 1
    ? `${avgPath} L${xOf(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
    : '';
  const peakPath = renderPeak
    ? points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(pt.peakPct).toFixed(1)}`).join(' ')
    : '';

  const meanPct = Number(summary.avgPct) || 0;
  const meanY = yOf(meanPct);
  const meanLineSvg =
    meanPct > 0 && meanY >= padT && meanY <= padT + plotH
      ? `
        <line x1="${padL}" y1="${meanY.toFixed(1)}" x2="${width - padR}" y2="${meanY.toFixed(1)}" stroke="#2b8ff3" stroke-dasharray="5 4" stroke-opacity="0.72" stroke-width="1.3"/>
        <text x="${width - padR - 4}" y="${Math.max(padT + 11, meanY - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="#2b8ff3" class="tabular-nums">Media hist.: ${formatPctEU(meanPct, 1)}</text>
      `
      : '';

  // Línea de referencia 100 % Liquidez (límite Cash-Secured vs uso de margen)
  const y100 = yOf(100);
  const cashSecuredLineSvg =
    isLiqBase && y100 >= padT && y100 <= padT + plotH
      ? `
        <line x1="${padL}" y1="${y100.toFixed(1)}" x2="${width - padR}" y2="${y100.toFixed(1)}" stroke="#22c58b" stroke-dasharray="6 4" stroke-opacity="0.82" stroke-width="1.4"/>
        <text x="${padL + 6}" y="${Math.max(padT + 11, y100 - 5).toFixed(1)}" text-anchor="start" font-size="11" fill="#22c58b" class="tabular-nums">100 % Liquidez (Cash-Secured)</text>
      `
      : '';

  const singleDotSvg =
    points.length === 1
      ? `<circle cx="${xOf(0).toFixed(1)}" cy="${yOf(points[0].avgPct).toFixed(1)}" r="5" fill="${primaryColor}" stroke="var(--ag-surface)" stroke-width="2"/>`
      : '';

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
      ${yTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${formatPctEU(t.v, 0)}</text>
      `
        )
        .join('')}
      ${cashSecuredLineSvg}
      ${meanLineSvg}
      ${avgArea ? `<path d="${avgArea}" fill="${primaryColor}" fill-opacity="0.14"></path>` : ''}
      ${renderPeak && points.length > 1 ? `<path d="${peakPath}" fill="none" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.88"></path>` : ''}
      ${points.length > 1 ? `<path d="${avgPath}" fill="none" stroke="${primaryColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>` : singleDotSvg}
      ${xTicks
        .map(
          (t, i) => `
        <text x="${t.x.toFixed(1)}" y="${height - 6}" text-anchor="${i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      <line class="ag-optrisk-cross" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-optrisk-dots"></g>
      <rect class="ag-optrisk-hit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-optrisk-hit');
  const cross = svg.querySelector('.ag-optrisk-cross');
  const dotsG = svg.querySelector('.ag-optrisk-dots');

  function updateHover(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (clientX - rect.left) * scaleX - padL;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, plotW)));
    const idx = points.length <= 1 ? 0 : Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const cx = xOf(idx);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    dotsG.innerHTML = `
      <circle cx="${cx.toFixed(1)}" cy="${yOf(pt.avgPct).toFixed(1)}" r="4.8" fill="${primaryColor}" stroke="var(--ag-surface)" stroke-width="1.8"/>
      ${renderPeak ? `<circle cx="${cx.toFixed(1)}" cy="${yOf(pt.peakPct).toFixed(1)}" r="3.6" fill="#ef4444" stroke="var(--ag-surface)" stroke-width="1.5"/>` : ''}
    `;

    const periodTitle =
      gran === 'DAILY'
        ? `Día ${formatDateEU(pt.startDate)}`
        : gran === 'MONTHLY'
        ? `${formatMonthLabelEU(pt.key)} (${pt.daysCount} d)`
        : `${pt.label} · ${formatDateEU(pt.startDate)} – ${formatDateEU(pt.endDate)} (${pt.daysCount} d)`;

    const tickersText = pt.tickers.length
      ? `${pt.tickers.slice(0, 6).join(', ')}${pt.tickers.length > 6 ? ` +${pt.tickers.length - 6}` : ''}`
      : 'Sin exposición abierta';

    const baseShort = isLiqBase ? 's/ Liquidez' : 's/ Cartera';
    const altLine = isLiqBase
      ? `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px"><span>Equiv. % s/ Cartera total:</span><strong class="tabular-nums">${formatPctEU(pt.avgPctPortfolio, 1)}${isAggregated ? ` (pico ${formatPctEU(pt.peakPctPortfolio, 1)})` : ''}</strong></div>`
      : `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px"><span>Equiv. % s/ Liquidez:</span><strong class="tabular-nums" style="color:${pt.avgPctLiquidity > 100 ? 'var(--ag-amber)' : 'var(--ag-positive)'}">${riskSeries.liquidityEur > 0 ? `${formatPctEU(pt.avgPctLiquidity, 1)}${isAggregated ? ` (pico ${formatPctEU(pt.peakPctLiquidity, 1)})` : ''}` : 'Sin liquidez'}</strong></div>`;

    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:5px">
        ${periodTitle}
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px">
        <span><span style="color:${primaryColor}">●</span> ${isAggregated ? `Media ${baseShort}:` : `Riesgo ${baseShort}:`}</span>
        <strong class="tabular-nums">${formatPctEU(pt.avgPct, 1)} <span style="font-weight:500;color:var(--ag-text-secondary)">(${formatCurrencyEU(pt.avgDisplay, cur)})</span></strong>
      </div>
      ${
        isAggregated
          ? `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px">
              <span><span style="color:#ef4444">●</span> Pico máx. (${formatDateEU(pt.peakDate)}):</span>
              <strong class="tabular-nums" style="color:var(--ag-negative)">${formatPctEU(pt.peakPct, 1)} <span style="font-weight:500">(${formatCurrencyEU(pt.peakDisplay, cur)})</span></strong>
            </div>`
          : ''
      }
      <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px;color:var(--ag-text-secondary)">
        ${altLine}
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span>Total (Col. Z):</span>
          <span class="tabular-nums">${formatCurrencyEU(pt.avgTotalDisplay, cur)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:1px">
          <span>Excl. Covered Calls (Col. AA):</span>
          <span class="tabular-nums">${formatCurrencyEU(pt.avgExclCcDisplay, cur)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span>Oper. activas:</span>
          <span class="tabular-nums">${isAggregated ? `${formatNumberEU(pt.avgOpenCount, 1)} med. / ${pt.maxOpenCount} máx.` : `${pt.maxOpenCount}`}</span>
        </div>
        <div style="margin-top:3px;color:var(--ag-text-muted)">Subyacentes: ${tickersText}</div>
      </div>
    `;
    showTooltip(clientX, clientY, html, rootShell);
  }

  hit.addEventListener('mousemove', (e) => updateHover(e.clientX, e.clientY));
  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
  hit.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener('touchend', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
}

/**
 * 6) Gráfico de Evolución de la Cartera por Montante Total (sin ponderar, desde 01/01/2027)
 * Marca saltos significativos y muestra en el tooltip cantidad, % variado y comentarios de entradas de efectivo.
 */
export function mountWealthEvolutionChart(container, wealthSeries = {}, rootShell) {
  if (!container) return;
  const points = wealthSeries?.points || [];
  const cur = wealthSeries?.displayCurrency || 'EUR';

  const width = Math.max(300, container.clientWidth || 760);
  const height = 270;
  const padL = width < 480 ? 64 : 84;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const formatYAxisVal = (v) => {
    if (width < 480 && Math.abs(v) >= 1000) {
      const sym = cur === 'USD' ? '$' : '€';
      return `${formatNumberEU(v / 1000, 0)}k ${sym}`;
    }
    return formatCurrencyEU(v, cur, 0);
  };

  if (!points.length) {
    const emptyTicks = [0, 0.25, 0.5, 0.75, 1];
    container.innerHTML = `
      <svg data-chart-empty="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
        ${emptyTicks
          .map((t) => {
            const y = padT + plotH - t * plotH;
            return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>`;
          })
          .join('')}
        <text x="${padL}" y="${height - 6}" text-anchor="start" font-size="12" fill="var(--ag-text-muted)" class="tabular-nums">01/01/2027</text>
        <text x="${(padL + plotW / 2).toFixed(1)}" y="${(padT + plotH / 2 - 4).toFixed(1)}" text-anchor="middle" font-size="12" fill="var(--ag-text-muted)">
          Gráfica en blanco hasta el 01/01/2027 (montante total sin datos previos)
        </text>
      </svg>
    `;
    return;
  }

  let minVal = points[0].totalDisplay;
  let maxVal = points[0].totalDisplay;
  points.forEach((pt) => {
    if (pt.totalDisplay < minVal) minVal = pt.totalDisplay;
    if (pt.totalDisplay > maxVal) maxVal = pt.totalDisplay;
  });

  const baseSpan = Math.max(maxVal * 0.04, maxVal - minVal, 1000);
  const yMin = Math.max(0, minVal - baseSpan * 0.14);
  const yMax = maxVal + baseSpan * 0.14;

  const xOf = (idx) => padL + (points.length <= 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
  const yOf = (val) => padT + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const yTicks = [];
  for (let i = 0; i <= 4; i++) {
    const v = yMin + ((yMax - yMin) * i) / 4;
    yTicks.push({ v, y: yOf(v) });
  }

  const xTickCount = Math.min(points.length, width < 480 ? 4 : 6);
  const xTicks = [];
  const usedIdx = new Set();
  for (let i = 0; i < xTickCount; i++) {
    const idx = xTickCount <= 1 ? 0 : Math.round((i * (points.length - 1)) / (xTickCount - 1));
    if (usedIdx.has(idx)) continue;
    usedIdx.add(idx);
    xTicks.push({ idx, x: xOf(idx), label: formatDateEU(points[idx].date) });
  }

  const lineColor = '#17b8c8';
  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(pt.totalDisplay).toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L${xOf(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const singleDotSvg =
    points.length === 1
      ? `<circle cx="${xOf(0).toFixed(1)}" cy="${yOf(points[0].totalDisplay).toFixed(1)}" r="5" fill="${lineColor}" stroke="var(--ag-surface)" stroke-width="2"/>`
      : '';

  const jumpMarkersSvg = points
    .map((pt, idx) => {
      if (!pt.isSignificantJump) return '';
      const cx = xOf(idx).toFixed(1);
      const cy = yOf(pt.totalDisplay).toFixed(1);
      const isPos = pt.deltaEur >= 0;
      const fill = isPos ? '#22c58b' : '#ef4444';
      const ring = pt.hasComment
        ? `<circle cx="${cx}" cy="${cy}" r="7.2" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-opacity="0.9"/>`
        : '';
      return `${ring}<circle cx="${cx}" cy="${cy}" r="4.2" fill="${fill}" stroke="var(--ag-surface)" stroke-width="1.5"/>`;
    })
    .join('');

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
      ${yTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${formatYAxisVal(t.v)}</text>
      `
        )
        .join('')}
      ${areaPath ? `<path d="${areaPath}" fill="${lineColor}" fill-opacity="0.11"></path>` : ''}
      ${points.length > 1 ? `<path d="${linePath}" fill="none" stroke="${lineColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>` : singleDotSvg}
      ${jumpMarkersSvg}
      ${xTicks
        .map(
          (t, i) => `
        <text x="${t.x.toFixed(1)}" y="${height - 6}" text-anchor="${i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      <line class="ag-wealth-cross" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-wealth-dots"></g>
      <rect class="ag-wealth-hit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-wealth-hit');
  const cross = svg.querySelector('.ag-wealth-cross');
  const dotsG = svg.querySelector('.ag-wealth-dots');

  function updateHover(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (clientX - rect.left) * scaleX - padL;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, plotW)));
    const idx = points.length <= 1 ? 0 : Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const prev = idx > 0 ? points[idx - 1] : null;
    const cx = xOf(idx);
    const cy = yOf(pt.totalDisplay);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    const dotFill = pt.isSignificantJump ? (pt.deltaEur >= 0 ? '#22c58b' : '#ef4444') : lineColor;
    dotsG.innerHTML = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.4" fill="${dotFill}" stroke="var(--ag-surface)" stroke-width="2"/>`;

    const deltaColor = pt.deltaDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
    const cumColor = pt.cumDeltaDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';

    const eventsHtml =
      pt.events && pt.events.length
        ? `
        <div style="margin-top:6px;padding:6px 8px;border-radius:6px;background:var(--ag-surface-2);border:1px solid var(--ag-border)">
          <div style="font-size:11px;font-weight:600;color:var(--ag-amber);margin-bottom:3px">
            Movimientos y comentarios (${pt.events.length})
          </div>
          ${pt.events
            .map((ev) => {
              const typeLabel =
                ev.type === 'CASH_IN'
                  ? 'Entrada de efectivo'
                  : ev.type === 'CASH_OUT'
                  ? 'Salida de efectivo'
                  : escapeAttr(ev.source || 'Registro');
              const hasDelta = Math.abs(Number(ev.deltaDisplay) || 0) > 0.01;
              const evColor = (Number(ev.deltaDisplay) || 0) >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
              const commentSafe = ev.comment ? escapeAttr(ev.comment) : '';
              return `
                <div style="font-size:11px;margin-top:3px;line-height:1.35">
                  <div style="display:flex;justify-content:space-between;gap:10px">
                    <span style="color:var(--ag-text-secondary);font-weight:600">${typeLabel}</span>
                    ${hasDelta ? `<strong class="tabular-nums" style="color:${evColor}">${formatCurrencyEU(ev.deltaDisplay, cur, 2, true)}</strong>` : ''}
                  </div>
                  ${commentSafe ? `<div style="margin-top:2px;color:var(--ag-text)">“${commentSafe}”</div>` : ''}
                </div>
              `;
            })
            .join('')}
        </div>
      `
        : '';

    const jumpBadge = pt.isSignificantJump
      ? `<span style="font-size:10.5px;padding:1px 6px;border-radius:999px;background:${pt.deltaEur >= 0 ? 'var(--ag-positive-soft)' : 'var(--ag-negative-soft)'};color:${deltaColor};font-weight:600">${pt.hasComment ? 'Salto · Comentario' : 'Salto significativo'}</span>`
      : '';

    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:5px;display:flex;align-items:center;justify-content:space-between;gap:10px">
        <span>Fecha: ${formatDateEU(pt.date)}</span>
        ${jumpBadge}
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px">
        <span><span style="color:${lineColor}">●</span> Montante Total:</span>
        <strong class="tabular-nums">${formatCurrencyEU(pt.totalDisplay, cur)}</strong>
      </div>
      ${
        prev
          ? `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px">
              <span>Variación (${formatDateEU(prev.date)} →):</span>
              <strong class="tabular-nums" style="color:${deltaColor}">${formatCurrencyEU(pt.deltaDisplay, cur, 2, true)} (${formatPctEU(pt.deltaPct, 2, false, true)})</strong>
            </div>
            <div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px;font-size:11px;color:var(--ag-text-secondary)">
              <span>Acumulado desde ${formatDateEU(points[0].date)}:</span>
              <span class="tabular-nums" style="color:${cumColor}">${formatCurrencyEU(pt.cumDeltaDisplay, cur, 2, true)} (${formatPctEU(pt.cumDeltaPct, 2, false, true)})</span>
            </div>`
          : `<div style="margin-top:3px;font-size:11px;color:var(--ag-text-muted)">Inicio de serie (01/01/2027+)</div>`
      }
      ${eventsHtml}
    `;
    showTooltip(clientX, clientY, html, rootShell);
  }

  hit.addEventListener('mousemove', (e) => updateHover(e.clientX, e.clientY));
  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
  hit.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener('touchend', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
}

/**
 * 7) Gráfico Histórico de Cotización Bitcoin (BTC/USD y BTC/EUR)
 * Soporta vista individual (USD o EUR) o comparativa simultánea (Ambos), escala lineal/logarítmica,
 * línea opcional de precio medio de compra y marcadores de operaciones fechadas.
 */
export function mountBitcoinHistoryChart(container, payload, options = {}, rootShell) {
  if (!container) return;
  const points = Array.isArray(payload?.points) ? payload.points : [];
  if (points.length < 2) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">Sin datos históricos disponibles para el rango seleccionado.</div>`;
    return;
  }

  const pair = options.pair === 'USD' || options.pair === 'EUR' ? options.pair : 'BOTH';
  const logScale = Boolean(options.logScale);
  const showAvgBuy = Boolean(options.showAvgBuy);
  const intraday = Boolean(payload?.intraday);
  const showUsd = pair === 'BOTH' || pair === 'USD';
  const showEur = pair === 'BOTH' || pair === 'EUR';

  const USD_COLOR = '#f59e0b';
  const EUR_COLOR = '#2b8ff3';

  const width = Math.max(300, container.clientWidth || 760);
  const height = 300;
  const padL = width < 480 ? 58 : 78;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let minVal = Infinity;
  let maxVal = -Infinity;
  points.forEach((pt) => {
    if (showUsd && Number.isFinite(pt.usd) && pt.usd > 0) {
      if (pt.usd < minVal) minVal = pt.usd;
      if (pt.usd > maxVal) maxVal = pt.usd;
    }
    if (showEur && Number.isFinite(pt.eur) && pt.eur > 0) {
      if (pt.eur < minVal) minVal = pt.eur;
      if (pt.eur > maxVal) maxVal = pt.eur;
    }
  });

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal <= 0) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">Sin cotizaciones válidas para el par seleccionado.</div>`;
    return;
  }

  const avgRefVal =
    showAvgBuy
      ? pair === 'USD'
        ? Number(options.avgBuyUsd) || 0
        : Number(options.avgBuyEur) || 0
      : 0;
  const avgRefCur = pair === 'USD' ? 'USD' : 'EUR';

  // Transformación lineal o logarítmica para el eje Y
  const safeMin = Math.max(0.01, minVal);
  const toScale = (v) => (logScale ? Math.log10(Math.max(0.01, v)) : v);
  const fromScale = (s) => (logScale ? Math.pow(10, s) : s);

  const sMinRaw = toScale(safeMin);
  const sMaxRaw = toScale(maxVal);
  const sSpan = Math.max(logScale ? 0.08 : Math.max(maxVal * 0.04, 100), sMaxRaw - sMinRaw);
  const yScaleMin = logScale ? sMinRaw - sSpan * 0.08 : Math.max(0, sMinRaw - sSpan * 0.08);
  const yScaleMax = sMaxRaw + sSpan * 0.08;

  const xOf = (idx) => padL + (points.length <= 1 ? 0 : (idx / (points.length - 1)) * plotW);
  const yOf = (val) => {
    const s = toScale(val);
    return padT + plotH - ((s - yScaleMin) / Math.max(1e-6, yScaleMax - yScaleMin)) * plotH;
  };

  const formatYAxis = (val) => {
    const sym = pair === 'USD' ? ' $' : pair === 'EUR' ? ' €' : '';
    if (width < 480 && val >= 1000) {
      const dec = val < 10000 ? 1 : 0;
      return `${formatNumberEU(val / 1000, dec)}k${sym}`;
    }
    const dec = val < 100 ? 1 : 0;
    return `${formatNumberEU(val, dec)}${sym}`;
  };

  const yTicks = [];
  for (let i = 0; i <= 4; i++) {
    const s = yScaleMin + ((yScaleMax - yScaleMin) * i) / 4;
    const v = fromScale(s);
    yTicks.push({ v, y: padT + plotH - (i / 4) * plotH });
  }

  const xTickCount = Math.min(points.length, width < 480 ? 4 : 6);
  const xTicks = [];
  const usedX = new Set();
  for (let i = 0; i < xTickCount; i++) {
    const idx = xTickCount <= 1 ? 0 : Math.round((i * (points.length - 1)) / (xTickCount - 1));
    if (usedX.has(idx)) continue;
    usedX.add(idx);
    const pt = points[idx];
    const lbl =
      payload.range === 'MAX' || payload.range === '5Y'
        ? formatMonthLabelEU(pt.date.slice(0, 7))
        : formatDateEU(pt.date);
    xTicks.push({ idx, x: xOf(idx), label: lbl });
  }

  const buildPath = (key) => {
    let d = '';
    let firstValidIdx = -1;
    let lastValidIdx = -1;
    for (let i = 0; i < points.length; i++) {
      const v = points[i][key];
      if (!Number.isFinite(v) || v <= 0) continue;
      const cmd = firstValidIdx === -1 ? 'M' : 'L';
      d += `${d ? ' ' : ''}${cmd}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`;
      if (firstValidIdx === -1) firstValidIdx = i;
      lastValidIdx = i;
    }
    const area =
      firstValidIdx >= 0 && lastValidIdx > firstValidIdx
        ? `${d} L${xOf(lastValidIdx).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(firstValidIdx).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
        : '';
    return { d, area };
  };

  const usdSeries = showUsd ? buildPath('usd') : { d: '', area: '' };
  const eurSeries = showEur ? buildPath('eur') : { d: '', area: '' };

  // Línea de referencia de precio medio de compra del usuario (solo si cae dentro del rango visible)
  let avgBuySvg = '';
  if (avgRefVal > 0) {
    const avgY = yOf(avgRefVal);
    if (avgY >= padT + 4 && avgY <= padT + plotH - 4) {
      const avgLabel =
        pair === 'BOTH'
          ? `Precio medio (EUR): ${formatCurrencyEU(avgRefVal, 'EUR', 0)}`
          : `Precio medio: ${formatCurrencyEU(avgRefVal, avgRefCur, 0)}`;
      avgBuySvg = `
        <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${width - padR}" y2="${avgY.toFixed(1)}" stroke="#22c58b" stroke-dasharray="5 4" stroke-opacity="0.82" stroke-width="1.35"/>
        <text x="${width - padR - 4}" y="${Math.max(padT + 11, avgY - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="#22c58b" class="tabular-nums">${avgLabel}</text>
      `;
    }
  }

  // Marcadores opcionales de operaciones BTC fechadas dentro de la ventana visible
  const txsByDate = new Map();
  const txMarkers = [];
  if (Array.isArray(options.transactions) && options.transactions.length) {
    const firstDate = points[0].date;
    const lastDate = points[points.length - 1].date;
    options.transactions.forEach((tx) => {
      if (!tx || tx.pre2027 || !tx.date) return;
      const dStr = String(tx.date).slice(0, 10);
      if (dStr < firstDate || dStr > lastDate) return;
      if (!txsByDate.has(dStr)) txsByDate.set(dStr, []);
      txsByDate.get(dStr).push(tx);
    });
    if (txsByDate.size) {
      const markerKey = pair === 'USD' ? 'usd' : 'eur';
      const seenDates = new Set();
      points.forEach((pt, idx) => {
        if (!txsByDate.has(pt.date) || seenDates.has(pt.date)) return;
        const val = pt[markerKey] || pt.usd || pt.eur;
        if (!Number.isFinite(val) || val <= 0) return;
        seenDates.add(pt.date);
        const dayTxs = txsByDate.get(pt.date);
        const hasSell = dayTxs.some((t) => (t.type || 'BUY').toUpperCase() === 'SELL');
        const hasBuy = dayTxs.some((t) => (t.type || 'BUY').toUpperCase() !== 'SELL');
        const color = hasBuy && !hasSell ? '#22c58b' : !hasBuy && hasSell ? '#ef4444' : '#a855f7';
        txMarkers.push({ x: xOf(idx), y: yOf(val), color });
      });
    }
  }

  const txMarkersSvg = txMarkers
    .map(
      (m) =>
        `<circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="4" fill="${m.color}" stroke="var(--ag-surface)" stroke-width="1.6"/>`
    )
    .join('');

  const firstUsd = points.find((p) => Number.isFinite(p.usd) && p.usd > 0)?.usd || null;
  const firstEur = points.find((p) => Number.isFinite(p.eur) && p.eur > 0)?.eur || null;

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
      ${yTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${formatYAxis(t.v)}</text>
      `
        )
        .join('')}
      ${avgBuySvg}
      ${showUsd && usdSeries.area ? `<path d="${usdSeries.area}" fill="${USD_COLOR}" fill-opacity="${pair === 'BOTH' ? '0.07' : '0.13'}"></path>` : ''}
      ${showEur && eurSeries.area ? `<path d="${eurSeries.area}" fill="${EUR_COLOR}" fill-opacity="${pair === 'BOTH' ? '0.09' : '0.13'}"></path>` : ''}
      ${showUsd && usdSeries.d ? `<path d="${usdSeries.d}" fill="none" stroke="${USD_COLOR}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
      ${showEur && eurSeries.d ? `<path d="${eurSeries.d}" fill="none" stroke="${EUR_COLOR}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
      ${txMarkersSvg}
      ${xTicks
        .map(
          (t, i) => `
        <text x="${t.x.toFixed(1)}" y="${height - 6}" text-anchor="${i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      <line class="ag-btc-cross" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-btc-dots"></g>
      <rect class="ag-btc-hit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-btc-hit');
  const cross = svg.querySelector('.ag-btc-cross');
  const dotsG = svg.querySelector('.ag-btc-dots');

  function formatPointDateLabel(pt) {
    if (!intraday) return formatDateEU(pt.date);
    try {
      return (
        new Intl.DateTimeFormat('es-ES', {
          timeZone: 'Europe/Madrid',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(new Date(pt.ts * 1000)) + ' CET'
      );
    } catch {
      return formatDateEU(pt.date);
    }
  }

  function updateHover(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (clientX - rect.left) * scaleX - padL;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, plotW)));
    const idx = Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const cx = xOf(idx);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    let dotsHtml = '';
    if (showUsd && Number.isFinite(pt.usd) && pt.usd > 0) {
      dotsHtml += `<circle cx="${cx.toFixed(1)}" cy="${yOf(pt.usd).toFixed(1)}" r="4.6" fill="${USD_COLOR}" stroke="var(--ag-surface)" stroke-width="1.8"/>`;
    }
    if (showEur && Number.isFinite(pt.eur) && pt.eur > 0) {
      dotsHtml += `<circle cx="${cx.toFixed(1)}" cy="${yOf(pt.eur).toFixed(1)}" r="4.6" fill="${EUR_COLOR}" stroke="var(--ag-surface)" stroke-width="1.8"/>`;
    }
    dotsG.innerHTML = dotsHtml;

    const usdPct = firstUsd && pt.usd ? ((pt.usd - firstUsd) / firstUsd) * 100 : null;
    const eurPct = firstEur && pt.eur ? ((pt.eur - firstEur) / firstEur) * 100 : null;
    const impliedFx = pt.usd && pt.eur ? pt.eur / pt.usd : null;

    const dayTxs = txsByDate.get(pt.date) || [];
    const txsHtml = dayTxs.length
      ? `<div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px">
          ${dayTxs
            .map((tx) => {
              const isSell = (tx.type || 'BUY').toUpperCase() === 'SELL';
              return `<div style="display:flex;justify-content:space-between;gap:10px;margin-top:2px">
                <span style="color:${isSell ? 'var(--ag-negative)' : 'var(--ag-positive)'};font-weight:600">${isSell ? '● Venta' : '● Compra'}</span>
                <span class="tabular-nums">${formatNumberEU(tx.amountBtc, 6)} BTC @ ${formatCurrencyEU(tx.unitPrice, tx.currency, 0)}</span>
              </div>`;
            })
            .join('')}
        </div>`
      : '';

    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:5px;display:flex;justify-content:space-between;gap:12px">
        <span>${formatPointDateLabel(pt)}</span>
        <span style="color:var(--ag-text-muted);font-weight:500">${payload.range || ''}</span>
      </div>
      ${
        showUsd && pt.usd
          ? `<div style="display:flex;justify-content:space-between;gap:14px">
              <span><span style="color:${USD_COLOR}">●</span> BTC / USD:</span>
              <strong class="tabular-nums">
                ${formatCurrencyEU(pt.usd, 'USD', 2)}
                ${usdPct !== null ? `<span style="font-weight:500;margin-left:4px;color:${usdPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">(${formatPctEU(usdPct, 1, false, true)})</span>` : ''}
              </strong>
            </div>`
          : ''
      }
      ${
        showEur && pt.eur
          ? `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:${showUsd ? '3px' : '0'}">
              <span><span style="color:${EUR_COLOR}">●</span> BTC / EUR:</span>
              <strong class="tabular-nums">
                ${formatCurrencyEU(pt.eur, 'EUR', 2)}
                ${eurPct !== null ? `<span style="font-weight:500;margin-left:4px;color:${eurPct >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">(${formatPctEU(eurPct, 1, false, true)})</span>` : ''}
              </strong>
            </div>`
          : ''
      }
      ${
        impliedFx !== null
          ? `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:4px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px;color:var(--ag-text-secondary)">
              <span>FX implícito (1 USD):</span>
              <span class="tabular-nums">${formatNumberEU(impliedFx, 4)} €</span>
            </div>`
          : ''
      }
      ${txsHtml}
    `;
    showTooltip(clientX, clientY, html, rootShell);
  }

  hit.addEventListener('mousemove', (e) => updateHover(e.clientX, e.clientY));
  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
  hit.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener('touchend', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
}

/**
 * 8) Gráfico de Evolución Histórica del Efectivo y Comparativa % sobre Cartera
 * Soporta 3 modos: 'BOTH' (eje doble Efectivo + % s/ Cartera), 'CASH' (solo efectivo) y 'PCT' (solo % s/ cartera).
 */
export function mountCashEvolutionChart(container, cashSeries = {}, options = {}, rootShell) {
  if (!container) return;
  const points = cashSeries?.points || [];
  const cur = cashSeries?.displayCurrency || 'EUR';
  const summary = cashSeries?.summary || {};
  const mode = options.mode === 'CASH' || options.mode === 'PCT' ? options.mode : 'BOTH';
  const showCash = mode === 'BOTH' || mode === 'CASH';
  const showPct = mode === 'BOTH' || mode === 'PCT';
  const isInvestedScope = cashSeries?.scope === 'INVESTED';

  const CASH_COLOR = '#22c58b';
  const PCT_COLOR = '#f59e0b';

  const width = Math.max(300, container.clientWidth || 760);
  const height = 285;
  const padL = mode === 'PCT' ? (width < 480 ? 48 : 54) : (width < 480 ? 60 : 80);
  const padR = mode === 'BOTH' ? (width < 480 ? 44 : 54) : 16;
  const padT = 18;
  const padB = 30;
  const plotW = Math.max(80, width - padL - padR);
  const plotH = height - padT - padB;

  const formatCashAxis = (v) => {
    const sym = cur === 'USD' ? '$' : '€';
    if (width < 480 && Math.abs(v) >= 1000) {
      const dec = Math.abs(v) < 10000 ? 1 : 0;
      return `${formatNumberEU(v / 1000, dec)}k ${sym}`;
    }
    return formatCurrencyEU(v, cur, 0);
  };

  if (!points.length) {
    container.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ag-text-muted)">Sin datos de liquidez registrados todavía.</div>`;
    return;
  }

  // Escala eje Efectivo
  let minCash = points[0].cashDisplay;
  let maxCash = points[0].cashDisplay;
  points.forEach((pt) => {
    if (pt.cashDisplay < minCash) minCash = pt.cashDisplay;
    if (pt.cashDisplay > maxCash) maxCash = pt.cashDisplay;
  });
  const cashSpan = Math.max(maxCash * 0.12, maxCash - minCash, 500);
  const cashMin = Math.max(0, minCash - cashSpan * 0.16);
  const cashMax = maxCash + cashSpan * 0.16;

  // Escala eje % sobre Cartera
  let minPct = points[0].pctPortfolio;
  let maxPct = points[0].pctPortfolio;
  points.forEach((pt) => {
    if (pt.pctPortfolio < minPct) minPct = pt.pctPortfolio;
    if (pt.pctPortfolio > maxPct) maxPct = pt.pctPortfolio;
  });
  const pctSpan = Math.max(6, maxPct - minPct);
  const pctMin = Math.max(0, Math.floor((minPct - pctSpan * 0.18) / 2) * 2);
  const pctMaxRaw = Math.min(100, maxPct + pctSpan * 0.18);
  const pctMax = Math.max(pctMin + 4, Math.min(100, Math.ceil(pctMaxRaw / 2) * 2));

  const xOf = (idx) => padL + (points.length <= 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
  const yCashOf = (val) => padT + plotH - ((val - cashMin) / Math.max(1, cashMax - cashMin)) * plotH;
  const yPctOf = (val) => padT + plotH - ((val - pctMin) / Math.max(0.1, pctMax - pctMin)) * plotH;

  // Ticks Y (5 niveles)
  const leftTicks = [];
  const rightTicks = [];
  for (let i = 0; i <= 4; i++) {
    const ratio = i / 4;
    const y = padT + plotH - ratio * plotH;
    if (mode === 'PCT') {
      const v = pctMin + (pctMax - pctMin) * ratio;
      leftTicks.push({ label: formatPctEU(v, pctMax - pctMin < 10 ? 1 : 0), y });
    } else {
      const v = cashMin + (cashMax - cashMin) * ratio;
      leftTicks.push({ label: formatCashAxis(v), y });
    }
    if (mode === 'BOTH') {
      const vp = pctMin + (pctMax - pctMin) * ratio;
      rightTicks.push({ label: formatPctEU(vp, pctMax - pctMin < 10 ? 1 : 0), y });
    }
  }

  // Ticks eje X
  const xTickCount = Math.min(points.length, width < 480 ? 4 : 6);
  const xTicks = [];
  const usedX = new Set();
  for (let i = 0; i < xTickCount; i++) {
    const idx = xTickCount <= 1 ? 0 : Math.round((i * (points.length - 1)) / (xTickCount - 1));
    if (usedX.has(idx)) continue;
    usedX.add(idx);
    xTicks.push({ idx, x: xOf(idx), label: formatDateEU(points[idx].date) });
  }

  // Trazados
  const cashPath = showCash
    ? points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yCashOf(pt.cashDisplay).toFixed(1)}`).join(' ')
    : '';
  const cashArea =
    showCash && points.length > 1
      ? `${cashPath} L${xOf(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const pctPath = showPct
    ? points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yPctOf(pt.pctPortfolio).toFixed(1)}`).join(' ')
    : '';
  const pctArea =
    mode === 'PCT' && points.length > 1
      ? `${pctPath} L${xOf(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  // Línea de media histórica en modos individuales
  let meanLineSvg = '';
  if (points.length > 1 && mode === 'CASH' && Number.isFinite(summary.avgCashDisplay)) {
    const my = yCashOf(summary.avgCashDisplay);
    if (my >= padT + 4 && my <= padT + plotH - 4) {
      meanLineSvg = `
        <line x1="${padL}" y1="${my.toFixed(1)}" x2="${width - padR}" y2="${my.toFixed(1)}" stroke="#2b8ff3" stroke-dasharray="5 4" stroke-opacity="0.78" stroke-width="1.3"/>
        <text x="${width - padR - 4}" y="${Math.max(padT + 11, my - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="#2b8ff3" class="tabular-nums">Media hist.: ${formatCurrencyEU(summary.avgCashDisplay, cur, 0)}</text>
      `;
    }
  } else if (points.length > 1 && mode === 'PCT' && Number.isFinite(summary.avgPct)) {
    const my = yPctOf(summary.avgPct);
    if (my >= padT + 4 && my <= padT + plotH - 4) {
      meanLineSvg = `
        <line x1="${padL}" y1="${my.toFixed(1)}" x2="${width - padR}" y2="${my.toFixed(1)}" stroke="#2b8ff3" stroke-dasharray="5 4" stroke-opacity="0.78" stroke-width="1.3"/>
        <text x="${width - padR - 4}" y="${Math.max(padT + 11, my - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="#2b8ff3" class="tabular-nums">Media hist.: ${formatPctEU(summary.avgPct, 1)}</text>
      `;
    }
  }

  // Marcadores de puntos únicos o fechas con movimientos/manuales
  let markersSvg = '';
  if (points.length === 1) {
    const cx = xOf(0).toFixed(1);
    if (showCash) {
      markersSvg += `<circle cx="${cx}" cy="${yCashOf(points[0].cashDisplay).toFixed(1)}" r="5.5" fill="${CASH_COLOR}" stroke="var(--ag-surface)" stroke-width="2"/>`;
    }
    if (showPct) {
      markersSvg += `<circle cx="${cx}" cy="${yPctOf(points[0].pctPortfolio).toFixed(1)}" r="5" fill="${PCT_COLOR}" stroke="var(--ag-surface)" stroke-width="2"/>`;
    }
  } else {
    markersSvg = points
      .map((pt, idx) => {
        if (!pt.hasEvents && !pt.manual) return '';
        const cx = xOf(idx).toFixed(1);
        const cy = (showCash ? yCashOf(pt.cashDisplay) : yPctOf(pt.pctPortfolio)).toFixed(1);
        const fill = pt.manual ? '#2b8ff3' : pt.deltaCashEur >= 0 ? CASH_COLOR : '#ef4444';
        return `<circle cx="${cx}" cy="${cy}" r="3.6" fill="${fill}" stroke="var(--ag-surface)" stroke-width="1.4"/>`;
      })
      .join('');
  }

  const singlePointHintSvg =
    points.length === 1
      ? `<text x="${(padL + plotW / 2).toFixed(1)}" y="${(padT + 14).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--ag-text-muted)">Primer punto registrado (${formatDateEU(points[0].date)}) · Se añadirán cortes diarios automáticamente o pulsa "+ Registrar fecha"</text>`
      : '';

  container.innerHTML = `
    <svg data-chart-interactive="true" viewBox="0 0 ${width} ${height}" class="w-full block select-none" style="overflow:visible">
      ${leftTicks
        .map(
          (t) => `
        <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="var(--ag-grid-line)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="${mode === 'BOTH' ? CASH_COLOR : 'var(--ag-text-muted)'}" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      ${rightTicks
        .map(
          (t) => `
        <text x="${width - padR + 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="start" font-size="11.5" fill="${PCT_COLOR}" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      ${meanLineSvg}
      ${cashArea ? `<path d="${cashArea}" fill="${CASH_COLOR}" fill-opacity="${mode === 'BOTH' ? '0.11' : '0.15'}"></path>` : ''}
      ${pctArea ? `<path d="${pctArea}" fill="${PCT_COLOR}" fill-opacity="0.14"></path>` : ''}
      ${showCash && points.length > 1 ? `<path d="${cashPath}" fill="none" stroke="${CASH_COLOR}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
      ${showPct && points.length > 1 ? `<path d="${pctPath}" fill="none" stroke="${PCT_COLOR}" stroke-width="${mode === 'BOTH' ? '2.1' : '2.4'}" ${mode === 'BOTH' ? 'stroke-dasharray="6 3"' : ''} stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
      ${markersSvg}
      ${singlePointHintSvg}
      ${xTicks
        .map(
          (t, i) => `
        <text x="${t.x.toFixed(1)}" y="${height - 6}" text-anchor="${xTicks.length === 1 ? 'middle' : i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}" font-size="11.5" fill="var(--ag-text-muted)" class="tabular-nums">${t.label}</text>
      `
        )
        .join('')}
      <line class="ag-cash-cross" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--ag-text-secondary)" stroke-width="1" stroke-dasharray="3 3" style="opacity:0"/>
      <g class="ag-cash-dots"></g>
      <rect class="ag-cash-hit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/>
    </svg>
  `;

  const svg = container.querySelector('svg');
  const hit = svg.querySelector('.ag-cash-hit');
  const cross = svg.querySelector('.ag-cash-cross');
  const dotsG = svg.querySelector('.ag-cash-dots');

  function updateHover(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const relX = (clientX - rect.left) * scaleX - padL;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, plotW)));
    const idx = points.length <= 1 ? 0 : Math.round(ratio * (points.length - 1));
    const pt = points[idx];
    if (!pt) return;

    const cx = xOf(idx);
    cross.setAttribute('x1', cx.toFixed(1));
    cross.setAttribute('x2', cx.toFixed(1));
    cross.style.opacity = '0.75';

    let dotsHtml = '';
    if (showCash) {
      dotsHtml += `<circle cx="${cx.toFixed(1)}" cy="${yCashOf(pt.cashDisplay).toFixed(1)}" r="4.8" fill="${CASH_COLOR}" stroke="var(--ag-surface)" stroke-width="1.8"/>`;
    }
    if (showPct) {
      dotsHtml += `<circle cx="${cx.toFixed(1)}" cy="${yPctOf(pt.pctPortfolio).toFixed(1)}" r="4.6" fill="${PCT_COLOR}" stroke="var(--ag-surface)" stroke-width="1.8"/>`;
    }
    dotsG.innerHTML = dotsHtml;

    const tag = pt.isToday
      ? 'Hoy (en vivo)'
      : pt.manual
      ? 'Registro manual'
      : pt.reconstructed
      ? 'Reconstruido'
      : 'Corte diario';

    const cashDeltaColor = pt.cumDeltaCashDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
    const pctDeltaColor = pt.cumDeltaPctPp >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)';
    const prevDeltaHtml =
      idx > 0 && Math.abs(pt.deltaCashDisplay) > 0.01
        ? `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;font-size:11px;color:var(--ag-text-secondary)">
            <span>Var. vs corte anterior:</span>
            <span class="tabular-nums" style="color:${pt.deltaCashDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">
              ${formatCurrencyEU(pt.deltaCashDisplay, cur, 2, true)} (${formatPctEU(pt.deltaCashPct, 1, false, true)})
            </span>
          </div>`
        : '';

    const breakdownLines = [];
    if (pt.personalCashEur > 0.01 && !isInvestedScope) {
      breakdownLines.push(`
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span>Inversión / Personal excl.:</span>
          <span class="tabular-nums">${formatCurrencyEU(pt.investedCashDisplay, cur, 0)} / ${formatCurrencyEU(pt.personalCashDisplay, cur, 0)}</span>
        </div>
      `);
    }
    if (pt.eurCashDisplay !== null && pt.usdCashDisplay !== null) {
      breakdownLines.push(`
        <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px">
          <span>Divisas (EUR / USD):</span>
          <span class="tabular-nums">${formatCurrencyEU(pt.eurCashDisplay, cur, 0)} / ${formatCurrencyEU(pt.usdCashDisplay, cur, 0)}</span>
        </div>
      `);
    }

    const eventsHtml =
      pt.events?.length || pt.note
        ? `<div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px">
            ${
              pt.note
                ? `<div style="color:var(--ag-text-secondary)">📝 ${escapeAttr(pt.note)}</div>`
                : ''
            }
            ${(pt.events || [])
              .map(
                (ev) => `
              <div style="display:flex;justify-content:space-between;gap:10px;margin-top:2px">
                <span style="color:var(--ag-text-secondary)">${escapeAttr(ev.comment || ev.source || 'Movimiento')}</span>
                <strong class="tabular-nums" style="color:${ev.deltaDisplay >= 0 ? 'var(--ag-positive)' : 'var(--ag-negative)'}">${formatCurrencyEU(ev.deltaDisplay, cur, 0, true)}</strong>
              </div>
            `
              )
              .join('')}
          </div>`
        : '';

    const html = `
      <div style="font-weight:600;border-bottom:1px solid var(--ag-border);padding-bottom:4px;margin-bottom:5px;display:flex;justify-content:space-between;gap:12px">
        <span>${formatDateEU(pt.date)}</span>
        <span style="color:var(--ag-text-muted);font-weight:500">${tag}</span>
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px">
        <span><span style="color:${CASH_COLOR}">●</span> ${isInvestedScope ? 'Efectivo Inversión:' : 'Efectivo Total:'}</span>
        <strong class="tabular-nums">
          ${formatCurrencyEU(pt.cashDisplay, cur, 2)}
          ${idx > 0 ? `<span style="font-weight:500;margin-left:4px;color:${cashDeltaColor}">(${formatPctEU(pt.cumDeltaCashPct, 1, false, true)})</span>` : ''}
        </strong>
      </div>
      <div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px">
        <span><span style="color:${PCT_COLOR}">●</span> % s/ ${isInvestedScope ? 'Cap. Inversión' : 'Cartera'}:</span>
        <strong class="tabular-nums">
          ${formatPctEU(pt.pctPortfolio, 2)}
          ${idx > 0 ? `<span style="font-weight:500;margin-left:4px;color:${pctDeltaColor}">(${pt.cumDeltaPctPp >= 0 ? '+' : ''}${formatNumberEU(pt.cumDeltaPctPp, 1)} pp)</span>` : ''}
        </strong>
      </div>
      ${prevDeltaHtml}
      <div style="margin-top:5px;padding-top:4px;border-top:1px solid var(--ag-border);font-size:11px;color:var(--ag-text-secondary)">
        <div style="display:flex;justify-content:space-between;gap:12px">
          <span>${isInvestedScope ? 'Capital Inversión' : 'Patrimonio Total'}${pt.portfolioEstimated ? ' (est.)' : ''}:</span>
          <strong class="tabular-nums">${formatCurrencyEU(pt.portfolioDisplay, cur, 0)}</strong>
        </div>
        ${breakdownLines.join('')}
      </div>
      ${eventsHtml}
    `;
    showTooltip(clientX, clientY, html, rootShell);
  }

  hit.addEventListener('mousemove', (e) => updateHover(e.clientX, e.clientY));
  hit.addEventListener('mouseleave', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
  hit.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches?.[0]) updateHover(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  hit.addEventListener('touchend', () => {
    cross.style.opacity = '0';
    dotsG.innerHTML = '';
    hideTooltip();
  });
}

export { escapeAttr };
