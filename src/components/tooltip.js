// Gestor de tooltips flotantes interactivos para gráficos y celdas con metadatos ocultos (ej. fecha de compra en Bróker)

let tooltipEl = null;

export function ensureTooltipElement(container) {
  if (!tooltipEl || !document.body.contains(tooltipEl)) {
    tooltipEl = document.createElement('div');
    tooltipEl.id = 'quant-tooltip';
    (container || document.body).appendChild(tooltipEl);
  }
  return tooltipEl;
}

export function showTooltip(clientX, clientY, htmlContent, rootContainer) {
  const el = ensureTooltipElement(rootContainer);
  el.innerHTML = htmlContent;
  el.classList.add('visible');

  const pad = 14;
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = clientX + pad;
  let top = clientY + pad;

  if (left + rect.width + 12 > vw) {
    left = Math.max(8, clientX - rect.width - pad);
  }
  if (top + rect.height + 12 > vh) {
    top = Math.max(8, clientY - rect.height - pad);
  }

  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

export function hideTooltip() {
  if (tooltipEl) {
    tooltipEl.classList.remove('visible');
  }
}

/**
 * Delegación global para cualquier elemento con atributo `data-tooltip-html`.
 */
export function bindDeclarativeTooltips(rootShell) {
  rootShell.addEventListener('mousemove', (e) => {
    const target = e.target.closest('[data-tooltip-html]');
    if (target) {
      const html = target.getAttribute('data-tooltip-html');
      if (html) {
        showTooltip(e.clientX, e.clientY, html, rootShell);
        return;
      }
    }
    if (!e.target.closest('[data-chart-interactive]')) {
      hideTooltip();
    }
  });

  rootShell.addEventListener('mouseleave', () => {
    hideTooltip();
  });
}
