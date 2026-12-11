# Si parte dalle basi e si cresce (tappa 27): il contratto

La richiesta dell'utente, con le sue parole: *"dato che inizia a starci un bel po' di roba, metti i livelli e si bloccano
cose: per le passeggiate piano piano si sbloccano posti con i livelli, o cose propedeutiche, o per fare sfilate o per
accedere alla palestra o altre funzioni del gioco; si parte base e poi si cresce."*

Nido ha già tutto (cucina, passeggiate, orto, casa, cortile, carte, storia, giochi in due, palestra, trucco, sfilate, …):
questa tappa **non aggiunge funzioni**, decide **quando** ciascuna si apre, così all'inizio il gioco è semplice e poi cresce.

Leggete prima `js/features/README.md`, `js/features/life.js` (esperienza, `levelOf`, `xpFor`, livello del nido in `s.life.nest`),
`js/features/guide.js` (il catalogo di tutte le funzioni e le carte "Novità"), `js/features/index.js` (come le azioni passano dai
moduli, gli hook come `adultGates`), `BALANCE.md`, e i moduli che aprono le funzioni nell'interfaccia (`js/app.js`, `js/ui/*.js`).

## Le regole
- **Quale livello**: il **livello del nido** (`levelOf(s.life.nest)`, la somma dell'esperienza di tutti i cuccioli), così quando
  arriva un cucciolo nuovo (dopo il matrimonio) niente si richiude. Dove si parla di sblocchi, dite "livello del nido" e mostratelo
  in modo chiaro accanto al livello del cucciolo se sono diversi.
- **La tabella degli sblocchi** (una sola, esportata, scritta anche in `BALANCE.md`): ogni voce `{ id, label, level, needs?, hint }`.
  Proposta di partenza (aggiustatela guardando la curva: liv. 2 il primo giorno, liv. 5 in una settimana, liv. 10 in un mese):
  - liv. 1: cibo, bagno, nanna, coccole, palla, bacheca, armadio, negozio di base, calendario di coppia, il meteo;
  - liv. 2: la cucina, la passeggiata al **parco**;
  - liv. 3: le carte (bustina del giorno), bolle e nascondino, la **panetteria**;
  - liv. 4: la storia a capitoli, l'orto, arredare la casa, le foto ricordo;
  - liv. 5: il cortile, giochiamo insieme, xilofono e tira la corda, il **lago**;
  - liv. 6: la palestra, il **mercato dei fiori**, i trucchi;
  - liv. 7: il trucco (specchio);
  - liv. 8: la **collina**, la Vetrina Rarità;
  - liv. 9: le sfilate.
  **Cose propedeutiche** (`needs`), poche e chiare, per esempio: le sfilate richiedono anche almeno un trucco fatto e un vestito;
  il lago richiede anche tre passeggiate fatte; la collina una passeggiata al lago. Mostrate sempre cosa manca ("Manca: 2 passeggiate").
- **Niente deve restare bloccato da uno sblocco**: controllate tutto ciò che *chiede* una funzione e adattatelo, in particolare
  i **passi della storia** (`js/features/story.js`: il capitolo n si apre dopo 7·(n−1) giorni, verificate che le funzioni dei suoi passi
  siano già aperte a quel punto con un gioco normale, oppure che il passo accetti un'alternativa), le **missioni della settimana**
  (`js/features/events.js`: non proporre missioni su funzioni chiuse), le carte Novità della guida (mai una carta su una funzione chiusa),
  i premi che portano a funzioni chiuse, i tesori delle passeggiate legati a posti chiusi.
- **Il server decide**: le azioni di una funzione chiusa vengono rifiutate gentilmente dal server ("Si apre al livello 6 del nido"),
  così i due telefoni sono sempre d'accordo; l'interfaccia mostra la stessa cosa prima ancora di provarci.
- **I nidi che esistono già** (la coppia gioca da qualche giorno): **niente di ciò che hanno già usato si richiude**. Alla prima volta
  che il server vede un nido senza lo stato degli sblocchi, segna come già aperto tutto ciò che risulta usato (contatori, stato dei moduli,
  passeggiate fatte per posto, ecc.) oltre a ciò che il livello attuale apre. Scrivetelo nei test.
- **I test esistenti** non vanno indeboliti: trovate un modo pulito perché i nidi di prova dei test vecchi non siano bloccati (per esempio
  gli sblocchi attivi solo quando `s.levels` esiste, che il server crea per i nidi nuovi e per quelli vecchi alla prima lettura), e scrivete
  test nuovi per gli sblocchi in `tests/levels.test.mjs`.

## L'interfaccia
- Le funzioni chiuse si vedono come **"in arrivo"** (lucchetto morbido, "Liv. 6"), non spariscono: nel menu Gioca, nelle icone a destra della
  stanza (carte, mappa, porticina del cortile…), nella scelta della meta della passeggiata (i posti chiusi con il lucchetto e cosa manca),
  in "Tutte le funzioni" del Diario. Ma all'inizio non riempite lo schermo di lucchetti: mostrate le prossime 2–3 cose in arrivo, il resto dopo.
- **Quando si sale di livello e si apre qualcosa**: una piccola festa ("Livello 5! Si apre il cortile") con il disegno della funzione e un
  pulsante "Andiamo!" che la apre; tutti e due i telefoni la vedono (una volta sola per telefono). Le carte Novità della guida arrivano
  dopo lo sblocco, non prima.
- Nella scheda dei livelli (`js/ui/life.js`): la strada degli sblocchi, cosa si è aperto e cosa arriva, con la barra dell'esperienza verso il
  prossimo sblocco.
- Testi in italiano semplice; il cucciolo è maschile ("lo"); i giocatori con parole neutre; mai "Carmela".

## File e prove
- Nuovi: `js/features/levels.js` (tabella, `unlocked(s, id)`, `nextUnlocks(s)`, migrazione, rifiuto delle azioni), `js/ui/levels.js`
  (festa di sblocco, lucchetti, strada degli sblocchi), `tests/levels.test.mjs`. Modifiche mirate dove le funzioni si aprono.
- Server di prova vostro: `PORT=5188 node server/node.mjs` dalla cartella `app` (mai 5173; non cancellate `app/server/data`).
  **Mai** aprire il sito vero. Per far crescere il livello in un nido di prova potete usare l'endpoint dev (`POST /api/nests/CODE/dev`)
  o azioni ripetute nel tempo saltato.
- `node --test tests/` dalla cartella `app` deve restare tutto verde. Non pubblicate.
