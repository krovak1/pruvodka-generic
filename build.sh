#!/bin/bash
# Build script pro Pruvodka - Linux (DEB + RPM)

set -e

echo "==================================="
echo "  Pruvodka - Linux Build"
echo "==================================="
echo ""

# Kontrola Node.js a npm
if ! command -v node &> /dev/null; then
    echo "CHYBA: Node.js neni nainstalovan!"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "CHYBA: npm neni nainstalovan!"
    exit 1
fi

echo "Node.js: $(node --version)"
echo "npm:     $(npm --version)"
echo ""

# Instalace závislostí
echo "Instalace zavislosti..."
npm install
echo ""

# Build DEB
echo "--- Build DEB balicku ---"
npm run build:deb
echo ""

# Build RPM
echo "--- Build RPM balicku ---"
npm run build:rpm
echo ""

echo "==================================="
echo "  Build dokoncen!"
echo "==================================="
echo ""
echo "Vysledky v adresari dist/:"
ls -lh dist/*.deb dist/*.rpm 2>/dev/null || echo "(soubory nenalezeny)"
