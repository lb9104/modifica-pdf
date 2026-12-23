// Prova di funzionamento: apre un PDF come farebbe il sistema, cambia il testo, evidenzia, salva e rilegge il risultato.
// Uso: node test/smoke.mjs [percorso dell'eseguibile]
import { _electron } from 'playwright-core';
import { samplePdf, texts, editDates, editScan } from './common.mjs';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const dir = mkdtempSync(join(tmpdir(), 'modifica-pdf-')), src = join(dir, 'prova.pdf'), out = join(dir, 'uscita.pdf');
writeFileSync(src, await samplePdf());
const exe = process.argv[2], extra = process.platform === 'linux' ? ['--no-sandbox'] : [];
const app = await _electron.launch({ executablePath: exe ? resolve(exe) : createRequire(import.meta.url)('electron'), args: exe ? [...extra, src] : [...extra, '.', src], env: { ...process.env, MODIFICA_PDF_TEST_SAVE: out }, timeout: 60000 });
const p = await app.firstWindow(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/special-words/.test(m.text()) && errors.push(m.text()));
await p.waitForSelector('.pg .s'); assert.equal(await p.textContent('#fname'), 'prova.pdf'); assert.match(await p.textContent('#pno'), /di 2/);
assert.equal(await p.evaluate(() => window.hasChanges()), false);
await editDates(p);
assert.equal(await p.evaluate(() => window.hasChanges()), true);
await p.click('#save'); for (let i = 0; i < 50 && !existsSync(out); i++) await p.waitForTimeout(100); await p.waitForTimeout(500);
assert.equal(await p.evaluate(() => window.hasChanges()), false);
assert.deepEqual(await texts(p, readFileSync(out)), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']);
await editScan(p); await p.evaluate(() => { document.querySelector('#save').click(); }); await p.waitForFunction(() => !window.hasChanges()); assert.match((await texts(p, readFileSync(out)))[0], /31\/01\/2027/);
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
assert.deepEqual(errors, []); await app.close(); console.log('Prova superata.');
