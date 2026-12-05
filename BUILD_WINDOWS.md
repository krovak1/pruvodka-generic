# Build Průvodka zboží na Windows

## Požadavky
- Node.js 18+ (https://nodejs.org)
- Git (volitelné)

## Postup

```bat
cd pruvodka-generic
npm install
npm run build:installer    <- NSIS setup.exe
npm run build:portable     <- portable .exe
```

Výsledky budou v `dist/`:
- `Pruvodka_Zbozi.exe` — portable (bez instalace)
- `Pruvodka_Zbozi_setup.exe` — installer

## Konfigurace (config.json vedle EXE)
```json
{
  "companyName": "Vaše Firma s.r.o.",
  "windowTitle": "Průvodka zboží – Vaše Firma",
  "primaryColor": "#2563eb",
  "logoPath": "logo.png"
}
```

## Nastavení v aplikaci
Karta ⚙️ Nastavení umožňuje změnit vše bez ruční editace config.json.
