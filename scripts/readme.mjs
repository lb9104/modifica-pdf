// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Aggiorna i link di download nei due README con la versione dei programmi ("programmi" in package.json).
// Con --programmi porta prima i programmi alla versione attuale: unendo a main esce la release.
import { readFileSync, writeFileSync } from 'node:fs';
const pkg = readFileSync('package.json', 'utf8'), { version } = JSON.parse(pkg), up = process.argv.includes('--programmi');
if (up) writeFileSync('package.json', pkg.replace(/("programmi": ")[^"]+/, (_, a) => a + version));
const v = up ? version : JSON.parse(pkg).programmi, B = 'https://github.com/lb9104/modifica-pdf/releases', f = (t, n) => `[**${t}**](${B}/download/v${v}/Modifica-PDF-${v}-${n})`;
const TEXT = {
  'README.md': { head: `**Versione ${v}** · [novità](CHANGELOG.md) · [tutte le versioni](${B})\n\n| Sistema | Scarica |`, win: 'Windows 10 e 11', port: 'Portatile', no: 'non si installa', inst: 'Con installazione', mac: 'Mac', other: 'Altre distribuzioni Linux', and: 'Android 8 o successivo', file: x => 'File ' + x },
  'README.en.md': { head: `**Version ${v}** · [what's new](CHANGELOG.en.md) · [all versions](${B})\n\n| System | Download |`, win: 'Windows 10 and 11', port: 'Portable', no: 'no installation', inst: 'Installer', mac: 'Mac', other: 'Other Linux distributions', and: 'Android 8 or later', file: x => x + ' file' }
};
for (const [name, t] of Object.entries(TEXT)) {
  const rows = [[t.win, `${f(t.port, 'windows-portatile.exe')} (${t.no}) · ${f(t.inst, 'windows-installa.exe')}`], [t.mac, `${f('Apple Silicon', 'mac-apple-silicon.dmg')} · ${f('Intel', 'mac-intel.dmg')}`], ['Ubuntu, Debian, Mint', f(t.file('.deb'), 'linux.deb')], [t.other, f('AppImage', 'linux.AppImage')], [t.and, f(t.file('.apk'), 'android.apk')]];
  const s = readFileSync(name, 'utf8'), out = s.replace(/(<!-- scarica:.*?-->\n)[\s\S]*?(<!-- \/scarica -->)/, (_, a, z) => `${a}\n${t.head}\n| --- | --- |\n${rows.map(r => `| ${r[0]} | ${r[1]} |`).join('\n')}\n\n${z}`);
  if (!out.includes(`/v${v}/`)) throw Error('Sezione download non trovata in ' + name);
  if (process.argv.includes('--controlla')) { if (out !== s) { console.error(name + ' non aggiornato: esegui node scripts/readme.mjs'); process.exit(1); } } else writeFileSync(name, out);
}
