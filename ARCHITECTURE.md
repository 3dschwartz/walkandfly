# Walk and fly (up1808) - Architektur

Three.js-Viewer: Walk/Fly durch 3D-Modelle (GLB, FBX, IFC, STL), Desktop, Touch und VR (Quest).
Ziel dieser Datei: schnell finden, **wo etwas steht und welche Dateien eine Änderung betrifft**.

## Start

- GitHub Pages: Inhalt dieses Ordners ins Repo (`index.html`, `css/`, `js/`).
- Lokal: `start-server.bat` (braucht Python), öffnet http://localhost:8000. ES-Module laufen nicht per Doppelklick (`file://`).
- Three.js und Zusatzbibliotheken kommen per Importmap in `index.html`.

## Module (in Ladereihenfolge)

| Modul | Inhalt |
|---|---|
| `config.js` | Projektliste: lädt `configs/projects.json` und die `config_NN.json` (`ROOMS`, `loadProjects()`) |
| `shared.js` | `S` (gemeinsamer Zustand) und `H` (Hooks), ohne Abhängigkeiten |
| `dom.js` | Geräteerkennung (`isTouch`) und alle DOM-Referenzen der festen HTML-Elemente |
| `i18n.js` | Sprache EN/DE: `t()`, `registerTexts()`, `STATIC_DE`, `applyLanguage()` |
| `ui-mode.js` | Umschalten Bildschirm-Layer (Touch) / Tastatur-Modus |
| `scene.js` | Renderer, VR-Button, Szene, Kamera, `vrDolly`, Brennweite, Bildfläche (`viewport`, `layoutViewport()`, `toNdc()`) |
| `vr-debug.js` | VR-Debug-HUD |
| `lights.js` | Grundbeleuchtung, Sonne (FBX/IFC/STL), Lichter aus der GLB, IBL |
| `loaders.js` | BVH-Patch, Draco/Meshopt/KTX2-Loader |
| `controls.js` | PointerLockControls, Spieler-/Modellzustand, Startwerte |
| `vr.js` | VR-Teleport und Controller (Quest) |
| `settings.js` | Regler im Einstellungs-Overlay |
| `overlay.js` | Overlay zeigen/verbergen, Start/Pause, `bindPress()` |
| `keyboard.js` | Tastatur, Flug-/Walk-Modus (`keys`, `setFlightMode`) |
| `touch-ui.js` | Joystick, Balken (Speed, Brennweite, Sonne), Lens Shift, `barSlider()` |
| `tools.js` | Kollision ein/aus, Screenshot, Toasts |
| `look.js` | Blick per Touch (`applyLook`), Level-Taste, Shift-Tasten |
| `orbit.js` | **Eigenständig:** Orbit um eine ins Bild gezogene Achse |
| `camlight.js` | **Eigenständig:** Kameralicht (Abfall, Schatten, Regler) |
| `recorder.js` | **Eigenständig:** Screenrecording (Rec-Knopf, Taste `V`, WebM/MP4) |
| `aspect.js` | **Eigenständig:** Schalter 1:1, 4:3, 16:9, 2:1 oben neben Rec (Bildfläche mit festem Seitenverhältnis) |
| `help.js` | **Eigenständig:** Navigations-Erläuterung als Popup im Viewport (Knopf `?`, Taste `H`) |
| `waypoints.js` | **Eigenständig:** Wegpunkte (Kamerastandpunkte speichern, abrufen, sortieren, Route abfahren) |
| `adminconfig.js` | **Eigenständig:** nur mit `?admin`: aktuelle Einstellungen als config-Datei speichern/kopieren |
| `rooms.js` | Raumkarten, Drag & Drop, GLB per URL, Prompt-Kopieren |
| `importers.js` | Import: GLB aus Datei, FBX, IFC, STL, Auto-Verschiebung |
| `model.js` | Startkamera, BVH-Aufbau, `setupModel()` (Kamera/Licht-Regel, Rücksetzen) |
| `movement.js` | Kollision, Boden, Bewegung, Auto-Travel (`updateMovement`) |
| `loop.js` | Render-Loop (`animate`), FPS-Anzeige, Resize |
| `main.js` | Einstieg: importiert alle Module in dieser Reihenfolge, ruft `applyLanguage()` |

## Spielregeln für Module

1. **Ladereihenfolge = Reihenfolge in `main.js` = Tabelle oben.** Ein Modul importiert statisch nur aus Modulen **weiter oben**.
2. **Verweis auf ein späteres Modul geht über `H`:** Das spätere Modul trägt sich am Dateiende ein (`Object.assign(H, { ... })`), das frühere ruft `H.name()`. Nie `H.` beim Laden eines Moduls benutzen, nur innerhalb von Funktionen.
3. **Veränderlicher Zustand gehört nach `S`** (`S.flightMode`, `S.currentModel`, ...). Ein exportiertes `let` ist für Importeure schreibgeschützt.
4. **DOM-Elemente aus `index.html` stehen in `dom.js`.** Eigenständige Module erzeugen ihre Elemente selbst.
5. **Texte:** Statischer Text in `index.html` wird über `STATIC_DE` (englischer Text als Schlüssel) übersetzt. Dynamische Texte: Element mit `data-dyn` und `t('key')`. Neue Module registrieren eigene Texte mit `registerTexts({en}, {de})`.
6. **Bildschirmkoordinaten:** Die Bildfläche kann kleiner als das Fenster sein (1:1 / 4:3 / 16:9 / 2:1). Pixel-Positionen deshalb nie mit `window.innerWidth/innerHeight` umrechnen, sondern mit `toNdc(clientX, clientY)` bzw. `viewport.w/h` aus `scene.js`.
7. **Koordinaten:** Die Kamera hängt im `vrDolly`. Weltposition ↔ lokale Position immer mit `camera.parent.worldToLocal()` umrechnen.

## Hooks (`H`)

| Hook | definiert in |
|---|---|
| `applyUiMode` | ui-mode.js |
| `debugSprite` | vr-debug.js |
| `updateSunUI` | lights.js |
| `roomSpawnCenter` | controls.js |
| `keys`, `setFlightMode` | keyboard.js |
| `applyLensShift`, `placeBarKnob`, `setSpeedUi`, `syncFocalBar`, `syncSpeedBar` | touch-ui.js |
| `requestScreenshot`, `setCollisionEnabled`, `showToast` | tools.js |
| `startLevel` | look.js |
| `orbitReset`, `orbitToggle`, `syncOrbitUi` | orbit.js |
| `camLightSetup`, `updateCamLightUI` | camlight.js |
| `buildRoomCards` | rooms.js |
| `loadGLBFromFile` | importers.js |
| `setupModel` | model.js |
| `BASE_MOVE_SPEED`, `startTravelTo` | movement.js |
| `animate` | loop.js |

## Gemeinsamer Zustand (`S`)

| Name | Bedeutung |
|---|---|
| `uiMode` | `true` = Bildschirm-Layer (Touch), `false` = Tastatur-Modus (Standard: `isTouch`) |
| `touchActive` | Bildschirm-Layer gerade aktiv (Overlay geschlossen) |
| `flightMode` | Fly- statt Walk-Modus |
| `groundSettle` | Frames, in denen die Kamera im Walk-Modus auf den Boden gesetzt wird |
| `EYE_HEIGHT` | Augenhöhe in m (Standard 1,20) |
| `speedMultiplier`, `MOVE_SPEED` | Geschwindigkeit = `BASE_MOVE_SPEED` x Multiplikator |
| `FLOOR_SEARCH` | Suchweite des Boden-Strahls (aus der Modellhöhe) |
| `TELEPORT_MAX_DIST` | maximale VR-Teleportweite |
| `collisionEnabled`, `collisionMeshes` | Kollision an/aus, Meshes mit BVH für Kollision und Strahlen |
| `currentRoom` | Config des geöffneten Listen-Projekts (`null` bei lokal geladener Datei) |
| `currentModel`, `mixer`, `animRunning` | geladenes Modell, Animations-Mixer, Loop läuft |
| `lastFloorY` | letzte Bodenhöhe |
| `autoTravel` | laufende Auto-Fahrt (Doppelklick) oder `null` |
| `lensShift` | Lens-Shift-Wert (Bildverschiebung) |
| `lightMultiplier` | Lichtstärke-Faktor (Regler) |
| `sunAvailable`, `sunEnabled` | Sonne verfügbar (FBX/IFC/STL) / an |
| `camLightAvailable`, `camLightEnabled`, `camShadowEnabled` | Kameralicht verfügbar / an / mit Schatten |
| `orbitActive` | Orbit-Modus aktiv |
| `wpPlaying` | Wegpunkt-Fahrt läuft (sperrt Bewegung und Blick) |
| `recording` | Screenrecording läuft (Screenshots ändern dann die Canvas-Größe nicht) |
| `currentBgColor` | Hintergrundfarbe |
| `needsVRHeightCalibration` | VR-Höhe muss noch kalibriert werden |
| `screenshotRequested` | Screenshot im nächsten Frame nach dem Rendern |
| `pendingStartView` | Startansicht aus `ROOMS` (`'origin'` = Nullpunkt) |

## Projekte und Konfiguration (`configs/`)

Jedes Projekt hat eine eigene Datei `configs/config_NN.json` (zu `example_NN.glb` im Daten-Repo [walkandfly_data](https://github.com/3dschwartz/walkandfly_data)). `configs/projects.json` listet die Dateinamen in Anzeigereihenfolge.
Beim Start wird zuerst die Projektliste mit den Karten angezeigt, nach Klick auf ein Projekt werden dessen Werte in die Regler des Overlays eingetragen (wie bisher).

**Neues Projekt:** GLB ins Repo `walkandfly_data` hochladen, `configs/config_NN.json` anlegen (am einfachsten eine bestehende kopieren) und den Dateinamen in `configs/projects.json` eintragen.
**Ändern:** die JSON-Datei auf GitHub bearbeiten (Stift-Symbol). Bei Cache-Problemen Strg+F5.
**Admin-Komfort:** Seite mit `?admin` öffnen, Projekt wählen, Regler einstellen, im Overlay unten „Datei speichern“ oder „JSON kopieren“, Inhalt in die config-Datei auf GitHub einfügen. Das ist kein Passwortschutz, nur eine Hilfe.

| Schlüssel | Bedeutung | Standard |
|---|---|---|
| `category` | `"3D Scan"` oder `"3D Konstruction"` (Gruppe/Reihenfolge der Karten) | `3D Scan` |
| `name` | Anzeigename der Karte | Dateiname |
| `file` | GLB-Datei (volle URL `https://raw.githubusercontent.com/3dschwartz/walkandfly_data/main/<name>.glb` oder Pfad relativ zur `index.html`) | Pflicht |
| `brightness` | Helligkeit 0,5 bis 8 | 3.0 |
| `ibl` | IBL-Stärke 0 bis 3 | 0.3 |
| `eyeHeight` | Augenhöhe in m, 0,5 bis 2,5 | 1.2 |
| `bgColor` | Hintergrundfarbe `#rrggbb` | `#fefefe` |
| `mode` | `"walking"` oder `"flying"` beim Start | `walking` |
| `startView` | `"origin"` = Start am Nullpunkt (gilt nur, wenn die GLB keine Kamera enthält) | Ansicht von außen |
| `speed` | Geschwindigkeit, Skala 1 bis 10 | 1 |
| `waypoints` | Liste von Wegpunkten `{p:[x,y,z], q:[x,y,z,w], focal, shift, fly}` als Standard-Tour des Projekts (wird mit `?admin` aus dem Viewer exportiert) | keine |
| `light` | Stärke der GLB-Lichter, 1.0 = Originalwert (0.01 = Reglerminimum, praktisch aus) | 1.0 |

Fehlende oder ungültige Werte werden durch die Standardwerte ersetzt (Warnung in der Konsole, F12). Nicht lesbare Dateien werden übersprungen.
Die Seite braucht einen Webserver (GitHub Pages oder `start-server.bat`), weil die Konfiguration per `fetch` geladen wird.

## Verhalten, das bewusst so ist

- **Kamera und Licht:** Nur bei **GLB** werden Kamera und Lichter aus der Datei übernommen (GLB-Kamera gilt auch bei `startView: 'origin'`). Bei FBX/IFC/STL werden beide aus dem Modell entfernt (`model.js`). Dort sind Sonne und Kameralicht einschaltbar (standardmäßig aus).
- **Orbit:** Achssymbol ins Bild ziehen (Bildschirm-Layer) oder `O` (Tastatur-Modus, Achse in Bildmitte). Kamerahöhe bleibt konstant; A/D oder Joystick seitlich = um die Achse kreisen, W/S oder Joystick vor/zurück = Abstand. Wischen ist im Orbit umgekehrt (`look.js`). Keine Kollision im Orbit.
- **Kameralicht:** Punktlicht 0,3 m über der Kamera, decay 1, Reichweite 25 m, Schatten am Desktop an, auf Touch aus. Schattenkarten werden nur bei merklicher Bewegung neu berechnet.
- **Linke Spalte im Bildschirm-Layer** (bottom in px): Move-Balken 50, Level 128, Shift unten 180, Shift oben 240, WP 284, Sonne 334, Kameralicht 384 (flaches Querformat: Sonne und Kameralicht in zweiter Spalte bei 180/240). Die Wegpunktliste öffnet sich oben links. Die Balken von Sonne und Kameralicht liegen rechts neben ihrem Button. Rechte Seite: Joystick, Speed, Walk/Collision-Buttons.
- **Screenrecording:** Nur das Kamerabild (WebGL-Canvas), ohne Ton und ohne Bedienelemente, per `MediaRecorder`. Öffnen des Overlays (ESC) beendet und speichert die Aufnahme. Screenshots während der Aufnahme nutzen die aktuelle Canvas-Größe.
- **Bildformat:** Die Schalter 1:1, 4:3, 16:9 und 2:1 setzen die Bildfläche größtmöglich und zentriert ins Fenster (Rest schwarz), nochmal drücken = Vollbild. Screenshot und Screenrecording nehmen diese Fläche auf; während einer Aufnahme ist der Wechsel gesperrt. Die obere Leiste bricht bei Platzmangel um.
- **Wegpunkte:** Speichern Position, Blickrichtung, Brennweite, Lens Shift und Walk/Fly. Eigene Wegpunkte liegen pro Projekt im Browser (`localStorage`); steht in der Projekt-Config `waypoints`, gilt das als Voreinstellung, solange man selbst nichts geändert hat. Abfahren: weiche Kurve (Catmull-Rom) durch alle Punkte, Geschwindigkeit in m/s einstellbar (Standard 6, 1 bis 40), ohne Kollision, Bewegung und Blick gesperrt. Die Liste ist nur im Bildschirm-Layer bedienbar, im Tastatur-Modus gelten die Tasten.
- **Raycast-Schutz:** Strahlen gegen Meshes ohne fertigen BVH nur bis 20.000 Dreiecke (sonst friert das Handy ein), siehe `orbit.js`.

## Tasten und Gesten

Desktop: `W A S D` bewegen, `Tab` Walk/Fly, `Space`/`Alt` hoch/runter (Fly), `E`/`R` schneller/langsamer, `T`/`G` Bild nach oben/unten, `C` Kollision, `P` Screenshot, `V` Aufnahme start/stopp, `K` Wegpunkt speichern, `,` `.` vorheriger/nächster Wegpunkt, `L` Route abfahren/stoppen, `H` Navigationshilfe, `Q` Horizont ausrichten, `O` Orbit, Doppelklick = zum Punkt, `Esc` Pause.
Touch: Joystick rechts (bewegen), Balken links (Brennweite 1-50 mm), Wischen = umschauen, Doppeltipp = zum Punkt, Achssymbol = Orbit.

## Aufgabenkarte: welche Dateien bei welcher Änderung?

| Änderung | Dateien |
|---|---|
| Kameralicht (Stärke, Abfall, Schatten, Bedienung) | `camlight.js` |
| Orbit | `orbit.js` (Blickrichtung im Orbit: `look.js`, Bewegungssperre: `movement.js`) |
| Sonne, Grundlicht, IBL | `lights.js` (UI-Zeilen: `index.html`, `dom.js`, Texte: `i18n.js`) |
| Welche Kamera/Lichter aus einer Datei gelten | `model.js` (`setupModel`) |
| Projekt-Voreinstellungen, Startansicht | `configs/config_NN.json` (kein Code nötig) |
| Projektliste laden, Raumkarten | `config.js`, `rooms.js` |
| Navigations-Popup (Inhalt, Aussehen) | `index.html` (`#help-popup`), `help.js` |
| Admin-Export der Einstellungen | `adminconfig.js` |
| Wegpunkte (Speichern, Liste, Abfahren) | `waypoints.js` |
| Import-Formate (FBX, IFC, STL, GLB) | `importers.js` |
| Gehen, Fliegen, Kollision, Boden | `movement.js`, `keyboard.js`, `controls.js` |
| Touch-Bedienung (Joystick, Balken, Blick) | `touch-ui.js`, `look.js`, `css/style.css` |
| Overlay, Einstellungen, Start/Pause | `overlay.js`, `settings.js`, `index.html` |
| Sprache und Texte | `i18n.js` |
| VR | `vr.js`, `vr-debug.js`, `scene.js` |
| Screenshot, Toast, Kollisions-Schalter | `tools.js` |
| Screenrecording | `recorder.js` |

## Neue Funktion als eigenständiges Modul anlegen

Vorlage: `camlight.js` (Licht + UI in Einstellungen und Bildschirm-Layer) oder `orbit.js` (Interaktion + Statuszeile).

1. `js/<name>.js` anlegen: eigenes CSS per `<style>` einfügen, eigene Elemente per `document.createElement` erzeugen, eigene Texte mit `registerTexts()`.
2. Am Ende anbieten, was frühere Module brauchen: `Object.assign(H, { ... })`.
3. In `main.js` importieren (hinter den Modulen, von denen es abhängt).
4. Nur die nötigen Haken in bestehenden Modulen setzen (typisch: `loop.js` pro Frame, `model.js` beim Modellwechsel, `overlay.js` beim Zeigen/Verbergen, `look.js` falls das Element Touch-Eingaben nicht als Blick werten soll: Selektor in `isControl`).
5. Hinweiszeile für Tasten/Gesten im Popup `#help-popup` in `index.html` ergänzen (und `STATIC_DE` in `i18n.js`).

## Arbeiten mit Claude (Tokens sparen)

- Neuer Chat pro größerer Funktion; `ARCHITECTURE.md` plus nur die betroffenen Dateien aus der Aufgabenkarte hochladen.
- Änderungen an eigenständigen Modulen betreffen meist nur diese eine Datei.
- Statt der ganzen ZIP kann Claude nur die geänderten Dateien liefern.
