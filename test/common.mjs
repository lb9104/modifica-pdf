import { PDFDocument, PDFRawStream, StandardFonts } from 'pdf-lib';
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
