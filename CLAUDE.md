# Modifica PDF: indicazioni per Claude

Editor di PDF in italiano e inglese, uguale su web, Windows, Mac, Linux e Android. Prima di iniziare leggi `docs/sviluppo.md`: struttura, comandi e pubblicazione sono lì.

## Regole decise

- Interfaccia e documentazione in italiano semplice **e** in inglese: ogni testo nuovo o cambiato va aggiornato nelle due lingue nella stessa pull request. Commenti, nomi interni e messaggi di commit solo in italiano. Il nome "Modifica PDF" non si traduce.
- Lingua iniziale: italiano se il dispositivo è in Italia (fuso orario `Europe/Rome`), inglese in ogni altro paese. Non si usa l'indirizzo IP, perché servirebbe un servizio esterno. Si cambia con la bandiera in alto a destra.
- Il repo è pubblico. Titolare e autore sono `lb9104`: nessun nome vero, nemmeno nei metadati dei file o dei commit. Negli esempi e nelle prove solo dati inventati.
- Mai mettere nel repo, nei log o nelle risposte chiavi, password o token. La firma Android sta solo nei secret di GitHub.
- I PDF non lasciano il dispositivo: niente richieste di rete, statistiche o servizi esterni.
- Niente aggiornamento automatico nei programmi: dovrebbero collegarsi alla rete. "Cerca aggiornamenti", in Informazioni e licenze, apre la pagina di download nel browser, con l'indirizzo fisso in `electron/main.js` e `MainActivity.java`.
- Licenza GPL 3. Ogni libreria nuova deve essere compatibile e va aggiunta a `scripts/licenze.mjs` e `NOTICE.md`.
- **Prima il web, poi i programmi:** ogni novità esce subito su sito ed editor online. Programmi per computer e app Android escono insieme, dopo qualche versione. Proponi tu la loro uscita dopo circa cinque versioni, o subito per un difetto serio o di sicurezza che li riguarda. Decide `lb9104`.
- Nessun framework: pagina HTML, JavaScript e librerie copiate da `scripts/vendor.mjs`.
- Aspetto da programma professionale. Ogni strumento sta in una di quattro categorie: Testo, Moduli, Pagine, Documento; mai da solo. In colonna a sinistra, con quelli di Testo sempre in vista; fino a 640 px in basso ci sono solo le categorie, che si aprono con un tocco. Ognuno ha il suo colore (`--a` e `--b` in `#tb`). Le opzioni dello strumento stanno in `#ctx`, sopra il documento, solo quando servono. Sfumature e colori non tolgono leggibilità: contrasto almeno 4,5. L'effetto vetro (`--glass`) solo sui riquadri sopra il documento, mai sulla barra in alto; un `backdrop-filter` taglia i menu fissi che contiene. Ogni novità va controllata anche a 390 px di larghezza.
- La pagina GitHub del repo fa da home page: README con link per scaricare, link all'editor online e struttura delle cartelle.

## Come si lavora

Il progetto si porta avanti da Claude Code. Quello che serve sapere sta nel repo: una decisione nuova che vale anche in futuro va scritta qui, non solo nella conversazione.

- Se una richiesta si può intendere in modi molto diversi, fai una domanda. Altrimenti scegli e di' cosa hai scelto.
- **Difetto:** riproducilo prima di correggerlo, con un PDF inventato, e aggiungi una prova automatica che senza la correzione fallisce. Se non riesci a riprodurlo, dillo.
- **Funzione nuova:** deve andare anche a 390 px di larghezza, sulle pagine ruotate e, se ha senso, sulle scansioni.
- Guarda le schermate e il PDF scaricato, non solo l'esito delle prove.
- Non cambiare parti che non c'entrano con la richiesta.
- Lavora su un ramo e apri una pull request. **Non unirla senza l'ok di `lb9104`**: unirla a `main` pubblica subito il sito.
- **Versione di prova:** ogni pull request, passate le prove del sito, si apre su `https://lb9104.github.io/modifica-pdf/test/` (editor in `/test/editor/`). Vale quella aggiornata per ultima; senza pull request aperte è una copia di `main`. Prima di chiedere l'ok manda l'indirizzo a `lb9104`. È pubblica, anche se nessun link ci porta. La prepara `scripts/test.mjs`, che dà nomi diversi a copia locale e lingua salvata: se ne aggiungi altri in un `localStorage` o in una cache, separali anche lì.
- Prima di unire, controlla quale autore finirà nel commit: il pulsante e l'API di GitHub usano l'email del profilo, che può essere quella personale. Se non è un indirizzo `noreply`, non unire e avvisa.
- Alla fine scrivi in italiano, in poche righe e senza gergo: cosa è cambiato, cosa hai provato, quali limiti restano.

Nelle sessioni cloud non c'è uno schermo:

```
npm ci && npx install-electron   # solo se manca node_modules
npm run test:web
xvfb-run -a npm test
```

Con `SHOT=percorso.png` davanti, le due prove salvano anche una schermata. Windows, Mac e l'app Android sul telefono virtuale si provano su GitHub, a ogni pull request.

## Punti delicati

- **Testi dell'interfaccia:** passano da `T()` o `plural()` con l'italiano come chiave, scritta per intero tra apici; la traduzione va in `app/inglese.js` o `site/inglese.js`. I messaggi che restano a schermo si passano come funzione (`note(() => T(...))`), così si riscrivono se cambia la lingua.
- **Il testo sostituito deve sparire dal file**, non solo dalla vista: `sweep()` in `engine.js` toglie gli oggetti rimasti orfani, `assertGone` lo verifica.
- **Il testo nuovo va scritto nel punto del flusso in cui stava il vecchio** (`inPlace`): scriverlo alla fine farebbe ricomparire testi coperti.
- **Testo nascosto sotto un'immagine:** `unseen` in `engine.js` lo riconosce, `adopt` in `ocr.js` lo collega a ciò che si vede. Dopo una modifica quella pagina viene salvata come immagine con il testo sopra.
- **Scritte presenti due volte:** `pair` in `engine.js` unisce le copie identiche (`twins`), che si modificano insieme. Se sopra o sotto una riga c'è altro (`doubtful`), aprendola `OCR.ghosts` la toglie e guarda se la pagina cambia: se resta uguale, `convert` tratta la pagina come quelle con il testo nascosto e vi porta le modifiche già fatte. Una velatura o una filigrana sopra il testo non deve farla diventare un'immagine.
- **Le modifiche partono sempre dal file originale**: `Engine.build` ricostruisce tutto a ogni passo, così annulla e ripeti sono esatti.
- **PDF.js:** non si includono il motore degli script dei PDF né i font Liberation. La versione è fissata; se la cambi, controlla i browser minimi in `docs/installazione.md`.
- **Barra in alto** (`#top`, e quella con la bandiera nella schermata iniziale su telefono): deve restare fissa, opaca e larga quanto lo schermo. Altrimenti iOS 26 la sfuma quando l'editor si apre dalla schermata Home, e qui non si può riprodurre.
- **Condividi** (`#share`): compare solo dove il sistema sa condividere un file, quindi non nei programmi per Windows e Linux. Non conta come scaricare, perché non si sa se l'altra app ha conservato il file. Su Android il file passa da `SharedFile`, leggibile solo dall'app scelta.
- **Stampa** (`#print`): il browser stampa le pagine disegnate come immagini in `#paper`, perché sul telefono non sa stampare un PDF; `unprint` le butta a ogni modifica. Safari apre la stampa solo subito dopo un tocco: se la preparazione è lunga si chiede di toccare di nuovo. Su Android il PDF passa da `Printed`.
- **Firma** (`#tsign`): si mette con il clic e non al primo contatto, altrimenti col dito non si potrebbe scorrere. Si salva sul dispositivo (`STORE`) solo con la spunta. Sul telefono le sue opzioni stanno su una riga: se diventano due, la pagina salta.
- **Peso dei programmi:** quasi tutto è Electron. Per l'AppImage si usa `zstd`: con `xz` pesa meno, ma per aprirsi impiega oltre 40 secondi. `scripts/alleggerisci.cjs` toglie da Windows solo `dxcompiler.dll`, che serve a WebGPU.
- **Campi disegnati** (`forms.js`): si riconoscono dalla pagina disegnata a 144 punti per pollice. Se cambi una soglia, prova anche un modulo scansionato e leggermente storto, un indice con i puntini e un foglio a quadretti.
- **Compila con i miei dati** (`#dmine`): `Forms.personal` dà un tipo solo ai campi dal nome chiaro. Nel dubbio nessuno: nascita, codice fiscale e dati di altre persone restano fuori. Nei programmi per computer è nascosto, perché Electron non ha il completamento automatico.
- **Tastiera del telefono:** copre la pagina senza rimpicciolirla. `lift()` porta in cima il campo aperto, prima di dargli il cursore; `checkKeyboard` lo prova anche per l'ultimo campo dell'ultima pagina. Con il tocco il riquadro sta sempre sotto il campo.
- Un aggiornamento del documento avviene mentre l'utente può già scrivere nel campo successivo: non chiudere i riquadri aperti (`ff` per i campi, `cur` per le righe) quando la pagina si ridisegna.

## Prima di pubblicare

1. `npm run test:web` e `npm test` devono passare. Per un difetto corretto aggiungi una prova che prima falliva.
2. Aggiorna `CHANGELOG.md` e `CHANGELOG.en.md`, `docs/guida.md` e `docs/en/guide.md` se cambia l'uso, e il numero di esempio in `.github/ISSUE_TEMPLATE/problema.yml` e `problem.yml`.
3. `npm version X.Y.Z --no-git-tag-version`, poi apri la pull request: GitHub compila e prova tutto. Se devono uscire anche i programmi, prima esegui `npm run programmi`. Nella pull request scrivi se escono o no.
4. Dopo l'ok, unendola a `main` il sito esce subito (`sito.yml`). Se `programmi` è uguale a `version`, GitHub ricompila anche i programmi e crea la release (`versioni.yml`). Se cambia il nome di un file da scaricare devono uscire anche i programmi, altrimenti il sito si ferma perché il link non esiste. Le modifiche ai soli file `.md` su `main` non avviano la compilazione e non richiedono una versione nuova.
5. Se la compilazione per Mac resta in coda e viene annullata, di solito mancano macchine libere su GitHub: rilanciala.

## Limiti noti

PDF con password non apribili; ogni riga è indipendente; calcoli automatici dei moduli non eseguiti; la firma digitale perde validità dopo una modifica.
