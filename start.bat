@echo off
title Pruvodka
echo.
echo Spoustim aplikaci...
echo.

cd /d "%~dp0"

node --version >nul 2>&1
if errorlevel 1 goto nonode

if not exist node_modules (
    echo Prvni spusteni - stahuji zavislosti...
    npm install
)

npx electron .
goto end

:nonode
echo CHYBA: Node.js neni nainstalovan!
echo Stahni z: https://nodejs.org
pause

:end
