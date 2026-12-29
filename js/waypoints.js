// waypoints.js - Wegpunkte: Kamerastandpunkte speichern, abrufen, sortieren und automatisch abfahren (eigenständiges Modul)
//
// Ein Wegpunkt speichert Position, Blickrichtung, Brennweite, Lens Shift und den Modus (Walk/Fly).
// Oberfläche: Knopf "WP" links oben im Bildschirm-Layer, darunter öffnet sich die Liste (abrufen, hoch/runter, löschen,
// speichern, abfahren, wiederholen, Geschwindigkeit). Tastatur-Modus: K = speichern, , und . = vorheriger/nächster
// Wegpunkt, L = Route abfahren / stoppen (die Liste selbst bearbeitet man im Bildschirm-Layer).
// Speicherung: pro Projekt im Browser (localStorage 'wf-wp:<Dateiname>'). Hat die Projekt-Config (configs/config_NN.json)
// einen Eintrag "waypoints", gilt er als Voreinstellung, solange man selbst nichts geändert hat.
// Abfahren: Kamera fährt von der aktuellen Position durch alle Wegpunkte (weiche Kurve, sanfter Start und Stopp),
// Bewegung und Blick sind währenddessen gesperrt, Kollision wird nicht geprüft.

import * as THREE from 'three';
import { S, H } from './shared.js';
import { shotBtn } from './dom.js';
import { camera, focalLength, setFocalLength } from './scene.js';
import { controls, playing } from './controls.js';
import { applyLensShift } from './touch-ui.js';
import { registerTexts, t } from './i18n.js';
import { showToast } from './tools.js';

registerTexts({
  'wp.btn': 'WP', 'wp.title': 'Waypoints',
  'wp.save': '+ Save here', 'wp.play': '\u25B6 Play', 'wp.stop': '\u25A0 Stop', 'wp.loop': 'Loop', 'wp.speed': 'm/s',
  'wp.empty': 'No waypoints yet. Set a view and tap "Save here".',
  'wp.toast.saved': n => 'Waypoint ' + n + ' saved', 'wp.toast.go': n => 'Waypoint ' + n,
  'wp.toast.none': 'No waypoints saved (K = save)', 'wp.toast.play': 'Route playing (L = stop)', 'wp.toast.done': 'Route finished',
  'wp.toast.stopped': 'Route stopped',
}, {
  'wp.btn': 'WP', 'wp.title': 'Wegpunkte',
  'wp.save': '+ Hier speichern', 'wp.play': '\u25B6 Abfahren', 'wp.stop': '\u25A0 Stopp', 'wp.loop': 'Wiederholen', 'wp.speed': 'm/s',
  'wp.empty': 'Noch keine Wegpunkte. Ansicht einstellen und "Hier speichern" tippen.',
  'wp.toast.saved': n => 'Wegpunkt ' + n + ' gespeichert', 'wp.toast.go': n => 'Wegpunkt ' + n,
  'wp.toast.none': 'Keine Wegpunkte gespeichert (K = speichern)', 'wp.toast.play': 'Route wird abgefahren (L = stoppen)', 'wp.toast.done': 'Route beendet',
  'wp.toast.stopped': 'Route gestoppt',
});

S.wpPlaying = false;       // Route/Fahrt läuft: movement.js sperrt dann Bewegung

// ── Daten ────────────────────────────────────────────────────────
let list = [];             // [{ p:[x,y,z], q:[x,y,z,w], focal, shift, fly }]
let modelKey = '';
let routeSpeed = 6.0;      // m/s (Standard)
let loop = false;
let cur = -1;              // zuletzt angefahrener Wegpunkt (Hervorhebung)

const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
routeSpeed = parseFloat(LS('wf-wp-speed2')) || routeSpeed;   // neuer Schlüssel: alte, langsame Standardwerte werden nicht übernommen
loop = LS('wf-wp-loop') === '1';

const num = v => typeof v === 'number' && isFinite(v);
function sanitize(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter(w => w && Array.isArray(w.p) && w.p.length === 3 && w.p.every(num) && Array.isArray(w.q) && w.q.length === 4 && w.q.every(num))
    .map(w => ({ p: w.p.slice(), q: w.q.slice(), focal: num(w.focal) ? w.focal : undefined, shift: num(w.shift) ? w.shift : 0, fly: !!w.fly }));
}

function persist() { LS('wf-wp:' + modelKey, JSON.stringify(list)); }

// Beim Laden eines Modells: eigene Wegpunkte, sonst die aus der Projekt-Config
export function wpLoad(key, configWaypoints) {
  stopTrack(true);
  modelKey = String(key || '');
  let stored = null;
  try { stored = JSON.parse(LS('wf-wp:' + modelKey) || 'null'); } catch (e) {}
  list = sanitize(Array.isArray(stored) ? stored : configWaypoints);
  cur = -1;
  render();
}

export const wpGet = () => list.map(w => ({ ...w, p: w.p.slice(), q: w.q.slice() }));

// ── Kamerazustand ────────────────────────────────────────────────
const r = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion();

function currentPose() {
  camera.updateMatrixWorld();
  return { p: camera.getWorldPosition(new THREE.Vector3()), q: camera.getWorldQuaternion(new THREE.Quaternion()),
           focal: focalLength, shift: S.lensShift, fly: S.flightMode };
}
const poseOf = w => ({ p: new THREE.Vector3(...w.p), q: new THREE.Quaternion(...w.q), focal: w.focal ?? focalLength, shift: w.shift ?? 0, fly: w.fly });

function setPose(p, q) {
  tmpV.copy(p);
  const parent = camera.parent;
  if (parent) { parent.updateMatrixWorld(); parent.worldToLocal(tmpV); }
  controls.getObject().position.copy(tmpV);
  if (parent) { parent.getWorldQuaternion(parentQ); camera.quaternion.copy(parentQ.invert().multiply(q)); }
  else camera.quaternion.copy(q);
}

function setView(focal, shift) {
  if (num(focal) && Math.abs(focal - focalLength) > 1e-3) setFocalLength(focal);
  if (num(shift) && Math.abs(shift - S.lensShift) > 1e-4) { S.lensShift = shift; applyLensShift(); }
}

// ── Fahrt (ein Stück oder die ganze Route) ───────────────────────
const MIN_SEG = 0.6, ROT_SPEED = 2.4, RAMP = 0.35;     // Mindestdauer je Abschnitt (s), Drehgeschwindigkeit (rad/s), sanfter Start/Stopp (s)
let track = null;

function startTrack(poses, idxMap, isRoute, cap) {
  if (S.orbitActive) H.orbitReset();
  S.autoTravel = null;
  const segDur = [];
  for (let i = 0; i < poses.length - 1; i++) {
    let d = Math.max(MIN_SEG, poses[i].p.distanceTo(poses[i + 1].p) / routeSpeed, poses[i].q.angleTo(poses[i + 1].q) / ROT_SPEED);
    if (cap && i === 0) d = Math.min(d, cap);   // nur die Anfahrt zum ersten Punkt begrenzen
    segDur.push(d);
  }
  const cum = [0]; segDur.forEach(d => cum.push(cum[cum.length - 1] + d));
  const curve = poses.length > 2 ? new THREE.CatmullRomCurve3(poses.map(p => p.p), false, 'centripetal') : null;
  track = { poses, idxMap, isRoute, segDur, cum, total: cum[cum.length - 1], t: 0, curve };
  S.wpPlaying = true;
  renderControls();
}

function stopTrack(silent) {
  if (!track) return;
  const last = track.poses[track.poses.length - 1];
  track = null;
  S.wpPlaying = false;
  if (!silent) showToast(t('wp.toast.stopped'));
  renderControls();
  return last;
}

function finishTrack() {
  const tr = track, last = tr.poses[tr.poses.length - 1];
  setPose(last.p, last.q); setView(last.focal, last.shift);
  if (tr.isRoute) cur = tr.idxMap[tr.idxMap.length - 1];
  track = null;
  S.wpPlaying = false;
  H.setFlightMode(!!last.fly);
  if (tr.isRoute && loop && list.length > 1) { startRoute(false); return; }
  if (tr.isRoute) showToast(t('wp.toast.done'));
  render();
}

export function updateWaypoints(delta) {
  if (!track) return;
  const dt = Math.min(delta, 0.1);
  const ramp = Math.max(0.12, Math.min(1, track.t / RAMP, (track.total - track.t) / RAMP));   // sanfter Start und Stopp
  track.t += dt * ramp;
  if (track.t >= track.total - 1e-3) { finishTrack(); return; }
  const { poses, cum, segDur, curve } = track, n = poses.length;
  let i = 0;
  while (i < n - 2 && track.t >= cum[i + 1]) i++;
  const s = (track.t - cum[i]) / segDur[i], a = poses[i], b = poses[i + 1];
  const pos = curve ? curve.getPoint((i + s) / (n - 1)) : tmpV.lerpVectors(a.p, b.p, s);
  setPose(pos, tmpQ.copy(a.q).slerp(b.q, s));
  setView(a.focal + (b.focal - a.focal) * s, a.shift + (b.shift - a.shift) * s);
  if (track.isRoute) { const c = track.idxMap[s < 0.5 ? i : i + 1]; if (c !== cur) { cur = c; render(); } }
}

function goTo(index) {
  if (!list[index]) return;
  cur = index;
  startTrack([currentPose(), poseOf(list[index])], [-1, index], false, 2);
  showToast(t('wp.toast.go', index + 1));
  render();
}

function startRoute(fromCurrent) {
  if (!list.length) { showToast(t('wp.toast.none')); return; }
  const poses = [], map = [];
  if (fromCurrent) { poses.push(currentPose()); map.push(-1); }
  list.forEach((w, i) => { poses.push(poseOf(w)); map.push(i); });
  if (loop && list.length > 1) { poses.push(poseOf(list[0])); map.push(0); }
  if (poses.length < 2) return;
  startTrack(poses, map, true, fromCurrent ? 4 : 0);          // Anfahrt zum ersten Wegpunkt höchstens 4 s
  if (fromCurrent) showToast(t('wp.toast.play'));
}

const togglePlay = () => { if (track) stopTrack(false); else startRoute(true); };

// ── Wegpunkte bearbeiten ─────────────────────────────────────────
function saveHere() {
  const p = currentPose();
  list.push({ p: [r(p.p.x, 3), r(p.p.y, 3), r(p.p.z, 3)], q: [r(p.q.x, 5), r(p.q.y, 5), r(p.q.z, 5), r(p.q.w, 5)],
              focal: r(focalLength, 1), shift: r(S.lensShift, 2), fly: S.flightMode });
  persist(); render();
  showToast(t('wp.toast.saved', list.length));
}

function move(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  if (cur === i) cur = j; else if (cur === j) cur = i;
  persist(); render();
}

function remove(i) {
  list.splice(i, 1);
  if (cur === i) cur = -1; else if (cur > i) cur--;
  if (track) stopTrack(true);
  persist(); render();
}

function step(dir) {                       // , und . im Tastatur-Modus
  if (!list.length) { showToast(t('wp.toast.none')); return; }
  goTo(cur < 0 ? (dir > 0 ? 0 : list.length - 1) : (cur + dir + list.length) % list.length);
}

// ── Oberfläche ───────────────────────────────────────────────────
const style = document.createElement('style');
style.textContent = `
#wp-btn{position:fixed;left:16px;top:100px;z-index:30;display:none;min-width:88px;padding:8px 12px;text-align:center;border-radius:18px;font-family:inherit;font-size:13px;
  letter-spacing:0.05em;text-transform:uppercase;background:rgba(255,255,255,0.85);border:1px solid #bbbbbb;color:#000000;cursor:pointer;backdrop-filter:blur(4px)}
.touch #wp-btn{top:100px;background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);color:#ffffff}
#wp-btn.open{border-color:#ffcc00;color:#ffcc00}
#wp-panel{position:fixed;left:16px;top:144px;z-index:36;display:none;width:min(86vw,290px);max-height:calc(100vh - 160px);box-sizing:border-box;flex-direction:column;
  padding:10px;border-radius:14px;background:rgba(0,0,0,0.82);color:#ffffff;font-size:13px;backdrop-filter:blur(6px)}
.touch #wp-panel{top:144px;max-height:calc(100vh - 160px)}
#wp-panel button{font-family:inherit;font-size:13px;color:#ffffff;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.45);border-radius:10px;
  cursor:pointer;min-height:36px;padding:4px 10px}
#wp-panel .wp-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;letter-spacing:0.1em;text-transform:uppercase}
#wp-panel .wp-head button{width:36px;border-radius:50%;padding:0}
#wp-list{overflow:auto;flex:1;min-height:40px;margin-bottom:8px}
#wp-list .wp-row{display:flex;gap:4px;margin-bottom:4px}
#wp-list .wp-go{flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wp-list .wp-row.cur .wp-go{border-color:#ffcc00;color:#ffcc00}
#wp-list .wp-sm{width:34px;padding:0}
#wp-list .wp-empty{color:#aaaaaa;padding:6px 2px}
#wp-panel .wp-foot{display:flex;gap:6px;margin-top:6px;align-items:center}
#wp-panel .wp-foot button{flex:1}
#wp-panel .wp-foot .wp-step{flex:0 0 36px;padding:0}
#wp-panel .wp-foot .wp-val{flex:1;text-align:center}
#wp-panel button.on{border-color:#ffcc00;color:#ffcc00}`;
document.head.appendChild(style);

function el(tag, attrs, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

const btn = el('button', { id: 'wp-btn', type: 'button' });
const panel = el('div', { id: 'wp-panel' });
const title = el('span');
const closeBtn = el('button', { type: 'button', 'aria-label': 'Close' }, '\u2715');
const listEl = el('div', { id: 'wp-list' });
const saveBtn = el('button', { type: 'button' });
const playBtn = el('button', { type: 'button' });
const loopBtn = el('button', { type: 'button' });
const slower = el('button', { type: 'button', class: 'wp-step' }, '\u2212');
const speedVal = el('span', { class: 'wp-val' });
const faster = el('button', { type: 'button', class: 'wp-step' }, '+');
panel.append(
  Object.assign(el('div', { class: 'wp-head' }), {}),
  listEl,
  Object.assign(el('div', { class: 'wp-foot' }), {}),
  Object.assign(el('div', { class: 'wp-foot' }), {}));
panel.children[0].append(title, closeBtn);
panel.children[2].append(saveBtn, playBtn);
panel.children[3].append(loopBtn, slower, speedVal, faster);
document.body.append(btn, panel);

const isOpen = () => panel.style.display === 'flex';
function setOpen(on) { panel.style.display = on ? 'flex' : 'none'; btn.classList.toggle('open', on); if (on) render(); }

function renderControls() {
  saveBtn.textContent = t('wp.save');
  playBtn.textContent = track ? t('wp.stop') : t('wp.play');
  playBtn.classList.toggle('on', !!track);
  loopBtn.textContent = t('wp.loop');
  loopBtn.classList.toggle('on', loop);
  speedVal.textContent = routeSpeed + ' ' + t('wp.speed');
  title.textContent = t('wp.title');
  btn.textContent = t('wp.btn') + (list.length ? ' ' + list.length : '');
  btn.title = t('wp.title');
}

function render() {
  renderControls();
  if (!isOpen()) return;
  listEl.textContent = '';
  if (!list.length) { listEl.append(el('div', { class: 'wp-empty' }, t('wp.empty'))); return; }
  list.forEach((w, i) => {
    const row = el('div', { class: 'wp-row' + (i === cur ? ' cur' : '') });
    const go = el('button', { type: 'button', class: 'wp-go' }, (i + 1) + ' \u00B7 ' + (w.focal !== undefined ? Math.round(w.focal) + ' mm \u00B7 ' : '') + t(w.fly ? 'mode.fly' : 'mode.walk'));
    go.addEventListener('click', () => goTo(i));
    const up = el('button', { type: 'button', class: 'wp-sm' }, '\u25B2'); up.addEventListener('click', () => move(i, -1));
    const down = el('button', { type: 'button', class: 'wp-sm' }, '\u25BC'); down.addEventListener('click', () => move(i, 1));
    const del = el('button', { type: 'button', class: 'wp-sm' }, '\u2715'); del.addEventListener('click', () => remove(i));
    row.append(go, up, down, del);
    listEl.append(row);
  });
}

btn.addEventListener('click', () => setOpen(!isOpen()));
closeBtn.addEventListener('click', () => setOpen(false));
saveBtn.addEventListener('click', saveHere);
playBtn.addEventListener('click', togglePlay);
loopBtn.addEventListener('click', () => { loop = !loop; LS('wf-wp-loop', loop ? '1' : '0'); renderControls(); });
slower.addEventListener('click', () => { routeSpeed = Math.max(1, routeSpeed - (routeSpeed > 10 ? 2 : 1)); LS('wf-wp-speed2', String(routeSpeed)); renderControls(); });
faster.addEventListener('click', () => { routeSpeed = Math.min(40, routeSpeed + (routeSpeed >= 10 ? 2 : 1)); LS('wf-wp-speed2', String(routeSpeed)); renderControls(); });

// Tastatur-Modus
document.addEventListener('keydown', e => {
  if (e.repeat || !playing()) return;
  if (e.code === 'KeyK') { saveHere(); }
  else if (e.code === 'Comma') step(-1);
  else if (e.code === 'Period') step(1);
  else if (e.code === 'KeyL') { if (!list.length) showToast(t('wp.toast.none')); else togglePlay(); }
});

// Sichtbarkeit wie die obere Leiste (Overlay zu = sichtbar); Knopf und Liste nur im Bildschirm-Layer
function sync() {
  const visible = shotBtn.style.display === 'block';
  btn.style.display = (visible && S.uiMode) ? 'block' : 'none';
  if (!visible) { setOpen(false); stopTrack(true); }
}
new MutationObserver(sync).observe(shotBtn, { attributes: true, attributeFilter: ['style'] });
sync();
render();

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { wpLoad, wpGet });
