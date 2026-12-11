// vr.js - VR-Teleport und Controller-Steuerung (Quest)

import * as THREE from 'three';
import { S } from './shared.js';
import { camera, renderer, scene, vrDolly } from './scene.js';
import { updateDebugHUD } from './vr-debug.js';

// ═══════════════════════════════════════════════════════════════════
// ═══ VR-TELEPORT-STEUERUNG (Comfort Locomotion) ══════════════════════
// Statt kontinuierlicher Bewegung (verursacht bei vielen Leuten
// Motion Sickness, da sich der Körper bewegt fühlt, aber der Innenohr-
// Gleichgewichtssinn keine Bewegung meldet) wird jetzt teleportiert:
// Trigger halten -> Strahl + Bodenmarker erscheinen, Trigger loslassen
// -> sofortiger Sprung an die Zielposition. Dazu kommt Snap-Turn
// (Drehen in festen 30°-Schritten statt sanft) - kontinuierliches
// Drehen ist ein zweiter Hauptauslöser für Übelkeit in VR.
// ═══════════════════════════════════════════════════════════════════
const controller0 = renderer.xr.getController(0);

const controller1 = renderer.xr.getController(1);

vrDolly.add(controller0);

vrDolly.add(controller1);


const teleportRayGeometry = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)
]);

const teleportRayMaterial = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 1.0 });

function makeTeleportRay() {
  const line = new THREE.Line(teleportRayGeometry, teleportRayMaterial);
  line.visible = false;
  return line;
}

const teleportRay0 = makeTeleportRay();
 controller0.add(teleportRay0);

const teleportRay1 = makeTeleportRay();
 controller1.add(teleportRay1);


const teleportMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.18, 0.26, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false })
);

teleportMarker.renderOrder = 998;

teleportMarker.visible = false;

scene.add(teleportMarker);
 // in Weltkoordinaten, da das Ziel ein absoluter Punkt im Raum ist

let activeTeleportController = null;

let teleportTargetValid = false;

const teleportTarget = new THREE.Vector3();

const tpRaycaster = new THREE.Raycaster();

tpRaycaster.firstHitOnly = true;

const tpOrigin = new THREE.Vector3(), tpDir = new THREE.Vector3(), tpQuat = new THREE.Quaternion();

S.TELEPORT_MAX_DIST = 15;
 // wird beim Laden je nach Modellgröße angepasst (siehe setupModel)

function onTeleportSelectStart(event) { activeTeleportController = event.target; }

function onTeleportSelectEnd() {
  if (teleportTargetValid) {
    // Höhen-Offset aus der Augenhöhen-Kalibrierung (siehe updateVRMovement)
    // beibehalten, sonst würde jeder Teleport zurück auf reine Bodenhöhe
    // springen und die Voreinstellung wieder verlieren.
    const heightOffset = vrDolly.position.y - S.lastFloorY;
    vrDolly.position.x = teleportTarget.x;
    vrDolly.position.z = teleportTarget.z;
    vrDolly.position.y = teleportTarget.y + heightOffset;
    S.lastFloorY = teleportTarget.y;
  }
  activeTeleportController = null;
  teleportTargetValid = false;
  teleportRay0.visible = false;
  teleportRay1.visible = false;
  teleportMarker.visible = false;
}

controller0.addEventListener('selectstart', onTeleportSelectStart);

controller0.addEventListener('selectend', onTeleportSelectEnd);

controller1.addEventListener('selectstart', onTeleportSelectStart);

controller1.addEventListener('selectend', onTeleportSelectEnd);


// Grip-Taste (squeeze) an einem der Controller beendet die VR-Session.
// Wichtig: Der normale "EXIT VR"-Button von three.js sitzt im 2D-Overlay
// der Seite - den sieht man mit aufgesetzter Brille aber gar nicht mehr,
// da im Headset nur die 3D-Szene gerendert wird. Ohne diese Grip-Bindung
// gäbe es also von INNERHALB der VR-Erfahrung keine Möglichkeit, VR
// wieder zu verlassen (nur über das Systemmenü der Brille selbst).
function exitVR() {
  const session = renderer.xr.getSession();
  if (session) session.end();
}

controller0.addEventListener('squeezestart', exitVR);

controller1.addEventListener('squeezestart', exitVR);


function updateTeleportAim() {
  teleportRay0.visible = false;
  teleportRay1.visible = false;
  teleportMarker.visible = false;
  teleportTargetValid = false;
  if (!activeTeleportController || S.collisionMeshes.length === 0) return;

  const controller = activeTeleportController;
  const rayLine = controller === controller0 ? teleportRay0 : teleportRay1;

  controller.getWorldPosition(tpOrigin);
  controller.getWorldQuaternion(tpQuat);
  tpDir.set(0, 0, -1).applyQuaternion(tpQuat).normalize();

  tpRaycaster.set(tpOrigin, tpDir);
  tpRaycaster.far = S.TELEPORT_MAX_DIST;
  const hits = tpRaycaster.intersectObjects(S.collisionMeshes, true);
  // In VR gibt es nur Teleport als Fortbewegung - deshalb wird hier
  // (anders als beim Gehen/Fliegen per WASD am Desktop) direkt jede
  // getroffene Fläche als gültiges Ziel akzeptiert, nicht nur der Boden.
  // So kommt man auch ohne separaten "Flugmodus" an erhöhte Punkte wie
  // Dach, Balkon oder Zwischenebene.
  const floorHit = hits[0];

  rayLine.scale.z = floorHit ? floorHit.distance : S.TELEPORT_MAX_DIST;
  rayLine.visible = true;

  if (floorHit) {
    teleportTarget.set(floorHit.point.x, floorHit.point.y, floorHit.point.z);
    teleportMarker.position.set(floorHit.point.x, floorHit.point.y + 0.01, floorHit.point.z);
    teleportMarker.visible = true;
    teleportTargetValid = true;
  }
}

// ═══════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════
// ═══ VR-CONTROLLER-STEUERUNG (Quest-Style) ═══════════════════════
// ═══════════════════════════════════════════════════════════════════
const VR_MOVE_SPEED = 3.5;

const VR_TURN_SPEED = 2.0;


const VR_SNAP_TURN_DEG = 30;

let snapTurnReady = true;
 // verhindert, dass ein gehaltener Stick pro Frame weiterdreht

export function updateVRMovement(delta) {
  const session = renderer.xr.getSession();
  const hudLines = [];
  if (!session) { updateDebugHUD(['Keine XR-Session aktiv']); return; }

  // In VR wird die Kamera IMMER auf eine feste Höhe von 1,6m kalibriert
  // (unabhängig von der Augenhöhen-Voreinstellung, die nur für den
  // Desktop-/Touch-Modus gilt). camera.position.y ist zu diesem
  // Zeitpunkt bereits die ECHTE, vom Headset getrackte Höhe über dem
  // Dolly-Boden - die reale Körpergröße des Trägers. Die Differenz zu
  // 1,6m wird als Offset auf den Dolly gelegt, danach bleibt normales
  // Kopf-Tracking (Ducken, Strecken) relativ zu diesem Ausgangspunkt
  // erhalten.
  const VR_FIXED_EYE_HEIGHT = 1.6;
  if (S.needsVRHeightCalibration && camera.position.y > 0.01) {
    const offset = VR_FIXED_EYE_HEIGHT - camera.position.y;
    vrDolly.position.y = S.lastFloorY + offset;
    S.needsVRHeightCalibration = false;
  }

  let turnX = 0;

  hudLines.push('Session aktiv | Inputs: ' + session.inputSources.length);

  for (const src of session.inputSources) {
    if (!src.gamepad) { hudLines.push('(kein Gamepad an Input-Quelle)'); continue; }

    const gp = src.gamepad;
    const axes = gp.axes || [];
    // Achsen-Layout ist je nach Controller/Browser unterschiedlich.
    // Meist axes[0,1] = Touchpad (ungenutzt, bleibt 0), axes[2,3] = Thumbstick.
    // Statt starr auf Index 2/3 zu vertrauen: das Achsenpaar mit der
    // größten Auslenkung nehmen (funktioniert für 2- UND 4-Achsen-Layouts).
    let sx = 0, sy = 0;
    if (axes.length >= 4) {
      const magA = Math.abs(axes[0]) + Math.abs(axes[1]);
      const magB = Math.abs(axes[2]) + Math.abs(axes[3]);
      if (magB >= magA) { sx = axes[2]; sy = axes[3]; }
      else { sx = axes[0]; sy = axes[1]; }
    } else if (axes.length >= 2) {
      sx = axes[0]; sy = axes[1];
    }

    const hand = src.handedness || '?';
    hudLines.push(hand + ' axes[' + axes.length + ']: ' +
      axes.map(a => a.toFixed(2)).join(', '));

    // Bewegung läuft jetzt über Teleport (Trigger), nicht mehr über den
    // linken Stick. Der rechte Stick wird nur noch fürs Snap-Turn benutzt.
    if (hand === 'right' || (hand === '?' && session.inputSources[1] === src)) {
      turnX = sx;
    }
  }

  // Snap-Turn: Stick über Schwelle auslenken -> einmalig fester Sprung um
  // VR_SNAP_TURN_DEG. Erst wenn der Stick wieder in die Mitte zurückkehrt,
  // ist die nächste Drehung "scharf". Das vermeidet die Übelkeit von
  // kontinuierlicher Rotation komplett.
  if (Math.abs(turnX) > 0.6) {
    if (snapTurnReady) {
      vrDolly.rotation.y -= Math.sign(turnX) * THREE.MathUtils.degToRad(VR_SNAP_TURN_DEG);
      snapTurnReady = false;
    }
  } else {
    snapTurnReady = true;
  }

  updateTeleportAim();

  hudLines.push('turnX: ' + turnX.toFixed(2) + '  Teleport-Ziel: ' + (teleportTargetValid ? 'ja' : 'nein'));
  updateDebugHUD(hudLines);
}
