// look.js - Blickrichtung per Touch, Level-Taste, Shift-Tasten

import * as THREE from 'three';
import { S, H } from './shared.js';
import { levelBtn, shiftDownBtn, shiftUpBtn } from './dom.js';
import { camera, toNdc } from './scene.js';
import { bindPress } from './overlay.js';
import { keys } from './keyboard.js';

// ── Blickrichtung per Touch auf dem Bildschirm ───────────────────
const MAX_PITCH = Math.PI/2 - 0.05;

const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function applyLook(dx, dy) {
  lookEuler.setFromQuaternion(camera.quaternion);
  // Umgekehrte Wisch-Richtung: nach links wischen = Kamera dreht nach rechts,
  // nach oben wischen = Kamera blickt nach unten (und umgekehrt).
  lookEuler.y += dx * 0.005 * (S.orbitActive ? -1 : 1);   // im Orbit umgekehrt: nach rechts wischen = Bild läuft von links nach rechts
  lookEuler.x += dy * 0.005;
  lookEuler.x = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, lookEuler.x));
  camera.quaternion.setFromEuler(lookEuler);
}

{
  const look = { id:null, x:0, y:0 };
  const isControl = el => el.closest && el.closest('#bar-h,#bar-speed,#sun-btn,#sun-bar,#camlight-btn,#camlight-bar,#joy,#flight-updown,#level-btn,#orbit-handle,#orbit-exit,#shift-up-btn,#shift-down-btn,#coll-btn,#shot-btn,#rec-btn,.ar-btn,#help-btn,#help-popup,#wp-btn,#wp-panel,#flight-btn,#pause-btn,#overlay,#upload-screen,#loader');
  const taps = {};
  let lastTap = { t: 0, x: 0, y: 0 };
  document.addEventListener('pointerdown', e => {
    if (!(S.uiMode && S.touchActive)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isControl(e.target)) return;
    taps[e.pointerId] = { t: performance.now(), x: e.clientX, y: e.clientY };
    if (look.id === null) {
      look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY;
      try { e.target.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });
  document.addEventListener('pointermove', e => {
    if (e.pointerId !== look.id) return;
    applyLook(e.clientX - look.x, e.clientY - look.y);
    look.x = e.clientX; look.y = e.clientY;
  });
  const endPointer = e => {
    if (e.pointerId === look.id) look.id = null;
    const st = taps[e.pointerId];
    if (!st) return;
    delete taps[e.pointerId];
    if (e.type === 'pointercancel') return;
    const now = performance.now();
    if (now - st.t > 250 || Math.hypot(e.clientX - st.x, e.clientY - st.y) > 12) return;   // Ziehen/Halten ist kein Tipp
    // Doppel-Tipp bzw. Doppelklick (zwei kurze Tipper dicht beieinander) -> zum Punkt fahren
    if (now - lastTap.t < 350 && Math.hypot(st.x - lastTap.x, st.y - lastTap.y) < 40) {
      lastTap.t = 0;
      const ndc = toNdc(e.clientX, e.clientY);
      if (ndc) H.startTravelTo(ndc.x, ndc.y);
    } else lastTap = { t: now, x: st.x, y: st.y };
  };
  document.addEventListener('pointerup', endPointer);
  document.addEventListener('pointercancel', endPointer);
}


// ── Q / Level-Taste: Kamera horizontal stellen ───────────────────
// Setzt die Neigung (Pitch) sanft auf 0, damit die Fluchten im Bild
// senkrecht stehen. Die Blickrichtung seitlich (Yaw) bleibt unverändert.
let levelAnim = false;

function startLevel() { levelAnim = true; }

export function updateLevel(delta) {
  if (!levelAnim) return;
  lookEuler.setFromQuaternion(camera.quaternion);
  lookEuler.z = 0;
  if (Math.abs(lookEuler.x) < 0.002) {
    lookEuler.x = 0;
    camera.quaternion.setFromEuler(lookEuler);
    levelAnim = false;
    return;
  }
  lookEuler.x *= Math.exp(-14 * Math.min(delta, 0.1));   // ca. 0.3 s bis horizontal
  camera.quaternion.setFromEuler(lookEuler);
}

bindPress(levelBtn, { down: () => startLevel() });

// Shift Y: gedrückt halten = Bild stufenlos verschieben (Sky = mehr Himmel, Ground = mehr Boden)
const holdKey = (btn, key) => bindPress(btn, { down: () => { keys[key] = true; }, up: () => { keys[key] = false; } });

holdKey(shiftUpBtn, 'skyUp');

holdKey(shiftDownBtn, 'skyDown');

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { startLevel });
