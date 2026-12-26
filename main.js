const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// Složka vedle EXE / vedle main.js při vývoji
function getAppDir() {
  if (app.isPackaged) {
    return path.dirname(process.env.PORTABLE_EXECUTABLE_FILE || process.execPath);
  }
  return __dirname;
}

function getDbPath() {
  // Vlastní cesta z config.json (pouze Linux)
  if (process.platform !== 'win32') {
    try {
      const cfgPath = getConfigPath();
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        if (cfg.dbPath) return cfg.dbPath;
      }
    } catch (e) {}
    // Výchozí pro Linux: ~/.local/share/pruvodka-zbozi/database.json
    const dataHome = process.env.XDG_DATA_HOME || path.join(require('os').homedir(), '.local', 'share');
    return path.join(dataHome, 'pruvodka-zbozi', 'database.json');
  }
  return path.join(getAppDir(), 'data', 'database.json');
}

function getConfigPath() {
  if (process.platform !== 'win32') {
    // Linux: ~/.config/pruvodka-zbozi/config.json
    const configHome = process.env.XDG_CONFIG_HOME || path.join(require('os').homedir(), '.config');
    return path.join(configHome, 'pruvodka-zbozi', 'config.json');
  }
  return path.join(getAppDir(), 'config.json');
}

function loadConfig() {
  const configPath = getConfigPath();
  const defaults = {
    companyName: 'Průvodka zboží',
    primaryColor: '#2563eb',
    logoPath: null,
    windowTitle: 'Průvodka zboží'
  };
  try {
    // Vytvoř složku pokud neexistuje (důležité na Linuxu)
    const configDir = path.dirname(configPath);
    if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      return { ...defaults, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('Chyba čtení config.json:', e.message);
  }
  return defaults;
}

function getLogoDataUri(config) {
  if (!config.logoPath) return null;
  try {
    const logoDir = app.isPackaged
      ? path.dirname(process.env.PORTABLE_EXECUTABLE_FILE || process.execPath)
      : __dirname;
    const logoAbs = path.isAbsolute(config.logoPath)
      ? config.logoPath
      : path.join(logoDir, config.logoPath);
    if (!fs.existsSync(logoAbs)) return null;
    const ext = path.extname(logoAbs).toLowerCase().replace('.', '');
    const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const data = fs.readFileSync(logoAbs);
    return `data:${mime};base64,${data.toString('base64')}`;
  } catch (e) {
    return null;
  }
}

// database.json zůstává v původním formátu (materials, absEdges, products).
// Vše nové (služby) se ukládá zvlášť do databaseprace.json ve stejné složce.
const getExtraPath = (dbPath) => path.join(path.dirname(dbPath), 'databaseprace.json');

function readDb(dbPath) {
  const data = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
  const extra = getExtraPath(dbPath);
  if (fs.existsSync(extra)) {
    try {
      const x = JSON.parse(fs.readFileSync(extra, 'utf-8'));
      if (x.services && !data.services) data.services = x.services;
    } catch (e) { console.error('Chyba čtení databaseprace.json:', e.message); }
  }
  return data;
}

function writeDb(dbPath, jsonString) {
  const { services, ...base } = JSON.parse(jsonString);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(base, null, 2), 'utf-8');
  if (services) fs.writeFileSync(getExtraPath(dbPath), JSON.stringify({ services }, null, 2), 'utf-8');
}

function createWindow(config) {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: config.windowTitle || config.companyName,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false,
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => { win.show(); });

  const menu = Menu.buildFromTemplate([
    {
      label: 'Soubor',
      submenu: [
        { label: 'Otevřít jinou databázi...', click: () => win.webContents.executeJavaScript('openDatabaseFile()') },
        { type: 'separator' },
        { label: 'Uložit databázi (Ctrl+S)', accelerator: 'CmdOrCtrl+S', click: () => win.webContents.executeJavaScript('saveDatabase()') },
        { type: 'separator' },
        { role: 'quit', label: 'Zavřít' },
      ],
    },
    {
      label: 'Zobrazení',
      submenu: [
        { role: 'reload', label: 'Znovu načíst' },
        { role: 'toggleDevTools', label: 'Vývojářské nástroje' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Výchozí zoom' },
        { role: 'zoomIn', label: 'Přiblížit' },
        { role: 'zoomOut', label: 'Oddálit' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Celá obrazovka' },
      ],
    },
    {
      label: 'Tisk',
      submenu: [
        { label: 'Tisknout aktuální záložku', accelerator: 'CmdOrCtrl+P', click: () => win.webContents.print({ silent: false, printBackground: true }) },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(() => {
  const config = loadConfig();
  const logoDataUri = getLogoDataUri(config);

  // IPC: Vrátí config pro renderer (včetně aktuální dbPath na Linuxu)
  ipcMain.handle('config:get', () => ({
    ...config,
    logoDataUri,
    dbPath: config.dbPath || null,
  }));

  // IPC: Dialog pro výběr složky databáze (pouze Linux)
  ipcMain.handle('db:choose-dir', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Vyberte složku pro databázi',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || filePaths.length === 0) return { success: false, cancelled: true };
    return { success: true, dir: filePaths[0] };
  });

  // IPC: Uloží config.json vedle EXE
  ipcMain.handle('config:save', async (_event, newCfg) => {
    try {
      const configPath = getConfigPath();
      const toSave = {
        companyName: newCfg.companyName || 'Průvodka zboží',
        windowTitle: newCfg.windowTitle || newCfg.companyName || 'Průvodka zboží',
        primaryColor: newCfg.primaryColor || '#2563eb',
        logoPath: newCfg.logoPath || null,
        ...(process.platform !== 'win32' && newCfg.dbPath ? { dbPath: newCfg.dbPath } : {}),
      };
      fs.writeFileSync(configPath, JSON.stringify(toSave, null, 2), 'utf-8');
      // Aktualizuj interní config
      Object.assign(config, toSave);
      const newLogoUri = getLogoDataUri(config);
      // Aktualizuj titulek okna
      const wins = BrowserWindow.getAllWindows();
      if (wins.length > 0) wins[0].setTitle(toSave.windowTitle || toSave.companyName);
      return { success: true, logoDataUri: newLogoUri };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC: Načtení databáze
  ipcMain.handle('db:load', async () => {
    const dbPath = getDbPath();
    try {
      // Zajisti existenci složky data/
      const dataDir = path.dirname(dbPath);
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      if (!fs.existsSync(dbPath)) return { success: false, path: dbPath };
      const data = readDb(dbPath);
      return { success: true, data, path: dbPath };
    } catch (err) {
      return { success: false, error: err.message, path: dbPath };
    }
  });

  // IPC: Uložení databáze
  ipcMain.handle('db:save', async (_event, jsonString) => {
    const dbPath = getDbPath();
    try {
      const dataDir = path.dirname(dbPath);
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      writeDb(dbPath, jsonString);
      return { success: true, path: dbPath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC: Dialog pro otevření jiného JSON souboru
  ipcMain.handle('db:open-dialog', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Otevřít databázi',
      filters: [{ name: 'JSON soubory', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || filePaths.length === 0) return { success: false, cancelled: true };
    try {
      const data = readDb(filePaths[0]);
      return { success: true, data, path: filePaths[0] };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC: otevře dříve uložené PDF (z archivu)
  ipcMain.handle('pdf:open', async (_event, filePath) => {
    const { shell } = require('electron');
    try {
      if (!filePath || !fs.existsSync(filePath)) return { success: false, error: 'Soubor neexistuje' };
      const err = await shell.openPath(filePath);
      return err ? { success: false, error: err } : { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  });

  // IPC: Archiv průvodek – samostatný soubor archive.json vedle database.json
  // (database.json zůstává beze změny a kompatibilní)
  const getArchivePath = () => path.join(path.dirname(getDbPath()), 'archive.json');
  ipcMain.handle('archive:load', async () => {
    const p = getArchivePath();
    try {
      if (!fs.existsSync(p)) return { success: true, data: { version: 1, items: [] }, path: p };
      return { success: true, data: JSON.parse(fs.readFileSync(p, 'utf-8')), path: p };
    } catch (err) { return { success: false, error: err.message, path: p }; }
  });
  ipcMain.handle('archive:save', async (_event, jsonString) => {
    const p = getArchivePath();
    try {
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmp = p + '.tmp';
      fs.writeFileSync(tmp, jsonString, 'utf-8');
      fs.renameSync(tmp, p);
      return { success: true, path: p };
    } catch (err) { return { success: false, error: err.message }; }
  });

  // IPC: Vrátí aktuální cestu k DB
  ipcMain.handle('db:get-path', () => getDbPath());

  // IPC: Uložení PDF do Downloads
  ipcMain.handle('pdf:save-and-open', async (_event, base64data, fileName) => {
    const { shell, app } = require('electron');
    try {
      const downloadsDir = app.getPath('downloads');
      const filePath = path.join(downloadsDir, fileName);
      fs.writeFileSync(filePath, Buffer.from(base64data, 'base64'));
      await shell.openPath(filePath);
      return { success: true, path: filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  createWindow(config);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(config); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
