// dom.js - Geräteerkennung und DOM-Referenzen

import { S } from './shared.js';

// ═══════════════════════════════════════════════════════════════════

// ── Geräteerkennung ──────────────────────────────────────────────
export const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

if (isTouch) document.body.classList.add('touch-device');

// UI-Modus = Bildschirm-Schaltflächen (Joystick, Balken, Buttons) + Blick per Ziehen.
// Auf Touch-Geräten immer an, am Desktop wählbar (Einstellungen: "Controls").
S.uiMode = isTouch;

try { if (!isTouch && localStorage.getItem('wf-ui') === 'screen') S.uiMode = true; } catch (e) {}


// DOM
export const canvas        = document.getElementById('canvas');

export const loaderEl      = document.getElementById('loader');

export const uploadScreen  = document.getElementById('upload-screen');

export const overlayEl     = document.getElementById('overlay');

export const overlayTitle  = document.getElementById('overlay-title');

export const crosshair     = document.getElementById('crosshair');

export const escHint       = document.getElementById('esc-hint');

export const progressBar   = document.getElementById('progress-fill');

export const statusText    = document.getElementById('loader-status');

export const startBtn      = document.getElementById('start-btn');

export const newFileBtn    = document.getElementById('new-file-btn');

export const fileInput     = document.getElementById('file-input');

export const dropZone      = document.getElementById('drop-zone');

export const bSlider       = document.getElementById('brightness-slider');

export const bVal          = document.getElementById('brightness-value');

export const hSlider       = document.getElementById('height-slider');

export const hVal          = document.getElementById('height-value');

export const speedSlider   = document.getElementById('speed-slider');

export const speedVal      = document.getElementById('speed-value');

export const lightSlider   = document.getElementById('light-slider');

export const lightVal      = document.getElementById('light-value');

export const focalSlider   = document.getElementById('focal-slider');

export const focalVal      = document.getElementById('focal-value');

export const collisionToggle = document.getElementById('collision-toggle');

export const shotSettingBtn  = document.getElementById('shot-setting-btn');

export const collBtn       = document.getElementById('coll-btn');

export const shotBtn       = document.getElementById('shot-btn');

export const bgColor       = document.getElementById('bg-color');

export const iblStrength   = document.getElementById('ibl-strength');

export const iblStrVal     = document.getElementById('ibl-strength-value');

export const pauseBtn      = document.getElementById('pause-btn');

export const flightBtn     = document.getElementById('flight-btn');

export const fpsEl         = document.getElementById('fps');

export const levelBtn      = document.getElementById('level-btn');

export const shiftUpBtn    = document.getElementById('shift-up-btn');

export const shiftDownBtn  = document.getElementById('shift-down-btn');

export const shiftLabel    = document.getElementById('shift-label');

export const barH          = document.getElementById('bar-h');

export const barHKnob      = document.getElementById('bar-h-knob');

export const joyEl         = document.getElementById('joy');

export const joyKnob       = document.getElementById('joy-knob');

export const barSpeed      = document.getElementById('bar-speed');

export const barSpeedKnob  = document.getElementById('bar-speed-knob');

export const speedBarLabel = document.getElementById('speed-bar-label');

export const focalBarLabel = document.getElementById('focal-bar-label');

export const speedToast    = document.getElementById('speed-toast');

export const flightUpDown  = document.getElementById('flight-updown');

export const flyUpBtn      = document.getElementById('fly-up-btn');

export const flyDownBtn    = document.getElementById('fly-down-btn');

export const infoEl        = document.getElementById('info');

export const uiToggle      = document.getElementById('ui-toggle');

export const sunToggle     = document.getElementById('sun-toggle');

export const sunSlider     = document.getElementById('sun-slider');

export const sunValue      = document.getElementById('sun-value');

export const camLightToggle = document.getElementById('camlight-toggle');

export const camLightSlider = document.getElementById('camlight-slider');

export const camLightValue = document.getElementById('camlight-value');

export const camLightBtn = document.getElementById('camlight-btn');

export const camShadowToggle = document.getElementById('camshadow-toggle');

export const camLightBar = document.getElementById('camlight-bar');

export const camLightBarKnob = document.getElementById('camlight-bar-knob');

export const camLightBarLabel = document.getElementById('camlight-bar-label');

export const sunBtn        = document.getElementById('sun-btn');

export const sunBar        = document.getElementById('sun-bar');

export const sunBarKnob    = document.getElementById('sun-bar-knob');

export const sunBarLabel   = document.getElementById('sun-bar-label');

export const desktopHint   = document.getElementById('desktop-hint');

export const touchHint     = document.getElementById('touch-hint');

export const roomGrid      = document.getElementById('room-grid');
