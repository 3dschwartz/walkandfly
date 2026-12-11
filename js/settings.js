// settings.js - Regler im Einstellungs-Overlay

import * as THREE from 'three';
import { S, H } from './shared.js';
import { bSlider, bVal, bgColor, hSlider, hVal, iblStrVal, iblStrength, lightSlider, lightVal, speedSlider } from './dom.js';
import { renderer, scene } from './scene.js';
import { ambientLight, applyLightStrength, dirLight, sunLight } from './lights.js';
import { controls } from './controls.js';

// ═══════════════════════════════════════════════════════════════════

// ── Regler ───────────────────────────────────────────────────────
bSlider.addEventListener('input', () => {
  const v = parseFloat(bSlider.value);
  bVal.textContent = v.toFixed(1);
  renderer.toneMappingExposure = v * 0.5;
  ambientLight.intensity = v * 0.5;
  dirLight.intensity = v * 0.4;
  sunLight.intensity = v * 0.8;
});

iblStrength.addEventListener('input', () => {
  const v = parseFloat(iblStrength.value);
  iblStrVal.textContent = v.toFixed(1);
  scene.environmentIntensity = v;
});

hSlider.addEventListener('input', () => {
  const v = parseFloat(hSlider.value);
  S.EYE_HEIGHT = v;
  hVal.textContent = v.toFixed(2) + ' m';
  controls.getObject().position.y = S.lastFloorY + S.EYE_HEIGHT;
});

lightSlider.addEventListener('input', () => {
  S.lightMultiplier = Math.pow(10, parseFloat(lightSlider.value));
  lightVal.textContent = S.lightMultiplier.toFixed(2) + 'x';
  applyLightStrength();
});

speedSlider.addEventListener('input', () => {
  H.setSpeedUi(parseFloat(speedSlider.value));
});

bgColor.addEventListener('input', () => {
  S.currentBgColor = new THREE.Color(bgColor.value);
  scene.background = S.currentBgColor;
});
