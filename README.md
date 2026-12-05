# Průvodka zboží

Univerzální aplikace pro průvodky řezaného materiálu (Electron).

## Konfigurace

Umístěte `config.json` vedle spustitelného souboru (EXE / AppImage):

```json
{
  "companyName": "Vaše Firma s.r.o.",
  "windowTitle": "Průvodka zboží – Vaše Firma",
  "primaryColor": "#2563eb",
  "logoPath": "logo.png"
}
```

## Data

Databáze se ukládá do složky `data/` vedle EXE — ideální pro síťové sdílení.

## Sestavení

```bash
npm install
npx electron-builder --linux deb rpm --win nsis portable
```
