// ui-mode.js - Bildschirm-Layer (Touch) / Tastatur-Modus umschalten

import { S, H } from './shared.js';
import { desktopHint, infoEl, touchHint, uiToggle } from './dom.js';
import { t } from './i18n.js';

// Hinweise und Layout je nach Modus
function applyUiMode() {
  document.body.classList.toggle('touch', S.uiMode);          // Bildschirm-Layer-Styling (siehe CSS)
  desktopHint.style.display = S.uiMode ? 'none' : '';
  touchHint.style.display   = S.uiMode ? 'grid' : 'none';
  infoEl.textContent = S.uiMode ? '' : t('info.desktop');     // im Bildschirm-Layer kein Hinweistext unten
  uiToggle.textContent = S.uiMode ? t('ui.screen') : t('ui.keyboard');
}

uiToggle.addEventListener('click', () => {
  S.uiMode = !S.uiMode;
  try { localStorage.setItem('wf-ui', S.uiMode ? 'screen' : 'keys'); } catch (e) {}
  applyUiMode();
});

applyUiMode();

document.addEventListener('contextmenu', e => { if (S.uiMode) e.preventDefault(); });

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { applyUiMode });
