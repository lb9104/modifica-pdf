// Prova di funzionamento: apre un PDF come farebbe il sistema, cambia il testo, evidenzia, salva e rilegge il risultato.
// Uso: node test/smoke.mjs [percorso dell'eseguibile]
import { _electron } from 'playwright-core';
import { samplePdf, texts, editDates, editScan } from './common.mjs';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const dir = mkdtempSync(join(tmpdir(), 'modifica-pdf-')), src = join(dir, 'prova.pdf'), out = join(dir, 'uscita.pdf');
writeFileSync(src, await samplePdf());
const exe = process.argv[2], extra = process.platform === 'linux' ? ['--no-sandbox'] : [];
const app = await _electron.launch({ executablePath: exe ? resolve(exe) : createRequire(import.meta.url)('electron'), args: exe ? [...extra, src] : [...extra, '.', src], env: { ...process.env, MODIFICA_PDF_TEST_SAVE: out }, timeout: 60000 });
const p = await app.firstWindow(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/special-words/.test(m.text()) && errors.push(m.text()));
await p.waitForSelector('.pg .s'); await p.evaluate(() => Lingua.set('it')); assert.equal(await p.textContent('#fname'), 'prova.pdf'); assert.match(await p.textContent('#pno'), /di 2/);
assert.equal(await p.evaluate(() => window.hasChanges()), false);
await editDates(p);
assert.equal(await p.evaluate(() => window.hasChanges()), true);
await p.click('#save'); for (let i = 0; i < 50 && !existsSync(out); i++) await p.waitForTimeout(100); await p.waitForTimeout(500);
assert.equal(await p.evaluate(() => window.hasChanges()), false);
assert.deepEqual(await texts(p, readFileSync(out)), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']);
await editScan(p); await p.evaluate(() => { document.querySelector('#save').click(); }); await p.waitForFunction(() => !window.hasChanges()); assert.match((await texts(p, readFileSync(out)))[0], /31\/01\/2027/);
// Stampa: le pagine arrivano alla finestra di sistema, qui sostituita.
await p.evaluate(() => { window.print = () => { window.printed = [...document.querySelectorAll('#paper img')].map(i => i.naturalWidth); }; }); await p.click('#print'); await p.waitForFunction(() => window.printed); assert.ok((await p.evaluate(() => window.printed)).every(w => w > 1000));
// Condividi c'e' solo su Mac, dove il file passa al menu di sistema.
assert.equal(await p.isVisible('#share'), process.platform === 'darwin');
if (process.platform === 'darwin') {
  await app.evaluate(({ ShareMenu }) => { ShareMenu.prototype.popup = () => { globalThis.popped = true; }; }); await p.click('#share'); for (let i = 0; i < 50 && !await app.evaluate(() => globalThis.popped); i++) await p.waitForTimeout(100); assert.equal(await app.evaluate(() => globalThis.popped), true);
  const T = await app.evaluate(({ app }) => app.getPath('temp')), dirs = readdirSync(T).filter(d => d.startsWith('modifica-pdf-condividi-')).flatMap(d => readdirSync(join(T, d)).map(f => join(T, d, f))); assert.equal(dirs.length, 1); assert.match(dirs[0], /-modificato\.pdf$/); assert.match((await texts(p, readFileSync(dirs[0])))[0], /31\/01\/2027/);
}
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
// "Cerca aggiornamenti" apre la pagina di download nel browser, senza che il programma si colleghi.
await app.evaluate(({ shell }) => { shell.openExternal = async u => { globalThis.opened = u; }; }); await p.evaluate(() => document.querySelector('#info').click()); assert.ok(await p.isVisible('#upd'));
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, '-info$1') });
await p.click('#upd'); await p.waitForTimeout(300); assert.equal(await app.evaluate(() => globalThis.opened), 'https://lb9104.github.io/modifica-pdf/#scarica'); await p.evaluate(() => document.querySelector('#dinfo').close());
// La lingua si cambia a documento aperto e vale anche per il nome del file e le finestre di sistema.
await p.click('#top .lingua>button'); await p.click('#top .lingua [data-l=en]'); assert.match(await p.textContent('#pno'), /^Page 1 of/); await p.evaluate(() => document.querySelector('#rr').click()); await p.waitForFunction(() => window.hasChanges()); await p.waitForTimeout(500);
await p.click('#save'); await p.waitForFunction(() => !window.hasChanges()); // il programma riconosce anche "-edited"
await p.evaluate(() => document.querySelector('#rr').click()); await p.waitForFunction(() => window.hasChanges()); await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = (_, o) => { globalThis.asked = o; return 0; }; }); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await p.waitForTimeout(500);
assert.deepEqual(await app.evaluate(() => [globalThis.asked.message, ...globalThis.asked.buttons]), ['Close without downloading the edited PDF?', 'Cancel', 'Close']); await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; });
await p.evaluate(() => localStorage.removeItem('lingua')); assert.deepEqual(errors, []); await app.close(); assert.deepEqual(readdirSync(tmpdir()).filter(d => d.startsWith('modifica-pdf-condividi-')), [], 'la copia condivisa resta su disco'); console.log('Prova superata.');
