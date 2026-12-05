#!/bin/bash
# Spusteni aplikace Pruvodka
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "CHYBA: Node.js neni nainstalovan! https://nodejs.org"; exit 1; }
[ -d node_modules ] || { echo "Prvni spusteni - stahuji zavislosti..."; npm install; }
npx electron .
