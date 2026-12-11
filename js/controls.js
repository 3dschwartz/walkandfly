// controls.js - PointerLockControls, Spieler-/Modellzustand, Start-Variablen

import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { S, H } from './shared.js';
import { camera, renderer } from './scene.js';
import { ambientLight, dirLight } from './lights.js';

// ── PointerLockControls (Desktop) ────────────────────────────────
export const controls = new PointerLockControls(camera, document.body);

// HINWEIS: kein scene.add(controls.getObject()) hier - das würde die
// Kamera aus dem vrDolly wieder direkt in die scene umhängen und den
// VR-Fix oben zunichtemachen. controls.getObject() ist ohnehin nur
// die Kamera selbst, die bereits über vrDolly.add(camera) korrekt
// in der Szene hängt.

S.EYE_HEIGHT = 1.20;

S.lastFloorY = 0;

export let roomSpawnCenter = new THREE.Vector3();
 // Raummitte, für VR-Dolly-Spawn (siehe sessionstart oben)
S.collisionMeshes = [];

S.currentModel = null;

S.mixer = null;
 // THREE.AnimationMixer für eingebettete GLB-Animationen (siehe setupModel)
S.animRunning = false;

S.touchActive = false;

export const playing = () => S.uiMode ? S.touchActive : controls.isLocked;
   // läuft gerade die Navigation?

// Startwerte anwenden
renderer.toneMappingExposure = 1.5;

ambientLight.intensity = 1.5;

dirLight.intensity = 1.2;

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { roomSpawnCenter });
