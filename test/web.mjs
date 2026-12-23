// Prova il sito in Chrome: pagina iniziale, poi l'editor: modifica un PDF, lo scarica, poi riparte senza rete.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import { samplePdf, texts, editDates } from './common.mjs';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { let f = new URL(q.url, 'http://x').pathname.replace(/^\/modifica-pdf\//, ''); if (!f || f.endsWith('/')) f += 'index.html'; try { const b = await readFile(join('dist-web', f)); r.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8123);
const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] }), c = await b.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 800 } }), p = await c.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
const home = 'http://localhost:8123/modifica-pdf/'; await p.goto(home); assert.equal(await p.locator('text={{').count(), 0);
for (const w of [360, 720, 1200]) { await p.setViewportSize({ width: w, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la pagina iniziale esce dallo schermo a ' + w); }
for (const h of await p.$$eval('a[href^="#"]', l => l.map(a => a.getAttribute('href')))) assert.equal(await p.locator(h).count(), 1, h);
assert.deepEqual(await p.$$eval('img', l => l.filter(i => !i.alt).length), 0); await p.click('#apri'); await p.waitForURL('**/editor/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800);
await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); await editDates(p);
const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); assert.deepEqual(await texts(p, await readFile(await d.path())), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']);
srv.close(); srv.closeAllConnections(); await c.setOffline(true); await p.reload(); await p.click('#demo'); await p.waitForSelector('.pg .s'); assert.deepEqual(errors, []);
await b.close(); console.log('Prova web superata, anche senza rete.');
