// config.js - Konfiguration: Beispielräume (ROOMS) mit individuellen Voreinstellungen



// ═══════════════════════════════════════════════════════════════════
// ═══ KONFIGURATION: Beispielräume mit individuellen Voreinstellungen
// ═══════════════════════════════════════════════════════════════════
export const ROOMS = [
  {
    category: '3D Scan',
    name: 'Tunnel',
    file: 'example_01.glb',
    brightness: 3.0,
    ibl: 0.2,
    eyeHeight: 1.20,
    bgColor: '#ffffff',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Scan',
    name: 'Stairwell',
    file: 'example_02.glb',
    brightness: 2.5,
    ibl: 0.5,
    eyeHeight: 1.20,
    bgColor: '#ffffff',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Scan',
    name: 'Scatepark',
    file: 'example_03.glb',
    brightness: 4.0,
    ibl: 0.1,
    eyeHeight: 1.20,
     bgColor: '#ffffff',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Scan',
    name: 'Basement',
    file: 'example_04.glb',
    brightness: 1.8,
    ibl: 1.0,
    eyeHeight: 1.20,
    bgColor: '#7a7a7a',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Scan',
    name: 'Driveway',
    file: 'example_05.glb',
    brightness: 3.5,
    ibl: 0.3,
    eyeHeight: 1.20,
    bgColor: '#ffffff',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Scan',
    name: 'Technical building',
    file: 'example_06.glb',
    brightness: 2.0,
    ibl: 1.0,
    eyeHeight: 1.20,
    bgColor: '#fefefe',
    mode: 'walking',
    startView: 'origin'   // Start am Nullpunkt im Walk-Modus (statt Ansicht von außen)
  },
  {
    category: '3D Konstruction',
    name: 'old appartement',
    file: 'example_07.glb',
    brightness: 2.5,
    ibl: 0.5,
    eyeHeight: 1.20,
    bgColor: '#fefefe'
  },
  {
    category: '3D Konstruction',
    name: 'large hall',
    file: 'example_08.glb',
    brightness: 3.0,
    ibl: 0.3,
    eyeHeight: 1.20,
    bgColor: '#fefefe',
    mode: 'walking',
    startView: 'origin',   // Start am Nullpunkt im Walk-Modus
    speed: 2   // Skala 1-10
  },
  {
    category: '3D Konstruction',
    name: 'Glass Palace',
    file: 'example_09.glb',
    brightness: 3.5,
    ibl: 0.4,
    eyeHeight: 1.20,
    bgColor: '#f0f0f0',
    mode: 'flying',
    speed: 10   // Maximum der Skala 1-10
  },
  // ── NEU: 10. Beispiel - Platzhalter, Datei noch als example_10.glb
  // hinzufügen (Kategorie/Name/Lichtwerte nach Bedarf anpassen) ────
  {
    category: '3D Konstruction',
    name: 'old airship hangar',
    file: 'example_10.glb',
    brightness: 3.0,
    ibl: 0.3,
    eyeHeight: 1.20,
    bgColor: '#fefefe',
    mode: 'flying',
    speed: 10,   // Maximum der Skala 1-10
    light: 1.0     // Stärke der Lichter aus der GLB (1.0 = Originalwert; 0.01 = Reglerminimum, dann praktisch aus)
  }
];
