# Tappa 30: burraco e blackjack (il contratto)

La richiesta dell'utente, con le sue parole: *"mettere burraco e blackjack; a burraco trova il modo di giocare in 3 e la CPU
diventa forte in base all'età; al blackjack lui fa il banco"*. "Lui" è il cucciolo. Nel gioco non c'è ancora nessun gioco
di carte: le "carte" che esistono sono la collezione di figurine (js/features/collection.js), che non c'entra.

Leggete prima `app/js/features/README.md` (moduli, azioni, hook, "Fotogrammi e batteria"), `app/js/features/insieme.js` +
`app/js/ui/insieme.js` (tappa 25: giochi a turni da due telefoni, inviti, scadenze, tetto giornaliero di zampette: è il
modello da seguire), `app/js/features/levels.js` + `levels.md` (tappa 27: le funzioni si aprono col livello del nido),
`app/js/features/guide.js` (carte Novità), `app/BALANCE.md`, e come i giochi entrano nel menu Gioca (`games` dei moduli UI).

## Blackjack: il cucciolo fa il banco
- Il cucciolo siede al tavolo come mazziere (disegno vero con `A.petMarkup`, espressioni e piccole reazioni: contento quando
  vince, sportivo quando perde, mai cattivo). Regole classiche: il banco tira fino a 17 e sta su ogni 17; blackjack paga 3:2;
  carta, stai, raddoppia (lo split se non complica troppo, altrimenti niente). Più mazzi mescolati in modo deterministico.
- Si gioca da soli o tutti e due insieme allo stesso tavolo, ognuno dal suo telefono con la sua mano; il banco gioca quando
  tutti hanno finito.
- **Niente scommesse di zampette e mai zampette perse**: ogni giorno ciascuno riceve un mucchietto di fiches (per esempio 100)
  da puntare; per chi gioca un piccolo premio in zampette con un tetto giornaliero basso (come insieme, 12 al giorno), da
  scrivere in `BALANCE.md`.

## Burraco in tre: voi due e il cucciolo
- Regole italiane classiche: 108 carte (due mazzi francesi + 4 jolly); pesca dal tallone **oppure** prendi tutti gli scarti;
  combinazioni: tris (3+ carte dello stesso valore) e scale (3+ carte consecutive dello stesso seme, l'asso basso o alto);
  jolly e pinelle (i 2) fanno da matta, al massimo una matta per combinazione; burraco = combinazione di 7+ carte (pulito 200,
  sporco 100); finite le carte in mano si prende il proprio pozzetto; per chiudere servono il pozzetto preso, almeno un burraco
  e uno scarto finale (+100); valori: jolly 30, pinella 20, asso 15, dal K all'8 10, dal 7 al 3 5; a fine mano le carte in
  mano contano in negativo e −100 a chi non ha preso il pozzetto.
- **In tre**: scegliete voi una variante giusta e chiara e scrivetela nel resoconto (proposta: ognuno per sé, 11 carte a testa
  e un pozzetto a testa). Se c'è un solo giocatore umano, si può giocare anche in due contro il cucciolo.
- Una mano per partita (10–20 minuti), con il punteggio della mano e i record di coppia; la partita resta salvata se si chiude
  l'app e riprende al turno giusto.
- **Il cucciolo gioca più forte crescendo** (età da `S.ageDays` o dalle fasi di `js/features/life.js`): da neonato è goffo
  (mosse lecite quasi a caso), da cucciolo cala quello che può, da ragazzo tiene coppie e quasi-scale ed evita di dare carte
  utili a chi viene dopo, da adulto è forte (ricorda gli scarti, prende il mazzo quando conviene, prepara i burraco, chiude
  quando è avanti). Tutto deterministico (`S.rnd` o un hash), uguale sui due telefoni. I suoi turni li fa il server dentro
  l'azione che gli passa il turno; l'interfaccia li anima con calma.
- La mano: fino a ~22 carte su un telefono 375×812, a ventaglio o scorrevole, ordinabile per seme o per valore, tocco per
  scegliere; le combinazioni di ciascuno ben leggibili; gli scarti e il tallone chiari.

## Per tutti e due
- Moduli nuovi vostri: `js/features/blackjack.js`, `js/features/burraco.js`, `js/ui/blackjack.js`, `js/ui/burraco.js`
  (e, se serve, un `js/ui/deck.js` per disegnare le carte francesi in SVG, belle e leggibili), con test
  `tests/blackjack.test.mjs` e `tests/burraco.test.mjs`. Registrazioni in `js/features/index.js` e `js/ui/index.js`, righe
  `modulepreload` in `index.html`, voci in `js/features/levels.js` (proposta: blackjack al livello 3 del nido, burraco al 5
  con una cosa propedeutica semplice; decidete guardando la curva) e una carta Novità in `js/features/guide.js` dopo lo sblocco.
- Lo stato delle partite è condiviso dai due telefoni (come il memory a due): l'interfaccia mostra solo la tua mano. Niente
  filtri per giocatore lato server.
- Notifica "tocca a te" solo se il modulo segue già il modo di notificare degli altri (`notify` dei moduli), con misura.
- Testi in italiano, brevi e caldi; il cucciolo è maschile ("lo", "lui"); i giocatori con parole neutre; mai "Carmela".
  Rispettate "Fotogrammi e batteria" e `prefers-reduced-motion`.

## Cosa NON toccare (un altro agente ci lavora in parallelo)
`server/*`, `js/app.js`, `js/sim.js`, `sw.js`, `wrangler.toml`, `tools/*`, `js/ui/life.js`, `ROADMAP.md`, `QA-REPORT.md`.
Se vi servisse davvero cambiare qualcosa lì, scrivetelo nel resoconto invece di farlo. **Non** cambiate la versione in `sw.js`:
da questa tappa la scrive da sola `tools/stamp.mjs` prima di ogni pubblicazione.

## Come si prova
- Server vostro: `PORT=5190 node server/node.mjs` dalla cartella `app` (mai 5173; non cancellate `app/server/data`).
  **Mai** aprire il sito vero `nido.ournest.workers.dev`. Nido di prova come nelle tappe precedenti (`POST /api/nests`,
  `/join`, `warm` 12 volte a testa con `{ms:3000}`, `hatch`; per far crescere livello ed età `POST /api/nests/CODE/dev`).
- Telefono 375×812 e poi di nuovo desktop. `node --test tests/` dalla cartella `app` deve restare verde: se fallisce un test
  di file non vostri (server, app.js, sw, life), scrivetelo nel resoconto e andate avanti.
- La sessione può fermarsi per un limite d'uso e ripartire dopo: tenete un diario breve in
  `C:\Users\olivi\Documents\Carmel's Game\design\stage30-carte-progress.md` (fatto / in corso / prossimo) e il codice verde tra
  un passo e l'altro. Non pubblicate.
- Resoconto breve alla fine: la variante in tre, i livelli del cucciolo, regole ed economia del blackjack, i livelli di sblocco,
  file cambiati, test, cosa avete visto nel browser e cosa no.
