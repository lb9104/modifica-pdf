// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Aggiorna i link di download nel README con la versione attuale. Parte da solo con "npm version".
import { readFileSync, writeFileSync } from 'node:fs';
const { version: v } = JSON.parse(readFileSync('package.json', 'utf8')), B = 'https://github.com/lb9104/modifica-pdf/releases', f = (t, n) => `[**${t}**](${B}/download/v${v}/Modifica-PDF-${v}-${n})`;
const rows = [['Windows 10 e 11', `${f('Portatile', 'windows-portatile.exe')} (non si installa) · ${f('Con installazione', 'windows-installa.exe')}`], ['Mac, Apple Silicon e Intel', f('File .dmg', 'mac.dmg')], ['Ubuntu, Debian, Mint', f('File .deb', 'linux.deb')], ['Altre distribuzioni Linux', f('AppImage', 'linux.AppImage')], ['Android 8 o successivo', f('File .apk', 'android.apk')]];
const s = readFileSync('README.md', 'utf8'), out = s.replace(/(<!-- scarica:.*?-->\n)[\s\S]*?(<!-- \/scarica -->)/, (_, a, z) => `${a}\n**Versione ${v}** · [novità](CHANGELOG.md) · [tutte le versioni](${B})\n\n| Sistema | Scarica |\n| --- | --- |\n${rows.map(r => `| ${r[0]} | ${r[1]} |`).join('\n')}\n\n${z}`);
if (!out.includes(`/v${v}/`)) throw Error('Sezione download non trovata nel README');
if (process.argv.includes('--controlla')) { if (out !== s) { console.error('README non aggiornato: esegui node scripts/readme.mjs'); process.exit(1); } } else writeFileSync('README.md', out);
