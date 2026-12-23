// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Stampa le novita' della versione attuale prese da CHANGELOG.md, per la pagina della release.
import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync('package.json', 'utf8')), s = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m).find(x => x.startsWith(version));
if (!s) { console.error(`Manca la sezione ${version} in CHANGELOG.md`); process.exit(1); }
console.log(s.split('\n').slice(1).join('\n').trim() + '\n');
