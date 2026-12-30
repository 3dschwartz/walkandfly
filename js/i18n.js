// i18n.js - Sprache: Englisch / Deutsch

import { S, H } from './shared.js';
import { shiftDownBtn, shiftUpBtn, statusText } from './dom.js';

// ═══════════════════════════════════════════════════════════════════
// ═══ SPRACHE: Englisch (Standard) / Deutsch ═══════════════════════
// Statische Texte im HTML stehen auf Englisch und werden bei "Deutsch"
// per Wörterbuch (STATIC_DE) ersetzt. Dynamische Texte kommen aus t().
// ═══════════════════════════════════════════════════════════════════
const STATIC_DE = {
  'This player (for PC/mobile/VR) allows you to create screenshots from a 3D model, which can then be transformed into realistic 3D visualizations with the help of AI.':
    'Mit diesem Player (für PC/Mobile/VR) lassen sich aus einem 3D-Modell Screenshots erstellen, die mithilfe von KI in realistische 3D-Visualisierungen umgewandelt werden können.',
  'Choose a project and explore the model': 'Wähle ein Projekt und erkunde das Modell',
  'Select camera viewpoint, adjust camera settings professionally': 'Wähle den Kamerastandpunkt und passe die Kameraeinstellungen professionell an',
  'Create a screenshot, send the screenshot to the AI': 'Erstelle einen Screenshot und sende ihn an die KI',
  'Apply a prompt template, optimize the visualization in a targeted manner': 'Nutze eine Prompt-Vorlage und optimiere die Visualisierung gezielt',
  'prompt for image generation:': 'Prompt für die Bilderzeugung:',
  'Compare several images using transparency:': 'Mehrere Bilder mit Hilfe von Transparenz vergleichen:',
  'Image comparison': 'Bildvergleich',
  'Drag or upload your own 3D scan / design here.': 'Ziehe deinen eigenen 3D-Scan / Entwurf hierher oder lade ihn hoch.',
  'The 3D file formats are GLB, FBX, STL and IFC.': 'Die 3D-Dateiformate sind GLB, FBX, STL und IFC.',
  // Hinweise (Desktop)
  'Move': 'Bewegen', 'Walk / Fly': 'Gehen / Fliegen', 'Up / Down (Fly)': 'Hoch / Runter (Fliegen)',
  'Faster / Slower': 'Schneller / Langsamer', 'Shift image up / down': 'Bild nach oben / unten verschieben',
  'Collision on / off': 'Kollision an / aus', 'Level horizon': 'Horizont ausrichten',
  'Screen recording start / stop': 'Bildschirmaufnahme starten / beenden',
  'Save waypoint (view, lens)': 'Wegpunkt speichern (Ansicht, Brennweite)', 'Previous / next waypoint': 'Vorheriger / nächster Wegpunkt', 'Drive route / stop': 'Route abfahren / stoppen',
  'Waypoints: save, recall, reorder, drive route (button above Shift)': 'Wegpunkte: speichern, abrufen, sortieren, Route abfahren (Knopf über Shift)',
  'Orbit around the point in the image center (O again = end)': 'Um den Punkt in Bildmitte kreisen (O erneut = beenden)',
  'Drag into the image: camera circles that point (switch to end)': 'Ins Bild ziehen: Kamera kreist um diesen Punkt (Schalter beendet)',
  'Go to point': 'Zum Punkt fahren', 'Mouse': 'Maus', 'Double click': 'Doppelklick',
  // Hinweise (Touch)
  'Right circle': 'Rechter Kreis', 'Move (forward / back / sideways)': 'Bewegen (vor / zurück / seitlich)',
  'Under the circle': 'Unter dem Kreis', 'Speed': 'Geschwindigkeit', 'Left bar': 'Linker Balken',
  'Camera angle (1-50 mm)': 'Kamerawinkel (1-50 mm)', 'Arrows': 'Pfeile', 'Up / Down (Fly mode)': 'Hoch / Runter (Flugmodus)',
  'Walk / Collision': 'Gehen / Kollision', 'Buttons above the circle': 'Buttons über dem Kreis',
  'Above Level': 'Über Level', 'Shift image up / down (hold)': 'Bild nach oben / unten verschieben (halten)',
  'Top': 'Oben', 'Drag / touch screen': 'Ziehen / Touchscreen', 'Double tap / click': 'Doppeltippen / Doppelklick', 'move': 'bewegen', 'Controls': 'Steuerung', 'Sun': 'Sonne', 'Sun angle': 'Sonnenwinkel',
  // Einstellungen
  'Brightness': 'Helligkeit', 'IBL Strength': 'IBL-Stärke', 'Eye Height': 'Augenhöhe', 'Focal Length': 'Brennweite',
  'Light Strength': 'Lichtstärke', 'Collision': 'Kollision', 'Background': 'Hintergrund',
  'Save image': 'Bild speichern', 'Enter': 'Betreten', 'New File': 'Neue Datei'
};

const ROOM_DE = {
  'Stairwell': 'Treppenhaus', 'Scatepark': 'Skatepark', 'Basement': 'Keller', 'Driveway': 'Auffahrt',
  'Technical building': 'Technikgebäude', 'old appartement': 'altes Appartement', 'appartement': 'Appartement',
  'large hall': 'große Halle', 'Glass Palace': 'Glaspalast', 'old airship hangar': 'alter Luftschiffhangar'
};

const I18N = {
  en: {
    'mode.walk': 'Walk Mode', 'mode.fly': 'Fly Mode', 'on': 'On', 'off': 'Off', 'ui.keyboard': 'Keyboard', 'ui.screen': 'On-screen',
    'sun.on': 'Sun On', 'sun.off': 'Sun Off', 'sun.label': x => 'sun ' + x + '°', 'sun.na': 'STL / IFC / FBX only',
    'coll.on': 'Collision On', 'coll.off': 'Collision Off', 'toast.coll.on': 'Collision on', 'toast.coll.off': 'Collision off',
    'speed.label': x => 'speed ' + x, 'speed.toast': x => 'Speed ' + x,
    'angle.label': x => 'angle ' + x + ' mm', 'shift.label': x => 'shift ' + x, 'shift.toast': x => 'Shift Y ' + x,
    'shot.saved': 'Screenshot saved', 'shot.failed': 'Screenshot failed', 'light.none': 'none in file',
    'copy': 'Copy', 'copied': 'Copied', 'copyfail': 'Copy failed',
    'load.model': 'Loading model ...', 'load.url': u => 'Loading ' + u + ' ...', 'load.progress': p => 'Loading ... ' + p + ' %',
    'load.ready': 'Ready', 'load.reading': 'Reading file ...', 'load.processing': 'Processing ...',
    'err.open': (w, m) => 'Could not open ' + w + ': ' + m, 'err.unknown': 'unknown error',
    'info.desktop': 'WASD move  |  E/R speed  |  TAB walk / fly  |  Q level  |  Mouse look  |  ESC pause',
    'orbit.handle': 'Drag into the image: camera circles that point', 'orbit.exit': 'Exit orbit',
    'orbit.toast.set': 'Orbit: camera circles the axis', 'orbit.toast.off': 'Orbit off', 'orbit.toast.nohit': 'No surface at that point',
    'orbit.toast.near': 'Too close to the axis', 'orbit.toast.drag': 'Drag the symbol into the image',
    'orbit.status.key': 'Orbit active: A/D circle, W/S distance, mouse turns, O = end', 'orbit.status.touch': 'Orbit active: joystick circles / distance, swipe turns',
    'orbit.toast.wait': 'Model is still being prepared, try again in a moment',
    'projects.loading': 'Loading projects ...', 'projects.error': 'Projects could not be loaded (configs/projects.json). Open the page via a web server or GitHub Pages.',
    'projects.partial': n => n + ' project config file(s) could not be read (F12 for details)',
    'title.skyUp': 'Shift Y: more sky', 'title.skyDown': 'Shift Y: more ground',
    'prompt.ext': 'Make the materials and surfaces in the scene appear more realistic, without altering the framing, the camera position, the perspective, or the composition of the image. The existing arrangement of all elements must remain unchanged. Everything should look brand new. Add a natural green horizon and a clear blue sky with a few small, white clouds. Do not add any new boundaries, paths or roads. The foreground surfaces should consist of a light, fine gravel surface.',
    'prompt.int': 'Make the materials and surfaces in the scene appear more realistic, without altering the framing, the camera position, the perspective, or the composition of the image. The existing arrangement of all elements must remain unchanged. Everything should look brand new. Add some incoming sunlight. Option: Add a person who is talking on the phone.'
  },
  de: {
    'mode.walk': 'Geh-Modus', 'mode.fly': 'Flug-Modus', 'on': 'An', 'off': 'Aus', 'ui.keyboard': 'Tastatur', 'ui.screen': 'Bildschirm',
    'sun.on': 'Sonne An', 'sun.off': 'Sonne Aus', 'sun.label': x => 'Sonne ' + x + '°', 'sun.na': 'nur STL / IFC / FBX',
    'coll.on': 'Kollision An', 'coll.off': 'Kollision Aus', 'toast.coll.on': 'Kollision an', 'toast.coll.off': 'Kollision aus',
    'speed.label': x => 'Tempo ' + x, 'speed.toast': x => 'Tempo ' + x,
    'angle.label': x => 'Winkel ' + x + ' mm', 'shift.label': x => 'Shift ' + x, 'shift.toast': x => 'Shift Y ' + x,
    'shot.saved': 'Screenshot gespeichert', 'shot.failed': 'Screenshot fehlgeschlagen', 'light.none': 'keine in Datei',
    'copy': 'Kopieren', 'copied': 'Kopiert', 'copyfail': 'Fehlgeschlagen',
    'load.model': 'Lade Modell ...', 'load.url': u => 'Lade ' + u + ' ...', 'load.progress': p => 'Lade ... ' + p + ' %',
    'load.ready': 'Bereit', 'load.reading': 'Lese Datei ...', 'load.processing': 'Verarbeite ...',
    'err.open': (w, m) => 'Konnte ' + w + ' nicht öffnen: ' + m, 'err.unknown': 'unbekannter Fehler',
    'info.desktop': 'WASD bewegen  |  E/R Tempo  |  TAB gehen / fliegen  |  Q Horizont  |  Maus umsehen  |  ESC Pause',
    'orbit.handle': 'Ins Bild ziehen: Kamera kreist um diesen Punkt', 'orbit.exit': 'Orbit beenden',
    'orbit.toast.set': 'Orbit: Kamera kreist um die Achse', 'orbit.toast.off': 'Orbit aus', 'orbit.toast.nohit': 'An dieser Stelle ist keine Fläche',
    'orbit.toast.near': 'Zu nah an der Achse', 'orbit.toast.drag': 'Symbol ins Bild ziehen',
    'orbit.status.key': 'Orbit aktiv: A/D kreisen, W/S Abstand, Maus dreht, O = beenden', 'orbit.status.touch': 'Orbit aktiv: Joystick kreist / Abstand, Wischen dreht',
    'orbit.toast.wait': 'Modell wird noch vorbereitet, gleich nochmal versuchen',
    'projects.loading': 'Projekte werden geladen ...', 'projects.error': 'Projekte konnten nicht geladen werden (configs/projects.json). Seite über einen Webserver oder GitHub Pages öffnen.',
    'projects.partial': n => n + ' Projekt-Konfiguration(en) nicht lesbar (Details mit F12)',
    'title.skyUp': 'Shift Y: mehr Himmel', 'title.skyDown': 'Shift Y: mehr Boden',
    'prompt.ext': 'Lasse die Materialien und Oberflächen in der Szene realistischer wirken, ohne den Bildausschnitt, die Kameraposition, die Perspektive oder die Bildkomposition zu verändern. Die bestehende Anordnung aller Elemente muss unverändert bleiben. Alles soll neuwertig erscheinen. Ergänze einen natürlichen grünen Horizont sowie einen klaren blauen Himmel mit einigen kleinen, weißen Wolken. Füge keine neuen Begrenzungen, Wege oder Straßen hinzu. Die vorderen Flächen sollen aus einer hellen, feinen Schotterfläche bestehen.',
    'prompt.int': 'Lasse die Materialien und Oberflächen in der Szene realistischer wirken, ohne den Bildausschnitt, die Kameraposition, die Perspektive oder die Bildkomposition zu verändern. Die bestehende Anordnung aller Elemente muss unverändert bleiben. Alles soll neuwertig erscheinen. Ergänze etwas einfallendes Sonnenlicht. Option: Füge eine Person hinzu, die telefoniert.'
  }
};

let lang = 'en';

try { if (localStorage.getItem('wf-lang') === 'de') lang = 'de'; } catch (e) {}

export function t(key, ...args) {
  const v = (I18N[lang] && I18N[lang][key] !== undefined) ? I18N[lang][key] : I18N.en[key];
  return typeof v === 'function' ? v(...args) : v;
}

// Eigenständige Module (z. B. orbit.js, camlight.js) tragen ihre eigenen Texte hier ein: registerTexts({ key: 'English' }, { key: 'Deutsch' })
export function registerTexts(en, de) { Object.assign(I18N.en, en); Object.assign(I18N.de, de); }

export const roomName     = r => (lang === 'de' && ROOM_DE[r.name]) || r.name;

export const roomCategory = r => ((lang === 'de' && r.category === '3D Konstruction') ? '3D Konstruktion' : r.category) + '/GLB';


function translateStaticNodes() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement && !n.parentElement.closest('script,style,[data-dyn]') && n.nodeValue.trim())
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    if (n.__en === undefined) n.__en = n.nodeValue;
    const en = n.__en.trim();
    if (lang === 'de' && STATIC_DE[en]) { n.nodeValue = n.__en.replace(en, STATIC_DE[en]); n.__tr = true; }
    else if (n.__tr) { n.nodeValue = n.__en; n.__tr = false; }
  }
}

export function applyLanguage() {
  document.documentElement.lang = lang;
  translateStaticNodes();
  document.getElementById('lang-btn').textContent = lang === 'en' ? 'Deutsch' : 'English';
  document.getElementById('prompt-ext').textContent = t('prompt.ext');
  document.getElementById('prompt-int').textContent = t('prompt.int');
  document.getElementById('copy-ext-btn').textContent = t('copy');
  document.getElementById('copy-int-btn').textContent = t('copy');
  statusText.textContent = t('load.model');
  shiftUpBtn.title = t('title.skyUp');
  shiftDownBtn.title = t('title.skyDown');
  H.applyUiMode();
  H.updateSunUI();
  H.buildRoomCards();
  H.setFlightMode(S.flightMode);
  H.syncOrbitUi();
  H.setCollisionEnabled(S.collisionEnabled);
  H.syncSpeedBar(); H.syncFocalBar(); H.applyLensShift();
}

document.getElementById('lang-btn').addEventListener('click', () => {
  lang = (lang === 'en') ? 'de' : 'en';
  try { localStorage.setItem('wf-lang', lang); } catch (e) {}
  applyLanguage();
});
