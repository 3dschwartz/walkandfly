// camlight.js - Kameralicht (eigenständiges Modul)
//
// Punktlicht knapp über der Kamera, bewegt sich immer mit. Das Licht fällt mit der Entfernung ab
// (decay 1, Bezugsabstand ca. 3 m, harte Reichweite 25 m) und kann Schatten werfen. Flächen, die zur
// Kamera zeigen, werden heller, schräge dunkler - das gibt in Innenräumen Schattierung zur Orientierung.
// Maße gehen von Metern aus. Wie die Sonne nur bei FBX / IFC / STL (Formate ohne eigene Lichter), standardmäßig aus.
// Schatten kosten Leistung (Punktlicht = 6 Schattenkarten): am Desktop standardmäßig an, auf Touch-Geräten aus.
//
// Dieses Modul erzeugt seine Oberfläche, sein CSS und seine Texte selbst:
//   - Einstellungen (Overlay): drei Zeilen direkt über "Sun"
//   - Bildschirm-Layer (Touch): Button + Stärke-Balken in der linken Spalte, über der Sonne
// Anbindung an den Rest: model.js ruft H.camLightSetup(), loop.js ruft updateCamLight(),
// lights.js ruft beim Auffrischen der Sonnen-Oberfläche H.updateCamLightUI().

import * as THREE from 'three';
import { S, H } from './shared.js';
import { isTouch } from './dom.js';
import { camera, renderer, scene } from './scene.js';
import { registerTexts, t } from './i18n.js';
import { barSlider } from './touch-ui.js';

// ── Texte ────────────────────────────────────────────────────────
registerTexts({
  'cam.on': 'Cam On', 'cam.off': 'Cam Off', 'cam.label': x => 'cam ' + x + 'x',
  'cam.row.toggle': 'Camera light', 'cam.row.strength': 'Camera light strength', 'cam.row.shadows': 'Camera light shadows',
}, {
  'cam.on': 'Kam. An', 'cam.off': 'Kam. Aus', 'cam.label': x => 'Kamera ' + x + 'x',
  'cam.row.toggle': 'Kameralicht', 'cam.row.strength': 'Kameralicht Stärke', 'cam.row.shadows': 'Kameralicht Schatten',
});

// ── Licht ────────────────────────────────────────────────────────
const CAM_LIGHT_DECAY = 1, CAM_LIGHT_REF_DIST = 3, CAM_LIGHT_RANGE = 25, CAM_LIGHT_HEIGHT = 0.3;
const CAM_LIGHT_BASE = Math.pow(CAM_LIGHT_REF_DIST, CAM_LIGHT_DECAY);   // ergibt bei 3 m etwa Stärke 1.0 (x Regler)
let camLightMult = 1;     // 0.1x - 10x (Regler logarithmisch)

export const camLight = new THREE.PointLight(0xffffff, CAM_LIGHT_BASE, CAM_LIGHT_RANGE, CAM_LIGHT_DECAY);

camLight.visible = false;
camLight.shadow.mapSize.set(isTouch ? 512 : 1024, isTouch ? 512 : 1024);
camLight.shadow.camera.near = 0.1;
camLight.shadow.camera.far = CAM_LIGHT_RANGE;
camLight.shadow.bias = -0.001;
camLight.shadow.normalBias = 0.03;
scene.add(camLight);

S.camLightAvailable = false;
S.camLightEnabled = false;
S.camShadowEnabled = !isTouch;

const lastShadowPos = new THREE.Vector3(1e9, 0, 0);

export function applyCamLight() {
  const on = S.camLightAvailable && S.camLightEnabled;
  camLight.visible = on;
  camLight.castShadow = on && S.camShadowEnabled;
  camLight.intensity = CAM_LIGHT_BASE * camLightMult;
  lastShadowPos.set(1e9, 0, 0);                  // Schatten beim nächsten Frame neu berechnen
}

// Beim Laden eines Modells: verfügbar nur bei Formaten ohne eigene Lichter, danach aus
export function camLightSetup(available) {
  S.camLightAvailable = available;
  S.camLightEnabled = false;
  applyCamLight();
  updateCamLightUI();
}

export function updateCamLight() {              // pro Frame: etwas über der Kamera
  if (!camLight.visible) return;
  camera.getWorldPosition(camLight.position);
  camLight.position.y += CAM_LIGHT_HEIGHT;
  // Statische Szene: Schattenkarten nur neu berechnen, wenn sich das Licht merklich bewegt hat
  if (camLight.castShadow && camLight.position.distanceToSquared(lastShadowPos) > 0.0025) {
    lastShadowPos.copy(camLight.position);
    renderer.shadowMap.needsUpdate = true;
  }
}

function setMultiplier(m) { camLightMult = Math.min(10, Math.max(0.1, m)); applyCamLight(); updateCamLightUI(); }
function setEnabled(on)   { S.camLightEnabled = on; applyCamLight(); updateCamLightUI(); }
function setShadows(on)   { S.camShadowEnabled = on; applyCamLight(); updateCamLightUI(); }

// ── Oberfläche ───────────────────────────────────────────────────
// Linke Spalte im Bildschirm-Layer (von unten): Move-Balken 50, Level 128, Shift unten 180, Shift oben 240, WP 284,
// Sonne 284, Kameralicht 334. Die Balken von Sonne und Kameralicht liegen rechts neben ihrem Button
// (Zahl: Sonne unter, Kameralicht über dem Balken).
const style = document.createElement('style');
style.textContent = `
#camlight-btn{position:fixed;left:16px;bottom:384px;z-index:30;display:none;width:88px;padding:8px 0;text-align:center;border-radius:18px;
  font-family:inherit;font-size:13px;letter-spacing:0.05em;text-transform:uppercase;background:rgba(0,0,0,0.55);
  border:1px solid rgba(255,255,255,0.75);color:#ffffff;cursor:pointer}
#camlight-btn.active{border-color:#ffffff;box-shadow:0 0 0 1px #ffffff inset}
#camlight-bar{left:112px;bottom:379px;top:auto;width:104px;height:44px}
#camlight-bar .bar-label{top:-22px;bottom:auto}`;
document.head.appendChild(style);

function make(tag, attrs = {}, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}

// Einstellungen: drei Zeilen direkt über "Sun" (Raster aus Beschriftung / Bedienelement / Wert)
const sunLabel = document.querySelector('label[for="sun-toggle"]');
const grid = sunLabel.parentElement;
const add = (...nodes) => nodes.forEach(n => grid.insertBefore(n, sunLabel));

const rowToggle = make('label', { for: 'camlight-toggle', 'data-dyn': '' });
const toggle = make('button', { type: 'button', id: 'camlight-toggle', class: 'set-btn off', 'data-dyn': '', disabled: '' });
const rowStrength = make('label', { for: 'camlight-slider', 'data-dyn': '' });
const slider = make('input', { type: 'range', id: 'camlight-slider', min: '-1', max: '1', step: '0.05', value: '0', disabled: '' });
const value = make('span', { id: 'camlight-value', 'data-dyn': '' });
const rowShadows = make('label', { for: 'camshadow-toggle', 'data-dyn': '' });
const shadowToggle = make('button', { type: 'button', id: 'camshadow-toggle', class: 'set-btn', 'data-dyn': '', disabled: '' });
add(rowToggle, toggle, make('span'), rowStrength, slider, value, rowShadows, shadowToggle, make('span'));

// Bildschirm-Layer: Button + Balken
const btn = make('button', { id: 'camlight-btn', 'data-dyn': '' });
const bar = make('div', { id: 'camlight-bar', class: 'touch-bar', style: 'display:none' });
const barKnob = make('div', { id: 'camlight-bar-knob', class: 'bar-knob' });
const barLabel = make('div', { id: 'camlight-bar-label', class: 'bar-label', 'data-dyn': '' });
bar.append(barKnob, barLabel);
document.body.append(btn, bar);

export function updateCamLightUI() {
  const on = S.camLightAvailable && S.camLightEnabled;
  rowToggle.textContent = t('cam.row.toggle');
  rowStrength.textContent = t('cam.row.strength');
  rowShadows.textContent = t('cam.row.shadows');
  toggle.disabled = !S.camLightAvailable;
  slider.disabled = !on;
  toggle.textContent = on ? t('on') : t('off');
  toggle.classList.toggle('off', !on);
  shadowToggle.disabled = !on;
  shadowToggle.textContent = S.camShadowEnabled ? t('on') : t('off');
  shadowToggle.classList.toggle('off', !S.camShadowEnabled);
  slider.value = Math.log10(camLightMult);
  value.textContent = S.camLightAvailable ? camLightMult.toFixed(2) + 'x' : t('sun.na');
  const showTop = S.uiMode && S.touchActive && S.camLightAvailable;      // Bildschirm-Layer, links
  btn.style.display = showTop ? 'block' : 'none';
  btn.textContent = S.camLightEnabled ? t('cam.on') : t('cam.off');
  btn.classList.toggle('active', S.camLightEnabled);
  const barOn = showTop && S.camLightEnabled;
  bar.style.display = barOn ? 'block' : 'none';
  if (barOn) { barLabel.textContent = t('cam.label', camLightMult.toFixed(2)); H.placeBarKnob(bar, barKnob, (Math.log10(camLightMult) + 1) / 2); }
}

toggle.addEventListener('click', () => setEnabled(!S.camLightEnabled));
shadowToggle.addEventListener('click', () => setShadows(!S.camShadowEnabled));
btn.addEventListener('click', () => setEnabled(!S.camLightEnabled));
slider.addEventListener('input', () => setMultiplier(Math.pow(10, parseFloat(slider.value))));
barSlider(bar, f => setMultiplier(Math.pow(10, f * 2 - 1)));

updateCamLightUI();

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { camLightSetup, updateCamLightUI });
