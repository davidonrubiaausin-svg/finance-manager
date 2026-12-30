// Controlador principal de la aplicación Patrimonial Cuantitativa
const APP_BUILD_VERSION = '2026.12.30.1';
import {
  createStore,
  DEFAULT_OPTIONS_VISIBLE_COLS,
  DEFAULT_DIVIDENDS_VISIBLE_COLS,
  MOBILE_OPTIONS_COLS,
  MOBILE_DIVIDENDS_COLS
} from './state/store.js';
import {
  formatNumberEU,
  formatCurrencyEU,
  formatDateEU,
  parseNumberFlexible,
  convertCurrency
} from './core/formatters.js';
import {
  resolveLocalOfficialPrevClose,
  isEuropeanEquityTicker,
  fetchEuropeanQuotesTradingViewBatch,
  fetchUsQuotesTradingViewBatch,
  fetchOfficialPrevCloseLive,
  applyLocalOfficialQuotesToEquities,
  getMadridCetClock,
  getMsUntilNext12Cet,
  getMsUntilNextUsSyncCet,
  fetchOfficialEcbFxRate,
  fetchOfficialBitcoinHourlyPrice,
  fetchBitcoinHistoricalPrices
} from './core/marketQuotes.js';
import {
  computeGlobalPortfolio,
  recordWealthEvent,
  getCurrentSpainDateIso,
  upsertManualCashHistoryPoint,
  deleteCashHistoryPoint
} from './core/quant.js';
import { parseOptionsTrackerXlsx, parseDividendsTrackerXlsx } from './core/xlsxParser.js';
import { downloadXlsxFile } from './core/xlsxExport.js';
import {
  buildChangeTrackWorkbookSheets,
  buildDetailedMovementsWorkbookSheets
} from './core/changeTracker.js';
import {
  exportToJsonFile,
  downloadTextFile,
  serializeToCsv,
  parseCsvText,
  mapCsvRowsToEquities,
  mapCsvRowsToOfficialQuotes
} from './core/csvJsonIo.js';
import {
  loadGdriveConfig,
  saveGdriveConfig,
  hasValidGdriveToken,
  getActiveGdriveToken,
  clearGdriveSessionToken,
  requestGdriveAccessToken,
  fetchGdriveUserProfile,
  findOrCreateGdriveFolder,
  findGdriveDataFile,
  downloadGdrivePortfolio,
  uploadGdrivePortfolio,
  evaluateGdriveSyncDirection
} from './core/googleDriveSync.js';
import { bindDeclarativeTooltips, hideTooltip } from './components/tooltip.js';
import { renderDashboardView, mountDashboardCharts } from './views/dashboard.js';
import { renderEquitiesView, mountEquitiesCharts } from './views/equities.js';
import { renderBitcoinView, mountBitcoinCharts } from './views/bitcoin.js';
import { renderLiquidityView, mountLiquidityCharts } from './views/liquidity.js';
import { renderOptionsView, mountOptionsCharts } from './views/options.js';
import { renderDividendsView } from './views/dividends.js';
import { renderModalHtml } from './components/modals.js';

export function initPatrimonioApp(mountNode) {
  const store = createStore();
  let toastTimer = null;
  let lastRenderedTab = null;

  const TABS = [
    { id: 'dashboard', label: 'Resumen Global' },
    { id: 'equities', label: 'Acciones' },
    { id: 'bitcoin', label: 'Bitcoin' },
    { id: 'liquidity', label: 'Liquidez' },
    { id: 'options', label: 'Opciones' },
    { id: 'dividends', label: 'Dividendos' }
  ];

  function adjustOpenDropdownPosition() {
    if (typeof window === 'undefined') return;
    const panel = mountNode.querySelector('.ag-dropdown-panel');
    if (!panel) return;
    const wrap = panel.closest('.ag-dropdown-wrap');
    if (!wrap) return;

    panel.style.position = '';
    panel.style.top = '';
    panel.style.left = '';
    panel.style.right = '';
    panel.style.width = '';
    panel.style.maxWidth = '';

    const vw = window.innerWidth || document.documentElement.clientWidth || 375;
    const vh = window.innerHeight || document.documentElement.clientHeight || 667;
    const wrapRect = wrap.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();

    if (vw <= 640 || panelRect.left < 12 || panelRect.right > vw - 12) {
      panel.style.position = 'fixed';
      const topPos = Math.max(8, Math.min(wrapRect.bottom + 6, Math.max(8, vh - 220)));
      panel.style.top = `${Math.round(topPos)}px`;
      if (vw <= 640) {
        panel.style.left = '12px';
        panel.style.right = '12px';
        panel.style.width = 'auto';
        panel.style.maxWidth = 'none';
      } else {
        const clampedLeft = Math.max(12, Math.min(wrapRect.right - panelRect.width, vw - panelRect.width - 12));
        panel.style.left = `${Math.round(clampedLeft)}px`;
        panel.style.right = 'auto';
      }
    }
  }

  function render() {
    const data = store.getData();
    const ui = store.getUi();
    const isLight = data.meta.theme === 'light';
    const cur = data.meta.displayCurrency;
    const gp = computeGlobalPortfolio(data);

    // Preservar posición de scroll (vertical y horizontal de pestañas) al re-renderizar
    const tabChanged = lastRenderedTab !== null && lastRenderedTab !== ui.activeTab;
    const prevScrollX = typeof window !== 'undefined' ? window.scrollX : 0;
    const prevScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    const prevTabsNav = mountNode.querySelector('.ag-nav-tabs');
    const prevTabScrollLeft = prevTabsNav ? prevTabsNav.scrollLeft : 0;

    // Preservar foco si el usuario está escribiendo en el buscador de acciones
    const activeEl = document.activeElement;
    const wasSearchFocused = activeEl && activeEl.id === 'eq-search-input';
    const selStart = wasSearchFocused ? activeEl.selectionStart : null;

    mountNode.className = isLight ? 'theme-light' : 'theme-dark';

    let viewHtml = '';
    if (ui.activeTab === 'dashboard') viewHtml = renderDashboardView(data, ui);
    else if (ui.activeTab === 'equities') viewHtml = renderEquitiesView(data, ui);
    else if (ui.activeTab === 'bitcoin') viewHtml = renderBitcoinView(data, ui);
    else if (ui.activeTab === 'liquidity') viewHtml = renderLiquidityView(data, ui);
    else if (ui.activeTab === 'options') viewHtml = renderOptionsView(data, ui);
    else if (ui.activeTab === 'dividends') viewHtml = renderDividendsView(data, ui);

    const cetNow = getMadridCetClock();
    const fxDateLabel = data.meta.fxOfficialDate ? formatDateEU(data.meta.fxOfficialDate) : 'Último fixing';
    const fxTipHtml = `<div style='font-weight:700;margin-bottom:4px'>Tipo de cambio oficial BCE (12:00 CET)</div>`
      + `<div><strong>1 USD =</strong> ${formatNumberEU(data.meta.usdToEur, 5)} EUR</div>`
      + `<div><strong>1 EUR =</strong> ${formatNumberEU(1 / (data.meta.usdToEur || 0.92421), 5)} USD</div>`
      + `<div style='margin-top:4px;font-size:11px;color:var(--ag-text-muted)'>Fixing BCE (${fxDateLabel}) · Madrid: ${cetNow.timeLabel} CET</div>`
      + `<div style='margin-top:2px;font-size:11px;color:var(--ag-primary)'>No editable · Sincronización oficial diaria 12:00 CET</div>`;

    mountNode.innerHTML = `
      <header class="ag-topbar">
        <div class="ag-container">
          <div class="flex flex-wrap items-center justify-between gap-3 py-3">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm" style="background:var(--ag-primary);color:#fff">
                FM
              </div>
              <div>
                <h1 class="text-base font-bold m-0 tracking-tight">Finance Manager</h1>
                <div class="text-xs tabular-nums" style="color:var(--ag-text-muted)">
                  Neto: <strong style="color:var(--ag-text)">${formatCurrencyEU(gp.netWorthDisplay, cur)}</strong> · 1 USD = ${formatNumberEU(data.meta.usdToEur, 4)} €
                </div>
              </div>
            </div>

            <!-- Controles Globales: Divisa EUR/USD, FX oficial 12:00 CET, Importar/Exportar JSON y Tema Oscuro/Claro -->
            <div class="flex flex-wrap items-center gap-2">
              <div class="ag-seg-group" role="group" aria-label="Selector global de divisa">
                <button type="button" class="ag-seg-btn ${cur === 'EUR' ? 'active' : ''}" data-action="set-global-currency" data-currency="EUR">
                  EUR €
                </button>
                <button type="button" class="ag-seg-btn ${cur === 'USD' ? 'active' : ''}" data-action="set-global-currency" data-currency="USD">
                  USD $
                </button>
              </div>

              <span
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs tabular-nums border cursor-help select-none"
                style="border-color:var(--ag-border);background:var(--ag-surface-2);color:var(--ag-text-muted)"
                data-tooltip-html="${fxTipHtml}"
                aria-label="Tipo de cambio oficial BCE 12:00 CET (no editable)"
              >
                <span>FX BCE</span>
                <strong style="color:var(--ag-text)">${formatNumberEU(data.meta.usdToEur, 4)}</strong>
                <span class="text-[10px] opacity-80">12:00 CET</span>
              </span>

              <!-- Sincronización Google Drive (PC + Móvil) -->
              ${(() => {
                const gCfg = loadGdriveConfig();
                const gStatus = ui.gdrive?.status || 'disconnected';
                const connected = hasValidGdriveToken();
                const hasPendingLocal = Boolean(
                  gCfg.clientId &&
                    data.meta.hasUserChanges &&
                    data.meta.updatedAt &&
                    (!gCfg.lastSyncAt || Date.parse(data.meta.updatedAt) > Date.parse(gCfg.lastSyncAt) + 1500)
                );
                const dotColor =
                  gStatus === 'syncing'
                    ? 'var(--ag-primary)'
                    : gStatus === 'conflict' || gStatus === 'pending' || (!connected && hasPendingLocal)
                    ? 'var(--ag-amber)'
                    : gStatus === 'error'
                    ? 'var(--ag-negative)'
                    : connected
                    ? 'var(--ag-positive)'
                    : gCfg.clientId
                    ? 'var(--ag-primary)'
                    : 'var(--ag-text-muted)';
                const gLabel =
                  gStatus === 'syncing'
                    ? 'Drive…'
                    : gStatus === 'conflict'
                    ? 'Drive ⚠'
                    : gStatus === 'pending'
                    ? 'Drive •'
                    : !connected && hasPendingLocal
                    ? 'Drive ↑ Subir'
                    : gStatus === 'error'
                    ? 'Drive !'
                    : connected
                    ? 'Drive ✓'
                    : gCfg.clientId
                    ? 'Drive ↻ Sincronizar'
                    : 'Google Drive';
                const btnAction = !connected && gCfg.clientId ? 'gdrive-quick-sync' : 'open-gdrive-modal';
                const gTitle = connected
                  ? 'Google Drive conectado (sincronización PC y móvil). Clic para gestionar.'
                  : hasPendingLocal
                  ? 'Tienes cambios locales sin subir a Google Drive. Toca para sincronizar ahora.'
                  : gCfg.clientId
                  ? 'Toca para actualizar y sincronizar tus datos con Google Drive.'
                  : 'Conectar Google Drive para sincronizar automáticamente entre PC y móvil';
                return `
                  <button
                    type="button"
                    id="btn-gdrive-sync"
                    class="ag-btn text-xs"
                    data-action="${btnAction}"
                    title="${gTitle}"
                    style="border-color:${connected ? 'var(--ag-positive)' : (gStatus === 'conflict' || (!connected && hasPendingLocal)) ? 'var(--ag-amber)' : 'var(--ag-border)'}"
                  >
                    <span style="width:8px;height:8px;border-radius:999px;background:${dotColor};display:inline-block;flex-shrink:0"></span>
                    <span>${gLabel}</span>
                  </button>
                `;
              })()}

              <!-- Menú global de Datos JSON / Demo -->
              <div class="ag-dropdown-wrap">
                <button type="button" class="ag-btn text-xs" data-action="toggle-dropdown" data-dropdown-id="global-io">
                  <span>Datos JSON/CSV</span>
                  <span>▾</span>
                </button>
                ${
                  ui.openDropdown === 'global-io'
                    ? `
                  <div class="ag-dropdown-panel">
                    <div class="text-xs font-semibold pb-2 mb-2" style="border-bottom:1px solid var(--ag-border)">
                      Copia de Seguridad y Datos
                    </div>
                    <div class="space-y-1.5">
                      <button type="button" class="ag-btn w-full justify-start text-xs" data-action="open-gdrive-modal">
                        Sincronizar con Google Drive (PC y móvil)
                      </button>
                      <button type="button" class="ag-btn w-full justify-start text-xs" data-action="download-app-html">
                        Descargar app lista para publicar (index.html)
                      </button>
                      <button type="button" class="ag-btn w-full justify-start text-xs" data-action="export-full-json">
                        Exportar patrimonio completo (.json)
                      </button>
                      <button type="button" class="ag-btn w-full justify-start text-xs" data-action="export-movements-xlsx" data-scope="ALL">
                        📥 Histórico movimientos (.xlsx)
                      </button>
                      <label class="ag-btn w-full justify-start text-xs cursor-pointer">
                        <span>Importar patrimonio completo (.json)</span>
                        <input type="file" accept=".json,application/json" class="hidden" data-action="import-full-json"/>
                      </label>
                      <button type="button" class="ag-btn w-full justify-start text-xs" data-action="force-app-update">
                        ↻ Actualizar versión de la app
                      </button>
                      <div class="text-[11px] pt-1 text-right tabular-nums" style="color:var(--ag-text-muted)">
                        Versión ${APP_BUILD_VERSION}
                      </div>
                    </div>
                  </div>
                `
                    : ''
                }
              </div>

              <button
                type="button"
                class="ag-btn text-xs"
                data-action="toggle-theme"
                title="Alternar entre Modo Oscuro y Modo Claro"
              >
                ${isLight ? '☾ Modo Oscuro' : '☀ Modo Claro'}
              </button>
            </div>
          </div>

          <!-- Pestañas de Navegación estilo archivador -->
          <div class="ag-folder-tabs-shell" data-active-tab="${ui.activeTab}">
            <nav class="ag-nav-tabs" aria-label="Navegación principal">
              ${TABS.map(
                (tab, idx) => `
                <button
                  type="button"
                  id="nav-tab-${tab.id}"
                  class="ag-tab-btn ${ui.activeTab === tab.id ? 'active' : ''}"
                  style="--tab-order:${TABS.length - idx}"
                  data-action="switch-tab"
                  data-tab="${tab.id}"
                >
                  <span class="ag-tab-label">${tab.label}</span>
                  ${
                    tab.id === 'options'
                      ? `<span class="ag-badge ag-tab-badge">${data.options.rows.length}</span>`
                      : tab.id === 'dividends'
                      ? `<span class="ag-badge ag-tab-badge">${data.dividends.rows.length}</span>`
                      : ''
                  }
                </button>
              `
              ).join('')}
            </nav>
          </div>
        </div>
        <div class="ag-folder-lip" data-active-tab="${ui.activeTab}" aria-hidden="true"></div>
      </header>

      <main class="ag-container py-5">
        ${viewHtml}
      </main>

      ${renderModalHtml(data, ui)}
      ${
        ui.toast
          ? `<div class="ag-toast" role="status">${ui.toast.message}</div>`
          : ''
      }
    `;

    // Montar gráficos SVG interactivos de la pestaña activa
    if (ui.activeTab === 'dashboard') {
      mountDashboardCharts(mountNode, data, ui);
    } else if (ui.activeTab === 'equities') {
      mountEquitiesCharts(mountNode, data, ui);
    } else if (ui.activeTab === 'bitcoin') {
      mountBitcoinCharts(mountNode, data, ui);
    } else if (ui.activeTab === 'liquidity') {
      mountLiquidityCharts(mountNode, data, ui);
    } else if (ui.activeTab === 'options') {
      mountOptionsCharts(mountNode, data, ui);
    }

    // Configurar zonas Drag & Drop de Excel si existen
    bindExcelDropzone('#options-dropzone', handleOptionsXlsxFile);
    bindExcelDropzone('#dividends-dropzone', handleDividendsXlsxFile);

    // Restaurar foco en buscador si aplica (sin desplazar el scroll)
    if (wasSearchFocused) {
      const inp = mountNode.querySelector('#eq-search-input');
      if (inp) {
        inp.focus({ preventScroll: true });
        if (selStart !== null) inp.setSelectionRange(selStart, selStart);
      }
    }

    // Preservar desplazamiento horizontal de las pestañas en móvil (Opciones / Dividendos nunca saltan al inicio)
    const newTabsNav = mountNode.querySelector('.ag-nav-tabs');
    if (newTabsNav) {
      newTabsNav.scrollLeft = prevTabScrollLeft;
      const activeTabBtn = newTabsNav.querySelector('.ag-tab-btn.active');
      if (activeTabBtn) {
        const navRect = newTabsNav.getBoundingClientRect();
        const btnRect = activeTabBtn.getBoundingClientRect();
        if (btnRect.left < navRect.left) {
          newTabsNav.scrollLeft = Math.max(0, newTabsNav.scrollLeft - (navRect.left - btnRect.left + 8));
        } else if (btnRect.right > navRect.right) {
          newTabsNav.scrollLeft += (btnRect.right - navRect.right + 12);
        }
      }
    }

    // Asegurar que ningún menú desplegable (Datos JSON/CSV, columnas, etc.) se corte por los lados en móvil
    if (ui.openDropdown) {
      adjustOpenDropdownPosition();
    }

    // Restaurar scroll dentro de la misma pestaña (o subir arriba al cambiar de pestaña)
    if (typeof window !== 'undefined') {
      if (tabChanged) {
        window.scrollTo(0, 0);
      } else if (lastRenderedTab !== null && (prevScrollX !== 0 || prevScrollY !== 0)) {
        window.scrollTo(prevScrollX, prevScrollY);
      }
    }
    lastRenderedTab = ui.activeTab;

    if (ui.toast) {
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        store.updateUi((u) => { u.toast = null; });
      }, 3600);
    }
  }

  function bindExcelDropzone(selector, handler) {
    const zone = mountNode.querySelector(selector);
    if (!zone) return;
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handler(file);
    });
  }

  async function syncOfficialQuotes(silent = false, { usOnly = false } = {}) {
    const data = store.getData();
    const qCfg = data.equitiesConfig?.quotesConfig || { provider: 'BUILTIN', apiKey: '' };
    const provider = qCfg.provider || 'BUILTIN';
    const hasKey = Boolean(String(qCfg.apiKey || '').trim());
    const isHybrid = provider === 'FINNHUB' || provider === 'HYBRID_FINNHUB_TV';

    if (provider === 'BUILTIN' || (provider === 'TWELVEDATA' && !hasKey)) {
      store.updateData((d) => {
        applyLocalOfficialQuotesToEquities(d);
      }, true, { silentSync: true });
      if (!silent) {
        store.showToast('Cierres oficiales del día anterior actualizados desde el catálogo verificado.', 'info');
      }
      return;
    }

    store.updateUi((u) => { u.eqQuoteSyncing = true; });
    try {
      const equities = store.getData().equities || [];
      let usCount = 0;
      let euCount = 0;
      const fetchedQuotes = {};

      if (isHybrid) {
        const euPositions = usOnly ? [] : equities.filter((p) => isEuropeanEquityTicker(p.ticker, p.currency));
        const usPositions = equities.filter((p) => !isEuropeanEquityTicker(p.ticker, p.currency));

        if (euPositions.length > 0) {
          try {
            const euQuotes = await fetchEuropeanQuotesTradingViewBatch(euPositions);
            Object.entries(euQuotes).forEach(([tk, q]) => {
              if (q && q.price > 0) {
                fetchedQuotes[tk] = q;
                euCount += 1;
              }
            });
          } catch {
            // Respaldo al catálogo europeo local si falla TradingView
          }
        }

        const missingUsPositions = [];
        if (hasKey && usPositions.length > 0) {
          for (const pos of usPositions) {
            try {
              const live = await fetchOfficialPrevCloseLive(pos.ticker, qCfg, pos.currency);
              if (live && live.price > 0) {
                fetchedQuotes[pos.ticker.toUpperCase()] = live;
                usCount += 1;
              } else {
                missingUsPositions.push(pos);
              }
            } catch {
              missingUsPositions.push(pos);
            }
          }
        } else {
          missingUsPositions.push(...usPositions);
        }

        if (missingUsPositions.length > 0) {
          try {
            const usTvQuotes = await fetchUsQuotesTradingViewBatch(missingUsPositions);
            Object.entries(usTvQuotes).forEach(([tk, q]) => {
              if (q && q.price > 0) {
                fetchedQuotes[tk] = q;
                usCount += 1;
              }
            });
          } catch {
            // Respaldo al catálogo local para tickers EE. UU. sin respuesta
          }
        }
      } else {
        const targetPositions = usOnly
          ? equities.filter((p) => !isEuropeanEquityTicker(p.ticker, p.currency))
          : equities;
        for (const pos of targetPositions) {
          try {
            const live = await fetchOfficialPrevCloseLive(pos.ticker, qCfg, pos.currency);
            if (live && live.price > 0) {
              fetchedQuotes[pos.ticker.toUpperCase()] = live;
              usCount += 1;
            }
          } catch {
            // Respaldo al catálogo local para tickers individuales sin respuesta
          }
        }
      }

      store.updateData((d) => {
        d.equitiesConfig.officialQuotes = {
          ...(d.equitiesConfig.officialQuotes || {}),
          ...fetchedQuotes
        };
        applyLocalOfficialQuotesToEquities(d);
      }, true, { silentSync: true });

      store.updateUi((u) => { u.eqQuoteSyncing = false; });
      if (!silent) {
        const total = usCount + euCount;
        if (isHybrid && total > 0) {
          const usSourceLabel = hasKey ? 'Finnhub/TV' : 'TradingView';
          store.showToast(`Modelo híbrido: ${usCount} EE. UU. (${usSourceLabel}) + ${euCount} Europa (TradingView).`);
        } else {
          store.showToast(
            total > 0
              ? `Cierres oficiales sincronizados (${total} en vivo).`
              : 'Sin respuesta en vivo; aplicado catálogo oficial local.'
          );
        }
      }
    } catch {
      store.updateUi((u) => { u.eqQuoteSyncing = false; });
      if (!silent) store.showToast('No se pudo conectar al proveedor en vivo; usando cierres locales.', 'info');
    }
  }

  async function syncSingleTickerLiveIfConfigured(ticker, expectedCurrency = null) {
    const data = store.getData();
    const qCfg = data.equitiesConfig?.quotesConfig;
    const provider = qCfg?.provider || 'BUILTIN';
    const hasKey = Boolean(String(qCfg?.apiKey || '').trim());
    if (!qCfg || provider === 'BUILTIN') return;
    if (provider === 'TWELVEDATA' && !hasKey) return;
    try {
      const live = await fetchOfficialPrevCloseLive(ticker, qCfg, expectedCurrency);
      if (live && live.price > 0) {
        store.updateData((d) => {
          d.equitiesConfig.officialQuotes = {
            ...(d.equitiesConfig.officialQuotes || {}),
            [ticker.toUpperCase()]: live
          };
          applyLocalOfficialQuotesToEquities(d);
        }, true, { silentSync: true });
      }
    } catch {
      // Silencioso: conserva respaldo local
    }
  }

  let fxDailyTimer = null;
  let btcHourlyTimer = null;
  let usQuotesSyncTimer = null;

  function scheduleUsQuotesSync() {
    if (usQuotesSyncTimer) clearTimeout(usQuotesSyncTimer);
    usQuotesSyncTimer = setTimeout(async () => {
      const qCfg = store.getData().equitiesConfig?.quotesConfig;
      if (qCfg?.provider && qCfg.provider !== 'BUILTIN') {
        await syncOfficialQuotes(true, { usOnly: true });
      }
      scheduleUsQuotesSync();
    }, getMsUntilNextUsSyncCet());
  }

  async function syncOfficialFx12Cet() {
    try {
      const fxRes = await fetchOfficialEcbFxRate();
      const dCur = store.getData().meta;
      if (
        Math.abs((Number(dCur.usdToEur) || 0) - fxRes.usdToEur) > 1e-6 ||
        dCur.fxOfficialDate !== fxRes.date ||
        dCur.fxSource !== fxRes.source
      ) {
        store.updateData((d) => {
          d.meta.usdToEur = fxRes.usdToEur;
          d.meta.fxOfficialDate = fxRes.date;
          d.meta.fxSource = fxRes.source;
        }, true, { silentSync: true });
      }
    } catch {
      // Silencioso: conserva último fixing oficial BCE
    }
  }

  function scheduleDaily12CetFx() {
    if (fxDailyTimer) clearTimeout(fxDailyTimer);
    fxDailyTimer = setTimeout(async () => {
      await syncOfficialFx12Cet();
      scheduleDaily12CetFx();
    }, getMsUntilNext12Cet());
  }

  async function syncBitcoinHourlySpot() {
    try {
      const btcRes = await fetchOfficialBitcoinHourlyPrice();
      const bCur = store.getData().bitcoin;
      if (
        Math.abs((Number(bCur.spotEur) || 0) - btcRes.spotEur) > 0.01 ||
        bCur.spotHourTs !== btcRes.candleTsIso ||
        bCur.spotSource !== btcRes.source
      ) {
        store.updateData((d) => {
          d.bitcoin.spotEur = btcRes.spotEur;
          d.bitcoin.spotHourTs = btcRes.candleTsIso;
          d.bitcoin.spotSource = btcRes.source;
        }, true, { silentSync: true });
      }
    } catch {
      // Silencioso: conserva última vela horaria oficial
    }
  }

  function scheduleHourlyBtcSync() {
    if (btcHourlyTimer) clearTimeout(btcHourlyTimer);
    const msToNextHour = 3600000 - (Date.now() % 3600000) + 5000;
    btcHourlyTimer = setTimeout(async () => {
      await syncBitcoinHourlySpot();
      scheduleHourlyBtcSync();
    }, msToNextHour);
  }

  let btcHistoryReqSeq = 0;
  async function loadBitcoinHistory(rangeId = null, { forceRefresh = false } = {}) {
    const targetRange = rangeId || store.getUi().btcChart?.range || '1Y';
    const seq = ++btcHistoryReqSeq;
    store.updateUi((u) => {
      if (!u.btcChart) {
        u.btcChart = { pair: 'BOTH', range: targetRange, logScale: false, showAvgBuy: true, collapsed: false, loading: false, error: null };
      }
      u.btcChart.range = targetRange;
      u.btcChart.loading = true;
      u.btcChart.error = null;
    });
    try {
      await fetchBitcoinHistoricalPrices(targetRange, { forceRefresh });
      if (seq !== btcHistoryReqSeq) return;
      store.updateUi((u) => {
        if (u.btcChart) {
          u.btcChart.loading = false;
          u.btcChart.error = null;
        }
      });
    } catch (err) {
      if (seq !== btcHistoryReqSeq) return;
      store.updateUi((u) => {
        if (u.btcChart) {
          u.btcChart.loading = false;
          u.btcChart.error = err?.message || 'Error al cargar el histórico de Bitcoin.';
        }
      });
    }
  }

  // === Sincronización con Google Drive (PC y móvil) ===
  let gdriveAutoSyncTimer = null;
  let gdriveSyncInFlight = false;

  function setGdriveUiState(patch) {
    store.updateUi((u) => {
      u.gdrive = { ...(u.gdrive || {}), ...patch };
    });
  }

  async function pushToGoogleDrive({ silent = false } = {}) {
    if (gdriveSyncInFlight) return;
    const cfg = loadGdriveConfig();
    const token = getActiveGdriveToken();
    if (!token) {
      setGdriveUiState({ status: 'disconnected', error: null });
      if (!silent) store.showToast('Conecta primero tu cuenta de Google Drive.', 'info');
      return;
    }

    gdriveSyncInFlight = true;
    setGdriveUiState({ status: 'syncing', error: null, conflict: null });
    try {
      const folderId = await findOrCreateGdriveFolder(token, cfg.folderId);
      const existing = cfg.fileId
        ? { id: cfg.fileId }
        : await findGdriveDataFile(token, { cachedFileId: cfg.fileId, folderId });
      const currentData = store.getData();
      if (!currentData.meta.updatedAt) {
        store.updateData((d) => {
          d.meta.updatedAt = new Date().toISOString();
          d.meta.hasUserChanges = true;
        }, true, { silentSync: true });
      }
      const res = await uploadGdrivePortfolio(token, {
        fileId: existing?.id || null,
        folderId,
        payload: store.getData()
      });
      const nowIso = new Date().toISOString();
      saveGdriveConfig({
        ...cfg,
        folderId,
        fileId: res?.id || existing?.id || cfg.fileId,
        lastSyncAt: nowIso,
        lastRemoteUpdatedAt: store.getData().meta.updatedAt || nowIso
      });
      setGdriveUiState({ status: 'synced', error: null, conflict: null });
      if (!silent) store.showToast('Datos guardados en Google Drive.');
    } catch (err) {
      setGdriveUiState({ status: 'error', error: err.message || 'Error al subir a Google Drive.' });
      if (!silent) store.showToast(err.message || 'Error al subir a Google Drive.', 'error');
    } finally {
      gdriveSyncInFlight = false;
    }
  }

  async function pullFromGoogleDrive({ silent = false } = {}) {
    if (gdriveSyncInFlight) return;
    const cfg = loadGdriveConfig();
    const token = getActiveGdriveToken();
    if (!token) {
      setGdriveUiState({ status: 'disconnected', error: null });
      if (!silent) store.showToast('Conecta primero tu cuenta de Google Drive.', 'info');
      return;
    }

    gdriveSyncInFlight = true;
    setGdriveUiState({ status: 'syncing', error: null, conflict: null });
    try {
      const folderId = await findOrCreateGdriveFolder(token, cfg.folderId);
      const remoteMeta = await findGdriveDataFile(token, { cachedFileId: cfg.fileId, folderId });
      if (!remoteMeta) {
        setGdriveUiState({ status: 'synced', error: null });
        if (!silent) store.showToast('Aún no existe archivo en Google Drive. Pulsa "Subir ahora" para crearlo.', 'info');
        return;
      }
      const remoteData = await downloadGdrivePortfolio(token, remoteMeta.id);
      if (!remoteData || !remoteData.meta) {
        throw new Error('El archivo de Google Drive no tiene un formato válido de Finance Manager.');
      }
      const nowIso = new Date().toISOString();
      saveGdriveConfig({
        ...cfg,
        folderId,
        fileId: remoteMeta.id,
        lastSyncAt: nowIso,
        lastRemoteUpdatedAt: remoteData.meta.updatedAt || remoteMeta.modifiedTime || nowIso
      });
      store.importFullJson(remoteData, { fromDrive: true, silentToast: silent });
      setGdriveUiState({ status: 'synced', error: null, conflict: null });
    } catch (err) {
      setGdriveUiState({ status: 'error', error: err.message || 'Error al descargar desde Google Drive.' });
      if (!silent) store.showToast(err.message || 'Error al descargar desde Google Drive.', 'error');
    } finally {
      gdriveSyncInFlight = false;
    }
  }

  async function connectAndSyncGoogleDrive(clientId, autoSync, { silent = false } = {}) {
    if (gdriveSyncInFlight) return;
    const prevCfg = loadGdriveConfig();
    const nextCfg = saveGdriveConfig({
      ...prevCfg,
      clientId: String(clientId || '').trim(),
      autoSync: Boolean(autoSync)
    });

    gdriveSyncInFlight = true;
    setGdriveUiState({ status: 'syncing', error: null, conflict: null });
    try {
      const token = await requestGdriveAccessToken(nextCfg.clientId, { prompt: '' });
      const profile = await fetchGdriveUserProfile(token);
      const folderId = await findOrCreateGdriveFolder(token, nextCfg.folderId);
      const remoteMeta = await findGdriveDataFile(token, { cachedFileId: nextCfg.fileId, folderId });

      const updatedCfg = saveGdriveConfig({
        ...nextCfg,
        folderId,
        fileId: remoteMeta?.id || nextCfg.fileId || null,
        userName: profile.userName || nextCfg.userName || '',
        userEmail: profile.userEmail || nextCfg.userEmail || ''
      });

      if (!remoteMeta) {
        // Primer uso: crear Finance Manager/finance_manager_data.json con los datos actuales
        const currentData = store.getData();
        if (!currentData.meta.updatedAt) {
          store.updateData((d) => {
            d.meta.updatedAt = new Date().toISOString();
            d.meta.hasUserChanges = true;
          }, true, { silentSync: true });
        }
        const uploaded = await uploadGdrivePortfolio(token, {
          fileId: null,
          folderId,
          payload: store.getData()
        });
        const nowIso = new Date().toISOString();
        saveGdriveConfig({
          ...updatedCfg,
          fileId: uploaded.id,
          lastSyncAt: nowIso,
          lastRemoteUpdatedAt: store.getData().meta.updatedAt || nowIso
        });
        setGdriveUiState({ status: 'synced', error: null, conflict: null });
        if (!silent) store.showToast('Google Drive conectado. Copia inicial creada en tu Drive.');
        return;
      }

      const remoteData = await downloadGdrivePortfolio(token, remoteMeta.id);
      const direction = evaluateGdriveSyncDirection({
        localData: store.getData(),
        remoteData,
        lastSyncAt: updatedCfg.lastSyncAt
      });

      if (direction === 'CONFLICT') {
        setGdriveUiState({
          status: 'conflict',
          error: null,
          conflict: {
            remoteData,
            remoteFileId: remoteMeta.id,
            remoteModifiedTime: remoteMeta.modifiedTime || null
          }
        });
        store.showToast('Hay cambios tanto locales como en Google Drive. Elige qué versión conservar.', 'info');
        return;
      }

      if (direction === 'DOWNLOAD') {
        const nowIso = new Date().toISOString();
        saveGdriveConfig({
          ...updatedCfg,
          fileId: remoteMeta.id,
          lastSyncAt: nowIso,
          lastRemoteUpdatedAt: remoteData?.meta?.updatedAt || remoteMeta.modifiedTime || nowIso
        });
        store.importFullJson(remoteData, { fromDrive: true });
        setGdriveUiState({ status: 'synced', error: null, conflict: null });
        return;
      }

      if (direction === 'UPLOAD') {
        const uploaded = await uploadGdrivePortfolio(token, {
          fileId: remoteMeta.id,
          folderId,
          payload: store.getData()
        });
        const nowIso = new Date().toISOString();
        saveGdriveConfig({
          ...updatedCfg,
          fileId: uploaded?.id || remoteMeta.id,
          lastSyncAt: nowIso,
          lastRemoteUpdatedAt: store.getData().meta.updatedAt || nowIso
        });
        setGdriveUiState({ status: 'synced', error: null, conflict: null });
        if (!silent) store.showToast('Google Drive conectado y actualizado con tus últimos cambios.');
        return;
      }

      // IN_SYNC
      saveGdriveConfig({
        ...updatedCfg,
        fileId: remoteMeta.id,
        lastSyncAt: new Date().toISOString(),
        lastRemoteUpdatedAt: remoteData?.meta?.updatedAt || remoteMeta.modifiedTime || null
      });
      setGdriveUiState({ status: 'synced', error: null, conflict: null });
      if (!silent) store.showToast('Google Drive conectado y sincronizado.');
    } catch (err) {
      setGdriveUiState({
        status: 'error',
        error: err.message || 'No se pudo conectar con Google Drive.'
      });
      if (!silent) store.showToast(err.message || 'No se pudo conectar con Google Drive.', 'error');
    } finally {
      gdriveSyncInFlight = false;
    }
  }

  function syncWithGoogleDriveIfSessionActive() {
    const cfg = loadGdriveConfig();
    if (!cfg.clientId || !hasValidGdriveToken()) return Promise.resolve();
    if (store.getUi().gdrive?.status === 'conflict') return Promise.resolve();
    return connectAndSyncGoogleDrive(cfg.clientId, cfg.autoSync !== false, { silent: true });
  }

  let warnedExpiredDriveToast = false;
  function scheduleDriveAutoSync() {
    const cfg = loadGdriveConfig();
    if (!cfg.autoSync) return;
    if (!hasValidGdriveToken()) {
      if (cfg.clientId && !warnedExpiredDriveToast) {
        warnedExpiredDriveToast = true;
        store.showToast('Cambios guardados aquí. Pulsa "Drive ↑ Subir" arriba para enviarlos a Google Drive.', 'info');
      }
      return;
    }
    warnedExpiredDriveToast = false;
    if (store.getUi().gdrive?.status === 'conflict') return;
    setGdriveUiState({ status: 'pending', error: null });
    if (gdriveAutoSyncTimer) clearTimeout(gdriveAutoSyncTimer);
    gdriveAutoSyncTimer = setTimeout(() => {
      pushToGoogleDrive({ silent: true });
    }, 2500);
  }

  function disconnectGoogleDrive() {
    if (gdriveAutoSyncTimer) clearTimeout(gdriveAutoSyncTimer);
    clearGdriveSessionToken();
    setGdriveUiState({ status: 'disconnected', error: null, conflict: null });
    store.showToast('Sesión de Google Drive desconectada.');
  }

  async function handleOptionsXlsxFile(file) {
    try {
      const buf = await file.arrayBuffer();
      const prevRows = store.getData().options.rows || [];
      const parsed = await parseOptionsTrackerXlsx(buf, prevRows);
      const todayIso = new Date().toISOString().slice(0, 10);
      store.updateData((d) => {
        d.options.lastUploadName = file.name;
        d.options.lastUploadAt = todayIso;
        d.options.columns = parsed.columns;
        d.options.rows = parsed.rows;
      }, true, {
        audit: {
          category: 'Opciones',
          action: `Carga Excel Opciones (${file.name})`,
          detail: `${parsed.stats.total} oper. procesadas (${parsed.stats.newCount} nuevas)`,
          source: 'Plantilla XLSX'
        }
      });
      store.updateUi((u) => {
        u.optionsFilter.syncNotice = `${parsed.stats.total} operaciones procesadas desde "${parsed.sheetName}" (${parsed.stats.existingCount} ya registradas, ${parsed.stats.newCount} nuevas).`;
        u.toast = { type: 'success', message: `Plantilla de Opciones sincronizada (${parsed.stats.total} oper.)` };
      });
    } catch (err) {
      store.showToast(err.message || 'Error al procesar el archivo Excel de Opciones.', 'error');
    }
  }

  async function handleDividendsXlsxFile(file) {
    try {
      const buf = await file.arrayBuffer();
      const prevRows = store.getData().dividends.rows || [];
      const parsed = await parseDividendsTrackerXlsx(buf, prevRows);
      const todayIso = new Date().toISOString().slice(0, 10);
      store.updateData((d) => {
        d.dividends.lastUploadName = file.name;
        d.dividends.lastUploadAt = todayIso;
        d.dividends.columns = parsed.columns;
        d.dividends.rows = parsed.rows;
      }, true, {
        audit: {
          category: 'Dividendos',
          action: `Carga Excel Dividendos (${file.name})`,
          detail: `${parsed.stats.total} registros (${parsed.stats.newCount} nuevos)`,
          source: 'Plantilla XLSX'
        }
      });
      store.updateUi((u) => {
        u.dividendsFilter.syncNotice = `${parsed.stats.total} registros sincronizados desde "${parsed.sheetName}" (${parsed.stats.existingCount} ya registrados, ${parsed.stats.newCount} nuevos).`;
        u.toast = { type: 'success', message: `Plantilla de Dividendos sincronizada (${parsed.stats.total} filas)` };
      });
    } catch (err) {
      store.showToast(err.message || 'Error al procesar el archivo Excel de Dividendos.', 'error');
    }
  }

  // Delegación global de clics
  mountNode.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) {
      if (store.getUi().openDropdown && !e.target.closest('.ag-dropdown-panel')) {
        store.updateUi((u) => { u.openDropdown = null; });
      }
      return;
    }

    const action = actionEl.getAttribute('data-action');

    if (action === 'toggle-dropdown') {
      e.stopPropagation();
      const id = actionEl.getAttribute('data-dropdown-id');
      store.updateUi((u) => {
        u.openDropdown = u.openDropdown === id ? null : id;
      });
      return;
    }

    if (action === 'switch-tab') {
      hideTooltip();
      const tab = actionEl.getAttribute('data-tab');
      store.updateUi((u) => {
        u.activeTab = tab;
        u.openDropdown = null;
      });
      if (tab === 'bitcoin' && !store.getUi().btcChart?.collapsed) {
        loadBitcoinHistory(store.getUi().btcChart?.range || '1Y');
      }
      return;
    }

    if (action === 'set-global-currency') {
      const currency = actionEl.getAttribute('data-currency');
      store.updateData((d) => { d.meta.displayCurrency = currency; });
      return;
    }

    if (action === 'toggle-theme') {
      store.updateData((d) => {
        d.meta.theme = d.meta.theme === 'light' ? 'dark' : 'light';
      });
      return;
    }

    // Google Drive Sync
    if (action === 'open-gdrive-modal') {
      store.updateUi((u) => {
        u.openDropdown = null;
        u.modal = { type: 'GDRIVE_SYNC' };
      });
      return;
    }

    if (action === 'gdrive-quick-sync') {
      const cfg = loadGdriveConfig();
      if (!cfg.clientId) {
        store.updateUi((u) => {
          u.openDropdown = null;
          u.modal = { type: 'GDRIVE_SYNC' };
        });
        return;
      }
      connectAndSyncGoogleDrive(cfg.clientId, cfg.autoSync !== false, { silent: false });
      return;
    }

    if (action === 'gdrive-push-now') {
      pushToGoogleDrive({ silent: false });
      return;
    }

    if (action === 'gdrive-pull-now') {
      pullFromGoogleDrive({ silent: false });
      return;
    }

    if (action === 'gdrive-disconnect') {
      disconnectGoogleDrive();
      return;
    }

    if (action === 'gdrive-resolve-use-remote') {
      const conflict = store.getUi().gdrive?.conflict;
      if (!conflict?.remoteData) return;
      const cfg = loadGdriveConfig();
      const nowIso = new Date().toISOString();
      saveGdriveConfig({
        ...cfg,
        fileId: conflict.remoteFileId || cfg.fileId,
        lastSyncAt: nowIso,
        lastRemoteUpdatedAt: conflict.remoteData?.meta?.updatedAt || conflict.remoteModifiedTime || nowIso
      });
      store.importFullJson(conflict.remoteData, { fromDrive: true });
      setGdriveUiState({ status: 'synced', error: null, conflict: null });
      return;
    }

    if (action === 'gdrive-resolve-use-local') {
      setGdriveUiState({ conflict: null });
      pushToGoogleDrive({ silent: false });
      return;
    }

    if (action === 'copy-gdrive-origin' || action === 'copy-gdrive-mobile-link') {
      const text = actionEl.getAttribute(action === 'copy-gdrive-origin' ? 'data-origin' : 'data-url') || '';
      if (text && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(
          () => store.showToast(action === 'copy-gdrive-origin' ? 'Origen copiado al portapapeles.' : 'Enlace móvil copiado al portapapeles.'),
          () => store.showToast('No se pudo copiar automáticamente; cópialo manualmente.', 'info')
        );
      } else {
        store.showToast('Portapapeles no disponible en este contexto.', 'info');
      }
      return;
    }

    if (action === 'download-app-html') {
      const styleEl = document.getElementById('fm-core-styles');
      const scriptEl = document.getElementById('fm-core-script');
      if (!styleEl || !scriptEl) {
        store.showToast('Descarga directa disponible desde la versión empaquetada.', 'info');
        return;
      }
      const cleanHtml = [
        '<!DOCTYPE html>',
        '<html lang="es">',
        '<head>',
        '  <meta charset="UTF-8" />',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '  <title>Finance Manager — Gestión Patrimonial & Operativa Cuantitativa</title>',
        '  <meta name="theme-color" content="#1B365D" />',
        '  <meta name="apple-mobile-web-app-capable" content="yes" />',
        '  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
        '  <meta name="apple-mobile-web-app-title" content="Finance Manager" />',
        "  <link rel=\"icon\" href=\"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%231B365D'/><text x='16' y='21' text-anchor='middle' font-family='sans-serif' font-size='14' font-weight='bold' fill='white'>FM</text></svg>\" />",
        '  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></scr' + 'ipt>',
        '  <style id="fm-core-styles">',
        styleEl.textContent || '',
        '  </style>',
        '</head>',
        '<body class="m-0 p-0">',
        '  <div id="app-shell" class="theme-dark"></div>',
        '  <script id="fm-core-script">',
        scriptEl.textContent || '',
        '  </scr' + 'ipt>',
        '</body>',
        '</html>',
        ''
      ].join('\n');
      downloadTextFile('index.html', cleanHtml, 'text/html;charset=utf-8');
      store.updateUi((u) => {
        u.openDropdown = null;
        u.toast = { type: 'success', message: 'Descargado index.html listo para abrir o publicar en HTTPS.' };
      });
      return;
    }

    if (action === 'export-full-json') {
      exportToJsonFile(`finance_manager_${new Date().toISOString().slice(0, 10)}.json`, store.getData());
      store.updateUi((u) => { u.openDropdown = null; });
      return;
    }

    if (action === 'export-change-track-xlsx') {
      const sheets = buildChangeTrackWorkbookSheets(store.getData(), loadGdriveConfig());
      const todayIso = new Date().toISOString().slice(0, 10);
      downloadXlsxFile(`finance_manager_track_cambios_${todayIso}.xlsx`, sheets);
      store.showToast('Excel (.xlsx) con el track de cambios descargado.');
      return;
    }

    if (action === 'export-movements-xlsx') {
      const scope = (actionEl.getAttribute('data-scope') || 'ALL').toUpperCase();
      const sheets = buildDetailedMovementsWorkbookSheets(store.getData(), scope);
      const todayIso = getCurrentSpainDateIso();
      const fileMap = {
        EQUITIES: `finance_manager_movimientos_acciones_${todayIso}.xlsx`,
        BITCOIN: `finance_manager_movimientos_bitcoin_${todayIso}.xlsx`,
        LIQUIDITY: `finance_manager_movimientos_liquidez_${todayIso}.xlsx`,
        ALL: `finance_manager_historico_movimientos_${todayIso}.xlsx`
      };
      const labelMap = {
        EQUITIES: 'Histórico detallado de Acciones (.xlsx) descargado.',
        BITCOIN: 'Histórico detallado de Bitcoin (.xlsx) descargado.',
        LIQUIDITY: 'Histórico detallado de Liquidez (.xlsx) descargado.',
        ALL: 'Histórico detallado de Acciones, Bitcoin y Liquidez (.xlsx) descargado.'
      };
      downloadXlsxFile(fileMap[scope] || fileMap.ALL, sheets);
      store.updateUi((u) => {
        u.openDropdown = null;
        u.toast = { type: 'success', message: labelMap[scope] || labelMap.ALL, ts: Date.now() };
      });
      return;
    }

    if (action === 'force-app-update') {
      store.updateUi((u) => { u.openDropdown = null; });
      if (typeof window === 'undefined') return;
      (async () => {
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
              await reg.update();
              if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          }
          await fetch(window.location.href, { cache: 'reload' }).catch(() => null);
        } catch {
          // Recargar igualmente
        }
        window.location.reload();
      })();
      return;
    }

    // Dashboard: Activar/Desactivar las 4 tarjetas KPI superiores
    if (action === 'toggle-dash-kpi') {
      const kpiKey = actionEl.getAttribute('data-kpi');
      store.updateData((d) => {
        d.meta.dashboardKpis[kpiKey] = !d.meta.dashboardKpis[kpiKey];
      });
      return;
    }

    // Dashboard: Gráfico Unificado de Distribución
    if (action === 'dist-select-all') {
      const gp = computeGlobalPortfolio(store.getData());
      const concept = store.getUi().distConcept;
      store.updateUi((u) => {
        u.distSelectedKeys[concept] = (gp.distributions[concept] || []).map((i) => i.key);
      });
      return;
    }

    if (action === 'dist-select-top5') {
      const gp = computeGlobalPortfolio(store.getData());
      store.updateUi((u) => {
        u.distSelectedKeys.position = (gp.distributions.position || []).slice(0, 5).map((i) => i.key);
      });
      return;
    }

    if (action === 'toggle-dash-section') {
      hideTooltip();
      const sec = actionEl.getAttribute('data-section');
      if (sec) {
        store.updateUi((u) => {
          const cur = u.dashCollapsed || { dist: false, norm: false, wealth: false, income: false };
          u.dashCollapsed = { ...cur, [sec]: !cur[sec] };
          if (sec === 'dist' && !cur[sec] && u.openDropdown === 'dist-subconcepts') {
            u.openDropdown = null;
          }
        });
      }
      return;
    }

    if (action === 'set-bench-range') {
      const r = actionEl.getAttribute('data-range');
      store.updateUi((u) => { u.benchRange = r; });
      return;
    }

    if (action === 'set-wealth-range') {
      const r = actionEl.getAttribute('data-range');
      store.updateUi((u) => { u.wealthRange = r; });
      return;
    }

    if (action === 'open-wealth-event-modal') {
      store.updateUi((u) => {
        u.modal = { type: 'ADD_WEALTH_EVENT', defaultDate: getCurrentSpainDateIso() };
      });
      return;
    }

    if (action === 'toggle-indicator') {
      const ind = actionEl.getAttribute('data-indicator');
      store.updateUi((u) => {
        u.activeIndicators[ind] = !u.activeIndicators[ind];
      });
      return;
    }

    if (action === 'open-snapshot-modal') {
      store.updateUi((u) => { u.modal = { type: 'ADD_SNAPSHOT' }; });
      return;
    }

    if (action === 'set-income-range') {
      const r = actionEl.getAttribute('data-range');
      store.updateUi((u) => { u.incomeRange = r; });
      return;
    }

    // Acciones
    if (action === 'toggle-eq-kpi') {
      const kpiKey = actionEl.getAttribute('data-kpi');
      store.updateData((d) => {
        d.equitiesConfig.visibleKpis[kpiKey] = !d.equitiesConfig.visibleKpis[kpiKey];
      });
      return;
    }

    if (action === 'sync-official-quotes') {
      syncOfficialQuotes(false);
      return;
    }

    if (action === 'open-quotes-config-modal') {
      store.updateUi((u) => { u.modal = { type: 'QUOTES_FEED_CONFIG' }; });
      return;
    }

    if (action === 'set-eq-mv-mode') {
      const mode = actionEl.getAttribute('data-mode');
      store.updateData((d) => { d.equitiesConfig.marketValueMode = mode; });
      return;
    }

    if (action === 'sort-eq-column') {
      const colKey = actionEl.getAttribute('data-col');
      const isTextCol = colKey === 'ticker' || colKey === 'sector' || colKey === 'currency' || colKey === 'broker';
      store.updateUi((u) => {
        const cur = u.eqSort || { key: 'marketValue', dir: 'desc' };
        if (cur.key === colKey) {
          u.eqSort = { key: colKey, dir: cur.dir === 'asc' ? 'desc' : 'asc' };
        } else {
          u.eqSort = { key: colKey, dir: isTextCol ? 'asc' : 'desc' };
        }
      });
      return;
    }

    if (action === 'open-add-equity-modal') {
      store.updateUi((u) => { u.modal = { type: 'ADD_EQUITY', pre2027: true }; });
      return;
    }

    if (action === 'open-update-equity-modal') {
      const id = actionEl.getAttribute('data-id');
      store.updateUi((u) => { u.modal = { type: 'UPDATE_EQUITY', id, subMode: 'ADD_LOT', pre2027: false }; });
      return;
    }

    if (action === 'set-update-eq-mode') {
      const mode = actionEl.getAttribute('data-mode');
      const pos = store.getData().equities.find((p) => p.id === store.getUi().modal?.id);
      store.updateUi((u) => {
        if (u.modal) {
          u.modal.subMode = mode;
          u.modal.pre2027 = mode === 'EDIT_DIRECT' ? Boolean(pos?.pre2027) : false;
        }
      });
      return;
    }

    if (action === 'delete-equity') {
      const id = actionEl.getAttribute('data-id');
      store.updateUi((u) => { u.modal = { type: 'CONFIRM_DELETE_EQUITY', id }; });
      return;
    }

    if (action === 'confirm-delete-equity') {
      const id = actionEl.getAttribute('data-id');
      const pos = store.getData().equities.find((p) => p.id === id);
      if (!pos) {
        store.updateUi((u) => { u.modal = null; });
        return;
      }
      store.mutateEquitiesWithUndo(
        `Eliminación de ${pos.ticker}`,
        (d) => {
          d.equities = d.equities.filter((p) => p.id !== id);
        },
        `${formatNumberEU(pos.shares, 2)} acc. · Compra ${formatCurrencyEU(pos.avgPrice, pos.currency)} · ${pos.broker || '—'}`
      );
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `${pos.ticker} eliminada de la cartera (puedes usar ↶ Deshacer).` };
      });
      return;
    }

    if (action === 'undo-equity-change') {
      store.undoLastEquityChange();
      return;
    }

    if (action === 'set-eq-range') {
      const r = actionEl.getAttribute('data-range');
      store.updateUi((u) => { u.eqRange = r; });
      return;
    }

    if (action === 'toggle-eq-indicator') {
      const ind = actionEl.getAttribute('data-indicator');
      store.updateUi((u) => {
        u.eqIndicators[ind] = !u.eqIndicators[ind];
      });
      return;
    }

    if (action === 'export-equities-csv') {
      const gp = computeGlobalPortfolio(store.getData());
      const csv = serializeToCsv(
        [
          { key: 'ticker', label: 'Ticker' },
          { key: 'name', label: 'Name' },
          { key: 'sector', label: 'Sector' },
          { key: 'shares', label: 'Shares' },
          { key: 'avgPrice', label: 'AvgPrice' },
          { key: 'currentPrice', label: 'CurrentPrice' },
          { key: 'currency', label: 'Currency' },
          { key: 'broker', label: 'Broker' },
          { key: 'purchaseDateLabel', label: 'PurchaseDate' }
        ],
        gp.equities.sortedPositions.map((p) => ({
          ...p,
          purchaseDateLabel: p.pre2027 || !p.purchaseDate ? 'Compra anterior a 2027' : p.purchaseDate
        }))
      );
      downloadTextFile('acciones_cartera.csv', csv, 'text/csv;charset=utf-8');
      return;
    }

    // Bitcoin
    if (action === 'set-btc-chart-pair') {
      const pair = actionEl.getAttribute('data-pair') || 'BOTH';
      store.updateUi((u) => {
        if (!u.btcChart) u.btcChart = { pair: 'BOTH', range: '1Y', logScale: false, showAvgBuy: true, collapsed: false, loading: false, error: null };
        u.btcChart.pair = pair;
      });
      return;
    }

    if (action === 'set-btc-chart-range') {
      const range = actionEl.getAttribute('data-range') || '1Y';
      loadBitcoinHistory(range);
      return;
    }

    if (action === 'toggle-btc-chart-log') {
      store.updateUi((u) => {
        if (!u.btcChart) u.btcChart = { pair: 'BOTH', range: '1Y', logScale: false, showAvgBuy: true, collapsed: false, loading: false, error: null };
        u.btcChart.logScale = !u.btcChart.logScale;
      });
      return;
    }

    if (action === 'toggle-btc-chart-avg') {
      store.updateUi((u) => {
        if (!u.btcChart) u.btcChart = { pair: 'BOTH', range: '1Y', logScale: false, showAvgBuy: true, collapsed: false, loading: false, error: null };
        u.btcChart.showAvgBuy = !u.btcChart.showAvgBuy;
      });
      return;
    }

    if (action === 'refresh-btc-chart') {
      loadBitcoinHistory(store.getUi().btcChart?.range || '1Y', { forceRefresh: true });
      return;
    }

    if (action === 'toggle-btc-chart-collapse') {
      const willExpand = Boolean(store.getUi().btcChart?.collapsed);
      store.updateUi((u) => {
        if (!u.btcChart) u.btcChart = { pair: 'BOTH', range: '1Y', logScale: false, showAvgBuy: true, collapsed: false, loading: false, error: null };
        u.btcChart.collapsed = !u.btcChart.collapsed;
      });
      if (willExpand) {
        loadBitcoinHistory(store.getUi().btcChart?.range || '1Y');
      }
      return;
    }

    if (action === 'sort-btc-column') {
      const colKey = actionEl.getAttribute('data-col');
      const isTextCol = colKey === 'type' || colKey === 'date' || colKey === 'currency' || colKey === 'custody' || colKey === 'notes';
      store.updateUi((u) => {
        const curSort = u.btcSort || { key: 'date', dir: 'desc' };
        if (curSort.key === colKey) {
          u.btcSort = { key: colKey, dir: curSort.dir === 'asc' ? 'desc' : 'asc' };
        } else {
          u.btcSort = { key: colKey, dir: isTextCol ? 'asc' : 'desc' };
        }
      });
      return;
    }

    if (action === 'open-btc-tx-modal') {
      store.updateUi((u) => { u.modal = { type: 'BTC_TX', pre2027: false }; });
      return;
    }

    if (action === 'edit-btc-tx') {
      const id = actionEl.getAttribute('data-id');
      const tx = store.getData().bitcoin.transactions.find((t) => t.id === id);
      store.updateUi((u) => { u.modal = { type: 'BTC_TX', id, pre2027: Boolean(tx?.pre2027) }; });
      return;
    }

    if (action === 'delete-btc-tx') {
      const id = actionEl.getAttribute('data-id');
      const tx = store.getData().bitcoin.transactions.find((t) => t.id === id);
      store.updateData((d) => {
        d.bitcoin.transactions = d.bitcoin.transactions.filter((t) => t.id !== id);
      }, true, {
        audit: {
          category: 'Bitcoin',
          action: 'Eliminación de operación BTC',
          detail: tx ? `${tx.type} ${tx.amountBtc} BTC @ ${formatCurrencyEU(tx.unitPrice, tx.currency)}` : '',
          source: 'Edición usuario'
        }
      });
      store.showToast('Operación de Bitcoin eliminada.');
      return;
    }

    if (action === 'export-btc-csv') {
      const txs = store.getData().bitcoin.transactions;
      const csv = serializeToCsv(
        [
          { key: 'type', label: 'Tipo' },
          { key: 'dateLabel', label: 'Fecha' },
          { key: 'amountBtc', label: 'BTC' },
          { key: 'unitPrice', label: 'PrecioUnitario' },
          { key: 'currency', label: 'Divisa' },
          { key: 'fee', label: 'Comision' },
          { key: 'custody', label: 'Custodia' },
          { key: 'notes', label: 'Notas' }
        ],
        txs.map((t) => ({ ...t, dateLabel: t.pre2027 || !t.date ? 'Anterior a 2027' : t.date }))
      );
      downloadTextFile('bitcoin_operaciones.csv', csv, 'text/csv;charset=utf-8');
      return;
    }

    // Liquidez
    if (action === 'open-cash-modal') {
      store.updateUi((u) => { u.modal = { type: 'CASH_ACCOUNT' }; });
      return;
    }

    if (action === 'edit-cash-account') {
      const id = actionEl.getAttribute('data-id');
      store.updateUi((u) => { u.modal = { type: 'CASH_ACCOUNT', id }; });
      return;
    }

    if (action === 'quick-adjust-cash') {
      const id = actionEl.getAttribute('data-id');
      const acc = store.getData().liquidity.find((a) => a.id === id);
      if (!acc) return;
      store.updateUi((u) => {
        u.modal = {
          type: 'QUICK_NUMBER',
          target: 'CASH_BALANCE',
          id,
          title: `Ajuste Manual · ${acc.broker}`,
          label: `Nuevo saldo efectivo (${acc.currency}) en ${acc.accountName}`,
          initialValue: formatNumberEU(acc.balance, 2),
          defaultDate: getCurrentSpainDateIso(),
          hint: 'Actualiza aquí manualmente tras cobrar/pagar primas de opciones o dividendos.'
        };
      });
      return;
    }

    if (action === 'sort-liq-column') {
      const colKey = actionEl.getAttribute('data-col');
      const isTextCol = colKey === 'broker' || colKey === 'accountName' || colKey === 'currency' || colKey === 'lastUpdated' || colKey === 'notes';
      store.updateUi((u) => {
        const curSort = u.liqSort || { key: 'eurValue', dir: 'desc' };
        if (curSort.key === colKey) {
          u.liqSort = { key: colKey, dir: curSort.dir === 'asc' ? 'desc' : 'asc' };
        } else {
          u.liqSort = { key: colKey, dir: isTextCol ? 'asc' : 'desc' };
        }
      });
      return;
    }

    if (action === 'delete-cash-account') {
      const id = actionEl.getAttribute('data-id');
      store.updateUi((u) => { u.modal = { type: 'CONFIRM_DELETE_CASH_ACCOUNT', id }; });
      return;
    }

    if (action === 'confirm-delete-cash-account') {
      const id = actionEl.getAttribute('data-id');
      const acc = store.getData().liquidity.find((a) => a.id === id);
      if (!acc) {
        store.updateUi((u) => { u.modal = null; });
        return;
      }
      store.mutateLiquidityWithUndo(
        `Eliminación de ${acc.broker}`,
        (d) => {
          d.liquidity = d.liquidity.filter((a) => a.id !== id);
        },
        `${acc.accountName || 'Cuenta'} · ${formatCurrencyEU(acc.balance, acc.currency)}`
      );
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `${acc.broker} (${acc.accountName}) eliminada (puedes usar ↶ Deshacer).` };
      });
      return;
    }

    if (action === 'toggle-cash-include-return') {
      const id = actionEl.getAttribute('data-id');
      const acc = store.getData().liquidity.find((a) => a.id === id);
      if (!acc) return;
      const nextVal = acc.includeInReturn === false;
      store.mutateLiquidityWithUndo(
        `${nextVal ? 'Incluir en' : 'Excluir de'} rentabilidad (${acc.broker})`,
        (d) => {
          const item = d.liquidity.find((a) => a.id === id);
          if (item) item.includeInReturn = nextVal;
        },
        `${acc.accountName || 'Cuenta'} → ${nextVal ? 'Capital de Inversión' : 'Liquidez Personal (excl.)'}`
      );
      store.updateUi((u) => {
        u.toast = {
          type: 'success',
          message: `${acc.broker} (${acc.accountName}): ${nextVal ? 'incluida en rentabilidad / colateral' : 'excluida de rentabilidad (solo Patrimonio Neto)'}.`
        };
      });
      return;
    }

    if (action === 'undo-liquidity-change') {
      store.undoLastLiquidityChange();
      return;
    }

    if (action === 'export-liquidity-csv') {
      const csv = serializeToCsv(
        [
          { key: 'broker', label: 'Broker' },
          { key: 'accountName', label: 'Cuenta' },
          { key: 'currency', label: 'Divisa' },
          { key: 'balance', label: 'Saldo' },
          { key: 'apy', label: 'TAE' },
          { key: 'includeInReturn', label: 'EnRentabilidad' },
          { key: 'lastUpdated', label: 'Actualizado' }
        ],
        store.getData().liquidity.map((a) => ({
          ...a,
          includeInReturn: a.includeInReturn !== false ? 'Sí' : 'No'
        }))
      );
      downloadTextFile('liquidez_cuentas.csv', csv, 'text/csv;charset=utf-8');
      return;
    }

    if (action === 'set-liq-chart-mode') {
      const mode = actionEl.getAttribute('data-mode');
      if (mode === 'BOTH' || mode === 'CASH' || mode === 'PCT') {
        hideTooltip();
        store.updateUi((u) => {
          u.liqChart = { ...(u.liqChart || {}), mode };
        });
      }
      return;
    }

    if (action === 'set-liq-chart-scope') {
      const scope = actionEl.getAttribute('data-scope');
      if (scope === 'TOTAL' || scope === 'INVESTED') {
        hideTooltip();
        store.updateUi((u) => {
          u.liqChart = { ...(u.liqChart || {}), scope };
        });
      }
      return;
    }

    if (action === 'set-liq-chart-range') {
      const range = actionEl.getAttribute('data-range') || 'ALL';
      hideTooltip();
      store.updateUi((u) => {
        u.liqChart = { ...(u.liqChart || {}), range };
      });
      return;
    }

    if (action === 'toggle-liq-chart-collapse') {
      hideTooltip();
      store.updateUi((u) => {
        const cur = u.liqChart || { mode: 'BOTH', scope: 'TOTAL', range: 'ALL', collapsed: false };
        u.liqChart = { ...cur, collapsed: !cur.collapsed };
      });
      return;
    }

    if (action === 'open-cash-history-modal') {
      store.updateUi((u) => {
        u.modal = { type: 'CASH_HISTORY_ENTRY', date: getCurrentSpainDateIso() };
      });
      return;
    }

    if (action === 'delete-cash-history-point') {
      const dt = actionEl.getAttribute('data-date');
      if (!dt) return;
      store.updateData(
        (d) => {
          deleteCashHistoryPoint(d, dt);
        },
        true,
        {
          skipWealthSnapshot: dt === getCurrentSpainDateIso(),
          audit: {
            category: 'Liquidez',
            action: `Eliminar corte histórico (${formatDateEU(dt)})`,
            detail: 'Eliminado del historial de efectivo',
            source: 'Edición usuario'
          }
        }
      );
      store.showToast(`Corte histórico del ${formatDateEU(dt)} eliminado.`, 'info');
      return;
    }

    // Opciones
    if (action === 'toggle-opt-section') {
      hideTooltip();
      const sec = actionEl.getAttribute('data-section');
      if (sec) {
        store.updateUi((u) => {
          const cur = u.optCollapsed || { risk: false, underlying: false, list: false };
          u.optCollapsed = { ...cur, [sec]: !cur[sec] };
          if (sec === 'list' && !cur[sec] && u.openDropdown === 'opt-columns') {
            u.openDropdown = null;
          }
        });
      }
      return;
    }

    if (action === 'set-opt-risk-period') {
      const period = actionEl.getAttribute('data-period') === 'CUSTOM' ? 'CUSTOM' : 'ALL';
      store.updateUi((u) => {
        const cur = u.optRiskChart || {};
        u.optRiskChart = {
          ...cur,
          periodMode: period,
          customStart: cur.customStart && cur.customStart >= '2026-09-15' ? cur.customStart : '2026-09-15'
        };
      });
      return;
    }

    if (action === 'reset-opt-risk-custom-dates') {
      store.updateUi((u) => {
        u.optRiskChart = {
          ...(u.optRiskChart || {}),
          periodMode: 'CUSTOM',
          customStart: '2026-09-15',
          customEnd: null
        };
      });
      return;
    }

    if (action === 'set-opt-risk-base') {
      const base = actionEl.getAttribute('data-base') === 'LIQUIDITY' ? 'LIQUIDITY' : 'PORTFOLIO';
      store.updateUi((u) => {
        u.optRiskChart = { ...(u.optRiskChart || {}), baseMode: base };
      });
      return;
    }

    if (action === 'set-opt-risk-granularity') {
      const gran = actionEl.getAttribute('data-granularity') || 'WEEKLY';
      store.updateUi((u) => {
        u.optRiskChart = { ...(u.optRiskChart || {}), granularity: gran };
      });
      return;
    }

    if (action === 'set-opt-risk-mode') {
      const mode = actionEl.getAttribute('data-mode') || 'TOTAL';
      store.updateUi((u) => {
        u.optRiskChart = { ...(u.optRiskChart || {}), riskMode: mode };
      });
      return;
    }

    if (action === 'toggle-opt-risk-peak') {
      store.updateUi((u) => {
        const curCfg = u.optRiskChart || { granularity: 'WEEKLY', riskMode: 'TOTAL', showPeak: true };
        u.optRiskChart = { ...curCfg, showPeak: !curCfg.showPeak };
      });
      return;
    }

    if (action === 'sort-opt-column') {
      const colKey = actionEl.getAttribute('data-col');
      const numericCols = new Set(['I', 'J', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB', 'AC', 'AD', 'AL', 'AM', 'AN', 'AP', 'AQ', 'AR', 'AS']);
      const defaultDir = numericCols.has(colKey) ? 'desc' : 'asc';
      store.updateUi((u) => {
        const curSort = u.optSort || { key: null, dir: 'asc' };
        if (curSort.key === colKey) {
          u.optSort = { key: colKey, dir: curSort.dir === 'asc' ? 'desc' : 'asc' };
        } else {
          u.optSort = { key: colKey, dir: defaultDir };
        }
      });
      return;
    }

    if (action === 'reset-options-filters') {
      store.updateUi((u) => {
        u.optionsFilter.month = 'ALL';
        u.optionsFilter.ticker = 'ALL';
        u.optionsFilter.strategy = 'ALL';
        u.optionsFilter.status = 'ALL';
      });
      return;
    }

    if (action === 'opt-cols-preset') {
      const preset = actionEl.getAttribute('data-preset');
      store.updateData((d) => {
        d.options.mobileView = false;
        if (preset === 'ALL') d.options.visibleColumns = d.options.columns.map(([k]) => k);
        else if (preset === 'COMPACT') d.options.visibleColumns = ['B', 'C', 'E', 'F', 'G', 'H', 'K', 'L', 'O', 'U', 'Y', 'Z', 'AB', 'AD'];
        else d.options.visibleColumns = [...DEFAULT_OPTIONS_VISIBLE_COLS];
      });
      return;
    }

    if (action === 'export-options-csv') {
      const d = store.getData();
      const headers = d.options.columns.map(([key, label]) => ({ key, label: label.replace(/\n/g, ' ') }));
      const csv = serializeToCsv(headers, d.options.rows);
      downloadTextFile('tracker_options_export.csv', csv, 'text/csv;charset=utf-8');
      return;
    }

    // Dividendos
    if (action === 'toggle-div-section') {
      hideTooltip();
      const sec = actionEl.getAttribute('data-section');
      if (sec) {
        store.updateUi((u) => {
          const cur = u.divCollapsed || { company: false, list: false };
          u.divCollapsed = { ...cur, [sec]: !cur[sec] };
          if (sec === 'list' && !cur[sec] && u.openDropdown === 'div-columns') {
            u.openDropdown = null;
          }
        });
      }
      return;
    }

    if (action === 'sort-div-column') {
      const colKey = actionEl.getAttribute('data-col');
      const numericCols = new Set(['G', 'H', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X']);
      const defaultDir = numericCols.has(colKey) ? 'desc' : 'asc';
      store.updateUi((u) => {
        const curSort = u.divSort || { key: null, dir: 'asc' };
        if (curSort.key === colKey) {
          u.divSort = { key: colKey, dir: curSort.dir === 'asc' ? 'desc' : 'asc' };
        } else {
          u.divSort = { key: colKey, dir: defaultDir };
        }
      });
      return;
    }

    if (action === 'reset-dividends-filters') {
      store.updateUi((u) => {
        u.dividendsFilter.month = 'ALL';
        u.dividendsFilter.ticker = 'ALL';
        u.dividendsFilter.stage = 'ALL';
        u.dividendsFilter.inPortfolio = 'ALL';
      });
      return;
    }

    if (action === 'div-cols-preset') {
      const preset = actionEl.getAttribute('data-preset');
      store.updateData((d) => {
        d.dividends.mobileView = false;
        if (preset === 'ALL') d.dividends.visibleColumns = d.dividends.columns.map(([k]) => k);
        else if (preset === 'COMPACT') d.dividends.visibleColumns = ['B', 'C', 'D', 'E', 'G', 'I', 'J', 'K', 'M', 'N', 'W', 'X'];
        else d.dividends.visibleColumns = [...DEFAULT_DIVIDENDS_VISIBLE_COLS];
      });
      return;
    }

    if (action === 'export-dividends-csv') {
      const d = store.getData();
      const headers = d.dividends.columns.map(([key, label]) => ({ key, label }));
      const csv = serializeToCsv(headers, d.dividends.rows);
      downloadTextFile('tracker_dividends_export.csv', csv, 'text/csv;charset=utf-8');
      return;
    }

    // Cerrar modales
    if (action === 'close-modal') {
      store.updateUi((u) => { u.modal = null; });
      return;
    }
    if (action === 'backdrop-close-modal' && e.target === actionEl) {
      store.updateUi((u) => { u.modal = null; });
      return;
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const ui = store.getUi();
      if (ui.modal || ui.openDropdown) {
        store.updateUi((u) => {
          u.modal = null;
          u.openDropdown = null;
        });
      }
    }
  });

  // Delegación de cambios en selects, checkboxes e inputs de archivo
  mountNode.addEventListener('change', async (e) => {
    const el = e.target;

    // Dashboard selects
    if (el.id === 'dash-global-kpi-period') {
      hideTooltip();
      const val = el.value;
      if (val && val !== 'CUSTOM') {
        store.updateData((d) => {
          d.meta.dashboardKpiPeriods = {
            returnPerf: val,
            netIncome: val,
            maxDrawdown: val
          };
        });
      }
      return;
    }

    if (el.getAttribute('data-action') === 'set-dash-card-period') {
      hideTooltip();
      const kpi = el.getAttribute('data-kpi');
      const val = el.value;
      store.updateData((d) => {
        d.meta.dashboardKpiPeriods[kpi] = val;
      });
      return;
    }

    if (el.id === 'dist-concept-select') {
      const nextConcept = el.value;
      const gp = computeGlobalPortfolio(store.getData());
      store.updateUi((u) => {
        u.distConcept = nextConcept;
        if (!Array.isArray(u.distSelectedKeys[nextConcept]) || !u.distSelectedKeys[nextConcept].length) {
          u.distSelectedKeys[nextConcept] = (gp.distributions[nextConcept] || []).map((i) => i.key);
        }
      });
      return;
    }

    if (el.id === 'bench-horizon-select') {
      store.updateData((d) => { d.meta.benchmarkHorizon = el.value; });
      return;
    }

    if (el.id === 'income-ref-year-select') {
      const val = el.value;
      store.updateData((d) => { d.meta.incomeRefYear = val; });
      if (val === 'ALL') {
        store.updateUi((u) => { u.incomeRange = 'ALL'; });
      } else if (store.getUi().incomeRange === 'ALL') {
        store.updateUi((u) => { u.incomeRange = 'YTD'; });
      }
      return;
    }

    if (el.id === 'opt-risk-custom-start') {
      const chosen = el.value && el.value >= '2026-09-15' ? el.value : '2026-09-15';
      store.updateUi((u) => {
        const cur = u.optRiskChart || {};
        const nextEnd = cur.customEnd && cur.customEnd < chosen ? chosen : cur.customEnd;
        u.optRiskChart = { ...cur, periodMode: 'CUSTOM', customStart: chosen, customEnd: nextEnd };
      });
      return;
    }

    if (el.id === 'opt-risk-custom-end') {
      const chosen = el.value && el.value >= '2026-09-15' ? el.value : null;
      store.updateUi((u) => {
        const cur = u.optRiskChart || {};
        const curStart = cur.customStart && cur.customStart >= '2026-09-15' ? cur.customStart : '2026-09-15';
        const safeEnd = chosen && chosen < curStart ? curStart : chosen;
        u.optRiskChart = { ...cur, periodMode: 'CUSTOM', customStart: curStart, customEnd: safeEnd };
      });
      return;
    }

    if (el.getAttribute('data-action') === 'change-irpf-mode') {
      store.updateData((d) => { d.meta.irpfMode = el.value === 'FLAT_21' ? 'FLAT_21' : 'PROGRESSIVE'; });
      store.showToast(el.value === 'FLAT_21' ? 'IRPF opciones: tipo fijo 21 %.' : 'IRPF opciones: escala progresiva del ahorro (19–30 %).');
      return;
    }

    const action = el.getAttribute('data-action');

    if (action === 'dist-toggle-key') {
      const key = el.getAttribute('data-key');
      const concept = store.getUi().distConcept;
      const gp = computeGlobalPortfolio(store.getData());
      const allKeys = (gp.distributions[concept] || []).map((i) => i.key);
      store.updateUi((u) => {
        const curList = Array.isArray(u.distSelectedKeys[concept]) ? [...u.distSelectedKeys[concept]] : [...allKeys];
        if (el.checked) {
          if (!curList.includes(key)) curList.push(key);
        } else {
          const idx = curList.indexOf(key);
          if (idx >= 0) curList.splice(idx, 1);
        }
        u.distSelectedKeys[concept] = curList;
      });
      return;
    }

    if (action === 'eq-toggle-col') {
      const col = el.getAttribute('data-col');
      store.updateData((d) => {
        const set = new Set(d.equitiesConfig.visibleColumns);
        if (el.checked) set.add(col);
        else if (set.size > 1) set.delete(col);
        d.equitiesConfig.visibleColumns = Array.from(set);
      });
      return;
    }

    if (action === 'toggle-modal-pre2027') {
      store.updateUi((u) => {
        if (u.modal) u.modal.pre2027 = el.checked;
      });
      return;
    }

    if (action === 'toggle-options-mobile') {
      store.updateData((d) => { d.options.mobileView = el.checked; });
      return;
    }

    if (action === 'opt-toggle-col') {
      const col = el.getAttribute('data-col');
      store.updateData((d) => {
        const baseCols = d.options.mobileView ? MOBILE_OPTIONS_COLS : d.options.visibleColumns;
        const set = new Set(baseCols);
        if (el.checked) set.add(col);
        else if (set.size > 1) set.delete(col);
        d.options.mobileView = false;
        d.options.visibleColumns = Array.from(set);
      });
      return;
    }

    if (action === 'toggle-dividends-mobile') {
      store.updateData((d) => { d.dividends.mobileView = el.checked; });
      return;
    }

    if (action === 'div-toggle-col') {
      const col = el.getAttribute('data-col');
      store.updateData((d) => {
        const baseCols = d.dividends.mobileView ? MOBILE_DIVIDENDS_COLS : d.dividends.visibleColumns;
        const set = new Set(baseCols);
        if (el.checked) set.add(col);
        else if (set.size > 1) set.delete(col);
        d.dividends.mobileView = false;
        d.dividends.visibleColumns = Array.from(set);
      });
      return;
    }

    // Filtros Opciones
    if (el.id === 'opt-filter-month') {
      store.updateUi((u) => { u.optionsFilter.month = el.value; u.optionsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'opt-filter-ticker') {
      store.updateUi((u) => { u.optionsFilter.ticker = el.value; u.optionsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'opt-filter-strategy') {
      store.updateUi((u) => { u.optionsFilter.strategy = el.value; u.optionsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'opt-filter-status') {
      store.updateUi((u) => { u.optionsFilter.status = el.value; u.optionsFilter.expandedMobileRow = null; });
      return;
    }

    // Filtros Dividendos
    if (el.id === 'div-filter-month') {
      store.updateUi((u) => { u.dividendsFilter.month = el.value; u.dividendsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'div-filter-ticker') {
      store.updateUi((u) => { u.dividendsFilter.ticker = el.value; u.dividendsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'div-filter-stage') {
      store.updateUi((u) => { u.dividendsFilter.stage = el.value; u.dividendsFilter.expandedMobileRow = null; });
      return;
    }
    if (el.id === 'div-filter-inport') {
      store.updateUi((u) => { u.dividendsFilter.inPortfolio = el.value; u.dividendsFilter.expandedMobileRow = null; });
      return;
    }

    // Subida de archivos (Excel Opciones, Excel Dividendos, JSON completo, CSV Acciones, CSV Cierres oficiales)
    if (action === 'upload-options-xlsx' && el.files?.[0]) {
      await handleOptionsXlsxFile(el.files[0]);
      el.value = '';
      return;
    }

    if (action === 'upload-dividends-xlsx' && el.files?.[0]) {
      await handleDividendsXlsxFile(el.files[0]);
      el.value = '';
      return;
    }

    if (action === 'import-full-json' && el.files?.[0]) {
      try {
        const txt = await el.files[0].text();
        const obj = JSON.parse(txt);
        store.updateUi((u) => { u.openDropdown = null; });
        store.importFullJson(obj);
      } catch {
        store.showToast('Archivo JSON inválido.', 'error');
      }
      el.value = '';
      return;
    }

    if (action === 'import-equities-csv' && el.files?.[0]) {
      try {
        const txt = await el.files[0].text();
        const rows = parseCsvText(txt);
        const mapped = mapCsvRowsToEquities(rows);
        if (!mapped.length) throw new Error('No se detectaron filas válidas con columna Ticker.');
        store.mutateEquitiesWithUndo(`Importación CSV (${mapped.length} acc.)`, (d) => {
          d.equities.push(...mapped);
          applyLocalOfficialQuotesToEquities(d);
        });
        store.showToast(`${mapped.length} acciones importadas desde CSV.`);
      } catch (err) {
        store.showToast(err.message || 'Error al importar CSV de acciones.', 'error');
      }
      el.value = '';
      return;
    }

    if (action === 'import-official-quotes-csv' && el.files?.[0]) {
      try {
        const txt = await el.files[0].text();
        const rows = parseCsvText(txt);
        const quotesMap = mapCsvRowsToOfficialQuotes(rows);
        const count = Object.keys(quotesMap).length;
        if (!count) throw new Error('No se detectaron cierres válidos (requiere Ticker y Precio/PrevClose).');
        store.updateData((d) => {
          d.equitiesConfig.officialQuotes = {
            ...(d.equitiesConfig.officialQuotes || {}),
            ...quotesMap
          };
          applyLocalOfficialQuotesToEquities(d);
        });
        store.updateUi((u) => {
          u.modal = null;
          u.toast = { type: 'success', message: `${count} cotizaciones oficiales de cierre importadas.` };
        });
      } catch (err) {
        store.showToast(err.message || 'Error al importar CSV de cotizaciones.', 'error');
      }
      el.value = '';
    }
  });

  // Buscador instantáneo y previsualización en vivo de cierre oficial en modal de Alta
  mountNode.addEventListener('input', (e) => {
    if (e.target.id === 'eq-search-input') {
      store.updateUi((u) => { u.eqSearch = e.target.value; });
      return;
    }
    if (e.target.id === 'add-eq-ticker-input') {
      const previewEl = mountNode.querySelector('#add-eq-quote-preview');
      if (!previewEl) return;
      const tk = e.target.value.toUpperCase().trim();
      if (!tk) {
        previewEl.textContent = 'Introduce un ticker para consultar cierre oficial';
        previewEl.style.color = 'var(--ag-primary)';
        return;
      }
      const q = resolveLocalOfficialPrevClose(tk, store.getData());
      if (q && q.price > 0) {
        previewEl.textContent = `${formatCurrencyEU(q.price, q.currency || 'USD')} · Cierre ${formatDateEU(q.date)} (${q.source})`;
        previewEl.style.color = 'var(--ag-positive)';
      } else {
        previewEl.textContent = `Sin cierre local para ${tk} (se sincronizará vía Feed o ref. compra)`;
        previewEl.style.color = 'var(--ag-amber)';
      }
    }
  });

  // Envío de formularios de Modales
  mountNode.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);

    if (form.id === 'form-add-equity') {
      const ticker = String(fd.get('ticker') || '').toUpperCase().trim();
      if (!ticker) return;
      const shares = Math.max(0.0001, parseNumberFlexible(fd.get('shares')));
      const avgPrice = Math.max(0, parseNumberFlexible(fd.get('avgPrice')));
      const currency = String(fd.get('currency') || 'EUR').toUpperCase();
      const broker = String(fd.get('broker') || 'Interactive Brokers').trim();
      const sector = String(fd.get('sector') || 'Renta Variable').trim();
      const name = String(fd.get('name') || ticker).trim();
      const pre2027 = fd.get('pre2027') !== null;
      const purchaseDate = pre2027 ? null : String(fd.get('purchaseDate') || '2027-01-15');

      const resolved = resolveLocalOfficialPrevClose(ticker, store.getData(), currency);
      const officialPrice = resolved && resolved.price > 0 ? resolved.price : avgPrice;
      const prevCloseDate = resolved?.date || null;
      const quoteSource = resolved?.source || 'Pendiente feed oficial (ref. compra)';
      const quoteStatus = resolved && resolved.price > 0 ? 'OFFICIAL' : 'PENDING';

      store.mutateEquitiesWithUndo(
        `Alta de ${ticker}`,
        (d) => {
          d.equities.push({
            id: `eq-${Date.now()}`,
            ticker,
            name,
            sector,
            shares,
            avgPrice,
            currentPrice: officialPrice,
            prevCloseDate,
            quoteExchange: resolved?.exchange || '',
            quoteSource,
            quoteStatus,
            currency,
            broker,
            purchaseDate,
            pre2027,
            realizedPnlLocal: 0,
            lots: [{ date: purchaseDate, pre2027, shares, price: avgPrice, currency, broker }]
          });
        },
        `${formatNumberEU(shares, 2)} acc. · Compra ${formatCurrencyEU(avgPrice, currency)} · ${broker}`
      );

      store.updateUi((u) => {
        u.modal = null;
        u.toast = {
          type: 'success',
          message: quoteStatus === 'OFFICIAL'
            ? `Acción ${ticker} añadida con cierre oficial (${formatCurrencyEU(officialPrice, currency)}).`
            : `Acción ${ticker} añadida (pendiente de cierre oficial externo).`
        };
      });

      // Intentar sincronización en vivo si hay API configurada
      syncSingleTickerLiveIfConfigured(ticker, currency);
      return;
    }

    if (form.id === 'form-update-equity') {
      const id = form.getAttribute('data-id');
      const subMode = form.getAttribute('data-submode');
      const pre2027 = fd.get('pre2027') !== null;
      const purchaseDate = pre2027 ? null : String(fd.get('purchaseDate') || '2027-03-01');
      const existingPos = store.getData().equities.find((p) => p.id === id);
      if (!existingPos) return;

      const label = subMode === 'ADD_LOT'
        ? `Compra adicional en ${existingPos.ticker}`
        : `Edición de ${existingPos.ticker}`;
      let auditDetail = '';

      store.mutateEquitiesWithUndo(label, (d) => {
        const pos = d.equities.find((p) => p.id === id);
        if (!pos) return;
        if (subMode === 'ADD_LOT') {
          const addShares = Math.max(0, parseNumberFlexible(fd.get('shares')));
          const lotPrice = Math.max(0, parseNumberFlexible(fd.get('price')));
          const lotCur = String(fd.get('currency') || pos.currency).toUpperCase();
          const lotBroker = String(fd.get('broker') || pos.broker).trim();

          const priceInPosCur = convertCurrency(lotPrice, lotCur, pos.currency, d.meta.usdToEur);
          const totalShares = pos.shares + addShares;
          const weightedAvg = totalShares > 0 ? (pos.shares * pos.avgPrice + addShares * priceInPosCur) / totalShares : pos.avgPrice;

          pos.shares = totalShares;
          pos.avgPrice = weightedAvg;
          pos.broker = lotBroker;
          pos.pre2027 = pre2027;
          pos.purchaseDate = purchaseDate;
          if (!Array.isArray(pos.lots)) pos.lots = [];
          pos.lots.push({ date: purchaseDate, pre2027, shares: addShares, price: lotPrice, currency: lotCur, broker: lotBroker });
          auditDetail = `+${formatNumberEU(addShares, 2)} acc. a ${formatCurrencyEU(lotPrice, lotCur)} · Total: ${formatNumberEU(totalShares, 2)} acc.`;
        } else {
          const prevShares = pos.shares;
          pos.name = String(fd.get('name') || pos.name).trim();
          pos.sector = String(fd.get('sector') || pos.sector).trim();
          pos.shares = Math.max(0, parseNumberFlexible(fd.get('shares')));
          pos.avgPrice = Math.max(0, parseNumberFlexible(fd.get('avgPrice')));
          pos.currency = String(fd.get('currency') || pos.currency).toUpperCase();
          pos.broker = String(fd.get('broker') || pos.broker).trim();
          pos.pre2027 = pre2027;
          pos.purchaseDate = purchaseDate;
          pos.lots = [{ date: purchaseDate, pre2027, shares: pos.shares, price: pos.avgPrice, currency: pos.currency, broker: pos.broker }];
          auditDetail = `Acciones: ${formatNumberEU(prevShares, 2)} → ${formatNumberEU(pos.shares, 2)} · Compra: ${formatCurrencyEU(pos.avgPrice, pos.currency)} · ${pos.broker}`;
        }
        applyLocalOfficialQuotesToEquities(d);
      }, '');

      // Enriquecer detalle de última entrada recién registrada
      const lastEntry = store.getData().changeLog?.[0];
      if (lastEntry && auditDetail) {
        lastEntry.detail = auditDetail;
        store.updateData(() => {}, true, { silentSync: true });
      }

      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `${existingPos.ticker} actualizada (puedes usar ↶ Deshacer).` };
      });
      return;
    }

    if (form.id === 'form-quotes-config') {
      const provider = String(fd.get('provider') || 'BUILTIN');
      const apiKey = String(fd.get('apiKey') || '').trim();
      store.updateData((d) => {
        d.equitiesConfig.quotesConfig = { provider, apiKey };
      }, true, {
        audit: {
          category: 'Configuración',
          action: 'Actualización de proveedor de cotizaciones',
          detail: `Proveedor: ${provider}`,
          source: 'Configuración Feed'
        }
      });
      store.updateUi((u) => { u.modal = null; });
      syncOfficialQuotes(false);
      return;
    }

    if (form.id === 'form-quick-number') {
      const target = form.getAttribute('data-target');
      const id = form.getAttribute('data-id');
      const numVal = parseNumberFlexible(fd.get('value'));
      if (target !== 'CASH_BALANCE' || numVal < 0) return;

      const acc = store.getData().liquidity.find((a) => a.id === id);
      if (!acc) return;
      const prevBal = Number(acc.balance) || 0;
      const newBal = Math.max(0, numVal);
      const comment = String(fd.get('comment') || '').trim();
      const eventDate = String(fd.get('eventDate') || getCurrentSpainDateIso()).trim() || getCurrentSpainDateIso();
      const deltaBal = newBal - prevBal;

      store.mutateLiquidityWithUndo(
        `Ajuste saldo ${acc.broker}`,
        (d) => {
          const item = d.liquidity.find((a) => a.id === id);
          if (item) {
            item.balance = newBal;
            item.lastUpdated = eventDate;
          }
          const fx = Number(d.meta?.usdToEur) || 0.92421;
          const deltaEur = convertCurrency(deltaBal, acc.currency, 'EUR', fx);
          if (Math.abs(deltaEur) > 0.01 || comment) {
            recordWealthEvent(d, {
              date: eventDate,
              deltaEur,
              type: deltaEur >= 0 ? 'CASH_IN' : 'CASH_OUT',
              source: `Liquidez · ${acc.broker}`,
              comment
            });
          }
        },
        `${acc.accountName || 'Cuenta'}: ${formatCurrencyEU(prevBal, acc.currency)} → ${formatCurrencyEU(newBal, acc.currency)}${comment ? ` · "${comment}"` : ''}`
      );
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: 'Saldo actualizado en tiempo real.' };
      });
      return;
    }

    if (form.id === 'form-btc-tx') {
      const id = form.getAttribute('data-id');
      const type = String(fd.get('type') || 'BUY').toUpperCase();
      const amountBtc = Math.max(0.00000001, parseNumberFlexible(fd.get('amountBtc')));
      const unitPrice = Math.max(0, parseNumberFlexible(fd.get('unitPrice')));
      const currency = String(fd.get('currency') || 'EUR').toUpperCase();
      const fee = Math.max(0, parseNumberFlexible(fd.get('fee')));
      const custody = String(fd.get('custody') || 'Cold Wallet').trim();
      const notes = String(fd.get('notes') || '').trim();
      const pre2027 = fd.get('pre2027') !== null;
      const date = pre2027 ? null : String(fd.get('date') || '2027-04-01');

      store.updateData((d) => {
        const txObj = {
          id: id || `btc-${Date.now()}`,
          type,
          date,
          pre2027,
          amountBtc,
          unitPrice,
          currency,
          fxToEur: currency === 'USD' ? d.meta.usdToEur : 1,
          fee,
          custody,
          notes
        };
        if (id) {
          const idx = d.bitcoin.transactions.findIndex((t) => t.id === id);
          if (idx >= 0) d.bitcoin.transactions[idx] = txObj;
        } else {
          d.bitcoin.transactions.push(txObj);
        }
      }, true, {
        audit: {
          category: 'Bitcoin',
          action: id ? `Edición operación BTC (${type})` : `Nueva operación BTC (${type})`,
          detail: `${formatNumberEU(amountBtc, 6)} BTC @ ${formatCurrencyEU(unitPrice, currency)} · ${custody}`,
          source: 'Edición usuario'
        }
      });
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: 'Operación de Bitcoin registrada.' };
      });
      return;
    }

    if (form.id === 'form-cash-account') {
      const id = form.getAttribute('data-id');
      const broker = String(fd.get('broker') || '').trim();
      const accountName = String(fd.get('accountName') || '').trim();
      const currency = String(fd.get('currency') || 'EUR').toUpperCase();
      const balance = Math.max(0, parseNumberFlexible(fd.get('balance')));
      const apy = Math.max(0, parseNumberFlexible(fd.get('apy')));
      const lastUpdated = String(fd.get('lastUpdated') || getCurrentSpainDateIso());
      const notes = String(fd.get('notes') || '').trim();
      const includeInReturn = fd.get('includeInReturn') === 'on';
      const movementComment = String(fd.get('movementComment') || '').trim();
      const prevAcc = id ? store.getData().liquidity.find((a) => a.id === id) : null;
      const prevEur = prevAcc
        ? convertCurrency(Number(prevAcc.balance) || 0, prevAcc.currency, 'EUR', store.getData().meta?.usdToEur || 0.92421)
        : 0;

      store.mutateLiquidityWithUndo(
        id ? `Edición ${broker}` : `Alta ${broker}`,
        (d) => {
          const accObj = {
            id: id || `cash-${Date.now()}`,
            broker,
            accountName,
            currency,
            balance,
            apy,
            lastUpdated,
            notes,
            includeInReturn
          };
          if (id) {
            const idx = d.liquidity.findIndex((a) => a.id === id);
            if (idx >= 0) d.liquidity[idx] = accObj;
          } else {
            d.liquidity.push(accObj);
          }
          const fx = Number(d.meta?.usdToEur) || 0.92421;
          const newEur = convertCurrency(balance, currency, 'EUR', fx);
          const deltaEur = newEur - prevEur;
          const effComment = movementComment || (!id ? notes : '');
          if (Math.abs(deltaEur) > 0.01 || movementComment) {
            recordWealthEvent(d, {
              date: lastUpdated,
              deltaEur,
              type: deltaEur >= 0 ? 'CASH_IN' : 'CASH_OUT',
              source: `Liquidez · ${broker}`,
              comment: effComment
            });
          }
        },
        `${accountName || 'Cuenta'} · ${formatCurrencyEU(balance, currency)}${movementComment ? ` · "${movementComment}"` : ''}`
      );
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: 'Cuenta de liquidez guardada (puedes usar ↶ Deshacer).' };
      });
      return;
    }

    if (form.id === 'form-gdrive-config') {
      const clientId = String(fd.get('clientId') || '').trim();
      const autoSync = fd.get('autoSync') !== null;
      connectAndSyncGoogleDrive(clientId, autoSync);
      return;
    }

    if (form.id === 'form-add-snapshot') {
      const date = String(fd.get('date') || '');
      if (date < '2027-01-01') {
        store.showToast('La fecha debe ser igual o posterior al 01/01/2027.', 'error');
        return;
      }
      const pt = {
        date,
        portfolio: parseNumberFlexible(fd.get('portfolio')) || 100,
        equities: parseNumberFlexible(fd.get('equities')) || 100,
        sp500: parseNumberFlexible(fd.get('sp500')) || 100,
        msciWorld: parseNumberFlexible(fd.get('msciWorld')) || 100,
        nasdaq100: parseNumberFlexible(fd.get('nasdaq100')) || 100
      };
      store.updateData((d) => {
        const idx = d.performanceSeries.findIndex((s) => s.date === date);
        if (idx >= 0) d.performanceSeries[idx] = pt;
        else {
          d.performanceSeries.push(pt);
          d.performanceSeries.sort((a, b) => a.date.localeCompare(b.date));
        }
      }, true, {
        audit: {
          category: 'Resumen Global',
          action: `Corte Base 100 (${formatDateEU(date)})`,
          detail: `Cartera: ${formatNumberEU(pt.portfolio, 2)} · Acciones: ${formatNumberEU(pt.equities, 2)}`,
          source: 'Edición usuario'
        }
      });
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `Corte Base 100 (${date}) registrado.` };
      });
      return;
    }

    if (form.id === 'form-wealth-event') {
      const date = String(fd.get('date') || '');
      if (date < '2027-01-01') {
        store.showToast('La fecha debe ser igual o posterior al 01/01/2027.', 'error');
        return;
      }
      const type = String(fd.get('type') || 'CASH_IN');
      const rawAmount = parseNumberFlexible(fd.get('amountEur')) || 0;
      const deltaEur =
        type === 'CASH_OUT'
          ? -Math.abs(rawAmount)
          : type === 'CASH_IN'
          ? Math.abs(rawAmount)
          : rawAmount;
      const totalRaw = String(fd.get('totalAfterEur') || '').trim();
      const totalAfterEur = totalRaw ? Math.max(0, parseNumberFlexible(totalRaw)) : null;
      const comment = String(fd.get('comment') || '').trim();

      store.updateData((d) => {
        recordWealthEvent(d, {
          date,
          deltaEur,
          totalAfterEur,
          type,
          source: type === 'MANUAL' ? 'Hito manual' : 'Movimiento efectivo',
          comment
        });
      }, true, {
        audit: {
          category: 'Resumen Global',
          action: `Evolución Cartera (${formatDateEU(date)})`,
          detail: `${deltaEur !== 0 ? `${formatCurrencyEU(deltaEur, 'EUR', 2, true)} · ` : ''}${comment}`,
          source: 'Edición usuario'
        }
      });
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `Movimiento registrado en Evolución de la Cartera (${formatDateEU(date)}).` };
      });
      return;
    }

    if (form.id === 'form-cash-history-entry') {
      const date = String(fd.get('date') || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        store.showToast('Introduce una fecha válida (AAAA-MM-DD).', 'error');
        return;
      }
      const cur = store.getData().meta?.displayCurrency || 'EUR';
      const fx = Number(store.getData().meta?.usdToEur) || 0.92421;
      const rawCash = Math.max(0, parseNumberFlexible(fd.get('cashAmount')));
      const rawPortStr = String(fd.get('portfolioAmount') || '').trim();
      const rawPort = rawPortStr ? Math.max(0, parseNumberFlexible(rawPortStr)) : null;
      const note = String(fd.get('note') || '').trim();

      const totalCashEur = convertCurrency(rawCash, cur, 'EUR', fx);
      const portfolioEur = rawPort !== null && rawPort > 0 ? convertCurrency(rawPort, cur, 'EUR', fx) : null;

      store.updateData(
        (d) => {
          upsertManualCashHistoryPoint(d, { date, totalCashEur, portfolioEur, note });
        },
        true,
        {
          skipWealthSnapshot: date === getCurrentSpainDateIso(),
          audit: {
            category: 'Liquidez',
            action: `Corte histórico efectivo (${formatDateEU(date)})`,
            detail: `${formatCurrencyEU(rawCash, cur)}${rawPort ? ` · Cartera ${formatCurrencyEU(rawPort, cur)}` : ''}${note ? ` · "${note}"` : ''}`,
            source: 'Edición usuario'
          }
        }
      );
      store.updateUi((u) => {
        u.modal = null;
        u.toast = { type: 'success', message: `Corte histórico de efectivo guardado (${formatDateEU(date)}).` };
      });
    }
  });

  bindDeclarativeTooltips(mountNode);
  store.subscribe(render);
  store.onUserDataChange(scheduleDriveAutoSync);

  // Redibujar gráficos SVG al redimensionar la ventana
  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      const data = store.getData();
      const ui = store.getUi();
      if (ui.activeTab === 'dashboard') mountDashboardCharts(mountNode, data, ui);
      else if (ui.activeTab === 'equities') mountEquitiesCharts(mountNode, data, ui);
      else if (ui.activeTab === 'bitcoin') mountBitcoinCharts(mountNode, data, ui);
      else if (ui.activeTab === 'liquidity') mountLiquidityCharts(mountNode, data, ui);
      else if (ui.activeTab === 'options') mountOptionsCharts(mountNode, data, ui);
      if (ui.openDropdown) adjustOpenDropdownPosition();
    });
  });

  render();

  if (typeof window !== 'undefined') {
    loadGdriveConfig();

    if (typeof fetch === 'function') {
      syncOfficialFx12Cet();
      scheduleDaily12CetFx();
      syncBitcoinHourlySpot();
      scheduleHourlyBtcSync();
      scheduleUsQuotesSync();
      Promise.resolve(syncWithGoogleDriveIfSessionActive()).finally(() => {
        const startupQCfg = store.getData().equitiesConfig?.quotesConfig;
        if (startupQCfg?.provider && startupQCfg.provider !== 'BUILTIN') {
          syncOfficialQuotes(true);
        }
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncWithGoogleDriveIfSessionActive();
      }
    });

    const isSecurePwaOrigin =
      window.location.protocol === 'https:' ||
      (window.location.protocol === 'http:' &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));
    if (isSecurePwaOrigin && 'serviceWorker' in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let swReloading = false;
      const triggerReloadOnce = () => {
        if (hadController && !swReloading) {
          swReloading = true;
          window.location.reload();
        }
      };

      navigator.serviceWorker.addEventListener('controllerchange', triggerReloadOnce);
      navigator.serviceWorker.addEventListener('message', (ev) => {
        if (ev.data && ev.data.type === 'SW_ACTIVATED') triggerReloadOnce();
      });

      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                installing.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    }
  }

  return store;
}
