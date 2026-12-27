// Sistema completo de modales HTML (sin window.prompt/confirm para compatibilidad 100% en iframes y móviles)
import { formatNumberEU, formatCurrencyEU, formatDateEU } from '../core/formatters.js';
import {
  loadGdriveConfig,
  hasValidGdriveToken,
  getGdriveOriginInfo,
  buildGdriveShareableSetupUrl,
  GDRIVE_FOLDER_NAME,
  GDRIVE_FILE_NAME
} from '../core/googleDriveSync.js';
import { escapeAttr } from './charts.js';

export function renderModalHtml(data, ui) {
  const modal = ui.modal;
  if (!modal) return '';

  const closeBtn = `<button type="button" class="ag-btn py-1 px-2.5" data-action="close-modal" aria-label="Cerrar">✕</button>`;

  // 1) Añadir nueva acción una a una (sin campo editable de Precio Actual; toma cierre oficial anterior)
  if (modal.type === 'ADD_EQUITY') {
    const pre2027 = modal.pre2027 !== false;
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-semibold m-0">Subir Nueva Acción a Cartera</h3>
            ${closeBtn}
          </div>
          <form id="form-add-equity" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Ticker *</label>
                <input id="add-eq-ticker-input" name="ticker" required class="ag-input w-full uppercase" placeholder="Ej. AAPL, NVDA, SAN.MC"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nombre de la Empresa</label>
                <input name="name" class="ag-input w-full" placeholder="Ej. Apple Inc."/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nº de Acciones *</label>
                <input name="shares" type="text" required class="ag-input w-full tabular-nums" placeholder="Ej. 100"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Divisa *</label>
                <select name="currency" class="ag-select w-full">
                  <option value="EUR">EUR (€)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Precio de Compra *</label>
                <input name="avgPrice" type="text" required class="ag-input w-full tabular-nums" placeholder="Ej. 185,50"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Bróker de Compra *</label>
                <input name="broker" required class="ag-input w-full" value="Interactive Brokers" placeholder="Interactive Brokers, DEGIRO..."/>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Sector</label>
                <input name="sector" class="ag-input w-full" value="Renta Variable"/>
              </div>
            </div>

            <!-- Previsualización automática de cierre oficial del día anterior (no editable) -->
            <div class="p-2.5 rounded-lg text-xs flex items-center justify-between gap-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <span style="color:var(--ag-text-secondary)">Cierre oficial día anterior (auto):</span>
              <strong id="add-eq-quote-preview" class="tabular-nums" style="color:var(--ag-primary)">
                Introduce un ticker para consultar cierre oficial
              </strong>
            </div>

            <div class="p-3 rounded-lg space-y-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="text-xs font-medium">Fecha de compra (visible solo al pasar el cursor sobre el bróker)</div>
              <label class="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" name="pre2027" id="chk-eq-pre2027" ${pre2027 ? 'checked' : ''} data-action="toggle-modal-pre2027"/>
                <span>Marcar como <strong>“Compra anterior a 2027”</strong> (sin fecha exacta)</span>
              </label>
              <div id="wrap-eq-date" style="display:${pre2027 ? 'none' : 'block'}">
                <label class="block text-xs mb-1 mt-1" style="color:var(--ag-text-secondary)">Fecha exacta de compra</label>
                <input type="date" name="purchaseDate" class="ag-input w-full" value="2027-01-15"/>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar acción</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 2) Actualizar acción existente una a una (sin edición manual de precio actual)
  if (modal.type === 'UPDATE_EQUITY') {
    const pos = data.equities.find((e) => e.id === modal.id);
    if (!pos) return '';
    const subMode = modal.subMode || 'ADD_LOT'; // 'ADD_LOT' | 'EDIT_DIRECT'
    const pre2027 = modal.pre2027 !== undefined ? modal.pre2027 : (subMode === 'ADD_LOT' ? false : Boolean(pos.pre2027));
    const closeInfo = `${formatCurrencyEU(pos.currentPrice, pos.currency)} (${pos.prevCloseDate ? formatDateEU(pos.prevCloseDate) : 'Oficial'})`;

    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="text-base font-semibold m-0">Actualizar ${pos.ticker} en Cartera</h3>
              <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
                Actual: ${formatNumberEU(pos.shares, 2)} acc. · Precio medio ${formatCurrencyEU(pos.avgPrice, pos.currency)} · ${pos.broker}
              </p>
            </div>
            ${closeBtn}
          </div>

          <div class="ag-seg-group w-full mb-4">
            <button type="button" class="ag-seg-btn flex-1 ${subMode === 'ADD_LOT' ? 'active' : ''}" data-action="set-update-eq-mode" data-mode="ADD_LOT">
              Añadir compra (recalcular media)
            </button>
            <button type="button" class="ag-seg-btn flex-1 ${subMode === 'EDIT_DIRECT' ? 'active' : ''}" data-action="set-update-eq-mode" data-mode="EDIT_DIRECT">
              Editar posición total / Venta
            </button>
          </div>

          <form id="form-update-equity" data-id="${pos.id}" data-submode="${subMode}" class="space-y-3">
            ${
              subMode === 'ADD_LOT'
                ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nº de acciones compradas *</label>
                  <input name="shares" type="text" required class="ag-input w-full tabular-nums" placeholder="Ej. 50"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Precio de compra del lote *</label>
                  <input name="price" type="text" required class="ag-input w-full tabular-nums" value="${formatNumberEU(pos.currentPrice, 2)}"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Divisa *</label>
                  <select name="currency" class="ag-select w-full">
                    <option value="EUR" ${pos.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                    <option value="USD" ${pos.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Bróker de la compra *</label>
                  <input name="broker" required class="ag-input w-full" value="${escapeAttr(pos.broker)}"/>
                </div>
                <div class="sm:col-span-2 p-2.5 rounded-lg text-xs flex items-center justify-between" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
                  <span style="color:var(--ag-text-secondary)">Cotización oficial (cierre anterior):</span>
                  <strong class="tabular-nums">${closeInfo}</strong>
                </div>
              </div>
            `
                : `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nombre Empresa</label>
                  <input name="name" class="ag-input w-full" value="${escapeAttr(pos.name)}"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Sector</label>
                  <input name="sector" class="ag-input w-full" value="${escapeAttr(pos.sector)}"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nº total de acciones *</label>
                  <input name="shares" type="text" required class="ag-input w-full tabular-nums" value="${formatNumberEU(pos.shares, 2)}"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Precio medio *</label>
                  <input name="avgPrice" type="text" required class="ag-input w-full tabular-nums" value="${formatNumberEU(pos.avgPrice, 2)}"/>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Divisa *</label>
                  <select name="currency" class="ag-select w-full">
                    <option value="EUR" ${pos.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                    <option value="USD" ${pos.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Bróker *</label>
                  <input name="broker" required class="ag-input w-full" value="${escapeAttr(pos.broker)}"/>
                </div>
                <div class="sm:col-span-2 p-2.5 rounded-lg text-xs flex items-center justify-between" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
                  <span style="color:var(--ag-text-secondary)">Precio cierre oficial anterior (no editable):</span>
                  <strong class="tabular-nums">${closeInfo}</strong>
                </div>
              </div>
            `
            }

            <div class="p-3 rounded-lg space-y-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <label class="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" name="pre2027" ${pre2027 ? 'checked' : ''} data-action="toggle-modal-pre2027"/>
                <span>Marcar como <strong>“Compra anterior a 2027”</strong></span>
              </label>
              <div style="display:${pre2027 ? 'none' : 'block'}">
                <label class="block text-xs mb-1 mt-1" style="color:var(--ag-text-secondary)">Fecha de compra</label>
                <input type="date" name="purchaseDate" class="ag-input w-full" value="${pos.purchaseDate || '2027-03-01'}"/>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Aplicar actualización</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 2b) Confirmación de eliminación de una acción (sin window.confirm para compatibilidad total)
  if (modal.type === 'CONFIRM_DELETE_EQUITY') {
    const pos = data.equities.find((e) => e.id === modal.id);
    if (!pos) return '';
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:440px">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">Confirmar eliminación</h3>
            ${closeBtn}
          </div>
          <p class="text-sm m-0 mb-3">
            ¿Estás seguro de que quieres eliminar <strong>${pos.ticker}</strong> (${pos.name || pos.ticker}) de tu cartera de acciones?
          </p>
          <div class="p-3 rounded-lg text-xs space-y-1 mb-4" style="background:var(--ag-surface-2);border:1px solid var(--ag-border);color:var(--ag-text-secondary)">
            <div class="flex justify-between"><span>Nº de acciones:</span><strong class="tabular-nums">${formatNumberEU(pos.shares, 2)}</strong></div>
            <div class="flex justify-between"><span>Precio medio:</span><strong class="tabular-nums">${formatCurrencyEU(pos.avgPrice, pos.currency)}</strong></div>
            <div class="flex justify-between"><span>Bróker:</span><strong>${pos.broker}</strong></div>
          </div>
          <p class="text-xs m-0 mb-4" style="color:var(--ag-text-muted)">
            Si cambias de opinión, podrás revertir este cambio con el botón <strong>↶ Deshacer</strong> (últimos 5 cambios).
          </p>
          <div class="flex justify-end gap-2">
            <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
            <button type="button" class="ag-btn ag-btn-danger" data-action="confirm-delete-equity" data-id="${pos.id}">
              Sí, eliminar acción
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // 2c) Configuración de feed oficial de cotizaciones al cierre del día anterior
  if (modal.type === 'QUOTES_FEED_CONFIG') {
    const qCfg = data.equitiesConfig?.quotesConfig || { provider: 'BUILTIN', apiKey: '' };
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:490px">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">Feed Oficial de Cierres (Día Anterior)</h3>
            ${closeBtn}
          </div>
          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-secondary)">
            El precio actual de cada acción no es editable manualmente: se sincroniza automáticamente con la cotización oficial de su mercado correspondiente.
          </p>
          <form id="form-quotes-config" class="space-y-3">
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Proveedor de cotizaciones oficiales</label>
              <select name="provider" class="ag-select w-full">
                <option value="HYBRID_FINNHUB_TV" ${qCfg.provider === 'HYBRID_FINNHUB_TV' ? 'selected' : ''}>Modelo Híbrido: EE. UU. (Finnhub/TradingView) + Europa (TradingView)</option>
                <option value="FINNHUB" ${qCfg.provider === 'FINNHUB' ? 'selected' : ''}>Finnhub / TradingView EE. UU. + Europa protegida (TradingView)</option>
                <option value="TWELVEDATA" ${qCfg.provider === 'TWELVEDATA' ? 'selected' : ''}>Twelve Data API (EE. UU. y Europa EOD)</option>
                <option value="BUILTIN" ${qCfg.provider === 'BUILTIN' ? 'selected' : ''}>Catálogo Oficial Integrado (Sin clave API)</option>
              </select>
            </div>
            <div class="p-2.5 rounded-lg text-[11px] leading-relaxed" style="background:var(--ag-primary-soft);border:1px solid var(--ag-primary);color:var(--ag-text-secondary)">
              <strong>Protección automática EE. UU. vs Europa:</strong> En el modo Híbrido / Finnhub, las acciones de <strong>EE. UU. (USD)</strong> usan Finnhub si hay clave API o <strong>TradingView EE. UU. (NASDAQ/NYSE)</strong> automáticamente sin clave adicional, con refresco programado a las <strong>15:30, 20:00 y 23:00 CET</strong>. Los valores europeos (<code>.PA</code>, <code>.AS</code>, <code>.MI</code>, <code>.MC</code>, <code>.DE</code>, divisas <code>EUR</code> y tickers como <code>MC</code>, <code>PLX</code>, <code>RMS</code>) se <strong>excluyen de Finnhub</strong> para evitar colisiones y se consultan en <strong>Euronext / Borsa Italiana / TradingView</strong>.
            </div>
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Clave API (Finnhub para EE. UU. o Twelve Data)</label>
              <input name="apiKey" type="text" class="ag-input w-full" value="${escapeAttr(qCfg.apiKey || '')}" placeholder="Pega tu clave gratuita de API si usas feed en vivo"/>
            </div>
            <div class="p-3 rounded-lg space-y-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <div class="text-xs font-medium">Importar cierres oficiales desde CSV (Ticker;PrecioCierre;Fecha)</div>
              <label class="ag-btn text-xs cursor-pointer inline-flex">
                <span>Cargar CSV de cierres oficiales</span>
                <input type="file" accept=".csv,text/csv" class="hidden" data-action="import-official-quotes-csv"/>
              </label>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar y sincronizar</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 3) Edición rápida de Efectivo Manual en Liquidez (nunca FX ni cotizaciones de mercado)
  if (modal.type === 'QUICK_NUMBER') {
    const todayIso = modal.defaultDate || new Date().toISOString().slice(0, 10);
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:420px">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">${modal.title}</h3>
            ${closeBtn}
          </div>
          <form id="form-quick-number" data-target="${modal.target}" data-id="${modal.id || ''}" class="space-y-3">
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">${modal.label}</label>
              <input name="value" type="text" required class="ag-input w-full tabular-nums text-base font-semibold" value="${escapeAttr(modal.initialValue)}" autofocus/>
            </div>
            ${
              modal.target === 'CASH_BALANCE'
                ? `
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Fecha</label>
                  <input name="eventDate" type="date" class="ag-input w-full text-xs" value="${escapeAttr(todayIso)}"/>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Comentario (visible en Evolución)</label>
                  <input name="comment" type="text" class="ag-input w-full text-xs" placeholder="Ej. Entrada de efectivo / Nómina / Prima"/>
                </div>
              </div>
            `
                : ''
            }
            ${modal.hint ? `<p class="text-xs m-0" style="color:var(--ag-text-muted)">${modal.hint}</p>` : ''}
            <div class="flex justify-end gap-2 pt-1">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Actualizar</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 4) Modal Compra / Venta de Bitcoin
  if (modal.type === 'BTC_TX') {
    const existing = modal.id ? data.bitcoin.transactions.find((t) => t.id === modal.id) : null;
    const pre2027 = modal.pre2027 !== undefined ? modal.pre2027 : (existing ? Boolean(existing.pre2027) : false);

    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-semibold m-0">${existing ? 'Editar Operación Bitcoin' : 'Registrar Operación Bitcoin'}</h3>
            ${closeBtn}
          </div>
          <form id="form-btc-tx" data-id="${existing?.id || ''}" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Tipo de operación *</label>
                <select name="type" class="ag-select w-full">
                  <option value="BUY" ${!existing || existing.type === 'BUY' ? 'selected' : ''}>Compra (Acumulación)</option>
                  <option value="SELL" ${existing?.type === 'SELL' ? 'selected' : ''}>Venta (Reducción)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Cantidad BTC *</label>
                <input name="amountBtc" type="text" required class="ag-input w-full tabular-nums" value="${existing ? formatNumberEU(existing.amountBtc, 6) : '0,100000'}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Precio unitario BTC *</label>
                <input name="unitPrice" type="text" required class="ag-input w-full tabular-nums" value="${existing ? formatNumberEU(existing.unitPrice, 2) : formatNumberEU(data.bitcoin.spotEur, 2)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Divisa de la operación *</label>
                <select name="currency" class="ag-select w-full">
                  <option value="EUR" ${!existing || existing.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                  <option value="USD" ${existing?.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Comisión</label>
                <input name="fee" type="text" class="ag-input w-full tabular-nums" value="${existing ? formatNumberEU(existing.fee || 0, 2) : '0,00'}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Custodia / Exchange</label>
                <input name="custody" class="ag-input w-full" value="${escapeAttr(existing?.custody || 'Cold Wallet (Ledger)')}"/>
              </div>
            </div>

            <div class="p-3 rounded-lg space-y-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <label class="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" name="pre2027" ${pre2027 ? 'checked' : ''} data-action="toggle-modal-pre2027"/>
                <span>Operación anterior a 2027</span>
              </label>
              <div style="display:${pre2027 ? 'none' : 'block'}">
                <label class="block text-xs mb-1 mt-1" style="color:var(--ag-text-secondary)">Fecha de compra / venta</label>
                <input type="date" name="date" class="ag-input w-full" value="${existing?.date || '2027-04-01'}"/>
              </div>
            </div>

            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Notas</label>
              <input name="notes" class="ag-input w-full" value="${escapeAttr(existing?.notes || '')}" placeholder="Opcional"/>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar operación BTC</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 5) Modal Cuenta de Liquidez
  if (modal.type === 'CASH_ACCOUNT') {
    const existing = modal.id ? data.liquidity.find((a) => a.id === modal.id) : null;
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-semibold m-0">${existing ? 'Editar Cuenta de Liquidez' : 'Añadir Cuenta de Liquidez'}</h3>
            ${closeBtn}
          </div>
          <form id="form-cash-account" data-id="${existing?.id || ''}" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Bróker / Entidad *</label>
                <input name="broker" required class="ag-input w-full" value="${escapeAttr(existing?.broker || 'Interactive Brokers')}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nombre de la Cuenta *</label>
                <input name="accountName" required class="ag-input w-full" value="${escapeAttr(existing?.accountName || 'Cuenta Efectivo')}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Divisa *</label>
                <select name="currency" class="ag-select w-full">
                  <option value="EUR" ${!existing || existing.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                  <option value="USD" ${existing?.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Saldo Manual Actual *</label>
                <input name="balance" type="text" required class="ag-input w-full tabular-nums" value="${existing ? formatNumberEU(existing.balance, 2) : '5.000,00'}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Remuneración (% TAE)</label>
                <input name="apy" type="text" class="ag-input w-full tabular-nums" value="${existing ? formatNumberEU(existing.apy || 0, 2) : '2,50'}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Fecha actualización</label>
                <input name="lastUpdated" type="date" class="ag-input w-full" value="${existing?.lastUpdated || '2026-12-11'}"/>
              </div>
            </div>
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Notas de la cuenta</label>
              <input name="notes" class="ag-input w-full" value="${escapeAttr(existing?.notes || '')}" placeholder="Ej. Efectivo independiente de opciones"/>
            </div>
            <label class="flex items-start gap-2.5 p-2.5 rounded-lg cursor-pointer" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <input
                type="checkbox"
                name="includeInReturn"
                class="mt-0.5"
                ${!existing || existing.includeInReturn !== false ? 'checked' : ''}
              />
              <span class="text-xs leading-snug">
                <strong style="color:var(--ag-text)">Contabilizar en rentabilidad / colateral (Capital de Inversión)</strong>
                <span class="block mt-0.5" style="color:var(--ag-text-muted)">
                  Desmarca para cuentas personales o colchón de desempleo: seguirán sumando en <em>Patrimonio Neto Total</em>, pero no distorsionarán tu TWR, TIR ni % de rentas.
                </span>
              </span>
            </label>
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Comentario del movimiento (si varía el saldo · visible en Evolución)</label>
              <input name="movementComment" class="ag-input w-full" placeholder="Ej. Aportación nueva de efectivo / Reembolso / Prima"/>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar cuenta</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 5b) Confirmación de eliminación de cuenta de liquidez (sin window.confirm)
  if (modal.type === 'CONFIRM_DELETE_CASH_ACCOUNT') {
    const acc = data.liquidity.find((a) => a.id === modal.id);
    if (!acc) return '';
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:440px">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">Confirmar eliminación de cuenta</h3>
            ${closeBtn}
          </div>
          <p class="text-sm m-0 mb-3">
            ¿Estás seguro de que quieres eliminar la cuenta <strong>${acc.accountName}</strong> (${acc.broker})?
          </p>
          <div class="p-3 rounded-lg text-xs space-y-1 mb-4" style="background:var(--ag-surface-2);border:1px solid var(--ag-border);color:var(--ag-text-secondary)">
            <div class="flex justify-between"><span>Divisa:</span><strong>${acc.currency}</strong></div>
            <div class="flex justify-between"><span>Saldo actual:</span><strong class="tabular-nums">${formatCurrencyEU(acc.balance, acc.currency)}</strong></div>
            <div class="flex justify-between"><span>Remuneración:</span><strong>${formatNumberEU(acc.apy || 0, 2)} % TAE</strong></div>
          </div>
          <p class="text-xs m-0 mb-4" style="color:var(--ag-text-muted)">
            Si cambias de opinión, podrás revertir este cambio con el botón <strong>↶ Deshacer</strong> (últimos 5 cambios).
          </p>
          <div class="flex justify-end gap-2">
            <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
            <button type="button" class="ag-btn ag-btn-danger" data-action="confirm-delete-cash-account" data-id="${acc.id}">
              Sí, eliminar cuenta
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // 6) Modal Añadir Corte de Evolución 2027+
  if (modal.type === 'ADD_SNAPSHOT') {
    const last = data.performanceSeries[data.performanceSeries.length - 1] || {
      date: '2027-12-31',
      portfolio: 113,
      equities: 114,
      sp500: 110,
      msciWorld: 109,
      nasdaq100: 115
    };
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">Registrar Punto de Evolución (Base 100 · ≥ 01/01/2027)</h3>
            ${closeBtn}
          </div>
          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-muted)">
            Introduce valores en Base 100 (donde el 01/01/2027 = 100,00) para actualizar o añadir una fecha a la serie.
          </p>
          <form id="form-add-snapshot" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="sm:col-span-2">
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Fecha (mínimo 01/01/2027) *</label>
                <input type="date" name="date" min="2027-01-01" required class="ag-input w-full" value="2027-12-31"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Mi Cartera (Base 100)</label>
                <input type="text" name="portfolio" required class="ag-input w-full tabular-nums" value="${formatNumberEU(last.portfolio, 2)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Cartera Acciones (Base 100)</label>
                <input type="text" name="equities" required class="ag-input w-full tabular-nums" value="${formatNumberEU(last.equities, 2)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">S&amp;P 500 (Base 100)</label>
                <input type="text" name="sp500" required class="ag-input w-full tabular-nums" value="${formatNumberEU(last.sp500, 2)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">MSCI World (Base 100)</label>
                <input type="text" name="msciWorld" required class="ag-input w-full tabular-nums" value="${formatNumberEU(last.msciWorld, 2)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nasdaq 100 (Base 100)</label>
                <input type="text" name="nasdaq100" required class="ag-input w-full tabular-nums" value="${formatNumberEU(last.nasdaq100, 2)}"/>
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar punto</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 7) Modal Registrar Movimiento / Comentario de Montante Total (≥ 01/01/2027)
  if (modal.type === 'ADD_WEALTH_EVENT') {
    const todayIso = modal.defaultDate || new Date().toISOString().slice(0, 10);
    const defaultDate = todayIso >= '2027-01-01' ? todayIso : '2027-01-01';
    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:460px">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-base font-semibold m-0">Registrar Movimiento o Comentario (≥ 01/01/2027)</h3>
            ${closeBtn}
          </div>
          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-muted)">
            Anota una entrada o salida de efectivo (o un hito de valoración) para que aparezca con su cantidad, porcentaje y comentario en el gráfico de Evolución de la Cartera.
          </p>
          <form id="form-wealth-event" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Fecha (mín. 01/01/2027) *</label>
                <input type="date" name="date" min="2027-01-01" required class="ag-input w-full" value="${escapeAttr(defaultDate)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Tipo de movimiento *</label>
                <select name="type" class="ag-select w-full">
                  <option value="CASH_IN">Entrada de efectivo (+)</option>
                  <option value="CASH_OUT">Salida de efectivo (-)</option>
                  <option value="MANUAL">Hito / Valoración manual</option>
                </select>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Importe del flujo (EUR)</label>
                <input type="text" name="amountEur" class="ag-input w-full tabular-nums" placeholder="Ej. 10.000,00"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Montante total tras el cambio (opc.)</label>
                <input type="text" name="totalAfterEur" class="ag-input w-full tabular-nums" placeholder="Auto si se deja vacío"/>
              </div>
            </div>
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Comentario (visible en el tooltip del gráfico) *</label>
              <input type="text" name="comment" required class="ag-input w-full" placeholder="Ej. Entrada de efectivo por ahorro mensual / Bonus"/>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="ag-btn" data-action="close-modal">Cancelar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar en evolución</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // 9) Sincronización en la nube con Google Drive (PC y móvil)
  if (modal.type === 'GDRIVE_SYNC') {
    const cfg = loadGdriveConfig();
    const gState = ui.gdrive || { status: 'disconnected', error: null, conflict: null };
    const connected = hasValidGdriveToken();
    const originInfo = getGdriveOriginInfo();
    const shareUrl = buildGdriveShareableSetupUrl(cfg.clientId);

    const fmtTs = (iso) => {
      if (!iso) return 'Nunca';
      try {
        return new Intl.DateTimeFormat('es-ES', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }).format(new Date(iso));
      } catch {
        return String(iso);
      }
    };

    const statusBadge =
      gState.status === 'syncing'
        ? `<span class="ag-badge ag-badge-info">Sincronizando…</span>`
        : gState.status === 'conflict'
        ? `<span class="ag-badge ag-badge-amber">Conflicto pendiente</span>`
        : gState.status === 'error'
        ? `<span class="ag-badge ag-badge-neg">Error</span>`
        : connected && gState.status === 'pending'
        ? `<span class="ag-badge ag-badge-amber">Cambios pendientes</span>`
        : connected
        ? `<span class="ag-badge ag-badge-pos">Conectado · Sincronizado</span>`
        : `<span class="ag-badge ag-badge-neutral">Desconectado</span>`;

    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:580px">
          <div class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-semibold m-0">Sincronización con Google Drive</h3>
              ${statusBadge}
            </div>
            ${closeBtn}
          </div>

          <p class="text-xs m-0 mb-3" style="color:var(--ag-text-secondary)">
            Guarda y sincroniza automáticamente un archivo único <code>${GDRIVE_FOLDER_NAME}/${GDRIVE_FILE_NAME}</code> en tu propio Google Drive para usar Finance Manager desde <strong>PC y móvil</strong> sin servidores intermedios. Permiso mínimo (<code>drive.file</code>): la app solo accede a su propio archivo.
          </p>

          ${
            !originInfo.isSupported
              ? `
            <div class="p-3 rounded-lg text-xs mb-3" style="background:var(--ag-amber-soft);border:1px solid var(--ag-amber);color:var(--ag-text)">
              <div class="font-semibold mb-1" style="color:var(--ag-amber)">⚠ Necesitas abrir la app desde HTTPS (no <code>file://</code>)</div>
              <p class="m-0" style="color:var(--ag-text-secondary)">
                Google OAuth bloquea inicios de sesión desde archivos locales (<code>file://</code>). Publica la carpeta o el archivo <code>finance_manager.html</code> gratis en <strong>GitHub Pages, Cloudflare Pages o Netlify</strong> para abrirlo desde una URL <code>https://</code> en tu PC y móvil.
              </p>
            </div>
          `
              : `
            <div class="p-2.5 rounded-lg text-xs mb-3 flex flex-wrap items-center justify-between gap-2" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
              <span style="color:var(--ag-text-secondary)">Origen autorizado actual: <strong style="color:var(--ag-text)">${escapeAttr(originInfo.origin)}</strong></span>
              <button type="button" class="ag-btn py-1 px-2 text-xs" data-action="copy-gdrive-origin" data-origin="${escapeAttr(originInfo.origin)}">Copiar origen</button>
            </div>
          `
          }

          ${
            gState.error
              ? `
            <div class="p-3 rounded-lg text-xs mb-3" style="background:var(--ag-negative-soft);border:1px solid var(--ag-negative);color:var(--ag-negative)">
              <strong>Error:</strong> ${escapeAttr(gState.error)}
            </div>
          `
              : ''
          }

          ${
            gState.conflict
              ? `
            <div class="p-3 rounded-lg text-xs mb-3 space-y-2" style="background:var(--ag-amber-soft);border:1px solid var(--ag-amber)">
              <div class="font-semibold" style="color:var(--ag-amber)">Se han detectado cambios tanto en este dispositivo como en Google Drive</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2" style="color:var(--ag-text)">
                <div class="p-2 rounded" style="background:var(--ag-surface)">
                  <div style="color:var(--ag-text-muted)">Este dispositivo (local)</div>
                  <strong class="tabular-nums">${fmtTs(data.meta.updatedAt)}</strong>
                </div>
                <div class="p-2 rounded" style="background:var(--ag-surface)">
                  <div style="color:var(--ag-text-muted)">Archivo en Google Drive</div>
                  <strong class="tabular-nums">${fmtTs(gState.conflict.remoteData?.meta?.updatedAt || gState.conflict.remoteModifiedTime)}</strong>
                </div>
              </div>
              <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" class="ag-btn ag-btn-primary text-xs" data-action="gdrive-resolve-use-remote">↓ Usar versión de Google Drive</button>
                <button type="button" class="ag-btn text-xs" data-action="gdrive-resolve-use-local">↑ Sobrescribir Drive con local</button>
              </div>
            </div>
          `
              : ''
          }

          <!-- Estado actual de cuenta y última sincronización -->
          <div class="p-3 rounded-lg text-xs mb-3 space-y-1.5" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
            <div class="flex justify-between gap-2">
              <span style="color:var(--ag-text-muted)">Cuenta Google:</span>
              <strong>${cfg.userEmail ? escapeAttr(cfg.userEmail) : (connected ? 'Sesión activa' : 'Sin conectar')}</strong>
            </div>
            <div class="flex justify-between gap-2">
              <span style="color:var(--ag-text-muted)">Archivo en Drive:</span>
              <code>${GDRIVE_FOLDER_NAME}/${GDRIVE_FILE_NAME}</code>
            </div>
            <div class="flex justify-between gap-2">
              <span style="color:var(--ag-text-muted)">Última sincronización:</span>
              <strong class="tabular-nums">${fmtTs(cfg.lastSyncAt)}</strong>
            </div>
            <div class="flex justify-between gap-2">
              <span style="color:var(--ag-text-muted)">Último cambio local:</span>
              <span class="tabular-nums">${fmtTs(data.meta.updatedAt)}</span>
            </div>
          </div>

          <form id="form-gdrive-config" class="space-y-3">
            <div>
              <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Google OAuth 2.0 Client ID (Aplicación Web) *</label>
              <input
                name="clientId"
                type="text"
                class="ag-input w-full text-xs"
                value="${escapeAttr(cfg.clientId || '')}"
                placeholder="1234567890-xxxxxxxxxxxx.apps.googleusercontent.com"
                autocomplete="off"
              />
            </div>

            <label class="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" name="autoSync" ${cfg.autoSync !== false ? 'checked' : ''}/>
              <span><strong>Sincronización automática</strong> (sube cambios a Drive a los 2,5 s de editar)</span>
            </label>

            <div class="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" class="ag-btn ag-btn-primary text-xs">
                ${connected ? 'Guardar ajustes y reconectar' : 'Guardar y conectar con Google Drive'}
              </button>
              ${
                connected
                  ? `
                <button type="button" class="ag-btn text-xs" data-action="gdrive-push-now">↑ Subir ahora</button>
                <button type="button" class="ag-btn text-xs" data-action="gdrive-pull-now">↓ Descargar de Drive</button>
                <button type="button" class="ag-btn ag-btn-danger text-xs" data-action="gdrive-disconnect">Desconectar</button>
              `
                  : ''
              }
            </div>
          </form>

          ${
            shareUrl
              ? `
            <div class="mt-3 p-2.5 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2" style="background:var(--ag-primary-soft);border:1px solid var(--ag-primary)">
              <div>
                <div class="font-semibold">Acceso rápido para tu móvil</div>
                <div style="color:var(--ag-text-secondary)">Copia este enlace con tu Client ID preconfigurado para abrirlo en el móvil sin volver a escribirlo.</div>
              </div>
              <button type="button" class="ag-btn text-xs" data-action="copy-gdrive-mobile-link" data-url="${escapeAttr(shareUrl)}">Copiar enlace móvil</button>
            </div>
          `
              : ''
          }

          <details class="mt-3 p-2.5 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
            <summary class="cursor-pointer font-semibold">Guía rápida: crear tu Client ID gratuito en Google Cloud (2 min)</summary>
            <ol class="mt-2 mb-0 pl-4 space-y-1.5" style="color:var(--ag-text-secondary)">
              <li>Entra en <strong>console.cloud.google.com</strong> y crea un proyecto (ej. <em>Finance Manager</em>).</li>
              <li>En <strong>APIs y servicios → Biblioteca</strong>, activa <strong>Google Drive API</strong>.</li>
              <li>En <strong>Pantalla de consentimiento de OAuth</strong>, elige <em>Externo</em>, añade tu correo como <strong>Usuario de prueba</strong> (no hace falta verificación pública).</li>
              <li>En <strong>Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web</strong>, añade en <em>Orígenes de JavaScript autorizados</em> la URL <code>https://...</code> donde publiques la app.</li>
              <li>Copia el <strong>Client ID</strong> (termina en <code>.apps.googleusercontent.com</code>), pégalo arriba y pulsa <strong>Conectar con Google Drive</strong>.</li>
            </ol>
          </details>
        </div>
      </div>
    `;
  }

  if (modal.type === 'CASH_HISTORY_ENTRY') {
    const cur = data.meta?.displayCurrency || 'EUR';
    const fx = Number(data.meta?.usdToEur) || 0.92421;
    const saved = (Array.isArray(data.cashHistory) ? [...data.cashHistory] : [])
      .filter((p) => p && p.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const defaultDate = modal.date || new Date().toISOString().slice(0, 10);

    return `
      <div class="ag-modal-backdrop" data-action="backdrop-close-modal">
        <div class="ag-modal" style="max-width:540px">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="text-base font-semibold m-0">Registrar Corte Histórico de Efectivo</h3>
              <p class="text-xs m-0 mt-0.5" style="color:var(--ag-text-muted)">
                Añade o actualiza el efectivo (y opcionalmente el patrimonio total) en cualquier fecha pasada para enriquecer la comparativa histórica.
              </p>
            </div>
            ${closeBtn}
          </div>

          <form id="form-cash-history-entry" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Fecha *</label>
                <input name="date" type="date" required class="ag-input w-full" value="${escapeAttr(defaultDate)}"/>
              </div>
              <div>
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Efectivo Total (${cur}) *</label>
                <input name="cashAmount" type="text" required class="ag-input w-full tabular-nums" placeholder="Ej. 35.000,00"/>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Patrimonio Total de Cartera (${cur}) — opcional</label>
                <input name="portfolioAmount" type="text" class="ag-input w-full tabular-nums" placeholder="Si lo dejas vacío, se estimará para calcular el % s/ cartera"/>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs mb-1" style="color:var(--ag-text-secondary)">Nota / Comentario (opcional)</label>
                <input name="note" type="text" class="ag-input w-full" placeholder="Ej. Cierre mensual, entrada liquidez, venta posición..."/>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-1">
              <button type="button" class="ag-btn" data-action="close-modal">Cerrar</button>
              <button type="submit" class="ag-btn ag-btn-primary">Guardar corte histórico</button>
            </div>
          </form>

          ${
            saved.length
              ? `
            <div class="mt-4 pt-3" style="border-top:1px solid var(--ag-border)">
              <div class="text-xs font-semibold mb-2" style="color:var(--ag-text-secondary)">
                Cortes guardados (${saved.length})
              </div>
              <div class="space-y-1.5" style="max-height:190px;overflow-y:auto">
                ${saved
                  .slice(0, 30)
                  .map((p) => {
                    const cVal = cur === 'USD' ? (Number(p.totalCashEur) || 0) / fx : Number(p.totalCashEur) || 0;
                    const pVal = Number(p.portfolioEur) > 0 ? (cur === 'USD' ? Number(p.portfolioEur) / fx : Number(p.portfolioEur)) : null;
                    const pct = pVal && pVal > 0 ? (cVal / pVal) * 100 : null;
                    return `
                      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs" style="background:var(--ag-surface-2);border:1px solid var(--ag-border)">
                        <div class="min-w-0">
                          <span class="font-semibold tabular-nums">${formatDateEU(p.date)}</span>
                          <span class="ml-1.5 ag-badge ${p.manual ? 'ag-badge-info' : 'ag-badge-neutral'}">${p.manual ? 'Manual' : 'Auto'}</span>
                          ${p.note ? `<span class="ml-1.5 truncate" style="color:var(--ag-text-muted)">${escapeAttr(p.note)}</span>` : ''}
                        </div>
                        <div class="flex items-center gap-2 shrink-0 tabular-nums">
                          <strong>${formatCurrencyEU(cVal, cur, 0)}</strong>
                          ${pct !== null ? `<span style="color:#f59e0b">${formatNumberEU(pct, 1)} %</span>` : ''}
                          <button
                            type="button"
                            class="ag-btn ag-btn-danger py-0.5 px-1.5 text-xs"
                            data-action="delete-cash-history-point"
                            data-date="${escapeAttr(p.date)}"
                            title="Eliminar corte del ${formatDateEU(p.date)}"
                          >✕</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  }

  return '';
}
