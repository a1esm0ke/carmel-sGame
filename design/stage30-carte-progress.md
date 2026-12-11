# Tappa 30 (carte): diario

## Fatto
- Letti: contratto, features/README, insieme (regole + UI), levels (regole + UI + test), guide, BALANCE, server/core (azioni,
  quiet → patch leggera senza notify; `ended`/`finished` → stato intero), app.js (menu Gioca, act → coinFx se result.coins).
- Test di partenza: 445/445 verdi (prima di ogni modifica).

## Decisioni (da non perdere)
- Blackjack (`s.blackjack`): 4 mazzi, si rimescola sotto 52; banco sta su ogni 17; niente carta coperta vera (la seconda
  carta del banco si pesca quando tutti hanno finito: europeo) e se il banco fa blackjack si perde solo la puntata iniziale;
  blackjack 3:2 (arrotondato in su); carta, stai, raddoppia, dividi (una volta, stesso valore; assi: una carta a testa).
  Fiches: 100 al giorno a testa; regalo del banco 50 una volta al giorno se ne restano meno di 10; puntate 10..100 a passi di 10.
  Zampette: 1 a mano giocata, +1 se vinci, +1 con blackjack; tetto 6 al giorno a testa. Prime 6 mani del giorno: umore,
  legame, 2 xp a testa. Gioco simultaneo: il banco gioca quando tutti hanno finito; dopo 45 s fermo l'altro può "far giocare
  il banco"; dopo 20 s chi ha puntato può dare le carte senza l'altro. Livello 3.
- Burraco (`s.burraco`): carte 0..103 (due mazzi), 104..107 jolly; in tre ognuno per sé (11 carte + pozzetto da 11 a testa),
  in due tu contro lui. Ordine: chi invita, lui, l'altro (il primo di mano ruota). Una mano per partita; fine con la chiusura o
  con il tallone finito dopo uno scarto. Non si scarta la sola carta appena raccolta (salvo sia l'ultima). Con il pozzetto
  preso e senza burraco bisogna tenere almeno 2 carte. CPU per età (fissata all'inizio): neonato 0 goffo, cucciolo 1 cala
  tutto, adolescente 2 tiene coppie/quasi-scale ed evita di dare carte utili al prossimo, adulto 3 ricorda chi ha preso cosa,
  prende il mazzo quando conviene, tiene le matte per i burraco, chiude quando è avanti. Il server gioca i suoi turni dentro
  l'azione che gli passa il turno; g.log (passi numerati) per animare con calma.
  Zampette (ritoccate per l'economia): 4 a testa a fine mano, 6 a chi vince la mano; tetto 8 al giorno a testa.
  Prime 3 partite: umore, legame, 8 xp.
  Record: coppia (somma dei due in tre), mano migliore, vittorie, partite. Push: invito in tre e "tocca a te" (max 1 ogni 15 min).
  Invito 5 min; partita ferma 3 giorni → interrotta. Livello 5 + "dopo una mano a blackjack".
- Registrazioni: features/index (prima di seasons), ui/index (prima di `levels, tutorial]`), levels.js (UNLOCKS, ACTIONS,
  USED, sigOf con il blackjack), ui/levels.js (GAME_LOCK, GO, freeForParty), guide CATALOG, tutorial BUSY, modulepreload,
  BALANCE.md; tests/levels.test.mjs: aggiornare le due liste attese (fresh al liv. 4 con blackjack; needs con burraco).
- Server di prova: copia? No: `PORT=5190 node server/node.mjs` dalla cartella app (data/nests.json condiviso: attenzione).

- FATTO js/features/blackjack.js (provato con uno script: tetti, divisioni, blackjack del banco).
- FATTO js/features/burraco.js (regole + CPU). Rete di sicurezza: 90 turni in tutto → si contano i punti (why 'lunga'),
  perché prendendo sempre gli scarti il tallone non finirebbe. Taratura (120 partite contro un "giocatore discreto"):
  neonato ~0-3% di vittorie, cucciolo ~20%, adolescente 23% in tre / 47% in due, adulto 33% / 52%.
  Script di prova nello scratchpad (bu-smoke.mjs, botlib.mjs): non servono al progetto.

- FATTO js/ui/deck.js (carte SVG, viste in anteprima: belle e leggibili anche a ventaglio).
- FATTO js/ui/blackjack.js; provato nel browser a 375×812 con due telefoni (A su localhost:5190, B su 127.0.0.1:5190:
  origini diverse = localStorage diversi): avviso nella stanza "Ale è al tavolo", puntate, carte in diretta, il banco
  aspetta tutti e gioca una carta alla volta, esito +fiches +zampette. Corretti: classi senza prefisso (`.done` globale!),
  cartello dell'esito dopo il ricaricamento, puntata dell'altro mostrata al posto della mano vecchia.
- FATTO registrazioni: features/index, ui/index (blackjack; burraco UI ancora da aggiungere), levels.js (UNLOCKS, ACTIONS,
  USED, sigOf), ui/levels.js (GAME_LOCK, GO, freeForParty), guide CATALOG, tutorial BUSY, modulepreload (anche
  js/ui/burraco.js: il test dei modulepreload resta rosso finché il file non c'è), tests/levels.test.mjs (2 liste).
- Server di prova: copia isolata nello scratchpad (scratchpad/nido: giunzioni a app/js, css, icons; server/ copiato con il
  suo data/), avviato con preview "nido-5190" (.claude/launch.json): così non tocco app/server/data/nests.json, che usa
  l'altro agente. Nido di prova WKSCJQ (creds in scratchpad/creds.json; grow-nest.mjs a server fermo per livello/età).
  Dopo ogni modifica a index.html: ricopiarlo in scratchpad/nido/.

- FATTO js/ui/burraco.js + registrato in ui/index. Provato nel browser (375×812): foglio (in tre / contro lui), in due
  (lui comincia, racconto dei suoi passi, cala, scarta, pannello punti, "chiudi la partita" → fine), in tre con due
  telefoni (invito nella stanza, turni Ale → lui → Sam, racconto delle mosse dell'altro e di lui), fine mano vera giocata
  con scratchpad/play-burraco.mjs (i due umani via API): avviso "la mano è finita" nella stanza su tutti e due, schermata
  finale con punti, record di coppia, zampette. Corretti: punti in tavola durante il racconto, fumetto tagliato nella fine.
- `node --test tests/`: 455/455 verdi (prima dei test nuovi).

- FATTO tests/blackjack.test.mjs (17) e tests/burraco.test.mjs (16), verdi. Forza di lui (200 mani in due contro un
  "giocatore discreto"): neonato 5%, cucciolo 35%, adolescente 52%, adulto 55%; scarto medio −640/−157/+5/+30.

- FATTO BALANCE.md (tabella livelli + sezione "Le carte": regole, fiches, premi, tempi, forza per età, economia),
  js/features/README.md (nota "Carte"). Premi del burraco ritoccati a 4/6 con tetto 8 a testa (prima 5/8/10: troppo).
- FATTO controllo finale nel browser: blackjack senza il riquadro scuro (classe `.done` globale), desktop 1280×800
  (tavoli centrati, carte più grandi), livelli: al 2 il blackjack resta nascosto, al 3 si apre con la Novità, al 5 il
  burraco "in arrivo" con "Manca una mano a blackjack".
- `node --test tests/`: 488/488 verdi.

## Stato: FINITO (resta solo il resoconto al coordinatore)
