// model.js - Startkamera, BVH-Aufbau, Modell einrichten (setupModel)

import * as THREE from 'three';
import { S, H } from './shared.js';
import { loaderEl, overlayEl, overlayTitle } from './dom.js';
import { camera, renderer, scene, setFocalLength } from './scene.js';
import { applySun, collectModelLights, updateSunUI } from './lights.js';
import { controls, roomSpawnCenter } from './controls.js';
import { setFlightMode } from './keyboard.js';
import { applyLensShift } from './touch-ui.js';

// ── Modell einrichten ────────────────────────────────────────────
// ── Startkamera ──────────────────────────────────────────────────
// Nur bei GLB: Enthält die Datei eine Kamera, werden Position, Blickrichtung und
// Brennweite übernommen (auch bei ROOMS startView: 'origin'). Kameras und Lichter
// aus FBX/IFC/STL werden ignoriert (entfernt). Ohne Kamera (immer bei FBX/STL/IFC) startet die Kamera
// außerhalb des Modells, von oben (Blick auf die Mitte), mit 28 mm. In beiden
// Fällen im Flugmodus, damit die Position nicht auf den Boden einrastet.
// Pro Projekt kann in ROOMS  startView: 'origin'  den Start am Nullpunkt wählen
// (gilt nur, wenn die GLB keine Kamera enthält).
// Nicht übernommen werden seitliche Neigung (Roll) und Kamera-Bildverschiebung.
const START_FOCAL_MM = 28;

const START_FIT_MARGIN = 1.06;
        // Rand um das Modell im Bild (1 = Ecken genau am Bildrand)
const START_ELEVATION_DEG = 35;
     // Blick von oben schräg auf das Modell
const START_AZIMUTH_DEG = 45;
       // Ansicht von einer Ecke
S.pendingStartView = null;

const isGlbModel = gltf => !(gltf.isFbx || gltf.isIfc || gltf.isStl);

function findFileCamera(model) {
  let cam = null;
  model.traverse(o => { if (!cam && o.isPerspectiveCamera) cam = o; });
  return cam;
}

function setCameraPose(pos, forward) {
  const f = forward.clone().normalize();
  const yaw = Math.atan2(-f.x, -f.z), pitch = Math.asin(Math.max(-1, Math.min(1, f.y)));
  controls.getObject().position.copy(pos);
  camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));   // ohne Roll
}

function applyStartCamera(model, box, gltf) {
  setFlightMode(true);
  S.lensShift = 0; applyLensShift();
  model.updateMatrixWorld(true);
  const center = box.getCenter(new THREE.Vector3());
  const fileCam = isGlbModel(gltf) ? findFileCamera(model) : null;   // nur GLB-Kameras
  if (fileCam) {
    fileCam.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    fileCam.matrixWorld.decompose(pos, q, sc);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);             // glTF/three: Blick entlang -Z
    setCameraPose(pos, fwd);
    // Brennweite aus dem Sichtfeld (Sensor 36 mm entlang der längeren Bildseite, wie in Blender)
    const asp = fileCam.aspect > 0 ? fileCam.aspect : camera.aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(fileCam.fov) / 2);
    // GLB: yfov (vertikal)
    const tanH = half * asp;
    const tanV = half;
    setFocalLength(Math.round(18 / (asp >= 1 ? tanH : tanV)));
    return;
  }
  // Keine Kamera in der Datei: von außen und oben auf das Modell
  setFocalLength(START_FOCAL_MM);
  const R = Math.max(0.5, box.getSize(new THREE.Vector3()).length() / 2);
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  const el = THREE.MathUtils.degToRad(START_ELEVATION_DEG), az = THREE.MathUtils.degToRad(START_AZIMUTH_DEG);
  const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  // Abstand so, dass alle 8 Ecken der Modell-Box gerade noch im Bild liegen (plus kleiner Rand).
  // Das ist näher als eine Umkugel um das Modell.
  const f = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const upv = new THREE.Vector3().crossVectors(right, f);
  const tanH = Math.tan(hfov / 2) / START_FIT_MARGIN, tanV = Math.tan(vfov / 2) / START_FIT_MARGIN;
  let dist = R * 0.5;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const r = new THREE.Vector3(x, y, z).sub(center);
    const rf = r.dot(f);
    dist = Math.max(dist, Math.abs(r.dot(right)) / tanH - rf, Math.abs(r.dot(upv)) / tanV - rf);
  }
  const pos = center.clone().addScaledVector(dir, dist);
  setCameraPose(pos, center.clone().sub(pos));
  if (dist * 1.5 > camera.far) { camera.far = dist * 3; camera.updateProjectionMatrix(); }   // sehr große Modelle nicht abschneiden
}


let bvhToken = 0;

function buildBVHProgressively(meshes) {
  const token = ++bvhToken;               // neues Modell -> alter Aufbau bricht ab
  const queue = meshes.filter(m => {
    const g = m.geometry;
    if (!g || g.boundsTree || m.isSkinnedMesh || m.isInstancedMesh) return false;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    return tris > 2000;                    // kleine Meshes brauchen keinen BVH
  });
  let i = 0;
  const step = () => {
    if (token !== bvhToken || i >= queue.length) return;
    try { queue[i++].geometry.computeBoundsTree({ maxLeafTris: 10 }); }
    catch (err) { console.warn('BVH-Aufbau fehlgeschlagen', err); }
    setTimeout(step, 0);                   // dazwischen darf die Seite zeichnen
  };
  setTimeout(step, 0);
}

function setupModel(gltf, filename, displayName) {
  H.orbitReset();
  H.wpLoad(filename.split('/').pop(), S.currentRoom && S.currentRoom.waypoints);   // Wegpunkte dieses Projekts laden
  if (S.currentModel) scene.remove(S.currentModel);
  S.collisionMeshes=[];
  const model=S.currentModel=gltf.scene;
  model.traverse(c=>{ if(c.isMesh){ c.castShadow=c.receiveShadow=true; S.collisionMeshes.push(c); } });
  const isGlb = isGlbModel(gltf);
  if (!isGlb) {                                   // FBX/IFC/STL: Lichter und Kameras aus der Datei ignorieren
    const drop = [];
    model.traverse(o => { if (o.isLight || o.isCamera) drop.push(o); });
    drop.forEach(o => o.removeFromParent());
  }
  scene.add(model);
  buildBVHProgressively(S.collisionMeshes);
  collectModelLights(model);
  S.sunAvailable = !isGlb;   // Sonne nur bei Formaten ohne Lichter (FBX/IFC/STL) einschaltbar, standardmäßig aus
  S.sunEnabled = false;
  H.camLightSetup(!isGlb);   // Kameralicht (camlight.js): wie die Sonne nur bei FBX/IFC/STL, standardmäßig aus
  applySun();
  updateSunUI();

  // ── Animationen ─────────────────────────────────────────────────
  // GLB kann eingebettete Animationen enthalten (Objekt-/Skelett-
  // Animation, nicht zu verwechseln mit VR-Bewegung). Falls vorhanden,
  // werden alle Clips per AnimationMixer abgespielt und in der
  // animate()-Schleife über mixer.update(delta) fortgeschrieben.
  S.mixer = null;
  if (gltf.animations && gltf.animations.length > 0) {
    S.mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach(clip => S.mixer.clipAction(clip).play());
  }
  // Statische Szene: Schatten nur einmal berechnen (spart viel Leistung).
  // Mit Animationen werden sie weiterhin jedes Frame aktualisiert.
  renderer.shadowMap.autoUpdate = !!S.mixer;
  renderer.shadowMap.needsUpdate = true;

  const box=new THREE.Box3().setFromObject(model);
  // Spawn-Punkt ist jetzt der Modell-Nullpunkt (0,0), NICHT das
  // Bounding-Box-Zentrum. So lässt sich in Blender vor dem Export
  // gezielt festlegen, wo man startet (z.B. Raummitte), indem man das
  // Modell so verschiebt, dass der gewünschte Startpunkt auf den
  // Nullpunkt fällt - der Nullpunkt bleibt beim glTF-Export erhalten.
  const spawnX = 0, spawnZ = 0;

  // Boden-Suchreichweite an die Gebäudehöhe anpassen (mit Sicherheitspuffer).
  // Bei einer hohen Fabrikhalle reicht eine feste 5m-Reichweite nicht aus,
  // um beim Gehen/Teleportieren zuverlässig den Boden unter sich zu finden.
  S.FLOOR_SEARCH = Math.max(5.0, (box.max.y - box.min.y) + 5.0);

  // Teleport-Reichweite an die Modellgröße anpassen, sonst kommt man bei
  // großen Gebäuden (z.B. weit entfernte Dachbalken) mit dem Strahl gar
  // nicht erst hin, egal wie gut man zielt.
  const modelDiagonal = box.getSize(new THREE.Vector3()).length();
  S.TELEPORT_MAX_DIST = Math.max(30, modelDiagonal * 1.5);
  
  // ── KORREKTUR: Boden anhand der Flächen-Normalen erkennen ──
  // Ray von oben nach unten durch den Spawn-Punkt
  const startRay=new THREE.Raycaster(
    new THREE.Vector3(spawnX, box.max.y + 2, spawnZ),
    new THREE.Vector3(0, -1, 0),
    0,
    (box.max.y - box.min.y) + 4
  );
  const hits=startRay.intersectObjects(S.collisionMeshes,true);
  
  if (hits.length > 0) {
    // Suche unter ALLEN nach-oben zeigenden Treffern den NIEDRIGSTEN.
    // Wichtig bei hohen/offenen Gebäuden (z.B. Fabrikhallen): der Strahl
    // trifft von oben kommend oft zuerst einen Dachbalken (der hat auch
    // eine nach oben zeigende Fläche!), bevor er den echten Boden
    // erreicht. Nimmt man einfach den ERSTEN Treffer, landet man auf dem
    // Balken statt auf dem Boden. Der niedrigste Treffer mit nach-oben
    // zeigender Normale ist fast immer der tatsächliche Fußboden.
    const floorCandidates = hits.filter(h => h.face && h.face.normal && h.face.normal.y > 0.5);
    if (floorCandidates.length > 0) {
      const lowestHit = floorCandidates.reduce((a, b) => a.point.y < b.point.y ? a : b);
      S.lastFloorY = lowestHit.point.y;
    } else {
      // Fallback: keine nach-oben zeigende Fläche gefunden
      S.lastFloorY = box.min.y;
    }
  } else {
    S.lastFloorY = box.min.y;
  }
  
  // Kamera auf Bodenhöhe + Augenhöhe setzen
  controls.getObject().position.set(spawnX, S.lastFloorY + S.EYE_HEIGHT, spawnZ);
  roomSpawnCenter.set(spawnX, 0, spawnZ);
  // GLB mit Kamera: immer diese Kamera. Sonst Ansicht von außen, außer startView 'origin'.
  if (S.pendingStartView !== 'origin' || (isGlb && findFileCamera(model))) applyStartCamera(model, box, gltf);

  overlayTitle.textContent = displayName || filename.split('/').pop().replace(/\.glb$/i,'');
  loaderEl.classList.add('hidden');
  overlayEl.classList.remove('hidden');
  if (!S.animRunning){ S.animRunning=true; H.animate(); }
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { setupModel });
