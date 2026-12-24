// Lector nativo de plantillas Excel (.xlsx) sin dependencias externas (compatible con CSP estricto y navegador/Node)
// Usa lectura del Directorio Central ZIP + DecompressionStream('deflate-raw') + parseo OpenXML
import { computeOptionDaysToMaturity } from './quant.js';

function decodeUtf8(uint8) {
  return new TextDecoder('utf-8').decode(uint8);
}

async function inflateRawBytes(compressedUint8) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compressedUint8);
  writer.close();

  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Extrae todos los archivos XML de un contenedor ZIP (.xlsx) leyendo el Directorio Central.
 */
export async function unzipXlsxEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Buscar firma End of Central Directory (0x06054b50) desde el final
  let eocdOffset = -1;
  const minSearch = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('El archivo no es un libro Excel (.xlsx) válido.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const files = new Map();
  let ptr = cdOffset;
  for (let e = 0; e < totalEntries; e++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const fileName = decodeUtf8(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));
    ptr += 46 + fileNameLen + extraLen + commentLen;

    // Sólo descomprimimos archivos XML necesarios de xl/
    if (!fileName.endsWith('.xml') && !fileName.endsWith('.rels')) continue;

    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let contentBytes;
    if (compressionMethod === 0) {
      contentBytes = rawSlice;
    } else if (compressionMethod === 8) {
      contentBytes = await inflateRawBytes(rawSlice);
    } else {
      continue;
    }
    files.set(fileName, decodeUtf8(contentBytes));
  }
  return files;
}

function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function parseSharedStringsXml(xml) {
  if (!xml) return [];
  const list = [];
  const siRegex = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g;
  let m;
  while ((m = siRegex.exec(xml)) !== null) {
    const inner = m[1];
    const tRegex = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g;
    let tm;
    let parts = '';
    while ((tm = tRegex.exec(inner)) !== null) {
      parts += decodeXmlEntities(tm[1]);
    }
    list.push(parts);
  }
  return list;
}

function parseWorkbookSheets(workbookXml, relsXml) {
  const relMap = new Map();
  const relRegex = /<(?:\w+:)?Relationship\b([^>]*)\/?>/g;
  let rm;
  while ((rm = relRegex.exec(relsXml || '')) !== null) {
    const attrs = rm[1];
    const idMatch = /\bId="([^"]+)"/.exec(attrs);
    const targetMatch = /\bTarget="([^"]+)"/.exec(attrs);
    if (idMatch && targetMatch) {
      relMap.set(idMatch[1], targetMatch[1]);
    }
  }

  const sheets = [];
  const sheetRegex = /<(?:\w+:)?sheet\b([^>]*)\/?>/g;
  let sm;
  while ((sm = sheetRegex.exec(workbookXml || '')) !== null) {
    const attrs = sm[1];
    const nameMatch = /\bname="([^"]+)"/.exec(attrs);
    const rIdMatch = /\br:id="([^"]+)"/.exec(attrs) || /\bid="([^"]+)"/.exec(attrs);
    if (nameMatch && rIdMatch) {
      const name = decodeXmlEntities(nameMatch[1]);
      let target = relMap.get(rIdMatch[1]) || '';
      target = target.replace(/^\/+/, '');
      if (!target.startsWith('xl/')) target = `xl/${target}`;
      sheets.push({ name, path: target });
    }
  }
  return sheets;
}

function parseWorksheetCells(sheetXml, sharedStrings) {
  const rows = new Map(); // rowNum -> { colLetter: value }
  const rowRegex = /<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/g;
  let rm;
  while ((rm = rowRegex.exec(sheetXml)) !== null) {
    const rowAttrs = rm[1];
    const rNumMatch = /\br="(\d+)"/.exec(rowAttrs);
    const rowNum = rNumMatch ? parseInt(rNumMatch[1], 10) : null;
    const rowCells = {};

    const cellRegex = /<(?:\w+:)?c\b([^>\/]*)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
    let cm;
    while ((cm = cellRegex.exec(rm[2])) !== null) {
      const cAttrs = cm[1];
      const inner = cm[2] || '';
      const refMatch = /\br="([A-Z]+)(\d+)"/.exec(cAttrs);
      if (!refMatch) continue;
      const col = refMatch[1];
      const rActual = rowNum || parseInt(refMatch[2], 10);
      const tMatch = /\bt="([^"]+)"/.exec(cAttrs);
      const cType = tMatch ? tMatch[1] : 'n';

      let val = null;
      if (cType === 'inlineStr') {
        const tMatchInner = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/.exec(inner);
        val = tMatchInner ? decodeXmlEntities(tMatchInner[1]) : '';
      } else {
        const vMatch = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inner);
        if (vMatch) {
          const rawV = decodeXmlEntities(vMatch[1]);
          if (cType === 's') {
            const idx = parseInt(rawV, 10);
            val = sharedStrings[idx] !== undefined ? sharedStrings[idx] : rawV;
          } else if (cType === 'str' || cType === 'e') {
            val = rawV;
          } else if (cType === 'b') {
            val = rawV === '1' || rawV.toLowerCase() === 'true';
          } else {
            const num = Number(rawV);
            val = Number.isFinite(num) ? num : rawV;
          }
        }
      }

      if (val !== null && val !== '') {
        rowCells[col] = val;
      }
      if (!rows.has(rActual) && Object.keys(rowCells).length > 0) {
        rows.set(rActual, rowCells);
      }
    }
    if (rowNum && Object.keys(rowCells).length > 0) {
      rows.set(rowNum, rowCells);
    }
  }
  return rows;
}

export function excelSerialToIsoDate(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    // Epoch de Excel (1899-12-30 corrigiendo el bug de 1900)
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(val * 86400000);
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return s || null;
}

function roundIfNum(v, decimals = 6) {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const f = Math.pow(10, decimals);
    return Math.round((v + Number.EPSILON) * f) / f;
  }
  return v ?? null;
}

/**
 * Parsea la plantilla Excel de Opciones extrayendo ÚNICAMENTE la pestaña "Tracker Options".
 */
export async function parseOptionsTrackerXlsx(arrayBuffer, previousRows = []) {
  const entries = await unzipXlsxEntries(arrayBuffer);
  const sharedStrings = parseSharedStringsXml(entries.get('xl/sharedStrings.xml'));
  const sheets = parseWorkbookSheets(entries.get('xl/workbook.xml'), entries.get('xl/_rels/workbook.xml.rels'));

  const targetSheet = sheets.find((s) => s.name.trim().toLowerCase() === 'tracker options');
  if (!targetSheet) {
    throw new Error(`No se encontró la pestaña "Tracker Options". Pestañas detectadas: ${sheets.map((s) => s.name).join(', ')}`);
  }

  const sheetXml = entries.get(targetSheet.path);
  if (!sheetXml) {
    throw new Error('No se pudo leer el contenido XML de la pestaña "Tracker Options".');
  }

  const rowsMap = parseWorksheetCells(sheetXml, sharedStrings);
  // Localizar fila de cabeceras (normalmente fila 14, donde B='Open date' y C='Ticker')
  let headerRowNum = 14;
  for (const [rNum, cells] of rowsMap.entries()) {
    if (String(cells.B || '').toLowerCase().includes('open date') && String(cells.C || '').toLowerCase() === 'ticker') {
      headerRowNum = rNum;
      break;
    }
  }

  const headerCells = rowsMap.get(headerRowNum) || {};
  const expectedCols = [
    'B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','AA','AB','AC','AD','AE',
    'AI','AJ','AK','AL','AM','AN','AO','AP','AQ','AR','AS'
  ];
  const columns = expectedCols
    .filter((col) => headerCells[col] !== undefined)
    .map((col) => [col, String(headerCells[col]).trim()]);

  const dateCols = new Set(['B', 'H', 'U', 'AI', 'AO']);
  const parsedRows = [];
  const sortedRowNums = Array.from(rowsMap.keys()).filter((r) => r > headerRowNum).sort((a, b) => a - b);

  for (const rNum of sortedRowNums) {
    const cells = rowsMap.get(rNum);
    if (!cells.B && !cells.C) continue;

    const item = {};
    for (const [col] of columns) {
      let val = cells[col] ?? null;
      if (dateCols.has(col) && val !== null) {
        val = excelSerialToIsoDate(val);
      } else {
        val = roundIfNum(val);
      }
      item[col] = val;
    }

    // Respaldo de fórmulas estándar si el Excel fue guardado sin valores cacheados
    const qty = Number(item.L) || 0;
    const prem = Number(item.I) || 0;
    const fees = Number(item.J) || 0;
    const strike = Number(item.K) || 0;
    const multip = Number(item.R) || 100;
    const side = String(item.G || 'Sell');
    const closingCost = Number(item.V) || 0;

    if (!item.R && item.B) item.R = 100;
    if (item.W === null && item.I !== null) {
      item.W = roundIfNum(side === 'Sell' ? prem * multip * qty : closingCost);
    }
    if (item.X === null && item.I !== null) {
      item.X = roundIfNum(side === 'Sell' ? closingCost + fees : prem * multip * qty + fees);
    }
    if (item.Y === null && item.W !== null && item.X !== null) {
      item.Y = roundIfNum(Number(item.W) - Number(item.X));
    }
    if (item.M === null && strike > 0 && qty > 0) {
      item.M = roundIfNum(((qty * 100 * prem) - fees) / (strike * 100 * qty));
    }
    // Recalcular Days to Maturity (O) con la fecha actual para no arrastrar valores cacheados obsoletos de TODAY() en Excel
    if (item.H) {
      item.O = computeOptionDaysToMaturity(item);
    }

    parsedRows.push(item);
  }

  // Comparar con operaciones existentes para informar nuevas vs actualizadas
  const makeKey = (r) => `${r.B || ''}|${r.C || ''}|${r.E || ''}|${r.F || ''}|${r.K || ''}|${r.H || ''}|${r.L || ''}`;
  const prevKeys = new Set(previousRows.map(makeKey));
  let newCount = 0;
  let existingCount = 0;
  parsedRows.forEach((r) => {
    if (prevKeys.has(makeKey(r))) existingCount += 1;
    else newCount += 1;
  });

  return {
    sheetName: targetSheet.name,
    columns,
    rows: parsedRows,
    stats: {
      total: parsedRows.length,
      existingCount,
      newCount
    }
  };
}

/**
 * Parsea la plantilla Excel de Dividendos ("Tracker Dividends").
 */
export async function parseDividendsTrackerXlsx(arrayBuffer, previousRows = []) {
  const entries = await unzipXlsxEntries(arrayBuffer);
  const sharedStrings = parseSharedStringsXml(entries.get('xl/sharedStrings.xml'));
  const sheets = parseWorkbookSheets(entries.get('xl/workbook.xml'), entries.get('xl/_rels/workbook.xml.rels'));

  let targetSheet = sheets.find((s) => s.name.trim().toLowerCase() === 'tracker dividends');
  if (!targetSheet) {
    targetSheet = sheets[0];
  }
  if (!targetSheet) {
    throw new Error('No se encontraron hojas válidas en el archivo Excel de dividendos.');
  }

  const sheetXml = entries.get(targetSheet.path);
  const rowsMap = parseWorksheetCells(sheetXml, sharedStrings);

  let headerRowNum = 3;
  for (const [rNum, cells] of rowsMap.entries()) {
    if (String(cells.B || '').toLowerCase() === 'ticker' && String(cells.D || '').toLowerCase().includes('portfolio')) {
      headerRowNum = rNum;
      break;
    }
  }

  const headerCells = rowsMap.get(headerRowNum) || {};
  const expectedCols = ['B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'];
  const columns = expectedCols
    .filter((col) => headerCells[col] !== undefined)
    .map((col) => [col, String(headerCells[col]).trim()]);

  if (columns.length < 5) {
    throw new Error('El archivo no coincide con la estructura de columnas de la plantilla de Dividendos.');
  }

  const dateCols = new Set(['I', 'J']);
  const parsedRows = [];
  const sortedRowNums = Array.from(rowsMap.keys()).filter((r) => r > headerRowNum).sort((a, b) => a - b);

  for (const rNum of sortedRowNums) {
    const cells = rowsMap.get(rNum);
    if (!cells.B) continue;

    const item = {};
    for (const [col] of columns) {
      let val = cells[col] ?? null;
      if (dateCols.has(col) && val !== null) {
        val = excelSerialToIsoDate(val);
      } else {
        val = roundIfNum(val);
      }
      item[col] = val;
    }

    // Respaldo de fórmulas si faltan valores cacheados
    const inPort = String(item.D || '').trim().toLowerCase() === 'yes';
    const shares = Number(item.G) || 0;
    const dps = Number(item.N) || 0;
    const whtPct = Number(item.P) || 0;
    const destWht = Number(item.R) || 0;
    const fx = Number(item.T) || 1;

    if (item.O === null) item.O = inPort ? roundIfNum(shares * dps) : 0;
    if (item.Q === null) item.Q = roundIfNum((Number(item.O) || 0) * whtPct);
    if (item.S === null) item.S = roundIfNum((Number(item.O) || 0) - (Number(item.Q) || 0) - destWht);
    if (item.U === null) item.U = roundIfNum((Number(item.O) || 0) * fx);
    if (item.V === null) item.V = roundIfNum((Number(item.Q) || 0) * fx);
    if (item.W === null) item.W = roundIfNum((Number(item.S) || 0) * fx);

    parsedRows.push(item);
  }

  const makeKey = (r) => `${r.B || ''}|${r.I || ''}|${r.J || ''}|${r.F || ''}`;
  const prevKeys = new Set(previousRows.map(makeKey));
  let newCount = 0;
  let existingCount = 0;
  parsedRows.forEach((r) => {
    if (prevKeys.has(makeKey(r))) existingCount += 1;
    else newCount += 1;
  });

  return {
    sheetName: targetSheet.name,
    columns,
    rows: parsedRows,
    stats: {
      total: parsedRows.length,
      existingCount,
      newCount
    }
  };
}
