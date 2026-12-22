const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  onOpen: fn => { ipcRenderer.on('open', (_, name, data) => fn(name, data)); ipcRenderer.send('ready'); }
});
