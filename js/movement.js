// movement.js - Kollision, Boden, Bewegung, Auto-Travel

import * as THREE from 'three';
import { S, H } from './shared.js';
import { camera } from './scene.js';
import { controls, playing } from './controls.js';
import { keys } from './keyboard.js';
import { adjustLensShiftByKeys, fwdBar, strafeBar } from './touch-ui.js';
import { adjustSpeedByKeys } from './tools.js';
import { updateLevel } from './look.js';

// ── Kollision ────────────────────────────────────────────────────
const wallRay=new THREE.Raycaster(), floorRay=new THREE.Raycaster();

const DOWN=new THREE.Vector3(0,-1,0);

const WALL_MARGIN=0.35;

const BASE_MOVE_SPEED=3.5;

S.speedMultiplier = 1.0;

S.MOVE_SPEED = BASE_MOVE_SPEED;

S.FLOOR_SEARCH = 5.0;
 // wird beim Laden je nach Gebäudehöhe angepasst (siehe setupModel)

function isBlocked(origin,dir){ wallRay.set(origin,dir); wallRay.far=WALL_MARGIN; return wallRay.intersectObjects(S.collisionMeshes,true).length>0; }


// ── Kollision mit "Sweep" (auch bei hoher Geschwindigkeit sicher) ──────
// Statt nur kurz vor der Kamera zu prüfen, reicht der Strahl über den
// GESAMTEN Weg dieses Frames (+ Körperradius). Dadurch kann die Kamera
// auch bei 12x nicht mehr durch Wände springen. Mehrere Strahlen (Mitte
// + links/rechts versetzt) bilden die Körperbreite nach. Mit 0.2 m
// Radius (22 cm breit, wie ein Fußball) passt man auch durch sehr enge Öffnungen.
const PLAYER_RADIUS = 0.11;
   // horizontaler Körperradius: Fußball-Durchmesser ca. 22 cm
const VERT_CLEARANCE = 0.3;
   // Mindestabstand zu Boden/Decke
const sweepRay = new THREE.Raycaster();

sweepRay.firstHitOnly = true;

const swOrigin = new THREE.Vector3();

const swSide   = new THREE.Vector3();


// Liefert, wie weit man sich von 'pos' entlang 'dir' (Achsrichtung) bewegen
// darf, maximal 'dist'. 'clearance' ist der einzuhaltende Abstand zur Fläche.
function sweepAllowed(pos, dir, dist, clearance, vertical) {
  if (!S.collisionEnabled || dist <= 0 || S.collisionMeshes.length === 0) return dist;
  const reach = dist + clearance;
  const offsets = vertical
    ? [[0,0],[PLAYER_RADIUS,0],[-PLAYER_RADIUS,0],[0,PLAYER_RADIUS],[0,-PLAYER_RADIUS]]
    : [[0,0],[PLAYER_RADIUS,0],[-PLAYER_RADIUS,0]];
  if (!vertical) swSide.set(-dir.z, 0, dir.x);   // seitlich zur Bewegungsrichtung
  let nearest = Infinity;
  for (const [a,b] of offsets) {
    if (vertical) swOrigin.set(pos.x + a, pos.y, pos.z + b);
    else          swOrigin.copy(pos).addScaledVector(swSide, a);
    sweepRay.set(swOrigin, dir);
    sweepRay.near = 0; sweepRay.far = reach;
    const hits = sweepRay.intersectObjects(S.collisionMeshes, true);
    if (hits.length && hits[0].distance < nearest) nearest = hits[0].distance;
  }
  if (nearest === Infinity) return dist;
  return Math.max(0, Math.min(dist, nearest - clearance));
}


function groundHeight(pos){
  floorRay.set(new THREE.Vector3(pos.x,pos.y-0.05,pos.z),DOWN); floorRay.far=S.FLOOR_SEARCH;
  const hits=floorRay.intersectObjects(S.collisionMeshes,true);
  if(hits.length>0){
    S.lastFloorY=(pos.y-0.05)-hits[0].distance;
    const targetY = S.lastFloorY + S.EYE_HEIGHT;
    const diff = targetY - pos.y;
    if (Math.abs(diff) < 0.002) return pos.y;
    if (Math.abs(diff) > 1.0) return pos.y + diff * 0.5;
    return pos.y + diff * 0.15;
  }
  return pos.y;
}


// Wie groundHeight(), aber für den VR-Dolly: der sitzt selbst auf
// Bodenhöhe (nicht auf Augenhöhe wie die Desktop-Kamera), da die
// tatsächliche Augenhöhe schon über das Headset-Tracking dazukommt.
// Deshalb wird hier von oberhalb (ungefähre Kopfhöhe) nach unten
// gestrahlt und als Ziel direkt die Bodenhöhe verwendet (ohne +EYE_HEIGHT).
function vrGroundHeight(pos){
  floorRay.set(new THREE.Vector3(pos.x, pos.y+S.EYE_HEIGHT-0.05, pos.z),DOWN); floorRay.far=S.FLOOR_SEARCH;
  const hits=floorRay.intersectObjects(S.collisionMeshes,true);
  if(hits.length>0){
    const floorY=(pos.y+S.EYE_HEIGHT-0.05)-hits[0].distance;
    S.lastFloorY=floorY;
    const diff = floorY - pos.y;
    if (Math.abs(diff) < 0.002) return pos.y;
    if (Math.abs(diff) > 1.0) return pos.y + diff * 0.5;
    return pos.y + diff * 0.15;
  }
  return pos.y;
}


// ── Bewegungs-Update ─────────────────────────────────────────────
const tmpVec=new THREE.Vector3(), moveDir=new THREE.Vector3();


// ── Horizontale Bewegung mit "Collide & Slide" ───────────────────
// Strahlen laufen in der TATSÄCHLICHEN Bewegungsrichtung (Mitte + links/
// rechts versetzt = Körperbreite). Mit der Flächennormale wird der Abstand
// zur Wand exakt auf PLAYER_RADIUS gehalten und der Rest der Bewegung an
// der Wand entlanggeleitet. Dadurch funktionieren auch schräge Türen und
// Ecken, und im freien Raum sind es nur 3 Strahlen pro Frame.
const csMoveTmp = new THREE.Vector3();

const csDir = new THREE.Vector3(), csSide = new THREE.Vector3(), csRem = new THREE.Vector3();

const csOrg = new THREE.Vector3(), csN = new THREE.Vector3(), csBest = new THREE.Vector3();

const CS_OFFSETS = [0, PLAYER_RADIUS, -PLAYER_RADIUS];

function moveHorizontal(pos, move) {
  csRem.copy(move); csRem.y = 0;
  for (let iter = 0; iter < 3; iter++) {
    const dist = csRem.length();
    if (dist < 1e-6) return;
    csDir.copy(csRem).divideScalar(dist);
    if (!S.collisionEnabled || S.collisionMeshes.length === 0) { pos.addScaledVector(csDir, dist); return; }
    csSide.set(-csDir.z, 0, csDir.x);
    let allowedMin = dist, hitFound = false;
    for (const off of CS_OFFSETS) {
      csOrg.copy(pos).addScaledVector(csSide, off);
      sweepRay.set(csOrg, csDir);
      sweepRay.near = 0; sweepRay.far = dist + PLAYER_RADIUS * 4;
      const hits = sweepRay.intersectObjects(S.collisionMeshes, true);
      if (!hits.length) continue;
      const h = hits[0];
      // Normale in Weltkoordinaten, nur horizontal, der Bewegung zugewandt
      csN.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      csN.y = 0;
      if (csN.lengthSq() < 1e-6) csN.copy(csDir).negate(); else csN.normalize();
      if (csN.dot(csDir) > 0) csN.negate();
      const facing = Math.max(0.25, -csN.dot(csDir));
      const allowed = Math.max(0, Math.min(dist, h.distance - PLAYER_RADIUS / facing));
      if (allowed < allowedMin) { allowedMin = allowed; csBest.copy(csN); hitFound = true; }
    }
    pos.addScaledVector(csDir, allowedMin);
    if (!hitFound) return;
    // Rest der Bewegung an der Wand entlang
    csRem.copy(csDir).multiplyScalar(dist - allowedMin);
    csRem.addScaledVector(csBest, -csRem.dot(csBest));
  }
}


// ── Doppelklick / Doppel-Tipp: automatisch zum Punkt fahren ───────
// Desktop: Ziel ist der Punkt unter dem Fadenkreuz (Bildmitte), da die Maus
// im Spiel gesperrt ist. Mobile: der doppelt angetippte Bildschirmpunkt.
// Im Walk-Modus fährt man am Boden hin, im Fly-Modus in 3D. Die Fahrt
// berücksichtigt die Kollision und bricht bei jeder manuellen Eingabe ab.
S.autoTravel = null;

const atRay = new THREE.Raycaster();

atRay.firstHitOnly = true;

const AT_STOP_WALK = 0.4;
   // Abstand vor dem Zielpunkt (Walk, horizontal)
const AT_STOP_FLY  = 0.8;
   // Abstand vor dem Zielpunkt (Fly, 3D)
function startTravelTo(ndcX, ndcY) {
  if (S.collisionMeshes.length === 0 || S.orbitActive || S.wpPlaying) return;
  atRay.setFromCamera({ x: ndcX, y: ndcY }, camera);
  atRay.near = 0; atRay.far = 1e5;
  const hits = atRay.intersectObjects(S.collisionMeshes, true);
  if (!hits.length) return;
  const p = hits[0].point;
  const o = controls.getObject().position;
  if (S.flightMode) {
    const d = p.clone().sub(o);
    const len = d.length();
    if (len < AT_STOP_FLY + 0.3) return;
    S.autoTravel = { target: p.clone().addScaledVector(d.divideScalar(len), -AT_STOP_FLY), fly: true, stuck: 0 };
  } else {
    const d = new THREE.Vector3(p.x - o.x, 0, p.z - o.z);
    const len = d.length();
    if (len < AT_STOP_WALK + 0.3) return;
    S.autoTravel = { target: new THREE.Vector3(p.x, 0, p.z).addScaledVector(d.divideScalar(len), -AT_STOP_WALK), fly: false, stuck: 0 };
  }
}

function hasManualInput() {
  return keys.w || keys.a || keys.s || keys.d || keys.up || keys.down ||
         Math.abs(fwdBar.v) > 0.1 || Math.abs(strafeBar.v) > 0.1;
}

const atBefore = new THREE.Vector3();

function runAutoTravel(delta, pivot) {
  const t = S.autoTravel;
  const dt = Math.min(delta, 0.1);
  const dx = t.target.x - pivot.position.x;
  const dz = t.target.z - pivot.position.z;
  const dy = t.fly ? t.target.y - pivot.position.y : 0;
  const dist = Math.hypot(dx, dz, dy);
  if (dist < 0.15) { S.autoTravel = null; return; }
  const speed = Math.min(S.MOVE_SPEED, Math.max(1.5, dist * 2));   // sanftes Abbremsen am Ziel
  const step = Math.min(dist, speed * dt);
  atBefore.copy(pivot.position);
  const hMove = csMoveTmp.set(dx / dist * step, 0, dz / dist * step);
  if (hMove.lengthSq() > 1e-12) moveHorizontal(pivot.position, hMove);
  if (t.fly) {
    const vy = dy / dist * step;
    if (Math.abs(vy) > 1e-6) {
      const vDir = new THREE.Vector3(0, Math.sign(vy), 0);
      pivot.position.y += vDir.y * sweepAllowed(pivot.position, vDir, Math.abs(vy), VERT_CLEARANCE, true);
    }
  } else if (S.collisionMeshes.length > 0) {
    pivot.position.y = groundHeight(pivot.position);
  }
  const moved = Math.hypot(pivot.position.x - atBefore.x, pivot.position.z - atBefore.z) +
                (t.fly ? Math.abs(pivot.position.y - atBefore.y) : 0);
  if (moved < step * 0.25) { t.stuck += dt; if (t.stuck > 0.4) S.autoTravel = null; }   // steckt fest -> abbrechen
  else t.stuck = 0;
}


export function updateMovement(delta){
  updateLevel(delta);
  if (playing()) { adjustSpeedByKeys(delta); adjustLensShiftByKeys(delta); }
  if (S.orbitActive || S.wpPlaying) { S.autoTravel = null; return; }   // Orbit: Position wird von orbit.js geführt
  const pivot=controls.getObject();
  const speed=S.MOVE_SPEED*delta;
  camera.getWorldDirection(tmpVec); tmpVec.y=0; tmpVec.normalize();
  const right=new THREE.Vector3().crossVectors(tmpVec,camera.up).normalize();
  moveDir.set(0,0,0);

  if (!playing()) return;
  // Tastatur (WASD) und Bildschirm-Joystick wirken zusammen; der Joystick ist analog
  if(keys.w) moveDir.addScaledVector(tmpVec, 1);
  if(keys.s) moveDir.addScaledVector(tmpVec,-1);
  if(keys.a) moveDir.addScaledVector(right, -1);
  if(keys.d) moveDir.addScaledVector(right,  1);
  if (Math.abs(fwdBar.v)    > 0.1) moveDir.addScaledVector(tmpVec, -fwdBar.v);
  if (Math.abs(strafeBar.v) > 0.1) moveDir.addScaledVector(right,   strafeBar.v);
  if (S.autoTravel) {
    if (hasManualInput()) S.autoTravel = null;           // jede Eingabe übernimmt sofort wieder
    else { runAutoTravel(delta, pivot); return; }
  }
  const len = moveDir.length();
  if (len > 1) moveDir.divideScalar(len);

  // Horizontal: Collide & Slide über den ganzen Weg dieses Frames
  const dt = Math.min(delta, 0.1);   // Frame-Spitzen (z.B. Tab-Wechsel) begrenzen
  const hMove = csMoveTmp.set(moveDir.x * S.MOVE_SPEED * dt, 0, moveDir.z * S.MOVE_SPEED * dt);
  const moved = hMove.lengthSq() > 1e-12;
  if (moved) moveHorizontal(pivot.position, hMove);

  if (S.flightMode) {
    // Flying: freie Höhe (Space hoch / Alt runter bzw. Touch-Pfeile), mit Sweep
    let vertical = 0;
    if (keys.up)   vertical += 1;
    if (keys.down) vertical -= 1;
    if (vertical !== 0) {
      const vDir = new THREE.Vector3(0, vertical, 0);
      const a = sweepAllowed(pivot.position, vDir, S.MOVE_SPEED * dt, VERT_CLEARANCE, true);
      pivot.position.y += vertical * a;
    }
  } else {
    // Walking: Höhe folgt dem Boden (so kann man Treppen hochlaufen).
    // Nach dem Umschalten von Flying noch ein paar Frames nachführen ("Landen").
    if (S.collisionMeshes.length > 0 && (moved || S.groundSettle > 0)) {
      pivot.position.y = groundHeight(pivot.position);
      if (S.groundSettle > 0) S.groundSettle--;
    }
  }
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { BASE_MOVE_SPEED, startTravelTo });
