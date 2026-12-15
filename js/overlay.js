// overlay.js - Overlay anzeigen/verbergen, Start/Pause

import { S, H } from './shared.js';
import { barH, barSpeed, collBtn, crosshair, escHint, flightBtn, flightUpDown, flyDownBtn, flyUpBtn, fpsEl, joyEl, levelBtn, newFileBtn, overlayEl, pauseBtn, shiftDownBtn, shiftLabel, shiftUpBtn, shotBtn, startBtn, uploadScreen } from './dom.js';
import { scene } from './scene.js';
import { updateSunUI } from './lights.js';
import { controls } from './controls.js';

// ── Desktop: PointerLock ─────────────────────────────────────────
function enterDesktop() {
  controls.lock();
}

export function showOverlay() {
  S.autoTravel = null;
  overlayEl.classList.remove('hidden');
  crosshair.classList.remove('visible');
  escHint.classList.remove('visible');
  flightBtn.style.display='none';
  fpsEl.style.display='none';
  flightUpDown.style.display='none';
  levelBtn.style.display='none';
  H.syncOrbitUi(false);
  shiftUpBtn.style.display='none';
  shiftDownBtn.style.display='none';
  shiftLabel.style.display='none';
  collBtn.style.display='none';
  shotBtn.style.display='none';
  if (S.uiMode) {
    barH.style.display='none';
    joyEl.style.display='none';
    barSpeed.style.display='none';
    pauseBtn.style.display='none';
    S.touchActive=false;
  }
  updateSunUI();
}

function hideOverlay() {
  overlayEl.classList.add('hidden');
  flightBtn.style.display='block';
  fpsEl.style.display='block';
  if (!S.uiMode) { crosshair.classList.add('visible'); escHint.classList.add('visible'); }
  else {
    if (S.flightMode) flightUpDown.style.display='flex';
    levelBtn.style.display='block';
    H.syncOrbitUi(true);
    shiftUpBtn.style.display='block';
    shiftDownBtn.style.display='block';
    shiftLabel.style.display='block';
    collBtn.style.display='block';
    shotBtn.style.display='block';
    barH.style.display='block';
    joyEl.style.display='block';
    barSpeed.style.display='block';
    H.syncSpeedBar();
    H.syncFocalBar();
    pauseBtn.style.display='block';
    S.touchActive=true;
  }
  updateSunUI();
}


startBtn.addEventListener('click', () => { if (S.uiMode) hideOverlay(); else enterDesktop(); });

controls.addEventListener('lock',   hideOverlay);

controls.addEventListener('unlock', showOverlay);

pauseBtn.addEventListener('click',  showOverlay);


// ── Eingabe-Adapter: Pointer Events (Touch, Maus, Stift) ─────────
// Ein gemeinsamer Weg für Handy-Touch UND Maus (Bildschirm-Layer am Desktop).
export function bindPress(el, h) {
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;   // nur linke Maustaste
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    if (h.down) h.down(e.pointerId, e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', e => { if (h.move) h.move(e.pointerId, e.clientX, e.clientY); });
  const end = e => { if (h.up) h.up(e.pointerId); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

// Hoch/Runter-Pfeile: setzen dieselben Flags wie Space/Alt am Desktop.
bindPress(flyUpBtn,   { down: () => { H.keys.up = true; },   up: () => { H.keys.up = false; } });

bindPress(flyDownBtn, { down: () => { H.keys.down = true; }, up: () => { H.keys.down = false; } });


newFileBtn.addEventListener('click', () => {
  if (S.uiMode) showOverlay(); else controls.unlock();
  overlayEl.classList.add('hidden');
  uploadScreen.classList.remove('hidden');
  if (S.currentModel) { scene.remove(S.currentModel); S.currentModel=null; S.collisionMeshes=[]; }
});
