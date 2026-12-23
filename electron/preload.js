// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  onOpen: fn => { ipcRenderer.on('open', (_, name, data) => fn(name, data)); ipcRenderer.send('ready'); },
  updates: () => ipcRenderer.send('updates'),
  language: l => ipcRenderer.send('language', l),
  ...(process.platform === 'darwin' && { share: (name, data) => ipcRenderer.invoke('share', name, data) }) // solo Mac ha un menu di condivisione
});
