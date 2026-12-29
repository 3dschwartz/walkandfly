// main.js - Einstiegspunkt: lädt alle Module in der ursprünglichen Reihenfolge

import './config.js';
import './dom.js';
import './i18n.js';
import './ui-mode.js';
import './scene.js';
import './vr-debug.js';
import './lights.js';
import './loaders.js';
import './controls.js';
import './vr.js';
import './settings.js';
import './overlay.js';
import './keyboard.js';
import './touch-ui.js';
import './tools.js';
import './look.js';
import './orbit.js';
import './camlight.js';
import './recorder.js';
import './aspect.js';
import './help.js';
import './waypoints.js';
import './adminconfig.js';
import './rooms.js';
import './importers.js';
import './model.js';
import './movement.js';
import './loop.js';
import { applyLanguage } from './i18n.js';

// ── Kein Auto-Load mehr ──────────────────────────────────────────
applyLanguage();   // Sprache anwenden (Standard Englisch; gespeicherte Wahl wird übernommen)
