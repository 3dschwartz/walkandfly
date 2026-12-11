// shared.js - gemeinsamer, veränderlicher Zustand (früher lose let-Variablen im Einzeldatei-Skript)
// Beispiel: S.currentModel, S.lastFloorY, S.EYE_HEIGHT. Bewusst ohne Abhängigkeiten.
export const S = {};

// Hooks: Funktionen/Werte späterer Module, die frühere Module aufrufen (H.name). Jedes Modul trägt sich am Ende selbst ein.
export const H = {};
