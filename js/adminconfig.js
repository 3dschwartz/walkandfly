// adminconfig.js - Admin: aktuelle Einstellungen als config-Datei speichern/kopieren (eigenständiges Modul)
//
// Nur aktiv, wenn die Adresse ?admin enthält (z. B. https://.../index.html?admin). Dann erscheinen unten in den
// Einstellungen zwei Knöpfe. Vorgehen: Projekt öffnen, Einstellungen im Overlay anpassen, "Config speichern"
// (lädt config_NN.json herunter) oder "Config kopieren" und den Inhalt auf GitHub in configs/config_NN.json ersetzen.
// Das ist nur eine Komfortfunktion und kein Schutz: Änderungen am Repo kann ohnehin nur jemand mit GitHub-Zugang machen.

import { S, H } from './shared.js';
import { bSlider, bgColor, hSlider, iblStrength, speedSlider } from './dom.js';
import { registerTexts, t } from './i18n.js';
import { showToast } from './tools.js';

registerTexts({
  'adm.row': 'Admin: config', 'adm.save': 'Save file', 'adm.copy': 'Copy JSON',
  'adm.none': 'Only for projects from the list (not for local files)',
  'adm.saved': f => 'Saved ' + f + ' - upload it to configs/ on GitHub',
  'adm.copied': f => 'Copied - paste it into configs/' + f + ' on GitHub',
  'adm.failed': 'Copy failed (use "Save file")',
}, {
  'adm.row': 'Admin: Config', 'adm.save': 'Datei speichern', 'adm.copy': 'JSON kopieren',
  'adm.none': 'Nur für Projekte aus der Liste (nicht für lokale Dateien)',
  'adm.saved': f => f + ' gespeichert - auf GitHub in configs/ hochladen',
  'adm.copied': f => 'Kopiert - auf GitHub in configs/' + f + ' einfügen',
  'adm.failed': 'Kopieren fehlgeschlagen ("Datei speichern" nutzen)',
});

if (new URLSearchParams(location.search).has('admin')) {
  const ORDER = ['category', 'name', 'file', 'brightness', 'ibl', 'eyeHeight', 'bgColor', 'mode', 'startView', 'speed', 'light', 'waypoints'];
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

  // Ausgangs-Config des Projekts + aktuelle Werte der Regler
  function currentConfig() {
    const base = S.currentRoom;
    if (!base) return null;
    const merged = {
      ...base,
      brightness: r1(parseFloat(bSlider.value)), ibl: r1(parseFloat(iblStrength.value)),
      eyeHeight: r2(parseFloat(hSlider.value)), bgColor: bgColor.value,
      mode: S.flightMode ? 'flying' : 'walking', speed: r1(parseFloat(speedSlider.value)), light: r2(S.lightMultiplier),
    };
    const wps = H.wpGet ? H.wpGet() : [];
    if (wps.length) merged.waypoints = wps; else delete merged.waypoints;   // Wegpunkte des Projekts (K im Viewer) mitspeichern
    const out = {};
    for (const k of ORDER) if (merged[k] !== undefined) out[k] = merged[k];
    for (const k of Object.keys(base)) if (!(k in out) && k !== 'configFile') out[k] = base[k];   // unbekannte Schlüssel behalten
    return out;
  }

  function make(tag, attrs, text) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  const grid = document.querySelector('#overlay .settings-grid');
  const label = make('label', { 'data-dyn': '' });
  const saveBtn = make('button', { type: 'button', class: 'set-btn', 'data-dyn': '' });
  const copyBtn = make('button', { type: 'button', class: 'set-btn', 'data-dyn': '' });
  grid.append(label, saveBtn, make('span'), make('span'), copyBtn, make('span'));
  label.textContent = t('adm.row'); saveBtn.textContent = t('adm.save'); copyBtn.textContent = t('adm.copy');

  saveBtn.addEventListener('click', () => {
    const cfg = currentConfig();
    if (!cfg) { showToast(t('adm.none')); return; }
    const file = S.currentRoom.configFile;
    const url = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2) + '\n'], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    showToast(t('adm.saved', file));
  });

  copyBtn.addEventListener('click', async () => {
    const cfg = currentConfig();
    if (!cfg) { showToast(t('adm.none')); return; }
    try { await navigator.clipboard.writeText(JSON.stringify(cfg, null, 2) + '\n'); showToast(t('adm.copied', S.currentRoom.configFile)); }
    catch (e) { showToast(t('adm.failed')); }
  });
}
