# walk and fly – Struktur
`index.html` Grundgerüst, Startseite (Versionsnummer: `#app-version`, unterste Zeile; bei Änderungen hochzählen)
`css/style.css` Aussehen · `lib/` Draco-/Meshopt-Decoder (nicht ändern) · `start-server.bat` lokaler Start
`configs/` `projects.json` (Reihenfolge) + `config_NN.json` je Projekt (in der Auswahl nur 07–10; 01–06 sind 3D-Scans, nicht gelistet)
GLB-Modelle: Repo https://github.com/3dschwartz/walkandfly_data (Branch `main`), Configs verweisen per raw-URL darauf

## js/
- main.js Start · config.js Projektliste · rooms.js Karten, GLB per URL · model.js Modell einrichten
- aspect.js Bildformate (1:1, 4:3, 16:9, 2:1) · waypoints.js WP-Knopf und Liste · camlight.js Kameralicht
- Module, Ladereihenfolge und Aufgabenkarte: siehe `ARCHITECTURE.md`

## Nicht Teil von walk and fly
`sw.js`, `js/ui/header.js`, `js/io/exchange.js` stammen aus 3dtogo und werden nicht geladen.
