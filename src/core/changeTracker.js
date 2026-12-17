// Registro persistente de cambios de cartera + historial retroactivo de versiones de la app desde su subida inicial

export const MAX_CHANGE_LOG_ENTRIES = 500;

/**
 * Historial retroactivo completo de evoluciones desplegadas en la app desde la subida inicial a GitHub.
 */
export const APP_RELEASE_HISTORY = [
  {
    version: '2026.12.17.1',
    dateCet: '17/12/2026 13:15 CET',
    commit: 'pendiente',
    area: 'Resumen Global · Evolución Montante Total y Bloques Contraíbles',
    summary: 'Botones contraer/expandir en Resumen Global y nueva gráfica de Evolución de la Cartera (Montante Total sin ponderar)',
    details: 'Añadido botón contraer/expandir en Distribución Patrimonial Unificada, Evolución Patrimonial Normalizada, Marcador de Rentas Netas Generadas y Evolución de la Cartera. Incorporado nuevo gráfico de montante total sin ponderar desde el 01/01/2027 con marcadores de saltos significativos, importe, % de variación y comentarios de entradas de efectivo desde Liquidez o registro directo.'
  },
  {
    version: '2026.12.16.4',
    dateCet: '16/12/2026 11:30 CET',
    commit: '2f30df1',
    area: 'Dividendos · Bloques contraíbles',
    summary: 'Botón contraer/expandir en los bloques de Dividendos y título en "Listado Completo de Dividendos"',
    details: 'Añadido botón superior derecho "▴ Contraer / ▾ Expandir" en Dividendos Netos por Empresa en Cartera y Listado Completo de Dividendos, dejando visible únicamente el título del bloque al contraerlo.'
  },
  {
    version: '2026.12.16.3',
    dateCet: '16/12/2026 11:20 CET',
    commit: 'cff3cfe',
    area: 'Opciones · Bloques contraíbles y Periodo concreto',
    summary: 'Botón contraer/expandir en los 3 bloques de Opciones + selector de periodo concreto desde 15/09/2026',
    details: 'Añadido botón superior derecho para contraer/expandir Capital en Riesgo, Primas por Subyacente y Listado Completo de Operaciones (dejando visible solo su título), junto con el selector "Periodo concreto" en la gráfica de Capital en Riesgo con fechas personalizables a partir del 15/09/2026.'
  },
  {
    version: '2026.12.16.2',
    dateCet: '16/12/2026 11:10 CET',
    commit: 'd18349e',
    area: 'Opciones · Capital en Riesgo vs Liquidez',
    summary: 'Añadido modo "% s/ Liquidez" con línea de referencia 100 % Cash-Secured y doble ratio en tooltip',
    details: 'La gráfica de Capital en Riesgo en Opciones permite alternar entre "% s/ Cartera" y "% s/ Liquidez", trazando la referencia del 100 % de liquidez (límite Cash-Secured frente a uso de margen) y mostrando ambos ratios en las tarjetas resumen y en el tooltip interactivo.'
  },
  {
    version: '2026.12.16.1',
    dateCet: '16/12/2026 10:55 CET',
    commit: 'f64130a',
    area: 'Opciones · Gráfica Capital en Riesgo',
    summary: 'Nueva gráfica histórica de Capital en Riesgo (% sobre cartera) desde la 1ª operación de Option Tracker',
    details: 'Barrido diario exacto desde la primera Open date (Col. B) hasta hoy con vista Semanal ponderada por días (por defecto) + línea de pico máximo semanal, selector Diaria / Mensual, cambio Total (Col. Z) vs Excl. Covered Calls (Col. AA), media histórica y tooltip interactivo con subyacentes activos.'
  },
  {
    version: '2026.12.15.2',
    dateCet: '15/12/2026 22:25 CET',
    commit: '497ee5f',
    area: 'Acciones · Modelo Híbrido Cotizaciones',
    summary: 'Modelo híbrido: Finnhub solo para EE. UU. y exclusión automática de valores europeos (TradingView Europa)',
    details: 'Los valores europeos (.PA, .AS, .MI, .MC, .DE, divisas EUR y tickers como MC, PLX, RMS) se excluyen automáticamente de Finnhub para evitar colisiones (Protalix/Moelis) y se actualizan vía TradingView Europa (Euronext, Borsa Italiana, BME, Xetra), manteniendo Finnhub en vivo para acciones de EE. UU.'
  },
  {
    version: '2026.12.15.1',
    dateCet: '15/12/2026 16:03 CET',
    commit: 'd21adcd',
    area: 'Resumen Global · Auditoría Excel',
    summary: 'Botón "Track cambios (.xlsx)" en Resumen Global + registro automático de cambios',
    details: 'Exportación a Excel (.xlsx) en dos hojas: historial completo de cambios de la cartera (registrando altas, ediciones, eliminaciones, deshacer, Excel, Bitcoin, liquidez y sincronizaciones) y evolución retroactiva de la aplicación desde su publicación inicial.'
  },
  {
    version: '2026.12.14.4',
    dateCet: '14/12/2026 12:18 CET',
    commit: 'ba531fd',
    area: 'Móvil PWA · Menús · Google Drive',
    summary: 'Conservación de scroll horizontal en pestañas, ajuste de menú Datos JSON/CSV y sesión Drive persistente',
    details: 'Corregido el salto al inicio al pulsar Opciones o Dividendos en móvil; encuadre automático de desplegables dentro del viewport; persistencia del token temporal OAuth de Google Drive, auto-sync al volver a primer plano y avisos Drive ↑ Subir / Drive ↻ Sincronizar.'
  },
  {
    version: '2026.12.14.3',
    dateCet: '14/12/2026 11:57 CET',
    commit: 'e333474',
    area: 'PWA Móvil · Actualizaciones',
    summary: 'Service Worker v3 e indicador visible de versión en Datos JSON/CSV',
    details: 'Actualizado Service Worker a finance-manager-shell-v3 con cache: no-store en HTML, mensaje SW_ACTIVATED para recarga automática y etiqueta visible de versión en el menú.'
  },
  {
    version: '2026.12.14.2b',
    dateCet: '14/12/2026 11:41 CET',
    commit: '0409c7d',
    area: 'Acciones · Cotizaciones Oficiales',
    summary: 'Cierres oficiales Nasdaq corregidos para MELI y ASML (11/12/2026)',
    details: 'Añadida MELI (1.456,27 USD, NASDAQ) y separada ASML NASDAQ (1.313,11 USD) de ASML.AS Euronext Amsterdam (1.214,80 EUR), validando coherencia de divisa en resolveLocalOfficialPrevClose.'
  },
  {
    version: '2026.12.14.2',
    dateCet: '14/12/2026 11:27 CET',
    commit: 'a5a9f31',
    area: 'Menú Datos · PWA Móvil',
    summary: 'Eliminación de "Restaurar datos de ejemplo precargados" y actualización SW v2',
    details: 'Retirada la opción de restaurar datos demo del menú Datos JSON/CSV, sustituida por "↻ Actualizar versión de la app" junto con mejoras de caché en sw.js v2.'
  },
  {
    version: '2026.12.14.1c',
    dateCet: '14/12/2026 11:20 CET',
    commit: 'c83d873',
    area: 'Resumen Global · KPIs',
    summary: 'Tarjetas Rentabilidad y Máximo Drawdown sin completar hasta el 01/01/2027',
    details: 'Bloqueo visual de métricas TWR/TIR y Drawdown previo a 2027 para alinear los KPIs con el inicio de medición de cartera el 01/01/2027.'
  },
  {
    version: '2026.12.14.1b',
    dateCet: '14/12/2026 11:09 CET',
    commit: '8f83059',
    area: 'Resumen Global · Gráficas · Scroll',
    summary: 'Gráfica normalizada en blanco antes de 2027 y conservación de scroll en filtros',
    details: 'La gráfica de evolución patrimonial Base 100 (cartera e índices) permanece en blanco hasta el 01/01/2027 y los filtros de Rentas netas generadas ya no devuelven el scroll hacia arriba.'
  },
  {
    version: '2026.12.14.1',
    dateCet: '14/12/2026 10:56 CET',
    commit: 'a576cf3',
    area: 'PWA · Android y Escritorio',
    summary: 'Habilitada instalación nativa como aplicación (manifest, iconos PNG y Service Worker v1)',
    details: 'Incorporados manifest.webmanifest, iconos de 192 px / 512 px / maskable y Service Worker ligero para instalar Finance Manager como app nativa en Android y escritorio.'
  },
  {
    version: '2026.12.14.0',
    dateCet: '14/12/2026 09:16 CET',
    commit: '4c54bb1',
    area: 'Lanzamiento Inicial',
    summary: 'Publicación inicial de Finance Manager en GitHub Pages con sincronización Google Drive',
    details: 'Versión completa con 6 pestañas (Resumen Global, Acciones, Bitcoin, Liquidez, Opciones, Dividendos), formato europeo, FX BCE 12:00 CET, BTC horario, parser Excel .xlsx, Undo 5 pasos, datos ficticios en Opciones/Dividendos y respaldo Google Drive.'
  }
];

export function formatMadridDateTime(input) {
  if (!input) return '—';
  const d = typeof input === 'number' ? new Date(input) : new Date(String(input));
  if (Number.isNaN(d.getTime())) return String(input);
  try {
    const parts = new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).formatToParts(d);
    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
  } catch {
    return d.toISOString().replace('T', ' ').slice(0, 19);
  }
}

export function appendChangeLogEntry(data, { category, action, detail = '', source = 'Usuario', ts = null, id = null } = {}) {
  if (!data || !action) return null;
  if (!Array.isArray(data.changeLog)) data.changeLog = [];

  const stampMs = ts ? (typeof ts === 'number' ? ts : Date.parse(String(ts))) : Date.now();
  const safeMs = Number.isFinite(stampMs) ? stampMs : Date.now();
  const iso = new Date(safeMs).toISOString();
  const entryId = id || `chg-${safeMs}-${Math.random().toString(36).slice(2, 7)}`;

  if (data.changeLog.some((e) => e.id === entryId)) return null;

  const entry = {
    id: entryId,
    ts: iso,
    category: String(category || 'General'),
    action: String(action),
    detail: String(detail || ''),
    source: String(source || 'Usuario')
  };

  data.changeLog.unshift(entry);
  if (data.changeLog.length > MAX_CHANGE_LOG_ENTRIES) {
    data.changeLog = data.changeLog.slice(0, MAX_CHANGE_LOG_ENTRIES);
  }
  return entry;
}

/**
 * Reconstruye hitos retroactivos recuperables de datos guardados antes de activar changeLog
 * (historial Undo de Acciones/Liquidez, últimas cargas Excel y marca temporal de edición previa).
 */
export function ensureRetroactiveChangeLog(data) {
  if (!data) return [];
  if (!Array.isArray(data.changeLog)) data.changeLog = [];

  const existingIds = new Set(data.changeLog.map((e) => e.id));
  const addRetro = (entry) => {
    if (!entry.id || existingIds.has(entry.id)) return;
    existingIds.add(entry.id);
    data.changeLog.push(entry);
  };

  const eqUndo = Array.isArray(data.equitiesConfig?.undoHistory) ? data.equitiesConfig.undoHistory : [];
  eqUndo.forEach((u) => {
    if (!u || !u.label) return;
    const ms = Number(u.ts) || Date.now();
    addRetro({
      id: `retro-eq-${ms}-${String(u.label).slice(0, 24)}`,
      ts: new Date(ms).toISOString(),
      category: 'Acciones',
      action: u.label,
      detail: 'Recuperado automáticamente del historial previo de Acciones (Undo)',
      source: 'Recuperado (previo)'
    });
  });

  const liqUndo = Array.isArray(data.liquidityConfig?.undoHistory) ? data.liquidityConfig.undoHistory : [];
  liqUndo.forEach((u) => {
    if (!u || !u.label) return;
    const ms = Number(u.ts) || Date.now();
    addRetro({
      id: `retro-liq-${ms}-${String(u.label).slice(0, 24)}`,
      ts: new Date(ms).toISOString(),
      category: 'Liquidez',
      action: u.label,
      detail: 'Recuperado automáticamente del historial previo de Liquidez (Undo)',
      source: 'Recuperado (previo)'
    });
  });

  if (data.options?.lastUploadAt && data.options?.lastUploadName && data.meta?.hasUserChanges) {
    addRetro({
      id: `retro-opt-${data.options.lastUploadAt}-${data.options.lastUploadName}`,
      ts: `${data.options.lastUploadAt}T12:00:00.000Z`,
      category: 'Opciones',
      action: `Carga Excel Opciones: ${data.options.lastUploadName}`,
      detail: `${data.options.rows?.length || 0} operaciones registradas`,
      source: 'Recuperado (previo)'
    });
  }

  if (data.dividends?.lastUploadAt && data.dividends?.lastUploadName && data.meta?.hasUserChanges) {
    addRetro({
      id: `retro-div-${data.dividends.lastUploadAt}-${data.dividends.lastUploadName}`,
      ts: `${data.dividends.lastUploadAt}T12:00:00.000Z`,
      category: 'Dividendos',
      action: `Carga Excel Dividendos: ${data.dividends.lastUploadName}`,
      detail: `${data.dividends.rows?.length || 0} registros en tabla`,
      source: 'Recuperado (previo)'
    });
  }

  if (data.meta?.hasUserChanges && data.meta?.updatedAt && data.changeLog.length === 0) {
    addRetro({
      id: `retro-meta-${data.meta.updatedAt}`,
      ts: data.meta.updatedAt,
      category: 'Cartera',
      action: 'Última modificación guardada previa al registro detallado',
      detail: `${data.equities?.length || 0} acciones · ${data.liquidity?.length || 0} cuentas · ${data.bitcoin?.transactions?.length || 0} mov. BTC`,
      source: 'Recuperado (previo)'
    });
  }

  data.changeLog.sort((a, b) => (Date.parse(b.ts) || 0) - (Date.parse(a.ts) || 0));
  if (data.changeLog.length > MAX_CHANGE_LOG_ENTRIES) {
    data.changeLog = data.changeLog.slice(0, MAX_CHANGE_LOG_ENTRIES);
  }
  return data.changeLog;
}

/**
 * Prepara las 2 hojas del libro Excel (.xlsx) descargable desde Resumen Global:
 * 1) Cambios Cartera (acciones/movimientos del usuario + hitos recuperados)
 * 2) Evolución App (changelog retroactivo completo desde la subida inicial)
 */
export function buildChangeTrackWorkbookSheets(data, gdriveCfg = null) {
  ensureRetroactiveChangeLog(data);
  const logItems = [...(data?.changeLog || [])];

  if (gdriveCfg?.lastSyncAt) {
    const syncId = `gdrive-last-${gdriveCfg.lastSyncAt}`;
    if (!logItems.some((i) => i.id === syncId)) {
      logItems.push({
        id: syncId,
        ts: gdriveCfg.lastSyncAt,
        category: 'Google Drive',
        action: 'Última sincronización en la nube',
        detail: gdriveCfg.userEmail ? `Cuenta: ${gdriveCfg.userEmail}` : 'Archivo Finance Manager/finance_manager_data.json',
        source: 'Google Drive'
      });
    }
  }

  logItems.sort((a, b) => (Date.parse(b.ts) || 0) - (Date.parse(a.ts) || 0));

  const portfolioRows = logItems.length
    ? logItems.map((item) => [
        formatMadridDateTime(item.ts),
        item.category || 'General',
        item.action || '—',
        item.detail || '',
        item.source || 'Usuario'
      ])
    : [
        [
          formatMadridDateTime(Date.now()),
          'Inicio',
          'Registro automático activado',
          'Aún no se han realizado ediciones manuales sobre la cartera desde esta versión; a partir de ahora cada cambio quedará guardado aquí.',
          'Sistema'
        ]
      ];

  const appRows = APP_RELEASE_HISTORY.map((rel) => [
    rel.version,
    rel.dateCet,
    rel.commit,
    rel.area,
    rel.summary,
    rel.details
  ]);

  return [
    {
      name: 'Cambios Cartera',
      headers: ['Fecha / Hora (Madrid)', 'Sección', 'Cambio realizado', 'Detalle', 'Origen'],
      rows: portfolioRows
    },
    {
      name: 'Evolución App',
      headers: ['Versión', 'Fecha / Hora (Madrid)', 'Commit', 'Área', 'Resumen del cambio', 'Detalle completo'],
      rows: appRows
    }
  ];
}
