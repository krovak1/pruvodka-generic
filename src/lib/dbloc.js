// Umístění databáze, které si uživatel vybírá sám (při prvním spuštění nebo v Nastavení).
const fs = require('fs');
const path = require('path');

module.exports = ({ app, dialog, BrowserWindow, getConfigPath, getDefaultDbPath }) => {
  const readCfg = () => {
    try { return JSON.parse(fs.readFileSync(getConfigPath(), 'utf-8')); } catch (e) { return {}; }
  };
  const writeCfg = (patch) => {
    const cfg = { ...readCfg(), ...patch };
    delete cfg.dbPath; // nahrazeno klíčem dbDir
    fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
    fs.writeFileSync(getConfigPath(), JSON.stringify(cfg, null, 2), 'utf-8');
  };
  // starší nastavení "dbPath" mohlo být složka i soubor
  const chosenDir = () => {
    const c = readCfg();
    if (c.dbDir) return c.dbDir;
    if (c.dbPath) return /\.json$/i.test(c.dbPath) ? path.dirname(c.dbPath) : c.dbPath;
    return null;
  };

  let useDefault = false; // jen pro tento běh, když vybraná složka není dostupná
  const getDbPath = () => {
    const dir = useDefault ? null : chosenDir();
    return dir ? path.join(dir, 'database.json') : getDefaultDbPath();
  };

  // Přepne složku; do prázdné složky zkopíruje současná data (originály zůstanou)
  const setDir = (dir) => {
    const from = path.dirname(getDbPath());
    const to = dir || path.dirname(getDefaultDbPath());
    fs.mkdirSync(to, { recursive: true });
    const copy = (f) => {
      const a = path.join(from, f), b = path.join(to, f);
      if (a !== b && fs.existsSync(a) && !fs.existsSync(b)) fs.copyFileSync(a, b);
    };
    if (!fs.existsSync(path.join(to, 'database.json'))) { copy('database.json'); copy('databaseprace.json'); }
    copy('archive.json');
    writeCfg({ dbDir: dir || null, dbAsked: true });
    useDefault = false;
  };

  const pickDir = async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Vyberte složku pro databázi',
      properties: ['openDirectory', 'createDirectory'],
    });
    return canceled || !filePaths.length ? null : filePaths[0];
  };

  const askOnStart = async () => {
    const dir = chosenDir();
    const missing = dir && !fs.existsSync(dir);
    if (!missing && (dir || readCfg().dbAsked)) return;
    const { response } = await dialog.showMessageBox({
      type: missing ? 'warning' : 'question',
      title: 'Umístění databáze',
      message: missing ? 'Složka s databází není dostupná' : 'Kde má být uložená databáze?',
      detail: missing
        ? `${dir}\n\nVyberte jinou složku, nebo tentokrát pokračujte s výchozím umístěním.`
        : `Výchozí umístění:\n${path.dirname(getDbPath())}\n\nPokud ve vybrané složce už database.json je, použije se. Změnit to můžete i později v Nastavení.`,
      buttons: ['Vybrat složku…', missing ? 'Tentokrát výchozí' : 'Ponechat výchozí'],
      defaultId: 0, cancelId: 1, noLink: true,
    });
    const picked = response === 0 ? await pickDir() : null;
    if (picked) setDir(picked);
    else if (missing) useDefault = true;
    else writeCfg({ dbAsked: true });
  };

  // IPC pro Nastavení
  const register = (ipcMain, supported) => {
    ipcMain.handle('dbdir:get', () => ({ supported, dir: path.dirname(getDbPath()), custom: !!chosenDir() }));
    ipcMain.handle('dbdir:change', async (_e, toDefault) => {
      try {
        const dir = toDefault ? null : await pickDir();
        if (!toDefault && !dir) return { success: false, cancelled: true };
        setDir(dir);
        const win = BrowserWindow.getAllWindows()[0];
        if (win) setTimeout(() => win.reload(), 100);
        return { success: true };
      } catch (e) { return { success: false, error: e.message }; }
    });
  };

  return { getDbPath, askOnStart, register };
};
