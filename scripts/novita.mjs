// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Stampa le novita' della versione attuale, in italiano e in inglese, per la pagina della release.
import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync('package.json', 'utf8')), out = [];
for (const [f, title] of [['CHANGELOG.md', '🇮🇹 Novità'], ['CHANGELOG.en.md', '🇬🇧 What’s new']]) {
  const s = readFileSync(f, 'utf8').split(/^## /m).find(x => x.startsWith(version + ' '));
  if (!s) { console.error(`Manca la sezione ${version} in ${f}`); process.exit(1); }
  out.push(`### ${title}\n\n${s.split('\n').slice(1).join('\n').trim()}\n`);
}
console.log(out.join('\n'));
