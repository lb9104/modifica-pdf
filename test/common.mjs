import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
export async function samplePdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (const n of [1, 2]) d.addPage([595, 842]).drawText(`Scadenza 21/12/2026 pagina ${n}`, { x: 60, y: 700, size: 14, font: f });
  return d.save();
}
export const texts = (p, bytes) => p.evaluate(async b64 => { const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)), isEvalSupported: false }).promise, t = []; for (let i = 1; i <= doc.numPages; i++) t.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join('')); return t; }, Buffer.from(bytes).toString('base64'));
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
  const [white, outside] = await p.evaluate(async b64 => { const v = await (await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)), isEvalSupported: false }).promise).getPage(1), vp = v.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d'); await v.render({ canvasContext: g, viewport: vp }).promise; const n = (x, y, w, h, t) => { const d = g.getImageData(x, y, w, h).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (t(d[i])) k++; return k; }; return [n(64, 76, 352, 60, v => v > 60), n(270, 350, 200, 60, v => v < 100)]; }, Buffer.from(bytes).toString('base64'));
  assert.equal(white, 0, 'il testo coperto e\' ricomparso'); assert.ok(outside > 50, 'il testo lungo e\' tagliato dalla cella');
}
