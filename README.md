<div align="center">

🇮🇹 Italiano · [🇬🇧 English](README.en.md)

<img src="build/icon.svg" width="96" alt="">

# Modifica PDF

**Riscrivi il testo di un PDF, anche scansionato. Evidenzia, riordina le pagine, comprimi e dividi.<br>I documenti restano sul tuo dispositivo.**

[![Avvia online](https://img.shields.io/badge/Avvia_online-ffe14d?style=for-the-badge)](https://lb9104.github.io/modifica-pdf/editor/)
[![Scarica](https://img.shields.io/badge/Scarica-0c0c0c?style=for-the-badge)](#scarica)
[![Guida](https://img.shields.io/badge/Guida-0c0c0c?style=for-the-badge)](docs/guida.md)

[![Versione](https://img.shields.io/github/v/release/lb9104/modifica-pdf?label=versione&color=ffe14d&labelColor=0c0c0c)](https://github.com/lb9104/modifica-pdf/releases/latest)
[![Prove automatiche](https://github.com/lb9104/modifica-pdf/actions/workflows/versioni.yml/badge.svg)](https://github.com/lb9104/modifica-pdf/actions/workflows/versioni.yml)
[![Licenza GPL 3](https://img.shields.io/badge/licenza-GPL_3-ffe14d?labelColor=0c0c0c)](LICENSE)

[Avvia online](#avvia-online) · [Scarica](#scarica) · [Funzioni](#funzioni) · [Cartelle](#struttura-delle-cartelle) · [Documentazione](#documentazione) · [Licenza](#licenza)

<a href="https://lb9104.github.io/modifica-pdf/editor/"><img src="docs/img/editor.png" alt="L'editor con una lettera aperta, una riga in modifica e l'elenco delle modifiche"></a>

</div>

## Avvia online

**[Apri l'editor nel browser](https://lb9104.github.io/modifica-pdf/editor/)**: non c'è nulla da installare e il PDF non viene caricato da nessuna parte. Dopo la prima apertura funziona anche senza rete.

Su iPhone e iPad aprilo in Safari, poi **Condividi > Aggiungi alla schermata Home**.

L'interfaccia è in italiano e in inglese: si cambia con la bandiera in alto a destra.

## Scarica

<!-- scarica: questa parte si aggiorna da sola con la versione (scripts/readme.mjs) -->

**Versione 1.8.0** · [novità](CHANGELOG.md) · [tutte le versioni](https://github.com/lb9104/modifica-pdf/releases)

| Sistema | Scarica |
| --- | --- |
| Windows 10 e 11 | [**Portatile**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-windows-portatile.exe) (non si installa) · [**Con installazione**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-windows-installa.exe) |
| Mac | [**Apple Silicon**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-mac-apple-silicon.dmg) · [**Intel**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-mac-intel.dmg) |
| Ubuntu, Debian, Mint | [**File .deb**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-linux.deb) |
| Altre distribuzioni Linux | [**AppImage**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-linux.AppImage) |
| Android 8 o successivo | [**File .apk**](https://github.com/lb9104/modifica-pdf/releases/download/v1.8.0/Modifica-PDF-1.8.0-android.apk) |

<!-- /scarica -->

Al primo avvio il sistema può chiedere conferma, perché i programmi non hanno un certificato a pagamento: [come fare](docs/installazione.md).

## Funzioni

| | |
| --- | --- |
| **Testo** | Riscrive una riga con un clic, mantenendo il carattere del PDF quando possibile. Aggiunge testo nuovo. Trova e sostituisce su tutte le pagine. |
| **Scansioni** | Riconosce il testo in italiano e inglese e permette di modificarlo, togliendo le vecchie parole dall'immagine. |
| **Moduli** | Rileva i campi modulo e gli spazi da compilare, anche sulle scansioni, e li riempie uno dopo l'altro. |
| **Firma** | Disegnata con il dito o presa da una foto, si mette dove serve, si sposta e si ridimensiona. |
| **Evidenziazioni** | Cinque colori, salvati come annotazioni PDF standard. |
| **Pagine** | Ruota, sposta, elimina; aggiunge PDF, immagini e pagine bianche. |
| **Documento** | Stampa, comprime con tre livelli di qualità e divide in più file. |
| **Controllo** | Elenco delle modifiche, annulla e ripeti. Nessun file inviato in rete. |

## Struttura delle cartelle

| Cartella | Contenuto |
| --- | --- |
| [`app/`](app) | **L'editor**, uguale per tutte le versioni: [interfaccia](app/index.html), [motore PDF](app/engine.js), [scansioni](app/ocr.js), [moduli](app/forms.js), [lingue](app/lingua.js) |
| [`electron/`](electron) | Finestra per Windows, Mac e Linux |
| [`android/`](android) | App Android |
| [`web/`](web) | Icone e manifesto dell'editor online |
| [`site/`](site) | Pagina di presentazione del [sito](https://lb9104.github.io/modifica-pdf/) |
| [`docs/`](docs) | Guide e immagini |
| [`scripts/`](scripts) | Preparazione di librerie, sito, note di versione e immagini |
| [`licenze/`](licenze) | Licenze dei componenti compilati dentro altre librerie |
| [`test/`](test) | Prove automatiche |
| [`build/`](build) | Icona dei programmi |
| [`.github/`](.github) | Compilazione automatica, moduli per le segnalazioni, regole per contribuire |

## Documentazione

| Per chi lo usa | Per chi ci lavora |
| --- | --- |
| [Guida all'uso](docs/guida.md) | [Come è fatto e come si compila](docs/sviluppo.md) |
| [Installazione e primo avvio](docs/installazione.md) | [Contribuire](.github/CONTRIBUTING.md) |
| [Privacy](docs/privacy.md) | [Problemi di sicurezza](.github/SECURITY.md) |
| [Novità di ogni versione](CHANGELOG.md) | [Componenti di terze parti](NOTICE.md) |

Qualcosa non funziona o manca? [Apri una segnalazione](https://github.com/lb9104/modifica-pdf/issues/new/choose).

## Licenza

Copyright (C) 2026 lb9104.

Modifica PDF è software libero, distribuito con la [GNU General Public License versione 3](LICENSE): puoi usarlo, studiarlo, modificarlo e ridistribuirlo. Se distribuisci una versione modificata devi farlo con la stessa licenza e rendere disponibile il codice. Il programma è fornito senza alcuna garanzia.

Le librerie incluse mantengono le proprie licenze, elencate in [NOTICE.md](NOTICE.md).
