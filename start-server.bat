@echo off
cd /d "%~dp0"
echo Server laeuft auf http://localhost:8000  (Strg+C beendet)
start http://localhost:8000
python -m http.server 8000
