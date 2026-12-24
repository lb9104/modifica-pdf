🇮🇹 Italiano · [🇬🇧 English](en/installation.md)

# Installazione e primo avvio

Scarica i file solo dalle [release di questo repository](https://github.com/lb9104/modifica-pdf/releases/latest). I programmi non sono firmati con un certificato a pagamento, quindi il sistema può chiedere conferma la prima volta.

## Browser

L'editor online richiede Chrome o Edge 125, Safari 18 (iPhone e iPad con iOS 18), Firefox ESR o versioni successive.

## Windows

Serve Windows 10 o 11 a 64 bit.

- `windows-portatile.exe`: doppio clic e si avvia, senza installare nulla.
- `windows-installa.exe`: installa per il solo utente e aggiunge "Apri con" ai PDF.

Se compare "PC protetto da Windows", scegli **Ulteriori informazioni**, poi **Esegui comunque**. Su un computer aziendale l'avvio può essere bloccato dalle regole dell'azienda: chiedi all'assistenza interna.

## Mac

Ci sono due file: `mac-apple-silicon.dmg` per i Mac con chip M1 o successivo, `mac-intel.dmg` per gli altri. Per sapere quale hai, apri il menu Apple e scegli **Informazioni su questo Mac**: se leggi "Chip" è Apple Silicon, se leggi "Processore" è Intel.

Apri il file e trascina il programma in Applicazioni. Prova ad aprirlo una volta, poi vai in **Impostazioni di Sistema > Privacy e sicurezza** e scegli **Apri comunque**.

## Linux

- Ubuntu, Debian e Mint: `sudo apt install ./Modifica-PDF-*-linux.deb`
- Altre distribuzioni: `chmod +x Modifica-PDF-*-linux.AppImage`, poi avvialo. Se non parte, installa il pacchetto `fuse3`.

## Android

Serve Android 8 o successivo, con **Android System WebView** aggiornato dal Play Store. Apri `android.apk` e consenti l'installazione da questa origine quando il telefono lo chiede.

## iPhone e iPad

Apri <https://lb9104.github.io/modifica-pdf/editor/> in Safari, poi **Condividi > Aggiungi alla schermata Home**.

## Aggiornare

I programmi non si aggiornano da soli. La versione in uso è scritta in piccolo in fondo alla pagina iniziale. Lì apri **Informazioni e licenze** e scegli **Cerca aggiornamenti**: il browser apre la pagina di download, dove confronti il numero di versione. Se ce n'è una nuova, scaricala e installala sopra la precedente. Il programma non si collega a internet, lo fa solo il browser. Il sito si aggiorna da solo alla riapertura.

L'editor online riceve subito ogni novità. I programmi e l'app Android escono meno spesso e ne raccolgono più d'una, quindi il loro numero di versione può essere più basso.
