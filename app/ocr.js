// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Scansioni: riconosce il testo (Tesseract, in locale) e riscrive le parole cambiate dentro l'immagine della pagina.
// Dipende da pdfjs.mjs, Tesseract ed Engine.
const OCR = (() => {
  const ID = [1, 0, 0, 1, 0, 0], SPACE = 0.27, base = new URL('vendor/ocr/', document.baseURI).href;
  const CSSF = { Helvetica: 'Helvetica,Arial,"Liberation Sans",sans-serif', Times: '"Times New Roman",Times,"Liberation Serif",serif', Courier: '"Courier New",Courier,"Liberation Mono",monospace' };
  const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const em = (t, o) => Engine.textSize({ text: t, size: 1, ...o }).w;

  // Una pagina e' una scansione se un'immagine la copre quasi tutta e il testo vero e' assente, nascosto o minimo.
  function isScan(page) {
    if (page.info.under && !page.ocr) return false; // il testo c'e' gia', sotto l'immagine
    const n = page.live ? 0 : page.segs.reduce((k, s) => k + s.text.length, 0);
    return !!page.ocr || (page.info.scans || []).reduce((k, s) => k + s.area, 0) >= 0.5 && (!n || !!page.info.hidden || n < 120);
  }
  async function render(model, i, scan) {
    model.raster = model.raster || openPdf(model.bytes.slice());
    const p = await (await model.raster).getPage(i + 1), vp = p.getViewport({ scale: scan.scale, rotation: scan.R }), c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.getContext('2d', { willReadFrequently: true }); await p.render({ canvas: c, viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise;
    return { c, vp };
  }
  async function prepare(model, i, turn) { // risoluzione: quella dell'immagine, tra 150 e 400 punti per pollice
    model.raster = model.raster || openPdf(model.bytes.slice());
    const p = await (await model.raster).getPage(i + 1), v = p.getViewport({ scale: 1 }), s = model.pages[i].info.scans || [], own = Math.max(0, ...s.map(x => x.density));
    return { model, i, R: (p.rotate + turn + 720) % 360, scale: Math.min(Math.max(own || 0, 150 / 72), 400 / 72, Math.sqrt(1.5e7 / (v.width * v.height))), bilevel: s.length > 0 && s.every(x => x.bpc === 1) };
  }

  // ---------- riconoscimento ----------
  let worker = null, lang = '', report = null;
  async function start(l) {
    if (worker && lang === l) return worker; await stop();
    worker = await Tesseract.createWorker(l, 1, { workerPath: base + 'worker.min.js', corePath: base + 'core.wasm.js', langPath: base.replace(/\/$/, ''), workerBlobURL: false, gzip: false, cacheMethod: 'none', logger: m => m.status === 'recognizing text' && report?.(m.progress), errorHandler: e => console.warn('ocr', e) });
    lang = l; return worker;
  }
  async function stop() { const w = worker; worker = null; lang = ''; if (w) await w.terminate(); }

  const lum = (d, k) => (d[k] * 299 + d[k + 1] * 587 + d[k + 2] * 114) / 1000;
  function likeness(ctx, w, y, o) { // quanto somiglia la parola scritta con un certo carattere a quella scansionata
    const W = w.x1 - w.x0, H = w.y1 - w.y0; if (W < 4 || H < 4) return 0;
    const a = ctx.getImageData(w.x0, w.y0, W, H).data, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.font = `${o.bold ? 700 : 400} 100px ${CSSF[o.font]}`; const m = g.measureText(w.u), k = W / ((m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || 1); g.setTransform(k, 0, 0, k, m.actualBoundingBoxLeft * k, y - w.y0); g.fillText(w.u, 0, 0);
    const b = g.getImageData(0, 0, W, H).data; let lo = 255, hi = 0, ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i += 4) { const v = lum(a, i); if (v < lo) lo = v; if (v > hi) hi = v; }
    let dark = 0; for (let i = 0; i < a.length; i += 4) dark += (hi - lum(a, i)) / (hi - lo || 1); const neg = dark > a.length / 8; // scritta chiara su fondo scuro
    for (let i = 0; i < a.length; i += 4) { const z = (hi - lum(a, i)) / (hi - lo || 1), p = neg ? 1 - z : z, q = 1 - b[i] / 255; ab += p * q; aa += p * p; bb += q * q; } return ab / Math.sqrt(aa * bb || 1);
  }

  // Dalle parole con la loro posizione nell'immagine alle righe modificabili.
  function shape(lines, ctx, vp, width) {
    const slopes = lines.filter(l => l.b.x1 - l.b.x0 > width * .15).map(l => Math.atan2(l.b.y1 - l.b.y0, l.b.x1 - l.b.x0)), a = median(slopes), at = (l, x) => (l.b.y0 + l.b.y1) / 2 + (x - (l.b.x0 + l.b.x1) / 2) * Math.tan(a);
    // il tipo di carattere si sceglie per tutta la pagina, il grassetto riga per riga
    const good = lines.flatMap(l => l.ws.filter(w => w.conf > 75 && w.u.length > 3).map(w => ({ w, y: at(l, w.x0) }))), step = Math.max(1, good.length / 30 | 0), pick = good.filter((_, k) => k % step === 0);
    const score = f => pick.reduce((n, { w, y }) => n + Math.max(likeness(ctx, w, y, { font: f }), likeness(ctx, w, y, { font: f, bold: true })), 0), font = Object.keys(CSSF).map(f => [score(f), f]).sort((x, y) => y[0] - x[0])[0][1];
    const segs = [];
    for (const l of lines) {
      const some = l.ws.filter(w => w.u.length > 2).slice(0, 8), mean = o => some.reduce((n, w) => n + likeness(ctx, w, at(l, w.x0), o), 0), bold = some.length > 0 && mean({ font, bold: true }) > mean({ font }) * 1.01, st = { font, bold };
      const size = median((some.length ? some : l.ws).map(w => (w.x1 - w.x0) / Math.max(em(w.u, st) - .06, .2))); if (!(size > 4)) continue;
      const groups = []; for (const w of l.ws) { const g = groups[groups.length - 1]; g && w.x0 - g[g.length - 1].x1 < size * 1.7 ? g.push(w) : groups.push([w]); } // spazi larghi: colonne diverse
      for (const ws of groups) {
        const ox = ws[0].x0, oy = at(l, ox), P = (x, y) => vp.convertToPdfPoint(x, y), O = P(ox, oy), U = P(ox + size * Math.cos(a), oy + size * Math.sin(a)), V = P(ox + size * Math.sin(a), oy - size * Math.cos(a)), X = x => (x - ox) / size / Math.cos(a), gl = [], words = [];
        ws.forEach((w, k) => {
          if (k) { const p = gl[gl.length - 1]; gl.push({ u: ' ', x: p.x + p.w, w: X(w.x0) - p.x - p.w, ex: 0, o: {} }); }
          const sy = w.sy.map(s => s.u).join('') === w.u ? w.sy : [...w.u].map((u, n, t) => ({ u, x0: w.x0 + (w.x1 - w.x0) * n / t.length, x1: w.x0 + (w.x1 - w.x0) * (n + 1) / t.length }));
          for (const s of sy) gl.push({ u: s.u, x: X(s.x0), w: X(s.x1) - X(s.x0), ex: 0, o: {} }); words.push({ u: w.u, x: X(w.x0), end: X(w.x1), px: [w.x0, w.y0, w.x1, w.y1] });
        });
        segs.push({ scan: true, ctx: { base: ID }, m: [U[0] - O[0], U[1] - O[1], V[0] - O[0], V[1] - O[1], ...O], gl, words, text: words.map(w => w.u).join(' '), end: words[words.length - 1].end, size, a, ...st });
      }
    }
    return segs;
  }
  // Pagine in cui il testo vero sta nascosto sotto un'immagine: le parole si prendono da li', senza riconoscerle, e poi si trattano come una scansione.
  async function adopt(model, i, turn) {
    const page = model.pages[i], scan = await prepare(model, i, turn), v = (await (await model.raster).getPage(i + 1)).getViewport({ scale: 1 }); scan.adopted = true; if (!scan.bilevel) { const own = Math.max(...(page.info.scans || []).filter(x => x.area > .02).map(x => x.density), 0), max = Math.sqrt(1.5e7 / (v.width * v.height)); scan.scale = Math.min(own && own < 250 / 72 ? own * Math.ceil(250 / 72 / own) : Math.max(scan.scale, 250 / 72), max); } // un multiplo intero della figura la lascia nitida
    const { c, vp } = await render(model, i, scan), ctx = c.getContext('2d', { willReadFrequently: true }), lines = [];
    for (const s of page.segs.toSorted((a, b) => b.end * Math.hypot(b.m[0], b.m[1]) - a.end * Math.hypot(a.m[0], a.m[1]))) { // le righe piu' lunghe per prime: le copie a pezzi si scartano
      const m = Engine.mul(s.m, s.ctx.base), at = (u, v) => vp.convertToViewportPoint(m[4] + u * m[0] + v * m[2], m[5] + u * m[1] + v * m[3]), O = at(0, 0), E = at(s.end, 0), T = at(0, 1), em1 = Math.hypot(T[0] - O[0], T[1] - O[1]); if (E[0] <= O[0] || Math.abs(E[1] - O[1]) > (E[0] - O[0]) * .1 + 1 || em1 < 5) continue; if (lines.some(l => Math.abs(l.b.y0 - O[1]) < em1 * .35 && Math.min(l.b.x1, E[0]) - Math.max(l.b.x0, O[0]) > (E[0] - O[0]) * .6)) continue;
      const ws = [], feet = []; let w = null; const close = () => { if (w) ws.push(w); w = null; };
      for (const g of s.gl) { if (!g.u.trim()) { close(); continue; } const a = at(g.x, 0)[0], b = at(g.x + g.w, 0)[0]; w = w || { u: '', x0: a, sy: [], conf: 100 }; w.u += g.u; w.x1 = b; for (const [k, ch] of [...g.u].entries()) w.sy.push({ u: ch, x0: a + (b - a) * k / [...g.u].length, x1: a + (b - a) * (k + 1) / [...g.u].length }); } close();
      if (ws.length) { // il testo nascosto puo' avere spaziature diverse: i confini si spostano sugli spazi bianchi veri
        const pad = Math.round(em1 * .5), X0 = Math.max(0, Math.floor(ws[0].x0) - pad), X1 = Math.min(c.width, Math.ceil(ws[ws.length - 1].x1) + pad), Y0 = Math.max(0, Math.round(Math.min(O[1], E[1]) - em1 * .85)), Y1 = Math.min(c.height, Math.round(Math.max(O[1], E[1]) + em1 * .25));
        if (X1 - X0 > 4 && Y1 - Y0 > 4) {
          const d = ctx.getImageData(X0, Y0, X1 - X0, Y1 - Y0), W = d.width, q = study(d.data, W, d.height), col = new Uint8Array(W); for (const k of q.ink) col[(k / 4) % W] = 1; const at = x => Math.max(0, Math.min(W - 1, Math.round(x - X0)));
          for (let k = 0; k + 1 < ws.length; k++) { const A = at(Math.max((ws[k].x0 + ws[k].x1) / 2, ws[k].x1 - pad)), B = at(Math.min((ws[k + 1].x0 + ws[k + 1].x1) / 2, ws[k + 1].x0 + pad)); let best = 0, z = 0; for (let x = A, n = 0; x <= B; x++) { n = col[x] ? 0 : n + 1; if (n > best) { best = n; z = x; } } if (best >= em1 * .1) { ws[k].x1 = X0 + z - best + 1; ws[k + 1].x0 = X0 + z + 1; } }
          let a = at(ws[0].x0), b = at(ws[ws.length - 1].x1 - 1), n = pad; if (col[a]) while (a > 0 && col[a - 1] && n--) a--; else while (a < W - 1 && !col[a] && n--) a++; n = pad; if (col[b]) while (b < W - 1 && col[b + 1] && n--) b++; else while (b > 0 && !col[b] && n--) b--;
          if (b > a) { ws[0].x0 = X0 + a; ws[ws.length - 1].x1 = X0 + b + 1; }
          for (const w of ws) { const o = w.sy, f = o[0].x0, k = (w.x1 - w.x0) / Math.max(1e-6, o[o.length - 1].x1 - f); w.sy = o.map(g => ({ u: g.u, x0: w.x0 + (g.x0 - f) * k, x1: w.x0 + (g.x1 - f) * k })); }
        }
      }
      for (const w of ws) { // l'altezza si misura sull'immagine
        const X0 = Math.max(0, Math.floor(w.x0)), X1 = Math.min(c.width, Math.ceil(w.x1)), y = O[1] + (E[1] - O[1]) * (w.x0 - O[0]) / (E[0] - O[0]), Y0 = Math.max(0, Math.round(y - em1 * .95)), Y1 = Math.min(c.height, Math.round(y + em1 * .3)); if (X1 - X0 < 2 || Y1 - Y0 < 4) { w.bad = true; continue; }
        const d = ctx.getImageData(X0, Y0, X1 - X0, Y1 - Y0), q = study(d.data, d.width, d.height), rows = new Uint32Array(d.height); for (const k of q.ink) rows[(k / 4 / d.width) | 0]++; let a = 0, b = d.height - 1; while (a < b && !rows[a]) a++; while (b > a && !rows[b]) b--;
        w.x0 = X0; w.x1 = X1; w.y0 = Y0 + a; w.y1 = Y0 + b + 1; w.bad = !q.ink.length || b - a < 2; if (!w.bad && !/[gjpqy,;()Q\[\]{}|/_\-–—'"“”‘’«»*°~^=+.·•]/.test(w.u)) feet.push(w.y1);
      }
      const ok = ws.filter(w => !w.bad); if (!ok.length) continue; const y = feet.length ? median(feet) : (O[1] + E[1]) / 2, best = median(ok.map(w => Math.max(...Object.keys(CSSF).flatMap(font => [likeness(ctx, w, y, { font }), likeness(ctx, w, y, { font, bold: true })]))));
      if (best > .45) lines.push({ ws: ok, b: { x0: O[0], x1: E[0], y0: y, y1: y + (E[1] - O[1]) } }); // altrimenti l'immagine non mostra quel testo
    }
    const segs = lines.length ? shape(lines, ctx, vp, c.width) : []; c.width = 0; page.live = page.live || page.segs; page.segs = segs; page.ocr = scan; return segs;
  }

  // Quali di queste righe, tolte dal PDF ("without"), si vedono ancora uguali? Sono coperte da un disegno o ripetute altrove.
  async function ghosts(model, i, without, segs) {
    model.raster = model.raster || openPdf(model.bytes.slice()); const other = await openPdf(without);
    try {
      const pages = [await (await model.raster).getPage(i + 1), await other.getPage(1)], v = pages[0].getViewport({ scale: 1, rotation: 0 }), em1 = Math.min(...segs.map(s => Math.hypot(s.pm[0], s.pm[1]))), scale = Math.min(Math.max(2, 40 / em1), Math.sqrt(1.5e7 / (v.width * v.height)));
      const [a, b] = await Promise.all(pages.map(async p => { const vp = p.getViewport({ scale, rotation: 0 }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.getContext('2d', { willReadFrequently: true }); await p.render({ canvas: c, viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise; return { c, vp }; }));
      const out = segs.filter(s => {
        const r = Engine.boxOf(s), p = a.vp.convertToViewportPoint(r[0], r[1]), q = a.vp.convertToViewportPoint(r[2], r[3]), x = Math.max(0, Math.floor(Math.min(p[0], q[0]))), y = Math.max(0, Math.floor(Math.min(p[1], q[1]))), w = Math.min(a.c.width, Math.ceil(Math.max(p[0], q[0]))) - x, h = Math.min(a.c.height, Math.ceil(Math.max(p[1], q[1]))) - y; if (w < 2 || h < 2) return false;
        const [A, B] = [a, b].map(t => t.c.getContext('2d').getImageData(x, y, w, h).data); const d = new Uint8Array(w * h), all = [], lo = [255, 255, 255], hi = [0, 0, 0]; let solid = 0;
        for (let k = 0, i = 0; i < d.length; i++, k += 4) { d[i] = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])); if (d[i] > 24) all.push(d[i]); for (let j = 0; j < 3; j++) { if (A[k + j] < lo[j]) lo[j] = A[k + j]; if (A[k + j] > hi[j]) hi[j] = A[k + j]; } }
        // due copie sovrapposte differiscono appena, e solo lungo i bordi: se spariscono zone piene o contrasti netti, la riga si vedeva davvero
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i] > 24 && [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1].every(o => d[i + o] > 24)) solid++; }
        all.sort((a, b) => a - b); return solid < w * h * .003 && (!all.length || all[all.length * .75 | 0] < Math.max(...hi.map((v, j) => v - lo[j])) * .65); // misurato: 0,5 al massimo per le righe coperte, 1 per quelle visibili, anche sottili o chiare
      });
      a.c.width = b.c.width = 0; return out;
    } finally { closePdf(other); }
  }

  async function recognize(model, i, turn, l, onProgress) {
    const page = model.pages[i], scan = await prepare(model, i, turn), { c, vp } = await render(model, i, scan), w = await start(l); report = onProgress;
    const { data } = await w.recognize(c, {}, { text: false, blocks: true }), ctx = c.getContext('2d', { willReadFrequently: true }), lines = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs) for (const ln of p.lines) {
      const ws = ln.words.filter(w => w.text.trim() && w.confidence >= 25 && w.bbox.x1 > w.bbox.x0).map(w => ({ u: Engine.plain(w.text.trim()), conf: w.confidence, ...w.bbox, sy: w.symbols.map(s => ({ u: Engine.plain(s.text), x0: s.bbox.x0, x1: s.bbox.x1 })) }));
      if (ws.some(w => /[\p{L}\p{N}]/u.test(w.u)) && ws.reduce((n, w) => n + w.conf, 0) / ws.length >= 40) lines.push({ ws, b: ln.baseline });
    }
    const segs = shape(lines, ctx, vp, c.width); report = null; c.width = 0; page.live = page.live || page.segs; page.segs = segs; page.ocr = scan; return segs;
  }

  // ---------- nuova disposizione di una riga ----------
  // Le parole uguali all'inizio e alla fine restano quelle della scansione; al centro si scrive testo vero.
  function layout(s, text, align = 'left', style = {}) {
    const st = { font: style.font || s.font, bold: style.bold ?? s.bold }, W = s.words, T = text.trim() ? text.trim().split(/\s+/) : []; let p = 0, q = 0;
    while (p < W.length && p < T.length && W[p].u === T[p]) p++; while (q < W.length - p && q < T.length - p && W[W.length - 1 - q].u === T[T.length - 1 - q]) q++;
    const mid = T.slice(p, T.length - q).join(' '), bad = Engine.missing(mid, st); if (bad.length) return { bad };
    const gone = W.slice(p, W.length - q), tail = W.slice(W.length - q), x = gone.length ? gone[0].x : p ? W[p - 1].end + SPACE : 0; let w = mid ? em(mid, st) : 0, sx = 1, shift = 0;
    if (gone.length && mid) { const old = gone[gone.length - 1].end - x, k = old / w; if (k > .87 && k < 1.13) { sx = k; w = old; } else shift = w - old; }
    else if (tail.length) shift = mid ? x + w + SPACE - tail[0].x : x - tail[0].x;
    const end = tail.length ? s.end + shift : mid ? x + w : p ? W[p - 1].end : 0, dx = align === 'right' ? s.end - end : align === 'center' ? (s.end - end) / 2 : 0;
    const out = [...s.gl.filter(g => p && g.x < W[p - 1].end - 1e-6), ...(mid ? [{ x, w }] : []), ...s.gl.filter(g => tail.length && g.x >= tail[0].x - 1e-6).map(g => ({ ...g, x: g.x + shift }))].map(g => ({ x: g.x, w: g.w }));
    return { out, end, dx, fallback: null, st, mid: mid && { text: mid, x: x + dx, sx }, gone, keep: [...W.slice(0, p).map(w => ({ w, d: dx })), ...tail.map(w => ({ w, d: shift + dx }))] };
  }

  // ---------- riscrittura dell'immagine ----------
  function around(g, [x0, y0, x1, y1]) { // luminosita' tipica appena fuori dalla parola: dice qual e' lo sfondo anche se le lettere sono fitte
    const l = [], n = 2; for (const [x, y, w, h] of [[x0, y0 - n - 1, x1 - x0, n], [x0, y1 + 1, x1 - x0, n]]) if (y >= 0 && y + h <= g.canvas.height && w > 0) { const d = g.getImageData(x, y, w, h).data; for (let k = 0; k < d.length; k += 4) l.push(lum(d, k)); } return l.length ? median(l) : undefined;
  }
  function study(d, W, H, bg) { // separa la carta dall'inchiostro
    const h = new Uint32Array(256), n = W * H; for (let k = 0; k < d.length; k += 4) h[lum(d, k) | 0]++;
    let sum = 0, sb = 0, wb = 0, best = -1, th = 128; for (let t = 0; t < 256; t++) sum += t * h[t]; for (let t = 0; t < 256; t++) { wb += h[t]; if (!wb || wb === n) continue; sb += t * h[t]; const v = wb * (n - wb) * (sb / wb - (sum - sb) / (n - wb)) ** 2; if (v > best) { best = v; th = t; } }
    let dark = 0; for (let t = 0; t <= th; t++) dark += h[t]; const light = bg === undefined ? dark <= n / 2 : bg > th, paper = [], ink = [];
    for (let k = 0; k < d.length; k += 4) (lum(d, k) > th === light ? paper : ink).push(k); return { paper, ink, light };
  }
  function erase(g, box, cw, ch) {
    const [x0, y0, x1, y1] = box, tile = 48;
    for (let x = x0; x < x1; x += tile) { // a tratti, per seguire le sfumature della carta
      const X = Math.min(x + tile, x1), l = Math.max(0, x - 10), t = Math.max(0, y0 - 4), im = g.getImageData(l, t, Math.min(cw, X + 10) - l, Math.min(ch, y1 + 4) - t), d = im.data, W = im.width, s = study(d, W, im.height);
      const mv = median(s.paper.map(k => lum(d, k))), dev = median(s.paper.map(k => Math.abs(lum(d, k) - mv))), pool = s.paper.filter(k => Math.abs(lum(d, k) - mv) <= Math.max(1.5, dev * 2)).map(k => [d[k], d[k + 1], d[k + 2]]), all = s.paper.length + s.ink.length;
      const clean = pool.length > all * .05 ? pool : [[255, 255, 255]];
      for (let yy = y0; yy < y1; yy++) for (let xx = x; xx < X; xx++) { const k = ((yy - t) * W + xx - l) * 4, c = clean[Math.random() * clean.length | 0]; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; }
      g.putImageData(im, l, t);
    }
  }
  function inkOf(g, words) { // colore dell'inchiostro nelle parole originali
    const px = []; let light = true;
    for (const { px: [x0, y0, x1, y1] } of words) { const im = g.getImageData(x0, y0, x1 - x0, y1 - y0), s = study(im.data, im.width, im.height, around(g, [x0, y0, x1, y1])); light = s.light; for (const k of s.ink) px.push([lum(im.data, k), im.data[k], im.data[k + 1], im.data[k + 2]]); }
    px.sort((a, b) => light ? a[0] - b[0] : b[0] - a[0]); const best = px.slice(0, Math.max(1, px.length * .4 | 0)), v = [1, 2, 3].map(i => median(best.map(p => p[i]))); return { light, rgb: best.length && px.length ? v.map(x => x / 255) : [0, 0, 0] };
  }
  // Restituisce la nuova immagine della pagina; il risultato si conserva finche' le modifiche non cambiano.
  async function flatten(page, edits) {
    const scan = page.ocr, key = JSON.stringify(edits.map(e => [e.seg.key, e.text, e.align, e.lay.st])); if (scan.done?.key === key) return scan.done;
    const { c, vp } = await render(scan.model, scan.i, scan), g = c.getContext('2d', { willReadFrequently: true }), colors = new Map();
    for (const e of edits) {
      const s = e.seg, pad = Math.max(2, s.size * .07), grow = ([x0, y0, x1, y1]) => [Math.max(0, Math.floor(x0 - pad)), Math.max(0, Math.floor(y0 - pad)), Math.min(c.width, Math.ceil(x1 + pad)), Math.min(c.height, Math.ceil(y1 + pad))];
      const ink = inkOf(g, e.lay.gone.length ? e.lay.gone : s.words), moved = e.lay.keep.filter(k => Math.abs(k.d) * s.size > .6); colors.set(s.key, scan.bilevel ? (ink.light ? [0, 0, 0] : [1, 1, 1]) : ink.rgb);
      const cut = moved.map(k => { const b = grow(k.w.px), t = document.createElement('canvas'); t.width = b[2] - b[0]; t.height = b[3] - b[1]; t.getContext('2d').drawImage(c, b[0], b[1], t.width, t.height, 0, 0, t.width, t.height); return { t, x: Math.round(b[0] + k.d * s.size * Math.cos(s.a)), y: Math.round(b[1] + k.d * s.size * Math.sin(s.a)) }; });
      for (const w of [...e.lay.gone, ...moved.map(k => k.w)]) erase(g, grow(w.px), c.width, c.height);
      g.globalCompositeOperation = ink.light ? 'darken' : 'lighten'; for (const k of cut) g.drawImage(k.t, k.x, k.y); g.globalCompositeOperation = 'source-over';
    }
    const W = c.width, H = c.height, P = (x, y) => vp.convertToPdfPoint(x, y), o = P(0, H), r = P(W, H), u = P(0, 0), done = { key, W, H, colors, cm: [r[0] - o[0], r[1] - o[1], u[0] - o[0], u[1] - o[1], ...o] };
    if (scan.bilevel) { const row = (W + 7) >> 3, bits = new Uint8Array(row * H), d = g.getImageData(0, 0, W, H).data; for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) if (lum(d, k) > 127) bits[y * row + (x >> 3)] |= 128 >> (x & 7); done.bits = bits; }
    else done.jpg = new Uint8Array(await (await new Promise(y => c.toBlob(y, 'image/jpeg', .88))).arrayBuffer());
    c.width = 0; return scan.done = done;
  }
  const release = models => { for (const m of models) if (m.raster) { m.raster.then(closePdf).catch(() => {}); m.raster = null; } };
  return { isScan, recognize, adopt, ghosts, layout, flatten, stop, release };
})();
