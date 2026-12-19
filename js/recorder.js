// recorder.js - Screenrecording (eigenständiges Modul)
//
// Neben dem Screenshot gibt es einen "Rec"-Knopf in der oberen Leiste (und die Taste V):
// erster Druck startet die Aufnahme, zweiter Druck beendet sie und speichert das Video.
// Aufgenommen wird wie beim Screenshot nur das Kamerabild (WebGL-Canvas), ohne Schalter und Knöpfe,
// ohne Ton. Format: WebM (Chrome/Firefox/Android) bzw. MP4 (Safari).
// Öffnet man während der Aufnahme das Overlay (ESC), wird sie automatisch beendet und gespeichert.

import { S } from './shared.js';
import { shotBtn } from './dom.js';
import { renderer } from './scene.js';
import { playing } from './controls.js';
import { registerTexts, t } from './i18n.js';
import { showToast } from './tools.js';

registerTexts({
  'rec.btn': 'Rec',
  'rec.toast.start': 'Recording started (V or button = stop)', 'rec.toast.saved': 'Recording saved',
  'rec.toast.failed': 'Recording failed', 'rec.toast.unsupported': 'Recording is not supported in this browser',
}, {
  'rec.btn': 'Rec',
  'rec.toast.start': 'Aufnahme gestartet (V oder Button = beenden)', 'rec.toast.saved': 'Aufnahme gespeichert',
  'rec.toast.failed': 'Aufnahme fehlgeschlagen', 'rec.toast.unsupported': 'Dieser Browser unterstützt keine Aufnahme',
});

S.recording = false;      // tools.js nimmt dann Screenshots ohne Änderung der Canvas-Größe auf

const MIME_TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
const mimeType = (typeof MediaRecorder !== 'undefined') ? MIME_TYPES.find(m => MediaRecorder.isTypeSupported(m)) : null;
const supported = !!(mimeType && renderer.domElement.captureStream);

// ── Knopf in der oberen Leiste (zwischen Screenshot und ESC) ─────
const style = document.createElement('style');
style.textContent = `
#rec-btn{display:none;padding:8px 16px;font-family:inherit;font-size:inherit;background:rgba(255,255,255,0.85);border:1px solid #bbbbbb;color:#000000;
  letter-spacing:0.1em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(4px);white-space:nowrap}
#rec-btn::before{content:'\\25CF';color:#ff3b30;margin-right:6px}
#rec-btn.recording{border-color:#ff3b30;color:#ff3b30}
#rec-btn.recording::before{content:'\\25A0';animation:rec-blink 1s steps(2,start) infinite}
.touch #top-row #rec-btn{font-size:13px;padding:8px 12px;letter-spacing:0.05em;line-height:normal;background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);color:#ffffff}
.touch #top-row #rec-btn.recording{border-color:#ff3b30;color:#ff3b30}
@keyframes rec-blink{50%{opacity:0.25}}`;
document.head.appendChild(style);

const btn = document.createElement('button');
btn.id = 'rec-btn';
shotBtn.after(btn);

// Sichtbarkeit wie der Screenshot-Knopf (Overlay zu = sichtbar); schließt sich das Overlay-Fenster, wird beendet
function syncVisibility() {
  const visible = shotBtn.style.display === 'block';
  btn.style.display = (visible && supported) ? 'block' : 'none';
  if (!visible && S.recording) stopRecording();
}
new MutationObserver(syncVisibility).observe(shotBtn, { attributes: true, attributeFilter: ['style'] });

// ── Aufnahme ─────────────────────────────────────────────────────
let recorder = null, chunks = [], startTime = 0, timer = null;

const fmtTime = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function renderButton() {
  btn.classList.toggle('recording', S.recording);
  btn.textContent = S.recording ? fmtTime(performance.now() - startTime) : t('rec.btn');
}

function startRecording() {
  if (!supported) { showToast(t('rec.toast.unsupported')); return; }
  if (S.recording || renderer.xr.isPresenting) return;
  try {
    const stream = renderer.domElement.captureStream(30);
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8e6 });
  } catch (err) {
    console.warn('Aufnahme konnte nicht gestartet werden', err);
    showToast(t('rec.toast.failed'));
    return;
  }
  chunks = [];
  recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onerror = () => { showToast(t('rec.toast.failed')); resetState(); };
  recorder.onstop = saveRecording;
  recorder.start(1000);                 // alle 1 s ein Stück, damit nicht alles in einem Block im Speicher hängt
  S.recording = true;
  startTime = performance.now();
  timer = setInterval(renderButton, 500);
  renderButton();
  showToast(t('rec.toast.start'));
}

function stopRecording() {
  if (!S.recording || !recorder) return;
  try { recorder.stop(); } catch (_) { resetState(); }
}

function resetState() {
  clearInterval(timer); timer = null;
  S.recording = false;
  recorder = null;
  renderButton();
}

function saveRecording() {
  const type = (recorder && recorder.mimeType) || mimeType;
  const blob = new Blob(chunks, { type });
  chunks = [];
  resetState();
  if (!blob.size) { showToast(t('rec.toast.failed')); return; }
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const name = `walk-and-fly_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  showToast(t('rec.toast.saved'));
}

function toggleRecording() { if (S.recording) stopRecording(); else startRecording(); }

btn.addEventListener('click', toggleRecording);
document.addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && playing()) toggleRecording(); });

renderButton();
syncVisibility();
