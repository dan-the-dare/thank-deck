@echo off
cd /d "%~dp0"
if not exist node_modules (
  call npm ci --omit=dev
  if errorlevel 1 goto end
)
start "" /b cmd /c "timeout /t 2 >nul & start http://127.0.0.1:3015/"
node server.js
:end
pause
