@echo off
title Pha Troi - TikTok Live Bridge (LIVE MODE)
cd /d "%~dp0"

if not exist "node_modules" (
  echo [Pha Troi] Installing dependencies for the first time...
  call npm install
)

set "TIKTOK_USER=%~1"
if "%TIKTOK_USER%"=="" (
  echo.
  set /p TIKTOK_USER=Enter TikTok username (without @, e.g. phatroi_official): 
)

if "%TIKTOK_USER%"=="" (
  echo [Pha Troi] No username provided. Exiting.
  pause
  exit /b 1
)

echo.
echo [Pha Troi] Connecting to TikTok LIVE @%TIKTOK_USER% on ws://localhost:8788 ...
echo [Pha Troi] OBS URL: https://phatroi.com/?mode=live^&room=%TIKTOK_USER%^&bridge=ws://localhost:8788
echo.
call npx tsx src/server.ts --room %TIKTOK_USER%
pause
