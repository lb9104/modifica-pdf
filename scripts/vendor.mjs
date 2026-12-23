// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Copia in app/vendor le librerie e i caratteri, cosi' il programma funziona senza rete.
import { gunzipSync } from 'node:zlib';
import { readFileSync, cpSync, mkdirSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
const V = 'app/vendor', M = 'node_modules';
rmSync(V, { recursive: true, force: true }); mkdirSync(V, { recursive: true });
const copy = { 'pdf-lib/dist/pdf-lib.min.js': 'pdf-lib.min.js', 'pdf-lib/LICENSE.md': 'pdf-lib.LICENSE.md', 'pdfjs-dist/build/pdf.min.js': 'pdf.min.js', 'pdfjs-dist/build/pdf.worker.min.js': 'pdf.worker.min.js', 'pdfjs-dist/LICENSE': 'pdfjs.LICENSE', 'jszip/dist/jszip.min.js': 'jszip.min.js', 'jszip/LICENSE.markdown': 'jszip.LICENSE.md', '@fontsource-variable/inter/LICENSE': 'inter.LICENSE', '@fontsource/space-grotesk/LICENSE': 'space-grotesk.LICENSE' };
cpSync('LICENSE', `${V}/modifica-pdf.LICENSE`); // la licenza accompagna ogni versione
for (const [a, b] of Object.entries(copy)) cpSync(`${M}/${a}`, `${V}/${b}`);
// Riconoscimento del testo: motore e modelli per italiano e inglese, non compressi perche' Android altera i file .gz.
const O = `${V}/ocr`; mkdirSync(O);
for (const [a, b] of [['tesseract.js/dist/tesseract.min.js', 'tesseract.min.js'], ['tesseract.js/dist/worker.min.js', 'worker.min.js'], ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core.wasm.js'], ['tesseract.js/LICENSE.md', 'tesseract.LICENSE.md']]) cpSync(`${M}/${a}`, `${O}/${b}`);
for (const l of ['ita', 'eng']) writeFileSync(`${O}/${l}.traineddata`, gunzipSync(readFileSync(`${M}/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`)));
const R = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB' };
let css = '';
for (const s of Object.keys(R)) {
  cpSync(`${M}/@fontsource-variable/inter/files/inter-${s}-wght-normal.woff2`, `${V}/inter-${s}.woff2`); css += `@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(inter-${s}.woff2) format("woff2");unicode-range:${R[s]}}\n`;
  for (const w of [600, 700]) { cpSync(`${M}/@fontsource/space-grotesk/files/space-grotesk-${s}-${w}-normal.woff2`, `${V}/grotesk-${s}-${w}.woff2`); css += `@font-face{font-family:"Space Grotesk";font-weight:${w};font-display:swap;src:url(grotesk-${s}-${w}.woff2) format("woff2");unicode-range:${R[s]}}\n`; }
}
writeFileSync(`${V}/fonts.css`, css); console.log('app/vendor:', readdirSync(V).length, 'file');
