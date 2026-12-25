[🇮🇹 Italiano](../sviluppo.md) · 🇬🇧 English

# How it works and how to build it

The program is a web page with no framework, the same for every version. Electron shows it in a window on computers, a small Java app shows it on Android.

| Folder | Contents |
| --- | --- |
| `app/index.html` | editor interface |
| `app/lingua.js`, `app/inglese.js` | interface language and English text |
| `app/engine.js` | reading and rewriting PDFs |
| `app/pdfjs.mjs` | loads PDF.js, which displays the pages |
| `app/ocr.js` | recognising and editing scans |
| `app/forms.js` | form fields and detection of blank spaces |
| `app/glyphs.js` | glyph names |
| `electron/` | window for Windows, Mac and Linux |
| `android/` | Android app |
| `site/` | website home page |
| `web/` | icons and manifest of the installable editor |
| `scripts/` | preparation of libraries, website, release notes and images |
| `licenze/` | licences of components compiled inside other libraries |
| `test/` | automated tests |
| `docs/` | documentation, with the English version in `docs/en/` |

## How text is changed

1. `engine.js` reads the page's text operators and works out the position, font and content of every glyph.
2. Neighbouring glyphs on the same line become one editable run.
3. On saving, the old glyphs are removed and the new ones written at the same point of the content, with the same font: order, clipping and transparency stay valid. If a glyph is missing, a standard PDF font is used.

On scans, Tesseract provides words and positions. `ocr.js` estimates font, size and slant, erases the changed words from the image and writes the new ones as real text. The others become invisible text over the image.

## How blank spaces are recognised

`forms.js` draws the page, separates ink from background and looks for two things: empty areas enclosed by lines (cells, boxes) and thin strokes with free space above (lines, dots). It discards underlines, borders, tables of contents and squared paper. The field name comes from nearby text.

Changes always start from the original file, so undo and redo are exact.

## Languages

In the code, interface text is in Italian and doubles as the key: `T('Chiudi')` returns the text in the chosen language, and text written directly in the HTML page is translated when it opens. The English is in `app/inglese.js` for the editor and `site/inglese.js` for the home page. `npm run test:web` fails if a translation is missing.

The first time, the device's time zone decides: `Europe/Rome` gives Italian, any other gives English. No network request is made. System dialogs use the same language: their text is in `electron/main.js` and `MainActivity.java`.

## Locally

You need Node.js 22 or later.

```
npm install
npm start            # desktop app
npm test             # app test
npm run build        # files for the current system, in dist/
npm run test:web     # website, in dist-web/ (needs Chrome)
npm run schermate    # remakes the images (needs Chrome and ImageMagick)
npm run vendor && gradle -p android assembleDebug
```

If you add a library, add it to `scripts/licenze.mjs` too: without its licence the build stops.

## Publishing a version

1. Describe what is new in `CHANGELOG.md` and `CHANGELOG.en.md`, in a section with the new number.
2. Raise the version: `npm version minor --no-git-tag-version`.
3. Only if the apps should come out too: `npm run programmi`. It sets `programmi` in `package.json` to the current version and updates the download links in both READMEs.
4. Open a pull request: GitHub builds and tests everything, on every system. Once the website tests pass, you can try the new version at [/test/](https://lb9104.github.io/modifica-pdf/test/), marked TEST. When you merge it into `main`, the website and the online editor are published right away. If you did step 3, GitHub also builds the apps again, creates the release with the changes of every version since the last one, and updates the links on the website.

The Android app is signed with the key in the `ANDROID_KEYSTORE` and `ANDROID_KEYSTORE_PASSWORD` secrets. Without the same key, updates cannot be installed over the previous version.

The working rules and the delicate parts of the code are in [CLAUDE.md](../../CLAUDE.md) (in Italian), written for assistants but useful to any contributor.
