// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Motore di modifica: legge gli operatori di testo del PDF, li raggruppa in righe
// e riscrive solo i glifi cambiati, usando quando possibile il font originale.
// Dipende da PDFLib (pdf-lib) e GLYPHS (nome glifo -> esadecimale unicode).
const Engine = (() => {
  const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRawStream, PDFNumber, PDFRef, StandardFonts, decodePDFRawStream } = PDFLib;
  const N = s => PDFName.of(s);
  const mul = (m, n) => [
    m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
  const ID = [1, 0, 0, 1, 0, 0];
  const num = v => { const s = (+v).toFixed(Math.abs(v) < 1 ? 9 : 5).replace(/\.?0+$/, ''); return s === '-0' || s === '' ? '0' : s; };
  const toBin = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
  const fromBin = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const hex = s => { let h = ''; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(2, '0'); return h; };
  const nums = a => a instanceof PDFArray ? Array.from({ length: a.size() }, (_, i) => { const v = a.lookup(i); return v instanceof PDFNumber ? v.asNumber() : 0; }) : null;
  const nameOf = o => o instanceof PDFName ? o.asString().slice(1) : null;
  const numOf = (o, d) => o instanceof PDFNumber ? o.asNumber() : d;

  // ---------- lettura del flusso di contenuto ----------
  const WS = /[\0\t\n\f\r ]/, DELIM = /[\0\t\n\f\r ()<>[\]{}/%]/;
  function tokenize(s) {
    const ops = []; let i = 0, args = [], start = -1; const L = s.length;
    const skip = () => { for (; i < L;) { if (WS.test(s[i])) i++; else if (s[i] === '%') { while (i < L && s[i] !== '\n' && s[i] !== '\r') i++; } else break; } };
    const str = () => {
      let d = 1, o = ''; i++;
      while (i < L) {
        const c = s[i++];
        if (c === '\\') {
          const e = s[i++];
          if (e >= '0' && e <= '7') { let v = e; while (v.length < 3 && s[i] >= '0' && s[i] <= '7') v += s[i++]; o += String.fromCharCode(parseInt(v, 8) & 255); }
          else if (e === '\r') { if (s[i] === '\n') i++; } else if (e === '\n') { /* a capo ignorato */ }
          else o += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[e] ?? e ?? '';
        } else if (c === '(') { d++; o += c; } else if (c === ')') { if (!--d) break; o += c; } else o += c;
      }
      return { s: o };
    };
    const value = () => {
      skip(); const c = s[i];
      if (c === '(') return str();
      if (c === '<' && s[i + 1] !== '<') { const e = s.indexOf('>', i); let h = s.slice(i + 1, e < 0 ? L : e).replace(/[^0-9a-fA-F]/g, ''); i = e < 0 ? L : e + 1; if (h.length % 2) h += '0'; let o = ''; for (let k = 0; k < h.length; k += 2) o += String.fromCharCode(parseInt(h.substr(k, 2), 16)); return { s: o }; }
      if (c === '<') { i += 2; for (;;) { skip(); if (i >= L) break; if (s[i] === '>') { i += 2; break; } value(); } return { dict: 1 }; }
      if (c === '[') { i++; const a = []; for (;;) { skip(); if (i >= L) break; if (s[i] === ']') { i++; break; } a.push(value()); } return a; }
      if (c === '/') { let j = ++i; while (j < L && !DELIM.test(s[j])) j++; const n = s.slice(i, j); i = j; return { n }; }
      if (c === ')' || c === '>' || c === ']' || c === '{' || c === '}') { i++; return { junk: 1 }; }
      let j = i; while (j < L && !DELIM.test(s[j])) j++; const w = s.slice(i, j); i = j;
      return /^[+-]?[\d.]/.test(w) || /^-+\d/.test(w) ? (parseFloat(w.replace(/^-+/, '-')) || 0) : { w };
    };
    for (;;) {
      skip(); if (i >= L) break;
      const at = i, v = value(); if (start < 0) start = at;
      if (v && v.w !== undefined && !['true', 'false', 'null'].includes(v.w)) {
        if (v.w === 'BI') {
          const m = /\sID[\s]/g; m.lastIndex = i; const a = m.exec(s);
          const e = /[\s]EI(?=[\s]|$)/g; e.lastIndex = a ? a.index + 4 : i; const b = e.exec(s); i = b ? b.index + 3 : L;
        }
        ops.push({ op: v.w, a: args, start, end: i }); args = []; start = -1;
      } else args.push(v);
    }
    return ops;
  }

  // ---------- font ----------
  const cp = l => { const d = new TextDecoder(l); return Array.from({ length: 256 }, (_, i) => i < 32 ? '' : d.decode(new Uint8Array([i]))); };
  const WIN = cp('windows-1252'), MAC = cp('macintosh');
  const STD = WIN.slice(0, 127); STD[39] = '\u2019'; STD[96] = '\u2018';
  '161¡162¢163£164⁄165¥166ƒ167§168¤169\'170“171«172‹173›174ﬁ175ﬂ177–178†179‡180·182¶183•184‚185„186”187»188…189‰191¿193`194´195ˆ196˜197¯198˘199˙200¨202˚203¸205˝206˛207ˇ208—225Æ227ª232Ł233Ø234Œ235º241æ245ı248ł249ø250œ251ß'
    .replace(/(\d{3})(\D)/g, (_, c, u) => { STD[+c] = u; });
  const glyphName = n => {
    if (GLYPHS[n]) return String.fromCodePoint(parseInt(GLYPHS[n], 16));
    let m = /^uni([0-9A-F]{4})/.exec(n) || /^u([0-9A-F]{4,6})$/.exec(n);
    if (m) return String.fromCodePoint(parseInt(m[1], 16));
    const b = n.split('.')[0]; if (b && b !== n) return glyphName(b);
    return null;
  };
  const LIG = { 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬀ': 'ff', 'ﬃ': 'ffi', 'ﬄ': 'ffl', '\u00a0': ' ', '\u00ad': '-' };
  const norm = u => u && u.replace(/[ﬀ-ﬄ\u00a0\u00ad]/g, c => LIG[c]);
  function parseCMap(t) {
    const m = new Map(), u16 = h => { let o = ''; for (let i = 0; i + 3 < h.length; i += 4) o += String.fromCharCode(parseInt(h.substr(i, 4), 16)); if (h.length === 2) o = String.fromCharCode(parseInt(h, 16)); return o; };
    for (const b of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
      for (const x of b[1].matchAll(/<([^>]*)>\s*<([^>]*)>/g)) m.set(parseInt(x[1].replace(/\s/g, ''), 16), u16(x[2].replace(/\s/g, '')));
    for (const b of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
      for (const x of b[1].matchAll(/<([^>]*)>\s*<([^>]*)>\s*(?:<([^>]*)>|\[([^\]]*)\])/g)) {
        const lo = parseInt(x[1], 16), hi = Math.min(parseInt(x[2], 16), lo + 65535);
        if (x[3] !== undefined) { const u = u16(x[3].replace(/\s/g, '')); for (let c = lo; c <= hi && u; c++) m.set(c, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + c - lo)); }
        else [...x[4].matchAll(/<([^>]*)>/g)].forEach((h, k) => m.set(lo + k, u16(h[1].replace(/\s/g, ''))));
      }
    return m;
  }
  function stdFor(name, flags = 0) {
    const b = /bold|black|heavy|demi|semibd|-?bd\b/i.test(name) || (flags & 262144), it = /ital|obli/i.test(name) || (flags & 64);
    const fam = /cour|mono|consol|typewriter/i.test(name) || (flags & 1) ? 'Courier'
      : /helv|arial|sans|calibri|verdana|tahoma|segoe|roboto|lato|inter|open/i.test(name) ? 'Helvetica'
        : /times|roman|serif|georgia|garamond|cambria|caladea|constantia|baskerville|bodoni|palatino|book|minion|cmr/i.test(name) || (flags & 2) ? 'Times' : 'Helvetica';
    const k = fam === 'Times' ? 'TimesRoman' + (b || it ? '' : '') : fam;
    return StandardFonts[(b || it) ? k + (b ? 'Bold' : '') + (it ? (fam === 'Times' ? 'Italic' : 'Oblique') : '') : k];
  }
  const metrics = {};
  let scratch;
  async function initMetrics() {
    scratch = await PDFDocument.create();
    for (const v of Object.values(StandardFonts)) if (!/Symbol|Zapf/.test(v)) metrics[v] = scratch.embedStandardFont(v);
  }
  const stdWidth = (f, ch) => { try { return metrics[f].widthOfTextAtSize(ch, 1000) / 1000; } catch { return null; } };

  function loadFont(doc, d) {
    const get = (o, k) => o.lookup(N(k));
    const sub = nameOf(get(d, 'Subtype')), base = nameOf(get(d, 'BaseFont')) || '';
    const f = { name: base.replace(/^[A-Z]{6}\+/, ''), u: new Map(), used: new Set(), editable: true, bytes: 1, w: () => 0, sub };
    let tu = null; const ts = get(d, 'ToUnicode');
    if (ts instanceof PDFRawStream) try { tu = parseCMap(toBin(decodePDFRawStream(ts).decode())); } catch { /* mappa assente */ }
    if (sub === 'Type0') {
      f.bytes = 2; const enc = nameOf(get(d, 'Encoding')); f.editable = enc === 'Identity-H' && !!tu;
      const de = get(d, 'DescendantFonts'), c = de instanceof PDFArray ? de.lookup(0) : null, W = new Map(); let dw = 1;
      if (c instanceof PDFDict) {
        dw = numOf(get(c, 'DW'), 1000) / 1000; const a = get(c, 'W');
        if (a instanceof PDFArray) for (let i = 0; i < a.size();) {
          const s = numOf(a.lookup(i), 0), n = a.lookup(i + 1);
          if (n instanceof PDFArray) { nums(n).forEach((v, k) => W.set(s + k, v / 1000)); i += 2; }
          else { const v = numOf(a.lookup(i + 2), 0) / 1000; for (let k = s; k <= numOf(n, s) && k < s + 65536; k++) W.set(k, v); i += 3; }
        }
        const fd = get(c, 'FontDescriptor'); f.flags = fd instanceof PDFDict ? numOf(get(fd, 'Flags'), 0) : 0;
      }
      f.w = c => W.get(c) ?? dw;
      if (tu) for (const [k, v] of tu) if (v && v !== '\0') f.u.set(k, norm(v));
      f.can = () => true;
    } else {
      const fd = get(d, 'FontDescriptor'), hasFd = fd instanceof PDFDict; f.flags = hasFd ? numOf(get(fd, 'Flags'), 0) : 0;
      const embedded = hasFd && ['FontFile', 'FontFile2', 'FontFile3'].some(k => fd.has(N(k)));
      const enc = get(d, 'Encoding'); let bn = nameOf(enc), diff = null;
      if (enc instanceof PDFDict) { bn = nameOf(get(enc, 'BaseEncoding')); diff = get(enc, 'Differences'); }
      const tab = bn === 'WinAnsiEncoding' ? WIN : bn === 'MacRomanEncoding' ? MAC : sub === 'TrueType' ? WIN : STD;
      tab.forEach((u, c) => { if (u && u !== '\ufffd') f.u.set(c, norm(u)); });
      if (diff instanceof PDFArray) { let c = 0; for (let i = 0; i < diff.size(); i++) { const v = diff.lookup(i); if (v instanceof PDFNumber) c = v.asNumber(); else { const u = glyphName(nameOf(v) || ''); if (u) f.u.set(c, norm(u)); else f.u.delete(c); c++; } } }
      if (tu) for (const [k, v] of tu) if (v && v !== '\0') f.u.set(k, norm(v));
      const ws = nums(get(d, 'Widths')), fc = numOf(get(d, 'FirstChar'), 0), mw = hasFd ? numOf(get(fd, 'MissingWidth'), 0) / 1000 : 0;
      let k = 1 / 1000; if (sub === 'Type3') k = (nums(get(d, 'FontMatrix')) || [0.001])[0];
      const std = stdFor(f.name, f.flags);
      f.w = ws ? c => { const v = ws[c - fc]; return v === undefined ? mw : v * k; } : c => f.u.get(c) ? stdWidth(std, f.u.get(c)) ?? 0.5 : 0;
      const subset = embedded && /^[A-Z]{6}\+/.test(base), zeros = ws && ws.some(v => v === 0);
      f.can = c => !embedded ? (sub !== 'Type3' && !/symbol|dingbat/i.test(f.name)) : (!ws || ws[c - fc] > 0) && (!subset || (tu && tu.has(c)) || zeros);
      if (!embedded && sub !== 'Type3' && /symbol|dingbat/i.test(f.name)) f.editable = false;
      if (!embedded && /#[89A-F][0-9A-F]/i.test(base)) f.editable = false; // caratteri asiatici non inclusi: i codici sono a due byte
    }
    f.fallback = stdFor(f.name, f.flags);
    return f;
  }
  function reverse(f) {
    if (f.rev && f.revN === f.used.size) return f.rev;
    const r = new Map(), codes = [...f.u.keys()].sort((a, b) => a - b);
    for (const c of codes) if (f.used.has(c) && !r.has(f.u.get(c))) r.set(f.u.get(c), c);
    for (const c of codes) if (!r.has(f.u.get(c)) && f.can(c)) r.set(f.u.get(c), c);
    f.revN = f.used.size; return f.rev = r;
  }

  // ---------- interpretazione ----------
  function contentString(doc, page) {
    const c = page.node.lookup(N('Contents')), out = [];
    const add = s => { if (s instanceof PDFRawStream) out.push(toBin(decodePDFRawStream(s).decode())); };
    if (c instanceof PDFArray) for (let i = 0; i < c.size(); i++) add(c.lookup(i)); else add(c);
    return out.join('\n');
  }
  function run(model, src, res, base, depth, info) {
    const ctx = { src, ops: tokenize(src), base, forms: {}, segs: [], shows: {}, depth: 0 };
    const sub = k => { const d = res && res.lookup(N(k)); return d instanceof PDFDict ? d : null; };
    const fonts = sub('Font'), xo = sub('XObject');
    const font = name => {
      const raw = fonts && fonts.get(N(name)); if (!raw) return null;
      const d = fonts.lookup(N(name)); if (!(d instanceof PDFDict)) return null;
      if (!model.fonts.has(d)) model.fonts.set(d, loadFont(model.doc, d)); return model.fonts.get(d);
    };
    let g = { ctm: ID, fn: '', font: null, fs: 1, tc: 0, tw: 0, tz: 1, tl: 0, ts: 0, tr: 0, fill: '0 g', stroke: '0 G', lw: 1, gs: '', cs: '', CS: '', ca: 1, mix: false };
    const st = []; let tm = ID, tlm = ID, off = 0, glyphs = []; // off: avanzamento dall'inizio della riga
    // Tracciati: servono i limiti dei ritagli e di cio' che viene dipinto tra una parola e l'altra.
    const paints = []; let path = null, clipping = false, boxes = [];
    const reach = (...p) => { for (let k = 0; k < p.length; k += 2) { const x = p[k] * g.ctm[0] + p[k + 1] * g.ctm[2] + g.ctm[4], y = p[k] * g.ctm[1] + p[k + 1] * g.ctm[3] + g.ctm[5]; path = path ? [Math.min(path[0], x), Math.min(path[1], y), Math.max(path[2], x), Math.max(path[3], y)] : [x, y, x, y]; } };
    // info.over: cio' che viene dipinto, in ordine e nello spazio della pagina. Dice quali righe potrebbero avere sopra un disegno.
    const over = (r, m) => { const p = [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]], xs = p.map(([x, y]) => x * m[0] + y * m[2] + m[4]), ys = p.map(([x, y]) => x * m[1] + y * m[3] + m[5]); info.over.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }, ALL = [-1e9, -1e9, 1e9, 1e9];
    const endPath = paint => { if (paint && path) { paints.push(path); over(path, base); } if (paint) for (const r of boxes) if (info.rects.length < 3000) info.rects.push(r); boxes = []; if (clipping && path) { const c = g.clip; g = { ...g, clip: c ? [Math.max(c[0], path[0]), Math.max(c[1], path[1]), Math.min(c[2], path[2]), Math.min(c[3], path[3])] : path }; } path = null; clipping = false; };
    const nl = (x, y) => { off = 0; tm = tlm = mul([1, 0, 0, 1, x, y], tlm); };
    const show = (items, i, pre) => {
      const f = g.font, rec = { pre, items: [], fs: g.fs }; ctx.shows[i] = rec;
      for (const it of items) {
        if (typeof it === 'number') { rec.items.push(it); const d = -it / 1000 * g.fs * g.tz; off += d; tm = mul([1, 0, 0, 1, d, 0], tm); continue; }
        if (!it || it.s === undefined) continue;
        const B = f ? f.bytes : 1;
        for (let k = 0; k + B <= it.s.length; k += B) {
          const code = B === 2 ? it.s.charCodeAt(k) * 256 + it.s.charCodeAt(k + 1) : it.s.charCodeAt(k), w = f ? f.w(code) : 0;
          const ex = g.tc + (B === 1 && code === 32 ? g.tw : 0), adv = w * g.fs + ex;
          const m = mul([g.fs * g.tz, 0, 0, g.fs, 0, g.ts], mul(tm, g.ctm));
          const o = { op: i, raw: it.s.substr(k, B), code, u: f ? f.u.get(code) ?? null : null, w, ex: g.fs ? ex / g.fs : 0, adv, m, g, z: paints.length, zi: info.covers.length, zo: info.over.length };
          if (g.tr !== 3 && (o.u === null || !f.editable)) over([0, -.2, w, .8], mul(m, base)); // lettere visibili che non si possono leggere
          if (f) f.used.add(code); rec.items.push(o); glyphs.push(o); off += adv * g.tz; tm = mul([1, 0, 0, 1, adv * g.tz, 0], tm);
        }
      }
      rec.tlm = tlm; rec.off = off;
    };
    ctx.ops.forEach((o, i) => {
      const a = o.a, raw = () => src.slice(o.start, o.end), set = x => { g = { ...g, ...x }; };
      switch (o.op) {
        case 'q': st.push(g); break;
        case 'Q': if (st.length) g = st.pop(); break;
        case 're': if (a.length >= 4) { const [x, y, w, h] = a; reach(x, y, x + w, y, x, y + h, x + w, y + h); const m = mul(g.ctm, base); boxes.push([x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5], (x + w) * m[0] + (y + h) * m[2] + m[4], (x + w) * m[1] + (y + h) * m[3] + m[5]]); } break; // i rettangoli servono anche a riconoscere i campi
        case 'm': case 'l': case 'c': case 'v': case 'y': reach(...a.filter(v => typeof v === 'number')); break;
        case 'W': case 'W*': clipping = true; break; case 'n': endPath(false); break;
        case 'f': case 'F': case 'f*': case 'b': case 'b*': case 'B': case 'B*': case 's': case 'S': endPath(true); break;
        case 'sh': paints.push(ALL); info.over.push(ALL); break;
        case 'BI': reach(0, 0, 1, 0, 0, 1, 1, 1); endPath(true); break;
        case 'cm': if (a.length >= 6) set({ ctm: mul(a.slice(-6), g.ctm) }); break;
        case 'BT': tm = tlm = ID; off = 0; break;
        case 'Tf': if (a[0] && a[0].n !== undefined) set({ fn: a[0].n, font: font(a[0].n), fs: +a[1] || 0 }); break;
        case 'Tc': set({ tc: +a[0] || 0 }); break; case 'Tw': set({ tw: +a[0] || 0 }); break;
        case 'Tz': set({ tz: (+a[0] || 100) / 100 }); break; case 'TL': set({ tl: +a[0] || 0 }); break;
        case 'Ts': set({ ts: +a[0] || 0 }); break; case 'Tr': set({ tr: +a[0] || 0 }); break;
        case 'Td': nl(+a[0] || 0, +a[1] || 0); break; case 'TD': set({ tl: -a[1] || 0 }); nl(+a[0] || 0, +a[1] || 0); break;
        case 'Tm': if (a.length >= 6) { tm = tlm = a.slice(-6); off = 0; } break; case 'T*': nl(0, -g.tl); break;
        case 'Tj': show([a[0]], i, ''); break; case 'TJ': show(Array.isArray(a[0]) ? a[0] : [], i, ''); break;
        case "'": nl(0, -g.tl); show([a[0]], i, 'T* '); break;
        case '"': set({ tw: +a[0] || 0, tc: +a[1] || 0 }); nl(0, -g.tl); show([a[2]], i, `${num(a[0])} Tw ${num(a[1])} Tc T* `); break;
        case 'g': case 'rg': case 'k': set({ fill: raw() }); break; case 'G': case 'RG': case 'K': set({ stroke: raw() }); break;
        case 'cs': set({ cs: raw(), fill: raw() }); break; case 'sc': case 'scn': set({ fill: g.cs + ' ' + raw() }); break;
        case 'CS': set({ CS: raw(), stroke: raw() }); break; case 'SC': case 'SCN': set({ stroke: g.CS + ' ' + raw() }); break;
        case 'w': set({ lw: +a[0] || 0 }); break; case 'gs': { // trasparenza e fusione dicono se un'immagine copre davvero cio' che ha sotto
          const d = a[0] && sub('ExtGState')?.lookup(N(a[0].n)), x = { gs: raw() }; if (d instanceof PDFDict) { if (d.has(N('ca'))) x.ca = numOf(d.lookup(N('ca')), 1); if (d.has(N('BM'))) x.mix = !/Normal|Compatible/.test(String(d.lookup(N('BM')))); }
          set(x); break;
        }
        case 'Do': {
          const n = a[0] && a[0].n, x = n && xo && xo.lookup(N(n));
          if (!(x instanceof PDFRawStream)) break;
          const t = nameOf(x.dict.lookup(N('Subtype')));
          if (t === 'Image') { reach(0, 0, 1, 0, 0, 1, 1, 1); endPath(true); } else { paints.push(ALL); if (ctx.forms[n]) info.over.push(ALL); }
          if (t === 'Image') { // quanto copre la pagina e con quale risoluzione, per riconoscere le scansioni
            info.images = true; if (g.ca > .99 && !g.mix && !x.dict.has(N('ImageMask')) && !x.dict.has(N('Mask'))) info.covers.push({ m: mul(g.ctm, base), x, clip: g.clip, base }); const m = mul(g.ctm, base), w = Math.hypot(m[0], m[1]), W = numOf(x.dict.lookup(N('Width')), 0);
            (info.scans = info.scans || []).push({ area: Math.abs(m[0] * m[3] - m[1] * m[2]) / (info.size || 1), density: w ? W / w : 0, bpc: x.dict.lookup(N('ImageMask')) ? 1 : numOf(x.dict.lookup(N('BitsPerComponent')), 8) });
          }
          if (t !== 'Form' || ctx.forms[n] || depth > 6) break;
          const m = nums(x.dict.lookup(N('Matrix'))) || ID, r = x.dict.lookup(N('Resources'));
          try { ctx.forms[n] = run(model, toBin(decodePDFRawStream(x).decode()), r instanceof PDFDict ? r : res, mul(mul(m, g.ctm), base), depth + 1, info); } catch { /* modulo illeggibile */ }
        }
      }
    });
    ctx.depth = st.length;
    segment(ctx, glyphs, info, paints);
    return ctx;
  }

  // Il ritaglio lascia vedere per intero il tratto tra u0 e u1 (in em)?
  const fits = (m, c, u0, u1) => { if (!c) return true; const t = 0.12 * Math.hypot(m[0], m[1]); return [u0, u1].every(u => { const x = m[4] + u * m[0], y = m[5] + u * m[1]; return x >= c[0] - t && x <= c[2] + t && y >= c[1] - t && y <= c[3] + t; }); };
  // Qualcosa dipinto tra due parole copre la prima? Le linee sottili, come le sottolineature, non contano.
  const covered = (paints, from, to, m, w) => { const s = Math.hypot(m[0], m[1]), xs = [m[4], m[4] + w * m[0], m[4] + .7 * m[2], m[4] + w * m[0] + .7 * m[2]], ys = [m[5], m[5] + w * m[1], m[5] + .7 * m[3], m[5] + w * m[1] + .7 * m[3]]; for (let k = from; k < to; k++) { const p = paints[k]; if (Math.min(p[2] - p[0], p[3] - p[1]) > .3 * s && p[0] < Math.max(...xs) && p[2] > Math.min(...xs) && p[1] < Math.max(...ys) && p[3] > Math.min(...ys)) return true; } return false; };
  function segment(ctx, glyphs, info, paints) {
    let cur = null; const groups = [];
    for (const o of glyphs) {
      const [a, b, c, d, e, f] = o.m, q = a * a + b * b;
      if (o.g.tr === 3 || o.g.tr === 7) { if (o.u && o.u.trim()) info.hidden = true; continue; }
      if (!o.g.font || !o.g.font.editable || !q || o.u === null) { if (o.u === null || !o.g.font || !o.g.font.editable) info.locked = true; cur = null; continue; }
      if (cur) {
        const p = cur.o, l = cur.last, same = o.g.fn === p.g.fn && o.g.gs === p.g.gs && o.g.fill === p.g.fill && o.g.tr === p.g.tr && [0, 1, 2, 3].every(i => Math.abs(o.m[i] - p.m[i]) < 1e-3 * Math.sqrt(q) + 1e-9);
        const dx = ((e - p.m[4]) * a + (f - p.m[5]) * b) / q, dy = Math.abs((f - p.m[5]) * a - (e - p.m[4]) * b) / q;
        const gap = dx - (l.x + l.w + l.ex);
        if (same && dy < 0.08 && gap > -0.6 && gap < 0.9 && (o.z === l.z || !covered(paints, l.z, o.z, p.m, dx + o.w))) {
          if (gap > 0.17 && l.u !== ' ' && o.u !== ' ') cur.gl.push({ u: ' ', w: gap, ex: 0, x: l.x + l.w + l.ex, virtual: true });
          o.x = dx; cur.gl.push(o); cur.last = o; continue;
        }
      }
      o.x = 0; cur = { o, gl: [o], last: o }; groups.push(cur);
    }
    for (const { gl } of groups) {
      // tre o piu' spazi di fila separano colonne diverse
      let part = [], sp = 0;
      const flush = () => {
        while (part.length && part[0].u.trim() === '') part.shift();
        while (part.length && part[part.length - 1].u.trim() === '') part.pop();
        if (part.length) {
          const x0 = part[0].x, l = part[part.length - 1];
          ctx.segs.push({ id: ctx.segs.length, ctx, gl: part.map(o => ({ o, u: o.u, x: o.x - x0, w: o.w, ex: o.ex })), text: part.map(o => o.u).join(''), m: part[0].m, g: part[0].g, seen: part.every(o => o.virtual || fits(o.m, o.g.clip, 0, o.w)), end: l.x - x0 + l.w });
        }
        part = []; sp = 0;
      };
      for (const o of gl) {
        if (o.u === ' ') sp++; else { if (sp >= 3) flush(); sp = 0; }
        part.push(o);
      }
      flush();
    }
  }

  // Testo che esiste ma non si vede: sotto un'immagine dipinta dopo (tipico delle pagine salvate come figura) o del tutto trasparente.
  const opaque = (c, u, v) => { // u, v: posizione nell'immagine, da 0 a 1
    const s = c.x.dict.lookup(N('SMask')); if (!(s instanceof PDFRawStream)) return true;
    if (c.mask === undefined) { c.mask = null; try { const d = s.dict; if (numOf(d.lookup(N('BitsPerComponent')), 8) === 8 && nameOf(d.lookup(N('Filter'))) === 'FlateDecode') { const W = numOf(d.lookup(N('Width')), 0), px = unpredict(decodePDFRawStream(s).decode(), d.lookup(N('DecodeParms'))); if (px) c.mask = { W, H: numOf(d.lookup(N('Height')), 0), px }; } } catch { /* maschera illeggibile: si considera trasparente */ } }
    return !!c.mask && c.mask.px[Math.min(c.mask.H - 1, (1 - v) * c.mask.H | 0) * c.mask.W + Math.min(c.mask.W - 1, u * c.mask.W | 0)] > 250;
  };
  function unseen(s, covers) {
    if (s.g.ca < .02 && s.g.tr === 0) return true; const zi = s.gl.find(o => !o.o.virtual).o.zi; if (zi >= covers.length) return false; const m = mul(s.m, s.ctx.base);
    return [.02, .25, .5, .75, .98].every(k => {
      const x = m[4] + k * s.end * m[0] + .3 * m[2], y = m[5] + k * s.end * m[1] + .3 * m[3];
      for (let i = zi; i < covers.length; i++) {
        const c = covers[i], n = c.inv ??= inverse(c.m); if (!n) continue; const u = x * n[0] + y * n[2] + n[4], v = x * n[1] + y * n[3] + n[5]; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        if (c.clip) { const b = c.back ??= inverse(c.base), p = x * b[0] + y * b[2] + b[4], q = x * b[1] + y * b[3] + b[5]; if (p < c.clip[0] || p > c.clip[2] || q < c.clip[1] || q > c.clip[3]) continue; }
        if (opaque(c, u, v)) return true;
      }
      return false;
    });
  }

  // La stessa riga scritta piu' volte nello stesso punto (contorno e riempimento, ombra, finto grassetto): resta una riga sola, con le copie in "twins", e si modificano tutte insieme.
  function pair(segs) {
    const same = new Map(), out = []; for (const s of segs) {
      const m = s.pm = mul(s.m, s.ctx.base), z = Math.hypot(m[0], m[1]), l = same.get(s.text) || []; same.set(s.text, l);
      const g = l.find(g => { const n = g[0].pm; return [0, 1, 2, 3].every(i => Math.abs(m[i] - n[i]) < .06 * z) && Math.hypot(m[4] - n[4], m[5] - n[5]) < .15 * z && Math.abs(s.end - g[0].end) < .15 + .03 * s.end; }); if (g) g.push(s); else { const n = [s]; l.push(n); out.push(n); }
    }
    return out.map(g => { const s = g.findLast(s => !s.under) || g[g.length - 1]; if (g.length > 1) s.twins = g.filter(t => t !== s); return s; });
  }
  const boxOf = (s, a = 0, b = .7) => { const m = s.pm, xs = [0, s.end].flatMap(u => [a, b].map(v => m[4] + u * m[0] + v * m[2])), ys = [0, s.end].flatMap(u => [a, b].map(v => m[5] + u * m[1] + v * m[3])); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  // Potrebbe esserci la stessa scritta anche altrove, sopra o sotto? Se si', prima di modificarla conviene guardare la pagina disegnata. Le linee sottili non contano.
  function doubtful(page, s) {
    if (s.scan || !/[\p{L}\p{N}]/u.test(s.text)) return false; const b = boxOf(s), z = .12 * Math.hypot(s.pm[0], s.pm[1]), hit = r => Math.min(r[2], b[2]) - Math.max(r[0], b[0]) > z && Math.min(r[3], b[3]) - Math.max(r[1], b[1]) > z, over = page.info.over;
    for (let k = s.gl.find(o => !o.o.virtual).o.zo; k < over.length; k++) if (hit(over[k])) return true;
    return page.segs.some(t => t !== s && hit(boxOf(t)));
  }

  async function open(bytes, onProgress) {
    if (!scratch) await initMetrics();
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const model = { bytes, doc, fonts: new Map(), pages: [], info: {} }, pages = doc.getPages();
    let t = performance.now();
    for (let i = 0; i < pages.length; i++) {
      const info = { size: pages[i].getWidth() * pages[i].getHeight(), rects: [], covers: [], over: [] }; let ctx = null;
      try { ctx = run(model, contentString(doc, pages[i]), pages[i].node.Resources(), ID, 0, info); } catch (e) { info.error = String(e); }
      let segs = []; const walk = c => { segs.push(...c.segs); Object.values(c.forms).forEach(walk); }; if (ctx) walk(ctx);
      segs.forEach((s, k) => { s.key = i + ':' + k; s.page = i; s.under = unseen(s, info.covers); }); info.covers = null; segs = pair(segs); info.under = segs.filter(s => s.under).length;
      model.pages.push({ ctx, segs, info });
      if (performance.now() - t > 40) { onProgress && onProgress(i + 1, pages.length); await new Promise(r => setTimeout(r)); t = performance.now(); }
    }
    const af = doc.catalog.lookup(N('AcroForm'));
    if (af instanceof PDFDict) { model.signed = !!(numOf(af.lookup(N('SigFlags')), 0) & 1); const fl = af.lookup(N('Fields')); model.form = fl instanceof PDFArray && fl.size() > 0; }
    return model;
  }

  // ---------- nuova disposizione di una riga ----------
  function layout(seg, text, align = 'left') {
    const gl = seg.gl, f = seg.g.font, rev = reverse(f);
    let p = 0, pi = 0; while (p < gl.length && text.startsWith(gl[p].u, pi)) pi += gl[p++].u.length;
    let s = gl.length, si = text.length; while (s > p && si - gl[s - 1].u.length >= pi && text.startsWith(gl[s - 1].u, si - gl[s - 1].u.length)) si -= gl[--s].u.length;
    const mid = [...text.slice(pi, si).normalize('NFC')], tc = seg.g.fs ? seg.g.tc / seg.g.fs : 0, tw = seg.g.fs && f.bytes === 1 ? seg.g.tw / seg.g.fs : 0;
    const endAll = gl[gl.length - 1].x + gl[gl.length - 1].w + gl[gl.length - 1].ex, at = k => k < gl.length ? gl[k].x : endAll;
    let x = at(p); const out = gl.slice(0, p).filter(o => !o.o.virtual).map(o => ({ x: o.x, w: o.w, raw: o.o.raw, op: o.o.op }));
    const fb = mid.some(c => c !== ' ' && !rev.has(c)), bad = [];
    for (const c of mid) {
      if (!fb && rev.has(c)) { const code = rev.get(c), w = f.w(code); out.push({ x, w, raw: f.bytes === 2 ? String.fromCharCode(code >> 8, code & 255) : String.fromCharCode(code) }); x += w + tc + (c === ' ' && code === 32 ? tw : 0); }
      else if (c === ' ' && !fb) x += 0.25 + tc + tw;
      else { const w = stdWidth(f.fallback, c); if (w === null) { bad.push(c); continue; } out.push({ x, w, ch: c }); x += w + tc + (c === ' ' ? tw : 0); }
    }
    if (bad.length) return { bad: [...new Set(bad)] };
    const sh = x - at(s);
    for (const o of gl.slice(s)) if (!o.o.virtual) out.push({ x: o.x + sh, w: o.w, raw: o.o.raw, op: o.o.op });
    const end = s < gl.length ? seg.end + sh : out.length ? Math.max(...out.map(o => o.x + o.w)) : 0;
    const dx = align === 'right' ? seg.end - end : align === 'center' ? (seg.end - end) / 2 : 0;
    return { out, end, dx, fallback: fb ? f.fallback : null };
  }

  // ---------- scrittura ----------
  // Il nuovo testo va scritto nello stesso punto del flusso in cui stava il vecchio: cosi' resta sotto cio' che lo copriva,
  // dentro gli stessi ritagli e con gli stessi colori. Poi si ripristina lo stato, perche' il testo seguente dipende da esso.
  const inverse = m => { const d = m[0] * m[3] - m[1] * m[2]; return d ? [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d] : null; };
  function inPlace(e, rec, fbName) {
    const { m, g } = e.seg, inv = rec ? inverse(g.ctm) : ID, fs = g.fs; if (!inv || !fs || !e.lay.out.length) return '';
    const runs = []; for (const o of e.lay.out) { const k = o.ch !== undefined, l = runs[runs.length - 1]; if (l && l.k === k && l.op === o.op) l.o.push(o); else runs.push({ k, op: o.op, o: [o] }); }
    let out = ' 0 Tc 0 Tw 100 Tz 0 Ts';
    for (const r of runs) {
      const x = r.o[0].x + e.lay.dx, t = mul([m[0] / fs, m[1] / fs, m[2] / fs, m[3] / fs, m[4] + x * m[0], m[5] + x * m[1]], inv); let arr = '', cx = r.o[0].x;
      for (const o of r.o) { const k = (cx - o.x) * 1000; if (Math.abs(k) > 0.05) arr += ` ${num(k)} `; arr += r.k ? fbName(e.lay.fallback).enc(o.ch) : `<${hex(o.raw)}>`; cx = o.x + o.w; }
      out += ` /${r.k ? fbName(e.lay.fallback).name : g.fn} ${num(fs)} Tf ${t.map(num).join(' ')} Tm [${arr}] TJ`;
    }
    if (!rec) return out;
    return out + ` /${g.fn} ${num(fs)} Tf ${num(g.tc)} Tc ${num(g.tw)} Tw ${num(g.tz * 100)} Tz ${num(g.ts)} Ts ${rec.tlm.map(num).join(' ')} Tm [${num(-rec.off * 1000 / (fs * g.tz))}] TJ`;
  }
  function rewrite(ctx, edits, fbName, childNames) {
    const gone = new Set(), hit = new Set(), at = new Map();
    for (const e of edits) if (e.seg.ctx === ctx) { const i = e.seg.gl[0].o.op; at.set(i, [...(at.get(i) || []), e]); }
    for (const e of edits) if (e.seg.ctx === ctx) for (const { o } of e.seg.gl) if (!o.virtual) { gone.add(o); hit.add(o.op); }
    // Se il testo nuovo esce dal ritaglio che conteneva il vecchio (per esempio una cella), si scrive alla fine, dove non c'e' ritaglio.
    const late = e => e.seg.seen && !fits(e.seg.m, e.seg.g.clip, e.lay.dx, e.lay.dx + e.lay.end);
    let out = 'q\n', pos = 0;
    ctx.ops.forEach((o, i) => {
      const nm = o.op === 'Do' && o.a[0] && childNames[o.a[0].n];
      if (!hit.has(i) && !nm) return;
      out += ctx.src.slice(pos, o.start); pos = o.end;
      if (nm) { out += `/${nm} Do`; return; }
      const r = ctx.shows[i]; let arr = '', h = '', n = 0;
      const fh = () => { if (h) arr += `<${h}>`; h = ''; }, fn = () => { if (n) arr += ` ${num(n)} `; n = 0; };
      for (const it of r.items) {
        if (typeof it === 'number') { fh(); n += it; }
        else if (gone.has(it)) { fh(); n -= r.fs ? it.adv * 1000 / r.fs : 0; }
        else { fn(); h += hex(it.raw); }
      }
      fh(); fn(); out += `${r.pre}[${arr}] TJ`;
      for (const e of at.get(i) || []) if (!late(e)) out += inPlace(e, r, fbName);
    });
    out += ctx.src.slice(pos) + '\n' + 'Q '.repeat(ctx.depth + 1) + '\n';
    for (const e of edits) if (e.seg.ctx === ctx && e.lay.out.length && late(e)) { const g = e.seg.g, tr = g.tr % 4; out += `q ${g.gs} ${g.fill} ${tr ? `${g.stroke} ${num(g.lw * Math.sqrt(Math.abs(g.ctm[0] * g.ctm[3] - g.ctm[1] * g.ctm[2])))} w` : ''} BT ${tr} Tr${inPlace(e, null, fbName)} ET Q\n`; }
    return out;
  }
  // Carica una copia del documento e vi applica righe modificate (edits), testi aggiunti ed evidenziazioni (objs).
  async function apply(model, all, marks) {
    const form = marks.filter(o => o.type === 'field' && o.f.real), objs = marks.filter(o => !form.includes(o));
    const edits = all.filter(e => !e.seg.scan).flatMap(e => [e, ...(e.seg.twins || []).map(seg => { const lay = layout(seg, e.text, e.align); return { ...e, seg, lay: lay.bad ? layout(seg, '') : lay }; })]), scans = model.pages.map((p, i) => p.ocr && (!p.ocr.adopted || all.some(e => e.seg.scan && e.seg.page === i)) ? { i, p, e: all.filter(e => e.seg.scan && e.seg.page === i) } : null).filter(Boolean);
    const doc = await PDFDocument.load(model.bytes, { updateMetadata: false });
    if (form.length) fillForm(doc, form);
    if (!edits.length && !objs.length && !scans.length) return doc;
    const cx = doc.context, pages = doc.getPages(), embedded = {};
    for (const e of edits) if (e.lay.fallback && !embedded[e.lay.fallback]) embedded[e.lay.fallback] = doc.embedStandardFont(e.lay.fallback);
    const byPage = new Map(); for (const e of edits) { const l = byPage.get(e.seg.page); l ? l.push(e) : byPage.set(e.seg.page, [e]); }
    const process = (ctx, res, edits) => {
      const r = res instanceof PDFDict ? res.clone(cx) : cx.obj({}), dictOf = k => { const d = r.lookup(N(k)), c = d instanceof PDFDict ? d.clone(cx) : cx.obj({}); r.set(N(k), c); return c; };
      let fonts = null; const names = {}, child = {};
      const fbName = f => { if (!names[f]) { fonts = fonts || dictOf('Font'); const n = 'EdFb' + f.replace(/\W/g, ''); fonts.set(N(n), embedded[f].ref); names[f] = { name: n, enc: ch => embedded[f].encodeText(ch).toString() }; } return names[f]; };
      const inside = c => edits.some(e => e.seg.ctx === c) || Object.values(c.forms).some(inside);
      let xo = null;
      for (const [n, c] of Object.entries(ctx.forms)) if (inside(c)) {
        xo = xo || dictOf('XObject'); const x = xo.lookup(N(n)), inner = process(c, x.dict.lookup(N('Resources')) || res, edits), ns = cx.flateStream(fromBin(inner.src));
        for (const [k, v] of x.dict.entries()) if (!['/Filter', '/DecodeParms', '/Length'].includes(k.asString())) ns.dict.set(k, v);
        ns.dict.set(N('Resources'), inner.res); child[n] = n + 'Ed'; xo.set(N(child[n]), cx.register(ns));
      }
      return { src: rewrite(ctx, edits, fbName, child), res: r };
    };
    for (const i of new Set([...edits.map(e => e.seg.page), ...objs.map(o => o.p), ...scans.map(s => s.i)])) {
      if (!model.pages[i].ctx) continue;
      const node = pages[i].node, r = process(model.pages[i].ctx, node.Resources(), byPage.get(i) || []);
      node.set(N('Contents'), cx.register(cx.flateStream(fromBin(r.src)))); node.set(N('Resources'), r.res);
    }
    for (const s of scans) await writeScan(doc, pages[s.i], s.p, s.e);
    for (const o of objs) await (({ hl: highlight, field: fillDrawn, sign: addSign })[o.type]?.(doc, pages[o.p], o) ?? (o.type === 'text' && addText(doc, pages[o.p], o)));
    return doc;
  }

  // ---------- scansioni riconosciute ----------
  // Se il testo cambia, la pagina riceve la nuova immagine; le parole lette restano come testo invisibile, per cercare e copiare.
  async function writeScan(doc, page, p, edits) {
    const cx = doc.context, by = new Map(edits.map(e => [e.seg.key, e])), cache = doc.__std = doc.__std || {}, used = new Map(); let out = '\n', xo = null, colors = null;
    const std = st => { const n = stdName(st), f = cache[n] = cache[n] || doc.embedStandardFont(n), k = 'Oc' + n.replace(/\W/g, ''); used.set(k, f.ref); return { k, f }; };
    const put = (s, t, st, x, w, tr) => { t = [...t].filter(c => stdWidth(stdName(st), c) !== null).join(''); const n = [...t].reduce((k, c) => k + stdWidth(stdName(st), c), 0); if (!n) return; const { k, f } = std(st), z = w ? w / n : 1, m = s.m; out += `BT ${tr} Tr /${k} 1 Tf ${[m[0] * z, m[1] * z, m[2], m[3], m[4] + x * m[0], m[5] + x * m[1]].map(num).join(' ')} Tm ${f.encodeText(t)} Tj ET\n`; };
    if (edits.length) {
      const im = await OCR.flatten(p, edits); colors = im.colors;
      xo = im.bits ? cx.register(cx.flateStream(im.bits, { Type: 'XObject', Subtype: 'Image', Width: im.W, Height: im.H, ColorSpace: 'DeviceGray', BitsPerComponent: 1 })) : (await doc.embedJpg(im.jpg)).ref;
      out = `q ${im.cm.map(num).join(' ')} cm /Pagina Do Q\n`;
    }
    if (edits.length || !p.info.hidden) {
      out += 'q\n';
      for (const s of p.segs) {
        const e = by.get(s.key); if (!e) { for (const w of s.words) put(s, w.u, s, w.x, w.end - w.x, 3); continue; }
        for (const { w, d } of e.lay.keep) put(s, w.u, s, w.x + d, w.end - w.x, 3);
        if (e.lay.mid) { out += colors.get(s.key).map(num).join(' ') + ' rg\n'; const n = [...e.lay.mid.text].reduce((k, c) => k + stdWidth(stdName(e.lay.st), c), 0); put(s, e.lay.mid.text, e.lay.st, e.lay.mid.x, n * e.lay.mid.sx, 0); }
      }
      out += 'Q\n';
    }
    const res = edits.length ? cx.obj({}) : page.node.Resources().clone(cx), old = res.lookup(N('Font')), fonts = old instanceof PDFDict ? old.clone(cx) : cx.obj({}); for (const [k, r] of used) fonts.set(N(k), r);
    res.set(N('Font'), fonts); if (xo) res.set(N('XObject'), cx.obj({ Pagina: xo })); page.node.set(N('Resources'), res);
    const add = cx.register(cx.flateStream(fromBin(out))); if (edits.length) page.node.set(N('Contents'), add); else { const c = page.node.get(N('Contents')), a = cx.obj([]); a.push(c); a.push(add); page.node.set(N('Contents'), a); }
  }
  // Toglie dal file gli oggetti non piu' usati: senza questo, il testo sostituito resterebbe nascosto nel PDF.
  async function sweep(doc) {
    await doc.flush(); const cx = doc.context, seen = new Set(), stack = [cx.trailerInfo.Root, cx.trailerInfo.Info];
    while (stack.length) {
      const o = stack.pop(); if (!o) continue;
      if (o instanceof PDFRef) { const k = o.toString(); if (!seen.has(k)) { seen.add(k); stack.push(cx.lookup(o)); } }
      else if (o instanceof PDFDict) stack.push(...o.values()); else if (o instanceof PDFArray) stack.push(...o.asArray()); else if (o.dict instanceof PDFDict) stack.push(...o.dict.values());
    }
    for (const [r] of cx.enumerateIndirectObjects()) if (!seen.has(r.toString())) cx.delete(r);
    return seen;
  }

  // ---------- testo aggiunto ed evidenziazioni ----------
  // Coordinate nello spazio della pagina, prima della rotazione; `a` e' l'angolo del testo in radianti.
  const FAM = { Helvetica: { asc: 0.94 }, Times: { asc: 0.94 }, Courier: { asc: 0.87 } }, LEAD = 1.2;
  const stdName = o => stdFor(o.font + (o.bold ? ' bold' : '') + (o.italic ? ' italic' : ''));
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const missing = (text, o) => [...new Set([...text.replace(/\n/g, '')].filter(c => stdWidth(stdName(o), c) === null))];
  const textSize = o => { const l = o.text.split('\n'); return { w: Math.max(...l.map(t => [...t].reduce((n, c) => n + (stdWidth(stdName(o), c) || 0), 0))) * o.size, h: l.length * LEAD * o.size }; };
  function addText(doc, page, o) {
    const cache = doc.__std = doc.__std || {}, n = stdName(o), font = cache[n] = cache[n] || doc.embedStandardFont(n), sn = Math.sin(o.a), cs = Math.cos(o.a);
    o.text.split('\n').forEach((t, i) => {
      if (!t) return; const v = (FAM[o.font].asc + i * LEAD) * o.size;
      page.drawText(t, { x: o.x + sn * v, y: o.y - cs * v, size: o.size, font, color: PDFLib.rgb(...rgb(o.color)), rotate: PDFLib.radians(o.a) });
    });
  }
  // Firma: un'immagine con lo sfondo trasparente. La stessa firma messa piu' volte entra nel file una volta sola.
  async function addSign(doc, page, o) {
    const all = doc.__signs ??= new Map(); if (!all.has(o.sig)) all.set(o.sig, await doc.embedPng(o.sig.bytes));
    page.drawImage(all.get(o.sig), { x: o.x, y: o.y, width: o.w, height: o.h, rotate: PDFLib.radians(o.a) });
  }
  // ---------- campi compilati ----------
  // Disposizione del valore in un campo disegnato: { size, items: [{ u, v, t }] }, con u verso destra e v verso il basso dall'angolo in alto.
  const wide = t => [...t].reduce((n, c) => n + (stdWidth('Helvetica', c) || 0), 0);
  function fillLayout(f, value) {
    const { w, h } = f.boxes[0], pad = f.shape === 'line' && w < 40 ? 1 : 3, room = w - pad * 2;
    if (f.shape === 'comb') { const cw = Math.min(...f.cells.map(c => c[1] - c[0])) * w, size = Math.min(f.size, h * .85, cw * 1.15); return { size, items: [...value].slice(0, f.cells.length).map((t, i) => ({ t, u: (f.cells[i][0] + f.cells[i][1]) / 2 * w - wide(t) * size / 2, v: Math.min(h - 2, h / 2 + size * .36) })) }; }
    if (!f.multi) { const size = Math.min(f.size, h * (f.shape === 'line' ? .92 : .74), room / (wide(value) || 1)); return { size, over: size < 5, items: [{ t: value, u: pad, v: f.shape === 'line' ? h - size * .2 : h / 2 + size * .36 }] }; }
    for (let size = f.size; ; size -= .5) {
      const rows = []; for (const par of value.split('\n')) { let l = ''; for (const word of par.split(' ')) { const n = l ? l + ' ' + word : word; if (l && wide(n) * size > room) { rows.push(l); l = word; } else l = n; } rows.push(l); }
      const ok = rows.length * LEAD * size <= h - 3 && rows.every(l => wide(l) * size <= room); if (ok || size <= 5) return { size, over: !ok, items: rows.map((t, i) => ({ t, u: pad, v: 2 + size * (.94 + i * LEAD) })) };
    }
  }
  function fillDrawn(doc, page, o) {
    const b = o.f.boxes[0], cs = Math.cos(b.a), sn = Math.sin(b.a), at = (u, v) => ({ x: b.x + cs * u + sn * v, y: b.y + sn * u - cs * v });
    if (o.f.kind === 'check') { const k = .2, t = Math.max(.9, b.w * .11); for (const [p, q] of [[at(b.w * k, b.h * k), at(b.w * (1 - k), b.h * (1 - k))], [at(b.w * (1 - k), b.h * k), at(b.w * k, b.h * (1 - k))]]) page.drawLine({ start: p, end: q, thickness: t }); return true; }
    const cache = doc.__std = doc.__std || {}, font = cache.Helvetica = cache.Helvetica || doc.embedStandardFont('Helvetica'), { size, items } = fillLayout(o.f, o.value);
    for (const i of items) if (i.t.trim()) page.drawText(i.t, { ...at(i.u, i.v), size, font, rotate: PDFLib.radians(b.a) }); return true;
  }
  function fillForm(doc, list) { // campi veri: si cambia il valore e si ridisegna solo l'aspetto del campo
    const fields = doc.getForm().getFields(), cache = doc.__std = doc.__std || {}, font = cache.Helvetica = cache.Helvetica || doc.embedStandardFont('Helvetica');
    for (const { f, value } of list) {
      const x = fields[f.idx], d = x.acroField.dict;
      for (const w of x.acroField.getWidgets()) if (w.dict !== d) w.dict.delete(N('V')); // certi file ripetono il vecchio valore nei riquadri
      if (f.kind === 'check') {
        const ws = x.acroField.getWidgets(), bare = ws.some(w => !w.getOnValue()); if (bare) x.updateAppearances(); // nessun aspetto pronto: si crea
        d.set(N('V'), N(value || 'Off')); for (const w of ws) w.dict.set(N('AS'), w.getOnValue().decodeText() === value ? w.getOnValue() : N('Off')); continue;
      }
      if (f.kind === 'text') { x.setText(value || undefined); x.updateAppearances(font); continue; }
      const vals = value ? value.split('\n') : [], ix = vals.map(v => f.options.findIndex(o => o.v === v)), names = vals.map((v, i) => ix[i] < 0 ? v : f.options[ix[i]].t);
      if (names.length) x.select(names); else x.clear(); x.updateAppearances(font); // l'aspetto mostra le etichette, il file conserva i valori
      if (vals.length) { const s = vals.map(v => PDFLib.PDFHexString.fromText(v)); d.set(N('V'), s.length > 1 ? doc.context.obj(s) : s[0]); const k = ix.filter(i => i >= 0).sort((a, b) => a - b); if (k.length) d.set(N('I'), doc.context.obj(k)); else d.delete(N('I')); }
    }
  }
  function highlight(doc, page, o) { // annotazione standard: resta modificabile negli altri lettori PDF
    const cx = doc.context, all = o.quads.flat(), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2), rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], c = rgb(o.color);
    const body = `/G gs ${c.map(num).join(' ')} rg ` + o.quads.map(q => `${[0, 1].map(i => num(q[i])).join(' ')} m ${num(q[2])} ${num(q[3])} l ${num(q[6])} ${num(q[7])} l ${num(q[4])} ${num(q[5])} l h f`).join(' ');
    const ap = cx.register(cx.flateStream(body, { Type: 'XObject', Subtype: 'Form', BBox: rect, Resources: { ExtGState: { G: { BM: 'Multiply' } } }, Group: { S: 'Transparency' } }));
    page.node.addAnnot(cx.register(cx.obj({ Type: 'Annot', Subtype: 'Highlight', Rect: rect, QuadPoints: all, C: c, F: 4, AP: { N: ap } }))); return true;
  }

  // ---------- pagine: ruotare, aggiungere, spostare, dividere ----------
  // Il piano e' l'elenco delle pagine finali: { d: documento, p: pagina di origine, r: rotazione aggiunta }.
  const SAVE = { updateFieldAppearances: false, objectsPerTick: 400 };
  const load = async (docs, plan, edits, objs) => {
    const m = new Map(), used = new Set(plan.map(x => x.d + ':' + x.p));
    for (const d of new Set(plan.map(x => x.d))) m.set(d, await apply(docs[d], edits.filter(e => e.seg.d === d && used.has(d + ':' + e.seg.page)), objs.filter(o => o.d === d && used.has(d + ':' + o.p))));
    return m;
  };
  const turn = (page, r) => { if (r) page.setRotation(PDFLib.degrees((((page.getRotation().angle + r) % 360) + 360) % 360)); };
  // I collegamenti interni e i campi modulo puntano ad altre pagine: vanno staccati prima della copia,
  // altrimenti le pagine escluse finirebbero comunque nel nuovo file.
  const prepared = new WeakMap();
  function detach(src) {
    if (prepared.has(src)) return prepared.get(src);
    const pages = src.getPages(), idx = new Map(pages.map((p, i) => [p.ref.toString(), i])), links = [];
    const target = a => a instanceof PDFArray && a.size() && a.get(0) instanceof PDFRef ? idx.get(a.get(0).toString()) : undefined;
    pages.forEach((p, i) => {
      p.node.delete(N('B')); const an = p.node.lookup(N('Annots')); if (!(an instanceof PDFArray)) return;
      for (let k = 0; k < an.size(); k++) {
        const o = an.lookup(k); if (!(o instanceof PDFDict)) continue;
        o.delete(N('P')); if (nameOf(o.lookup(N('Subtype'))) === 'Widget') o.delete(N('Parent'));
        const act = o.lookup(N('A')), D = o.lookup(N('Dest')) || (act instanceof PDFDict && nameOf(act.lookup(N('S'))) === 'GoTo' ? act.lookup(N('D')) : null);
        if (D instanceof PDFArray) { const t = target(D); if (t !== undefined) links.push({ i, k, t, rest: D.asArray().slice(1).map(v => v instanceof PDFRef ? 'null' : v.toString()) }); o.delete(N('Dest')); o.delete(N('A')); }
      }
    });
    prepared.set(src, links); return links;
  }
  async function copyInto(dst, src, list) {
    const links = detach(src), out = await dst.copyPages(src, list), at = new Map(list.map((p, i) => [p, out[i]]));
    for (const l of links) {
      const from = at.get(l.i), to = at.get(l.t); if (!from || !to) continue;
      const o = from.node.lookup(N('Annots')).lookup(l.k), arr = dst.context.obj([]); arr.push(to.ref);
      l.rest.forEach(v => arr.push(v[0] === '/' ? N(v.slice(1)) : v === 'null' || isNaN(v) ? PDFLib.PDFNull : PDFNumber.of(+v))); o.set(N('Dest'), arr);
    }
    return at;
  }
  async function compose(loaded, plan) {
    const doc = await PDFDocument.create({ updateMetadata: false }), got = new Map();
    for (const d of new Set(plan.map(x => x.d))) got.set(d, await copyInto(doc, loaded.get(d), plan.filter(x => x.d === d).map(x => x.p)));
    const t = loaded.get(plan[0].d).getTitle(); if (t) doc.setTitle(t);
    for (const x of plan) { const p = got.get(x.d).get(x.p); turn(p, x.r); doc.addPage(p); }
    return doc.save(SAVE);
  }
  async function build(docs, plan, edits, objs = []) {
    const n = docs[0].pages.length, same = plan.length === n && plan.every((x, i) => x.d === 0 && x.p === i);
    if (same && !edits.length && !objs.length && !docs[0].pages.some(p => p.ocr && !p.ocr.adopted) && plan.every(x => !x.r)) return docs[0].bytes.slice();
    const loaded = await load(docs, plan, edits, objs), own = new Set(plan.filter(x => x.d === 0).map(x => x.p));
    if (own.size < n) return compose(loaded, plan);
    // Nessuna pagina tolta: si lavora sull'originale, cosi' restano segnalibri e campi modulo.
    const doc = loaded.get(0), pages = doc.getPages().slice();
    if (!same) {
      const got = new Map([[0, new Map(pages.map((p, i) => [i, p]))]]);
      for (const d of loaded.keys()) if (d) got.set(d, await copyInto(doc, loaded.get(d), plan.filter(x => x.d === d).map(x => x.p)));
      for (const p of pages) for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) { const v = p.node.getInheritableAttribute(N(k)); if (v && !p.node.has(N(k))) p.node.set(N(k), v); }
      while (doc.getPageCount()) doc.removePage(doc.getPageCount() - 1);
      for (const x of plan) { const p = got.get(x.d).get(x.p); turn(p, x.r); doc.addPage(p); }
    } else plan.forEach((x, i) => turn(pages[i], x.r));
    await sweep(doc); return doc.save(SAVE);
  }
  async function split(docs, groups, edits, objs, onProgress) {
    const loaded = await load(docs, groups.flat(), edits, objs), out = [];
    for (const g of groups) { out.push(await compose(loaded, g)); onProgress && onProgress(out.length, groups.length); await new Promise(r => setTimeout(r)); }
    return out;
  }
  async function blank(w, h) { const d = await PDFDocument.create(); d.addPage([w, h]); return d.save(); }
  async function fromImage(u8) {
    const d = await PDFDocument.create(), im = u8[0] === 0xff ? await d.embedJpg(u8) : await d.embedPng(u8), land = im.width > im.height;
    const [W, H] = land ? [841.89, 595.28] : [595.28, 841.89], k = Math.min(W / im.width, H / im.height), p = d.addPage([W, H]);
    p.drawImage(im, { x: (W - im.width * k) / 2, y: (H - im.height * k) / 2, width: im.width * k, height: im.height * k }); return d.save();
  }

  // ---------- compressione ----------
  function unpredict(u, d) {
    const pr = d instanceof PDFDict ? numOf(d.lookup(N('Predictor')), 1) : 1; if (pr < 2) return u; if (pr < 10) return null;
    const bpc = numOf(d.lookup(N('BitsPerComponent')), 8), col = numOf(d.lookup(N('Colors')), 1), row = Math.ceil(numOf(d.lookup(N('Columns')), 1) * col * bpc / 8), B = Math.max(1, col * bpc >> 3), h = Math.floor(u.length / (row + 1)), o = new Uint8Array(h * row);
    for (let y = 0; y < h; y++) {
      const t = u[y * (row + 1)], s = y * (row + 1) + 1, q = y * row;
      for (let x = 0; x < row; x++) {
        const a = x >= B ? o[q + x - B] : 0, b = y ? o[q + x - row] : 0, c = y && x >= B ? o[q + x - row - B] : 0; let p = 0;
        if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1; else if (t === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        o[q + x] = u[s + x] + p;
      }
    }
    return o;
  }
  const comps = cs => {
    const n = nameOf(cs); if (n === 'DeviceRGB') return 3; if (n === 'DeviceGray') return 1;
    if (cs instanceof PDFArray) { const k = nameOf(cs.lookup(0)); if (k === 'CalRGB') return 3; if (k === 'CalGray') return 1; if (k === 'ICCBased') return numOf(cs.lookup(1).dict.lookup(N('N')), 0); }
    return 0;
  };
  const stripExif = u => { // l'orientamento EXIF non vale nei PDF, ma il browser lo applicherebbe
    let i = 2; const out = [u.subarray(0, 2)];
    while (i + 4 < u.length && u[i] === 0xff && u[i + 1] !== 0xda) { const L = 2 + u[i + 2] * 256 + u[i + 3]; if (u[i + 1] !== 0xe1) out.push(u.subarray(i, i + L)); i += L; }
    out.push(u.subarray(i)); return out;
  };
  async function compress(bytes, { dpi, q }, onProgress) {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false }), cx = doc.context, get = (d, k) => d.lookup(N(k));
    const max = Math.max(...doc.getPages().map(p => Math.max(p.getWidth(), p.getHeight()))) / 72 * dpi;
    const seen = await sweep(doc);
    const all = cx.enumerateIndirectObjects(), masks = new Set(); let done = 0, changed = 0;
    for (const [r, o] of all) if (o instanceof PDFRawStream) { const m = o.dict.get(N('SMask')); if (m instanceof PDFRef) masks.add(m.toString()); }
    const live = all.filter(([r, o]) => seen.has(r.toString()) && o instanceof PDFRawStream), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    for (const [r, o] of live) {
      onProgress && onProgress(++done, live.length); const d = o.dict; let f = get(d, 'Filter'), dp = get(d, 'DecodeParms');
      if (f instanceof PDFArray) { if (f.size() > 1) continue; f = f.lookup(0); if (dp instanceof PDFArray) dp = dp.lookup(0); }
      f = nameOf(f);
      if (nameOf(get(d, 'Subtype')) !== 'Image') {
        if (!f && o.contents.length > 200 && !d.has(N('F'))) { const z = cx.flateStream(o.contents); for (const [k, v] of d.entries()) if (!['/Length', '/Filter', '/DecodeParms'].includes(k.asString())) z.dict.set(k, v); if (z.contents.length < o.contents.length) cx.assign(r, z); }
        continue;
      }
      try {
        const W = numOf(get(d, 'Width'), 0), H = numOf(get(d, 'Height'), 0), cs = get(d, 'ColorSpace'), mask = masks.has(r.toString()), k = Math.min(1, max / Math.max(W, H));
        if (!W || !H || W * H < 4096 || get(d, 'ImageMask') || d.has(N('Decode')) || get(d, 'Mask') instanceof PDFArray || (mask && k === 1)) continue;
        let bmp, keep = false;
        if (f === 'DCTDecode') { const c = comps(cs); if (c !== 3 && c !== 1) continue; keep = c === 3; bmp = await createImageBitmap(new Blob(stripExif(o.contents), { type: 'image/jpeg' }), { colorSpaceConversion: 'none' }); }
        else if ((f === 'FlateDecode' || !f) && numOf(get(d, 'BitsPerComponent'), 0) === 8) {
          const px = unpredict(f ? decodePDFRawStream(o).decode() : o.contents, dp); if (!px) continue;
          let c = comps(cs), pal = null; keep = c === 3;
          if (!c && cs instanceof PDFArray && nameOf(cs.lookup(0)) === 'Indexed') { const b = comps(cs.lookup(1)), t = cs.lookup(3); if (b !== 3 && b !== 1) continue; pal = { b, t: t instanceof PDFRawStream ? decodePDFRawStream(t).decode() : t.asBytes() }; c = 1; }
          if ((c !== 1 && c !== 3) || px.length < W * H * c) continue;
          const im = new ImageData(W, H), a = im.data;
          for (let i = 0, j = 0; i < W * H; i++, j += 4) { if (pal) { const v = px[i] * pal.b; for (let z = 0; z < 3; z++) a[j + z] = pal.t[v + (pal.b === 3 ? z : 0)]; } else for (let z = 0; z < 3; z++) a[j + z] = px[i * c + (c === 3 ? z : 0)]; a[j + 3] = 255; }
          bmp = await createImageBitmap(im);
        } else continue;
        cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(H * k)); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close();
        let st;
        if (mask) { const a = g.getImageData(0, 0, cv.width, cv.height).data, u = new Uint8Array(a.length / 4); for (let i = 0; i < u.length; i++) u[i] = a[i * 4]; st = cx.flateStream(u); }
        else st = PDFRawStream.of(cx.obj({}), new Uint8Array(await (await new Promise(y => cv.toBlob(y, 'image/jpeg', q))).arrayBuffer()));
        if (st.contents.length > o.contents.length * 0.95) continue;
        for (const [n, v] of d.entries()) if (!['/Length', '/Filter', '/DecodeParms', '/Width', '/Height', '/BitsPerComponent', '/ColorSpace'].includes(n.asString())) st.dict.set(n, v);
        st.dict.set(N('Width'), PDFNumber.of(cv.width)); st.dict.set(N('Height'), PDFNumber.of(cv.height)); st.dict.set(N('BitsPerComponent'), PDFNumber.of(8));
        st.dict.set(N('ColorSpace'), mask ? N('DeviceGray') : keep ? d.get(N('ColorSpace')) : N('DeviceRGB')); if (!mask) st.dict.set(N('Filter'), N('DCTDecode'));
        cx.assign(r, st); changed++;
      } catch (e) { console.warn('immagine lasciata invariata', e); }
    }
    return { bytes: await doc.save(SAVE), images: changed };
  }
  return { open, layout, doubtful, boxOf, build, split, blank, fromImage, compress, mul, plain: t => norm(t.normalize('NFC')), missing, textSize, fillLayout, FAM, LEAD };
})();
