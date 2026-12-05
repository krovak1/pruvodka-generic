@echo off
title Pruvodka - Windows Build
cd /d "%~dp0"

node --version >nul 2>&1
if errorlevel 1 (
    echo CHYBA: Node.js neni nainstalovan!
    pause
    exit /b 1
)

echo Instalace zavislosti...
call npm install
echo.
echo Build instalatoru a portable verze...
call npm run build:installer
call npm run build:portable
echo.
echo Hotovo - vysledky v adresari dist\
pause
