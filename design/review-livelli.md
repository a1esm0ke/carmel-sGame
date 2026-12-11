# Review: livelli, tutorial, sincronizzazione del telefono (4 dicembre 2026)

Ambito: livelli e sblocchi (tappa 27: `js/features/levels.js`, `js/ui/levels.js`), mini tutorial (tappa 28:
`js/ui/tutorial.js`), lato telefono della tappa 29 (`js/app.js`: postOnce/act con rid, SID, knownRev, pulse, openEvents,
service worker; `sw.js`; `tools/stamp.mjs`) e una simulazione lunga con telefoni e server. Già noti e non ripetuti qui:
i punti di QA-REPORT (tappe 26 e 29).

**Test: `node --test tests/` → 513 test, 508 verdi, 0 rossi, 5 "todo"** (i todo sono i bachi R1–R5 nei file che questa
review non poteva toccare: passano quando si applicano le patch qui sotto, verificato; poi si toglie `todo`).

## Come ho controllato

- Lettura riga per riga di `levels.js` (regole e interfaccia), `tutorial.js`, `guide.js`, `core.js`, `node.mjs`, `worker.js`,
  la parte di `app.js` che sincronizza, `sw.js`, `stamp.mjs`, `blackjack.js`, `burraco.js` e dei punti d'ingresso delle funzioni.
- **Simulazione lunga** (scratchpad, `rv-longrun.mjs`): per ogni seme 8 nidi (6 nuovi in 6 fusi, uno con un giocatore solo,
  uno "di prima" giocato 12 giorni senza livelli e poi letto dal server, uno migrato prima della tappa 30 senza blackjack e
  burraco in `s.levels.open`), 60, 75 e 90 giorni: **~285.000 azioni** passate da `handleRoom` con rid e sid come i telefoni.
  Ogni messaggio va ai due telefoni passando da JSON (la risposta a chi agisce; all'altro lo stato intero o la patch leggera
  delle azioni "quiet"). Controlli: telefono e server avanzati con `S.advance` fino allo stesso istante (1.239–1.883 controlli
  esatti per seme, **nessuna differenza**); patch = esattamente il modulo del server; niente NaN, zampette, dispensa, contatori,
  fiches, semi mai negativi; nessuna eccezione; livelli mai richiusi né spostati; il server rifiuta **esattamente** quello che
  `lockOf` dice chiuso (676 rifiuti, tutti con "si apre al livello N del nido"); feste di sblocco una volta per telefono, mai
  per quello che c'era già; blackjack lasciato a metà (574 casi: mano chiusa dal banco dopo 3 minuti, tavolo chiuso dopo 10);
  burraco lasciato fermo (310 casi: inviti scaduti in 5 minuti, partite chiuse dopo 3 giorni); logica pura del tutorial a ogni
  sessione. **Risultato: nessun problema.** Curva (coppie): livello 2 entro 3 giorni, 5 in 4–9 giorni, 9 in 16–27 giorni; con un giocatore solo circa il doppio.
- I bachi nei file di altri: uno script per ciascuno (scratchpad, `rv-*.mjs`) che fallisce sull'app di adesso e passa sulla
  copia con le patch (`rv-apply.mjs` copia l'app in `rv-patched/app` e applica `rv-patches.mjs`; lì la suite intera è verde).
  Gli stessi casi sono i test todo R1–R5 in `tests/review-sync.test.mjs`.
- Niente server su una porta, niente browser.

## Trovato e corretto (file di questa review)

| # | Gravità | Dove | Cosa | Stato |
|---|---|---|---|---|
| L1 | Media (raro) | `js/ui/levels.js:388` | Ricorsione infinita toccando Casa o la macchina fotografica con il lucchetto "vecchio" | CONFIRMED, corretto |
| L2 | Bassa | `js/ui/levels.js:238` | Festa del lago o del burraco: "Livello 5 del nido" invece di "Ce l'avete fatta!" | CONFIRMED, corretto |
| L3 | Bassa | `js/ui/levels.js:153` | Foglio del lucchetto: "Le sfilate … E poi: si apre …" | CONFIRMED, corretto |

**L1.** I lucchetti dei pulsanti della stanza si aggiornano ogni mezzo secondo (`frame`). Se lo stato apre una funzione (lo
stato intero dell'altro telefono, un livello appena salito) e si tocca il pulsante prima dell'aggiornamento, il click
catturato da `levels.js` apriva il foglio del lucchetto; `lockSheet` la trovava aperta e chiamava `openUnlocked`, che per
**Casa** (`guideOpen('home')` → `clickEl(#homeBtn)`) e per la **foto** (`.ph-cam`.click()) clicca lo stesso pulsante, ancora
con il lucchetto vecchio: di nuovo il foglio, all'infinito, finché la pila delle chiamate si riempie (con un `sfx.tap` a ogni
giro: migliaia di bip in un colpo), e non si apre niente. Ora il click si ferma solo se la funzione è **ancora** chiusa;
altrimenti si aggiornano subito i lucchetti e il tocco va al pulsante. Test: "un lucchetto vecchio su un pulsante…" (prima
25 riaperture, il tetto del test; ora 0).

**L2.** La scritta "Ce l'avete fatta!" (aperta da una cosa propedeutica, non dal livello) voleva che *tutte* le altre
funzioni dello stesso livello fossero già aperte, comprese quelle con le loro cose propedeutiche: al livello 5 il lago
(3 passeggiate) aperto con il burraco ancora chiuso (manca una mano a blackjack), o il contrario, diceva "Livello 5 del nido".
Ora contano solo le funzioni dello stesso livello senza cose propedeutiche (`partyTag`, esportata). Test: "festa: «Ce l'avete
fatta!»…".

**L3.** "E poi: si apre dopo il primo trucco…" per le sfilate (plurale): ora usa il verbo della funzione. Test: "foglio del
lucchetto…".

File toccati: `js/ui/levels.js`, `tests/levels.test.mjs` (+3 test), nuovo `tests/review-sync.test.mjs` (3 test + 5 todo).
I 3 test nuovi di `levels.test.mjs` falliscono sul codice di prima (provato sulla copia).

## Trovato nei file di altri: patch esatte (testo vecchio → nuovo)

Tutte applicate e provate insieme su una copia dell'app: script `rv-*.mjs` da rossi a verdi, suite intera verde, todo R1–R5
che passano. Il testo è a fine riga LF (come i file adesso).

### R1 — Bassa — il rev nella risposta di un'azione è quello di prima della diretta (`server/worker.js:208`, `server/node.mjs:193`)
`handleRoom` costruisce la risposta con `room.view()`; dopo, `broadcast()` (o la patch leggera) fa `room.bump()`. Il telefono
che ha agito tiene `knownRev` = rev della risposta, la diretta non gli rimanda la sua azione (sid): con la diretta chiusa per
riposo il primo `pulse` vede un rev "nuovo" e rifà il GET dello stato intero (~35 KB e un risveglio del Durable Object) per
la sua stessa azione, una volta per pausa. Nella simulazione: 100% delle azioni. Prova: `rv-rev.mjs` (NestDO vero: rev della
risposta 0, del pulse 1), todo R1.

`server/worker.js`
```js
// vecchio
    return json(out.status, out.body);
  }
// nuovo
    // il rev della risposta: quello DOPO la novità appena mandata alla diretta (handleRoom l'ha letto prima del bump). Senza,
    // chi ha agito, con la diretta chiusa per riposo, al primo "pulse" vedeva un rev nuovo (la sua azione) e rifaceva il GET.
    if (out.event && out.body && typeof out.body.rev === 'number') out.body.rev = this.room.rev;
    return json(out.status, out.body);
  }
```
`server/node.mjs` (la risposta parte dopo la diretta)
```js
// vecchio
  send(res, out.status, out.body);
  if (out.save) scheduleSave();
// nuovo
  if (out.save) scheduleSave();
```
```js
// vecchio
    if (!out.quiet || (out.event.result && out.event.result.justReady)) runAlerts(n, n.room.eventAlerts(out.event, presenceOf(n)));
  }
}
// nuovo
    if (!out.quiet || (out.event.result && out.event.result.justReady)) runAlerts(n, n.room.eventAlerts(out.event, presenceOf(n)));
  }
  // la risposta dopo la diretta, con il rev di adesso (vedi worker.js): chi ha agito non rifà il GET al primo "pulse"
  if (out.event && out.body && typeof out.body.rev === 'number') out.body.rev = n.room.rev;
  send(res, out.status, out.body);
}
```

### R2 — Media-bassa — un 200 con il corpo tagliato vale `{}` (`js/app.js:43`, `api`)
`r.json().catch(() => ({}))`: se la rete cade mentre arriva il corpo (iPhone che va in sfondo, segnale debole) il server ha
**già fatto** l'azione ma `api()` ritorna `{}`: niente errore, niente nuovo tentativo con lo stesso rid, niente `unsure`.
`act()` ritorna `undefined` e il telefono non mostra niente; chi tocca di nuovo manda un rid nuovo e l'azione si fa due volte
(il buco che la tappa 29 voleva chiudere). Prova: `rv-truncated.mjs` (api/postOnce/act veri presi da app.js, Room vera: due
mele e 6 zampette per una compera; con la patch una sola, il risultato arriva dal secondo tentativo), todo R2.
```js
// vecchio
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw
// nuovo
  let j;
  try { j = await r.json(); } catch {
    // il corpo non è arrivato intero (la rete è caduta a metà): con un 200 l'azione può essere già fatta sul server, quindi vale
    // come "nessuna risposta" (status 0): postOnce riprova con lo stesso rid e il server rimanda il risultato di allora
    if (r.ok) throw Object.assign(new Error('Non riesco a raggiungere il nido. Controlla la connessione.'), { status: 0 });
    j = {};
  }
  if (!r.ok) throw
```

### R3 — Bassa — il ricaricamento del service worker arriva dopo la diretta (`js/app.js:1941` e `:2035`)
Il ricaricamento è un secondo ascoltatore di `visibilitychange`, registrato dopo quello principale: al ritorno nell'app il
principale apre la diretta (la visita sul server: bonus del giorno, "Mentre eri via", saluto, "ha aperto Nido" all'altro) e
chiede lo stato, **poi** la pagina si ricarica e la pagina nuova trova `prevSeen` = adesso: "Mentre eri via" e il saluto si
perdono a ogni pubblicazione. In più, alla prima apertura in assoluto `hadSW` è `false` e resta così: una versione pubblicata
dopo nella stessa sessione (su iPhone l'app resta in memoria per giorni) non ricarica mai. Prova: `rv-swreload.mjs` (i due
ascoltatori veri presi da app.js: `openEvents -> refreshNow -> reload`, e "non ricarica mai"), todo R3.
```js
// vecchio
let hiddenAt = 0;
// nuovo
let hiddenAt = 0, swUpdated = false; // swUpdated: una versione nuova del service worker ha preso il comando (in fondo)
```
```js
// vecchio (nell'ascoltatore principale di visibilitychange)
    return;
  }
  lastFrame = performance.now();
  scheduleFrame(true);
// nuovo
    return;
  }
  // una versione nuova dell'app è pronta (service worker, in fondo): si ricarica PRIMA di aprire la diretta e chiedere lo
  // stato, così la visita (bonus del giorno, "Mentre eri via", "ha aperto Nido" all'altro) la fa la pagina nuova
  if (swUpdated) { swUpdated = false; location.reload(); return; }
  lastFrame = performance.now();
  scheduleFrame(true);
```
```js
// vecchio
  const hadSW = !!navigator.serviceWorker.controller;
  let updated = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) updated = true; });
  document.addEventListener('visibilitychange', () => { if (updated && !document.hidden) { updated = false; location.reload(); } });
// nuovo
  // Il ricaricamento è in cima all'ascoltatore di visibilitychange qui sopra. Il primo service worker della prima apertura
  // non conta; ogni versione dopo sì, anche nella stessa sessione (su iPhone l'app resta in memoria per giorni).
  let hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) swUpdated = true; hadSW = true; });
```

### R4 — Media-bassa (ritmo dei livelli) — un segreto ritrovato dà esperienza ogni volta (`js/features/life.js:169`)
`secret.found` per un segreto già trovato (le stelle della M di notte, la mimosa l'8 marzo) risponde `ok: true, again: true`
e `life.js` dà ogni volta 25 punti (`XP['secret.found']`), fino al tetto del giorno: tracciando la M ogni sera si arriva
a 200 punti al giorno invece di ~120 e gli sblocchi corrono. Prova: `rv-secret.mjs` (+25, +25, +25, +25), todo R4. Gli altri
`again` (blackjack.sit, burraco.invite, insieme.invite) sono già senza esperienza (noXp): la patch tocca solo i segreti.
```js
// vecchio
  const base = xpBase(type);
// nuovo
  const base = result.again ? 0 : xpBase(type); // rifatta (un segreto già trovato, un invito già partito): niente esperienza
```

### R5 — Bassa — tre avvisi automatici non aspettano il tutorial (`js/ui/collection.js:546`, `js/ui/story.js:681`, `js/ui/calendar.js:334`)
Il contratto della tappa 28 (README dei moduli): "Un avviso che compare da solo nella stanza chiede prima `ui.tutorialBusy()`".
Novità, feste degli sblocchi, inviti di blackjack e burraco lo fanno; le carte-momento (`.cl-pop`), gli avvisi della storia
(`.sr-pop`) e le note del calendario (`.cal-note`) no: possono comparire sotto la luce del giro (sembrano toccabili, il tocco
va alla carta del tutorial) o sopra la carta "Vuoi un giro veloce?" (stesso angolo in alto). Prova: todo R5 (controllo del testo).
```js
// js/ui/collection.js (freeForPop) — vecchio
  if (ui.partyPending && ui.partyPending()) return false; // e dopo la festa dello sblocco
// nuovo
  if (ui.partyPending && ui.partyPending()) return false; // e dopo la festa dello sblocco
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // e dopo il mini tutorial (js/ui/tutorial.js)
```
```js
// js/ui/story.js (freeForPop) — vecchio
  if (ui.partyPending && ui.partyPending()) return false; // e prima viene la festa dello sblocco
// nuovo
  if (ui.partyPending && ui.partyPending()) return false; // e prima viene la festa dello sblocco
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // e prima il mini tutorial (js/ui/tutorial.js)
```
```js
// js/ui/calendar.js (idle) — vecchio
  return v && v.mode === 'idle' && !v.busy && !v.capture;
}
function hideNote()
// nuovo
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // prima il mini tutorial (js/ui/tutorial.js)
  return v && v.mode === 'idle' && !v.busy && !v.capture;
}
function hideNote()
```

### Già corretto da altri
- `walk.start` con `dest: "__proto__"` / `"toString"`: passava il cancello dei livelli anche al livello 1 e partiva con
  `until: NaN` (il cucciolo restava "a passeggio" finché non lo si richiamava; sul telefono `until` diventa `null` e tornava
  subito: telefono e server diversi). Corretto in `js/features/walk.js` alle 14:53; `rv-walkproto.mjs` ora passa.

## Controllato e a posto

- **Cancello del server**: ogni azione dei moduli è mappata (`featureOf`), le azioni per tornare indietro non si chiudono mai,
  il cancello gira dopo `S.advance` (il telefono che ha già simulato la terza passeggiata e il server sono d'accordo),
  un rifiuto non tocca lo stato né dà esperienza. `yard.go`, `home.place/store` con `out`, `walk.start` con mete strane: ok.
- **Niente si richiude**: `s.levels.open` solo cresce (anche con il livello del nido azzerato per assurdo, dopo il matrimonio,
  dopo la morte); la cache della firma di `sync` copre tutti gli ingressi di `meets`.
- **Nidi di prima**: tutto ciò che risulta usato resta aperto (verificato su 6 nidi giocati senza livelli), nessuna festa per
  quello; un nido migrato prima della tappa 30 riceve la festa del blackjack (e del burraco, se ha già giocato) alla prima
  lettura: giusto. Caso limite non corretto (una volta sola, alla lettura): un gioco *in corso* mai finito prima (torre/memory,
  tira la corda) di una funzione sopra il livello resta chiuso e si chiude da solo per inattività.
- **Premi del livello**: invariati (3 zampette + 2 ogni cinque livelli del cucciolo; il livello del nido non dà zampette),
  deterministici anche quando l'esperienza arriva in un tick (uscite da solo, mano di blackjack chiusa dal banco).
- **Blackjack (liv. 3) e burraco (liv. 5 + una mano)**: la mano chiusa dal banco per inattività conta per il burraco, sul server
  e sul telefono allo stesso tick (test); il menu Gioca, le tessere e gli inviti rispettano i lucchetti.
- **Tutorial**: non si blocca (aspetta foglio, giochi, avvisi, toast al massimo 6 s; il "full" diventa "offer" dopo 3 giorni),
  "Salta" sempre visibile tranne sull'ultima carta (che chiude), niente stato condiviso (due telefoni: due giri indipendenti,
  `guide.seen` per giocatore), festa e giro non si aspettano a vicenda all'infinito (la carta "offer" lascia passare la festa).
  Fogli (z-index 10) sopra il giro restano usabili e si torna al giro; tavoli e inviti (z 50/60) si aprono solo da tocchi,
  che il giro intercetta. Schermi stretti (320 px: carta 296 px) e bassi (la carta si appoggia sotto la zona sicura). Se si viene
  "cacciati" durante il giro, il benvenuto (foglio) sta sopra e il giro si chiude da solo al nido successivo.
- **Telefono, tappa 29**: rid ripetuto dopo un errore di rete (anche incrociato con la diretta: l'evento della propria azione
  arriva una volta sola, dalla risposta o dal `again`), stato vecchio scartato (`stateT`), patch leggere applicate solo se più
  nuove, SID valido per `validRid`, pulse che si ferma se nel frattempo si riapre la diretta, due schede (due SID, tutto come
  prima). Gli eventi salvati per `again` restano sotto i 4 KB (il più grande, `burraco.discard`, 825 byte).
- **sw.js / stamp.mjs**: versione intera o niente, la pagina con `?codice` dalla copia, /api/ mai in cache, niente file fuori
  elenco o esclusi da `.assetsignore`. Suggerimento (non un baco): un `registration.update()` al ritorno nell'app (al massimo
  ogni ora) farebbe arrivare le versioni nuove anche a un'app che su iPhone non viene mai chiusa.
- **Telefono e server con griglie diverse**: il telefono avanza a ogni fotogramma, il server a minuti dal suo ultimo `s.t`; dopo
  una patch leggera il telefono tiene anche la sua griglia. Le cose a tempo (mano chiusa dal banco, uscite, sonno) possono
  cadere a un minuto di distanza, con lo stesso esito; il prossimo stato intero riallinea tutto. Atteso, non da correggere.

## Script e file di prova (scratchpad della review)
`rv-longrun.mjs` (simulazione lunga; risultati `rv-longrun-75-s1.txt`, `-90-s2.txt`, `-60-s3.txt`), `rv-rev.mjs`,
`rv-swreload.mjs`, `rv-truncated.mjs`, `rv-secret.mjs`, `rv-walkproto.mjs`, `rv-patches.mjs` (le patch qui sopra),
`rv-apply.mjs` (copia + patch in `rv-patched/app`). Con `APPDIR=<rv-patched/app>` gli script girano sulla copia corretta.
