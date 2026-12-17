// touch-ui.js - Touch-Joystick, Balken, Geschwindigkeit, Lens Shift

import { S, H } from './shared.js';
import { barH, barHKnob, barSpeed, barSpeedKnob, focalBarLabel, joyEl, joyKnob, shiftLabel, speedBarLabel, speedSlider, speedVal, sunBar, camLightBar } from './dom.js';
import { t } from './i18n.js';
import { FOCAL_MAX, FOCAL_MIN, camera, focalLength, renderer, setFocalLength } from './scene.js';
import { setCamLightMultiplier, setSunAzimuth } from './lights.js';
import { bindPress } from './overlay.js';
import { keys } from './keyboard.js';

// ── Touch-Steuerung ──────────────────────────────────────────────
// Rechts: runder Joystick (vor/zurück + seitlich), links: Geschwindigkeits-
// Balken, Mitte: Pfeile hoch/runter, Blick: Wischen auf dem Bildschirm.
const KNOB_SIZE = 44;

export const strafeBar = { v:0 };
   // Joystick X: -1 = links ... +1 = rechts
export const fwdBar    = { v:0 };
   // Joystick Y: -1 = oben (vorwärts) ... +1 = unten (zurück)

function joystickHandler(el, knob) {
  let id = null;
  const update = (cx, cy) => {
    const r = el.getBoundingClientRect();
    const radius = Math.max(1, (r.width - KNOB_SIZE) / 2);
    let dx = cx - (r.left + r.width / 2);
    let dy = cy - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > radius) { dx *= radius / len; dy *= radius / len; }
    strafeBar.v = dx / radius;
    fwdBar.v    = dy / radius;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  bindPress(el, {
    down: (pid, x, y) => { if (id !== null) return; id = pid; update(x, y); },
    move: (pid, x, y) => { if (pid === id) update(x, y); },
    up:   pid => {
      if (pid !== id) return;
      id = null; strafeBar.v = 0; fwdBar.v = 0;
      knob.style.transform = 'translate(-50%,-50%)';
    }
  });
}

joystickHandler(joyEl, joyKnob);


// ── Balken-Regler: bleiben an der eingestellten Stelle ───────────
function barSlider(el, onFraction) {
  let id = null;
  const fromPointer = x => {
    const r = el.getBoundingClientRect();
    const travel = Math.max(1, (r.width - KNOB_SIZE) / 2);
    const d = Math.max(-travel, Math.min(travel, x - (r.left + r.width / 2)));
    onFraction((d / travel + 1) / 2);                       // 0..1
  };
  bindPress(el, {
    down: (pid, x) => { if (id !== null) return; id = pid; fromPointer(x); },
    move: (pid, x) => { if (pid === id) fromPointer(x); },
    up:   pid => { if (pid === id) id = null; }
  });
}

function placeBarKnob(el, knob, f) {
  const r = el.getBoundingClientRect();
  if (r.width === 0) return;                               // Balken gerade unsichtbar
  const travel = (r.width - KNOB_SIZE) / 2;
  knob.style.transform = `translate(calc(-50% + ${(f * 2 - 1) * travel}px), -50%)`;
}


// Geschwindigkeit (rechts, unter dem Joystick). Angezeigt wird eine Skala von 1 bis 10;
// der tatsächliche Faktor reicht von 1.0 bis 15.6 (= bisheriger Höchstwert 12 + 30 %).
const SPEED_UI_MIN = 1, SPEED_UI_MAX = 10;

const SPEED_MULT_MIN = 1.0, SPEED_MULT_MAX = 15.6;

const speedUiToMult = d => SPEED_MULT_MIN + (d - SPEED_UI_MIN) * (SPEED_MULT_MAX - SPEED_MULT_MIN) / (SPEED_UI_MAX - SPEED_UI_MIN);

export const speedMultToUi = m => SPEED_UI_MIN + (m - SPEED_MULT_MIN) * (SPEED_UI_MAX - SPEED_UI_MIN) / (SPEED_MULT_MAX - SPEED_MULT_MIN);

barSlider(barSpeed, f => setSpeedUi(SPEED_UI_MIN + f * (SPEED_UI_MAX - SPEED_UI_MIN)));

function syncSpeedBar() {
  if (!S.uiMode) return;
  const ui = speedMultToUi(S.speedMultiplier);
  speedBarLabel.textContent = t('speed.label', ui.toFixed(1));
  placeBarKnob(barSpeed, barSpeedKnob, (ui - SPEED_UI_MIN) / (SPEED_UI_MAX - SPEED_UI_MIN));
}


// Sonnenwinkel (oben links, nur bei STL mit eingeschalteter Sonne)
barSlider(sunBar, f => setSunAzimuth(f * 359));

barSlider(camLightBar, f => setCamLightMultiplier(Math.pow(10, f * 2 - 1)));


// Kamerawinkel = Brennweite (links, dauerhaft sichtbar): FOCAL_MIN ... FOCAL_MAX mm
barSlider(barH, f => { setFocalLength(Math.round(FOCAL_MIN + f * (FOCAL_MAX - FOCAL_MIN))); syncFocalBar(); });

function syncFocalBar() {
  if (!S.uiMode) return;
  focalBarLabel.textContent = t('angle.label', focalLength.toFixed(0));
  placeBarKnob(barH, barHKnob, (focalLength - FOCAL_MIN) / (FOCAL_MAX - FOCAL_MIN));
}


// Zentrale Stelle für die Geschwindigkeit (Regler, Balken, E/R-Tasten, Voreinstellungen)
export function setSpeedMultiplier(m) {
  S.speedMultiplier = Math.min(SPEED_MULT_MAX, Math.max(SPEED_MULT_MIN, m));
  S.MOVE_SPEED = H.BASE_MOVE_SPEED * S.speedMultiplier;
  const ui = speedMultToUi(S.speedMultiplier);
  speedSlider.value = ui;
  speedVal.textContent = ui.toFixed(1);
  syncSpeedBar();
}

export function setSpeedUi(d) { setSpeedMultiplier(speedUiToMult(Math.min(SPEED_UI_MAX, Math.max(SPEED_UI_MIN, d)))); }

// ── Lens Shift (wie "Shift Y" an der Blender-Kamera) ─────────────
// Verschiebt das Bild vertikal OHNE die Kamera zu neigen - die Fluchten
// bleiben senkrecht, man sieht aber mehr Himmel und weniger Boden.
// Positiv = Bild nach unten geschoben = mehr Himmel. Bereich -0.5 ... 0.5
// (Anteil der Bildhöhe). Wirkt nicht in VR.
S.lensShift = 0;

export function applyLensShift() {
  shiftLabel.textContent = t('shift.label', S.lensShift.toFixed(2));
  if (renderer.xr.isPresenting) return;
  const w = window.innerWidth, h = window.innerHeight;
  if (Math.abs(S.lensShift) < 1e-4) camera.clearViewOffset();
  else camera.setViewOffset(w, h, 0, -S.lensShift * h, w, h);
}

export function adjustLensShiftByKeys(delta) {
  const dir = (keys.skyUp ? 1 : 0) - (keys.skyDown ? 1 : 0);
  if (!dir) return;
  S.lensShift = Math.max(-0.5, Math.min(0.5, S.lensShift + dir * 0.25 * Math.min(delta, 0.1)));
  applyLensShift();
  if (!S.uiMode) H.showToast(t('shift.toast', S.lensShift.toFixed(2)));   // Bildschirm-Layer: Wert steht dauerhaft links
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { applyLensShift, placeBarKnob, setSpeedUi, syncFocalBar, syncSpeedBar });
