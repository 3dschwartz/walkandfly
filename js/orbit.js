// orbit.js - Orbit: Kamera kreist um eine Achse, die man ins Bild zieht
//
// Bedienung
//   Bildschirm-Layer: Achssymbol rechts ins Bild ziehen und loslassen -> Achse steht dort,
//                     wo das Symbol auf das Modell trifft. Danach kreist die Kamera nur um diese
//                     Achse (Wischen bzw. Maus dreht). Schalter "Orbit beenden" verlässt den Modus.
//   Tastatur-Modus:   Taste O setzt die Achse auf den Punkt in Bildmitte, erneut O beendet.
// Die Kamerahöhe bleibt während des Orbits unverändert (Kreisbahn in der Horizontalen),
// das Neigen (hoch/runter schauen) bleibt frei.

import * as THREE from 'three';
import { S, H } from './shared.js';
import { camera, scene } from './scene.js';
import { controls, playing } from './controls.js';
import { t } from './i18n.js';
import { bindPress } from './overlay.js';

S.orbitActive = false;

const MIN_RADIUS = 0.3;                    // kleinster Abstand Kamera - Achse (horizontal)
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
#orbit-handle,#orbit-exit{position:fixed;right:16px;bottom:378px;z-index:30;display:none;color:#ffffff;
  background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.75);font-family:inherit;cursor:pointer;touch-action:none;user-select:none}
#orbit-handle{width:56px;height:56px;border-radius:50%;align-items:center;justify-content:center}
#orbit-exit{width:130px;padding:8px 6px;font-size:13px;letter-spacing:0.05em;text-align:center;text-transform:uppercase;border-radius:18px;border-color:#ffcc00;color:#ffcc00}
#orbit-ghost{position:fixed;z-index:40;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;display:none;pointer-events:none;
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
  ray.setFromCamera({ x: ndcX, y: ndcY }, camera);
  ray.near = 0; ray.far = 1e5;
  const hits = ray.intersectObjects(S.collisionMeshes, true);
  if (!hits.length) { H.showToast(t('orbit.toast.nohit')); return false; }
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
  const place = e => { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; };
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
    enterOrbitAt(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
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
export function updateOrbit() {
  const show = S.orbitActive && playing();
  if (show !== statusShown) { statusShown = show; status.style.display = show ? 'block' : 'none'; }
  if (!S.orbitActive) return;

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
