// scene.js - Renderer, VR-Button, Szene, Kamera, VR-Dolly, Brennweite

import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { S, H } from './shared.js';
import { canvas, focalSlider, focalVal } from './dom.js';

// ── Renderer ─────────────────────────────────────────────────────
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = THREE.PCFSoftShadowMap;

renderer.toneMapping = THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.5;

renderer.xr.enabled = true;
 // WebXR aktivieren

// ── VR-Button ──────────────────────────────────────────────────────
// Wird bewusst NICHT an body gehängt, sondern in den btn-row neben den
// "Enter"-Button gelegt. Der btn-row steckt im #overlay, das erst nach
// Auswahl eines Projekts sichtbar wird - der VR-Button erscheint also
// automatisch erst dann, ganz ohne zusätzliche Sichtbarkeits-Logik.
const vrBtn = VRButton.createButton(renderer);

document.querySelector('.btn-row').appendChild(vrBtn);

renderer.xr.addEventListener('sessionend', () => { H.debugSprite.visible = false; H.applyLensShift(); });

S.needsVRHeightCalibration = false;

renderer.xr.addEventListener('sessionstart', () => {
  // Beim Betreten von VR den Dolly auf Bodenhöhe im Raumzentrum setzen.
  // WICHTIG: hier die Bodenhöhe (nicht + Augenhöhe) verwenden, da die
  // 'local-floor'-Referenz des Headsets die reale Körpergröße bereits
  // selbst mitbringt - würde man hier zusätzlich eine Höhe addieren,
  // stünde man beim Aufsetzen der Brille zu weit oben im Raum.
  vrDolly.position.set(H.roomSpawnCenter.x, S.lastFloorY, H.roomSpawnCenter.z);
  vrDolly.rotation.set(0, 0, 0);
  // WICHTIG: camera.position/rotation stammen noch aus dem Desktop-Modus
  // (dort ist die Kamera dasselbe Objekt wie controls.getObject() und
  // trägt z.B. "lastFloorY + 2.35" als lokale Höhe). Ohne Reset könnte
  // die Kalibrierung unten diesen ALTEN Wert für echte Headset-Pose
  // halten, falls die erste XR-Pose noch nicht sofort verfügbar ist -
  // genau das führte zu den falschen, sogar umgekehrten Höhen in VR.
  camera.position.set(0, 0, 0);
  camera.rotation.set(0, 0, 0);
  // Die reale Körpergröße des Trägers überschreibt sonst die feste
  // Zielhöhe (1,6m) komplett. Um die immer greifen zu lassen, wird
  // EINMALIG (sobald die erste ECHTE Headset-Pose vorliegt - erkennbar
  // daran, dass camera.position.y nicht mehr der obige Reset-Wert 0
  // ist, siehe updateVRMovement) die Differenz zu 1,6m gemessen und
  // als Höhen-Offset auf den Dolly gelegt. Duckt oder streckt man sich
  // danach, bleibt das natürliche Kopf-Tracking relativ zu diesem
  // Ausgangspunkt trotzdem voll erhalten.
  S.needsVRHeightCalibration = true;
});


// ── Szene ────────────────────────────────────────────────────────
export const scene = new THREE.Scene();

S.currentBgColor = new THREE.Color(0xffffff);

scene.background = S.currentBgColor;

scene.fog = null;
 // Nebel deaktiviert - Sichtweite jetzt bis zur Far-Plane der Kamera (600m)

// ── Kamera ───────────────────────────────────────────────────────
export const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 6000);


// ── VR-Rig (Dolly) ───────────────────────────────────────────────
// WICHTIG: PointerLockControls (moderne three.js-Versionen) bewegt die
// Kamera direkt und legt sie NICHT mehr in ein separates Pivot-Objekt -
// controls.getObject() gibt schlicht die Kamera zurück. Für Desktop/
// Touch ist das genau richtig. Sobald aber eine WebXR-Session aktiv
// ist, überschreibt der Browser JEDEN FRAME die lokale Position/
// Rotation der Kamera anhand der Headset-Pose - eigene Änderungen an
// camera.position/rotation gehen dort sofort wieder verloren (das war
// der Grund, warum sich die Achsenwerte im Debug-HUD ändern, aber
// nichts sichtbar bewegt).
// Lösung: Die Kamera bekommt ein Eltern-Objekt (Dolly), das NUR in VR
// bewegt/gedreht wird. Die Kamera selbst bewegt sich dann relativ dazu
// ganz normal durchs Headset-Tracking. Im Desktop-/Touch-Modus bleibt
// der Dolly bei (0,0,0) ohne Rotation, wirkt also wie ein reines
// Durchreiche-Objekt - dort ändert sich nichts am bisherigen Verhalten.
export const vrDolly = new THREE.Object3D();

scene.add(vrDolly);

vrDolly.add(camera);


// ── Brennweite 1 - 50 mm (Kleinbild-Äquivalent, Sensor 36 mm wie in Blender) ──
// Bei Hochformat/Querformat passt three.js das Sichtfeld automatisch an die
// größere Bildseite an (wie "Sensor Fit: Auto").
camera.filmGauge = 36;

export const FOCAL_MIN = 1, FOCAL_MAX = 50;

export let focalLength = 16;

export function applyFocalLength() { camera.setFocalLength(focalLength); }

// ── Viewport (Bildfläche) ────────────────────────────────────────
// Vollbild oder ein fest gewähltes Seitenverhältnis (1:1, 4:3, 16:9, 2:1, Schalter oben): Die Bildfläche wird dann
// größtmöglich und zentriert ins Fenster gesetzt, der Rest bleibt schwarz. Alle Bildschirmkoordinaten
// (Doppelklick, Orbit-Symbol, Lens Shift) beziehen sich auf diese Fläche, nicht auf das Fenster.
export const viewport = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight, ratio: 0 };   // ratio 0 = Vollbild

export function layoutViewport() {
  const W = window.innerWidth, Hh = window.innerHeight, r = viewport.ratio;
  let w = W, h = Hh;
  if (r) { if (W / Hh > r) w = Math.round(Hh * r); else h = Math.round(W / r); }
  viewport.w = w; viewport.h = h;
  viewport.x = Math.round((W - w) / 2); viewport.y = Math.round((Hh - h) / 2);
  canvas.style.left = viewport.x + 'px'; canvas.style.top = viewport.y + 'px';
  document.body.style.background = r ? '#000000' : '';
  camera.aspect = w / h;
  applyFocalLength();
  if (!renderer.xr.isPresenting) renderer.setSize(w, h);
}

// Bildschirmposition (Pixel im Fenster) -> -1..1 auf der Bildfläche; null, wenn außerhalb
export function toNdc(clientX, clientY) {
  const x = (clientX - viewport.x) / viewport.w * 2 - 1, y = -((clientY - viewport.y) / viewport.h) * 2 + 1;
  return (x < -1 || x > 1 || y < -1 || y > 1) ? null : { x, y };
}

export function setFocalLength(mm) {
  focalLength = Math.min(FOCAL_MAX, Math.max(FOCAL_MIN, mm));
  focalSlider.value = focalLength;
  focalVal.textContent = focalLength.toFixed(0) + ' mm';
  applyFocalLength();
}

focalSlider.addEventListener('input', () => setFocalLength(parseFloat(focalSlider.value)));

setFocalLength(16);
