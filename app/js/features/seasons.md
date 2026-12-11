# Le stagioni vere (tappa 26): il contratto

L'utente ha chiesto: **niente funzioni nuove oltre alle stagioni**, più migliorie di sistema e più qualità grafica.
Quindi questa tappa approfondisce ciò che c'è già (stagione dal mese, meteo vero della città da `s.place` → `s.weather`,
cortile della tappa 22, armadio che si cambia da solo) e lo rende vivo e bello. Niente nuove valute, negozi o minigiochi.

Leggete prima `js/features/README.md` (soprattutto "Fotogrammi e batteria") e guardate in `js/art.js` `skyEnv`, `roomMarkup`,
il cortile (`yardTree`, `yardLawn`, `poolMarkup`, `yardMarkup`…), in `js/features/wardrobe.js` `autoChange`, in `js/sim.js`
`weatherKind` / `currentWeather`, in `server/core.js` `refreshWeather`, e in `js/app.js` la scheda Opzioni dove si sceglie la città.

## Cosa deve succedere
1. **Il tempo si vede ovunque**, non solo nel quadratino della finestra:
   - pioggia: gocce che scendono davanti alla finestra e, nel cortile, su tutta la scena; gocce sul vetro; dopo la pioggia
     **pozzanghere** nel cortile (restano qualche ora, poi si asciugano) e, se torna il sole di giorno, un **arcobaleno** per un po';
   - temporale: cielo scuro, lampi leggeri (niente flash fastidiosi, rispettate `prefers-reduced-motion`), il cucciolo un po' impaurito
     (se c'è già un'espressione adatta, usatela);
   - neve: fiocchi che cadono, **la neve che si accumula** nel cortile (sul prato, sullo steccato, sull'albero, sulla piscinetta chiusa)
     e sul davanzale; il giorno dopo si scioglie piano; brina agli angoli del vetro d'inverno;
   - nebbia: velo morbido; vento d'autunno: foglie che volano.
2. **Le stagioni si vedono in casa e fuori**: d'inverno davanzale con neve e luce calda della lampada la sera; primavera rami fioriti e
   farfalle; estate sole forte, finestra luminosa, lucciole la sera nel cortile; autunno foglie che cadono e mucchi di foglie nel cortile.
3. **Il cucciolo vestito per il tempo che fa** (anche senza vestiti comprati): quando è **fuori** (cortile, e nella scena di ritorno
   dalla passeggiata se c'è) e piove ha **impermeabile giallo, stivaletti e un ombrellino**; quando fa freddo (< 8°) **cappellino e
   sciarpa**; con sole e caldo (≥ 26°) **cappello di paglia o occhiali**. In casa se li toglie (l'impermeabile appeso all'attaccapanni o
   vicino alla porta, gli stivaletti sotto). È uno strato "meteo" sopra il disegno, che **non tocca l'armadio**: se il cucciolo indossa
   già qualcosa nello stesso posto (armadio), vince l'armadio. Deve funzionare per tutte le 20 specie e tutte le età (usate gli stessi
   punti di aggancio di testa/collo che usa l'armadio: `head.top`, `hatDy`, ecc.; controllate 3-4 specie molto diverse).
4. **Il cucciolo reagisce**: nel cortile salta nelle pozzanghere, prende i fiocchi con la lingua, si scuote dopo la pioggia
   (piccole animazioni o fumetti, rari, non ad ogni fotogramma); una frase ogni tanto sul tempo vero ("Fuori nevica! Posso uscire?").
5. **Senza città** (nessun `s.place`): un tempo **finto ma credibile** per stagione, deterministico per giorno (`S.rnd` o un hash della data,
   uguale sui due telefoni), così le stagioni si vedono lo stesso; un invito gentile, una volta sola, a scegliere la città nelle Opzioni.
6. Le regole che servono (pozzanghere, neve accumulata, tempo finto) vanno nello stato condiviso o si calcolano in modo puro da data e
   meteo, così i due telefoni vedono la stessa cosa. Pochissimo stato, niente salvataggi a ogni minuto.

## Qualità grafica degli ambienti (stessa tappa, stesso agente)
Già che toccate stanza e cortile, alzate la qualità: luce e ombre morbide (gradienti, ombre di contatto sotto mobili e cucciolo),
il pavimento e le pareti meno piatti, la finestra con un po' di profondità, il cielo con sfumature più ricche all'alba e al tramonto.
Stesso stile morbido e tondo del gioco, vettoriale. Nessun calo di prestazioni: il disegno della stanza non deve rifarsi a ogni fotogramma
(guardate come `view.roomKey` evita i ridisegni) e le animazioni sono CSS leggere, ferme quando l'app è nascosta.

## File
- **Vostri**: `js/art.js` (stanza, cortile, cielo, meteo, strato "meteo" del cucciolo), `js/features/seasons.js` e `js/ui/seasons.js` (nuovi, se servono:
  regole e disegni del tempo), registrazioni in `js/features/index.js` e `js/ui/index.js`, `tests/seasons.test.mjs` (nuovo), `css/style.css`
  (solo per le animazioni del tempo), `js/features/wardrobe.js` solo se serve per far convivere armadio e strato meteo.
- **Non toccate**: `server/*` (tranne una correzione minima indispensabile, da scrivere nel resoconto), `js/features/story.js`, `js/ui/story.js`,
  `js/features/insieme.js`, `js/ui/insieme.js`, `js/ui/cards.js`.
- Un altro agente fa in parallelo l'analisi di sistema e può correggere bug in altri file: se trovate un bug fuori dai vostri file,
  scrivetelo nel resoconto invece di correggerlo.

## Come si prova
- Server vostro: `PORT=5184 node server/node.mjs` dalla cartella `app` (mai 5173; non cancellate `app/server/data`, lo pulisco io).
  **Mai** aprire il sito vero `nido.ournest.workers.dev`.
- Nido di prova via fetch: `POST /api/nests {name,color,tz}`, `POST /api/nests/CODE/join {name,color}`, poi
  `POST /api/nests/CODE/act {type:'warm', args:{ms:3000}}` 12 volte per ciascun giocatore (intestazioni `X-Nido-Pid` / `X-Nido-Token`)
  e `{type:'hatch', args:{name}}`; credenziali in `localStorage['nido.creds.v2'] = {code,pid,token}`; ricarica.
- Per vedere tutti i tempi e le stagioni senza aspettare: preparate una pagina di prova in `design/` (come `design/poster.mjs`) che disegna
  stanza e cortile per ogni stagione × tempo × giorno/notte con il vero `art.js`, e guardatela nel browser. Controllate su un telefono
  (375×812) e tornate a desktop alla fine.
- `node --test tests/` dalla cartella `app` deve restare tutto verde.
