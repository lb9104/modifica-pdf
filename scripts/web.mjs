// Prepara in dist-web/ la versione per il sito: installabile come app e utilizzabile senza rete.
import { cpSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const D = 'dist-web'; rmSync(D, { recursive: true, force: true }); cpSync('app', D, { recursive: true }); cpSync('web', D, { recursive: true });
const head = '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png"><meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#161616" media="(prefers-color-scheme:dark)">\n</head>';
let h = readFileSync(`${D}/index.html`, 'utf8'); if (h.split('</head>').length !== 2) throw Error('</head> non trovato');
h = h.replace('</head>', () => head).replace('</body>', () => "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n</body>"); writeFileSync(`${D}/index.html`, h);
const files = readdirSync(D, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !/LICENSE/.test(f.name)).map(f => `${f.parentPath}/${f.name}`.slice(D.length + 1)).sort(), sum = createHash('sha256');
for (const f of files) sum.update(f).update(readFileSync(`${D}/${f}`));
writeFileSync(`${D}/sw.js`, `// Copia locale dei file del programma: i PDF non passano mai da qui.
const NAME = 'modifica-pdf-${sum.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(['./', ...files])};
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('modifica-pdf-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
`); console.log('dist-web:', files.length + 1, 'file');
