// orbit.js - Orbit: Kamera kreist um eine Achse, die man ins Bild zieht
//
// Bedienung
//   Bildschirm-Layer: Achssymbol rechts ins Bild ziehen und loslassen -> Achse steht dort,
//                     wo das Symbol auf das Modell trifft. Danach kreist die Kamera nur um diese
//                     Achse (Wischen bzw. Maus dreht). Schalter "Orbit beenden" verlässt den Modus.
//   Tastatur-Modus:   Taste O setzt die Achse auf den Punkt in Bildmitte, erneut O beendet.
// Die Kamerahöhe bleibt während des Orbits unverändert (Kreisbahn in der Horizontalen),
// das Neigen (hoch/runter schauen) bleibt frei.
// Bewegen bleibt aktiv, bezogen auf die Achse: links/rechts (A/D, Joystick) = um die Achse kreisen,
// vor/zurück (W/S, Joystick) = näher an die Achse / weiter weg.

import * as THREE from 'three';
import { S, H } from './shared.js';
import { camera, scene, toNdc } from './scene.js';
import { controls, playing } from './controls.js';
import { t } from './i18n.js';
import { bindPress } from './overlay.js';
import { keys } from './keyboard.js';
import { fwdBar, strafeBar } from './touch-ui.js';

S.orbitActive = false;

const MIN_RADIUS = 0.3;                    // kleinster Abstand Kamera - Achse (horizontal)
const MAX_RADIUS = 1000;
const RAY_BRUTE_MAX_TRIS = 20000;         // Meshes ohne BVH nur bis zu dieser Größe anstrahlen (sonst friert das Handy ein)
const pivot = new THREE.Vector3();         // Achse (Weltkoordinaten)
let radius = 1;                            // horizontaler Abstand Kamera - Achse
let lockY = 0;                             // feste Kamerahöhe (Weltkoordinaten)
let uiShown = false;                       // Bildschirm-Layer aktiv und Overlay geschlossen

const camPos = new THREE.Vector3(), camDir = new THREE.Vector3();
const horiz = new THREE.Vector3(0, 0, -1), target = new THREE.Vector3();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const ray = new THREE.Raycaster();
ray.firstHitOnly = true;

// ── Oberfläche (rechts, über "Collision") ────────────────────────
const style = document.createElement('style');
style.textContent = `
html,body{overscroll-behavior:none}
#orbit-handle,#orbit-exit{-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;position:fixed;right:16px;bottom:378px;z-index:30;display:none;color:#ffffff;
  background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);font-family:inherit;cursor:pointer;touch-action:none;user-select:none}
#orbit-handle{width:56px;height:56px;border-radius:50%;align-items:center;justify-content:center}
#orbit-exit{width:130px;padding:8px 6px;font-size:13px;letter-spacing:0.05em;text-align:center;text-transform:uppercase;border-radius:18px;border-color:#ffcc00;color:#ffcc00}
#orbit-handle svg,#orbit-ghost svg{pointer-events:none}
#orbit-ghost{position:fixed;left:0;top:0;z-index:40;width:56px;height:56px;border-radius:50%;will-change:transform;display:none;pointer-events:none;
  align-items:center;justify-content:center;color:#ffcc00;background:rgba(0,0,0,0.6);border:2px solid #ffcc00}
#orbit-status{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:30;display:none;pointer-events:none;padding:6px 14px;
  border-radius:14px;background:rgba(0,0,0,0.6);color:#ffffff;font-size:13px;letter-spacing:0.03em;text-align:center;max-width:90vw}
@media (max-height:520px) and (orientation:landscape){#orbit-handle,#orbit-exit{right:162px;bottom:234px}}`;
document.head.appendChild(style);

const ICON = '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 6v36"/><path d="M19 11l5-5 5 5"/><ellipse cx="24" cy="31" rx="15" ry="6"/></svg>';
function makeEl(tag, id, html) {
  const el = document.createElement(tag); el.id = id; if (html) el.innerHTML = html;
  document.body.appendChild(el); return el;
}
const handle = makeEl('div', 'orbit-handle', ICON);
const ghost  = makeEl('div', 'orbit-ghost', ICON);
const exitBtn = makeEl('button', 'orbit-exit');
const status = makeEl('div', 'orbit-status');

// ── 3D-Markierung der Achse ──────────────────────────────────────
const marker = new THREE.Group();
{
  const mat = () => new THREE.LineBasicMaterial({ color: 0xffcc00, depthTest: false, transparent: true });
  marker.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0)]), mat()));
  const ring = [];
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; ring.push(new THREE.Vector3(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)); }
  marker.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), mat()));
  marker.traverse(o => { o.renderOrder = 999; o.frustumCulled = false; });
  marker.visible = false;
  scene.add(marker);
}

// ── Achse setzen / Modus verlassen ───────────────────────────────
// ndc: Bildschirmposition (-1..1), an der die Achse auf das Modell gesetzt wird
function enterOrbitAt(ndcX, ndcY) {
  if (S.collisionMeshes.length === 0) { H.showToast(t('orbit.toast.nohit')); return false; }
  // Nur Meshes mit fertigem BVH (oder kleine) anstrahlen: ein Strahl durch Millionen Dreiecke ohne BVH blockiert das Handy
  const targets = []; let pending = 0;
  for (const m of S.collisionMeshes) {
    const g = m.geometry; if (!g) continue;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (g.boundsTree || tris <= RAY_BRUTE_MAX_TRIS) targets.push(m); else pending++;
  }
  ray.setFromCamera({ x: ndcX, y: ndcY }, camera);
  ray.near = 0; ray.far = 1e5;
  const hits = targets.length ? ray.intersectObjects(targets, true) : [];
  if (!hits.length) { H.showToast(t(pending ? 'orbit.toast.wait' : 'orbit.toast.nohit')); return false; }
  camera.getWorldPosition(camPos);
  const p = hits[0].point;
  const r = Math.hypot(p.x - camPos.x, p.z - camPos.z);
  if (r < MIN_RADIUS) { H.showToast(t('orbit.toast.near')); return false; }

  S.autoTravel = null;
  pivot.copy(p);
  radius = r;
  lockY = camPos.y;
  // Kamera horizontal auf die Achse ausrichten (Neigung bleibt), Position bleibt unverändert
  euler.setFromQuaternion(camera.quaternion);
  euler.y = Math.atan2(camPos.x - p.x, camPos.z - p.z);
  camera.quaternion.setFromEuler(euler);

  S.orbitActive = true;
  marker.position.copy(pivot);
  marker.scale.setScalar(Math.max(0.05, radius * 0.08));
  H.showToast(t('orbit.toast.set'));
  syncOrbitUi();
  return true;
}

function leaveOrbit(silent) {
  if (!S.orbitActive) return;
  S.orbitActive = false;
  marker.visible = false;
  if (!silent) H.showToast(t('orbit.toast.off'));
  syncOrbitUi();
}

export function orbitToggle() {                 // Taste O (Tastatur-Modus): Achse in Bildmitte setzen bzw. beenden
  if (S.orbitActive) leaveOrbit(false); else enterOrbitAt(0, 0);
}
export function orbitReset() { leaveOrbit(true); }

bindPress(exitBtn, { down: () => leaveOrbit(false) });

// ── Achssymbol ins Bild ziehen ───────────────────────────────────
{
  let drag = null;
  const place = e => { ghost.style.transform = 'translate(' + (e.clientX - 28) + 'px,' + (e.clientY - 28) + 'px)'; };
  handle.addEventListener('contextmenu', e => e.preventDefault());
  handle.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    ghost.style.display = 'flex'; place(e);
  });
  handle.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) place(e); });
  const end = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    drag = null; ghost.style.display = 'none';
    if (cancelled) return;
    if (moved < 40) { H.showToast(t('orbit.toast.drag')); return; }
    const ndc = toNdc(e.clientX, e.clientY);
    if (!ndc) return;                                // außerhalb der Bildfläche abgelegt
    requestAnimationFrame(() => {                    // nach dem Event, nicht mitten im Pointer-Handler
      try { enterOrbitAt(ndc.x, ndc.y); } catch (err) { console.warn('Orbit fehlgeschlagen', err); H.showToast(t('orbit.toast.nohit')); }
    });
  };
  handle.addEventListener('pointerup', e => end(e, false));
  handle.addEventListener('pointercancel', e => end(e, true));
}

// ── Anzeige ──────────────────────────────────────────────────────
// show: true/false = Bildschirm-Layer ein-/ausblenden (Overlay zu/auf); ohne Angabe nur auffrischen
export function syncOrbitUi(show) {
  if (show !== undefined) uiShown = show;
  const layer = uiShown && S.uiMode;
  handle.style.display = (layer && !S.orbitActive) ? 'flex' : 'none';
  exitBtn.style.display = (layer && S.orbitActive) ? 'block' : 'none';
  handle.title = t('orbit.handle');
  exitBtn.textContent = t('orbit.exit');
  status.textContent = S.orbitActive ? t(S.uiMode ? 'orbit.status.touch' : 'orbit.status.key') : '';
}

// ── pro Frame (nach der Bewegung) ────────────────────────────────
let statusShown = false;
export function updateOrbit(delta) {
  const show = S.orbitActive && playing();
  if (show !== statusShown) { statusShown = show; status.style.display = show ? 'block' : 'none'; }
  if (!S.orbitActive) return;

  // Bewegen bezogen auf die Achse: links/rechts = um die Achse kreisen, vor/zurück = Abstand ändern
  if (playing()) {
    const fwd  = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) - (Math.abs(fwdBar.v) > 0.1 ? fwdBar.v : 0);   // Joystick nach oben = negativ
    const side = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + (Math.abs(strafeBar.v) > 0.1 ? strafeBar.v : 0);
    const step = S.MOVE_SPEED * Math.min(delta, 0.1);
    if (fwd)  radius = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, radius - Math.max(-1, Math.min(1, fwd)) * step));
    if (side) {
      euler.setFromQuaternion(camera.quaternion);
      euler.y += Math.max(-1, Math.min(1, side)) * step / radius;     // Bogenlänge = Weg: rechts = Kamera wandert nach rechts um die Achse
      camera.quaternion.setFromEuler(euler);
    }
  }

  // Blickrichtung kommt von Maus/Touch. Die Kamera wird auf einer Kreisbahn in fester Höhe so versetzt,
  // dass die Achse in der Horizontalen in Bildmitte bleibt.
  camera.getWorldDirection(camDir);
  const len = Math.hypot(camDir.x, camDir.z);
  if (len > 1e-3) horiz.set(camDir.x / len, 0, camDir.z / len);   // fast senkrechter Blick: letzte Richtung behalten
  target.set(pivot.x - horiz.x * radius, lockY, pivot.z - horiz.z * radius);
  const parent = camera.parent;
  if (parent) { parent.updateMatrixWorld(); parent.worldToLocal(target); }   // Kamera hängt im vrDolly
  controls.getObject().position.copy(target);

  marker.visible = !S.screenshotRequested;       // Markierung nicht in Screenshots
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { orbitReset, orbitToggle, syncOrbitUi });
