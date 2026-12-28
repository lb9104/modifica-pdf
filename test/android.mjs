// Prova l'app Android su un emulatore gia' avviato e con l'app di prova installata.
import { _android } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { samplePdf, texts, editDates, editScan } from './common.mjs';
const PKG = 'io.github.lb9104.modificapdf', adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' });
// Preme un pulsante di sistema cercandolo per testo nella schermata.
async function tapText(re) {
  let x = '';
  for (let i = 0; i < 40; i++) {
    x = ''; try { x = adb('exec-out', 'uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml'); } catch { /* schermata in movimento */ }
    for (const n of x.match(/<node [^>]*>/g) || []) { const t = /\btext="([^"]*)"/.exec(n)?.[1], b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n); if (t && (re.test(t) || t === 'Wait') && /enabled="true"/.test(n) && b) { adb('shell', 'input', 'tap', String((+b[1] + +b[3]) / 2 | 0), String((+b[2] + +b[4]) / 2 | 0)); if (t !== 'Wait') return; break; } }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw Error(`Pulsante non trovato: ${re}. Testi a schermo: ${[...x.matchAll(/ text="([^"]+)"/g)].map(m => m[1]).join(' | ')} ${adb('shell', 'dumpsys window | grep mCurrentFocus')}`);
}
writeFileSync('/tmp/prova.pdf', await samplePdf()); adb('push', '/tmp/prova.pdf', '/data/local/tmp/prova.pdf'); adb('shell', `chmod 644 /data/local/tmp/prova.pdf; cat /data/local/tmp/prova.pdf | run-as ${PKG} sh -c "mkdir -p cache; cat > cache/prova.pdf"`);
adb('shell', `am start -W -n ${PKG}/.MainActivity -a android.intent.action.VIEW -d file:///data/data/${PKG}/cache/prova.pdf`);
const [dev] = await _android.devices(); dev.setDefaultTimeout(60000); const p = await (await dev.webView({ pkg: PKG })).page(), errors = []; p.on('pageerror', e => errors.push(e.message));
try {
  await p.waitForSelector('.pg .s'); await p.evaluate(() => Lingua.set('en')); assert.match(await p.textContent('#pno'), /^Page 1/); await p.evaluate(() => Lingua.set('it')); assert.match(await p.textContent('#pno'), /^Pagina 1/); assert.equal(await p.textContent('#fname'), 'prova.pdf'); await editDates(p);
  assert.equal(await p.evaluate(() => window.hasChanges()), true); await p.evaluate(() => document.querySelector('#save').click());
  await tapText(/^(save|salva)$/i); await p.waitForFunction(() => /Salvato/.test(document.querySelector('#note').textContent));
  assert.equal(await p.evaluate(() => window.hasChanges()), false);
  const f = adb('shell', 'find /sdcard/ /storage/emulated/0/ -name "prova-modificato*.pdf" 2>/dev/null').trim().split('\n')[0]; adb('pull', f, '/tmp/uscita.pdf');
  assert.deepEqual(await texts(p, readFileSync('/tmp/uscita.pdf')), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']); await editScan(p);
  // Condividi: si apre la finestra di sistema e il file messo da parte e' quello modificato.
  assert.ok(await p.isVisible('#share')); await p.evaluate(() => document.querySelector('#share').click());
  let focus = ''; for (let i = 0; i < 40 && !/chooser|resolver/i.test(focus); i++) { await new Promise(r => setTimeout(r, 1000)); focus = adb('shell', 'dumpsys window | grep mCurrentFocus'); } assert.match(focus, /chooser|resolver/i);
  writeFileSync('android-condividi.png', await dev.screenshot()); adb('shell', 'input', 'keyevent', 'BACK');
  const id = adb('shell', `run-as ${PKG} ls cache/condivisi`).trim().split(/\s+/).at(-1), sent = execFileSync('adb', ['exec-out', 'run-as', PKG, 'cat', `cache/condivisi/${id}`], { maxBuffer: 1e8 }); assert.match((await texts(p, sent))[0], /31\/01\/2027/);
  // Stampa: si apre la finestra di stampa del sistema.
  await p.evaluate(() => document.querySelector('#print').click()); focus = ''; for (let i = 0; i < 40 && !/printspooler/i.test(focus); i++) { await new Promise(r => setTimeout(r, 1000)); focus = adb('shell', 'dumpsys window | grep mCurrentFocus'); } assert.match(focus, /printspooler/i);
  writeFileSync('android-stampa.png', await dev.screenshot()); adb('shell', 'input', 'keyevent', 'BACK'); await new Promise(r => setTimeout(r, 1500));
  assert.deepEqual(errors, []);
  adb('logcat', '-c'); await p.evaluate(() => { document.querySelector('#info').click(); document.querySelector('#upd').click(); }); let log = '';
  for (let i = 0; i < 20 && !/START .*VIEW.*lb9104\.github\.io/.test(log); i++) { await new Promise(r => setTimeout(r, 500)); log = adb('logcat', '-d', '-s', 'ActivityTaskManager'); } assert.match(log, /START .*VIEW.*lb9104\.github\.io/);
  console.log('Prova Android superata.');
} finally { writeFileSync('android-schermo.png', await dev.screenshot()); }
await dev.close();
