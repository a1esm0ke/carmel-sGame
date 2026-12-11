# Tappa 28 – mini tutorial iniziale: registro del lavoro

Server di prova: porta 5187 (`PORT=5187 node server/node.mjs` da `app`, oppure la voce `nido-5187` in `.claude/launch.json`).
Mai il sito vero, mai la 5173, mai cancellare `app/server/data`.
Attenzione: index.js, index.html, guide.js (ui), app.js, ROADMAP.md sono CRLF; levels.js (ui), sw.js, README dei moduli LF.
Script di modifica che rispetta i fine riga: scratchpad/eol_edit.py.

## Fatto
- Base dei test prima di iniziare: 435/435 verdi.
- `js/ui/tutorial.js` (nuovo): logica pura esportata (modeFor, readRec, recKey, stepsFor, guideIdsFor, busyFor) + interfaccia
  (luce morbida = buco con ombra enorme + bordo che pulsa piano, carta con "Giro veloce", puntini, Salta, ‹, Avanti; carta
  "Vuoi un giro veloce?" per i nidi che giocavano già; "Rivedi il tutorial" in Opzioni; tastiera Esc / frecce / Invio).
  Nessun js/features/tutorial.js: niente stato condiviso (ricordo per telefono in localStorage `nido.tutorial.<codice>`).
- Registrato in js/ui/index.js (ultimo), preload in index.html, sw.js nido-v39.
- Ganci di una riga: js/ui/guide.js readyForCard (`ui.tutorialBusy('guide')`), js/ui/levels.js freeForParty (`ui.tutorialBusy()`).
- Documenti: sezione "Mini tutorial (tappa 28)" in js/features/README.md; ROADMAP (tappa 28 fatta, "Prossimo: da decidere").
- tests/tutorial.test.mjs: 10 test. Suite intera 445/445 verdi.
- Browser (nido di prova VMHUTZ, Ale su localhost:5187, Bea su 127.0.0.1:5187):
  - 375×812: creato il nido → il tutorial aspetta il foglio dell'invito e parte dopo; ricaricato a metà → riparte; finito →
    { done, how: 'end' } e guide.seen feed/bath/play sul server; ricaricato → niente; Opzioni › "Rivedi il tutorial" → riparte;
    "Salta" → toast; tastiera ok. Bea entra con il codice → tutorial da solo, "Si gioca in due" sugli avatar.
  - Nato Gnocco: passo "Ecco Gnocco!" sul cucciolo, "Il nido cresce" sul distintivo "Liv. 1".
  - Festa del livello 2 arrivata durante il tutorial: aspetta, compare ~3 s dopo la chiusura; nessuna Novità.
  - Telefono "che giocava già" (ricordo cancellato): prima la festa, poi la carta "Vuoi un giro veloce?" (una volta sola):
    "Sì, dai" apre il giro, "No, grazie" → toast; ricaricato → niente.
  - Desktop 1280×800: carta larga 400 al centro della colonna dell'app, luce che segue dopo il ridimensionamento.
  - Riduci movimento (matchMedia finto + regole CSS lette dal foglio): niente scossa, chiusura immediata.
  - Novità o festa già sullo schermo quando si apre il giro da Opzioni: nascoste durante il giro, tornano dopo.
- Corretti nel browser: puntino con classe "done" (stile del pulsante Fatto) → tu-now/tu-past + test sul prefisso tu-;
  fuoco sulla carta (niente anello blu); etichetta "Giro veloce" con classe sua; ogni passo si rifà con lo stato di adesso
  (distintivo comparso dopo, uovo schiuso, l'altro arrivato).
- Server 5187 fermato. In app/server/data resta il nido di prova VMHUTZ.

## In corso
- Niente: tappa chiusa, rapporto mandato.
