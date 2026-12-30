@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MIDNAT 2026 - Nytaarsshowet

if not exist "node_modules" (
  echo Installerer pakker for foerste gang...
  call npm.cmd install
  if errorlevel 1 (
    echo Kunne ikke installere pakker. Tjek at Node.js er installeret.
    pause
    exit /b 1
  )
)

echo Starter MIDNAT 2026 server...
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000/host"
node server.js
pause
