# La storia a capitoli (tappa 24): il contratto tra regole e disegni

Due agenti lavorano insieme. Ognuno tocca SOLO i suoi file. Leggete prima `js/features/README.md` (come si fa un modulo,
hook, azioni, "Fotogrammi e batteria") e guardate `js/features/calendar.js` + `js/ui/calendar.js` (tappa 23) come esempio
recente di modulo completo con carte-momento proprie.

| Chi | File suoi | Cosa fa |
|---|---|---|
| **Regole** | `js/features/story.js` (nuovo), `js/features/index.js` (registrazione), `js/features/collection.js` (solo per aggiungere le 8 carte della storia al catalogo e il modo di darle), `tests/story.test.mjs` (nuovo), eventuali test di collezione da aggiornare (il totale delle carte cambia), `BALANCE.md` (sezione Storia) | stato, sblocco settimanale, passi, premi |
| **Disegni e interfaccia** | `js/ui/story.js` (nuovo), `js/ui/index.js` (registrazione), `js/ui/cards.js` (solo l'arte delle 8 carte della storia), `js/features/guide.js` + `js/ui/guide.js` (una voce in Novità/"Tutte le funzioni"), `css/style.css` solo se serve davvero (meglio CSS dentro il modulo, come fanno gli altri) | la mappa, le scene dei capitoli, la lettura, i festeggiamenti |

Nessuno dei due tocca `js/sim.js`, `js/app.js`, `js/art.js`, `server/*` se non è indispensabile; se lo è, una modifica minima e la si scrive nel resoconto.

## L'idea
Il cucciolo trova una **mappa strappata** del "Paese di Nido". Ogni settimana si sblocca un capitolo nuovo, da vivere in due.
Ogni capitolo ha una piccola storia (3–5 pagine brevi, tenere, in italiano semplice, il cucciolo è maschile "lo", i giocatori
con parole neutre e i loro nomi veri da `s.players`) e **3 passi** da fare giocando normalmente. Finito il capitolo: un pezzo
di mappa, zampette, e una **carta esclusiva** della storia. Niente punizioni: se saltate una settimana, il capitolo vi aspetta.

Otto capitoli (titoli e luoghi indicativi, migliorabili):
1. **La mappa strappata** – nella stanza, sotto il cuscino.
2. **Il bosco dei sussurri** – il parco, un amico del bosco che parla piano.
3. **Il lago delle lucciole** – il lago, di sera.
4. **La panetteria incantata** – i fornelli, una ricetta a quattro mani.
5. **Il mercato dei mille colori** – il mercato dei fiori.
6. **La collina del vento** – la collina, gli aquiloni.
7. **La grotta dei sogni** – la nanna, un sogno condiviso.
8. **Il tesoro del nido** – il finale: il tesoro siete voi due (sobrio, dolce, niente frasi stucchevoli). Premio finale leggendario.

Niente riferimenti a persone reali o a "Carmela": i segreti sono già altrove.

## Regole (agente Regole) — `js/features/story.js`
- Stato in `s.story` (creato pigramente): `{ startedAt, chapter: n (l'ultimo sbloccato), done: { [n]: { at } }, steps: { [n]: { [stepId]: { by, at } } }, seen: { [pid]: n } }`.
- **Inizio**: appena c'è un cucciolo nato (phase 'pet'); `startedAt` = quel momento. Capitolo n sbloccato quando sono passate (n−1) settimane
  dall'inizio **e** il capitolo n−1 è finito (giorno = `S.dateKey(t, s.tz)`, settimana = 7 giorni di calendario della coppia).
- **Passi**: 3 per capitolo, rilevati con `actionHooks` sulle azioni che esistono davvero (guardate i `type` reali: passeggiata verso una
  destinazione, cucinare, fare il bagno, giocare, nanna, xilofono, orto, cortile…). Almeno un passo per giocatore: ogni capitolo
  richiede che **tutti e due** abbiano fatto almeno un passo (se nel nido c'è un solo giocatore, basta lui). Un passo può dire "insieme"
  (es. cucinare a quattro mani, la passeggiata con tutti e due) se il gioco lo sa già riconoscere.
- Azioni (prefisso `story.`): `story.read { n }` (segna letto, per il pallino nuovo; quiet), `story.claim { n }` (ritira il premio del capitolo finito, una volta sola:
  zampette + carta esclusiva a **tutti e due** i giocatori + `S.firstTime(s, 'story.<n>', …)`). In alternativa il premio può arrivare da solo al terzo passo:
  scegliete voi, ma deve esserci un momento di festa visibile sul telefono di chi apre l'app (evento o voce "non vista").
- Esporta funzioni pure per l'interfaccia: `CHAPTERS` (id, n, titolo, luogo, pagine di testo, passi con etichetta e suggerimento), `storyOf(s)`,
  `chapterState(s, t, n)` → `{ locked, unlockAt, steps: [{ id, label, hint, done, by }], complete, claimed }`, `current(s, t)`, `unseenFor(s, pid)`.
- Premio finale (capitolo 8): una carta leggendaria e un oggetto d'arredo esclusivo ("Il baule del tesoro") se il sistema della casa
  permette di regalare un oggetto (guardate `js/features/home.js`/shop); altrimenti solo carta + zampette.
- **Carte**: 8 carte nuove nel catalogo, set `storia`, id `storia:<n>`, `noPack: true` (non escono dalle bustine né si creano con la polvere),
  rarità crescente (raro … leggendario per l'ultima). Aggiornate i test che contano le carte.
- Le azioni di storia non danno esperienza (`noXp`), come le carte.
- Test in `tests/story.test.mjs`: sblocco settimanale, attesa senza punizione, passi di tutti e due, premio una sola volta, carte date a tutti e due, determinismo.
- Bilanciamento in `BALANCE.md`: quante zampette per capitolo (in linea con l'economia esistente).

## Disegni e interfaccia (agente Disegni) — `js/ui/story.js`
- Ingresso: un'iconcina "mappa" nella colonna dei pulsanti a destra della stanza (come carte/calendario), con un pallino quando c'è
  un capitolo nuovo o un premio da ritirare. Più una voce nel Diario/"Tutte le funzioni" e in Novità.
- **La mappa**: un foglio con una pergamena illustrata in SVG (vettoriale, stile del gioco: colori morbidi, contorni gentili), un sentiero
  con 8 tappe; i pezzi di mappa compaiono man mano (i capitoli chiusi sono strappi grigi/nebbia), il vostro cucciolo piccolo sulla tappa attuale
  (`A.petMarkup(sp, expr)` o come fanno gli altri moduli).
- **Il capitolo**: tocco su una tappa → la scena illustrata del capitolo (8 scene SVG diverse, belle, animate con poco CSS), le pagine della
  storia da sfogliare (tap/swipe), poi i 3 passi con chi li ha fatti (colore del giocatore) e il suggerimento per quelli mancanti.
  Capitolo bloccato: "Si apre tra 3 giorni" (o "finite prima il capitolo X").
- Festa a capitolo finito: il pezzo di mappa che vola al suo posto, poi la carta esclusiva con `openCatalogCard` di `js/ui/cards.js`.
- **Arte delle 8 carte** in `js/ui/cards.js` (come le carte-luogo e momento esistenti: `PLACE_ART`/`MOMENT_ART`): una scena per capitolo.
- Rispettate "Fotogrammi e batteria" del README (niente animazioni continue quando il foglio è chiuso; `ui.wake` solo se serve).

## Come si prova
- Ognuno avvia il suo server su una porta sua (Regole 5181, Disegni 5182): `PORT=518x node server/node.mjs` dalla cartella `app`.
  Non usate la porta 5173 e **non cancellate** `app/server/data` (lo pulisco io alla fine).
- Nido di prova via fetch: `POST /api/nests {name,color,tz}`, `POST /api/nests/CODE/join {name,color}`, poi `act {type:'warm', args:{ms:3000}}`
  12 volte per ciascun giocatore e `act {type:'hatch', args:{name}}`; credenziali in `localStorage['nido.creds.v2'] = {code,pid,token}`; ricarica.
  Per far passare il tempo: `POST /api/nests/CODE/dev {jumpHours}`.
- `node --test tests/` deve restare tutto verde.
