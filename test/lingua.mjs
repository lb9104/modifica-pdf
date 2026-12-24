// Prova le due lingue: scelta automatica dal fuso orario, pulsante con la bandiera, testi tutti tradotti, documento intatto dopo il cambio.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { samplePdf } from './common.mjs';
const SAME = /^(PDF|Modifica PDF|Helvetica|Times|Courier|GitHub|Windows|Mac|Linux|Android|AppImage|Apple Silicon|Intel|\.deb)$/; // nomi uguali nelle due lingue
const missing = p => p.evaluate(() => [...Lingua.missing]).then(l => l.filter(t => !SAME.test(t)));
// Ogni testo passato a T() o plural() nel codice deve avere la traduzione, con le stesse parti variabili.
export function checkDictionary() {
  for (const [code, file] of [['app/index.html', 'app/inglese.js'], ['site/index.html', 'site/inglese.js']]) {
    const dict = {}; new Function('Lingua', readFileSync(file, 'utf8'))({ add: (_, d) => Object.assign(dict, d) });
    const s = readFileSync(code, 'utf8'), keys = [...s.matchAll(/\bT\('([^']*)'/g)].map(m => m[1]).concat([...s.matchAll(/plural\([^']*?'([^']*)', '([^']*)'\)/g)].flatMap(m => [m[1], m[2]]));
    assert.deepEqual(keys.filter(k => !(k in dict)), [], 'senza traduzione in ' + file); const vars = t => (t.match(/\{\w+\}/g) || []).sort().join();
    for (const [k, v] of Object.entries(dict)) assert.equal(vars(k), vars(v), k);
  }
}
const pick = async (p, host, l) => { await p.click(`${host} .lingua>button`); await p.click(`${host} .lingua [data-l=${l}]`); };
export async function checkLanguages(browser, home) {
  checkDictionary(); const open = (timezoneId, width = 1200) => browser.newContext({ timezoneId, serviceWorkers: 'block', acceptDownloads: true, viewport: { width, height: 800 } });
  // la lingua dipende dal paese del dispositivo, non da quella del browser
  await Promise.all([['Europe/Rome', 'it'], ['Europe/Paris', 'en'], ['America/New_York', 'en'], ['Asia/Tokyo', 'en']].map(async ([tz, l]) => {
    const c = await open(tz), p = await c.newPage(); for (const [u, sel, it, en] of [['', 'h1', /^Riscrivi il testo/, /^Rewrite the text/], ['editor/', '#drop h2', /^Trascina qui/, /^Drop your PDF/]]) { await p.goto(home + u); assert.match(await p.textContent(sel), l === 'it' ? it : en, tz); assert.equal(await p.getAttribute('html', 'lang'), l); } await c.close();
  }));
  await Promise.all([390, 1200].map(async w => {
    const c = await open('Europe/Paris', w), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(home); assert.deepEqual(await missing(p), []);
    assert.equal(await p.getAttribute('footer a', 'href'), 'https://github.com/lb9104/modifica-pdf/blob/main/docs/en/guide.md'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la pagina iniziale inglese esce dallo schermo a ' + w);
    for (const i of await p.$$('img')) { await i.scrollIntoViewIfNeeded(); await p.waitForFunction(x => x.complete && x.naturalWidth > 0, i); }
    await pick(p, 'header', 'it'); assert.match(await p.textContent('h1'), /^Riscrivi/); await p.goto(home + 'editor/'); assert.match(await p.textContent('#drop h2'), /^Trascina/, 'la scelta fatta sul sito vale anche per l\'editor'); await pick(p, '#start', 'en');
    await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); await p.waitForFunction(() => document.querySelector('.pg canvas'));
    const inTop = () => p.evaluate(() => { const r = document.querySelector('#top .lingua').getBoundingClientRect(), f = document.querySelector('#fname').getBoundingClientRect(); return r.right <= innerWidth && innerWidth - r.right < 20 && f.width >= 40; }); assert.ok(await inTop(), 'bandiera fuori posto a ' + w);
    await p.click('.s[aria-label^="Edit: Scadenza"]'); await p.fill('#val', 'Ciao'); await p.click('#editor .main'); await p.waitForFunction(() => /Changes \(1\)/.test(document.querySelector('#sh').textContent));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-inglese-${w}$1`) });
    await pick(p, '#top', 'it'); assert.equal(await p.textContent('#sh'), 'Modifiche (1)'); assert.match(await p.textContent('#pno'), /^Pagina 1 di 2/); assert.match(await p.textContent('#list'), /CiaoTesto modificato, pagina 1Ripristina/); assert.ok(await inTop()); assert.ok(await p.$('.s[aria-label="Modifica: Ciao"]'));
    if (process.env.SHOT) { await p.click('#top .lingua>button'); await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-menu-${w}$1`) }); await p.keyboard.press('Escape'); }
    await pick(p, '#top', 'en'); assert.match(await p.textContent('#list'), /CiaoText edited, page 1Restore/);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); assert.equal(d.suggestedFilename(), 'prova-edited.pdf'); assert.equal(await p.evaluate(() => window.hasChanges()), false);
    // tutti i comandi con un messaggio, in inglese e poi in italiano mentre il messaggio e' visibile
    await p.evaluate(() => document.querySelector('#fdet').click()); await p.waitForFunction(() => /^No fields/.test(document.querySelector('#note').textContent)); await pick(p, '#top', 'it'); assert.match(await p.textContent('#note'), /^Non ho trovato campi/); await pick(p, '#top', 'en');
    for (const [b, d] of [['comp', 'dcomp'], ['spl', 'dspl'], ['add', 'dadd'], ['tocr', 'docr']]) { await p.evaluate(i => document.querySelector('#' + i).click(), b); if (process.env.SHOT && w === 390) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-${d}$1`) }); if (b === 'spl') { await p.click('#gospl'); await p.waitForFunction(() => /2 files ready/.test(document.querySelector('#splmsg').textContent)); assert.match(await p.textContent('#parts'), /prova-page-1\.pdf/); } await p.evaluate(i => document.querySelector('#' + i).close(), d); }
    await p.reload(); assert.match(await p.textContent('#drop h2'), /^Drop your PDF/);
    assert.match(await p.textContent('#vers'), /^Version \d+\.\d+\.\d+$/); assert.ok(await p.evaluate(() => { const r = document.querySelector('#vers').getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight && innerHeight - r.bottom < 40 && [...document.querySelectorAll('#start button:not([hidden]),#start label')].every(e => { const q = e.getBoundingClientRect(); return !q.height || q.bottom <= r.top || q.left >= r.right; }); }), 'versione in basso, senza coprire altro, a ' + w);
    await p.click('#info'); assert.ok(await p.isHidden('#upd'), 'sul sito gli aggiornamenti sono automatici'); await p.click('[data-lic="licenze.txt"]'); await p.waitForFunction(() => /^Modifica PDF includes/.test(document.querySelector('#lic').textContent)); await p.click('#dinfo .main');
    await p.click('#demo'); await p.waitForSelector('.pg .s'); assert.match(await p.textContent('#fname'), /sample letter/); assert.ok(await p.$('.s[aria-label*="annual meeting"]')); assert.deepEqual(await missing(p), []); assert.deepEqual(errors, []); await c.close();
  }));
}
