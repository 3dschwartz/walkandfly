// aspect.js - Bildformat-Schalter 1:1, 4:3, 16:9 und 2:1 (eigenständiges Modul)
//
// Vier Schalter in der oberen Leiste neben "Rec". Aktiv: Die Bildfläche springt vom Gesamtfenster auf das gewählte
// Seitenverhältnis (größtmöglich, zentriert, Rest schwarz). Nochmal drücken = zurück auf Vollbild. Das gilt auch für
// Screenshot und Screenrecording (die nehmen die Bildfläche auf). Während einer Aufnahme ist der Wechsel gesperrt.
// Die eigentliche Berechnung steckt in scene.js (viewport, layoutViewport, toNdc).

import { S } from './shared.js';
import { shotBtn } from './dom.js';
import { layoutViewport, viewport } from './scene.js';
import { applyLensShift } from './touch-ui.js';
import { registerTexts, t } from './i18n.js';
import { showToast } from './tools.js';

registerTexts({
  'ar.t11': 'Square image 1:1 (tap again = full screen)', 'ar.t43': 'Classic 4:3 (tap again = full screen)', 'ar.t21': 'Panorama 2:1 (tap again = full screen)', 'ar.t169': 'Widescreen 16:9 (tap again = full screen)',
  'ar.toast.rec': 'Stop the recording first',
}, {
  'ar.t11': 'Quadratisches Bild 1:1 (nochmal = Vollbild)', 'ar.t43': 'Klassisch 4:3 (nochmal = Vollbild)', 'ar.t21': 'Panorama 2:1 (nochmal = Vollbild)', 'ar.t169': 'Querformat 16:9 (nochmal = Vollbild)',
  'ar.toast.rec': 'Erst die Aufnahme beenden',
});

const style = document.createElement('style');
style.textContent = `
.ar-btn{display:none;padding:8px 12px;font-family:inherit;font-size:inherit;background:rgba(255,255,255,0.85);border:1px solid #bbbbbb;color:#000000;
  letter-spacing:0.1em;cursor:pointer;backdrop-filter:blur(4px);white-space:nowrap}
.ar-btn.on{border-color:#ffcc00;box-shadow:0 0 0 1px #ffcc00 inset}
.touch #top-row .ar-btn{font-size:13px;padding:8px 10px;letter-spacing:0.05em;line-height:normal;background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);color:#ffffff}
.touch #top-row .ar-btn.on{border-color:#ffcc00;color:#ffcc00}
/* Die obere Leiste darf umbrechen, wenn viele Schalter nebeneinander nicht in die Breite passen */
#top-row{left:0;right:0;transform:none;justify-content:center;flex-wrap:wrap;row-gap:6px;padding:0 8px;pointer-events:none}
#top-row>*{pointer-events:auto}`;
document.head.appendChild(style);

const recBtn = document.getElementById('rec-btn');
const mk = (id, label, ratio, titleKey) => {
  const b = document.createElement('button');
  b.id = id; b.className = 'ar-btn'; b.type = 'button'; b.textContent = label; b.dataset.ratio = String(ratio); b.dataset.titleKey = titleKey;
  return b;
};
const b11 = mk('ar-11', '1:1', 1, 'ar.t11');
const b169 = mk('ar-169', '16:9', 16 / 9, 'ar.t169');
const b43 = mk('ar-43', '4:3', 4 / 3, 'ar.t43');
const b21 = mk('ar-21', '2:1', 2, 'ar.t21');
recBtn.after(b11, b43, b169, b21);
const buttons = [b11, b43, b169, b21];

function render() {
  for (const b of buttons) { b.classList.toggle('on', Math.abs(viewport.ratio - Number(b.dataset.ratio)) < 1e-6); b.title = t(b.dataset.titleKey); }
}

function choose(btn) {
  if (S.recording) { showToast(t('ar.toast.rec')); return; }
  const r = Number(btn.dataset.ratio);
  viewport.ratio = Math.abs(viewport.ratio - r) < 1e-6 ? 0 : r;      // gleicher Schalter nochmal = Vollbild
  layoutViewport();
  applyLensShift();
  render();
}
buttons.forEach(b => b.addEventListener('click', () => choose(b)));

// Sichtbarkeit wie die obere Leiste (Overlay zu = sichtbar)
function sync() {
  const visible = shotBtn.style.display === 'block';
  for (const b of buttons) b.style.display = visible ? 'block' : 'none';
}
new MutationObserver(sync).observe(shotBtn, { attributes: true, attributeFilter: ['style'] });
sync();
render();
