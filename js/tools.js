// tools.js - Kollision ein/aus, Screenshot, Toasts

import { S, H } from './shared.js';
import { collBtn, collisionToggle, shotBtn, shotSettingBtn, speedToast } from './dom.js';
import { t } from './i18n.js';
import { camera, renderer, scene } from './scene.js';
import { keys } from './keyboard.js';
import { setSpeedMultiplier, speedMultToUi } from './touch-ui.js';

// Desktop: E = schneller, R = langsamer (solange gehalten, stufenlos)
let speedToastTimer = null;

// ── Kollisionserkennung ein/aus ──────────────────────────────────
// Aus = man kann durch Wände, Boden und Decke fliegen/gehen. Im Walk-Modus
// folgt die Höhe weiterhin dem Boden (Treppen), nur Wände sind durchlässig.
S.collisionEnabled = true;

function setCollisionEnabled(on, toast) {
  S.collisionEnabled = on;
  collisionToggle.textContent = on ? t('on') : t('off');
  collisionToggle.classList.toggle('off', !on);
  collBtn.textContent = on ? t('coll.on') : t('coll.off');
  collBtn.classList.toggle('off', !on);
  if (toast) showToast(on ? t('toast.coll.on') : t('toast.coll.off'));
}

collisionToggle.addEventListener('click', () => setCollisionEnabled(!S.collisionEnabled));

collBtn.addEventListener('click', () => setCollisionEnabled(!S.collisionEnabled, true));


// ── Screenshot vom Kamerabild (ohne Schalter und Knöpfe) ─────────
// Gespeichert wird nur das WebGL-Canvas - Bedienelemente sind HTML darüber
// und deshalb nie im Bild. Aufgenommen wird mit mindestens doppelter
// Pixeldichte (max. 6000 px Kantenlänge), inklusive Brennweite und Shift Y.
S.screenshotRequested = false;

function requestScreenshot() { S.screenshotRequested = true; }

export function takeScreenshot() {
  if (renderer.xr.isPresenting) return;
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = renderer.getPixelRatio();
  const target = S.recording ? dpr : Math.max(dpr, Math.min(2, 6000 / Math.max(w, h)));   // während einer Aufnahme Canvas-Größe nicht ändern
  const changed = Math.abs(target - dpr) > 1e-3;
  if (changed) renderer.setPixelRatio(target);
  renderer.render(scene, camera);
  renderer.domElement.toBlob(blob => {
    if (!blob) { showToast(t('shot.failed')); return; }
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const name = `walk-and-fly_${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast(t('shot.saved'));
  }, 'image/png');
  if (changed) { renderer.setPixelRatio(dpr); renderer.render(scene, camera); }   // Canvas wiederherstellen
}

shotSettingBtn.addEventListener('click', requestScreenshot);

shotBtn.addEventListener('click', requestScreenshot);


export function showToast(text) {
  speedToast.textContent = text;
  speedToast.style.display = 'block';
  clearTimeout(speedToastTimer);
  speedToastTimer = setTimeout(() => { speedToast.style.display = 'none'; }, 1200);
}

export function adjustSpeedByKeys(delta) {
  const dir = (keys.faster ? 1 : 0) - (keys.slower ? 1 : 0);
  if (!dir) return;
  setSpeedMultiplier(S.speedMultiplier * Math.exp(dir * 1.2 * Math.min(delta, 0.1)));
  showToast(t('speed.toast', speedMultToUi(S.speedMultiplier).toFixed(1)));
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { requestScreenshot, setCollisionEnabled, showToast });
