🇮🇹 Italiano · [🇬🇧 English](en/development.md)

# Come è fatto e come si compila

Il programma è una pagina web senza framework, uguale per tutte le versioni. Electron la mette in una finestra su computer, una piccola app Java la mostra su Android.

| Cartella | Contenuto |
| --- | --- |
| `app/index.html` | interfaccia dell'editor |
| `app/lingua.js`, `app/inglese.js` | lingua dell'interfaccia e testi inglesi |
| `app/engine.js` | lettura e riscrittura dei PDF |
| `app/pdfjs.mjs` | caricamento di PDF.js, che mostra le pagine |
| `app/ocr.js` | riconoscimento e modifica delle scansioni |
| `app/forms.js` | campi modulo e riconoscimento degli spazi da compilare |
| `app/glyphs.js` | nomi dei glifi |
| `electron/` | finestra per Windows, Mac e Linux |
| `android/` | app Android |
| `site/` | pagina iniziale del sito |
| `web/` | icone e manifesto dell'editor installabile |
| `scripts/` | preparazione di librerie, sito, note di versione e immagini |
| `licenze/` | licenze dei componenti compilati dentro altre librerie |
| `test/` | prove automatiche |
| `docs/` | documentazione, con la versione inglese in `docs/en/` |

## Come cambia il testo

1. `engine.js` legge gli operatori di testo della pagina e ricava posizione, carattere e contenuto di ogni glifo.
2. I glifi vicini sulla stessa riga diventano un tratto modificabile.
3. Al salvataggio i vecchi glifi vengono tolti e i nuovi scritti nello stesso punto del contenuto, con lo stesso carattere: così restano validi ordine, ritagli e trasparenze. Se un glifo manca, si usa un carattere PDF standard.

Nelle scansioni Tesseract ricava parole e posizioni. `ocr.js` stima carattere, dimensione e inclinazione, cancella dall'immagine le parole cambiate e scrive quelle nuove come testo vero. Le altre diventano testo invisibile sopra l'immagine.

## Come si riconoscono gli spazi da compilare

`forms.js` disegna la pagina, separa l'inchiostro dallo sfondo e cerca due cose: zone vuote chiuse da linee (celle, caselle) e tratti sottili con spazio libero sopra (righe, puntini). Scarta sottolineature, bordi, indici e fogli a quadretti. Il nome del campo viene dal testo vicino.

Le modifiche partono sempre dal file originale, così annulla e ripeti sono esatti.

## Le lingue

Nel codice i testi dell'interfaccia sono in italiano e fanno da chiave: `T('Chiudi')` restituisce il testo nella lingua scelta, e quelli scritti nella pagina HTML vengono tradotti all'apertura. L'inglese sta in `app/inglese.js` per l'editor e in `site/inglese.js` per la pagina iniziale. `npm run test:web` fallisce se manca una traduzione.

La prima volta decide il fuso orario del dispositivo: `Europe/Rome` dà l'italiano, ogni altro l'inglese, senza richieste di rete. Le finestre di sistema usano la stessa lingua: i loro testi sono in `electron/main.js` e `MainActivity.java`.

## In locale

Serve Node.js 22 o successivo.

```
npm install
npm start            # programma per computer
npm test             # prova del programma
npm run build        # file per il sistema in uso, in dist/
npm run test:web     # sito, in dist-web/ (serve Chrome)
npm run schermate    # rifà le immagini (servono Chrome e ImageMagick)
npm run vendor && gradle -p android assembleDebug
```

Se aggiungi una libreria, inseriscila anche in `scripts/licenze.mjs`: senza la sua licenza la compilazione si ferma.

## Pubblicare una versione

1. Descrivi le novità in `CHANGELOG.md` e `CHANGELOG.en.md`, in una sezione con il nuovo numero.
2. Aumenta la versione: `npm version minor --no-git-tag-version`.
3. Solo se devono uscire anche i programmi: `npm run programmi`. Porta `programmi` in `package.json` alla versione attuale e aggiorna i link di download nei due README.
4. Apri una pull request: GitHub compila e prova tutto, su ogni sistema. Passate le prove del sito, la versione nuova si può provare su [/test/](https://lb9104.github.io/modifica-pdf/test/), con la scritta TEST. Quando la unisci a `main`, sito ed editor online escono subito. Se hai fatto il punto 3, GitHub ricompila anche i programmi, crea la release con le novità di tutte le versioni uscite nel frattempo e aggiorna i link del sito.

L'app Android è firmata con la chiave nei secret `ANDROID_KEYSTORE` e `ANDROID_KEYSTORE_PASSWORD`. Senza la stessa chiave gli aggiornamenti non si installano sopra la versione precedente.

Le regole di lavoro e i punti delicati del codice sono in [CLAUDE.md](../CLAUDE.md), scritto per gli assistenti ma utile a chiunque contribuisca.
