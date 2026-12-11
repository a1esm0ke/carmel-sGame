# Tappa 27 – livelli e sblocchi: registro del lavoro

Contratto: `app/js/features/levels.md`. Server di prova: porta 5188 (`PORT=5188 node server/node.mjs` da `app`,
oppure la voce `nido-5188` in `.claude/launch.json`). Script di aiuto nella scratchpad (non nel progetto).
Attenzione: molti file sono CRLF (app.js, walk.js, core.js…): le modifiche via script rispettano i fine riga.
Nidi di prova in `app/server/data/nests.json`: X85EYN (nuovo, cresciuto fino al liv. 5), VECCH1 (nido "di prima",
migrato all'avvio del server), NFH5CF (vecchio, liv. 1).

## Fatto
- Letti contratto, README dei moduli, QA-REPORT (tappa 26), BALANCE. Base dei test: 418/418 verdi.
- `js/features/levels.js`: tabella (liv. 1 base … liv. 9 sfilate), needs (lago: 3 passeggiate; collina: una al lago;
  sfilate: un trucco + un accessorio), `unlocked`, `lockOf`, `nextUnlocks`, `soonIds`, `ensure` (migrazione: aperto
  tutto ciò che risulta usato + ciò che il livello apre), `sync`, `featureOf`, `guard`.
- Server: `S.actionGuards` (sim.js) + `Room.act` li chiama prima dell'azione; `Room.upgrade()` crea s.levels, chiamato da
  node.mjs (caricamento e creazione) e worker.js (costruttore DO e create). I test vecchi (Room.create / new Room a mano)
  non passano da upgrade → niente s.levels → tutto aperto.
- Storia: comincia quando si apre (liv. 4); i passi con una funzione chiusa hanno un'alternativa di base (feature/alt).
- Missioni: campo `f`. Guida: `lock` sulle voci. Passeggiata: ritrovamenti di arredi solo con la casa aperta;
  mimosa/spilla anche al parco finché il mercato è chiuso.
- UI: `js/ui/levels.js` (lucchetti stanza + colonna destra ordinata, foglio lucchetto, festa, strada) e punti d'ingresso
  in app.js (Gioca, tessere Diario), walk, shop, cook, guide, duo, collection, story, garden, home, yard, insieme, photos,
  life (strada nella scheda Crescita). Preload in index.html.
- `tests/levels.test.mjs`: 17 test. Suite intera 435/435 verdi.
- Browser (375×812, due telefoni localhost/127.0.0.1): liv. 1 → 5 con feste di sblocco (cucina, carte, storia, cortile),
  "Andiamo!" apre la funzione, lucchetto della domanda del giorno, menu Gioca, mappa con i posti chiusi, negozio senza
  reparti chiusi, Tutte le funzioni, Collezioni; il secondo telefono vede una festa sola (riassunto); nido di prima
  migrato all'avvio (usati aperti, nessuna festa). Nessun errore in console né nel server.
- Ordine: le carte-momento arrivate prima dello sblocco, gli avvisi della storia e le Novità aspettano la festa.

- BALANCE.md (sezione Livelli e sblocchi, tempi misurati ~90 punti/giorno con le sole cure), ROADMAP, README dei moduli, sw.js v38.
- Liv. 6-9 nel browser: lago dopo 3 passeggiate (festa "Ce l'avete fatta!"), vetrina e reparti del negozio, collina "quasi", Sfilata "Manca un trucco…".
- Migrazione: anche le missioni della settimana già scelte restano fattibili (LV.usedHooks, registrato da events.js).
- Nota ambiente: con il riquadro del browser nascosto requestAnimationFrame non gira (niente feste automatiche): non è un bug.

- Ripasso finale: classi della strada rinominate (lv-done…: .done era il pulsante Fatto), "Manca/Mancano", memoria delle
  feste azzerata se il nido riparte da capo, "nido N" accanto a "Liv." quando i livelli sono diversi.
- Fine: node --test 435/435 verdi. Server sulla 5188 fermato; app/server/data lasciata (nidi X85EYN, VECCH1, NFH5CF, UH23FJ, altri di prova).

## In corso
- Niente: tappa chiusa, rapporto mandato.

## Note per la tappa 28 (tutorial)
- Il tutorial può dire che il nido cresce: ui.levelsRoad() apre la strada; ui.partyPending() dice se una festa aspetta.
- Al livello 1 sono aperti solo cibo, bagno, nanna, coccole, palla, bacheca, armadio, negozio, calendario, meteo, feste e missioni.
