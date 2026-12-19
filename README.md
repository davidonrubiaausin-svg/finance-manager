# Finance Manager

Aplicación web personal de gestión patrimonial y análisis cuantitativo para **Acciones, Bitcoin, Liquidez, Opciones y Dividendos**, preparada para **PC y móvil** con sincronización automática en tu propio **Google Drive**.

> **Privacidad:** Este repositorio público contiene únicamente el código de la aplicación y **datos ficticios de demostración** en las pestañas de *Opciones* y *Dividendos*. Tus datos reales nunca se suben a GitHub: viven exclusivamente en tu navegador y en tu carpeta privada `Finance Manager/finance_manager_data.json` de Google Drive.

## URL de acceso (GitHub Pages)

- **App web (PC y móvil):** `https://davidonrubiaausin-svg.github.io/finance-manager/`
- **Origen autorizado para Google OAuth:** `https://davidonrubiaausin-svg.github.io`

## Funcionalidades principales

- **Resumen Global:** Tarjetas KPI activables/desactivables con cálculo temporal variable (`YTD` o año concreto ≥ 2027), gráfico normalizado Base 100 desde `01/01/2027` (`Mi Cartera`, `S&P 500`, `MSCI World`, `Nasdaq 100`) y barra horizontal unificada por clase de activo, divisa y posición.
- **Acciones:** Cierre oficial automático del día anterior (no editable), ordenación ascendente/descendente por clic, historial **↶ Deshacer** (5 pasos) y confirmación antes de eliminar.
- **Bitcoin:** Cotización oficial automática de la última hora (`1h`), coste medio ponderado cronológico y tabla ordenable.
- **Liquidez:** Cuentas manuales por bróker y divisa, ordenación por columnas, **↶ Deshacer** (5 pasos) y confirmación al eliminar.
- **Opciones (`Tracker Options`):** Carga exclusiva por plantilla Excel `.xlsx`, cálculo progresivo de IRPF por tramos o fijo 21 %, ranking numerado por subyacente, columnas ordenables, escala de colores para *Days to Maturity* (`D` mayúscula) y filtro **Visualización móvil** (10 columnas clave).
- **Dividendos:** Carga exclusiva por Excel `.xlsx` contabilizando únicamente `In Portfolio = Yes`, ranking numerado por empresa, ordenación por columnas y filtro **Visualización móvil** (5 columnas clave).
- **FX BCE (12:00 CET):** Tipo de cambio oficial diario automático no editable y selector global `EUR` / `USD`.

## Configurar sincronización con Google Drive (PC y móvil)

1. Entra en [Google Cloud Console](https://console.cloud.google.com/) y crea un proyecto (p. ej. `Finance Manager`).
2. En **APIs y servicios → Biblioteca**, habilita **Google Drive API**.
3. En **Pantalla de consentimiento de OAuth**, elige **Externo** y añade tu cuenta de Gmail en **Usuarios de prueba**.
4. En **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**, añade en **Orígenes de JavaScript autorizados**:
   ```text
   https://davidonrubiaausin-svg.github.io
   ```
5. Copia tu **Client ID** (`...apps.googleusercontent.com`), abre `https://davidonrubiaausin-svg.github.io/finance-manager/`, pulsa el botón superior **Google Drive**, pega el Client ID y pulsa **Guardar y conectar con Google Drive**.
6. En el mismo modal, pulsa **Copiar enlace móvil**, ábrelo en tu smartphone, conecta tu cuenta de Google y selecciona **Añadir a pantalla de inicio**.

## Desarrollo y empaquetado local

```bash
node scripts/bundle-artifact.mjs
cp dist/finance_manager.html index.html
```
