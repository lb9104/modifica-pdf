// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Campi da compilare: quelli veri (AcroForm) e quelli soltanto disegnati, riconosciuti guardando la pagina
// (righe, puntini, riquadri, celle vuote, caselle). Dipende da PDFLib, pdfjs.mjs ed Engine.
const Forms = (() => {
  const { PDFName, PDFArray, PDFDict, PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList } = PDFLib, N = s => PDFName.of(s);

  // ---------- campi veri ----------
  // Ogni campo ha uno o piu' riquadri: { f, d, p, x, y, a, w, h, on }. x, y e' l'angolo in alto a sinistra, a l'angolo del testo.
  function real(model, d) {
    if (!model.form) return [];
    let list; try { list = model.doc.getForm().getFields(); } catch (e) { console.warn('campi modulo illeggibili', e); return []; }
    const at = new Map(), out = [];
    model.doc.getPages().forEach((p, i) => { const an = p.node.lookup(N('Annots')); if (an instanceof PDFArray) for (let k = 0; k < an.size(); k++) { const o = an.lookup(k); if (o instanceof PDFDict) at.set(o, i); } });
    list.forEach((x, idx) => {
      try {
        const f = { key: `${d}:F${idx}`, d, idx, real: true }, tu = x.acroField.dict.lookup(N('TU')), V = x.acroField.dict.lookup(N('V'));
        if (x.isReadOnly()) return; f.name = x.getName().split('.').pop().replace(/\[\d+\]$/, ''); f.label = tu?.decodeText?.().trim() || f.name;
        if (x instanceof PDFTextField) { if (x.isFileSelector()) return; f.kind = 'text'; f.multi = x.isMultiline(); f.max = x.getMaxLength(); f.secret = x.isPassword(); f.value = (V?.decodeText?.() ?? '').replace(/\r\n?/g, '\n'); }
        else if (x instanceof PDFCheckBox || x instanceof PDFRadioGroup) { f.kind = 'check'; f.radio = x instanceof PDFRadioGroup; f.value = V instanceof PDFName && V.decodeText() !== 'Off' ? V.decodeText() : ''; }
        else if (x instanceof PDFDropdown || x instanceof PDFOptionList) { f.kind = 'choice'; f.options = x.acroField.getOptions().map(o => ({ v: o.value.decodeText(), t: (o.display || o.value).decodeText() })); f.many = x.isMultiselect(); f.free = x instanceof PDFDropdown && x.isEditable(); f.value = x.acroField.getValues().map(v => v.decodeText()).join('\n'); }
        else return;
        f.boxes = x.acroField.getWidgets().map(w => { const r = w.getRectangle(), p = at.get(w.dict), on = w.getOnValue?.(); return w.getFlags() & 34 || p === undefined || r.width < 2 || r.height < 2 ? null : { f, d, p, x: r.x, y: r.y + r.height, a: 0, w: r.width, h: r.height, on: on ? on.decodeText() : 'Yes' }; }).filter(Boolean);
        if (f.boxes.length) out.push(f);
      } catch (e) { console.warn('campo ignorato', e); }
    });
    return out;
  }

  // ---------- dati personali ----------
  // Dal nome di un campo al tipo di dato che i browser sanno completare (attributo autocomplete). Nel dubbio nessuno: meglio un campo vuoto che un dato sbagliato.
  const NOT = /\b(nascita|nat[oa]|birth|born|coniuge|padre|madre|figli[oa]|genitore|minore|tutore|delegat[oa]|delega|beneficiari[oa]|spouse|father|mother|child|parent|guardian|proxy|appoint|emergenza|emergency|banca|bank|iban|utente|user ?name|file|firma|signature|pec|fax|rilasciat[oa]|issued|animale|pet|evento|event|prodotto|product)\b/;
  const KINDS = [
    ['email', /\be ?mail\b|\bposta elettronica\b/], ['tel', /\b(telefono|tel|cell|cellulare|telephone|phone|mobile)\b/], ['postal-code', /\b(cap|codice postale|zip|post ?code|postal code)\b/],
    ['organization', /\b(azienda|ditta|ragione sociale|societa|impresa|company|organi[sz]ation|employer|business name)\b/],
    ['name', /\bcognome\b.*\bnome\b|\bnome\b.*\bcognome\b|\bnominativo\b|\bfull name\b|\bsottoscritt[oa]\b|\bundersigned\b|\bname and surname\b|\b(first|given) (name )?and (last|family)\b/],
    ['family-name', /\b(cognome|surname|last ?name|family ?name)\b/], ['given-name', /\b(first ?name|given ?name|forename)\b|^nome( (cliente|richiedente|proprio|di battesimo))?$/], ['name', /^(your |applicant |customer )?name( (please print|in full|printed))?$/],
    ['address-line1', /\b(indirizzo|domicilio|street|address)\b|^(residente )?(in )?via\b|\bresidente in via\b/], ['address-level2', /\b(citta|comune|localita|city|town)\b|\bresidente (a|in)\b/], ['address-level1', /\b(provincia|prov|province|county)\b|^state\b/], ['country-name', /\b(paese|nazione|country)\b/]];
  const personal = f => { if (f.kind !== 'text' || f.secret || f.max < 2) return ''; for (const s of [f.label, f.name]) { const t = (s || '').replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim(); if (!t || NOT.test(t)) { if (t) return ''; continue; } const k = KINDS.find(([, r]) => r.test(t)); if (k) return k[0]; } return ''; };

  // ---------- campi disegnati ----------
  const S = 2; // punti immagine per punto tipografico
  // Inchiostro: cio' che si stacca dallo sfondo, stimato a riquadri perche' moduli e scansioni possono averlo colorato.
  function inkOf(px, W, H, noisy) {
    const L = new Uint8Array(W * H), I = new Uint8Array(W * H), T = 48, h = new Uint32Array(32);
    for (let i = 0, k = 0; i < L.length; i++, k += 4) L[i] = (px[k] * 77 + px[k + 1] * 151 + px[k + 2] * 28) >> 8;
    for (let y0 = 0; y0 < H; y0 += T) for (let x0 = 0; x0 < W; x0 += T) {
      const y1 = Math.min(H, y0 + T), x1 = Math.min(W, x0 + T); h.fill(0); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) h[L[y * W + x] >> 3]++;
      let m = 0; for (let i = 1; i < 32; i++) if (h[i] >= h[m]) m = i; const bg = m * 8 + 4, t = noisy ? 45 : 24;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (Math.abs(L[y * W + x] - bg) > t) I[y * W + x] = 1;
    }
    if (noisy) { const O = I.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (O[i] && O[i - 1] + O[i + 1] + O[i - W] + O[i + W] + O[i - W - 1] + O[i - W + 1] + O[i + W - 1] + O[i + W + 1] < 2) I[i] = 0; } }
    return { L, I };
  }
  // Zone vuote separate dall'inchiostro: l'interno di una cella o di una casella e' una zona a se'.
  function zones(I, W, H) {
    const Z = new Int32Array(W * H), list = [null], stack = [];
    for (let s = 0; s < Z.length; s++) {
      if (I[s] || Z[s]) continue; const n = list.length, z = { x0: W, y0: H, x1: 0, y1: 0, area: 0 }; list.push(z); stack.push(s);
      while (stack.length) {
        let i = stack.pop(); if (Z[i] || I[i]) continue; const y = (i / W) | 0, lo = y * W, hi = lo + W; while (i > lo && !I[i - 1] && !Z[i - 1]) i--;
        const a = i; let up = false, dn = false;
        for (; i < hi && !I[i] && !Z[i]; i++) { Z[i] = n; const u = y > 0 && !I[i - W] && !Z[i - W], v = y < H - 1 && !I[i + W] && !Z[i + W]; if (u && !up) stack.push(i - W); if (v && !dn) stack.push(i + W); up = u; dn = v; }
        z.area += i - a; z.x0 = Math.min(z.x0, a - lo); z.x1 = Math.max(z.x1, i - 1 - lo); z.y0 = Math.min(z.y0, y); z.y1 = Math.max(z.y1, y);
      }
    }
    return { Z, list };
  }
  // Tratti orizzontali sottili con spazio libero sopra, anche tratteggiati o punteggiati.
  function strokes(I, W, H) {
    const live = Array(H + 2).fill(null), all = [], THIN = 2.5 * S, CLEAR = 7.5 * S, GAP = 6 * S;
    for (let x = 0; x < W; x++) {
      let last = -1e6;
      for (let y = 0; y < H; y++) {
        if (!I[y * W + x]) continue; const y0 = y; while (y < H && I[y * W + x]) y++; const t = y - y0, up = y0 - Math.max(last, -1); last = y;
        if (t > THIN || up < CLEAR) continue;
        const c = y0 + ((t - 1) >> 1); let r = null;
        for (const k of [c, c - 1, c + 1, c - 2, c + 2]) { const q = live[k]; if (q && x - q.x1 <= GAP && (!r || q.n > r.n)) r = q; }
        if (r) for (let g = r.x1 + 1; g < x && r; g++) for (let k = Math.max(0, c - (CLEAR | 0)); k <= Math.min(H - 1, c + 2); k++) if (I[k * W + g]) { r = null; break; }
        if (!r) { r = { x0: x, y: c, n: 0, h: 1e6, t: 0, st: [x] }; all.push(r); } else if (x - r.x1 > 1 && r.st.length < 3) r.st.push(x);
        if (r.x1 !== x) r.n++; r.x1 = x; r.y1 = c; r.h = Math.min(r.h, up); r.t = Math.max(r.t, t); live[c] = r;
      }
    }
    for (const r of all) if (r.st.length > 2 && r.st[1] - r.st[0] > 1.35 * (r.st[2] - r.st[1])) r.x0 = r.st[1]; // il punto di "n." prima dei puntini
    return all.filter(r => r.x1 - r.x0 >= 5 * S && r.n / (r.x1 - r.x0 + 1) > .12);
  }

  function analyse(px, W, H, noisy, rects) { // restituisce i campi in punti immagine: { kind, x0, y0, x1, y1, cells }
    const { L, I } = inkOf(px, W, H, noisy), { Z, list } = zones(I, W, H), out = [], P = S, sum = new Uint32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += I[y * W + x]; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + r; } }
    const cl = (v, m) => Math.max(0, Math.min(m, Math.round(v))), ink = (x0, y0, x1, y1) => { x0 = cl(x0, W); x1 = cl(x1, W); y0 = cl(y0, H); y1 = cl(y1, H); return x1 <= x0 || y1 <= y0 ? 0 : sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0]; };
    const hits = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.y0 < b.y1 - m && a.y1 > b.y0 + m, add = (kind, x0, y0, x1, y1, more) => { const f = { kind, x0, y0, x1, y1, ...more }; if (!out.some(o => hits(o, f, 2))) out.push(f); };

    // celle e caselle
    const small = [], cells = [];
    for (let n = 1; n < list.length; n++) {
      const z = list[n], w = (z.x1 - z.x0 + 1) / P, h = (z.y1 - z.y0 + 1) / P; if (w < 5 || h < 5 || w * h * P * P > W * H * .4 || !z.x0 || !z.y0 || z.x1 === W - 1 || z.y1 === H - 1) continue;
      const fill = z.area / (w * h * P * P), e = noisy ? 3 : 1, empty = !ink(z.x0 + e, z.y0 + e, z.x1 + 1 - e, z.y1 + 1 - e), r = w / h;
      if (empty && fill > .92 && w <= 24 && h <= 30) { small.push({ ...z, w, h }); continue; }
      if (w >= 6 && w <= 15 && r > .9 && r < 1.1 && fill > .73 && fill < .85) { // cerchietto isolato, non una lettera O
        const g = 3 * P, b = 2.5 * P; if (!ink(z.x0 - b - g, z.y0, z.x0 - b, z.y1) && !ink(z.x1 + b, z.y0, z.x1 + b + g, z.y1)) add('check', z.x0, z.y0, z.x1 + 1, z.y1 + 1); continue;
      }
      if (w < 18 || h < 8.5) continue;
      // il bordo interno deve essere libero su tutti i lati: altrimenti non e' un rettangolo
      const m = 3 + (noisy ? 3 : 0); let ok = 0, tot = 0; for (let x = z.x0 + m; x <= z.x1 - m; x += 2) { tot += 2; ok += (Z[(z.y0 + m) * W + x] === n) + (Z[(z.y1 - m) * W + x] === n); } for (let y = z.y0 + m; y <= z.y1 - m; y += 2) { tot += 2; ok += (Z[y * W + z.x0 + m] === n) + (Z[y * W + z.x1 - m] === n); }
      if (ok < tot * .88) continue; if (empty || !ink(z.x0 + m, z.y0 + m, z.x1 - m, z.y1 - m)) { cells.push(z); continue; }
      // cella con una didascalia: resta da compilare lo spazio sotto, oppure quello a destra dei due punti
      const row = y => ink(z.x0 + m, y, z.x1 - m, y + 1), col = x => ink(x, z.y0 + m, x + 1, z.y1 - m); let a = z.y0 + m, b = z.y1 - m - 1, c = z.x1 - m - 1; while (a < b && !row(a)) a++; while (b > a && !row(b)) b--; while (c > z.x0 && !col(c)) c--;
      const under = (z.y1 - b) / P, over = (a - z.y0) / P;
      if (under >= 11 && under > over * 1.6 && b - a < 20 * P) cells.push({ ...z, y0: b + 2 }); else if ((z.x1 - c) / P >= 30 && b - a < 20 * P) cells.push({ ...z, x0: c + 3 * P, colon: true });
    }
    // foglio a quadretti: caselle quasi quadrate impilate a decine non sono campi
    const stacked = small.filter(s => s.w / s.h > .7 && s.w / s.h < 1.4 && small.some(q => q !== s && Math.abs(q.x0 - s.x0) < 3 && Math.min(Math.abs(q.y0 - s.y1), Math.abs(s.y0 - q.y1)) <= 2.5 * P)); if (stacked.length > 80) for (const s of stacked) small.splice(small.indexOf(s), 1);
    small.sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0); const taken = new Set();
    for (const s of small) {
      if (taken.has(s)) continue; const g = [s]; taken.add(s);
      for (;;) { const l = g[g.length - 1], n = small.find(q => !taken.has(q) && Math.abs(q.y0 - l.y0) <= 3 && Math.abs(q.h - l.h) <= 1.5 && Math.abs(q.w - l.w) <= Math.max(1.5, l.w * .2) && q.x0 > l.x1 && q.x0 - l.x1 <= 2.5 * P + 1); if (!n) break; g.push(n); taken.add(n); }
      const x1 = g[g.length - 1].x1 + 1; if (g.length > 1 && s.h >= 7.5) add('comb', s.x0, s.y0, x1, s.y1 + 1, { cells: g.map(q => [(q.x0 - s.x0) / (x1 - s.x0), (q.x1 + 1 - s.x0) / (x1 - s.x0)]) });
      else { const r = s.w / s.h; if (r > .75 && r < 1.34 && s.w <= 18 && s.h <= 18) add('check', s.x0, s.y0, x1, s.y1 + 1); else if (s.w >= 18 && s.h >= 8.5) add('box', s.x0, s.y0, x1, s.y1 + 1); }
    }
    for (const z of cells) add('box', z.x0, z.y0, z.x1 + 1, z.y1 + 1, z.colon && { colon: true });

    // righe e puntini su cui scrivere
    const above = r => { let same = 0, tot = 0; for (let k = 1; k < 12; k++) { const x = Math.round(r.x0 + (r.x1 - r.x0) * k / 12), yy = Math.round(r.y + (r.y1 - r.y) * k / 12); let u = 0, v = 0; for (let j = 2; j < 10 && !u; j++) u = yy - j >= 0 ? Z[(yy - j) * W + x] : 0; for (let j = 2; j < 10 && !v; j++) v = yy + j < H ? Z[(yy + j) * W + x] : 0; if (u && v) { tot++; same += u === v; } } return tot && same >= tot * .6; };
    // Un filetto che in parte ha testo sopra sottolinea un titolo: non e' uno spazio da compilare. Le stanghette sottili non contano.
    const busy = r => { let n = 0; for (const s of [-1, 1]) { let x = s < 0 ? r.x0 - 1 : r.x1 + 1, y = s < 0 ? r.y : r.y1, k = 0; for (; x >= 0 && x < W; x += s) { const q = [y, y - 1, y + 1].find(v => I[v * W + x]); if (q === undefined) break; y = q; if (ink(x, y - 8 * P, x + 1, y - 2 * P)) k++; else { if (k > 2 * P) n += k; k = 0; } } if (k > 2 * P) n += k; } return n > 10 * P; };
    const seg = strokes(I, W, H).filter(r => above(r) && !busy(r)).sort((a, b) => a.x0 - b.x0 || a.y - b.y), len = r => (r.x1 - r.x0 + 1) / P, near = (a, b) => Math.abs(b.y - a.y1) <= 2;
    const line = (r, more) => { const y = Math.min(r.y, r.y1) - (r.t >> 1); add('line', r.x0, y - Math.max(10, Math.min(15, r.h / P - 1)) * P, r.x1 + 1, y, more); };
    const long = seg.filter(r => len(r) >= 24), used = new Set();
    for (const r of seg) { // segni uniti da stanghette (|__|__|) o da barre (__/__/____)
      if (used.has(r) || len(r) < 6) continue; const g = [r];
      for (;;) { const l = g[g.length - 1], n = seg.find(q => !used.has(q) && !g.includes(q) && near(l, q) && len(q) >= 6 && q.x0 > l.x1 && q.x0 - l.x1 <= 8 * P && ink(l.x1 + 1, l.y1 - 6 * P, q.x0, l.y1 + 3)); if (!n) break; g.push(n); }
      if (g.length < 2) continue; const top = Math.max(...g.map(len)), many = g.length > 2, bar = (a, b) => { let n = 0; for (let x = a.x1 + 1; x < b.x0; x++) n += ink(x, a.y1 - 6 * P, x + 1, a.y1 - P) > 0; return n <= 1.6 * P; }, tight = g.every((q, i) => !i || (q.x0 - g[i - 1].x1 <= (many ? 6 : 4) * P && bar(g[i - 1], q)));
      if (tight && top <= 24 && g.every(q => len(q) >= top * (many ? .6 : .8))) { const x1 = g[g.length - 1].x1 + 1, y = r.y - (r.t >> 1); g.forEach(q => used.add(q)); add('comb', r.x0, y - Math.max(11, Math.min(18, Math.min(...g.map(q => q.h)) / P)) * P, x1, y, { cells: g.map(q => [(q.x0 - r.x0) / (x1 - r.x0), (q.x1 + 1 - r.x0) / (x1 - r.x0)]) }); }
      else if (g.every(q => len(q) >= 8 && len(q) <= 70)) g.forEach(q => { used.add(q); line(q); });
    }
    const dotted = r => r.n / (r.x1 - r.x0 + 1) < .8, tail = r => dotted(r) && ink(r.x1 + 2, r.y - 8 * P, r.x1 + 24 * P, r.y + 2) && !ink(r.x1 + 44 * P, r.y - 8 * P, W, r.y + 2), index = long.filter(tail).length >= 3; // puntini di un indice
    for (const r of long) {
      if (used.has(r) || (index && tail(r))) continue; const w = r.x1 - r.x0, left = ink(r.x0 - 14 * P, r.y - 8 * P, r.x0 - 1, r.y + 2);
      const twin = long.some(q => q !== r && Math.abs(q.x0 - r.x0) < 8 * P && Math.abs(q.x1 - r.x1) < 8 * P && Math.abs(q.y - r.y) > 10 * P && Math.abs(q.y - r.y) < 45 * P);
      const below = ink(r.x0, r.y + r.t + 2, r.x1, r.y + 16 * P), under = below && !ink(r.x1 + 4 * P, r.y + r.t + 2, r.x1 + 40 * P, r.y + 14 * P), over = (!below || under) && ink(r.x0, r.y - 45 * P, r.x1, r.y - 8 * P);
      if (left || twin || (w < W * .6 && (under || over))) line(r);
    }

    // riquadri senza bordo su fondo colorato, o colorati su fondo bianco
    const flat = (x0, y0, x1, y1) => { let a = 255, b = 0, s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = L[y * W + x]; if (v < a) a = v; if (v > b) b = v; s += v; n++; } return n ? { d: b - a, v: s / n } : { d: 255, v: 0 }; };
    for (const q of rects) {
      const [x0, y0, x1, y1] = q.map(Math.round), w = (x1 - x0) / P, h = (y1 - y0) / P, sq = w >= 6 && w <= 18 && h >= 6 && h <= 18 && w / h > .75 && w / h < 1.34;
      if (!(sq || (w >= 25 && h >= 9 && h <= 220)) || w * P > W * .92 || x0 < 4 || y0 < 4 || x1 > W - 4 || y1 > H - 4 || out.some(o => hits(o, { x0, y0, x1, y1 }, 2))) continue;
      const i = flat(x0 + 3, y0 + 3, x1 - 3, y1 - 3); if (i.d > 12 || i.v < 205) continue;
      const sides = [flat(x0, y0 - 4, x1, y0 - 2), flat(x0, y1 + 2, x1, y1 + 4), flat(x0 - 4, y0, x0 - 2, y1), flat(x1 + 2, y0, x1 + 4, y1)], diff = sides.filter(s => Math.abs(s.v - i.v) >= 4).length;
      if (diff >= 3 && (h <= 40 || i.v > sides[0].v)) add(sq ? 'check' : 'box', x0 + 1, y0 + 1, x1 - 1, y1 - 1);
    }
    return out.slice(0, 600);
  }

  // Riconosce i campi disegnati di una pagina. `turn` e' la rotazione aggiunta dall'utente.
  async function detect(model, d, i, turn) {
    model.raster = model.raster || openPdf(model.bytes.slice());
    const page = model.pages[i], p = await (await model.raster).getPage(i + 1), rotation = (p.rotate + turn + 360) % 360, v1 = p.getViewport({ scale: 1, rotation }); if (v1.width * v1.height * S * S > 2.4e7) return [];
    const vp = p.getViewport({ scale: S, rotation }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const g = c.getContext('2d', { willReadFrequently: true });
    await p.render({ canvas: c, viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise;
    const rects = (page.info.rects || []).map(r => { const [a, b] = vp.convertToViewportPoint(r[0], r[1]), [x, y] = vp.convertToViewportPoint(r[2], r[3]); return [Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y)]; });
    const raw = analyse(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, (page.info.scans || []).some(s => s.area > .5), rects); c.width = c.height = 0;
    // caratteri della pagina con la loro posizione, per dare un nome ai campi e scegliere la dimensione del testo
    const chars = page.segs.flatMap(s => { const m = Engine.mul(s.m, s.ctx ? s.ctx.base : [1, 0, 0, 1, 0, 0]), size = Math.hypot(m[2], m[3]), at = u => v1.convertToViewportPoint(m[4] + u * m[0], m[5] + u * m[1]); return s.gl.map(o => { const a = at(o.x), b = at(o.x + o.w); return { u: o.u, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y: a[1], size }; }); });
    const sizes = chars.filter(o => /\w/.test(o.u) && o.size > 5 && o.size < 15).map(o => o.size).sort((a, b) => a - b), usual = sizes.length ? sizes[sizes.length >> 1] : 11;
    raw.sort((a, b) => Math.abs(a.y1 - b.y1) < 5 * S ? a.x0 - b.x0 : a.y1 - b.y1);
    const read = l => { l.sort((a, b) => a.x0 - b.x0); let t = '', e = null; for (const o of l) { if (e !== null && o.x0 - e > 20) t = ''; if (e !== null && o.x0 - e > 1.5 && !/\s$/.test(t)) t += ' '; t += o.u; e = o.x1; } return t; }, tidy = t => t.replace(/[\s:|/_(.…]+$/, '').split(/[_.…|]{2,}|\|/).pop().replace(/[\s:|/_(]+$/, '').replace(/^[\s|/_,;.)]+/, '').trim().slice(-60);
    const fields = [];
    raw.forEach((r, k) => {
      const [x0, y0, x1, y1] = [r.x0, r.y0, r.x1, r.y1].map(v => v / S), w = x1 - x0, h = y1 - y0, mid = r.kind === 'line' || r.kind === 'comb' ? y1 - 2 : (y0 + y1) / 2 + 3, base = o => Math.abs(o.y - mid) < 6;
      const left = chars.filter(o => base(o) && o.x1 <= x0 + 1 && o.x1 > x0 - 260), lt = read(left), end = left.length ? left[left.length - 1].x1 : -1e3; if (r.colon && !/:\s*$/.test(lt)) return;
      const right = r.kind === 'check' ? read(chars.filter(o => base(o) && o.x0 >= x1 - 1 && o.x0 < x1 + 220)).split(/[□☐❏❑❒○]|\s{3,}/)[0].trim().slice(0, 60) : '', near = (a, b) => read(chars.filter(o => o.y > a && o.y < b && o.x0 >= x0 - 3 && o.x1 <= x1 + 3)).trim().slice(0, 60);
      const up = m => { const l = chars.filter(o => o.y < y0 + 2 && o.y > y0 - m && o.x0 >= x0 - 3 && o.x1 <= x1 + 3 && /\S/.test(o.u)), y = Math.max(...l.map(o => o.y)), cut = chars.some(o => Math.abs(o.y - y) < 3 && /\S/.test(o.u) && ((o.x0 < x0 - 3 && o.x1 > x0 - 6) || (o.x1 > x1 + 3 && o.x0 < x1 + 1))); return cut ? '' : tidy(near(y - 3, y + 3)); }; // la riga di testo piu' vicina sopra il campo
      const label = right || (r.kind === 'box' && up(16)) || (x0 - end < 40 && tidy(lt)) || up(r.kind === 'box' ? 150 : 16) || (r.kind === 'line' && tidy(near(y1 + 3, y1 + 16))) || up(45) || '';
      const a = v1.convertToPdfPoint(x0, y0), b = v1.convertToPdfPoint(x0 + 100, y0), f = { key: `${d}:${i}:${turn}:v${Math.round(x0)},${Math.round(y1)}`, d, p: i, kind: r.kind === 'check' ? 'check' : 'text', shape: r.kind, cells: r.cells, max: r.cells?.length, multi: r.kind === 'box' && h > 30, size: Math.max(7, Math.min(13, usual)), label, value: '' };
      f.boxes = [{ f, d, p: i, x: a[0], y: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), w, h, on: 'X' }]; fields.push(f);
    });
    return fields;
  }
  return { real, detect, personal };
})();
