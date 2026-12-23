// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Finestra per Windows, Mac e Linux: serve i file locali dallo schema app:// e non usa la rete.
const { app, BrowserWindow, Menu, dialog, protocol, session, ipcMain, shell, ShareMenu } = require('electron');
const fs = require('fs/promises');
const { rmSync } = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'app');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; base-uri 'none'; form-action 'none'";
let win = null, waiting = null, english = Intl.DateTimeFormat().resolvedOptions().timeZone !== 'Europe/Rome'; // poi vale la lingua scelta nella pagina
const t = (it, en) => english ? en : it;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const pdfArg = argv => argv.slice(1).find(a => /\.pdf$/i.test(a) && !a.startsWith('-'));

async function openPath(file) {
  if (!file || !win) return;
  try { const b = await fs.readFile(file); win.webContents.send('open', path.basename(file), b); }
  catch { dialog.showErrorBox('Modifica PDF', t('Non riesco ad aprire il file:\n', 'This file cannot be opened:\n') + file); }
}

function create(file) {
  win = new BrowserWindow({ width: 1280, height: 860, minWidth: 380, minHeight: 480, backgroundColor: '#ffffff', title: 'Modifica PDF', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // La pagina avvisa quando e' pronta: solo allora riceve il file passato da Esplora risorse.
  ipcMain.removeAllListeners('ready'); ipcMain.once('ready', () => { win.isReady = true; openPath(waiting || file); waiting = null; });
  let sure = false;
  win.on('close', async e => {
    if (sure) return; e.preventDefault();
    const dirty = await win.webContents.executeJavaScript('window.hasChanges?.() ?? false').catch(() => false);
    if (dirty && dialog.showMessageBoxSync(win, { type: 'question', message: t('Chiudere senza scaricare il PDF modificato?', 'Close without downloading the edited PDF?'), detail: t('Le modifiche andranno perse.', 'Your changes will be lost.'), buttons: [t('Annulla', 'Cancel'), t('Chiudi', 'Close')], defaultId: 0, cancelId: 0 }) !== 1) return;
    sure = true; win.close();
  });
  win.on('closed', () => { win = null; });
  win.loadURL('app://modifica-pdf/index.html');
}

async function openInto(f) { // apre un file nella finestra gia' presente, chiedendo prima se ci sono modifiche
  if (!win?.isReady) { waiting = f; if (!win && app.isReady()) create(); return; }
  if (win.isMinimized()) win.restore(); win.focus();
  const dirty = await win.webContents.executeJavaScript('window.hasChanges?.() ?? false').catch(() => false);
  if (dirty && dialog.showMessageBoxSync(win, { type: 'question', message: t('Aprire un altro PDF?', 'Open another PDF?'), detail: t('Le modifiche a quello aperto andranno perse.', 'Changes to the open one will be lost.'), buttons: [t('Annulla', 'Cancel'), t('Apri', 'Open')], defaultId: 0, cancelId: 0 }) !== 1) return;
  openPath(f);
}
// Mac: il menu Condividi vuole un file su disco. La copia sta in una cartella temporanea, tolta alla chiusura.
const shared = [];
ipcMain.handle('share', async (_, name, data) => {
  const dir = await fs.mkdtemp(path.join(app.getPath('temp'), 'modifica-pdf-condividi-')); shared.push(dir);
  const file = path.join(dir, path.basename(name)); await fs.writeFile(file, data);
  new ShareMenu({ filePaths: [file] }).popup({ window: win });
});
app.on('quit', () => { for (const d of shared) try { rmSync(d, { recursive: true, force: true }); } catch { /* la toglie il sistema */ } });
ipcMain.on('updates', () => shell.openExternal('https://lb9104.github.io/modifica-pdf/#scarica')); // si apre nel browser: il programma non si collega
ipcMain.on('language', (_, l) => { english = l !== 'it'; });
app.on('open-file', (e, f) => { e.preventDefault(); openInto(f); }); // Mac: doppio clic o "Apri con"

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_, argv) => { const f = pdfArg(argv); if (f) openInto(f); else if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    // Su Mac le scorciatoie Copia, Incolla ed Esci funzionano solo se c'e' un menu.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    protocol.handle('app', async req => {
      const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
      if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
      try { return new Response(await fs.readFile(p), { headers: { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'content-security-policy': CSP } }); } catch { return new Response('', { status: 404 }); }
    });
    const s = session.defaultSession;
    s.setPermissionRequestHandler((_, __, ok) => ok(false));
    s.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, cb) => cb({ cancel: true }));
    s.on('will-download', (_, item) => {
      if (process.env.MODIFICA_PDF_TEST_SAVE) item.setSavePath(process.env.MODIFICA_PDF_TEST_SAVE); // usato solo dal test automatico
      else item.setSaveDialogOptions({ title: t('Salva', 'Save'), defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
      const full = /-(modificato|edited)\.pdf$/.test(item.getFilename());
      item.once('done', (_, state) => { if (state === 'completed' && full) win?.webContents.executeJavaScript('window.markSaved()').catch(() => {}); });
    });
    create(pdfArg(process.argv));
  });
  app.on('window-all-closed', () => app.quit());
  app.on('activate', () => { if (!win && app.isReady()) create(); });
}
