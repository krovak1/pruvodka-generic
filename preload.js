const { contextBridge, ipcRenderer } = require('electron');

// Bezpečný most mezi renderer procesem (HTML) a main procesem (Node.js)
contextBridge.exposeInMainWorld('electronAPI', {
  // Načte database.json ze složky vedle .exe
  loadDatabase: () => ipcRenderer.invoke('db:load'),

  // Uloží database.json do složky vedle .exe
  saveDatabase: (jsonString) => ipcRenderer.invoke('db:save', jsonString),

  // Otevře dialog pro výběr jiného JSON souboru
  openDatabaseDialog: () => ipcRenderer.invoke('db:open-dialog'),

  // Otevře dříve uložené PDF
  openPath: (p) => ipcRenderer.invoke('pdf:open', p),

  // Archiv průvodek (archive.json vedle database.json)
  loadArchive: () => ipcRenderer.invoke('archive:load'),
  saveArchive: (jsonString) => ipcRenderer.invoke('archive:save', jsonString),

  // Vrátí aktuální cestu k DB souboru
  getDbPath: () => ipcRenderer.invoke('db:get-path'),

  // Uloží PDF přes dialog a otevře ho
  savePdfAndOpen: (base64data, fileName) => ipcRenderer.invoke('pdf:save-and-open', base64data, fileName),

  // Vrátí konfiguraci aplikace (název firmy, barva, logo)
  getConfig: () => ipcRenderer.invoke('config:get'),

  // Uloží konfiguraci do config.json vedle EXE
  saveConfig: (cfg) => ipcRenderer.invoke('config:save', cfg),

  // Vrátí true pokud běžíme na Linuxu
  isLinux: () => process.platform === 'linux',

  // Umístění databáze
  getDbDir: () => ipcRenderer.invoke('dbdir:get'),
  changeDbDir: (toDefault) => ipcRenderer.invoke('dbdir:change', toDefault),
});
