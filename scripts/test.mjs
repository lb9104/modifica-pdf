// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Trasforma una copia del sito nella versione di prova /test/: node scripts/test.mjs <sito già pronto> <cartella nuova> <etichetta>
// Sta sullo stesso indirizzo del sito pubblico: copia locale e lingua salvata devono avere nomi diversi, altrimenti le due versioni se le cancellano a vicenda.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const [from, to, tag] = process.argv.slice(2); if (!from || !to || !/^[\w.-]+$/.test(tag || '')) throw Error('Uso: node scripts/test.mjs <sito> <cartella nuova> <etichetta>');
if (!existsSync(`${from}/editor/sw.js`)) throw Error(`${from} non contiene il sito`); rmSync(to, { recursive: true, force: true }); cpSync(from, to, { recursive: true });
function ed(f, ...rules) { let s = readFileSync(`${to}/${f}`, 'utf8'); for (const [a, b] of rules) { if (!s.includes(a)) throw Error(`${f}: manca ${a}`); s = s.replaceAll(a, () => b); } writeFileSync(`${to}/${f}`, s); }
const pill = 'content:"TEST";background:#b3261e;color:#fff;font:700 12px/22px Inter,system-ui,sans-serif;letter-spacing:.06em;padding:0 8px;border-radius:11px;', robots = '<meta name="robots" content="noindex,nofollow">';
ed('index.html', ['</head>', `${robots}<style>header b::after{${pill}margin-left:10px;display:inline-block;vertical-align:3px}</style></head>`], ['<title>Modifica PDF</title>', '<title>Test · Modifica PDF</title>']);
ed('editor/index.html', ['</head>', `${robots}<style>#top::before{${pill}flex:none;margin-right:4px}#start::before{${pill}position:fixed;top:17px;left:16px;z-index:30}</style></head>`], ['<title>Modifica PDF</title>', '<title>Test · Modifica PDF</title>']);
for (const f of ['lingua.js', 'editor/lingua.js']) ed(f, ["localStorage.getItem('lingua')", "localStorage.getItem('test-lingua')"], ["localStorage.setItem('lingua'", "localStorage.setItem('test-lingua'"]);
ed('editor/index.html', ["STORE = 'firma'", "STORE = 'test-firma'"]);
ed('editor/manifest.webmanifest', ['"name": "Modifica PDF"', '"name": "Test Modifica PDF"'], ['"short_name": "Modifica PDF"', '"short_name": "Test PDF"']);
// l'etichetta entra nel nome della copia locale: una prova diversa la sostituisce sempre
ed('editor/sw.js', ["OCR = 'modifica-pdf-editor-ocr-", "OCR = 'test-modifica-pdf-ocr-"], ["NAME = 'modifica-pdf-editor-", `NAME = 'test-modifica-pdf-${tag}-`], ["n.startsWith('modifica-pdf-editor-')", "n.startsWith('test-modifica-pdf-')"]);
rmSync(`${to}/sw.js`, { force: true }); // serve solo a chi aveva la prima versione del sito pubblico
console.log(`Versione di prova (${tag}) pronta in ${to}`);
