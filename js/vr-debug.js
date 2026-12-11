// vr-debug.js - VR-Debug-HUD

import * as THREE from 'three';
import { H } from './shared.js';
import { camera } from './scene.js';

// ── VR-Debug-HUD (nur im Headset sichtbar, folgt dem Blick) ───────
// Da man in VR keine Browser-Konsole sehen kann, wird hier eine kleine
// Textanzeige direkt vor die Kamera gehängt. Zeigt Session-Status,
// erkannte Controller und deren Rohachsenwerte in Echtzeit.
const debugCanvas = document.createElement('canvas');

debugCanvas.width = 640;
 debugCanvas.height = 320;

const debugCtx = debugCanvas.getContext('2d');

const debugTexture = new THREE.CanvasTexture(debugCanvas);

const debugSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: debugTexture, transparent: true, depthTest: false, depthWrite: false
}));

debugSprite.scale.set(0.7, 0.35, 1);

debugSprite.position.set(0, -0.25, -0.8);
 // leicht unterhalb der Blickachse, 0.8m vor dem Kopf
debugSprite.renderOrder = 999;

debugSprite.visible = false;

camera.add(debugSprite);


let vrDebugEnabled = false;
 // auf false setzen, um das HUD wieder auszublenden
export function updateDebugHUD(lines) {
  if (!vrDebugEnabled) { debugSprite.visible = false; return; }
  debugSprite.visible = true;
  debugCtx.clearRect(0, 0, debugCanvas.width, debugCanvas.height);
  debugCtx.fillStyle = 'rgba(10,10,10,0.75)';
  debugCtx.fillRect(0, 0, debugCanvas.width, debugCanvas.height);
  debugCtx.fillStyle = '#c8b89a';
  debugCtx.font = '22px monospace';
  lines.forEach((line, i) => debugCtx.fillText(line, 16, 32 + i * 28));
  debugTexture.needsUpdate = true;
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { debugSprite });
