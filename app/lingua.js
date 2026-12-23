// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Lingua dell'interfaccia, uguale per editor e sito. I testi nel codice sono in italiano e fanno da chiave: T('Chiudi') restituisce la traduzione.
// Le traduzioni sono in inglese.js. Per la prima apertura conta il fuso orario del dispositivo: Italia in italiano, altrove in inglese, senza richieste di rete.
(() => {
  const NAMES = { it: 'Italiano', en: 'English' }, dict = { en: {} }, missing = new Set(), spots = [], seen = new WeakSet();
  const saved = () => { try { return NAMES[localStorage.getItem('lingua')] && localStorage.getItem('lingua'); } catch { return null; } };
  const guess = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Rome' ? 'it' : 'en'; } catch { return 'en'; } };
  let lang = saved() || guess();
  const look = key => { if (lang === 'it') return key; const t = dict[lang][key]; if (t === undefined) missing.add(key); return t ?? key; };
  const T = (key, vars) => { const t = look(key); return vars ? t.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : t; };

  // Testi scritti nella pagina: si ricorda l'originale italiano, cosi' si puo' cambiare lingua piu' volte.
  const TEXT = ['title', 'aria-label', 'placeholder', 'alt'], LINK = ['href', 'src']; // indirizzi e immagini cambiano solo se hanno una versione tradotta
  function capture(root) {
    if (!root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = root; n; n = w.nextNode()) {
      if (seen.has(n) || (n.closest ? n : n.parentNode).closest('.lingua')) continue;
      if (n.nodeType === 3) { const k = n.data.trim().replace(/\s+/g, ' '); if (/\p{L}/u.test(k) && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { seen.add(n); const [a] = /^\s*/.exec(n.data), [z] = /\s*$/.exec(n.data); spots.push({ k, put: t => { n.data = a + t + z; } }); } continue; }
      seen.add(n);
      for (const a of TEXT) if (/\p{L}/u.test(n.getAttribute(a) || '')) spots.push({ k: n.getAttribute(a), put: t => n.setAttribute(a, t) });
      for (const a of LINK) { const k = n.getAttribute(a); if (k && !k.startsWith('#')) spots.push({ k, link: true, put: t => { if (n.getAttribute(a) !== t) n.setAttribute(a, t); } }); }
      if (n.nodeName === 'META' && n.name === 'description') spots.push({ k: n.content, put: t => { n.content = t; } });
    }
  }
  function apply(root) { capture(root); document.documentElement.lang = lang; for (const s of spots) s.put(s.link ? (dict[lang]?.[s.k] ?? s.k) : look(s.k)); }

  // Pulsante con la bandiera. Disegnate qui, perche' Windows non mostra le bandiere tra le emoji.
  let uid = 0;
  const flag = l => { const i = 'uk' + ++uid; return l === 'it' ? '<svg viewBox="0 0 60 40" aria-hidden="true"><path fill="#fff" d="M0 0h60v40H0z"/><path fill="#009246" d="M0 0h20v40H0z"/><path fill="#ce2b37" d="M40 0h20v40H40z"/></svg>'
    : `<svg viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true"><clipPath id="${i}"><path d="M30 20h30v20zv20H0zH0V0zV0h30z"/></clipPath><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40m0-40L0 40"/><path stroke="#c8102e" stroke-width="5" clip-path="url(#${i})" d="M0 0l60 40m0-40L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/></svg>`; };
  const css = document.createElement('style'); css.textContent = `.lingua{position:relative;flex:none}.lingua button{display:flex;align-items:center;justify-content:center;gap:12px;min-height:44px;min-width:44px;padding:0 9px;border:0;border-radius:6px;background:none;color:inherit;font:500 15px/1.2 Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none}
.lingua svg{width:26px;height:18px;flex:none;fill:none;stroke:none;stroke-linecap:butt;border-radius:2px;box-shadow:0 0 0 1px #0005}.lingua>div{position:absolute;right:0;top:calc(100% + 4px);z-index:60;min-width:168px;padding:6px;background:var(--bg);color:var(--ink);border:1.5px solid var(--ink);border-radius:8px;box-shadow:0 10px 28px #0006}.lingua>div[hidden]{display:none}
.lingua>div button{width:100%;justify-content:flex-start;padding:0 12px}.lingua button:hover{background:#8883}.lingua>div button[aria-checked=true]{background:#ffe14d;color:#0c0c0c}`; document.head.append(css);
  const boxes = [];
  function close(back) { const b = boxes.find(b => !b.list.hidden); if (!b) return false; b.list.hidden = true; b.bt.setAttribute('aria-expanded', false); if (back) b.bt.focus(); return true; }
  function button(host) {
    const bt = document.createElement('button'), list = document.createElement('div'); host.classList.add('lingua'); bt.type = 'button'; bt.setAttribute('aria-haspopup', 'menu'); bt.setAttribute('aria-expanded', false); list.setAttribute('role', 'menu'); list.hidden = true;
    for (const [l, name] of Object.entries(NAMES)) { const b = document.createElement('button'); b.type = 'button'; b.lang = b.dataset.l = l; b.setAttribute('role', 'menuitemradio'); b.innerHTML = flag(l); b.append(name); b.onclick = () => { close(true); set(l); }; list.append(b); }
    bt.onclick = () => { const open = !list.hidden; close(); if (open) return; list.hidden = false; bt.setAttribute('aria-expanded', true); list.querySelector('[aria-checked=true]').focus(); };
    host.addEventListener('keydown', e => { if (list.hidden) return; if (e.key === 'Escape') { e.stopPropagation(); close(true); } if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const l = [...list.children], i = l.indexOf(document.activeElement); l[(i + 1) % l.length].focus(); } });
    host.replaceChildren(bt, list); boxes.push({ bt, list }); paint();
  }
  function paint() { for (const { bt, list } of boxes) { bt.innerHTML = flag(lang); bt.title = lang === 'it' ? 'Lingua' : 'Language'; bt.setAttribute('aria-label', `${bt.title}: ${NAMES[lang]}`); for (const b of list.children) b.setAttribute('aria-checked', b.dataset.l === lang); } }
  addEventListener('pointerdown', e => { if (!e.target.closest?.('.lingua')) close(); }, true);
  function set(l) { if (!NAMES[l]) return; try { localStorage.setItem('lingua', l); } catch { /* scelta valida solo per questa visita */ } if (l === lang) return; lang = l; apply(); paint(); dispatchEvent(new Event('lingua')); }

  globalThis.T = T;
  globalThis.Lingua = { get now() { return lang; }, get locale() { return lang === 'it' ? 'it-IT' : 'en-GB'; }, add: (l, d) => Object.assign(dict[l], d), capture, apply, button, set, close, missing };
})();
