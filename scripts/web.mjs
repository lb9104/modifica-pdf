// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Prepara il sito in dist-web/: la pagina iniziale (site/) e l'editor in editor/, installabile e utilizzabile senza rete.
import { cpSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const S = 'dist-web', D = `${S}/editor`, { version, programmi } = JSON.parse(readFileSync('package.json', 'utf8')); rmSync(S, { recursive: true, force: true });
cpSync('site', S, { recursive: true }); for (const f of readdirSync('app/vendor').filter(f => /\.woff2$|fonts\.css/.test(f))) cpSync(`app/vendor/${f}`, `${S}/font/${f}`);
for (const f of ['icon-192.png', 'apple-touch-icon.png']) cpSync(`web/${f}`, `${S}/${f}`);
cpSync('app/lingua.js', `${S}/lingua.js`);
// I programmi escono meno spesso del sito: GitHub indica l'ultima release uscita.
writeFileSync(`${S}/index.html`, readFileSync(`${S}/index.html`, 'utf8').replaceAll('{{versione}}', process.env.PROGRAMMI || programmi));
cpSync('app', D, { recursive: true }); cpSync('web', D, { recursive: true });
const head = '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png"><meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#1b1d24" media="(prefers-color-scheme:dark)">\n</head>';
let h = readFileSync(`${D}/index.html`, 'utf8'); if (h.split('</head>').length !== 2) throw Error('</head> non trovato');
h = h.replace('</head>', () => head).replace('</body>', () => `<script>if ('serviceWorker' in navigator) { // quando arriva una versione nuova la pagina si ricarica da sola, se non c'e' un documento aperto
  const old = navigator.serviceWorker.controller, el = i => document.getElementById(i); navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!old) return; if (el('app').hidden && el('back').hidden && !el('msg').textContent) location.reload(); else { el('note').hidden = false; el('note').firstChild.textContent = T('È uscita una nuova versione. Scarica il PDF, poi ricarica la pagina per usarla.'); } });
}</script>\n</body>`); writeFileSync(`${D}/index.html`, h);
const files = readdirSync(D, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !/LICENSE/.test(f.name) && !/^(core\.wasm|worker\.min|.*\.traineddata|.*\.bcmap)/.test(f.name)).map(f => `${f.parentPath}/${f.name}`.slice(D.length + 1)).sort(), sum = createHash('sha256');
for (const f of files) sum.update(f).update(readFileSync(`${D}/${f}`));
const ocr = createHash('sha256').update(readFileSync(`${D}/vendor/ocr/core.wasm.js`)).update(readFileSync(`${D}/vendor/ocr/ita.traineddata`)).digest('hex').slice(0, 8);
writeFileSync(`${D}/sw.js`, `// Copia locale dei file del programma: i PDF non passano mai da qui.
const OCR = 'modifica-pdf-editor-ocr-${ocr}', NAME = 'modifica-pdf-editor-${sum.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(['./', ...files])};
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('modifica-pdf-editor-') && n !== NAME && n !== OCR).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { // riconoscimento del testo e codifiche asiatiche pesano: si conservano solo dopo il primo uso
  if (n.ok && /\\/vendor\\/(ocr|pdfjs\\/cmaps)\\//.test(e.request.url)) { const k = n.clone(); e.waitUntil(caches.open(OCR).then(c => c.put(e.request, k))); } return n; }))); });
`); console.log(`Sito ${version} pronto in ${S}`);
