# Controllo di tutto, la nonna e la musica (11 dicembre 2026, tappa 32)

**Test: `node --test tests/` → 530 su 530 verdi** (nuovo `tests/music.test.mjs`).

Corretto:
- **La nonna sembrava non funzionare.** Se il cucciolo era malato (nel nido di prova basta saltare due giorni) la nonna diceva di no, ma
  il messaggio non si vedeva: ora è scritto sotto il pulsante. E quando tornava da solo non compariva niente: ora si apre
  "È tornato!" con le cartoline del viaggio, una volta per telefono (`s.lastNonna`, `nonnaBack` in `js/app.js`).
- **L'uscita serale da adulto** si decideva alle 18:00 precise: con fame o stanchezza la serata era persa. Ora può chiedere appena sta
  bene, entro le 22 (sempre una volta per sera, 30%).
- **Nido di prova**: un secondo uovo (dopo le nozze o l'addio) non si schiudeva mai, perché si è da soli (`s.solo`). Nuovo pulsante
  "Fallo crescere" (`skipAhead` in `js/features/life.js`): una tappa alla volta, dall'età adulta alla proposta.

Nuovo: la musica di sottofondo (`js/music.js`): tre brani originali (casa, cortile, notte) suonati con Web Audio, senza file. Nel Diario,
Opzioni: musica ed effetti accesi o spenti, con due volumi. Tace con l'app in tasca, con lo xilofono e durante la sfilata.

Come ho provato: nel browser circa 390 tocchi automatici su giochi, pulsanti, collezioni e negozio con il cucciolo sveglio, malato,
addormentato e dalla nonna (nessun errore, nessun rifiuto senza spiegazione); uscita, proposta, nozze e uovo nuovo sullo schermo;
una simulazione di vite intere (12 coppie): adolescente dopo 2-3 settimane, adulto dopo circa 2 mesi e mezzo, partner tra il 5° e
l'8° mese, nozze due settimane dopo. Non provato: l'ascolto con un iPhone vero, i giochi in due con due telefoni veri.

# Ruota della fortuna; ogni festa solo nei suoi giorni (4-5 dicembre 2026, tappa 31)

Nido arriva il 25 dicembre 2026: il calendario dell'Avvento (porticine dal 1° al 24) sarebbe già finito. La regola, chiesta
il 5 dicembre: ogni festa deve vedersi solo e soltanto nei suoi giorni. Quindi:
- le porticine si vedono solo dal 1° al 24 dicembre e dal 2027 (`ADVENT_FROM`, `adventOf` in `js/features/events.js`); il 25
  e il 26 c'è solo il regalo sotto l'albero (`giftOf`). Nel 2026 a Natale ci sono l'albero, il saluto ("È arrivato il Natale
  in casa: c'è l'albero sul davanzale!") e il regalo. (Il 5 dicembre per un'ora il calendario era stato tolto del tutto;
  poi rimesso così, perché nel gioco può restare se si vede solo nel suo periodo.)
- la scheda delle feste non mostra più "Le prossime feste";
- nei Ricordi delle feste ci sono solo i ricordi presi e, durante una festa, quello da conquistare (prima c'erano tutte le
  feste dell'anno con "???", anche quelle lontane o già passate prima che arrivasse Nido);
- nei Segreti la mimosa (8 marzo) e la spilla rossa (25 novembre), finché non trovate, compaiono solo nel loro giorno
  (`DATED`, `shownOn` in `js/features/secret.js`).
Al posto delle porticine, tutto l'anno, la ruota della fortuna (`js/features/wheel.js`, `js/ui/wheel.js`): un giro al giorno
a testa, premi e probabilità in `BALANCE.md`.

**Test: `node --test tests/` → 525 su 525 verdi** (nuovo `tests/wheel.test.mjs`; in `tests/events.test.mjs` il Natale 2026
senza porticine e l'Avvento 2027 solo dal 1° al 24; in `tests/secret.test.mjs` i segreti con una data). Versione `sw.js`: nido-d95316fdf286 (104 file).

Provato nel browser il 5 dicembre (nido di prova, tempo spostato con gli strumenti di prova):
- oggi (dicembre 2026): la scheda delle feste mostra solo Natale ("L'albero sul davanzale e, il 25 e il 26 dicembre, un
  regalo per ciascuno sotto l'albero."), senza porticine e senza "Le prossime feste"; nei Ricordi delle feste c'è solo
  Natale; nei Segreti 7 indizi su 9 e la riga "Altri segreti compaiono solo nei loro giorni.";
- 25 dicembre 2026: l'albero, il pacchetto sotto l'albero nella stanza e "Apri il regalo sotto l'albero": +15 zampette e il
  ricordo "Pallina di vetro";
- 3 dicembre 2027: le 24 porticine (1-3 da aprire, le altre più chiare); "Apri la porticina 1": +2 zampette e "un biscotto a
  forma di stella".

Provato nel browser (server del PC senza strumenti di prova, nido di prova, 375×812 e 375×667):
- con l'uovo il pulsante della ruota non c'è; nato il cucciolo c'è, con il pallino quando c'è un giro da fare;
- la ruota gira circa 4 secondi e si ferma sullo spicchio deciso dal server ("Hai vinto 3 zampette!", poi "Hai vinto 5
  zampette!"); le zampette in alto restano ferme finché la ruota non si ferma, poi arrivano;
- dopo il giro: "Il prossimo giro tra 1 h e 57 min" (fino a mezzanotte); con +1 giorno si gira di nuovo;
- feste: la scheda di Natale non ha le porticine e dice "L'albero sul davanzale e, il 25 e il 26 dicembre, un regalo per
  ciascuno sotto l'albero.".

Corretto nella prova: il numero delle zampette in alto cambiava appena si toccava "Gira" e svelava il premio (ora resta
fermo fino a ruota ferma, al massimo 8 secondi: `holdCoins` in `js/app.js`); sull'iPhone SE (667 px), con tutti gli otto
pulsanti a destra, l'ultimo finiva 13 px sotto la barra in basso (ora la colonna si stringe da 54 a 51 px tra un pulsante
e l'altro, solo quando serve: `js/ui/levels.js`); la freccia "ancora un giro" è disegnata e non più un carattere.

Non provati nel browser: l'abbraccio, il biscotto e "Ancora un giro" (controllati nei test), e il messaggio sul telefono
dell'altra persona quando gira (serve un secondo telefono nello stesso nido).

# Nido di prova (4 dicembre 2026)

Un codice in Diario > Opzioni > "Nido di prova" apre un nido a parte con tutto aperto, per provare senza toccare quello vero
(`server/core.js`: `provaWanted`, `makeProva`; `js/app.js`: `provaHtml`, `enterProva`, `leaveProva`). Il codice non è nei file:
il server ne conosce solo l'impronta.

**Test: `node --test tests/` → 517 su 517 verdi** (nuovo `tests/prova.test.mjs`). Versione `sw.js`: nido-f9e9ecce9dbf (102 file).

Provato nel browser (server del PC senza strumenti di prova, `NIDO_DEV=0`, schermo 375×812):
- un codice sbagliato dà "Questo codice di prova non va." e non crea nessun nido (sul server restano 2 nidi);
- quello giusto, anche scritto minuscolo e con uno spazio, apre il nido di prova: cucciolo "Provino" già nato, 5020 zampette,
  i 14 giochi tutti aperti (anche blackjack e burraco), la scritta "Nido di prova" in alto, gli strumenti di prova
  (+1 giorno funziona: fame, sporco e broncio arrivano come al solito);
- il nido normale non ha gli strumenti di prova;
- "Torna al nido vero" riporta al nido di prima (uovo, 20 zampette, senza scritta); "Vai al nido di prova" rientra senza codice
  e il nido di prova è come lo si era lasciato.

Corretto nella prova: la scritta in alto toccava la riga dell'età del cucciolo; ora sta 2 px più in alto ed è un po' più sottile.

Corretto dopo la pubblicazione: il telefono, a ogni apertura, dava il suo abbonamento alle notifiche anche al nido di prova, e
lì restava dopo "Torna al nido vero": potevano arrivare avvisi sul cucciolo di prova. Ora il nido di prova non tiene
abbonamenti e non manda notifiche (anche quelli salvati prima), e "Manda una prova" lì dice "Nel nido di prova le notifiche
sono spente." (errore 400, non 403/404, che il telefono prenderebbe per "nido perso"). Il nido vero continua a mandarle.
Solo server (`server/core.js`), quindi `sw.js` non cambia; test in `tests/prova.test.mjs`.

Note: nel nido di prova si è da soli; le cose da fare in due si provano nel nido vero. L'età del cucciolo si fa avanzare con
gli strumenti del tempo.

# Controllo prima della prova in due (4 dicembre 2026)

Ambito: tutto, prima che la coppia provi l'app dopo le tappe 29 e 30. Tre controlli in parallelo (carte, sicurezza,
livelli/tutorial/sincronizzazione) più occhi del cucciolo e fumetti nel browser. I dettagli dei controlli:
`design/review-livelli.md` (livelli e sincronizzazione) e i test `tests/review-*.test.mjs`.

**Test: `node --test tests/` → 513 su 513 verdi.** Versione `sw.js`: nido-3362bfea9b81 (102 file).

## Corretto

- **Occhi** (`js/app.js`): lo sguardo spostava gli occhi fino a 4 px e sul muso di alcune specie (il cane) sembravano storti.
  Ora al massimo 2 px in orizzontale e 1,4 in verticale.
- **Carte** (5): al blackjack, chi restava fermo 10 minuti veniva alzato dopo che l'altro aveva puntato e nessuno poteva più
  dare le carte (tavolo bloccato): ora `canDeal` lo permette e si legge "Ora al tavolo ci sei solo tu."; un `mode` strano
  dell'invito al burraco (`__proto__`) passava il controllo; i nomi in "Ti siedi con…" e nel racconto del burraco erano
  codificati due volte; un tavolo nuovo nella stessa sessione saltava il racconto del banco e il cartello dell'esito
  (`adoptTable`); nella schermata di fine del burraco un "no" ("Un'altra mano" con lui che dorme) non si vedeva. Più: le
  fiches sono finte, solo del tavolo (100 a testa, il banco ne ridà 100 se finiscono), senza zampette.
- **Sicurezza** (7): la strada laterale per creare nidi (`/create` sul Worker) saltava il limite dei nidi nuovi: chiusa; una
  sola iscrizione alle notifiche rotta fermava le notifiche di tutti: ora si toglie solo quella; valori finti mandati apposta
  (`__proto__`, `toString`) passavano in trucchi, cucina, passeggiate, regali e palestra: rifiutati; le note `.md` (con
  l'elenco dei segreti) erano pubbliche sul sito: escluse (`.assetsignore`); il server del PC (rete di casa) poteva servire file
  fuori dall'app: ora solo `index.html`, `sw.js`, il manifesto e le cartelle `css`, `js`, `icons`; un rid ripetuto vale solo
  per la stessa azione; nomi delle città al massimo 60 caratteri. Il server non prepara la diretta se nessuno è collegato.
- **Livelli** (3): toccare Casa o la macchina fotografica appena dopo uno sblocco, con il lucchetto vecchio, mandava in giro
  all'infinito; la festa del lago o del burraco diceva "Livello 5" invece di "Ce l'avete fatta!"; "si apre" al plurale.
- **Sincronizzazione** (5): il rev della risposta era quello di prima della diretta (un GET in più dopo ogni azione); un 200 con
  il corpo tagliato valeva `{}` (azione rifatta due volte): ora si riprova con lo stesso rid; la nuova versione dell'app si
  ricaricava dopo aver aperto la diretta (si perdevano "Mentre eri via" e il saluto) e mai dopo la prima installazione; un
  segreto ritrovato dava 25 punti ogni volta; carte-momento, storia e calendario non aspettavano il mini tutorial.
- **Fumetti**: nel blackjack le frasi lunghe del banco ("Zzz… il banco dorme…") vanno in una riga sopra i pulsanti; i fumetti
  vanno a capo e sopra il cucciolo c'è posto per due righe (prima la prima riga si tagliava, anche su schermi da 667 px).
  Nel burraco i fumetti vanno a capo e quelli della colonna destra si aprono verso sinistra (controllato nel codice).
- **Album** (trovato nella prova nel browser della tappa 29): le foto più in basso si caricavano tardi (il controllo guardava la finestra e non il foglio che scorre).

## Non corretto (note)

- Le cose "sigillate" viaggiano già sui due telefoni: la risposta del giorno dell'altro prima di rispondere, il biglietto di un
  regalo non aperto, il seme del nido e il mazzo del blackjack. Si vedono solo aprendo gli strumenti del browser: va bene per
  una coppia.
- Il blocco del recupero (troppi tentativi) lo può far scattare chiunque conosca il codice del nido.
- Il limite dei nidi nuovi conta per indirizzo IPv6 intero; la chiave va nell'indirizzo della diretta (EventSource); niente CSP.
- Telefono e server possono far cadere le cose a tempo a un minuto di distanza (stesso esito; il prossimo stato le riallinea).
- Suggerimento: `registration.update()` al ritorno nell'app, per un iPhone che non chiude mai l'app.

# Tappa 29: i sei punti rimasti dal giro di sistema (4 dicembre 2026)

Ambito: i punti 1–7 di "Non corretto" della tappa 26 qui sotto. Sistemati tutti tranne due casi piccoli (in fondo).

**Test: `node --test tests/` → 455 su 455 verdi a fine tappa 29** (10 nuovi in `tests/stage29.test.mjs`); dopo la
tappa 30 (blackjack e burraco) **488 su 488**.

## Come ho controllato

- Test: richieste ripetute (azioni, acquisti, ingresso), scadenza e tetto della memoria delle richieste, diretta con
  due telefoni sul Worker finto (chi agisce non riceve il proprio messaggio), `pulse`, nidi abbandonati (niente sveglie,
  ripartono alla prima visita), limite dei nidi nuovi, elenco del service worker confrontato con tutti gli `import`
  dell'app.
- Browser (server mio sulla porta 5189, due telefoni): risposta persa simulata su un acquisto e su un'azione (pagato una
  volta sola), diretta dell'altro che arriva, app ferma 5 minuti (diretta chiusa) con l'altro che agisce, avvio dalla
  copia salvata su `nido.localhost` (che per il service worker è "il sito vero"), avvio con il server spento, album.

## Fatto

1. **Azioni fatte una volta sola anche con la rete ballerina** (`server/core.js`, `js/app.js`, `worker.js`, `node.mjs`).
   Ogni azione e ogni ingresso nel nido porta un id. Se la risposta si perde, il telefono riprova da solo (dopo 0,6 e
   1,6 s) con lo stesso id e il server, che ricorda le ultime 16 richieste di ogni giocatore per 15 minuti, rimanda la
   stessa risposta senza rifarla. Se anche i tentativi falliscono e la si ripete a mano entro 2 minuti, riusa lo stesso
   id. Un ingresso ripetuto ridà lo stesso giocatore (prima il secondo tentativo trovava il nido già pieno e non si entrava
   più). La
   memoria delle richieste sta nei dati del server, non nello stato che viaggia. Verificato nel browser.
2. **Chi agisce riceve lo stato una volta sola**. Ogni pagina ha un suo id; la diretta salta i messaggi di chi ha fatto
   l'azione (circa 35 KB in meno per azione) e la risposta porta con sé l'evento, così chi agisce vede gli stessi
   effetti di prima. Ogni cambiamento dello stato fa salire un numero di versione (`rev`).
3. **Service worker "prima la copia salvata" sul sito vero** (`sw.js`, nuovo `tools/stamp.mjs`, `wrangler.toml`).
   L'app si apre subito anche con poco segnale: la pagina e i 97 file (stile, tutti i moduli, icone) arrivano dalla
   copia salvata. Ogni pubblicazione è una versione intera: `wrangler deploy` lancia da solo `node tools/stamp.mjs`
   (`[build]`), che scrive in `sw.js` l'elenco dei file e una versione che cambia quando cambia un file qualunque. Il
   telefono scarica tutta la versione nuova in background e la usa dal ritorno successivo (ricarica una volta): mai
   file vecchi e nuovi mescolati, e nessuno deve più cambiare la versione a mano. Sul PC (localhost) resta "prima la
   rete". Verificato: pagina e moduli dalla copia (0 byte dalla rete); con il server spento l'app si apre e dice
   "Senza connessione, riprovo…", poi si ricollega da sola.
4. **Collezioni → Famiglia leggera** (`js/ui/life.js`). I ritratti si disegnano quando la loro casella arriva in vista
   (con 160 px di anticipo, misurati dentro il foglio che scorre) e restano in memoria per le aperture dopo. Verificato:
   all'apertura 15 ritratti su 17, gli ultimi due scorrendo.
5. **Nidi nuovi con un limite e nidi abbandonati senza sveglie** (`server/core.js`, `worker.js`). Al massimo 5 nidi
   nuovi al giorno dalla stessa rete e 40 in tutto (nuovo Durable Object `GateDO`). L'indirizzo non si salva: solo
   un'impronta mescolata con un sale casuale che cambia ogni giorno. Se il contatore si rompe, i nidi si creano lo
   stesso. Un nido senza visite da 7 giorni (uovo) o da 30 giorni (cucciolo) non programma più sveglie né notifiche; alla
   prima visita riparte tutto.
6. **Presenza giusta anche con l'app ferma**. Con la diretta chiusa per riposo e l'app davanti agli occhi, ogni 90 s
   un controllo leggerissimo (`pulse`: chi c'è e il numero di versione, niente stato, niente salvataggio); solo se la
   versione è cambiata il telefono chiede lo stato. Si ferma 30 minuti dopo l'ultimo tocco. Verificato nel browser: con
   la diretta chiusa, l'azione dell'altro arriva senza toccare niente.
7. **Versione di `sw.js`**: ora la scrive `tools/stamp.mjs` a ogni pubblicazione (vedi 3).

## Cloudflare: note

- Il primo `wrangler deploy` aggiunge la classe `GateDO` (migrazione `v2` in `wrangler.toml`): lo fa da solo.
- Il `pulse` sveglia il nido per pochi millisecondi ogni 90 s, solo con l'app aperta e ferma, per al massimo mezz'ora:
  20 richieste per mezz'ora, niente salvataggi. I nidi abbandonati non costano più niente.
- Dopo una pubblicazione la prima apertura mostra ancora la versione di prima (scarica quella nuova in background); la
  nuova si vede dal ritorno successivo nell'app.

## Non corretto (e perché)

1. **Creare un nido con la risposta persa** può lasciare un secondo nido vuoto: nessuno lo apre, dopo 7 giorni smette
   di avere sveglie e non costa niente. Non vale un id anche lì.
2. **Tastiera di iPhone sopra i fogli**: da provare su un iPhone vero (in questo browser non si riproduce).

File toccati: `server/core.js`, `server/worker.js`, `server/node.mjs`, `js/app.js`, `js/ui/life.js`, `sw.js`,
`wrangler.toml`, nuovi `tools/stamp.mjs` e `tests/stage29.test.mjs`.

---

# Giro di sistema, tappa 26 (3 dicembre 2026)

Ambito: le tappe 22–25 (cortile, calendario, carte, storia, giochi insieme) e come si incastrano; la diretta (SSE)
che ora si chiude e si riapre; i costi su Cloudflare; i controlli sugli ingressi; l'avvio su iPhone.
Non toccati (li ha l'agente delle stagioni): `js/art.js`, `css/style.css`, `js/features/wardrobe.js`,
`js/features/seasons.js`, `js/ui/seasons.js`, `tests/seasons.test.mjs`.

**Test: `node --test tests/` → 413 su 413 verdi** (9 nuovi in `tests/stage26.test.mjs`).

## Come ho controllato

- Lettura di server (`core.js`, `worker.js`, `node.mjs`), `sim.js`, `archive.js`, `duty.js`, la parte di `app.js` che
  sincronizza (diretta, ciclo, visite) e le regole di cortile, calendario, carte, storia e giochi insieme.
- "Due telefoni" simulati (script nella scratchpad, non nel progetto): 6 nidi per 60–90 giorni con cortile, calendario,
  bustine, regali di carte, storia, torre e memory a turni (anche interrotti), nidi con un giocatore solo (salvataggi
  vecchi) e quattro fusi (Roma, New York, Kolkata, Auckland). A caso si prende la copia che viaggia verso il telefono
  (stato leggero, passato da JSON) e la si fa avanzare come il server fino allo stesso istante: **nessuna differenza**
  tra telefono e server, nessun NaN, nessun 500, zampette e dispensa mai negative.
- Browser (server mio sulla porta 5185, due telefoni = localhost e 127.0.0.1, 375×812): app nascosta e di nuovo visibile,
  salto di un'ora con la diretta aperta, chiusura della diretta dal server, avvisi delle visite, avvio.
- Documentazione di Cloudflare: ciclo di vita e costo dei Durable Object, flag di compatibilità.

## Trovato e corretto

1. **"Visto l'ultima volta" sbagliato con la diretta che si chiude e riapre** (`server/core.js` `Room.seen`,
   `server/worker.js`, `server/node.mjs`). `lastSeen` si aggiornava solo all'apertura della diretta. Dopo mezz'ora di
   gioco e una pausa di 4 minuti, la riapertura sembrava un ritorno dopo mezz'ora: "Mentre eri via" con cose già viste,
   il cucciolo che dice "Ciao!", e all'altro "ha aperto Nido". Ora la chiusura della diretta segna "visto fino a qui"
   (e lo salva). Verificato nel browser: un'ora di salto con l'app aperta, poi nascosta e riaperta: niente di tutto ciò.
2. **Avvisi delle visite ripetuti a ogni riapertura** (`js/app.js`, `greet`): "C'è una sfilata da votare", "Ha risposto
   alla domanda del giorno: tocca a te", "ospite leggendario"… tornano a ogni apertura della diretta, che ora succede
   spesso. Lo stesso testo non si ripete entro un'ora, a meno di un'assenza di almeno 20 minuti; i messaggi "una volta
   sola" (regalo del mattino, kit della cucina) hanno testi diversi e passano sempre. Verificato nel browser.
3. **iPhone: la diretta poteva restare aperta con l'app in background** (`js/app.js`). Si chiudeva con un timer di 15 s
   dopo `visibilitychange`, ma su iPhone il JavaScript di un'app in background si ferma dopo pochi secondi: il timer
   poteva non scattare mai e il nido restava sveglio (e pagato) per ore. Ora si chiude subito, dentro l'evento.
4. **Il ping teneva sveglio il nido fino a 20 s dopo l'ultimo telefono** (`server/worker.js`): l'intervallo si fermava
   solo al giro dopo. Ora si ferma appena se ne va l'ultimo (anche dopo un `kick`). Test.
5. **Rete di sicurezza lato server** (`server/core.js` `LIVE_MAX_MS`, `worker.js`, `node.mjs`, `app.js`): una diretta
   dura al massimo 10 minuti, poi il server la chiude con `{"reconnect":true}`. Il telefono in uso la riapre subito
   (senza mostrare "offline"); uno sospeso o senza rete no, e il nido va in letargo. Se il telefono non legge più, la
   chiusura non resta appesa: dopo 5 s la diretta si taglia. Test + verificato nel browser.
6. **Il nido si accorgeva tardi dei telefoni che chiudono** (`wrangler.toml`): con la data di compatibilità 2026-11-01
   `request.signal` non scatta mai (diventa normale solo dal 2026-11-17), quindi `worker.js` lo scopriva al ping
   successivo. Aggiunto `compatibility_flags = ["enable_request_signal"]`. Non provabile in locale: se `wrangler
   deploy` lo rifiutasse, basta togliere la riga (si torna al ping).
7. **Turni fissi con un pid finto spegnevano le notifiche** (`js/duty.js`). `setSchedule` accettava qualsiasi chiave
   che "esiste" in `s.players`, anche `__proto__` o `constructor` (sono di `Object.prototype`): quel finto giocatore
   diventava di turno, il controllo degli avvisi lanciava un errore e le notifiche non partivano più (riprova ogni 5
   minuti, per sempre). Ora contano solo i giocatori veri, anche nei salvataggi già rovinati. Test.
8. **Azioni e archivi con i nomi di `Object.prototype`** (`server/core.js`): `type: "__proto__"` dava 500,
   `type: "constructor"` eseguiva `Object(stato)` e rimandava (e trasmetteva a tutti e due) lo stato intero, non quello
   leggero. Stessa cosa per `archive?key=…`. Ora "azione sconosciuta" / 404. Test.
9. **Corpo delle richieste senza limite e letto prima del controllo del token** (`server/worker.js`): `req.json()`
   leggeva tutto (Cloudflare accetta fino a 100 MB) e un JSON enorme poteva far cadere il Durable Object (128 MB).
   Ora si legge a pezzi, al massimo 64 KB (oltre: 413); un corpo che non è un oggetto JSON vale `{}` (prima `null` faceva
   cadere la creazione del nido con la pagina di errore di Cloudflare; lo stesso in `node.mjs`). Test.
10. **"Senza connessione, riprovo…" sopra la schermata di benvenuto** (`js/app.js`): visto nel browser con un nido che
    non c'è più. `refreshNow` trattava il 404 come "offline" (invece `connect` tornava al benvenuto). Ora fanno la stessa
    cosa e il benvenuto nasconde l'avviso.
11. **Fusi che cambiano ora alla mezz'ora** (`js/sim.js`): lo scarto dal fuso si teneva in memoria per ogni ora UTC; a
    Terranova (cambio alle 5:30 UTC) e Lord Howe l'ora locale restava sbagliata di 30–60 minuti fino all'ora dopo
    (test: le 3:01 lette come 2:01). Ora a quarti d'ora. Per l'Italia non cambiava niente.
12. **`node.mjs`: `kick`** chiudeva la risposta ma lasciava girare il ping di quel telefono (un `write` dopo `end` può dare
    un errore non gestito nel server del PC). Ora passa dalla stessa chiusura delle altre. Provato con un rientro da
    chiave di recupero: il vecchio telefono riceve `kicked`, il server resta su dopo il ping.
13. **Avvio su iPhone** (`index.html`): i moduli si scoprono a strati (app.js → art.js → creature → kit…), un giro di
    rete per strato: 7 giri in fila. Con 32 `modulepreload` (primo strato, cucina, catena delle creature) sono 3. Il
    foglio dei caratteri di Google bloccava la prima schermata (e non passa dal service worker): ora non blocca
    (`media=print` + `onload`, c'era già `display=swap`). Un test controlla che ogni preload esista e sia ancora usato.

## Cloudflare: note

- I conti: il piano gratuito dà 13.000 GB-s al giorno, cioè circa **28 ore di un Durable Object sveglio** (128 MB). Si
  paga per oggetto, non per connessione: due telefoni collegati insieme costano come uno. Arrivare al 90% vuol dire che
  una diretta è rimasta aperta quasi tutto il giorno (bastava un iPhone in background o una scheda dimenticata).
- Cosa tiene sveglio (e fa pagare) un Durable Object: una richiesta in corso (ogni diretta SSE aperta), un
  `setTimeout`/`setInterval` in programma, un `fetch` in corso. Senza niente di questo va in letargo dopo 10 s e non costa.
- Dopo questo giro la diretta si chiude subito con l'app nascosta, dopo 4 minuti senza tocchi e comunque dopo 10 minuti
  (dal server); il server se ne accorge subito e spegne il ping. Il resto costa pochi secondi al giorno e l'ho lasciato:
  sveglie degli avvisi (al massimo ogni 6 ore, 15–20 minuti mentre un avviso aspetta), meteo ogni 45 minuti se c'è una
  città, un salvataggio per azione e per apertura/chiusura della diretta.
- Flussi controllati con la diretta che si chiude: inviti di "Giochiamo insieme" (scadono in 3 minuti, meno dei 4 di
  inattività di chi invita; chi riapre trova l'invito dallo stato, non serve l'evento), turni (ognuno tocca a ogni sua
  mossa; una partita ferma finisce da sola in 3 minuti), regali di carte e premi della storia (arrivano con lo stato e
  si vedono dopo, più la notifica push), presenza (ora esatta: chi nasconde l'app sparisce subito per l'altro).
- **WebSocket Hibernation (non fatto, come chiesto).** Con i WebSocket "ibernabili" il Durable Object esce dalla memoria
  mentre le connessioni restano aperte e si paga solo il tempo per gestire i messaggi: la diretta potrebbe restare
  sempre aperta (presenza sempre vera, niente chiusure dopo 4 minuti né riaperture) a costo quasi zero. Servirebbe:
  `ctx.acceptWebSocket` e `webSocketMessage`/`webSocketClose` nel DO, il pid di ogni telefono in `serializeAttachment`
  (dopo il letargo `this.clients` non c'è più), niente `setInterval` (il ping lo fa il runtime con
  `setWebSocketAutoResponse`) e sul telefono un WebSocket con riconnessione al posto di `EventSource`. Vale la pena se
  volete la presenza esatta o giochi più in tempo reale; per l'uso di oggi le chiusure bastano.

## Prestazioni (numeri)

- Avvio: 87 moduli, 2,0 MB (circa 600 KB compressi). Prima 7 giri di rete in fila, ora 3. In locale DOMContentLoaded
  180 ms.
- Stato che viaggia: 33–41 KB per messaggio (diario 10 KB, carte 8,5 di cui 6 il loro registro, prime volte 4,
  calendario 3,7, cucciolo 3). Lo stato intero resta sotto i ~250 KB: tutte le liste hanno un tetto (diario 200,
  risposte 200, foto 60, scaffale dei regali 60, registro delle carte 40, feste recenti del calendario 6…).
- `S.advance`: 24 µs per minuto simulato (72 ore in 105–127 ms qui; i tick più cari: calendario, storia, domanda del
  giorno, carattere, vita, feste, 10–18 ms ogni 72 ore). Il telefono avanza solo dallo stato ricevuto: trascurabile.
- Fogli (desktop): Diario 2–22 ms. Il più pesante è Collezioni → Famiglia (1.282 nodi, 136 KB di SVG dei ritratti); il
  raccoglitore delle carte è leggero (146 nodi, disegni a richiesta).
- Fotogrammi: non misurabili in questo giro (riquadro del browser nascosto, niente `requestAnimationFrame`); il ciclo
  non è cambiato dalla tappa 21.

## Non corretto (e perché)

1. **Azioni ripetute con rete ballerina**: se la risposta si perde il telefono dice "Controlla la connessione" anche se
   l'azione è fatta; ripetendola si fa due volte (es. comprare al mercatino). Servirebbe un id per richiesta su tutte le
   azioni: non da giro di sistema. Le mosse di torre e memory sono già protette (`n`, `k`).
2. **Chi agisce riceve lo stato due volte** (risposta + diretta): circa 35 KB in più per azione. Messaggi diversi per
   telefono complicano il raggruppamento della diretta: rimandato.
3. **Service worker "prima la rete"**: con segnale debole l'avvio aspetta la rete per ogni modulo. "Prima la cache" va
   fatto con versioni intere (tutti i moduli insieme) per non mescolare file vecchi e nuovi: da progettare.
4. **Collezioni → Famiglia** disegna tutti i ritratti insieme: andrebbero a richiesta, ma i disegni sono in `art.js`.
5. **Nidi creati senza limite** (chiunque può chiamare `POST /api/nests`): servirebbe un contatore globale. Un nido
   abbandonato costa una sveglia ogni 6 ore.
6. Con l'app aperta ma ferma da 4 minuti la presenza dell'altro resta quella dell'ultimo aggiornamento (la propria
   diretta è chiusa): si sistema al primo tocco.
7. `sw.js` resta `nido-v36`: con "prima la rete" i file nuovi arrivano comunque. Lo scatto di versione conviene farlo
   insieme a quello dell'agente delle stagioni (che tocca `art.js` e `style.css`, nella lista dei file salvati).

## Per l'agente delle stagioni (file suoi, non toccati)

- `tests/seasons.test.mjs`, "passando dal server: il meteo vero si ricorda…", è instabile: se `refreshWeather` e
  l'azione dopo cadono nello stesso millisecondo, `S.advance` non fa nessun tick e `s.seasons` resta vuoto (riprodotto
  fermando l'orologio; nella suite intera è fallito una volta su tre). Basta far passare un minuto
  (`room.data.devOffset += S.MIN`) prima dell'azione.
- Il 28 novembre `seasons.js` aveva un `onVisit` (l'invito a scegliere la città) che faceva fallire
  `tests/bond.test.mjs` e sarebbe tornato a ogni riapertura della diretta; oggi l'invito è in `js/ui/seasons.js`, una
  volta per telefono: va bene così.
- `fakeAt` usa `nestSalt` (giocatori e date d'ingresso): il tempo finto cambia quando entra il secondo giocatore.

File toccati: `server/core.js`, `server/worker.js`, `server/node.mjs`, `js/app.js`, `js/duty.js`, `js/sim.js`,
`index.html`, `wrangler.toml`, nuovo `tests/stage26.test.mjs`. Registro del lavoro in
`design/stage26-system-progress.md`. Il nido di prova `6CUQAV` (e `server/data/nests.json`) è rimasto; il mio server
sulla 5185 è fermato alla fine.

---

# QA di Nido: rapporto (27 novembre 2026)

Ambito: salvataggi vecchi, coerenza tra i due telefoni, iPhone/Safari, prestazioni della stanza, testi.
I file in lavorazione da altri agenti (collection, cards, guide, art.js, ui/index, features/index, BALANCE.md) non sono stati toccati.

**Test: `node --test tests/` → 320 su 320 verdi** (5 test nuovi in `tests/robustness.test.mjs`).

## Come ho controllato

- **Fuzz sui salvataggi vecchi** (script nella scratchpad, non nel progetto): uno stato "delle prime tappe" (solo i campi di
  `newGame` + `hatch` di base, senza `s.life`, `s.mind`, `s.garden`, `s.events`, `pet.xp`, ingredienti in dispensa…),
  6 varianti × 6 specie, salti di 1/7/30/100 ore e di 14 giorni, ogni azione (core + tutti i moduli) con argomenti
  vuoti, stringa, null e spazzatura, per entrambi i giocatori, attraverso `handleRoom` come il server vero.
  **Nessuna eccezione e nessun 500**: le regole dei moduli creano lo stato pigramente e validano bene.
- **"Scimmia"**: 60 giorni simulati, 6 sessioni al giorno, argomenti plausibili presi dai cataloghi (mete, trucchi, semi,
  ricette, attrezzi, prodotti…), passeggiate, morte e uovo nuovo, più `slimState` + `S.advance` lato telefono.
  Nessun errore su 10 semi diversi.
- **Browser** (server mio sulla porta 5185, viewport mobile 375×812): due telefoni (localhost e 127.0.0.1 come due
  origini), stato "vecchio" simulato togliendo i campi nuovi dalla copia del telefono, poi aperti tutti i fogli
  (Cibo, Casa, Gioca e ogni gioco, Diario con tutte le schede e tutte le 16 tessere Collezioni, "Tutte le funzioni",
  Negozio con tutti gli 8 reparti). **Nessun errore in console.**

## Trovato e corretto

1. **Un errore in un `tick` di un modulo bloccava il nido intero** (`js/sim.js`). `S.advance` chiamava i tick dei
   moduli, i cancelli dell'età adulta e i gestori delle uscite senza protezione: un solo `throw` (es. un campo
   inatteso in un salvataggio vecchio) e ogni richiesta (vista, azioni, avvisi) falliva con 500, per sempre, su server
   e telefoni. Ora ogni gancio è in `try/catch` (errore in console al massimo una volta al minuto), il tempo va avanti
   lo stesso e un'uscita con il gestore rotto finisce comunque all'ora prevista. Test: due test nuovi.
2. **Il ciclo dei fotogrammi si fermava al primo errore** (`js/app.js`, `frame`). Se `S.advance` o un disegno
   lanciava un'eccezione, `requestAnimationFrame` non veniva più chiesto: stanza congelata finché non si riapre l'app.
   Ora il fotogramma successivo si chiede per primo e il corpo è in `try/catch`. Verificato nel browser: con uno stato
   rotto un solo errore in console, il ciclo continua e il cucciolo riprende a camminare appena lo stato torna buono.
3. **Worker: se il controllo degli avvisi falliva, la sveglia del nido si spegneva** (`server/worker.js`,
   `runAlerts`). Un'eccezione in meteo/avvisi/consegna saltava `save()` e `setAlarm()`: niente più notifiche e
   stato non salvato. Ora come in `node.mjs`: si salva sempre e si riprova tra 5 minuti. Test nuovo.
4. **iPhone: la diretta (SSE) poteva restare "aperta ma muta" dopo il background** (`js/app.js`,
   `visibilitychange`). Si riapriva solo se `readyState === CLOSED`. Ora si riapre anche se l'app è stata nascosta
   più di 20 secondi. Verificato nel browser (nascosta 0,5 s: nessuna riapertura; 21 s: una riapertura).
5. **iPhone: i suoni dopo una risposta del server potevano restare muti** (`js/app.js`). L'`AudioContext` si
   creava al primo suono, spesso fuori da un tocco (evento SSE, dopo un `await act`), e iOS lo lascia sospeso; dopo
   il background diventa "interrupted". Ora a ogni tocco (`touchend`/`click`, solo se non è già attivo) si risveglia
   con un buffer muto. Verificato nel browser: dopo un tocco il contesto è `running`.
6. **Orto: semi di stagione con il mese del server (UTC)** (`js/features/garden.js`, `seedsOnSale`). Negozio, armadio
   e trucco usano il mese della coppia (`S.dateKey(t, s.tz)`), l'orto usava `new Date(t).getMonth()`: la notte del
   primo del mese telefono e server non erano d'accordo ("non è di stagione"). Allineato. Test nuovo.
   Stessa cosa per il mese salvato nelle foto (`js/features/photos.js`, solo estetica).
7. **Nidi salvati senza fuso orario** (`server/core.js`, costruttore di `Room`): con `s.tz` vuoto la simulazione
   segue l'ora del server (UTC su Cloudflare), quindi nanna e risveglio sfasati di 1–2 ore. Ora un nido senza fuso
   prende `Europe/Rome` (lo stesso ripiego di `validTz`). Test nuovo.
8. **Testi**
   - Avviso dell'altro: "Bea gli ha dato mela" → "gli ha dato **la** mela"; per gli ingredienti del mercatino diceva
     "ha comprato  al mercatino" (nome vuoto) → "ha comprato la farina al mercatino" (`js/app.js`, `partnerDid`).
     Verificato nel browser con due telefoni.
   - Giocatori al maschile, ora neutri: "Sei connesso?" → "Controlla la connessione."; "Sicuro? Tocca di nuovo/ancora"
     → "Confermi? …" (app.js ×3, ui/photos.js); "è andato a riprenderlo dalla nonna" → "l'ha ripreso dalla nonna";
     nel diario "l'è andato a prendere Bea" → "(l'ha riportato a casa Bea)" (sim.js); "Grrr! Pronto?" → "Grrr! Ci sei?"
     (tug.js); "Pronti? Si comincia!" → "Tre, due, uno… si comincia!" (gym.js); "Bravi, siete una squadra" →
     "Siete proprio una squadra" (ui/duo.js); "Bravi tutti e tre" → "Che squadra, tutti e tre" (ui/events.js);
     "se siete stati qui tutti e due" → "se ci siete tutti e due" (ui/rare.js).
   - Nessun altro refuso evidente (cercati: perchè, pò, qual'è, un'altro, doppi spazi, accordi un/una).

File toccati: `js/sim.js`, `js/app.js`, `js/features/garden.js`, `js/features/photos.js`, `js/features/tug.js`,
`js/features/gym.js`, `js/ui/duo.js`, `js/ui/events.js`, `js/ui/photos.js`, `js/ui/rare.js`, `server/core.js`,
`server/worker.js`, nuovo `tests/robustness.test.mjs`. `sw.js` non l'ho cambiato (la rete viene prima, gli
aggiornamenti arrivano comunque): se preferite il solito scatto di versione, `nido-v30` → `nido-v31`.

## Prestazioni (misurate nel browser)

- Costo JS di un fotogramma della stanza (desktop): mediana 0,3–0,7 ms, massimo ~2 ms, con tutte le specie epiche e
  rarissime. Su iPhone stimerei 2–4 volte tanto: ampio margine.
- Ridisegni: `petG` si ricostruisce solo quando cambia la chiave (1 volta in 5 s da fermo); per fotogramma cambiano solo
  attributi (`transform`, sguardo). Nodi DOM: ~370 in tutto, 75–147 nel cucciolo (Volt il più pesante, 16 animazioni CSS).
- Effetti dei gradini (`tier-*`): solo `transform`/`opacity`, nessun filtro, e c'è il blocco `prefers-reduced-motion`. Bene.
- `S.advance`: ~15–20 µs per minuto simulato; 72 ore in ~60 ms (server) — anche un telefono riaperto dopo giorni regge.

## Non corretto (e perché), in ordine di impatto

1. **Il ciclo gira a 60 fps sempre, anche con la stanza ferma** (batteria). Il `transform` del cucciolo si riscrive a
   ogni fotogramma, quindi l'SVG si ridipinge sempre. Rimedio possibile: saltare i fotogrammi quando niente si muove o
   scendere a ~20 fps da fermo. Tocca tanti moduli (`frame` dei giochi): da fare con calma, non in un passaggio di QA.
2. **Foglio con tastiera su iPhone**: `.sheet` è `position: fixed` in basso; con i campi di testo (nomignolo,
   bigliettini, risposta del giorno) iOS può coprire il campo o far saltare la pagina. Da provare su un iPhone vero; se
   succede, usare `visualViewport` per alzare il pannello.
3. **Worker: le azioni "a raffica" con patch leggera non salvano** (`tug.pull`, `xylo.notes`, `gym.progress`): restano
   in memoria finché arriva un'azione normale. Rischio basso (la partita finisce sempre con un'azione che salva).
4. **Ordine degli aggiornamenti**: la risposta di un'azione e la diretta viaggiano su connessioni diverse; uno stato
   più vecchio può arrivare dopo uno più nuovo e mostrare per un attimo un valore vecchio (si corregge alla diretta
   successiva, entro ~250 ms). Rimedio: ignorare uno stato completo con `state.t` minore dell'ultimo ricevuto.
5. **Stanza disegnata con l'ora del telefono**, la simulazione con `s.tz`: il cielo, il bagliore di Stellino, i
   rintocchi di Tic e l'ululato di Lupetto usano l'ora locale del telefono. Uguale finché il telefono è in Italia.
6. **Due avvisi in basso si sovrappongono** all'apertura ("+5 zampette…" e "Una carta nuova per voi"): il secondo è
   delle carte (`js/ui/cards.js`, in lavorazione da un altro agente). Conviene metterli in coda.
7. **Diario delle sessioni in coppia attribuito al primo giocatore** (`by: ids[0]` in gym.js e tug.js): "Mentre eri via"
   nasconde le righe con il proprio id, quindi uno dei due non vede la riga della sfida fatta insieme. Piccolo.
8. **Offline**: se manca un modulo nella cache, il service worker risponde con `index.html` (errore di tipo MIME
   invece di "offline"). Solo senza rete e alla prima apertura di una versione nuova.

## Note sull'ambiente di prova

- Nel riquadro del browser di Claude la registrazione del service worker fallisce ("unknown error when fetching the
  script"): è un limite del riquadro, `sw.js` risponde 200 con il tipo giusto.
- Ho usato il nido di prova `Q3EF6C` (Ale e Bea) in `app/server/data`; il mio server sulla 5185 è fermato alla fine.
  La cartella `server/data` non l'ho cancellata.
