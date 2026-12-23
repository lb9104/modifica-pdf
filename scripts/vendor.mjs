// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Copia in app/vendor le librerie e i caratteri, cosi' il programma funziona senza rete.
import { licenze } from './licenze.mjs';
import { gunzipSync } from 'node:zlib';
import { readFileSync, cpSync, mkdirSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
const V = 'app/vendor', M = 'node_modules';
rmSync(V, { recursive: true, force: true }); mkdirSync(V, { recursive: true });
const copy = { 'pdf-lib/dist/pdf-lib.min.js': 'pdf-lib.min.js', 'jszip/dist/jszip.min.js': 'jszip.min.js' };
cpSync('LICENSE', `${V}/gpl-3.0.txt`); // la licenza accompagna ogni versione
for (const [a, b] of Object.entries(copy)) cpSync(`${M}/${a}`, `${V}/${b}`);
// PDF.js: versione "legacy", per browser meno recenti. Si lasciano fuori gli script dei PDF e i caratteri Liberation (licenza GPL 2).
const J = `${V}/pdfjs`, P = `${M}/pdfjs-dist`; mkdirSync(`${J}/wasm`, { recursive: true });
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) cpSync(`${P}/legacy/build/${f}`, `${J}/${f}`);
for (const f of ['jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm']) cpSync(`${P}/wasm/${f}`, `${J}/wasm/${f}`);
for (const d of ['cmaps', 'iccs']) cpSync(`${P}/${d}`, `${J}/${d}`, { recursive: true, filter: f => !/LICENSE$/.test(f) });
// Riconoscimento del testo: motore e modelli per italiano e inglese, non compressi perche' Android altera i file .gz.
const O = `${V}/ocr`; mkdirSync(O);
for (const [a, b] of [['tesseract.js/dist/tesseract.min.js', 'tesseract.min.js'], ['tesseract.js/dist/worker.min.js', 'worker.min.js'], ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core.wasm.js']]) cpSync(`${M}/${a}`, `${O}/${b}`);
for (const l of ['ita', 'eng']) writeFileSync(`${O}/${l}.traineddata`, gunzipSync(readFileSync(`${M}/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`)));
const R = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB' };
let css = '';
for (const s of Object.keys(R)) {
  cpSync(`${M}/@fontsource-variable/inter/files/inter-${s}-wght-normal.woff2`, `${V}/inter-${s}.woff2`); css += `@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(inter-${s}.woff2) format("woff2");unicode-range:${R[s]}}\n`;
  for (const w of [600, 700]) { cpSync(`${M}/@fontsource/space-grotesk/files/space-grotesk-${s}-${w}-normal.woff2`, `${V}/grotesk-${s}-${w}.woff2`); css += `@font-face{font-family:"Space Grotesk";font-weight:${w};font-display:swap;src:url(grotesk-${s}-${w}.woff2) format("woff2");unicode-range:${R[s]}}\n`; }
}
writeFileSync(`${V}/fonts.css`, css); writeFileSync(`${V}/licenze.txt`, licenze()); writeFileSync(`${V}/licenses.txt`, licenze('en'));
writeFileSync(`${V}/versione.js`, `const VERSIONE = '${JSON.parse(readFileSync('package.json', 'utf8')).version}';\n`); console.log('app/vendor:', readdirSync(V).length, 'file');
