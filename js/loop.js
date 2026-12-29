// loop.js - Render-Loop, FPS-Anzeige, Resize

import * as THREE from 'three';
import { S, H } from './shared.js';
import { fpsEl } from './dom.js';
import { camera, layoutViewport, renderer, scene } from './scene.js';
import { updateVRMovement } from './vr.js';
import { applyLensShift } from './touch-ui.js';
import { takeScreenshot } from './tools.js';
import { updateMovement } from './movement.js';
import { updateOrbit } from './orbit.js';
import { updateWaypoints } from './waypoints.js';
import { updateCamLight } from './camlight.js';

// ── Render-Loop (WebXR-kompatibel) ───────────────────────────────
const clock=new THREE.Clock();

// ── FPS-Anzeige: Mittelwert über je 0,5 Sekunden ─────────────────
let fpsFrames = 0, fpsLast = performance.now();

function updateFps() {
  fpsFrames++;
  const now = performance.now();
  if (now - fpsLast >= 500) {
    fpsEl.textContent = Math.round(fpsFrames * 1000 / (now - fpsLast)) + ' FPS';
    fpsFrames = 0; fpsLast = now;
  }
}

function animate(){
  renderer.setAnimationLoop(() => {
    const delta = clock.getDelta();
    
    if (S.mixer) S.mixer.update(delta);
    updateFps();
    
    if (renderer.xr.isPresenting) {
      updateVRMovement(delta);
    } else {
      updateMovement(delta);
      updateOrbit(delta);
      updateWaypoints(delta);
    }
    
    updateCamLight();   // Kameralicht folgt der Kamera
    renderer.render(scene, camera);
    if (S.screenshotRequested) { S.screenshotRequested = false; takeScreenshot(); }
  });
}


// ── Resize ───────────────────────────────────────────────────────
window.addEventListener('resize',()=>{ layoutViewport(); applyLensShift(); });

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { animate });
