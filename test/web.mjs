// Prova il sito in Chrome: pagina iniziale, poi l'editor: modifica un PDF, lo scarica, poi riparte senza rete.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import { samplePdf, texts, editDates, editScan, assertGone, trickyPdf, checkTricky, formPdf, fillForms, checkForms, coveredPdf, checkCovered, checkEarly } from './common.mjs';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { let f = new URL(q.url, 'http://x').pathname.replace(/^\/modifica-pdf\//, ''); if (!f || f.endsWith('/')) f += 'index.html'; try { const b = await readFile(join('dist-web', f)); r.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8123);
const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] }), c = await b.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 800 } }), p = await c.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/special-words/.test(m.text()) && errors.push(m.text()));
const home = 'http://localhost:8123/modifica-pdf/'; await p.goto(home); assert.equal(await p.locator('text={{').count(), 0);
for (const w of [360, 720, 1200]) { await p.setViewportSize({ width: w, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la pagina iniziale esce dallo schermo a ' + w); }
for (const h of await p.$$eval('a[href^="#"]', l => l.map(a => a.getAttribute('href')))) assert.equal(await p.locator(h).count(), 1, h);
assert.deepEqual(await p.$$eval('img', l => l.filter(i => !i.alt).length), 0); await p.click('#apri'); await p.waitForURL('**/editor/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800);
await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); await editDates(p);
const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); assert.deepEqual(await texts(p, await readFile(await d.path())), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']);
await assertGone(await readFile(await d.path()), '21/12/2026');
await p.setInputFiles('#file', { name: 'casi.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await trickyPdf()) }); await p.waitForFunction(() => document.querySelector('#fname').textContent === 'casi.pdf' && document.querySelector('.pg .s'));
await p.click('#tfind'); await p.fill('#find', 'vecchio'); await p.fill('#repl', 'nuovo e decisamente lungo'); await p.waitForFunction(() => /2 risultati/.test(document.querySelector('#count').textContent)); await p.click('#all'); await p.waitForTimeout(1200);
const [t] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); await checkTricky(p, await readFile(await t.path()));
await p.setInputFiles('#file', { name: 'coperto.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await coveredPdf(p)) }); await p.click('.s[aria-label="Modifica: Ricarica"]'); await p.fill('#val', 'Ri'); await p.click('#editor .main'); await p.waitForTimeout(1500); const [k] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); await checkCovered(p, await readFile(await k.path()));
await fillForms(p, await formPdf()); const [m] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); await checkForms(p, await readFile(await m.path())); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
await editScan(p); const [s] = await Promise.all([p.waitForEvent('download'), p.click('#save')]), sb = await readFile(await s.path()), st = (await texts(p, sb))[0]; await assertGone(sb, '21/12/2026');
for (const t of ['Glicine', 'Gentile', '31/01/2027', 'segreteria']) assert.ok(st.includes(t), `manca "${t}" in ${st}`); assert.ok(!st.includes('21/12/2026'));
for (const late of ['pdf-lib.min.js', 'pdfjs.mjs']) for (const [drop, w] of [[false, 390], [true, 1200]]) await checkEarly(b, home + 'editor/', late, drop, w);
srv.close(); srv.closeAllConnections(); await c.setOffline(true); p.on('dialog', d => d.accept()); await p.reload(); await p.click('#info'); await p.click('[data-lic="licenze.txt"]'); await p.waitForFunction(() => /Leptonica/.test(document.querySelector('#lic').textContent)); await p.click('#dinfo .main'); await p.click('#demo'); await p.waitForSelector('.pg .s'); await editScan(p); assert.deepEqual(errors, []);
await b.close(); console.log('Prova web superata, anche senza rete.');
