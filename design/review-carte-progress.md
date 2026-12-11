# Revisione carte (blackjack + burraco): diario

Scratchpad degli script: C:\Users\olivi\AppData\Local\Temp\claude\32f622e169a0f32a\d80e728e-475d-475d-80b6-5e46af6ecbc9\scratchpad\review-carte\
(lib.mjs, fuzz-burraco.mjs, fuzz-blackjack.mjs, fuzz-room.mjs, repro-bj-stuck.mjs, repro-bu-mode.mjs)

## Fatto
- Letti tutti i file (regole, UI, deck, core.js act/rid/lightPatch, node.mjs, app.js applyServer/act, archive.js).
- Fuzz burraco: 1500+300 partite (1-2 umani, ogni età, spazzatura, doppi invii, salti di 4 giorni): nessuna eccezione,
  108 carte sempre una volta, ogni partita finisce, pozzetto una volta, punti ricontati a parte = ok, zampette mai giù.
- Fuzz blackjack: 600 sessioni x 800 passi, 86k mani pagate ricontrollate a parte (3:2, europea, divisioni): ok.
  UNICO difetto: "puntata bloccata" (vedi sotto). maxShoeUse 16 carte a mano: il sabot non si svuota mai a metà mano.
- Fuzz Room: 250 sessioni, 67k azioni, 10k rid ripetuti (stesso risultato, stato invariato), 2 telefoni con patch
  leggere + avanzamento locale confrontati col server 40k volte: nessuna differenza.

## Trovati (CONFERMATI con script)
1. BJ (medio): sync() alza chi è fermo da 10 min dopo che l'altro ha puntato -> seats=[a], bets={a}: nessuno dà le carte,
   canDeal false, deal rifiutato ("aspettiamo l'altro"), bet "hai già puntato": bloccato fino a 3 min, poi la puntata torna.
   FIX: canDeal vero anche quando tutti i seduti hanno puntato; UI: testo senza nome se non c'è nessun altro.
2. BU (basso): invite accetta mode '__proto__'/'constructor'/'toString' (MODES[a.mode] eredita da Object): ok:true
   "Invito mandato a Qualcuno." e una partita non valida nello stato. FIX: hasOwnProperty / 'tre'|'due'.
3. UI doppio escape (basso, CONFERMATO dal codice): bj start() "Ti siedi con" (nameOf + drawPet), bu caption del racconto
   (seatName + esc in barHtml), bu titolo della fine (seatName/petName + esc). Nomi con & o ' mostrano &amp; / &#39;.
4. BJ UI (basso-medio, dal codice): st.told / st.seen per numero di mano senza id del tavolo: un tavolo nuovo nella stessa
   sessione (mani da 1) salta il racconto del banco e il cartello dell'esito finché il numero non supera quello vecchio.
5. BU UI (basso): nella schermata della fine il fumetto è display:none -> "Un'altra mano" rifiutata (lui dorme/è fuori)
   non dice niente (il pulsante sembra non fare nulla).
6. UI fumetti nowrap (basso, dal codice, da vedere nel browser): messaggi lunghi tagliati su 375px (bj-say nel feltro con
   overflow hidden; bu-say del cucciolo nella colonna destra per chi è ospite in tre).

## Note (non difetti)
- Info nascoste: mani, pozzetti, tallone e sabot sono nello stato di tutti e due (e result.cards del draw nell'evento).
- S.rnd dal tick del telefono solo se il sabot si svuota a metà mano: impossibile in pratica (>= 52 a inizio mano, max 16 usate).
- Con lui fuori casa i tick non girano: la partita ferma 3 giorni si chiude alla prossima azione (ok).
- join non controlla se lui dorme (la partita non si ferma per il sonno: voluto).

## Fatto (fix, 2026-12-04 ~10:00 UTC)
- Fix 1 features/blackjack.js canDeal + ui/blackjack.js testo "Ora al tavolo ci sei solo tu."
- Fix 2 features/burraco.js invite: mode con hasOwnProperty.
- Fix 3 ui/blackjack.js start() nome grezzo; ui/burraco.js rawName + captionOf (esportata) + endTitle (esportata).
- Fix 4 ui/blackjack.js adoptTable(g) (esportata, + memory() per i test) chiamata in render e openTable.
- Fix 5 ui/burraco.js showError (esportata) usata da invite(); endView (esportata) mostra st.hint; CSS .bu-enderr.
- Test nuovi: 2 in tests/blackjack.test.mjs, 2 in tests/burraco.test.mjs. node --test dei due file: 37/37 verdi.
- FERMATO al 98% del limite 5 ore (URGENTE) prima della suite intera.

## Prossimo (dopo il reset delle 13:40 UTC)
- `node --test tests/` intero; rifare fuzz-blackjack.mjs SENZA NOSTUCK (deve dare 0 "bloccato": il fuzz dà le carte con canDeal).
- Scrivere design/review-carte.md (i risultati sono nel resoconto mandato al coordinatore).
- Fix 6 (fumetti nowrap) NON applicato: proposta nel resoconto, serve una prova nel browser.
