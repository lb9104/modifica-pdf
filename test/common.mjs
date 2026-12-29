import { PDFDocument, PDFName, PDFOperator, PDFRawStream, StandardFonts, rgb } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
export async function samplePdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (const n of [1, 2]) d.addPage([595, 842]).drawText(`Scadenza 21/12/2026 pagina ${n}`, { x: 60, y: 700, size: 14, font: f });
  return d.save();
}
export const texts = (p, bytes) => p.evaluate(async b64 => { const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) }).promise, t = []; for (let i = 1; i <= doc.numPages; i++) t.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join('')); return t; }, Buffer.from(bytes).toString('base64'));
// Cambia le date con "Trova e sostituisci" usando i comandi della pagina.
export async function editDates(p) {
  await p.evaluate(() => document.querySelector('#tfind').click()); await p.fill('#find', '21/12/2026'); await p.fill('#repl', '21/01/2027');
  await p.waitForFunction(() => /2 risultati/.test(document.querySelector('#count').textContent)); await p.evaluate(() => document.querySelector('#all').click()); await p.waitForTimeout(1500);
}
// Apre una scansione inventata, riconosce il testo e cambia la data.
export async function editScan(p) {
  await p.evaluate(u => window.receivePdf('scansione.pdf', u), 'data:application/pdf;base64,' + readFileSync('test/scansione.pdf').toString('base64')); await p.waitForFunction(() => document.querySelector('#fname').textContent === 'scansione.pdf' && document.querySelector('.pg canvas'));
  await p.evaluate(() => document.querySelector('#nocr').click()); await p.evaluate(() => document.querySelector('#goocr').click()); await p.waitForFunction(() => !document.querySelector('#docr').open, null, { timeout: 180000 });
  await p.evaluate(() => { document.querySelector('#tfind').click(); }); await p.fill('#find', '21/12/2026'); await p.fill('#repl', '31/01/2027'); await p.waitForFunction(() => /1 risultato/.test(document.querySelector('#count').textContent)); await p.evaluate(() => document.querySelector('#all').click()); await p.waitForTimeout(3000);
  assert.match(await p.textContent('#list'), /la tessera scade il 31\/01\/2027 e si rinnova in segreteria/);
}
// Il testo sostituito non deve restare in nessun oggetto del file, nemmeno in quelli non usati.
export async function assertGone(bytes, text) {
  const d = await PDFDocument.load(bytes), h = Buffer.from(text).toString('hex');
  for (const [r, o] of d.context.enumerateIndirectObjects()) if (o instanceof PDFRawStream) { let s = Buffer.from(o.contents); try { s = inflateSync(s); } catch { /* non compresso */ } s = s.toString('latin1'); assert.ok(!s.includes(text) && !s.toLowerCase().includes(h), 'testo vecchio ancora presente in ' + r); }
}
// Testo coperto da un riquadro e testo dentro una cella ritagliata: due casi che una riscrittura ingenua rovina.
export async function trickyPdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([400, 300]); p.drawText(' ', { x: 1, y: 1, size: 1, font: f });
  const k = p.node.Resources().lookup(PDFName.of('Font')).keys()[0].asString();
  const s = `1 0 0 rg BT ${k} 20 Tf 40 240 Td (Codice vecchio) Tj ET 0 g 30 230 180 34 re f q 40 100 90 30 re W n BT ${k} 20 Tf 45 108 Td (vecchio) Tj ET Q`;
  p.node.set(PDFName.of('Contents'), d.context.register(d.context.flateStream(s))); return d.save();
}
export async function checkTricky(p, bytes) { // pixel neri fuori dal riquadro, bianchi dentro
  const [white, outside] = await p.evaluate(async b64 => { const v = await (await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) }).promise).getPage(1), vp = v.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d'); await v.render({ canvasContext: g, viewport: vp }).promise; const n = (x, y, w, h, t) => { const d = g.getImageData(x, y, w, h).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (t(d[i])) k++; return k; }; return [n(64, 76, 352, 60, v => v > 60), n(270, 350, 200, 60, v => v < 100)]; }, Buffer.from(bytes).toString('base64'));
  assert.equal(white, 0, 'il testo coperto e\' ricomparso'); assert.ok(outside > 50, 'il testo lungo e\' tagliato dalla cella');
}
// Moduli: campi veri nella prima pagina, un modulo soltanto disegnato (su pagina ruotata) nella seconda.
export async function formPdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), a = d.addPage([595, 842]), F = d.getForm();
  const t = F.createTextField('nome'); t.setText('Valore vecchio'); t.addToPage(a, { x: 60, y: 700, width: 200, height: 22, font: f }); F.createCheckBox('socio').addToPage(a, { x: 60, y: 660, width: 14, height: 14 });
  const r = F.createRadioGroup('rata'); r.addOptionToPage('mensile', a, { x: 60, y: 630, width: 14, height: 14 }); r.addOptionToPage('annuale', a, { x: 100, y: 630, width: 14, height: 14 });
  const c = F.createDropdown('corso'); c.addOptions(['Potatura', 'Semina']); c.addToPage(a, { x: 60, y: 590, width: 200, height: 22, font: f });
  const b = d.addPage([842, 595]), { degrees } = await import('pdf-lib'), say = (s, x, y) => b.drawText(s, { x: 842 - y, y: x, size: 11, font: f, rotate: degrees(90) }), box = (x, y, w, h) => b.drawRectangle({ x: 842 - y - h, y: x, width: h, height: w, borderWidth: 1, opacity: 0 }); b.setRotation(degrees(90));
  say('Cognome ______________________________', 60, 700); say('Codice', 60, 650); for (let i = 0; i < 6; i++) box(120 + i * 18, 645, 18, 18); box(60, 600, 10, 10); say('Accetto le condizioni', 80, 601); box(60, 480, 400, 80); say('Indice del documento ........................ 3', 60, 440);
  return d.save();
}
export async function fillForms(p, bytes) {
  await p.evaluate(u => window.receivePdf('modulo.pdf', u), 'data:application/pdf;base64,' + Buffer.from(bytes).toString('base64')); await p.waitForFunction(() => document.querySelector('#fname').textContent === 'modulo.pdf' && document.querySelector('.pg canvas'));
  await p.evaluate(() => document.querySelector('#fdet').click()); await p.waitForFunction(() => !document.querySelector('#fdet').disabled); assert.match(await p.textContent('#note'), /4 campi modulo presenti nel PDF, 5 spazi/);
  const f = n => p.locator(`.f[aria-label^="${n}"]`).first(), type = async (n, v) => { await f(n).click(); await p.fill('#fdval', v); await p.click('#fdone'); await p.waitForTimeout(400); };
  await type('nome', 'Lorena Bianchi'); await f('socio').click(); await p.waitForTimeout(400); await p.locator('.f[aria-label="rata"]').nth(1).click(); await p.waitForTimeout(400); await f('corso').click(); await p.selectOption('#fdval', 'Semina'); await p.click('#fdone'); await p.waitForTimeout(400);
  await p.locator('.th').nth(1).click(); await p.waitForTimeout(400); await type('Cognome', 'Verdi'); await type('Codice', 'AB12CD'); await f('Accetto').click(); await p.waitForTimeout(400); assert.match(await p.textContent('#fhint'), /Compilati 7 di 9/);
}
export async function checkForms(p, bytes) {
  const d = await PDFDocument.load(bytes), F = d.getForm(); assert.equal(F.getTextField('nome').getText(), 'Lorena Bianchi'); assert.ok(F.getCheckBox('socio').isChecked()); assert.equal(F.getRadioGroup('rata').getSelected(), 'annuale'); assert.deepEqual(F.getDropdown('corso').getSelected(), ['Semina']);
  const t = (await texts(p, bytes))[1]; assert.match(t, /Verdi/); assert.match(t.replace(/\s/g, ''), /AB12CD/); await assertGone(bytes, 'Valore vecchio');
}
// Pagina visibile come immagine, con il testo vero nascosto sotto: la modifica deve vedersi.
export async function coveredPdf(p) {
  const png = await p.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 600; c.height = 200; g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 200); g.fillStyle = '#24477a'; g.fillRect(40, 60, 200, 60); g.fillStyle = '#fff'; g.font = 'bold 30px Arial,"Liberation Sans",sans-serif'; g.fillText('Ricarica', 70, 100); return c.toDataURL('image/png').split(',')[1]; });
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.HelveticaBold), a = d.addPage([400, 300]); a.drawText('Ricarica', { x: 85, y: 200, size: 15, font: f }); a.drawImage(await d.embedPng(Buffer.from(png, 'base64')), { x: 50, y: 150, width: 300, height: 100 }); return d.save();
}
export async function checkCovered(p, bytes) { // a destra di "Ri" il pulsante deve essere vuoto
  const n = await p.evaluate(async b64 => { const v = await (await openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))).getPage(1), vp = v.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = 800; c.height = 600; await v.render({ canvas: c, viewport: vp }).promise; const n = (x, w) => { const d = c.getContext('2d').getImageData(x, 175, w, 28).data; let k = 0; for (let i = 0; i < d.length; i += 4) k += d[i] > 180; return k; }; return [n(168, 40), n(215, 70)]; }, Buffer.from(bytes).toString('base64'));
  assert.ok(n[0] > 40, 'il testo nuovo non si vede'); assert.ok(n[1] < 5, 'il testo vecchio si vede ancora'); assert.ok(!(await texts(p, bytes))[0].includes('Ricarica'));
}
// Un PDF scelto o trascinato mentre l'editor si sta ancora caricando deve aprirsi appena e' pronto. "late" e' il file che arriva in ritardo.
export async function checkEarly(browser, url, late, drop, width) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 800 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  let go; const gate = new Promise(r => { go = r; }); await p.route('**/' + late, async r => { await gate; await r.continue(); });
  await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('#file', { state: 'attached' }); await p.waitForTimeout(300); const pdf = Buffer.from(await samplePdf());
  assert.match(await p.textContent('#vers'), /^Versione \d+\.\d+\.\d+$/, 'il numero di versione si legge anche durante il caricamento');
  if (drop) assert.deepEqual(await p.evaluate(b64 => {
    const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'presto.pdf', { type: 'application/pdf' }));
    return ['dragover', 'drop'].map(n => !document.querySelector('#drop').dispatchEvent(new DragEvent(n, { dataTransfer: t, bubbles: true, cancelable: true }))); // se non viene fermato, il browser lascia l'editor e mostra il PDF
  }, pdf.toString('base64')), [true, true], 'il trascinamento non viene fermato');
  else await p.setInputFiles('#file', { name: 'presto.pdf', mimeType: 'application/pdf', buffer: pdf });
  const wait = await p.textContent('#msg'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-attesa-${width}$1`) }); go();
  await p.waitForSelector('.pg .s', { timeout: 15000 }); assert.equal(await p.textContent('#fname'), 'presto.pdf'); assert.match(wait, /si apre appena/); assert.equal(await p.textContent('#msg'), ''); assert.deepEqual(errors, []); await c.close();
}
// Un'evidenziazione selezionata deve avere il contorno blu, anche su una pagina ruotata; il contorno sparisce quando si rimuove o si cambia strumento.
export async function checkOutline(browser, url, width) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 800 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(url);
  await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); const press = i => p.evaluate(i => document.querySelector(i).click(), i), idle = () => p.waitForTimeout(900);
  for (const turned of [false, true]) {
    if (turned) { await press('#rr'); await idle(); }
    await press('#thl'); const r = await p.locator('.pg .s').first().boundingBox(), long = r.width > r.height, at = k => long ? [r.x + r.width * k, r.y + r.height / 2] : [r.x + r.width / 2, r.y + r.height * k];
    await p.mouse.move(...at(.05)); await p.mouse.down(); await p.mouse.move(...at(.95), { steps: 5 }); await p.mouse.up(); await idle(); assert.equal(await p.locator('.q.on').count(), 0);
    await p.mouse.click(...at(.5)); await p.waitForTimeout(200); assert.ok(await p.isVisible('#hdel')); assert.equal(await p.locator('.q.on').count(), 1, 'manca il contorno dell\'evidenziazione selezionata');
    const o = await p.locator('.q.on path').boundingBox(), [x, y] = at(.5); assert.ok(o.x < x && o.x + o.width > x && o.y < y && o.y + o.height > y && Math.max(o.width, o.height) < Math.max(r.width, r.height) * 1.3, 'contorno fuori posto');
    await press('#hcol button:nth-child(3)'); await idle(); assert.equal(await p.locator('.q.on').count(), 1, 'il contorno si perde cambiando colore'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-contorno-${width}${turned ? '-ruotata' : ''}$1`) });
    await press('#tedit'); assert.equal(await p.locator('.q.on').count(), 0); await press('#thl'); await p.mouse.click(...at(.5)); await p.waitForTimeout(200); await press('#hdel'); await idle(); assert.equal(await p.locator('.q.on').count(), 0);
  }
  assert.deepEqual(errors, []); await c.close();
}
// iOS 26 sfuma i primi punti delle app aperte dalla schermata Home, a meno che in cima ci sia una barra fissa, opaca e larga quanto lo schermo. Qui si controlla la barra (la sfumatura esiste solo su iPhone e iPad) e che i comandi disattivati si leggano.
export async function checkTopBar(browser, url, width, colorScheme) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 700 }, colorScheme }), p = await c.newPage(); await p.goto(url); await p.waitForSelector('.lingua button');
  const bar = where => p.evaluate(() => { let e = document.elementFromPoint(innerWidth / 2, 3); while (e && getComputedStyle(e).position !== 'fixed') e = e.parentElement; if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, wide: r.width / innerWidth, high: r.height, bg: getComputedStyle(e).backgroundColor, below: r.bottom }; }).then(r => { assert.ok(r, `${where}: in cima manca una barra fissa`); assert.ok(r.top === 0 && r.wide === 1 && r.high >= 44 && /^rgb\(/.test(r.bg), `${where}: ${JSON.stringify(r)}`); return r; });
  if (width <= 640) { const r = await bar('schermata iniziale'); assert.ok((await p.locator('#start h1').boundingBox()).y >= r.below, 'titolo coperto'); }
  await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); const r = await bar('editor'); const tb = await p.locator('#tb').boundingBox(), work = await p.locator('#work').boundingBox(); assert.equal(work.y, r.below, 'documento coperto o staccato'); if (width <= 640) assert.ok(tb.y + tb.height === 700 && tb.width === width, 'strumenti non in basso'); else assert.ok(tb.y === r.below && tb.x === 0, 'strumenti non a sinistra');
  const contrast = await p.evaluate(() => { const s = document.querySelector('#save'), cs = getComputedStyle(s), n = v => v.match(/[\d.]+/g).map(Number), page = n(getComputedStyle(document.body).backgroundColor), over = (f, b) => { const a = f[3] ?? 1; return [0, 1, 2].map(i => f[i] * a + b[i] * (1 - a)); };
    const o = +cs.opacity, bg = over(n(cs.backgroundColor), page), fg = over(n(cs.color), bg), l = v => v.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((t, x, i) => t + x * [.2126, .7152, .0722][i], 0), [a, b] = [fg, bg].map(v => l(over([...v, o], page))).sort((x, y) => y - x); return { off: s.disabled, value: (a + .05) / (b + .05) }; });
  assert.ok(contrast.off); assert.ok(contrast.value >= 4.5, `Scarica disattivato si legge male: contrasto ${contrast.value.toFixed(1)}`);
  await p.click('#top .lingua>button'); await p.click('#top .lingua [data-l=en]'); assert.match(await p.textContent('#pno'), /^Page 1/); await c.close();
}
// Condividi e Scarica sono due icone; Condividi passa al sistema il PDF modificato, non conta come scaricato e non compare dove non si puo' usare.
export async function checkShare(browser, url, width) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 700 } }), errors = [], file = async () => ({ name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) });
  const none = await c.newPage(); await none.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); }); await none.goto(url); await none.setInputFiles('#file', await file()); await none.waitForSelector('.pg .s'); assert.ok(await none.isHidden('#share')); assert.ok(await none.isVisible('#save')); await none.close();
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: d => d.files?.[0]?.type === 'application/pdf' }); Object.defineProperty(navigator, 'share', { value: async d => { if (window.fail) throw new DOMException('', window.fail); const f = d.files[0]; window.shared = { keys: Object.keys(d), name: f.name, type: f.type, active: navigator.userActivation.isActive, data: [...new Uint8Array(await f.arrayBuffer())] }; } }); });
  await p.goto(url); await p.setInputFiles('#file', await file()); await p.waitForSelector('.pg .s'); assert.ok(await p.isVisible('#share')); assert.ok(await p.isDisabled('#share'));
  await editDates(p); { const a = await p.locator('#vt').boundingBox(), z = await p.locator('#vs').boundingBox(); assert.ok(Math.abs(a.y - z.y) < 5 && z.x + z.width <= width, 'barra in basso su due righe'); }
  for (const i of ['#share', '#save']) { const r = await p.locator(i).boundingBox(); assert.ok(r.width >= 44 && r.height >= 44 && r.x + r.width <= width, i); assert.equal((await p.textContent(i)).trim(), ''); assert.ok(await p.getAttribute(i, 'aria-label')); }
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-condividi-${width}$1`) });
  await p.click('#share'); await p.waitForFunction(() => window.shared); const s = await p.evaluate(() => window.shared); assert.deepEqual([s.keys, s.name, s.type, s.active], [['files'], 'prova-modificato.pdf', 'application/pdf', true]);
  assert.deepEqual(await texts(p, Buffer.from(s.data)), ['Scadenza 21/01/2027 pagina 1', 'Scadenza 21/01/2027 pagina 2']); assert.equal(await p.evaluate(() => window.hasChanges()), true);
  const said = async (e, re) => { await p.evaluate(e => { window.fail = e; }, e); await p.click('#share'); await p.waitForTimeout(200); assert.match(await p.isVisible('#note') ? await p.textContent('#note') : '', re); }; await said('AbortError', /^((?!ondivi).)*$/s); await said('NotAllowedError', /tocca di nuovo/); await said('DataError', /non è riuscita/);
  assert.deepEqual(errors, []); await c.close();
}
// Strumenti a lato (in basso sul telefono): tutti raggiungibili e dentro lo schermo, scritte leggibili, opzioni che non coprono l'inizio della pagina.
// Preme uno strumento, aprendo prima la sua categoria se e' chiusa.
const tap = async (p, i) => { if (await p.isHidden(i)) await p.click(`.g:has(${i})>.gb`); await p.click(i); };
export async function checkLayout(browser, url, width, height, colorScheme) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height }, colorScheme }), p = await c.newPage(), errors = [], phone = width <= 640, at = `${width}x${height} ${colorScheme}`; p.on('pageerror', e => errors.push(e.message)); await p.goto(url);
  await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await samplePdf()) }); await p.waitForSelector('.pg .s'); assert.ok(await p.isHidden('#side')); assert.ok(await p.isHidden('#ctx'));
  const inside = async (i, min) => { const l = p.locator(i); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); assert.ok(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= width + .5 && r.y + r.height <= height + .5 && r.height >= min, `${at}: ${i} fuori posto ${JSON.stringify(r)}`); };
  for (const l of ['it', 'en']) {
    await p.evaluate(l => Lingua.set(l), l); assert.ok((await p.locator('#vs').boundingBox()).y - (await p.locator('#vt').boundingBox()).y < 5, `${at}: barra in basso su due righe`);
    const cut = await p.evaluate(() => [...document.querySelectorAll('#tb button')].filter(b => b.offsetParent && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)); assert.deepEqual(cut, [], `${at}: scritte tagliate`);
    // ogni strumento sta in una categoria; sul telefono nella barra ci sono solo le quattro categorie
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#tb button:not(.gb)')].filter(b => !b.closest('#gtext,#gform,#gpages,#gdoc')).map(b => b.id)), []);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#tb button')].filter(b => b.offsetParent).map(b => b.textContent)), phone ? (l === 'it' ? ['Testo', 'Moduli', 'Pagine', 'Documento'] : ['Text', 'Forms', 'Pages', 'Document']) : (l === 'it' ? ['Modifica', 'Aggiungi', 'Evidenzia', 'Trova', 'Moduli', 'Pagine', 'Documento'] : ['Edit', 'Add', 'Highlight', 'Find', 'Forms', 'Pages', 'Document']), at);
    if (!phone) assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#gtext'), '::before').content), l === 'it' ? '"Testo"' : '"Text"');
    assert.match(await p.innerHTML('#rl'), /M20 13V9/); assert.match(await p.innerHTML('#rr'), /M4 13V9/); // la freccia parte dal lato opposto a quello verso cui gira
    for (const i of ['#tedit', '#ttext', '#thl', '#tfind']) if (!phone) await inside(i, 44);
    for (const [g, list] of [...(phone ? [['#gtext', ['#tedit', '#ttext', '#thl', '#tfind']]] : []), ['#gform', ['#fdet', '#tform', '#tsign']], ['#gpages', ['#rl', '#rr', '#add', '#delp']], ['#gdoc', ['#tocr', '#comp', '#spl']]]) {
      await inside(g + '>.gb', 44); await p.click(g + '>.gb'); assert.match(await p.evaluate(() => { const e = document.querySelector('#tb .act>.gb'); return e?.offsetParent ? getComputedStyle(e).backgroundImage : 'gradient'; }), /gradient/, `${at}: la categoria in uso perde il colore`); for (const i of list) await inside(i, 44); assert.ok(await p.evaluate(g => [...document.querySelectorAll('#tb .g.open')].map(e => '#' + e.id).join() === g, g)); if (process.env.SHOT && l === 'it') await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-cat-${g.slice(1)}-${width}-${colorScheme}$1`) });
      assert.deepEqual(await p.evaluate(g => [...document.querySelectorAll(g + '>.gi button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent), g), []); await p.keyboard.press('Escape'); assert.ok(await p.isHidden(list[0]));
    }
  }
  for (const [i, a] of [['#ttext', '#tfont'], ['#thl', '#hcol'], ['#tfind', '#find']]) {
    await tap(p, i); await inside(a, 40); if (phone) { assert.ok(await p.isHidden(i)); assert.equal(await p.getAttribute('#gtext', 'data-on'), i.slice(1)); assert.equal(await p.innerHTML('#gtext>.gb svg'), await p.innerHTML(i + ' svg')); } if (i === '#ttext' && await p.isVisible('#gfmt')) { await p.click('#gfmt'); assert.ok(await p.evaluate(() => { const r = document.querySelector('#tb1').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#tb1'); }), `${at}: il menu Stile non si vede`); await inside('#tb1', 40); await inside('#ti1', 40); await p.click('#tb1'); assert.equal(await p.getAttribute('#tb1', 'aria-pressed'), 'true'); await p.click('#tb1'); await p.click('#gfmt'); } assert.equal(await p.locator('#tb [aria-pressed=true]').count(), 1); await p.mouse.move(width / 2, height / 2); await p.waitForTimeout(250);
    const r = await p.evaluate(i => { const lum = v => v.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((t, x, k) => t + x * [.2126, .7152, .0722][k], 0), n = v => v.match(/[\d.]+/g).slice(0, 3).map(Number), b = document.querySelector(i), s = getComputedStyle(b.offsetParent ? b : b.closest('.g').firstChild), ink = lum(n(s.color)); return { cover: document.querySelector('.pg').getBoundingClientRect().top - document.querySelector('#ctx').getBoundingClientRect().bottom, contrast: Math.min(...s.backgroundImage.match(/rgb\([^)]*\)/g).map(c => (lum(n(c)) + .05) / (ink + .05))) }; }, i);
    assert.ok(r.cover >= 0, `${at}: le opzioni coprono la pagina (${r.cover})`); assert.ok(r.contrast >= 4.5, `${at}: ${i} contrasto ${r.contrast}`);
  }
  await p.evaluate(() => document.querySelector('#tl li:nth-child(2) .th').click()); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => document.querySelectorAll('.pg')[1].getBoundingClientRect().top - document.querySelector('#ctx').getBoundingClientRect().bottom) >= 0, `${at}: la pagina scelta finisce sotto le opzioni`);
  await p.keyboard.press('Escape'); assert.ok(await p.isHidden('#ctx')); await p.keyboard.down('Control'); await p.waitForTimeout(600); assert.equal(await p.locator('#app.keys').count(), 1); await p.keyboard.up('Control'); assert.equal(await p.locator('#app.keys').count(), 0);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-aspetto-${width}-${colorScheme}$1`) }); assert.deepEqual(errors, []); await c.close();
}
// Un modulo con dati personali, uno per meta' vero e per meta' disegnato su una pagina ruotata: i campi riconosciuti diventano un modulo web che il browser sa completare.
export async function minePdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), a = d.addPage([595, 842]), F = d.getForm(), { degrees } = await import('pdf-lib');
  ['nome', 'cognome', 'email', 'cap', 'comune_di_nascita', 'codice_fiscale'].forEach((n, i) => { a.drawText(n, { x: 60, y: 765 - i * 45, size: 11, font: f }); const t = F.createTextField(n); if (n === 'cap') t.setMaxLength(5); t.addToPage(a, { x: 200, y: 760 - i * 45, width: 200, height: 22, font: f }); });
  const b = d.addPage([842, 595]); b.setRotation(degrees(90)); ['Cognome', 'Indirizzo', 'Telefono', 'Nato a'].forEach((n, i) => b.drawText(n + ' ______________________________', { x: 142 + i * 50, y: 60, size: 11, font: f, rotate: degrees(90) }));
  return d.save();
}
export async function checkMine(browser, url, width) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 800 }, acceptDownloads: true }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(url);
  await p.setInputFiles('#file', { name: 'dati.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await minePdf()) }); await p.waitForSelector('.pg canvas'); await p.waitForTimeout(400); assert.ok(!await p.isVisible('#fmine'));
  await p.evaluate(() => document.querySelector('#fdet').click()); await p.waitForFunction(() => !document.querySelector('#fdet').disabled); await p.click('#fmine');
  const l = await p.$$eval('#mrows input', l => l.map(i => [i.labels[0].querySelector('span').textContent, i.autocomplete, i.type]));
  assert.deepEqual(l, [['nome', 'section-1 given-name', 'text'], ['cognome', 'section-1 family-name', 'text'], ['email', 'section-1 email', 'email'], ['cap', 'section-1 postal-code', 'text'], ['Cognome', 'section-2 family-name', 'text'], ['Indirizzo', 'section-2 address-line1', 'text'], ['Telefono', 'section-2 tel', 'tel']]); // nascita e codice fiscale restano fuori
  assert.ok(await p.evaluate(() => { const r = document.querySelector('#dmine').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && document.querySelector('#dmine').scrollWidth <= document.querySelector('#dmine').clientWidth; }), 'la finestra esce dallo schermo');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-dati-${width}$1`) });
  const put = v => p.evaluate(v => document.querySelectorAll('#mrows input').forEach((i, k) => { i.value = v[k]; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }), v); // come il completamento del browser: senza tasti
  const good = ['Lorena', 'Bianchi', 'lorena@example.com', '00100', 'Verdi', 'Via dei Glicini 4', '0600000000'];
  await put(good.with(3, '00100-IT')); await p.click('#gomine'); assert.ok(await p.isVisible('#dmine')); assert.match(await p.textContent('#mrows'), /troppo lungo/); // un dato che non ci sta non viene tagliato
  await put(good); await p.click('#gomine'); await p.waitForFunction(() => !document.querySelector('#dmine').open); assert.match(await p.textContent('#note'), /7 campi compilati/); assert.equal(await p.locator('#mrows input').count(), 0); await p.waitForTimeout(600);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-dopo-${width}$1`) });
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]), { readFile } = await import('node:fs/promises'), bytes = await readFile(await d.path()), F = (await PDFDocument.load(bytes)).getForm();
  if (process.env.SHOT) await (await import('node:fs/promises')).writeFile(process.env.SHOT.replace(/(\.\w+)?$/, `-dati-${width}.pdf`), bytes);
  assert.deepEqual(['nome', 'cognome', 'email', 'cap'].map(n => F.getTextField(n).getText()), good.slice(0, 4)); assert.ok(!F.getTextField('comune_di_nascita').getText()); const t = (await texts(p, bytes))[1]; for (const v of good.slice(4)) assert.ok(t.includes(v), v);
  await p.click('#undo'); await p.waitForFunction(() => document.querySelector('#fhint').textContent === 'Compilati 0 di 10'); // un solo passo indietro toglie tutto
  assert.deepEqual(errors, []); await c.close();
}
// Nome del campo -> tipo di dato. Nel dubbio nessuno.
export async function checkKinds(p) {
  const T = { Nome: 'given-name', Cognome: 'family-name', 'Cognome e nome': 'name', 'Il/La sottoscritto/a': 'name', Indirizzo: 'address-line1', 'residente in via': 'address-line1', Città: 'address-level2', 'Comune di residenza': 'address-level2', CAP: 'postal-code', '(Prov': 'address-level1', 'Indirizzo e-mail': 'email', 'Cell.': 'tel', 'Nome azienda': 'organization', 'First name': 'given-name', 'Last name': 'family-name', Name: 'name', Address: 'address-line1', City: 'address-level2', Postcode: 'postal-code',
    'Comune di nascita': '', 'nato a': '', 'Nome del padre': '', 'Nome del corso': '', 'Name of course': '', 'Nome utente': '', 'Codice fiscale': '', IBAN: '', Data: '', Firma: '', 'Stato civile': '' };
  assert.deepEqual(await p.evaluate(l => Object.fromEntries(l.map(k => [k, Forms.personal({ kind: 'text', label: k })])), Object.keys(T)), T); assert.equal(await p.evaluate(() => Forms.personal({ kind: 'text', label: 'Nome', secret: true }) + Forms.personal({ kind: 'check', label: 'Nome' })), '');
}
// Sul telefono la tastiera copre la parte bassa senza rimpicciolire la pagina: campo e riquadro per scrivere devono stare sopra, anche per l'ultimo campo dell'ultima pagina.
export async function checkKeyboard(browser, url, width, height, keys) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(url);
  const d = await PDFDocument.load(await minePdf()), F = d.getForm(), last = d.addPage([595, 842]); for (const [n, y] of [['in_alto', 800], ['in_fondo', 12]]) F.createTextField(n).addToPage(last, { x: 330, y, width: 200, height: 22 });
  await p.setInputFiles('#file', { name: 'tastiera.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) }); await p.waitForSelector('.pg canvas'); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#fdet').click()); await p.waitForFunction(() => !document.querySelector('#fdet').disabled); await p.waitForTimeout(400);
  const see = async at => { await p.waitForTimeout(350); const v = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), f = r('.f.now'), e = r('#fed'), x = f.left + f.width / 2, y = f.top + f.height / 2; return { name: document.querySelector('#fdlab').textContent, top: f.top, low: f.bottom, box: e.top, end: e.bottom, bar: r('#top').bottom, left: f.left, right: f.right, free: !!document.elementFromPoint(x, y)?.closest('.f.now'), on: document.activeElement.id === 'fdval' }; });
    const s = `${at} ${width}x${height}: ${JSON.stringify(v)}`; assert.ok(v.top >= v.bar && v.free && v.on && v.left >= 0 && v.right <= width, 'campo coperto ' + s); assert.ok(v.end <= height - keys && (v.box >= v.low || v.end <= v.top), 'riquadro sotto la tastiera ' + s); return v.name; };
  await p.locator('.f[aria-label^="codice_fiscale"]').tap(); await see('tocco'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-tastiera-${width}$1`) });
  const seen = []; for (let i = 0; i < 6; i++) { await p.fill('#fdval', 'Prova ' + i); await p.tap('#fnext'); seen.push(await see('successivo')); } assert.deepEqual(seen, ['Cognome', 'Indirizzo', 'Telefono', 'Nato a', 'in_alto', 'in_fondo']);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-tastiera-fondo-${width}$1`) });
  await p.tap('#fdone'); await p.waitForTimeout(400); assert.ok(await p.isVisible('#ctx')); assert.equal(await p.textContent('#fhint'), 'Compilati 6 di 12'); assert.deepEqual(errors, []); await c.close();
}
// La stessa scritta nel PDF due volte, come nei volantini: due copie di testo ("doppio", "spezzato"), oppure testo vero sotto le stesse lettere disegnate ("curve") o in un'immagine trasparente ("figura").
export const TITLE = 'SCARICA LA NOSTRA APP';
export async function twicePdf(p, kind, turned) {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.HelveticaBold), a = d.addPage([400, 300]), blue = rgb(0, .44, .75);
  a.drawRectangle({ x: 20, y: 180, width: 360, height: 100, color: rgb(1, .95, .56) }); const text = (t, x, y, size, o = {}) => a.drawText(t, { x, y, size, font: f, color: blue, ...o });
  const raw = s => a.pushOperators(PDFOperator.of(s));
  if (kind === 'doppio') raw('2 Tr 0 0.44 0.75 RG 1.5 w'); text(TITLE, 40, 240, 22); if (kind === 'doppio') raw('0 Tr');
  if (kind === 'doppio') text(TITLE, 40, 240, 22);
  if (kind === 'spezzato') { text('SCARICA LA', 40, 240, 22); text('NOSTRA APP', 40 + f.widthOfTextAtSize('SCARICA LA ', 22), 240, 22, { color: rgb(0, .44, .749) }); }
  if (kind === 'curve' || kind === 'figura') {
    // le lettere si ricavano dal PDF disegnato, cosi' combaciano con il testo qualunque carattere abbia il sistema
    const solo = await PDFDocument.create(); solo.addPage([360, 40]).drawText(TITLE, { x: 20, y: 10, size: 22, font: await solo.embedFont(StandardFonts.HelveticaBold) });
    const px = await p.evaluate(async b64 => { const k = 4, v = await (await openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))).getPage(1), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 360 * k; c.height = 40 * k; await v.render({ canvas: c, viewport: v.getViewport({ scale: k }) }).promise; const im = g.getImageData(0, 0, c.width, c.height), D = im.data, r = [];
      for (let i = 0; i < D.length; i += 4) { D[i + 3] = 255 - D[i]; D[i] = 0; D[i + 1] = 112; D[i + 2] = 191; } g.putImageData(im, 0, 0);
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (D[(y * c.width + x) * 4 + 3] > 127) { let e = x; while (e < c.width && D[(y * c.width + e) * 4 + 3] > 127) e++; r.push([x / k, y / k, (e - x) / k]); x = e; } return { r, png: c.toDataURL().split(',')[1] }; }, Buffer.from(await solo.save()).toString('base64'));
    if (kind === 'figura') a.drawImage(await d.embedPng(Buffer.from(px.png, 'base64')), { x: 20, y: 230, width: 360, height: 40 });
    else raw('q 0 0.44 0.75 rg ' + px.r.map(([x, y, w]) => `${20 + x} ${(270 - y - .25).toFixed(2)} ${w} 0.27 re`).join(' ') + ' f Q');
  }
  text('DOWNLOAD OUR APP', 40, 210, 14); text('Testo normale da non toccare', 40, 120, 12, { color: rgb(0, 0, 0) });
  if (kind === 'filigrana') a.drawRectangle({ x: 0, y: 0, width: 400, height: 300, color: rgb(.8, .8, .8), opacity: .3 }); // una velatura sopra a tutto: il testo sotto si vede e resta testo
  if (turned) { const { degrees } = await import('pdf-lib'); a.setRotation(degrees(90)); } return d.save();
}
// Dopo la modifica: "APP" deve sparire, il resto del titolo e le altre righe devono restare.
export async function checkTwice(p, bytes, kind) {
  const n = await p.evaluate(async b64 => { const v = await (await openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))).getPage(1), vp = v.getViewport({ scale: 3, rotation: 0 }), c = document.createElement('canvas'); c.width = 1200; c.height = 900; await v.render({ canvas: c, viewport: vp }).promise; const n = (x, y, w, h) => { const d = c.getContext('2d').getImageData(x * 3, y * 3, w * 3, h * 3).data; let k = 0; for (let i = 0; i < d.length; i += 4) k += d[i] < 120; return k; }; return [n(280, 40, 90, 24), n(40, 40, 220, 24), n(40, 74, 200, 20), n(40, 165, 200, 20)]; }, Buffer.from(bytes).toString('base64'));
  const at = `${kind} ${n}`; assert.ok(n[0] < 20, 'il testo vecchio si vede ancora: ' + at); assert.ok(n[1] > 5000, 'il resto del titolo manca: ' + at); assert.ok(n[2] > 800 && n[3] > 500, 'altre righe perse: ' + at);
}
export async function checkDouble(browser, url, kind, width, turned = false) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 800 }, acceptDownloads: true }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.waitForFunction(() => typeof openPdf === 'function' && typeof Engine === 'object');
  await p.setInputFiles('#file', { name: kind + '.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await twicePdf(p, kind, turned)) }); await p.waitForSelector('.pg .s'); const { readFile } = await import('node:fs/promises');
  const change = async (find, f) => { await p.locator(`.pg .s[aria-label*="${find}"]`).last().click(); await p.waitForSelector('#editor:not([hidden])'); await p.fill('#val', f(await p.inputValue('#val'))); await p.click('#editor .main'); await p.waitForSelector('#editor', { state: 'hidden' }); };
  const save = async () => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); return readFile(await d.path()); }, shot = n => process.env.SHOT && p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-due-${kind}-${width}${turned ? '-ruotata' : ''}${n}$1`) });
  await p.evaluate(() => { const f = Engine.build; Engine.build = async (...a) => { await new Promise(r => setTimeout(r, 700)); return f(...a); }; }); // come con un documento grande o un dispositivo lento
  await change('Testo normale', t => t.replace('non toccare', 'tenere cosi')); // senza pause: la modifica precedente finisce mentre si scrive la successiva, e il riquadro deve restare aperto
  await p.locator('.pg .s[aria-label*="NOSTRA"]').last().click(); await p.waitForTimeout(1500); assert.ok(await p.isVisible('#editor'), 'il riquadro si chiude mentre si scrive'); await p.fill('#val', (await p.inputValue('#val')).replace(/ ?APP$/, '')); await p.click('#editor .main'); await p.waitForSelector('#editor', { state: 'hidden' }); await p.waitForTimeout(2200); await shot('');
  const one = await save(); await checkTwice(p, one, kind); if (kind === 'doppio') await assertGone(one, TITLE); const t = (await texts(p, one))[0]; assert.ok(t.includes('tenere cosi'), 'la modifica di prima e’ andata persa: ' + t); assert.equal((await p.locator('#list li').count()), 2);
  if (kind === 'doppio' || kind === 'filigrana') assert.ok(!one.includes('/DCTDecode'), 'la pagina e’ diventata un’immagine senza motivo');
  await p.click('#undo'); await p.waitForTimeout(1900); const back = await save(); await assert.rejects(checkTwice(p, back, kind), /si vede ancora/); assert.ok((await texts(p, back))[0].includes('tenere cosi')); // Annulla riporta il titolo e tiene l'altra modifica
  if (width > 640) { await p.click('#tfind'); await p.fill('#find', 'NOSTRA APP'); await p.fill('#repl', 'NOSTRA'); await p.waitForFunction(() => !document.querySelector('#all').disabled); await p.click('#all'); await p.waitForFunction(() => /aggiornat/.test(document.querySelector('#count').textContent)); await p.waitForTimeout(1900); await checkTwice(p, await save(), kind + ' sostituisci'); }
  assert.deepEqual(errors, []); await c.close();
}
// Firma: si disegna o si prende da una foto, si mette con un tocco, si sposta, si ridimensiona e finisce nel PDF diritta anche sulle pagine ruotate.
const inkIn = (p, bytes, n) => p.evaluate(async ([b64, n]) => { // dove si vede l'inchiostro blu, in punti della pagina
  const v = await openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), g = await v.getPage(n), vp = g.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await g.render({ canvas: c, viewport: vp }).promise; const D = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, r = { n: 0, l: 1e9, t: 1e9, r: 0, b: 0, low: 0 };
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (D[i + 2] - D[i] > 60) { r.n++; r.l = Math.min(r.l, x / 2); r.r = Math.max(r.r, x / 2); r.t = Math.min(r.t, y / 2); r.b = Math.max(r.b, y / 2); r.low += y / 2; } } r.low = (r.low / r.n - r.t) / (r.b - r.t); return r;
}, [Buffer.from(bytes).toString('base64'), n]);
export async function checkSign(browser, url, width) {
  const shot = async (p, n) => process.env.SHOT && p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-firma-${n}-${width}$1`) }), { degrees } = await import('pdf-lib');
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', acceptDownloads: true, viewport: { width, height: 800 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  // niente testo: su alcuni sistemi i bordi delle lettere hanno sfumature blu e si confonderebbero con l'inchiostro
  const d = await PDFDocument.create(); for (const r of [0, 90]) { const g = d.addPage([595, 842]); g.setRotation(degrees(r)); g.drawRectangle({ x: 60, y: 700, width: 200, height: 12, color: rgb(.3, .3, .3) }); } const file = { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) };
  const open = async () => { await p.setInputFiles('#file', file); await p.waitForSelector('.pg canvas'); }, save = async () => { await p.waitForTimeout(700); const [x] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); return readFileSync(await x.path()); };
  await p.goto(url); await open(); await tap(p, '#tsign'); assert.ok(await p.isVisible('#dsign')); await p.click('#gosign'); assert.match(await p.textContent('#smsg'), /Firma prima/);
  await p.click('#scol button:nth-child(2)'); const r = await p.locator('#spad').boundingBox(), at = (x, y) => [r.x + r.width * x, r.y + r.height * y];
  // un tratto lungo in basso e uno corto in alto: cosi' si vede se finisce capovolta
  for (const l of [[[.1, .8], [.3, .7], [.5, .82], [.7, .7], [.9, .8]], [[.2, .7], [.25, .2], [.3, .7]]]) { await p.mouse.move(...at(...l[0])); await p.mouse.down(); for (const q of l.slice(1)) await p.mouse.move(...at(...q), { steps: 8 }); await p.mouse.up(); }
  await shot(p, 'riquadro'); for (const i of ['#sdraw', '#simg', '#gosign', '#sclr']) { const b = await p.locator(i).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= width && b.height >= 44, i); }
  await p.click('#gosign'); assert.ok(await p.isHidden('#dsign')); assert.match(await p.textContent('#shint'), /Tocca il punto/); assert.equal(await p.evaluate(() => localStorage.length), 0); // senza la spunta non si salva nulla
  const pg = async i => p.locator('.pg').nth(i).boundingBox(), sg = () => p.locator('.sg').first().boundingBox(); let b = await pg(0); const k = b.width / 595;
  await p.mouse.click(b.x + 300 * k, b.y + 300 * k); await p.waitForTimeout(900); assert.equal(await p.locator('.sg.on').count(), 1); let s = await sg(); assert.ok(Math.abs(s.x + s.width / 2 - b.x - 300 * k) < 3 && Math.abs(s.y + s.height / 2 - b.y - 300 * k) < 3, 'non e\' dove si e\' toccato');
  let i = await inkIn(p, await save(), 1); assert.ok(i.n > 300 && Math.abs((i.l + i.r) / 2 - 300) < 8 && Math.abs((i.t + i.b) / 2 - 300) < 8, JSON.stringify(i)); assert.ok(i.low > .6, 'capovolta');
  await p.mouse.move(s.x + s.width / 2, s.y + s.height / 2); await p.mouse.down(); await p.mouse.move(s.x + s.width / 2 + 40 * k, s.y + s.height / 2 + 60 * k, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(900); let s2 = await sg(); assert.ok(Math.abs(s2.x - s.x - 40 * k) < 2 && Math.abs(s2.y - s.y - 60 * k) < 2); assert.equal(await p.locator('.sg.on').count(), 1); // resta scelta
  const h = await p.locator('.sg i').boundingBox(); await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(h.x + h.width / 2 + s2.width * .5, h.y + h.height / 2 + s2.height * .5, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(900); const s3 = await sg(); assert.ok(Math.abs(s3.width / s2.width - 1.5) < .05 && Math.abs(s3.height / s2.height - 1.5) < .05 && Math.abs(s3.x - s2.x) < 2 && Math.abs(s3.y - s2.y) < 2, JSON.stringify([s2, s3])); await shot(p, 'pagina');
  // si trascina fuori: il centro resta nella pagina
  await p.mouse.move(s3.x + 10, s3.y + 10); await p.mouse.down(); await p.mouse.move(1, s3.y + 10, { steps: 5 }); await p.mouse.move(-400, s3.y + 10); await p.mouse.up(); await p.waitForTimeout(700); s = await sg(); assert.ok(s.x + s.width / 2 >= b.x - 2); await p.click('#undo'); await p.waitForTimeout(700);
  // la seconda pagina e' ruotata: la firma si legge comunque diritta
  await tap(p, '#tsign'); assert.ok(await p.isHidden('#dsign')); await p.evaluate(() => { document.querySelector('#pane').scrollTop = 1e6; }); await p.waitForTimeout(500); b = await pg(1); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(900); await shot(p, 'ruotata');
  let out = await save(); i = await inkIn(p, out, 2); assert.ok(i.n > 300 && Math.abs((i.l + i.r) / 2 - 421) < 8 && Math.abs((i.t + i.b) / 2 - 297.5) < 8 && i.r - i.l > i.b - i.t && i.low > .6, JSON.stringify(i));
  const im = (await PDFDocument.load(out)).context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image') && o.dict.has(PDFName.of('SMask'))); assert.equal(im.length, 1, 'la stessa firma sta nel file una volta sola');
  await p.evaluate(() => document.querySelector('#vs').click()); assert.match(await p.textContent('#list'), /Firma, pagina 1.*Firma, pagina 2/); await p.evaluate(() => document.querySelector('#vs').click());
  await p.click('#sdel'); await p.waitForTimeout(700); assert.equal(await p.locator('.sg').count(), 1); assert.equal((await inkIn(p, await save(), 2)).n, 0);
  // foto con ombra: la carta sparisce, la firma resta; con la spunta viene ricordata, e togliendola si dimentica subito
  const jpg = Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1600; c.height = 1200; const l = g.createLinearGradient(0, 0, 1600, 1200); l.addColorStop(0, '#fffdf4'); l.addColorStop(1, '#8c8a80'); g.fillStyle = l; g.fillRect(0, 0, 1600, 1200); g.strokeStyle = '#20409a'; g.lineWidth = 9; g.beginPath(); g.moveTo(500, 700); g.bezierCurveTo(700, 200, 800, 1000, 1100, 600); g.stroke(); return c.toDataURL('image/jpeg', .8); })).split(',')[1], 'base64');
  await p.click('#schg'); await p.click('#simg'); await p.click('#gosign'); assert.match(await p.textContent('#smsg'), /Scegli prima/); await p.setInputFiles('#sfile', { name: 'no.png', mimeType: 'image/png', buffer: Buffer.from('non sono un\'immagine') }); await p.waitForFunction(() => /Non riesco/.test(document.querySelector('#smsg').textContent));
  await p.setInputFiles('#sfile', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg }); await p.waitForSelector('#sprev:not([hidden])'); await shot(p, 'foto');
  const q = await p.evaluate(async () => { const i = document.querySelector('#sprev'); await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.naturalWidth; c.height = i.naturalHeight; g.drawImage(i, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data; let clear = 0, full = 0; for (let k = 3; k < D.length; k += 4) { clear += D[k] < 8; full += D[k] > 230; } return { w: c.width, h: c.height, clear: clear / D.length * 4, full: full / D.length * 4 }; }); assert.ok(q.w > 560 && q.w < 680 && q.clear > .85 && q.full > .02, JSON.stringify(q));
  await p.check('#skeep'); await p.click('#gosign'); assert.ok(await p.evaluate(() => localStorage.getItem('firma'))); await p.reload(); await open(); await tap(p, '#tsign'); assert.ok(await p.isHidden('#dsign')); assert.match(await p.textContent('#shint'), /Tocca il punto/);
  await p.click('#schg'); assert.ok(await p.isChecked('#skeep')); await p.uncheck('#skeep'); assert.equal(await p.evaluate(() => localStorage.getItem('firma')), null); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.deepEqual(errors, []); await c.close();
}
// Stampa: il sistema riceve tutte le pagine con le modifiche, una per foglio, e non i comandi dell'editor.
export async function checkPrint(browser, url, width) {
  const c = await browser.newContext({ timezoneId: 'Europe/Rome', serviceWorkers: 'block', viewport: { width, height: 800 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(() => { window.prints = 0; window.print = () => { window.prints++; }; });
  const d = await PDFDocument.load(await samplePdf()); d.addPage([842, 595]).drawRectangle({ x: 10, y: 10, width: 822, height: 575, color: rgb(0, .5, 0) });
  await p.goto(url); await p.setInputFiles('#file', { name: 'prova.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) }); await p.waitForSelector('.pg .s'); assert.ok(await p.isEnabled('#print')); const n = await p.locator('#print').boundingBox(); assert.ok(n.width >= 44 && n.height >= 44 && n.x + n.width <= width);
  assert.ok(await p.evaluate(() => { const s = document.querySelector('#share'); s.hidden = false; const t = document.querySelector('#top'), ok = t.scrollWidth <= t.clientWidth && document.querySelector('#fname').offsetWidth >= 40 && s.nextElementSibling.id === 'print'; return ok; }), 'la barra in alto non ci sta'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)?$/, `-barra-${width}$1`) });
  const paper = async () => { await p.waitForFunction(() => window.prints === 1); const { PDFDocument: P } = await import('pdf-lib'), b = await p.pdf({ preferCSSPageSize: true, printBackground: true }), o = await P.load(b); await p.evaluate(() => { window.prints = 0; }); return { b, sizes: o.getPages().map(x => [x.getWidth(), x.getHeight()].map(Math.round).join('x')) }; };
  await p.click('#print'); let r = await paper(); assert.deepEqual(r.sizes, Array(3).fill(r.sizes[0])); assert.match(r.sizes[0], /^59[45]x84[123]$/); assert.equal((await texts(p, r.b)).join(''), '', 'si stampano anche i comandi');
  const green = await p.evaluate(async b64 => { const v = await openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), g = await v.getPage(3), vp = g.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await g.render({ canvas: c, viewport: vp }).promise; const D = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < D.length; i += 4) k += D[i] < 60 && D[i + 1] > 90; return k / D.length * 4; }, Buffer.from(r.b).toString('base64')); assert.ok(green > .9, 'la pagina orizzontale non riempie il foglio: ' + green);
  // dopo una modifica si ristampa il documento nuovo, anche con Ctrl+P
  const first = await p.evaluate(() => document.querySelector('#paper img').src); await p.click('.s[aria-label^="Modifica: Scadenza"]'); await p.fill('#val', 'Testo cambiato'); await p.click('#editor .main'); await p.waitForFunction(() => window.hasChanges()); await p.keyboard.press('Control+p'); r = await paper(); assert.equal(r.sizes.length, 3); assert.notEqual(await p.evaluate(() => document.querySelector('#paper img').src), first); assert.ok(await p.isHidden('#note')); assert.ok(await p.isVisible('#app'));
  if (process.env.SHOT) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.SHOT.replace(/(\.\w+)?$/, `-stampa-${width}.pdf`), r.b); } assert.deepEqual(errors, []); await c.close();
}
