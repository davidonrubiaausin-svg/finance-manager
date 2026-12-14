// Utilidades de exportación e importación en formato JSON y CSV (compatible con Excel europeo con ';' o ',')
import { parseNumberFlexible } from './formatters.js';

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob(['\uFEFF' + content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToJsonFile(filename, dataObj) {
  const json = JSON.stringify(dataObj, null, 2);
  downloadTextFile(filename, json, 'application/json;charset=utf-8');
}

export function serializeToCsv(headers, rows, delimiter = ';') {
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (s.includes(delimiter) || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const headLine = headers.map((h) => esc(h.label)).join(delimiter);
  const bodyLines = rows.map((r) => headers.map((h) => esc(r[h.key])).join(delimiter));
  return [headLine, ...bodyLines].join('\r\n');
}

export function parseCsvText(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';

  const lines = [];
  let cur = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cur.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      cur.push(field.trim());
      if (cur.some((cell) => cell !== '')) lines.push(cur);
      cur = [];
      field = '';
    } else {
      field += ch;
    }
  }
  cur.push(field.trim());
  if (cur.some((cell) => cell !== '')) lines.push(cur);

  if (lines.length < 2) return [];
  const headers = lines[0].map((h) => h.trim());
  return lines.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

export function mapCsvRowsToEquities(csvObjs) {
  return csvObjs
    .map((r, idx) => {
      const ticker = (r.Ticker || r.ticker || r.Simbolo || '').toUpperCase().trim();
      if (!ticker) return null;
      const shares = parseNumberFlexible(r.Shares ?? r['Nº acciones'] ?? r.Acciones ?? r.shares);
      const avgPrice = parseNumberFlexible(r.AvgPrice ?? r['Precio medio'] ?? r.avgPrice);
      const currentPrice = parseNumberFlexible(r.CurrentPrice ?? r['Precio actual'] ?? r.currentPrice ?? avgPrice);
      const currency = String(r.Currency ?? r.Divisa ?? r.currency ?? 'EUR').toUpperCase().trim();
      const broker = String(r.Broker ?? r['Bróker'] ?? r.broker ?? 'Interactive Brokers').trim();
      const sector = String(r.Sector ?? r.sector ?? 'Renta Variable').trim();
      const name = String(r.Name ?? r.Nombre ?? r.Empresa ?? ticker).trim();
      const rawDate = String(r.PurchaseDate ?? r['Fecha compra'] ?? r.purchaseDate ?? '').trim();
      const pre2027 = !rawDate || rawDate.toLowerCase().includes('anterior') || rawDate < '2027-01-01';
      const purchaseDate = pre2027 ? null : rawDate;

      return {
        id: `eq-imp-${Date.now()}-${idx}`,
        ticker,
        name,
        sector,
        shares,
        avgPrice,
        currentPrice: currentPrice > 0 ? currentPrice : avgPrice,
        prevCloseDate: null,
        quoteStatus: currentPrice > 0 ? 'FALLBACK_CSV' : 'PENDING',
        currency: currency === 'USD' ? 'USD' : 'EUR',
        broker,
        purchaseDate,
        pre2027,
        realizedPnlLocal: 0,
        lots: [{ date: purchaseDate, pre2027, shares, price: avgPrice, currency: currency === 'USD' ? 'USD' : 'EUR', broker }]
      };
    })
    .filter(Boolean);
}

export function mapCsvRowsToOfficialQuotes(csvObjs) {
  const quotes = {};
  const todayPrev = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  csvObjs.forEach((r) => {
    const tk = String(r.Ticker || r.ticker || r.Symbol || r.Simbolo || '').toUpperCase().trim();
    const price = parseNumberFlexible(r.PrevClose ?? r.PrecioCierre ?? r.Close ?? r.Precio ?? r.price);
    if (!tk || !(price > 0)) return;
    const dt = String(r.Fecha || r.CloseDate || r.Date || r.date || todayPrev).trim().slice(0, 10);
    const cur = String(r.Divisa || r.Currency || r.currency || '').toUpperCase().trim();
    quotes[tk] = {
      price,
      date: dt,
      currency: cur || undefined,
      exchange: 'CSV Oficial',
      source: 'CSV Cierre Oficial'
    };
  });
  return quotes;
}
