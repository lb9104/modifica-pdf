// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Carica PDF.js e lo mette a disposizione degli altri file. Gli script contenuti nei PDF non vengono mai eseguiti.
import * as pdfjsLib from './vendor/pdfjs/pdf.min.mjs';
const base = new URL('vendor/pdfjs/', document.baseURI).href;
pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
globalThis.pdfjsLib = pdfjsLib;
// Un solo processo per tutta la pagina, invece di uno nuovo a ogni modifica.
let worker = null;
globalThis.openPdf = data => pdfjsLib.getDocument({ data, worker: worker ??= new pdfjsLib.PDFWorker(), cMapUrl: base + 'cmaps/', wasmUrl: base + 'wasm/', iccUrl: base + 'iccs/', verbosity: 0 }).promise;
globalThis.closePdf = doc => doc?.loadingTask.destroy().catch(() => {});
