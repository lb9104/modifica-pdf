🇮🇹 Italiano · [🇬🇧 English](NOTICE.en.md)

# Componenti di terze parti

Modifica PDF è distribuito con la [GPL 3](LICENSE). Include questi componenti, ognuno con la propria licenza:

| Componente | Licenza |
| --- | --- |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | MIT |
| [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 |
| [JSZip](https://github.com/Stuk/jszip) | MIT (o GPLv3) |
| [Tesseract.js](https://github.com/naptha/tesseract.js), con i modelli per italiano e inglese di [Tesseract](https://github.com/tesseract-ocr/tesseract) | Apache 2.0 |
| [Electron](https://github.com/electron/electron) | MIT, solo nelle versioni per computer |
| [Inter](https://github.com/rsms/inter), [Space Grotesk](https://github.com/floriankarsten/space-grotesk) | SIL Open Font License 1.1 |

Dentro queste librerie ce ne sono altre, tra cui Leptonica, libjpeg, libpng, LibTIFF, libwebp, GIFLIB, zlib, OpenLibm e musl. I nomi dei glifi in `app/glyphs.js` vengono dalla [Adobe Glyph List](https://github.com/adobe-type-tools/agl-aglfn) (BSD a 3 clausole).

This software is based in part on the work of the Independent JPEG Group.

I testi completi di tutte le licenze sono nel programma, in **Informazioni e licenze**, e si generano con `scripts/licenze.mjs`. Quelli dei componenti compilati dentro altre librerie sono in [`licenze/`](licenze).
