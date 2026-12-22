# Modifica PDF

Editor PDF che lavora sul tuo dispositivo, senza inviare nulla in rete: modifica e aggiunge testo, evidenzia, trova e sostituisce, ruota, aggiunge, sposta ed elimina pagine, comprime e divide.

**Usalo subito nel browser: https://lb9104.github.io/modifica-pdf/**

I PDF restano sul tuo dispositivo: nessuna versione li invia in rete.

## Scaricare

Dall'[ultima release](https://github.com/lb9104/modifica-pdf/releases/latest):

| Sistema | File |
| --- | --- |
| Windows 10 e 11 a 64 bit | `windows-portatile.exe` (non si installa) oppure `windows-installa.exe` |
| Mac con Apple Silicon o Intel | `mac.dmg` |
| Linux a 64 bit | `linux.deb` (Debian, Ubuntu, Mint) oppure `linux.AppImage` |
| Android 8 o successivo | `android.apk` |
| iPhone e iPad | apri il sito in Safari, poi Condividi > Aggiungi alla schermata Home |

## Primo avvio

I programmi non sono firmati con un certificato a pagamento, quindi il sistema può chiedere conferma.

- **Windows**: Ulteriori informazioni > Esegui comunque.
- **Mac**: prova ad aprirlo una volta, poi Impostazioni di Sistema > Privacy e sicurezza > Apri comunque.
- **Linux**: per l'AppImage serve il permesso di esecuzione (`chmod +x`) e, su alcune distribuzioni, `libfuse2`. Su Ubuntu è più comodo il `.deb`.
- **Android**: consenti l'installazione da questa origine quando il telefono lo chiede.

## Pubblicare una nuova versione

1. Cambia il codice in `app/`.
2. Aumenta `version` in `package.json` e `package-lock.json` (`npm version minor --no-git-tag-version`).
3. Invia su `main`: GitHub compila e prova tutto, aggiorna il sito e crea la release.

L'app Android è firmata con la chiave nei secret `ANDROID_KEYSTORE` e `ANDROID_KEYSTORE_PASSWORD`. Senza la stessa chiave gli aggiornamenti non si installano sopra la versione precedente.

## Lavorarci in locale

```
npm install
npm start            # programma per computer
npm test             # prova automatica
npm run build        # file per il sistema in uso, in dist/
npm run test:web     # versione web, in dist-web/
npm run vendor && gradle -p android assembleDebug
```

| Cartella | Contenuto |
| --- | --- |
| `app/index.html` | interfaccia |
| `app/engine.js` | lettura e riscrittura dei PDF |
| `app/glyphs.js` | nomi dei glifi |
| `electron/` | finestra per Windows, Mac e Linux |
| `android/` | app Android |
| `web/` | icone e manifesto della versione web |
| `scripts/vendor.mjs` | copia librerie e caratteri in `app/vendor` |
| `test/` | prove automatiche |

Librerie incluse: pdf-lib (MIT), PDF.js (Apache 2.0), JSZip (MIT), caratteri Inter e Space Grotesk (OFL).
