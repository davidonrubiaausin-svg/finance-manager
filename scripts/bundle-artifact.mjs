// Empaquetador sin dependencias que combina la arquitectura modular ES en un único HTML autónomo compatible con CSP estricto
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const orderedModules = [
  'src/data/seedData.js',
  'src/core/formatters.js',
  'src/core/marketQuotes.js',
  'src/core/quant.js',
  'src/core/xlsxParser.js',
  'src/core/xlsxExport.js',
  'src/core/changeTracker.js',
  'src/core/csvJsonIo.js',
  'src/core/googleDriveSync.js',
  'src/state/store.js',
  'src/components/tooltip.js',
  'src/components/charts.js',
  'src/components/modals.js',
  'src/views/dashboard.js',
  'src/views/equities.js',
  'src/views/bitcoin.js',
  'src/views/liquidity.js',
  'src/views/options.js',
  'src/views/dividends.js',
  'src/app.js'
];

function stripImportsExports(code, relPath) {
  let out = code;
  // Compactar el JSON de seedData.js para reducir el tamaño del artefacto sin alterar ningún dato
  if (relPath.endsWith('seedData.js')) {
    const startIdx = out.indexOf('{');
    const endIdx = out.lastIndexOf('}');
    if (startIdx > 0 && endIdx > startIdx) {
      const obj = JSON.parse(out.slice(startIdx, endIdx + 1));
      return `const INITIAL_SEED_DATA = ${JSON.stringify(obj)};`;
    }
  }
  // Eliminar sentencias import ... from '...'; (incluyendo multilínea)
  out = out.replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Convertir `export async function` / `export function` / `export const` / `export let`
  out = out.replace(/^\s*export\s+(async\s+function|function|const|let|class)\s+/gm, '$1 ');
  // Eliminar `export { ... };`
  out = out.replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  return out.trim();
}

const css = fs.readFileSync(path.join(ROOT, 'src/styles/main.css'), 'utf-8');
const jsBlocks = orderedModules.map((rel) => {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
  return `/* === ${rel} === */\n${stripImportsExports(raw, rel)}`;
});

const combinedJs = `(function() {\n'use strict';\n${jsBlocks.join('\n\n')}\n\nwindow.addEventListener('DOMContentLoaded', () => {\n  const mount = document.getElementById('app-shell');\n  if (mount) initPatrimonioApp(mount);\n});\n})();`;

// Verificar sintaxis del JS combinado antes de escribir el HTML
new Function(combinedJs);

const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Finance Manager — Gestión Patrimonial & Operativa Cuantitativa</title>
  <meta name="theme-color" content="#1B365D" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Finance Manager" />
  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="apple-touch-icon" sizes="192x192" href="./icons/icon-192.png" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%231B365D'/><text x='16' y='21' text-anchor='middle' font-family='sans-serif' font-size='14' font-weight='bold' fill='white'>FM</text></svg>" />
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style id="fm-core-styles">
${css}
  </style>
</head>
<body class="m-0 p-0">
  <div id="app-shell" class="theme-dark"></div>
  <script id="fm-core-script">
${combinedJs}
  </script>
</body>
</html>
`;

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const outPath = path.join(ROOT, 'dist/finance_manager.html');
fs.writeFileSync(outPath, html, 'utf-8');
console.log('Bundle built & syntax-verified:', outPath, 'Total bytes:', Buffer.byteLength(html), 'Lines:', html.split('\n').length);
