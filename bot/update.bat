@echo off
rem Gets the newest bear from GitHub (if this folder came from git) and updates its packages.
cd /d "%~dp0"
set GITOK=0
where git >nul 2>nul && if exist ..\.git set GITOK=1
if "%GITOK%"=="1" (
  git -C .. pull --ff-only
) else (
  echo  This folder isn't a git copy: download the newest zip from https://github.com/cukeees/bear and copy it over this folder ^(keep .env and data\^).
)
call npm install --omit=dev --no-audit --no-fund
echo.
echo  Done. Restart bear ^(close its window and open start-bear.bat^), or type "restart" in the dashboard terminal.
pause
