@echo off
setlocal
cd /d "%~dp0"
title Out of Bounds
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Out of Bounds needs Node.js 24. Install it from https://nodejs.org/ and open this file again.
  goto failed
)
if not exist "dist\index.html" (
  if not exist "node_modules\vite\bin\vite.js" (
    echo Extract the entire playable archive first.
    echo If you have the source code, run npm ci in this folder, then try again.
    goto failed
  )
  call npm run build
  if errorlevel 1 goto failed
)
node scripts\play.mjs --open
if errorlevel 1 goto failed
exit /b 0
:failed
pause
exit /b 1
