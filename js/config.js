// config.js - Projektliste: lädt configs/projects.json und die einzelnen config_NN.json
//
// Jedes Projekt hat eine eigene Konfigurationsdatei (config_10.json zu example_10.glb) im Ordner configs/.
// configs/projects.json listet die Dateinamen in Anzeigereihenfolge. Neues Projekt: GLB ins Repo walkandfly_data hochladen,
// config_NN.json anlegen und in projects.json eintragen. Die Schlüssel sind in ARCHITECTURE.md beschrieben.

export let ROOMS = [];     // geladene Projekte (live gebunden: andere Module sehen den Inhalt nach dem Laden)

const BASE = 'configs/';
const DEFAULTS = { category: '3D Scan', brightness: 3.0, ibl: 0.3, eyeHeight: 1.2, bgColor: '#fefefe', mode: 'walking' };

async function fetchJson(url) {
  const r = await fetch(url, { cache: 'no-cache' });          // immer beim Server nachfragen, damit Änderungen sofort gelten
  if (!r.ok) throw new Error(url + ' (' + r.status + ')');
  return r.json();
}

// Fehlende oder ungültige Werte durch Standardwerte ersetzen (mit Warnung in der Konsole, F12)
function normalize(raw, configFile) {
  if (!raw || typeof raw.file !== 'string' || !raw.file) throw new Error(configFile + ': "file" fehlt');
  const cfg = { ...DEFAULTS, ...raw, configFile };
  cfg.name = String(raw.name || raw.file);
  const num = (key, min, max) => {
    if (cfg[key] === undefined) return;
    const v = Number(cfg[key]);
    if (!isFinite(v)) { console.warn(configFile + ': ungültiger Wert für "' + key + '"'); if (key in DEFAULTS) cfg[key] = DEFAULTS[key]; else delete cfg[key]; return; }
    cfg[key] = Math.min(max, Math.max(min, v));
  };
  num('brightness', 0.5, 8); num('ibl', 0, 3); num('eyeHeight', 0.5, 2.5); num('speed', 1, 10); num('light', 0.01, 100);
  if (!/^#[0-9a-f]{3,8}$/i.test(String(cfg.bgColor))) { console.warn(configFile + ': ungültige Farbe "bgColor"'); cfg.bgColor = DEFAULTS.bgColor; }
  cfg.mode = cfg.mode === 'flying' ? 'flying' : 'walking';
  return cfg;
}

// Lädt alle Projekte. Liefert die Namen der Konfigurationsdateien, die nicht gelesen werden konnten.
export async function loadProjects() {
  const list = await fetchJson(BASE + 'projects.json');
  if (!Array.isArray(list)) throw new Error(BASE + 'projects.json ist keine Liste');
  const results = await Promise.allSettled(list.map(async f => normalize(await fetchJson(BASE + f), f)));
  const failed = [];
  ROOMS = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') ROOMS.push(r.value);
    else { failed.push(list[i]); console.warn('Projekt-Konfiguration nicht lesbar:', list[i], r.reason); }
  });
  if (!ROOMS.length) throw new Error('Keine Projekt-Konfiguration lesbar');
  return failed;
}
