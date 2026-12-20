@echo off
setlocal
title bear
cd /d "%~dp0"
chcp 65001 >nul

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js isn't installed yet.
  echo  Get the "LTS" version from https://nodejs.org , install it, then open this file again.
  echo.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo  Your Node.js is too old. Install the LTS version from https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo  First start: installing what bear needs ^(takes a minute^)...
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 ( echo  The install failed. Check your internet and try again. & pause & exit /b 1 )
)

if not exist .env (
  copy /y .env.example .env >nul
  echo.
  echo  A settings file opened in Notepad: paste your bot token after DISCORD_TOKEN=
  echo  save it, close Notepad, then open start-bear.bat again.
  echo.
  notepad .env
  exit /b 0
)

:loop
node --no-warnings=ExperimentalWarning src\index.js
set code=%errorlevel%
if "%code%"=="0" exit /b 0
if "%code%"=="1" ( echo. & echo  bear stopped because of a setup problem ^(see above^). & pause & exit /b 1 )
echo.
echo  bear stopped ^(code %code%^). Starting again in 5 seconds... ^(close this window to stop^)
timeout /t 5 /nobreak >nul
goto loop
