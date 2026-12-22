import { PDFDocument, StandardFonts } from 'pdf-lib';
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
