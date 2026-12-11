# La collezione di carte (tappa 20) — il contratto tra regole, disegni e interfaccia

Tre agenti lavorano insieme. Ognuno tocca SOLO i suoi file.

| Chi | File suoi | Cosa fa |
|---|---|---|
| **Regole** | `js/features/collection.js` (parte 2, sotto il catalogo), `js/features/index.js` (registrazione), `tests/collection.test.mjs`, `BALANCE.md` (sezione carte) | stato, bustine, polvere di stelle, creare, regalare, momenti |
| **Disegni** | `js/ui/cards.js`, `js/art.js` (solo l'opzione `o.colors`) , `tests/cards.test.mjs` | come si disegna ogni carta del catalogo (miniatura e carta grande), bustina da 5 |
| **Interfaccia** | `js/ui/collection.js` (nuovo), `js/ui/index.js` (registrazione), `js/features/guide.js` + `js/ui/guide.js` (una voce "Carte"), `tests/collection-ui.test.mjs` se serve | raccoglitore, apertura bustina del giorno, creare, regalare, avvisi |

Il **catalogo** (parte 1 di `js/features/collection.js`) è già scritto e non va cambiato senza motivo:
`cardList()`, `cardById(id)`, `SETS`, `VARIANTS`, `VARIANT_LABEL`, `PLACES`, `MOMENTS`, `speciesCardRarity(sp, v)`, `TOTAL()`.
Id delle carte: `sp:<specie>:<base|holo|arte>`, `luogo:<id>`, `momento:<id>`. Ogni carta ha `{ id, kind, rarity, label, n, set, secret?, noPack? }`
più `species`/`variant` (specie), `place` (luogo), `moment`/`key` (momento).

## Regole (agente Regole)
Stato in `s.collection` (creato pigramente), per giocatore:
```
s.collection = { by: { [pid]: { cards: { [cardId]: count }, dust: n, day: 'YYYY-MM-DD', free: 0|1, bonus: 0|1, opened: n, gifts: n } },
                 log: [ { t, pid, kind: 'open'|'craft'|'gift'|'momento', cards: [...], to? } ] (max 40) }
```
Azioni (server-authoritative, deterministiche con `S.rnd(s)`; prefisso `collection.`):
- `collection.open` `{}` → apre una bustina se disponibile. Ritorna `{ ok, cards: [5 id], fresh: [id nuovi per questo giocatore], dust: n guadagnata coi doppioni, left: { free, bonus } }`.
  - **Bustina del giorno**: 1 al giorno per giocatore (giorno = `S.dateKey(t, s.tz)`).
  - **Bustina bonus**: +1 quel giorno se tutti e due si sono presi cura del cucciolo (usa ciò che esiste già: es. il bonus di coppia di `life.js` `s.life.day.duo`, o le cure registrate in sim). Il vecchio giorno non si accumula (massimo 1+1 al giorno).
  - Contenuto: 5 carte: 3 dalla fascia comune/non comune, 1 almeno rara, 1 "slot fortunato" con probabilità per epico/rarissimo/leggendario (vedi `R.roll`). Mai carte `noPack` (momenti) né `secret` se la specie segreta non è ancora nata in quel nido. Le carte di specie mai viste nel nido possono uscire (sono una sorpresa), tranne la segreta.
  - Le probabilità vanno scritte in `BALANCE.md`: completare tutto deve richiedere mesi, non giorni (il gioco è per una coppia, ogni giorno una o due bustine).
- **Polvere di stelle**: ogni doppione (oltre la prima copia) vale polvere secondo la rarità (es. comune 5, non comune 10, raro 25, epico 60, rarissimo 120, leggendario 300). 
- `collection.craft` `{ id }` → crea una carta che manca, costo in polvere per rarità (es. 4× il valore del doppione). Mai i momenti, mai la segreta se non è nata.
- `collection.gift` `{ id }` → regala UNA copia all'altro giocatore (solo se ne hai almeno 2 copie, oppure 1 copia e non è un momento). Ritorna `{ ok, to }`. Evento per avvisare l'altro.
- **Momenti**: quando in `s.firsts` compare la chiave di un momento (o succede la cosa), entrambi i giocatori ricevono la carta del momento (una volta sola). Fatelo in un `tickHooks`/`actionHooks` leggero. 'nascita' si sblocca appena c'è un cucciolo nato.
- Esporta funzioni pure per l'interfaccia: `collectionOf(s, pid)` (sola lettura, valori di default), `packsLeft(s, t, pid)` → `{ free, bonus, nextAt }`, `progress(s, pid)` → `{ have, total, bySet: { [set]: { have, total } } }`, `dustValue(rarity)`, `craftCost(rarity)`, `canCraft(s, pid, id)`, `canGift(s, pid, id)`.
- Le azioni di carte sono "quiet" per l'esperienza (non danno XP): aggiungile al set quiet come fanno gli altri moduli (vedi `js/features/README.md`).
- Test in `tests/collection.test.mjs`: probabilità e determinismo, limite giornaliero, bonus di coppia, polvere, creare, regalare, momenti, mai la segreta.

## Disegni (agente Disegni) — API esportata da `js/ui/cards.js`
- `cardThumb(ui, cardId, opts)` → stringa HTML di una miniatura (circa 96×134 px, rapporto 63:88) per la griglia del raccoglitore: cornice per rarità, arte piccola statica (niente animazioni pesanti), nome, numero. `opts.missing` → dorso/silhouette, `opts.count` → piccolo "×3".
- `openCatalogCard(ui, cardId, opts)` → apre la carta grande animata (come `openCard`), per qualsiasi carta del catalogo. Per le specie: `base` = la carta di oggi; `holo` = stessa carta ma con i colori luccicanti della creatura (palette alternativa per specie, via `A.petMarkup(sp, expr, { colors })`) e foil forte; `arte` = full art con scena e posa diverse (es. dorme sotto le stelle, gioca nella neve, festa). Luoghi = scene del posto senza creatura (o con il vostro cucciolo piccolo). Momenti = illustrazione del momento (culla/uovo che si schiude, arco di fiori, fornelli, foto con flash…).
- `openPackOf(ui, cardIds, done, opts)` → apertura di una bustina da 5: strappo come `openPack`, poi le carte una alla volta (tap per la successiva), le nuove con "Nuova!", le rare con il bagliore della loro rarità, alla fine il riepilogo delle 5 in fila. `done()` sempre chiamata una volta, anche in caso di errore.
- `js/art.js`: aggiungere a `petMarkup` l'opzione `o.colors` (sovrascrive `SPECIES[sp].colors`), senza cambiare altro.

## Interfaccia (agente Interfaccia) — `js/ui/collection.js`
- Un ingresso ben visibile ma discreto (es. un'iconcina "carte" nella colonna dei pulsanti a destra della stanza, come fotocamera/armadio, con un pallino quando c'è una bustina da aprire) + voce nel Diario/"Tutte le funzioni".
- Il raccoglitore: schede per set (`SETS`), griglia di `cardThumb`, progressi "34/89", filtri (mancanti, doppioni), tocco → `openCatalogCard`. Possibilità di vedere anche le carte dell'altro giocatore ("di Carmela", col nome vero da `s.players`).
- La bustina del giorno: pulsante "Apri la bustina" → `ui.act('collection.open')` → `openPackOf(...)`. Mostra "torna domani" / "bustina bonus: prendetevi cura di lui tutti e due oggi".
- Polvere di stelle: contatore; sulla carta mancante "Crea (120 ✦)" → `collection.craft`.
- Regalo: sui doppioni "Regala a <nome>" → `collection.gift`; l'altro riceve un avviso (onEvent) e la carta con un nastro "Regalo di <nome>".
- Momenti: quando arriva una carta momento, piccolo festeggiamento.
- Voce nella guida (Novità) per far scoprire le carte.

## Eventi e chiarimenti dell'API (agente Regole)
- **Eventi**: le azioni `collection.open|craft|gift|seen` arrivano in `onEvent(ev, ui, mine)` come sempre (`{ type, by, result, args, at }`).
  Regalo: `ev.result = { ok, say, anim, id, from, to, fresh, rarity }`; l'altro lo riconosce con `!mine && ev.result.to === ui.me.pid`
  (se ha l'app chiusa riceve una notifica push). Le **carte momento** non hanno un evento loro (arrivano dentro le azioni di altri moduli
  o nel tick): ogni novità va in `s.collection.log` con un numero `n` crescente (`s.collection.seq`). `unseen(s, pid)` → le voci per quel
  giocatore non ancora viste (regali ricevuti `{ kind:'gift', pid: chi regala, to, cards:[id] }`, momenti `{ kind:'momento', pid:null, pids:[...], cards:[id] }`);
  `ui.act('collection.seen', { n })` (o `{}` = tutto) le segna viste (sincronizzato tra i telefoni). Le voci `open`/`craft` hanno `pid` e `cards`.
- `by[pid].free` / `bonus` = 1 se quella bustina del giorno `day` è già stata aperta. `open` ritorna anche `which: 'free'|'bonus'` e `best` (la carta più rara).
- `packsLeft(s, t, pid)` → `{ free, bonus, nextAt, bonusWaiting }`: `nextAt` = la prossima mezzanotte della coppia; `bonusWaiting` = la bonus di oggi
  non è ancora sbloccata (manca la cura di uno dei due, o l'altro giocatore).
- `canCraft`/`canGift` ritornano un booleano; per il motivo e il costo: `craftCheck(s, pid, id)` → `{ ok, cost, why }`, `giftCheck(s, pid, id)` → `{ ok, to, why }`.
  Altro: `countIn(s, pid, id)`, `craftable(s, id)`, `bornHere(s, sp)`, `packPool(s)`, `rollPack(s)`, `DUST`, `PACK`, `RULES` (`craftMult`).
- Numeri definitivi (più lenti degli esempi, vedi BALANCE.md "Carte"): polvere 1/2/5/12/24/60, creare = ×20 (20/40/100/240/480/1200).
- I doppioni restano come copie (per regalarli) e in più danno polvere; il regalo non dà polvere a nessuno.
- Le azioni non danno esperienza tramite `noXp` (nuovo campo del modulo, letto da `js/features/index.js`); solo `seen` è `quiet` per il server,
  così bustine, creazioni e regali si salvano subito e il regalo manda la push.
