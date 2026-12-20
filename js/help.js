// help.js - Navigations-Erläuterung als Popup im Viewport (eigenständiges Modul)
//
// Der Inhalt (Tastatur- bzw. Touch-Liste) steht in index.html im Element #help-popup; ui-mode.js blendet
// je nach Modus die passende Liste ein. Hier: Knopf "?" in der oberen Leiste, Taste H, Schließen-Kreuz
// und automatisches Öffnen beim allerersten Start (pro Gerät, localStorage 'wf-help-seen').
// Das Popup verschwindet, sobald das Overlay (ESC) geöffnet wird.

import { shotBtn, pauseBtn } from './dom.js';
import { S } from './shared.js';
import { playing } from './controls.js';
import { registerTexts, t } from './i18n.js';

registerTexts({
  'help.title': 'Navigation', 'help.btn': 'Show navigation help',
  'help.foot.key': 'H = close', 'help.foot.touch': 'Tap the cross to close',
}, {
  'help.title': 'Navigation', 'help.btn': 'Navigationshilfe anzeigen',
  'help.foot.key': 'H = schließen', 'help.foot.touch': 'Zum Schließen das Kreuz antippen',
});

const popup = document.getElementById('help-popup');
const title = document.getElementById('help-title');
const foot = document.getElementById('help-foot');
const closeBtn = document.getElementById('help-close');

const style = document.createElement('style');
style.textContent = `
#help-btn{display:none;padding:8px 14px;font-family:inherit;font-size:inherit;background:rgba(255,255,255,0.85);border:1px solid #bbbbbb;color:#000000;
  letter-spacing:0.1em;cursor:pointer;backdrop-filter:blur(4px)}
.touch #top-row #help-btn{font-size:13px;padding:8px 12px;letter-spacing:0.05em;line-height:normal;background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);color:#ffffff}
#help-popup{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;width:min(92vw,520px);max-height:78vh;overflow:auto;
  box-sizing:border-box;padding:14px 18px 12px;border-radius:14px;background:rgba(0,0,0,0.82);color:#ffffff;font-size:13px;backdrop-filter:blur(6px)}
#help-popup .help-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:15px;letter-spacing:0.12em;text-transform:uppercase}
#help-close{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,0.6);background:none;color:#ffffff;font-size:16px;cursor:pointer;font-family:inherit}
#help-popup .controls-hint{color:#cfcfcf;line-height:1.6;letter-spacing:0.05em}
#help-popup .controls-hint .key{color:#ffffff}
#help-popup .help-foot{margin-top:10px;font-size:12px;color:#9a9a9a;text-align:right}`;
document.head.appendChild(style);

const btn = document.createElement('button');
btn.id = 'help-btn';
btn.textContent = '?';
pauseBtn.before(btn);

let seenKey = 'wf-help-seen';
const wasSeen = () => { try { return !!localStorage.getItem(seenKey); } catch (e) { return true; } };
const markSeen = () => { try { localStorage.setItem(seenKey, '1'); } catch (e) {} };

function refreshTexts() {
  title.textContent = t('help.title');
  foot.textContent = t(S.uiMode ? 'help.foot.touch' : 'help.foot.key');
  btn.title = t('help.btn');
}

function setVisible(on) {
  if (on) refreshTexts();
  popup.style.display = on ? 'block' : 'none';
}

const toggle = () => setVisible(popup.style.display === 'none');

btn.addEventListener('click', toggle);
closeBtn.addEventListener('click', () => setVisible(false));
document.addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat && playing()) toggle(); });

// Sichtbarkeit wie die obere Leiste (Overlay zu = sichtbar); beim ersten Start einmal automatisch öffnen
let wasVisible = false;
function sync() {
  const visible = shotBtn.style.display === 'block';
  btn.style.display = visible ? 'block' : 'none';
  if (!visible) setVisible(false);
  else if (!wasVisible && !wasSeen()) { markSeen(); setVisible(true); }
  wasVisible = visible;
}
new MutationObserver(sync).observe(shotBtn, { attributes: true, attributeFilter: ['style'] });
sync();
refreshTexts();
