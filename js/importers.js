// importers.js - Import: GLB aus Datei, FBX, IFC, STL, Auto-Verschiebung

import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { S, H } from './shared.js';
import { loaderEl, progressBar, statusText, uploadScreen } from './dom.js';
import { t } from './i18n.js';
import { setLightMultiplier } from './lights.js';
import { gltfLoader } from './loaders.js';
import { setFlightMode } from './keyboard.js';
import { setSpeedMultiplier } from './touch-ui.js';
import { showLoadError } from './rooms.js';

// ── GLB aus File laden ───────────────────────────────────────────
// ── Automatische Verschiebung zum Nullpunkt (IFC, FBX, STL) ───────
// Liegt ein Modell weit vom Nullpunkt entfernt (z.B. georeferenzierte IFC-/CAD-
// Koordinaten in Millionen), wird es automatisch zum Nullpunkt verschoben -
// das verhindert Wackeln durch Rundungsfehler und eine Startposition weit
// weg vom Modell. Verschoben wird nur, wenn eine Achse mehr als
// AUTO_SHIFT_DISTANCE Meter abweicht; bewusst gesetzte Nullpunkte (z.B. in der
// Raummitte) bleiben unverändert. Horizontal: Mitte -> 0, Höhe: Unterkante -> 0.
const AUTO_SHIFT_DISTANCE = 1000;

function autoShiftGroup(group) {           // für Gruppen mit Objekt-Transformationen (FBX)
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const c = box.getCenter(new THREE.Vector3());
  const d = new THREE.Vector3();
  if (Math.abs(c.x) > AUTO_SHIFT_DISTANCE) d.x = -c.x;
  if (Math.abs(c.z) > AUTO_SHIFT_DISTANCE) d.z = -c.z;
  if (Math.abs(box.min.y) > AUTO_SHIFT_DISTANCE) d.y = -box.min.y;
  group.position.add(d);
  group.updateMatrixWorld(true);
}


// ── FBX-Import ───────────────────────────────────────────────────
// FBX liefert die Einheit mit (UnitScaleFactor = cm pro Einheit) -> auf Meter
// skaliert. Meist Y-oben (Blender, Maya, 3ds Max-Standard); für Z-oben-Dateien
// FBX_Z_UP = true. Animationen und Lichter aus der Datei werden übernommen.
const FBX_Z_UP = false;

async function buildFbxModel(arrayBuffer) {
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');   // erst bei Bedarf laden
  const fbx = new FBXLoader().parse(arrayBuffer, '');
  const unit = fbx.userData && fbx.userData.unitScaleFactor;
  if (typeof unit === 'number' && unit > 0) fbx.scale.setScalar(unit / 100);
  if (FBX_Z_UP) fbx.rotation.x = -Math.PI / 2;
  fbx.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) m.side = THREE.DoubleSide;
  });
  const group = new THREE.Group();
  group.add(fbx);
  autoShiftGroup(group);
  return { group, animations: fbx.animations || [] };
}


// ── IFC-Import (web-ifc) ─────────────────────────────────────────
// IFC (BIM) wird per WebAssembly in Dreiecke umgerechnet. web-ifc liefert
// die Geometrie bereits in Metern und Y-oben, der IFC-Projektnullpunkt (0,0)
// ist wie bei GLB/STL der Startpunkt. Bauteile mit gleicher Farbe werden zu
// einem Mesh zusammengefasst (schnell + gut für die Kollision). Öffnungen
// und Räume (IfcOpeningElement/IfcSpace) werden nicht gezeichnet.
// Die Bibliothek wird erst beim Laden einer IFC-Datei nachgeladen.
const IFC_WASM_PATH = 'https://cdn.jsdelivr.net/npm/web-ifc@0.0.81/';

const IFC_DEFAULT_GRAY = 0.8;

async function buildIfcModel(arrayBuffer, WebIFC) {
  const api = new WebIFC.IfcAPI();
  api.SetWasmPath(IFC_WASM_PATH, true);
  await api.Init(undefined, true);               // Einzel-Thread: braucht kein Cross-Origin-Isolation
  let modelID;
  try { modelID = api.OpenModel(new Uint8Array(arrayBuffer)); }
  catch (e) { throw new Error('not a valid IFC file (' + (e && e.message ? e.message : e) + ')'); }
  if (modelID === undefined || modelID < 0) throw new Error('not a valid IFC file');
  const buckets = new Map();
  const skip = new Set([WebIFC.IFCOPENINGELEMENT, WebIFC.IFCSPACE]);   // Öffnungen/Räume nicht als Körper zeichnen
  const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3();
  let ifcOffset = null;   // Verschiebung zum Nullpunkt, beim ersten Bauteil bestimmt (nur bei weit entfernten Koordinaten)
  api.StreamAllMeshes(modelID, flat => {
    if (skip.has(api.GetLineType(modelID, flat.expressID))) return;
    const geoms = flat.geometries;
    for (let i = 0; i < geoms.size(); i++) {
      const pg = geoms.get(i);
      if (pg.geomType !== undefined && pg.geomType !== 0) continue;          // nur Dreiecksflächen
      const g = api.GetGeometry(modelID, pg.geometryExpressID);
      const verts = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize());   // x y z nx ny nz je Vertex
      const inds  = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize());
      const c = pg.color, hasColor = pg.hasColor !== false;
      const r = hasColor ? c.x : IFC_DEFAULT_GRAY, gr = hasColor ? c.y : IFC_DEFAULT_GRAY, b = hasColor ? c.z : IFC_DEFAULT_GRAY, a = hasColor ? c.w : 1;
      const key = [r, gr, b, a].map(v => v.toFixed(3)).join(',');
      let bk = buckets.get(key);
      if (!bk) { bk = { color: [r, gr, b], alpha: a, pos: [], nor: [], idx: [], count: 0 }; buckets.set(key, bk); }
      m4.fromArray(pg.flatTransformation); nm.getNormalMatrix(m4);
      const nv = verts.length / 6, e = m4.elements, ne = nm.elements;
      if (!ifcOffset) ifcOffset = [12, 13, 14].map(i => Math.abs(e[i]) > AUTO_SHIFT_DISTANCE ? e[i] : 0);
      const offX = e[12] - ifcOffset[0], offY = e[13] - ifcOffset[1], offZ = e[14] - ifcOffset[2];   // Differenz in doppelter Genauigkeit
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3);
      for (let k = 0; k < nv; k++) {
        const x = verts[k*6], y = verts[k*6+1], z = verts[k*6+2], nx = verts[k*6+3], ny = verts[k*6+4], nz = verts[k*6+5];
        P[k*3]   = e[0]*x + e[4]*y + e[8]*z  + offX;
        P[k*3+1] = e[1]*x + e[5]*y + e[9]*z  + offY;
        P[k*3+2] = e[2]*x + e[6]*y + e[10]*z + offZ;
        let tx = ne[0]*nx + ne[3]*ny + ne[6]*nz, ty = ne[1]*nx + ne[4]*ny + ne[7]*nz, tz = ne[2]*nx + ne[5]*ny + ne[8]*nz;
        const l = Math.hypot(tx, ty, tz) || 1;
        N[k*3] = tx/l; N[k*3+1] = ty/l; N[k*3+2] = tz/l;
      }
      const I = new Uint32Array(inds.length);
      for (let k = 0; k < inds.length; k++) I[k] = inds[k] + bk.count;
      bk.pos.push(P); bk.nor.push(N); bk.idx.push(I); bk.count += nv;
    }
  });
  api.CloseModel(modelID);
  const holder = new THREE.Group();
  const cat = (chunks, Type) => { const len = chunks.reduce((s, c) => s + c.length, 0), out = new Type(len); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out; };
  for (const bk of buckets.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(cat(bk.pos, Float32Array), 3));
    geometry.setAttribute('normal',   new THREE.BufferAttribute(cat(bk.nor, Float32Array), 3));
    geometry.setIndex(new THREE.BufferAttribute(cat(bk.idx, Uint32Array), 1));
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(bk.color[0], bk.color[1], bk.color[2], THREE.SRGBColorSpace),
      roughness: 0.8, metalness: 0, side: THREE.DoubleSide,
      transparent: bk.alpha < 0.99, opacity: bk.alpha, depthWrite: bk.alpha >= 0.99
    });
    holder.add(new THREE.Mesh(geometry, material));
  }
  if (!holder.children.length) throw new Error('IFC: no geometry found');
  const group = new THREE.Group(); group.add(holder); group.updateMatrixWorld(true);
  return group;
}


// ── STL-Import ───────────────────────────────────────────────────
// STL enthält nur Dreiecke (keine Materialien, Lichter, Animationen).
// - Ausrichtung: STL ist meist Z-oben (CAD, Blender-Export) -> um -90° um X
//   drehen, damit es zu three.js (Y-oben) passt. Für Y-oben-Dateien STL_Z_UP = false.
// - Einheit: STL hat keine. Ist das Modell größer als STL_MM_THRESHOLD (1000),
//   wird es als Millimeter gedeutet und mit 0.001 auf Meter skaliert.
// - Wie bei GLB ist der Modell-Nullpunkt (0,0) der Startpunkt.
const STL_Z_UP = true;

const STL_MM_THRESHOLD = 1000;

function buildStlModel(arrayBuffer) {
  const geometry = new STLLoader().parse(arrayBuffer);
  const material = new THREE.MeshStandardMaterial({
    color: geometry.hasColors ? 0xffffff : 0xcccccc,
    vertexColors: !!geometry.hasColors,
    roughness: 0.85, metalness: 0, side: THREE.DoubleSide
  });
  // Automatische Verschiebung (siehe AUTO_SHIFT_DISTANCE), direkt in den Vertexdaten
  geometry.computeBoundingBox();
  {
    const bb = geometry.boundingBox, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const k = Math.max(sz.x, sz.y, sz.z) > STL_MM_THRESHOLD ? 0.001 : 1;        // Millimeter -> Meter
    const h2 = STL_Z_UP ? 'y' : 'z', up = STL_Z_UP ? 'z' : 'y';               // zweite horizontale Achse / Höhenachse
    const t = { x: 0, y: 0, z: 0 };
    if (Math.abs(c.x * k) > AUTO_SHIFT_DISTANCE) t.x = -c.x;
    if (Math.abs(c[h2] * k) > AUTO_SHIFT_DISTANCE) t[h2] = -c[h2];
    if (Math.abs(bb.min[up] * k) > AUTO_SHIFT_DISTANCE) t[up] = -bb.min[up];
    if (t.x || t.y || t.z) geometry.translate(t.x, t.y, t.z);
  }
  const mesh = new THREE.Mesh(geometry, material);
  if (STL_Z_UP) mesh.rotation.x = -Math.PI / 2;
  const group = new THREE.Group();
  group.add(mesh);
  group.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  if (Math.max(size.x, size.y, size.z) > STL_MM_THRESHOLD) group.scale.setScalar(0.001);
  return group;
}

function loadGLBFromFile(file) {
  S.pendingStartView = null;
  document.getElementById('load-error').style.display = 'none';
  uploadScreen.classList.add('hidden');
  loaderEl.classList.remove('hidden');
  progressBar.style.width='0%';
  statusText.textContent=t('load.reading');
  // Kein Voreinstellungs-Objekt für eigene Dateien - Standardwerte setzen
  setFlightMode(false);
  setSpeedMultiplier(1.0);
  S.currentRoom = null;   // lokal geladene Datei: keine Projekt-Config
  setLightMultiplier(1.0);
  const reader=new FileReader();
  reader.onprogress=e=>{ if(e.lengthComputable){ const p=(e.loaded/e.total)*50; progressBar.style.width=p.toFixed(0)+'%'; } };
  reader.onload=e=>{
    statusText.textContent=t('load.processing'); progressBar.style.width='60%';
    if (/\.fbx$/i.test(file.name)) {
      (async () => {
        try {
          await new Promise(r => setTimeout(r, 50));
          const { group, animations } = await buildFbxModel(e.target.result);
          progressBar.style.width='100%';
          H.setupModel({ scene: group, animations, isFbx: true }, file.name);
        } catch (err) { showLoadError(file.name, err); }
      })();
      return;
    }
    if (/\.ifc$/i.test(file.name)) {
      (async () => {
        try {
          await new Promise(r => setTimeout(r, 50));            // erst "Processing ..." anzeigen lassen
          const WebIFC = await import('web-ifc');
          const group = await buildIfcModel(e.target.result, WebIFC);
          progressBar.style.width='100%';
          H.setupModel({ scene: group, animations: [], isIfc: true }, file.name);
        } catch (err) { showLoadError(file.name, err); }
      })();
      return;
    }
    if (/\.stl$/i.test(file.name)) {
      try {
        const group = buildStlModel(e.target.result);
        progressBar.style.width='100%';
        H.setupModel({ scene: group, animations: [], isStl: true }, file.name);
      } catch (err) { showLoadError(file.name, err); }
      return;
    }
    gltfLoader.parse(e.target.result,'',
      gltf => { progressBar.style.width='100%'; H.setupModel(gltf,file.name); },
      err  => showLoadError(file.name, err)
    );
  };
  reader.readAsArrayBuffer(file);
}

// Für frühere Module bereitgestellt (verhindert zyklische Imports)
Object.assign(H, { loadGLBFromFile });
