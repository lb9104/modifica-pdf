// La versione di prova /test/ e il sito pubblico stanno sullo stesso indirizzo: nessuna delle due deve toccare i dati dell'altra.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { samplePdf } from './common.mjs';
export async function checkTest(browser, home) {
  const d = mkdtempSync(join(tmpdir(), 'modifica-pdf-test-')); execFileSync(process.execPath, ['scripts/test.mjs', 'dist-web', join(d, 'test'), '0']); cpSync(join(d, 'test'), 'dist-web/test', { recursive: true }); rmSync(d, { recursive: true });
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', viewport: { width: 390, height: 800 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  const ready = async u => { await p.goto(u); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration()).active?.state === 'activated'); }, names = () => p.evaluate(async () => (await caches.keys()).sort()), pill = s => p.evaluate(s => getComputedStyle(document.querySelector(s), s === 'header b' ? '::after' : '::before').content, s);
  await ready(home + 'editor/'); const old = await names(); assert.equal(old.length, 1); assert.equal(await pill('#start'), 'none'); assert.equal(await p.locator('meta[name=robots]').count(), 0);
  await ready(home + 'test/editor/'); const both = await names(); assert.equal(both.length, 2, both.join()); assert.ok(both.includes(old[0]), 'la prova ha cancellato la copia del sito pubblico');
  assert.equal(await pill('#start'), '"TEST"'); assert.equal(await p.getAttribute('meta[name=robots]', 'content'), 'noindex,nofollow');
  await p.evaluate(() => Lingua.set('en'));
  assert.deepEqual(await p.evaluate(() => [localStorage.getItem('lingua'), localStorage.getItem('test-lingua')]), [null, 'en']); // la lingua scelta nella prova non cambia il sito
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, '-test-inizio$1') });
  await p.setInputFiles('#file', { name: 'un-nome-di-file-piuttosto-lungo.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); assert.equal(await pill('#top'), '"TEST"');
  assert.ok(await p.evaluate(() => { const t = document.querySelector('#top'); return t.scrollWidth <= t.clientWidth && document.querySelector('#fname').offsetWidth > 40; }), 'la scritta TEST non entra nella barra'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, '-test-aperto$1') });
  await p.goto(home + 'test/'); assert.equal(await pill('header b'), '"TEST"'); await p.setViewportSize({ width: 360, height: 700 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, '-test-sito$1') });
  await p.click('#apri'); await p.waitForURL('**/test/editor/'); // dalla prova si resta nella prova
  await ready(home + 'editor/'); assert.deepEqual(await names(), both); assert.equal(await p.evaluate(() => Lingua.now), 'it'); assert.deepEqual(errors, []); await c.close();
}
