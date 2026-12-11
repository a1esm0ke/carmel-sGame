# Nido

Un cucciolo da crescere in due, ognuno dal suo telefono. Un server tiene il
nido (uno stato solo per tutti e due), i telefoni lo mostrano e si aggiornano
in tempo reale.

## Provarlo in casa (PC e telefoni sulla stessa Wi-Fi)

```powershell
node server/node.mjs
```

Il server stampa l'indirizzo da aprire sul PC e quello per gli iPhone. Il
primo telefono crea il nido e riceve un codice di 6 caratteri, il secondo lo
inserisce (o apre l'invito con il codice già dentro). Al primo avvio Windows
può chiedere di consentire Node nel firewall. I nidi si salvano in
`server/data/nests.json`.

Nel Diario, scheda Opzioni, ci sono gli strumenti di prova: salti in avanti
di un'ora, sei ore o un giorno, per tutti e due. Per toglierli:
`$env:NIDO_DEV="0"; node server/node.mjs`.

### Nido di prova

Nel Diario, scheda Opzioni, "Nido di prova" chiede un codice. Con quello
giusto il telefono entra in un nido a parte, già pronto: il cucciolo è nato,
tutti i giochi e le funzioni sono aperti, ci sono 5000 zampette e gli
strumenti di prova (anche sul sito vero). In alto c'è la scritta "Nido di
prova". "Torna al nido vero" riporta al vostro nido, che intanto non cambia;
la volta dopo "Vai al nido di prova" rientra senza codice. "Nuovo uovo, da
capo" lo rifà da zero, sempre con tutto aperto. Nel nido di prova le
notifiche sono spente; il nido vero intanto continua a mandarle.
Negli strumenti di prova, "Fallo crescere" mostra le età una tappa alla volta:
cucciolo, adolescente, adulto, la prima uscita, l'amore, la proposta.

Il codice non sta nei file dell'app: il server conosce solo la sua impronta
(`PROVA.hash` in `server/core.js`) e un codice sbagliato non crea niente. Il
codice è in `design/codice-prova.txt`, fuori dall'app. Per cambiarlo, metti in
`PROVA.hash` l'impronta SHA-256 di `nido-prova:` seguito dal codice in
maiuscolo, senza trattini né spazi.

## Notifiche e turni

Il server calcola quando il cucciolo avrà bisogno di qualcosa (fame, cacca,
bagno, nanna, malattia, broncio) e manda la notifica a chi ha il testimone,
anche ad app chiusa. Se dopo 20 minuti (si cambia) il bisogno è ancora lì,
avvisa l'altro. Ognuno ha le sue ore di silenzio (di base 23–7) e al massimo
6 avvisi al giorno, tranne quando è grave. Chi ha l'app aperta non riceve
notifiche. Tutto si regola toccando "Di turno" in alto.

Sull'iPhone le notifiche arrivano solo se:
- Nido è pubblicato con un indirizzo https (cioè su Cloudflare, non dal PC);
- è stato aggiunto alla schermata Home ed è aperto da lì;
- in "Di turno" si tocca "Attiva le notifiche" e si accetta.
Poi "Manda una prova" verifica che tutto arrivi. Ogni nido ha le sue chiavi
VAPID, create dal server: non c'è niente da configurare.

## Cosa c'è dentro

Il cucciolo nasce da un uovo scaldato in due (5 specie più Stellino, quella
segreta), cresce in cinque settimane e diventa adulto in modo diverso a seconda
di come l'avete cresciuto. Ogni funzione è un modulo in `js/features` (regole)
e `js/ui` (interfaccia): l'elenco completo è in `ROADMAP.md`, le probabilità e le
zampette in `BALANCE.md`. In breve:

- cura di tutti i giorni: cibo e cucina, bagnetto, nanna, medicine, la nonna;
- giochi: palla tra telefoni, tira la corda, bolle, nascondino, xilofono, trucchi,
  passeggiata con tesori, trucco e sfilate, palestra;
- la casa: arredamento, armadio, foto ricordo, bacheca dei bigliettini,
  l'orto sul davanzale;
- la coppia: domanda del giorno, regali, serie di giorni, livelli di legame,
  missioni della settimana, feste dell'anno;
- ogni giorno: la ruota della fortuna, un giro a testa (pulsante colorato a destra);
- le collezioni nel Diario (scheda Collezioni) e il Negozio (toccando le zampette).

Ogni festa si vede solo nei suoi giorni. A Natale ci sono l'albero e il regalo sotto l'albero
(25 e 26 dicembre); il calendario dell'Avvento c'è dal 1° al 24 dicembre, a partire dal 2027
(`ADVENT_FROM` in `js/features/events.js`).

Nel Diario, scheda Opzioni, ognuno trova la sua chiave di recupero: serve per
rientrare nel nido da un telefono nuovo. Conviene salvarla nelle Note.

## Giocare da posti diversi: Cloudflare

Serve un account Cloudflare (il piano gratuito basta). Dalla cartella `app`:

```powershell
npx wrangler login
```

```powershell
npx wrangler deploy
```

Wrangler stampa l'indirizzo pubblico (https://nido.<tuo-nome>.workers.dev):
è quello da aprire in Safari e aggiungere alla schermata Home. I nidi creati
sul server del PC non si spostano su Cloudflare: lì si crea un nido nuovo.

## Come è fatto

- `js/sim.js` la simulazione, uguale su server e telefoni: funzioni pure, tutto calcolato dagli orari
- `js/art.js` i disegni SVG
- `js/app.js` l'interfaccia, le animazioni, la sincronizzazione (fetch + EventSource)
- `js/duty.js` turni, ore di silenzio e avvisi: chi avvisare e quando
- `server/core.js` le regole del server: nidi, codici, giocatori, azioni
- `server/push.js` le notifiche Web Push (firma VAPID e cifratura), senza librerie
- `server/node.mjs` il server per il PC; `server/worker.js` quello per Cloudflare
- `js/features/` e `js/ui/` i moduli (contratto in `js/features/README.md`)
- `js/rarity.js` la scala di rarità, `js/archive.js` le collezioni lunghe scaricate a richiesta
- `sw.js` il service worker: sul sito vero l'app si apre dalla copia salvata. L'elenco dei file e la versione li scrive
  `tools/stamp.mjs`, che `npx wrangler deploy` lancia da solo: non serve cambiare niente a mano
- `tests/` i test: `node --test tests/`
