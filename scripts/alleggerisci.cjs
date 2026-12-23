// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
// Toglie da Windows un componente di Electron che serve solo a WebGPU, mai usato dal programma: circa 25 MB sul disco.
const { rmSync } = require('node:fs'), { join } = require('node:path');
exports.default = async c => { if (c.electronPlatformName === 'win32') rmSync(join(c.appOutDir, 'dxcompiler.dll')); }; // se un giorno manca, la compilazione si ferma e lo dice
