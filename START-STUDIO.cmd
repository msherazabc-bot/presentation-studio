@echo off
setlocal
cd /d "%~dp0"
if not exist "public\studio\index.html" (
  echo Extract the complete repository ZIP before running this launcher.
  pause
  exit /b 1
)
where py >nul 2>nul
if not errorlevel 1 (
  echo Open http://127.0.0.1:5173/studio/ in your browser.
  echo Keep this window open. Press Ctrl+C to stop.
  py -3 -m http.server 5173 --bind 127.0.0.1 --directory public
  goto finished
)
where python >nul 2>nul
if not errorlevel 1 (
  echo Open http://127.0.0.1:5173/studio/ in your browser.
  echo Keep this window open. Press Ctrl+C to stop.
  python -m http.server 5173 --bind 127.0.0.1 --directory public
  goto finished
)
echo Python 3 was not found. Install it from https://www.python.org/downloads/
echo Enable Add Python to PATH, then open this launcher again.
:finished
pause
