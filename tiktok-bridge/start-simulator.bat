@echo off
title Pha Troi - TikTok Live Bridge (DEMO SIMULATOR)
cd /d "%~dp0"

if not exist "node_modules" (
  echo [Pha Troi] Installing dependencies for the first time...
  call npm install
)

echo.
echo [Pha Troi] Starting TikTok Live Bridge in DEMO SIMULATOR mode on ws://localhost:8788 ...
echo [Pha Troi] Open OBS Browser Source: https://phatroi.com/?mode=live^&bridge=ws://localhost:8788
echo.
call npm run demo
pause
