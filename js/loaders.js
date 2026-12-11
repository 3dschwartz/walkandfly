// loaders.js - BVH-Patch, Draco/Meshopt/KTX2-Loader

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { renderer } from './scene.js';

// Beschleunigte Raycasts (BVH): Ohne BVH prüft jeder Strahl ALLE Dreiecke
// eines Meshes - bei großen Scans (Hunderttausende Dreiecke) sind das
// zig Millisekunden pro Strahl. Mit BVH sind es Bruchteile einer Millisekunde.
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;



// ── Draco-Loader einrichten ──────────────────────────────────────
const dracoLoader = new DRACOLoader();

dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.167.1/examples/jsm/libs/draco/');


export const gltfLoader = new GLTFLoader();

gltfLoader.setDRACOLoader(dracoLoader);

// Weitere GLB-Kompressionen: Meshopt (z.B. gltfpack) und KTX2-Texturen.
// Ohne diese Decoder bricht das Laden solcher Dateien mit einem Fehler ab.
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

const ktx2Loader = new KTX2Loader();

ktx2Loader.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.167.1/examples/jsm/libs/basis/');

ktx2Loader.detectSupport(renderer);

gltfLoader.setKTX2Loader(ktx2Loader);
