// lights.js - Beleuchtung, Sonne (STL), Lichter aus der GLB, IBL

import * as THREE from 'three';
import { S, H } from './shared.js';
import { isTouch, lightSlider, lightVal, sunBar, sunBarKnob, sunBarLabel, sunBtn, sunSlider, sunToggle, sunValue } from './dom.js';
import { t } from './i18n.js';
import { renderer, scene } from './scene.js';

// ── Beleuchtung ──────────────────────────────────────────────────
export const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);

scene.add(ambientLight);

export const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);

dirLight.position.set(3, 6, 3);

dirLight.castShadow = true;

dirLight.shadow.mapSize.set(1024, 1024);

dirLight.shadow.camera.near = 0.1;
 dirLight.shadow.camera.far = 20;

dirLight.shadow.camera.left = dirLight.shadow.camera.bottom = -8;

dirLight.shadow.camera.right = dirLight.shadow.camera.top = 8;

scene.add(dirLight);


// ── Sonnenlicht für STL-Dateien ──────────────────────────────────
// STL hat keine Lichter. Die Sonne ist ein Richtungslicht mit fester Höhe
// von 35° über dem Horizont und Schatten. Einstellbar ist nur der Winkel
// um die senkrechte Achse (in Blender: Z), um den Lichteinfall am Gebäude
// auszurichten. 0° = Licht kommt aus der Blender-+X-Richtung, die Drehung
// zählt wie in Blender (gegen den Uhrzeigersinn von oben). Nur bei STL
// verfügbar, standardmäßig aus.
const SUN_ELEVATION_DEG = 35;

export const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.4);

sunLight.visible = false;

sunLight.castShadow = true;

sunLight.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);

sunLight.shadow.bias = -0.0005;

sunLight.shadow.normalBias = 0.03;

scene.add(sunLight);

scene.add(sunLight.target);

S.sunAvailable = false;
   // nur wenn eine STL-Datei geladen ist
S.sunEnabled = false;

let sunAzimuth = 0;
         // Grad
function updateSunTransform() {
  if (!S.currentModel) return;
  S.currentModel.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(S.currentModel);
  const center = box.getCenter(new THREE.Vector3());
  const diag = Math.max(1, box.getSize(new THREE.Vector3()).length());
  const el = SUN_ELEVATION_DEG * Math.PI / 180, az = sunAzimuth * Math.PI / 180;
  const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));
  sunLight.position.copy(center).addScaledVector(dir, diag * 0.6);
  sunLight.target.position.copy(center);
  const r = diag * 0.6, cam = sunLight.shadow.camera;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
  cam.near = 0.1; cam.far = diag * 1.3;
  cam.updateProjectionMatrix();
  sunLight.target.updateMatrixWorld(true);
  sunLight.updateMatrixWorld(true);
}

export function applySun() {
  const on = S.sunAvailable && S.sunEnabled;
  sunLight.visible = on;
  // Standard-Rückfalllicht aus, solange die Sonne an ist
  dirLight.visible = on ? false : (modelLights.length === 0 && FALLBACK_LIGHTS);
  if (on) updateSunTransform();
  renderer.shadowMap.needsUpdate = true;   // Schatten neu berechnen (bei statischer Szene sonst nur einmal)
}

export function updateSunUI() {
  const on = S.sunAvailable && S.sunEnabled;
  sunToggle.disabled = !S.sunAvailable;
  sunSlider.disabled = !on;
  sunToggle.textContent = on ? t('on') : t('off');
  sunToggle.classList.toggle('off', !on);
  sunSlider.value = sunAzimuth;
  sunValue.textContent = S.sunAvailable ? sunAzimuth + '°' : t('sun.na');
  const showTop = S.uiMode && S.touchActive && S.sunAvailable;      // Bildschirm-Layer, oben links
  sunBtn.style.display = showTop ? 'block' : 'none';
  sunBtn.textContent = S.sunEnabled ? t('sun.on') : t('sun.off');
  sunBtn.classList.toggle('active', S.sunEnabled);
  const barOn = showTop && S.sunEnabled;
  sunBar.style.display = barOn ? 'block' : 'none';
  if (barOn) { sunBarLabel.textContent = t('sun.label', sunAzimuth); H.placeBarKnob(sunBar, sunBarKnob, sunAzimuth / 359); }
  H.updateCamLightUI?.();   // Kameralicht (camlight.js) mit auffrischen
}

function setSunEnabled(on) { S.sunEnabled = on; applySun(); updateSunUI(); }

export function setSunAzimuth(deg) { sunAzimuth = Math.max(0, Math.min(359, Math.round(deg))); if (S.sunAvailable && S.sunEnabled) updateSunTransform(); renderer.shadowMap.needsUpdate = true; updateSunUI(); }

sunToggle.addEventListener('click', () => setSunEnabled(!S.sunEnabled));

sunBtn.addEventListener('click', () => setSunEnabled(!S.sunEnabled));

sunSlider.addEventListener('input', () => setSunAzimuth(parseFloat(sunSlider.value)));


// ── Lichter aus der GLB-Datei ────────────────────────────────────
// GLTFLoader legt Lichter aus der Datei (KHR_lights_punctual: Punkt-,
// Spot-, Sonnenlicht, z.B. aus Blender) automatisch in der Szene an.
// Enthält die GLB Lichter, werden NUR diese benutzt und die eingebauten
// Standardlichter (ambientLight/dirLight) abgeschaltet. Enthält sie
// keine, bleiben die Standardlichter als Rückfall aktiv, damit die
// Szene nicht schwarz wird. Der Light-Strength-Regler ist ein
// Multiplikator (logarithmisch, 0.01x - 100x) auf die Original-Stärke.
const FALLBACK_LIGHTS = true;
   // false = auch ohne Lichter in der GLB KEINE Standardlichter
export let modelLights = [];

S.lightMultiplier = 1.0;

export function applyLightStrength() {
  for (const l of modelLights) l.intensity = l.userData.baseIntensity * S.lightMultiplier;
}

export function setLightMultiplier(m) {
  S.lightMultiplier = m;
  lightSlider.value = Math.log10(m);
  lightVal.textContent = m.toFixed(2) + 'x';
  applyLightStrength();
}

const MAX_SHADOW_LIGHTS = 6;
   // Schatten sind teuer (Punktlichter rendern 6x) - mehr Lichter bekommen keinen Schatten
function setupLightShadow(l, center, diag, mapSize) {
  l.castShadow = true;
  const sh = l.shadow;
  sh.mapSize.set(mapSize, mapSize);
  sh.camera.near = 0.1;
  sh.camera.far  = Math.max(10, diag * 1.3);
  sh.bias = -0.0005;
  sh.normalBias = 0.03;
  if (l.isDirectionalLight) {
    // Sonnenlicht: Position egal fürs Licht, aber die Schatten-Kamera sitzt
    // dort. Daher vor das Modell setzen (gleiche Richtung) und den
    // Ausschnitt so wählen, dass das ganze Modell darin liegt.
    const wp = new THREE.Vector3(), tp = new THREE.Vector3();
    l.getWorldPosition(wp); l.target.getWorldPosition(tp);
    const dir = tp.sub(wp).normalize();
    const newW = center.clone().addScaledVector(dir, -diag * 0.6);
    if (l.parent) l.parent.worldToLocal(newW);
    l.position.copy(newW);
    l.updateMatrixWorld(true);
    const r = diag * 0.6;
    sh.camera.left = -r; sh.camera.right = r; sh.camera.top = r; sh.camera.bottom = -r;
    sh.camera.far = diag * 1.3;
    sh.camera.updateProjectionMatrix();
  }
}

export function collectModelLights(model) {
  modelLights = [];
  model.updateMatrixWorld(true);
  model.traverse(c => {
    if (c.isLight) { c.userData.baseIntensity = c.intensity; modelLights.push(c); }
  });
  // Schatten für die Lichter aus der Datei
  const lbox = new THREE.Box3().setFromObject(model);
  const lcenter = lbox.getCenter(new THREE.Vector3());
  const ldiag = lbox.getSize(new THREE.Vector3()).length();
  modelLights.slice(0, MAX_SHADOW_LIGHTS).forEach(l => {
    const size = l.isPointLight ? 1024 : 2048;
    setupLightShadow(l, lcenter, ldiag, size);
  });
  const has = modelLights.length > 0;
  ambientLight.visible = !has && FALLBACK_LIGHTS;
  dirLight.visible     = !has && FALLBACK_LIGHTS;
  lightSlider.disabled = !has;
  lightVal.textContent = has ? S.lightMultiplier.toFixed(2) + 'x' : t('light.none');
  applyLightStrength();
}


// ── IBL ──────────────────────────────────────────────────────────
const pmrem = new THREE.PMREMGenerator(renderer);

pmrem.compileEquirectangularShader();

function buildNeutralIBL() {
  const w=64, h=32, data=new Float32Array(w*h*4);
  for (let i=0;i<w*h;i++) {
    const b = Math.floor(i/w)/h < 0.5 ? 1.2 : 0.6;
    data[i*4]=data[i*4+1]=data[i*4+2]=b; data[i*4+3]=1;
  }
  const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  t.mapping=THREE.EquirectangularReflectionMapping; t.needsUpdate=true;
  const env=pmrem.fromEquirectangular(t).texture; t.dispose(); return env;
}

scene.environment = buildNeutralIBL();

scene.environmentIntensity = 0.2;

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { updateSunUI });
