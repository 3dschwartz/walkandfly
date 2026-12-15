// keyboard.js - Tastatur, Flug-/Walk-Modus

import { S, H } from './shared.js';
import { flightBtn, flightUpDown, overlayEl } from './dom.js';
import { t } from './i18n.js';
import { controls, playing } from './controls.js';
import { showOverlay } from './overlay.js';

// ── Tastatur (Desktop) ───────────────────────────────────────────
// WASD = vor/zurück/seitlich, Space = hoch, Alt = runter.
// (Links und rechts, also auch AltGr; AltGr meldet unter Windows zusätzlich
// ein "ControlLeft" - das wird ignoriert.)
export const keys = {w:false,a:false,s:false,d:false,up:false,down:false,faster:false,slower:false,skyUp:false,skyDown:false};

const isAltKey = e => e.code==='AltLeft' || e.code==='AltRight' || e.key==='Alt' || e.key==='AltGraph';

S.flightMode = false;
   // Standard: Walking. Umschalten per TAB oder Button
S.groundSettle = 0;
     // Frames, in denen die Höhe nach dem Umschalten auf Walking zum Boden nachgeführt wird
export function setFlightMode(on) {
  S.flightMode = on;
  flightBtn.textContent = S.flightMode ? t('mode.fly') : t('mode.walk');
  flightBtn.classList.toggle('active', S.flightMode);
  if (S.uiMode) flightUpDown.style.display = (S.flightMode && overlayEl.classList.contains('hidden')) ? 'flex' : 'none';
  if (!S.flightMode) { S.groundSettle = 120; keys.up = keys.down = false; }
}

function toggleFlightMode() { setFlightMode(!S.flightMode); }

flightBtn.addEventListener('click', toggleFlightMode);

document.addEventListener('keydown', e => {
  if (e.code==='KeyW'||e.code==='ArrowUp')    keys.w=true;
  if (e.code==='KeyA'||e.code==='ArrowLeft')  keys.a=true;
  if (e.code==='KeyS'||e.code==='ArrowDown')  keys.s=true;
  if (e.code==='KeyD'||e.code==='ArrowRight') keys.d=true;
  if (e.code==='Space') { keys.up=true;   if (playing()) e.preventDefault(); }
  if (isAltKey(e))      keys.down=true;
  // Solange Alt gedrückt ist, Browser-Kürzel verhindern (z.B. Alt+Pfeil links = Zurück, Alt+D = Adressleiste)
  if (e.altKey && playing()) e.preventDefault();
  if (e.code==='Escape' && S.uiMode && S.touchActive) showOverlay();   // Pause im Bildschirm-Layer
  if (e.code==='Tab')   { e.preventDefault(); toggleFlightMode(); }
  if (e.code==='KeyQ' && playing()) H.startLevel();
  if (e.code==='KeyO' && !e.repeat && playing()) H.orbitToggle();
  if (e.code==='KeyE') keys.faster=true;
  if (e.code==='KeyC' && !e.repeat && playing()) H.setCollisionEnabled(!S.collisionEnabled, true);
  if (e.code==='KeyP' && !e.repeat && playing()) H.requestScreenshot();
  if (e.code==='KeyT') keys.skyUp=true;
  if (e.code==='KeyG') keys.skyDown=true;
  if (e.code==='KeyR') keys.slower=true;
});

document.addEventListener('keyup', e => {
  if (e.code==='KeyW'||e.code==='ArrowUp')    keys.w=false;
  if (e.code==='KeyA'||e.code==='ArrowLeft')  keys.a=false;
  if (e.code==='KeyS'||e.code==='ArrowDown')  keys.s=false;
  if (e.code==='KeyD'||e.code==='ArrowRight') keys.d=false;
  if (e.code==='Space') keys.up=false;
  if (e.code==='KeyE') keys.faster=false;
  if (e.code==='KeyT') keys.skyUp=false;
  if (e.code==='KeyG') keys.skyDown=false;
  if (e.code==='KeyR') keys.slower=false;
  if (isAltKey(e)) { keys.down=false; if (playing()) e.preventDefault(); }   // verhindert Menü-Fokus des Browsers
});

// Tasten loslassen, wenn das Fenster den Fokus verliert (sonst "hängen" Tasten fest)
window.addEventListener('blur', () => { for (const k in keys) keys[k]=false; });

let lastClickTime = 0;

document.addEventListener('mousedown', e => {
  if (e.button !== 0 || S.uiMode || !controls.isLocked) return;   // Doppelklick-Fahrt im Tastatur-Modus (Fadenkreuz)
  const now = performance.now();
  if (now - lastClickTime < 350) { lastClickTime = 0; H.startTravelTo(0, 0); }   // Bildmitte = Fadenkreuz
  else lastClickTime = now;
});

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { keys, setFlightMode });
