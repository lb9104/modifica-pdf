<div align="center">

[🇮🇹 Italiano](README.md) · 🇬🇧 English

<img src="build/icon.svg" width="96" alt="">

# Modifica PDF

**Rewrite the text of a PDF, even a scanned one. Highlight, reorder pages, compress and split.<br>Your documents stay on your device.**

[![Open online](https://img.shields.io/badge/Open_online-ffe14d?style=for-the-badge)](https://lb9104.github.io/modifica-pdf/editor/)
[![Download](https://img.shields.io/badge/Download-0c0c0c?style=for-the-badge)](#download)
[![Guide](https://img.shields.io/badge/Guide-0c0c0c?style=for-the-badge)](docs/en/guide.md)

[![Version](https://img.shields.io/github/v/release/lb9104/modifica-pdf?label=version&color=ffe14d&labelColor=0c0c0c)](https://github.com/lb9104/modifica-pdf/releases/latest)
[![Automated tests](https://github.com/lb9104/modifica-pdf/actions/workflows/versioni.yml/badge.svg)](https://github.com/lb9104/modifica-pdf/actions/workflows/versioni.yml)
[![GPL 3 licence](https://img.shields.io/badge/licence-GPL_3-ffe14d?labelColor=0c0c0c)](LICENSE)

[Open online](#open-online) · [Download](#download) · [Features](#features) · [Folders](#folder-structure) · [Documentation](#documentation) · [Licence](#licence)

<a href="https://lb9104.github.io/modifica-pdf/editor/"><img src="docs/img/en/editor.png" alt="The editor with a letter open, a line being edited and the list of changes"></a>

</div>

## Open online

**[Open the editor in your browser](https://lb9104.github.io/modifica-pdf/editor/)**: there is nothing to install and the PDF is not uploaded anywhere. After the first visit it also works offline.

On iPhone and iPad open it in Safari, then **Share > Add to Home Screen**.

The interface is in English and Italian: use the flag button at the top right to switch.

## Download

<!-- scarica: questa parte si aggiorna da sola con la versione (scripts/readme.mjs) -->

**Version 1.9.0** · [what's new](CHANGELOG.en.md) · [all versions](https://github.com/lb9104/modifica-pdf/releases)

| System | Download |
| --- | --- |
| Windows 10 and 11 | [**Portable**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-windows-portatile.exe) (no installation) · [**Installer**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-windows-installa.exe) |
| Mac | [**Apple Silicon**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-mac-apple-silicon.dmg) · [**Intel**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-mac-intel.dmg) |
| Ubuntu, Debian, Mint | [**.deb file**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-linux.deb) |
| Other Linux distributions | [**AppImage**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-linux.AppImage) |
| Android 8 or later | [**.apk file**](https://github.com/lb9104/modifica-pdf/releases/download/v1.9.0/Modifica-PDF-1.9.0-android.apk) |

<!-- /scarica -->

The first time, your system may ask you to confirm, because the apps do not have a paid certificate: [what to do](docs/en/installation.md).

## Features

| | |
| --- | --- |
| **Text** | Rewrites a line with one click, keeping the PDF's font when possible. Adds new text. Finds and replaces across all pages. |
| **Scans** | Recognises Italian and English text and lets you edit it, removing the old words from the image. |
| **Forms** | Detects form fields and blank spaces, even on scans, and fills them in one after another. |
| **Signature** | Drawn with a finger or taken from a photo, placed where you need it, moved and resized. |
| **Highlights** | Five colours, saved as standard PDF annotations. |
| **Pages** | Rotates, moves, deletes; adds PDFs, images and blank pages. |
| **Document** | Prints, compresses with three quality levels and splits into several files. |
| **Control** | List of changes, undo and redo. No file is sent over the network. |

## Folder structure

| Folder | Contents |
| --- | --- |
| [`app/`](app) | **The editor**, the same for every version: [interface](app/index.html), [PDF engine](app/engine.js), [scans](app/ocr.js), [forms](app/forms.js), [languages](app/lingua.js) |
| [`electron/`](electron) | Window for Windows, Mac and Linux |
| [`android/`](android) | Android app |
| [`web/`](web) | Icons and manifest of the online editor |
| [`site/`](site) | Home page of the [website](https://lb9104.github.io/modifica-pdf/) |
| [`docs/`](docs) | Guides and images |
| [`scripts/`](scripts) | Preparation of libraries, website, release notes and images |
| [`licenze/`](licenze) | Licences of components compiled inside other libraries |
| [`test/`](test) | Automated tests |
| [`build/`](build) | App icon |
| [`.github/`](.github) | Automated builds, issue forms, contribution rules |

## Documentation

| For users | For contributors |
| --- | --- |
| [User guide](docs/en/guide.md) | [How it works and how to build it](docs/en/development.md) |
| [Installation and first start](docs/en/installation.md) | [Contributing](.github/CONTRIBUTING.md#contributing) |
| [Privacy](docs/en/privacy.md) | [Security issues](.github/SECURITY.md#security) |
| [What's new in each version](CHANGELOG.en.md) | [Third-party components](NOTICE.en.md) |

Something missing or not working? [Open an issue](https://github.com/lb9104/modifica-pdf/issues/new/choose).

## Licence

Copyright (C) 2026 lb9104.

Modifica PDF is free software, distributed under the [GNU General Public License version 3](LICENSE): you may use, study, modify and redistribute it. If you distribute a modified version, you must do so under the same licence and make the code available. The program comes with no warranty.

The included libraries keep their own licences, listed in [NOTICE.en.md](NOTICE.en.md).
