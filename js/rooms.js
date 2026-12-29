// rooms.js - Prompt-Kopieren, Raumkarten, Drag & Drop, GLB per URL

import * as THREE from 'three';
import { S, H } from './shared.js';
import { ROOMS, loadProjects } from './config.js';
import { bSlider, bVal, bgColor, dropZone, fileInput, hSlider, hVal, iblStrVal, iblStrength, loaderEl, progressBar, roomGrid, statusText, uploadScreen } from './dom.js';
import { roomCategory, roomName, t } from './i18n.js';
import { renderer, scene } from './scene.js';
import { ambientLight, dirLight, setLightMultiplier, sunLight } from './lights.js';
import { gltfLoader } from './loaders.js';
import { setFlightMode } from './keyboard.js';
import { setSpeedUi } from './touch-ui.js';

// ── Prompt für die Bild-Erzeugung + Zwischenablage ──────────────
function setupCopyButton(btnId, promptKey) {
  const btn = document.getElementById(btnId);
  const done = () => { btn.textContent = t('copied'); setTimeout(() => { btn.textContent = t('copy'); }, 1500); };
  const fallback = () => {                       // ältere Browser / kein HTTPS
    const ta = document.createElement('textarea');
    ta.value = t(promptKey); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { btn.textContent = t('copyfail'); }
    ta.remove();
  };
  btn.addEventListener('click', e => {
    e.preventDefault();                  // Button liegt in <summary>: Klick darf den Text nicht auf-/zuklappen
    e.stopPropagation();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t(promptKey)).then(done, fallback);
    else fallback();
  });
}

setupCopyButton('copy-ext-btn', 'prompt.ext');

setupCopyButton('copy-int-btn', 'prompt.int');


// ── Räume dynamisch generieren ───────────────────────────────────
let projectsState = 'loading';     // 'loading' | 'ok' | 'error'

function buildRoomCards() {
  roomGrid.innerHTML = '';
  if (!ROOMS.length) { roomGrid.textContent = t(projectsState === 'error' ? 'projects.error' : 'projects.loading'); return; }
  const rank = i => ROOMS[i].category === '3D Konstruction' ? 0 : 1;      // Konstruktionen zuerst, dann Scans
  const order = ROOMS.map((r, i) => i).sort((a, b) => rank(a) - rank(b));   // stabil: Reihenfolge innerhalb bleibt
  order.forEach(index => {
    const room = ROOMS[index];
    const card = document.createElement('div');
    card.className = 'room-card';
    card.dataset.index = index;
    card.innerHTML = `<span class="room-category">${roomCategory(room)}</span><span class="room-name">${roomName(room)}</span>`;
    card.addEventListener('click', () => {
      document.querySelectorAll('.room-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      loadRoomByIndex(index);
    });
    roomGrid.appendChild(card);
  });
}

// Projekte aus configs/ laden (config_NN.json), danach die Karten aufbauen
buildRoomCards();
loadProjects().then(failed => {
  projectsState = 'ok';
  buildRoomCards();
  if (failed.length) H.showToast(t('projects.partial', failed.length));
}).catch(err => {
  console.error(err);
  projectsState = 'error';
  buildRoomCards();
});


// ── Raum laden mit Voreinstellungen ──────────────────────────────
function loadRoomByIndex(index) {
  const config = ROOMS[index];
  S.currentRoom = config;        // für den Admin-Export (adminconfig.js)
  
  S.EYE_HEIGHT = config.eyeHeight;
  hSlider.value = config.eyeHeight;
  hVal.textContent = config.eyeHeight.toFixed(2) + ' m';
  
  bSlider.value = config.brightness;
  bVal.textContent = config.brightness.toFixed(1);
  renderer.toneMappingExposure = config.brightness * 0.5;
  ambientLight.intensity = config.brightness * 0.5;
  dirLight.intensity = config.brightness * 0.4;
  sunLight.intensity = config.brightness * 0.8;
  
  iblStrength.value = config.ibl;
  iblStrVal.textContent = config.ibl.toFixed(1);
  scene.environmentIntensity = config.ibl;
  
  bgColor.value = config.bgColor;
  S.currentBgColor = new THREE.Color(config.bgColor);
  scene.background = S.currentBgColor;
  
  // Modus (Standard: walking)
  setFlightMode((config.mode || 'walking') === 'flying');
  // Geschwindigkeit (Standard: 1.0x)
  setSpeedUi(config.speed || 1);   // Skala 1-10
  setLightMultiplier(config.light || 1.0);
  
  S.pendingStartView = config.startView || null;
  loadGLBFromURL(config.file, roomName(config));
}


// ── Drag & Drop ───────────────────────────────────────────────────
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));

dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('dragover');
  const f=e.dataTransfer.files[0]; if(f) H.loadGLBFromFile(f);
});

dropZone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', e => {
  const f=e.target.files[0]; if(f) H.loadGLBFromFile(f); fileInput.value='';
});


// ── GLB per URL laden ────────────────────────────────────────────
// Statt stillschweigend zur Auswahlseite zurückzuspringen, den Grund anzeigen
// (und in der Konsole, F12, ausgeben).
export function showLoadError(what, err) {
  console.error(err);
  const el = document.getElementById('load-error');
  const msg = (err && err.message) ? err.message : String(err || t('err.unknown'));
  el.textContent = t('err.open', what, msg);
  el.style.display = 'block';
  loaderEl.classList.add('hidden');
  uploadScreen.classList.remove('hidden');
}

function loadGLBFromURL(url, displayName) {
  document.getElementById('load-error').style.display = 'none';
  uploadScreen.classList.add('hidden');
  loaderEl.classList.remove('hidden');
  progressBar.style.width='0%';
  statusText.textContent=t('load.url', url.split('/').pop());
  gltfLoader.load(url,
    gltf => { progressBar.style.width='100%'; statusText.textContent=t('load.ready'); H.setupModel(gltf,url,displayName); },
    xhr  => { if(xhr.total>0){ const p=(xhr.loaded/xhr.total)*100; progressBar.style.width=p.toFixed(0)+'%'; statusText.textContent=t('load.progress', p.toFixed(0)); } },
    err  => showLoadError(url, err)
  );
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { buildRoomCards });
