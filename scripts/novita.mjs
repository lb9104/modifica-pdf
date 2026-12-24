// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Stampa le novita' per la pagina della release, in italiano e in inglese: tutte le versioni uscite dopo l'ultima release dei programmi.
// Uso: node scripts/novita.mjs [versione dell'ultima release]
import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync('package.json', 'utf8')), last = process.argv[2], out = [];
for (const [f, title] of [['CHANGELOG.md', '🇮🇹 Novità'], ['CHANGELOG.en.md', '🇬🇧 What’s new']]) {
  const all = readFileSync(f, 'utf8').split(/^## /m).slice(1), at = v => all.findIndex(x => x.startsWith(v + ' ')), a = at(version), b = last ? at(last) : a + 1;
  if (a < 0 || b <= a) { console.error(`In ${f} manca la sezione ${a < 0 ? version : last}, o è fuori posto`); process.exit(1); }
  const news = all.slice(a, b), body = s => s.split('\n').slice(1).join('\n').trim();
  out.push(`### ${title}\n\n${news.length > 1 ? news.map(s => `**${s.split(' ')[0]}**\n\n${body(s)}`).join('\n\n') : body(news[0])}\n`);
}
console.log(out.join('\n'));
