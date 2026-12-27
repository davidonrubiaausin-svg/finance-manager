// Gestión centralizada de estado reactivo, persistencia en localStorage, historiales Undo (5 pasos) e importación/exportación JSON
import { INITIAL_SEED_DATA } from '../data/seedData.js';
import { applyLocalOfficialQuotesToEquities } from '../core/marketQuotes.js';
import { appendChangeLogEntry, ensureRetroactiveChangeLog } from '../core/changeTracker.js';
import { syncTodayWealthSnapshot } from '../core/quant.js';

const STORAGE_KEY = 'finance_manager_store_v4';
const MAX_EQUITY_UNDO_STEPS = 5;
const MAX_LIQUIDITY_UNDO_STEPS = 5;

export const DEFAULT_EQUITY_HEADERS = {
  ticker: 'Ticker',
  sector: 'Sector',
  shares: 'Nº acciones',
  currency: 'Divisa',
  avgPrice: 'Precio medio',
  costBasis: 'Coste total',
  currentPrice: 'Precio actual',
  marketValue: 'Valor de mercado',
  weight: 'Peso %',
  weightPortfolio: 'Peso s/ Patrim. %',
  unrealizedPnl: 'P&L no realizado',
  broker: 'Bróker',
  totalReturn: 'Rentab. total (s/div)'
};

export const DEFAULT_EQUITY_VISIBLE_COLS = [
  'ticker',
  'shares',
  'avgPrice',
  'currentPrice',
  'marketValue',
  'weight',
  'unrealizedPnl',
  'broker',
  'totalReturn'
];

export const DEFAULT_DASHBOARD_KPIS = {
  netWorth: true,
  returnPerf: true,
  netIncome: true,
  maxDrawdown: true
};

export const DEFAULT_DASHBOARD_KPI_PERIODS = {
  returnPerf: 'YTD',
  netIncome: 'YTD',
  maxDrawdown: 'YTD'
};

export const DEFAULT_EQUITY_KPIS = {
  totalMarket: true,
  totalCost: true,
  unrealizedPnl: true,
  top5Conc: true
};

// Columnas visibles por defecto en Opciones (las principales de Tracker Options; todas las 41 están disponibles en el desplegable)
export const DEFAULT_OPTIONS_VISIBLE_COLS = [
  'B', 'C', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'Q', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AB', 'AC', 'AD', 'AE'
];

// 10 columnas más relevantes para el filtro "Visualización móvil" en Opciones
export const MOBILE_OPTIONS_COLS = ['C', 'E', 'H', 'I', 'K', 'L', 'O', 'Q', 'Y', 'Z'];

// Columnas visibles por defecto en Dividendos (todas las 25 están disponibles en el desplegable)
export const DEFAULT_DIVIDENDS_VISIBLE_COLS = [
  'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'P', 'S', 'T', 'U', 'V', 'W', 'X', 'Z'
];

// 5 columnas más relevantes para el filtro "Visualización móvil" en Dividendos
export const MOBILE_DIVIDENDS_COLS = ['B', 'D', 'J', 'K', 'W'];

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function buildInitialData() {
  const base = deepClone(INITIAL_SEED_DATA);
  base.meta.irpfMode = 'PROGRESSIVE';
  base.meta.incomeRefYear = base.meta.incomeRefYear || 'YTD';
  base.meta.updatedAt = null;
  base.meta.hasUserChanges = false;
  base.meta.dashboardKpis = { ...DEFAULT_DASHBOARD_KPIS };
  base.meta.dashboardKpiPeriods = { ...DEFAULT_DASHBOARD_KPI_PERIODS };
  base.equitiesConfig = {
    marketValueMode: 'EUR', // 'ORIGINAL' (en su divisa) o 'EUR' (todo en EUR)
    visibleColumns: [...DEFAULT_EQUITY_VISIBLE_COLS],
    visibleKpis: { ...DEFAULT_EQUITY_KPIS },
    undoHistory: [],
    quotesConfig: { provider: 'BUILTIN', apiKey: '' },
    officialQuotes: {}
  };
  base.liquidityConfig = {
    undoHistory: []
  };
  base.options.visibleColumns = [...DEFAULT_OPTIONS_VISIBLE_COLS];
  base.options.mobileView = false;
  base.dividends.visibleColumns = [...DEFAULT_DIVIDENDS_VISIBLE_COLS];
  base.dividends.mobileView = false;
  base.wealthHistory = [];
  base.cashHistory = [];
  base.wealthEvents = [];
  base.changeLog = [];
  applyLocalOfficialQuotesToEquities(base);
  return base;
}

function loadPersistedData() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return buildInitialData();
    const parsed = JSON.parse(raw);
    const fresh = buildInitialData();
    const merged = {
      ...fresh,
      ...parsed,
      meta: {
        ...fresh.meta,
        ...(parsed.meta || {}),
        dashboardKpis: { ...DEFAULT_DASHBOARD_KPIS, ...(parsed.meta?.dashboardKpis || {}) },
        dashboardKpiPeriods: { ...DEFAULT_DASHBOARD_KPI_PERIODS, ...(parsed.meta?.dashboardKpiPeriods || {}) }
      },
      equitiesConfig: {
        ...fresh.equitiesConfig,
        ...(parsed.equitiesConfig || {}),
        visibleKpis: { ...DEFAULT_EQUITY_KPIS, ...(parsed.equitiesConfig?.visibleKpis || {}) },
        undoHistory: Array.isArray(parsed.equitiesConfig?.undoHistory)
          ? parsed.equitiesConfig.undoHistory.slice(-MAX_EQUITY_UNDO_STEPS)
          : [],
        quotesConfig: { ...fresh.equitiesConfig.quotesConfig, ...(parsed.equitiesConfig?.quotesConfig || {}) },
        officialQuotes: { ...(parsed.equitiesConfig?.officialQuotes || {}) }
      },
      liquidityConfig: {
        undoHistory: Array.isArray(parsed.liquidityConfig?.undoHistory)
          ? parsed.liquidityConfig.undoHistory.slice(-MAX_LIQUIDITY_UNDO_STEPS)
          : []
      },
      options: {
        ...fresh.options,
        ...(parsed.options || {}),
        visibleColumns: parsed.options?.visibleColumns?.length ? parsed.options.visibleColumns : fresh.options.visibleColumns
      },
      dividends: {
        ...fresh.dividends,
        ...(parsed.dividends || {}),
        visibleColumns: parsed.dividends?.visibleColumns?.length ? parsed.dividends.visibleColumns : fresh.dividends.visibleColumns
      },
      wealthHistory: Array.isArray(parsed.wealthHistory) ? [...parsed.wealthHistory] : [],
      cashHistory: Array.isArray(parsed.cashHistory) ? [...parsed.cashHistory] : [],
      wealthEvents: Array.isArray(parsed.wealthEvents) ? [...parsed.wealthEvents] : [],
      changeLog: Array.isArray(parsed.changeLog) ? [...parsed.changeLog] : []
    };
    ensureRetroactiveChangeLog(merged);
    applyLocalOfficialQuotesToEquities(merged);
    if (merged.meta?.hasUserChanges || merged.wealthHistory.length > 0 || merged.cashHistory.length > 0) {
      syncTodayWealthSnapshot(merged);
    }
    return merged;
  } catch {
    return buildInitialData();
  }
}

export function createStore() {
  let data = loadPersistedData();
  let ui = {
    activeTab: 'dashboard',
    benchRange: 'YTD',
    wealthRange: 'ALL',
    activeIndicators: {
      portfolio: true,
      sp500: true,
      msciWorld: true,
      nasdaq100: true
    },
    incomeRange: 'YTD',
    distConcept: 'assetClass', // 'assetClass' | 'currency' | 'position'
    distSelectedKeys: {
      assetClass: ['Acciones', 'Bitcoin', 'Liquidez'],
      currency: ['EUR', 'USD'],
      position: null // null = todas seleccionadas
    },
    dashCollapsed: {
      dist: false,
      norm: false,
      wealth: false,
      income: false
    },
    eqRange: 'YTD',
    eqIndicators: {
      equities: true,
      sp500: true,
      msciWorld: true,
      nasdaq100: true
    },
    eqSearch: '',
    eqSort: { key: 'marketValue', dir: 'desc' },
    btcSort: { key: 'date', dir: 'asc' },
    btcChart: {
      pair: 'BOTH', // 'BOTH' | 'USD' | 'EUR'
      range: '1Y', // '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | 'MAX'
      logScale: false,
      showAvgBuy: true,
      collapsed: false,
      loading: false,
      error: null
    },
    liqSort: { key: 'valueEur', dir: 'desc' },
    liqChart: {
      mode: 'BOTH', // 'BOTH' | 'CASH' | 'PCT'
      scope: 'TOTAL', // 'TOTAL' | 'INVESTED'
      range: 'ALL', // '1M' | '3M' | '6M' | 'YTD' | '1A' | '3A' | 'ALL'
      collapsed: false
    },
    optSort: { key: null, dir: 'asc' },
    divSort: { key: null, dir: 'asc' },
    eqQuoteSyncing: false,
    openDropdown: null, // id del desplegable abierto
    optionsFilter: {
      month: 'ALL',
      ticker: 'ALL',
      strategy: 'ALL',
      status: 'ALL',
      expandedMobileRow: null,
      syncNotice: null
    },
    optRiskChart: {
      granularity: 'WEEKLY', // 'WEEKLY' | 'DAILY' | 'MONTHLY'
      riskMode: 'TOTAL', // 'TOTAL' (Col Z) | 'EXCL_CC' (Col AA)
      baseMode: 'PORTFOLIO', // 'PORTFOLIO' | 'LIQUIDITY'
      periodMode: 'ALL', // 'ALL' | 'CUSTOM'
      customStart: '2026-09-15',
      customEnd: null,
      showPeak: true
    },
    optCollapsed: {
      risk: false,
      underlying: false,
      list: false
    },
    divCollapsed: {
      company: false,
      list: false
    },
    dividendsFilter: {
      month: 'ALL',
      ticker: 'ALL',
      stage: 'ALL',
      inPortfolio: 'ALL',
      expandedMobileRow: null,
      syncNotice: null
    },
    modal: null,
    toast: null,
    gdrive: {
      status: 'disconnected', // 'disconnected' | 'syncing' | 'synced' | 'pending' | 'conflict' | 'error'
      error: null,
      conflict: null
    }
  };

  const listeners = new Set();
  const userChangeListeners = new Set();

  function persist() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignorar cuota en entornos restringidos
    }
  }

  function stampUserChange() {
    data.meta.updatedAt = new Date().toISOString();
    data.meta.hasUserChanges = true;
  }

  function notify() {
    listeners.forEach((fn) => fn(data, ui));
  }

  function notifyUserChange() {
    userChangeListeners.forEach((fn) => fn(data));
  }

  return {
    getData: () => data,
    getUi: () => ui,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    onUserDataChange(fn) {
      userChangeListeners.add(fn);
      return () => userChangeListeners.delete(fn);
    },
    updateData(mutator, shouldPersist = true, options = {}) {
      mutator(data);
      const isUserMutation = shouldPersist && !options.silentSync;
      if (isUserMutation) {
        stampUserChange();
        if (options.audit && options.audit.action) {
          appendChangeLogEntry(data, {
            category: options.audit.category || 'General',
            action: options.audit.action,
            detail: options.audit.detail || '',
            source: options.audit.source || 'Usuario'
          });
        }
      }
      if (!options.skipWealthSnapshot && (isUserMutation || data.meta?.hasUserChanges || data.wealthHistory?.length > 0 || data.cashHistory?.length > 0)) {
        syncTodayWealthSnapshot(data);
      }
      if (shouldPersist) persist();
      notify();
      if (isUserMutation) notifyUserChange();
    },
    mutateEquitiesWithUndo(label, mutator, detail = '') {
      const snapshot = deepClone(data.equities);
      const hist = Array.isArray(data.equitiesConfig.undoHistory) ? [...data.equitiesConfig.undoHistory] : [];
      hist.push({ ts: Date.now(), label, snapshot });
      data.equitiesConfig.undoHistory = hist.slice(-MAX_EQUITY_UNDO_STEPS);
      mutator(data);
      stampUserChange();
      syncTodayWealthSnapshot(data);
      appendChangeLogEntry(data, {
        category: 'Acciones',
        action: label,
        detail,
        source: 'Edición usuario'
      });
      persist();
      notify();
      notifyUserChange();
    },
    undoLastEquityChange() {
      const hist = Array.isArray(data.equitiesConfig.undoHistory) ? [...data.equitiesConfig.undoHistory] : [];
      if (!hist.length) return null;
      const entry = hist.pop();
      data.equitiesConfig.undoHistory = hist;
      data.equities = deepClone(entry.snapshot);
      stampUserChange();
      syncTodayWealthSnapshot(data);
      appendChangeLogEntry(data, {
        category: 'Acciones',
        action: `Deshacer: ${entry.label}`,
        detail: 'Revertido el último cambio en Acciones',
        source: 'Deshacer'
      });
      persist();
      ui.toast = {
        type: 'info',
        message: `Deshecho: ${entry.label}${hist.length ? ` (${hist.length}/${MAX_EQUITY_UNDO_STEPS} disponibles)` : ''}`,
        ts: Date.now()
      };
      notify();
      notifyUserChange();
      return entry;
    },
    mutateLiquidityWithUndo(label, mutator, detail = '') {
      const snapshot = deepClone(data.liquidity);
      const hist = Array.isArray(data.liquidityConfig?.undoHistory) ? [...data.liquidityConfig.undoHistory] : [];
      hist.push({ ts: Date.now(), label, snapshot });
      data.liquidityConfig = { undoHistory: hist.slice(-MAX_LIQUIDITY_UNDO_STEPS) };
      mutator(data);
      stampUserChange();
      syncTodayWealthSnapshot(data);
      appendChangeLogEntry(data, {
        category: 'Liquidez',
        action: label,
        detail,
        source: 'Edición usuario'
      });
      persist();
      notify();
      notifyUserChange();
    },
    undoLastLiquidityChange() {
      const hist = Array.isArray(data.liquidityConfig?.undoHistory) ? [...data.liquidityConfig.undoHistory] : [];
      if (!hist.length) return null;
      const entry = hist.pop();
      data.liquidityConfig = { undoHistory: hist };
      data.liquidity = deepClone(entry.snapshot);
      stampUserChange();
      syncTodayWealthSnapshot(data);
      appendChangeLogEntry(data, {
        category: 'Liquidez',
        action: `Deshacer: ${entry.label}`,
        detail: 'Revertido el último cambio en Liquidez',
        source: 'Deshacer'
      });
      persist();
      ui.toast = {
        type: 'info',
        message: `Deshecho: ${entry.label}${hist.length ? ` (${hist.length}/${MAX_LIQUIDITY_UNDO_STEPS} disponibles)` : ''}`,
        ts: Date.now()
      };
      notify();
      notifyUserChange();
      return entry;
    },
    updateUi(mutator) {
      mutator(ui);
      notify();
    },
    resetToSeed() {
      data = buildInitialData();
      persist();
      ui.toast = { type: 'info', message: 'Datos de ejemplo restaurados correctamente.', ts: Date.now() };
      notify();
    },
    importFullJson(jsonObj, options = {}) {
      const fresh = buildInitialData();
      data = {
        ...fresh,
        ...jsonObj,
        meta: {
          ...fresh.meta,
          ...(jsonObj.meta || {}),
          dashboardKpis: { ...DEFAULT_DASHBOARD_KPIS, ...(jsonObj.meta?.dashboardKpis || {}) },
          dashboardKpiPeriods: { ...DEFAULT_DASHBOARD_KPI_PERIODS, ...(jsonObj.meta?.dashboardKpiPeriods || {}) }
        },
        equitiesConfig: {
          ...fresh.equitiesConfig,
          ...(jsonObj.equitiesConfig || {}),
          visibleKpis: { ...DEFAULT_EQUITY_KPIS, ...(jsonObj.equitiesConfig?.visibleKpis || {}) },
          undoHistory: []
        },
        liquidityConfig: {
          undoHistory: []
        },
        wealthHistory: Array.isArray(jsonObj.wealthHistory) ? [...jsonObj.wealthHistory] : [],
        cashHistory: Array.isArray(jsonObj.cashHistory) ? [...jsonObj.cashHistory] : [],
        wealthEvents: Array.isArray(jsonObj.wealthEvents) ? [...jsonObj.wealthEvents] : [],
        changeLog: Array.isArray(jsonObj.changeLog) ? [...jsonObj.changeLog] : []
      };
      if (options.fromDrive) {
        data.meta.hasUserChanges = true;
        data.meta.updatedAt = jsonObj?.meta?.updatedAt || new Date().toISOString();
        ensureRetroactiveChangeLog(data);
      } else {
        stampUserChange();
        ensureRetroactiveChangeLog(data);
        appendChangeLogEntry(data, {
          category: 'Copia de seguridad',
          action: 'Importación JSON completo',
          detail: `${data.equities?.length || 0} acciones · ${data.liquidity?.length || 0} cuentas de efectivo`,
          source: 'Importación JSON'
        });
      }
      applyLocalOfficialQuotesToEquities(data);
      syncTodayWealthSnapshot(data);
      persist();
      if (!options.silentToast) {
        ui.toast = {
          type: 'success',
          message: options.fromDrive
            ? 'Patrimonio sincronizado desde Google Drive.'
            : 'Patrimonio completo importado desde JSON.',
          ts: Date.now()
        };
      }
      notify();
      if (!options.fromDrive) notifyUserChange();
    },
    showToast(message, type = 'success') {
      ui.toast = { type, message, ts: Date.now() };
      notify();
    }
  };
}
