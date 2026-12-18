@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  if exist "Zombie_V83_Diagnostic.html" (
    start "" "Zombie_V83_Diagnostic.html"
    exit /b
  )
  echo Install Node.js 22+ or open Zombie_V83_Diagnostic.html.
  pause
  exit /b 1
)
node server.mjs
if errorlevel 1 pause
