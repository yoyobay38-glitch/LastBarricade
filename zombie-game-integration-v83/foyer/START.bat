@echo off
setlocal
cd /d "%~dp0"
title Last Barricade V8.3
py -3 -c "import sys; sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 (
  py -3 launch.py
  goto done
)
python -c "import sys; sys.exit(sys.version_info < (3,8))" >nul 2>&1
if errorlevel 1 (
  echo Python 3.8 or newer is required. Install Python and run START.bat again.
  pause
  exit /b 1
)
python launch.py
:done
if errorlevel 1 pause
