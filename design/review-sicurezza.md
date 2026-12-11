# Nido: revisione di sicurezza e robustezza (4 dicembre 2026)

Ambito: server (`server/core.js`, `worker.js`, `node.mjs`, `push.js`), lo stato che viaggia ai telefoni, XSS nel client
(`js/app.js`, `js/ui/*.js`), `sw.js`. Blackjack e burraco esclusi (revisore delle carte).

**Test: `node --test tests/` → 502 test, 497 superati, 0 falliti, 5 "todo"** (exit 0). I 5 todo sono in
`tests/review-security.test.mjs` e riproducono i bachi P1–P5 qui sotto, nei file che non potevo toccare: oggi
falliscono (senza contare come fallimenti), con le patch passano. Verificato su una copia dell'app con tutte le patch
applicate: 502 test, 497 superati + i 5 todo superati, 0 falliti. Dopo aver applicato le patch, togliere `{ todo: … }`.

File toccati da questa revisione: solo `tests/review-security.test.mjs` (nuovo). Nessuna correzione serviva in `js/ui/`.

## Come ho controllato

- Lettura completa di core.js, worker.js, node.mjs, push.js, archive.js, sw.js; app.js (rete, eventi, fogli, benvenuto,
  diario); sim.js (azioni di base); le azioni dei 31 moduli dove serviva.
- Fuzzer delle azioni (scratchpad, non nel progetto): per ogni azione (22 di base + 97 dei moduli) scopre quali argomenti
  legge (Proxy) e li riempie con valori strani passati da JSON come farebbe la rete (`"__proto__"`, `"constructor"`,
  `"toString"`, numeri enormi, elenchi lunghi, oggetti con `__proto__`, testi da 6 KB). Su un nido nuovo, su un uovo e su un
  nido "vissuto" 30 giorni (tools/bigstate.mjs), con le partite già aperte. Controlla: 500, Object.prototype inquinato,
  NaN o funzioni nello stato, crescita, e che dopo il nido regga 2 ore sul server e 3 ore sul telefono (stato leggero
  passato da JSON). ~22.000 prove. Poi prove mirate su 49 casi "un argomento cattivo, gli altri giusti".
- Crescita: 14 azioni ripetute 300 volte con testi lunghi: dati del nido e stato che viaggia restano limitati (i rid al
  massimo ~25 KB).
- XSS: due scanner su tutti i template (`${…}` con dati forse dell'utente, e `${…}` dentro un attributo) e revisione a mano
  di ogni riga segnalata; poi un controllo vero: 65 hook `diary`/`drawItems`/`diaryTiles`/`diaryPages` dei moduli con uno
  stato ostile (nomi, nome del cucciolo, bigliettini, risposte, messaggi, didascalie, titoli, città, diario con
  `<img src=x onerror=…>"'&`), più toast e fogli prodotti da 204 eventi finti dell'altro telefono: nessun HTML crudo.
- Worker e Durable Object con il ctx finto dei test (nessun server avviato, niente browser, niente servizi esterni,
  `server/data` mai toccato).

## Risultati, dal più grave

### P1. Il limite dei nidi nuovi (GateDO) si aggira con `/api/nests/<CODICE>/create` — media, CONFERMATO

`server/worker.js:293-299`. Il Worker inoltra al Durable Object qualsiasi `/api/nests/<CODICE>/<op>`; il DO accetta l'op
`create` (`worker.js:142`), che dovrebbe arrivare solo dalla creazione interna dopo il portinaio. Da fuori:
`POST /api/nests/ABCDEF/create?code=ABCDEF` crea un nido senza passare da GateDO, con il codice scelto da chi chiama
(anche diverso dal nome del DO, o `null` senza `?code`), e ogni nido programma subito le sue sveglie.
Prova: stesso indirizzo, dopo il 429 del portinaio: 10 nidi su 10 creati per la via diretta (scratchpad `verify.mjs`,
`gate-bypass.mjs`; test todo "P1"). Effetto: la protezione della tappa 29 non vale; chiunque può riempire la quota gratuita
di Durable Object (che è di tutto l'account, quindi anche del vostro nido).

Patch, `server/worker.js`:

```js
// vecchio
    const code = normCode(parts[2]);
    if (code.length !== 6) return json(404, { error: 'Nessun nido con questo codice.' });
    const stub = env.NEST.get(env.NEST.idFromName(code));
// nuovo
    const code = normCode(parts[2]);
    if (code.length !== 6) return json(404, { error: 'Nessun nido con questo codice.' });
    // "create" lo chiama solo questo Worker, qui sopra e dopo il portinaio: da fuori un nido nasce solo con POST /api/nests
    if (parts[3] === 'create') return json(404, { error: 'Non trovato.' });
    const stub = env.NEST.get(env.NEST.idFromName(code));
```

(`parts` viene dall'URL già normalizzato, quindi `..`, `%2e%2e` e `\` non lo aggirano; l'op del DO è proprio `parts[3]`.)

### P2. Un abbonamento alle notifiche con chiavi rotte spegne le notifiche di tutti, per sempre — media-bassa, CONFERMATO

`server/push.js:70-71` e `server/core.js:432-443`. `validSubscription` controlla solo la lunghezza di `p256dh` (65 byte).
Una chiave di 65 byte che non è un punto della curva P-256 passa; poi `encrypt()` lancia `DataError` **fuori** dal `try`
di `sendPush`, quindi `deliver()` si interrompe: nessuna notifica parte (nemmeno all'altro, se viene dopo), l'abbonamento
non viene mai tolto (solo i 404/410 lo tolgono) e ogni giro di avvisi fallisce di nuovo. `test-push` dà 500.
Serve un telefono (o un browser difettoso) che registri quella chiave: Apple non lo fa, ma basta una volta.
Prova: `push-badpoint.mjs` e `verify.mjs` (prima: "deliver lancia DataError, 0 richieste"; dopo: "1 consegnata,
abbonamento rotto tolto"); test todo "P2".

Patch, `server/push.js`:

```js
// vecchio
export async function sendPush(sub, payload, keys, opts = {}) {
  const body = await encrypt(sub, JSON.stringify(payload));
// nuovo
export async function sendPush(sub, payload, keys, opts = {}) {
  let body;
  // chiavi dell'abbonamento che non si possono usare (p256dh fuori dalla curva): non funzionerà mai, va tolto
  try { body = await encrypt(sub, JSON.stringify(payload)); } catch { return { status: 0, gone: true }; }
```

Patch, `server/core.js` (in `deliver`):

```js
// vecchio
        const r = await sendPush(sub, payload, this.data.vapid, { ...opts, topic: m.tag });
        if (r.gone) this.removeSubscription(m.pid, sub.endpoint);
// nuovo
        let r;
        // un abbonamento che fa errore non ferma le notifiche degli altri
        try { r = await sendPush(sub, payload, this.data.vapid, { ...opts, topic: m.tag }); } catch (e) { console.error('notifica', e); continue; }
        if (r.gone) this.removeSubscription(m.pid, sub.endpoint);
```

### P3. Argomenti con i nomi di Object.prototype rompono lo stato — media-bassa, CONFERMATO

Le tabelle dei moduli sono oggetti normali: `DEST["__proto__"]`, `GIFT["constructor"]`, `KINDS["toString"]` "esistono".
Serve una richiesta fatta a mano da uno dei due giocatori (l'app non manda mai questi valori), ma l'effetto resta:

| Azione | Riga | Con `"__proto__"`, `"constructor"`, `"toString"`, `"hasOwnProperty"`, `"valueOf"` |
|---|---|---|
| `duo.gift { kind }` | `js/features/duo.js:385` | accettata, `s.coins = NaN`. Su Cloudflare il NaN si salva (structured clone): da lì ogni `coins < prezzo` è falso, **tutto è gratis per sempre**; ai telefoni arriva `null`. Non si torna indietro. |
| `walk.start { dest }` | `js/features/walk.js:197` | accettata, `away.until = NaN`: il cucciolo resta "a passeggio" per sempre sul server (diario: "ha portato Gnocco undefined."). Si rimedia solo con "richiamalo" (walk.call). |
| `gym.start { kind }` | `js/features/gym.js:325` | accettata, `live.until = NaN`: allenamento bloccato finché chi l'ha avviato non annulla. |
| `tricks.try { trick }` | `js/features/tricks.js:100` | 500 (TypeError a riga 104). |
| `cook.bake { recipe }` | `js/features/cook.js:49` | 500 (TypeError in `Object.entries`). |

Prova: `fuzz-actions.mjs`, `fuzz2.mjs`, `targeted.mjs`, `impact.mjs`, `verify.mjs` (prima: 500 o NaN in tutti e 25 i casi;
dopo: 25 rifiutate con `ok: false`, niente NaN); test todo "P3". Gli altri moduli usano già `isItem`/`has`/elenchi chiusi
(home, wardrobe, beauty, shop, garden, events, calendar, guide, mind, yard, story, collection, insieme: provati, ok).

Patch (una riga per file):

```js
// js/features/tricks.js — vecchio
  const def = byId[id];
// nuovo
  const def = Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null; // "__proto__", "constructor"…: non sono trucchi

// js/features/cook.js — vecchio
export function canBake(s, id) {
  const b = BASICS[id];
// nuovo
export function canBake(s, id) {
  const b = Object.prototype.hasOwnProperty.call(BASICS, id) ? BASICS[id] : null; // non "__proto__", "constructor"…

// js/features/walk.js — vecchio
  const d = DEST[args && args.dest];
// nuovo
  const d = args && Object.prototype.hasOwnProperty.call(DEST, args.dest) ? DEST[args.dest] : null; // non "__proto__"…

// js/features/duo.js — vecchio
  const g = GIFT[args && args.kind];
// nuovo
  const g = args && Object.prototype.hasOwnProperty.call(GIFT, args.kind) ? GIFT[args.kind] : null; // non "constructor"…

// js/features/gym.js — vecchio
  if (!KINDS[kind]) return no('Questo esercizio non c\'è.');
// nuovo
  if (!Object.prototype.hasOwnProperty.call(KINDS, kind)) return no('Questo esercizio non c\'è.');
```

(Un controllo unico in `Room.act` che rifiuti questi nomi in tutti gli argomenti sarebbe più largo, ma cambierebbe la
risposta che `tests/stage26.test.mjs` si aspetta per i turni: per questo propongo le cinque righe.)

### P4. Le note `.md` sono file pubblici, e BALANCE.md elenca i segreti per Carmela — bassa (ma conta per voi), CONFERMATO

`.assetsignore` esclude solo `README.md`: su Cloudflare chiunque apre `/BALANCE.md`, `/ROADMAP.md`, `/QA-REPORT.md` e
`/js/features/{collection,levels,seasons,story}.md`. **BALANCE.md descrive tutti e otto i segreti** ("il bigliettino col
nome Carmela", la canzone, le caramelle mou…), ROADMAP.md li riassume, e quattro file nominano Carmela. L'app non usa
nessun `.md` (tools/stamp.mjs li lascia già fuori dalla copia del service worker).
Prova: `verify.mjs` (prima: 7 `.md` pubblici, 4 con "Carmela"; dopo: nessuno); test todo "P4".

Patch, `.assetsignore` (aggiungere una riga dopo `README.md`):

```
README.md
*.md
```

### P5. Server del PC su Windows: `/Server/…` e `/server%5C…` arrivano in `server/`, anche a `server/data/nests.json` — media (solo in casa), CONFERMATO

`server/node.mjs:214-222`. `PRIVATE.includes(top)` confronta il primo pezzo dell'indirizzo con le maiuscole e divide solo
su `/`; su Windows il disco non distingue le maiuscole e `\` (`%5C`) separa le cartelle. Il server ascolta su `0.0.0.0`:
chiunque sulla stessa Wi-Fi, mentre è acceso, legge `/Server/data/nests.json` (token di tutti, chiavi VAPID private,
abbonamenti, impronte delle chiavi di recupero) o `/server%5Ccore.js`, `/Tests/…`, `/tools%5Cstamp.mjs`.
Prova (la funzione `files()` vera letta dal sorgente, con un `readFile` finto che non legge niente): `node-files.mjs`,
`verify.mjs` (prima: 7 percorsi privati serviti; dopo: nessuno, e `/`, `/js/app.js`, `/sw.js`, le icone sì); test todo "P5".
Su Cloudflare non succede (server/ non viene caricato).

Patch, `server/node.mjs` (tre pezzi; si servono solo i file dell'app, come su Cloudflare):

```js
// vecchio
import { extname, join, normalize, sep } from 'node:path';
// nuovo
import { extname, join, normalize, relative, sep } from 'node:path';

// vecchio
const PRIVATE = ['server', 'tests', 'tools', 'node_modules', '.wrangler'];
// nuovo
// I file dell'app, come su Cloudflare (tools/stamp.mjs): la pagina, sw.js, il manifest e le cartelle css, js, icons.
const PUBLIC_FILES = ['index.html', 'sw.js', 'manifest.webmanifest'], PUBLIC_DIRS = ['css', 'js', 'icons'];

// vecchio (in files())
  const top = path.split('/').filter(Boolean)[0];
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || PRIVATE.includes(top)) {
// nuovo
  // Si guarda il file vero, non l'indirizzo: su Windows "/Server/…" o "/server%5C…" (il disco non distingue le maiuscole
  // e "\" separa le cartelle) superavano l'elenco delle cartelle vietate, fino a server/data/nests.json con tutti i token.
  const rel = relative(root, file).split(sep);
  const pub = rel.length === 1 ? PUBLIC_FILES.includes(rel[0]) : PUBLIC_DIRS.includes(rel[0]);
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !pub) {
```

### Basse e note (nessuna urgenza)

6. **Cose "in busta chiusa" che viaggiano già** (bassa, CONFERMATO, `sealed.mjs`): la risposta dell'altro alla domanda
   del giorno (`s.duo.q.ans`) e il messaggio di un regalo non ancora scartato (`s.duo.gifts[].msg`) sono nello stato che
   arriva a tutti e due i telefoni: con gli strumenti per sviluppatori si leggono prima del tempo. Anche `s.seed` viaggia:
   chi sa programmare può prevedere le estrazioni a caso. È il prezzo della simulazione uguale sui due telefoni; per
   chiuderlo servirebbero viste diverse per giocatore (la diretta oggi manda un messaggio unico). Le carte in mano le ha
   viste il revisore delle carte.
7. **Chiave di recupero: il blocco dei 15 minuti lo fa scattare chiunque conosca il codice del nido** (bassa, CONFERMATO,
   `core.js:252`): 5 chiavi sbagliate bloccano anche il rientro vero. Se mai servisse: contare i tentativi per rete
   (impronta dell'indirizzo, come GateDO) invece che per nido.
8. **GateDO conta l'indirizzo IPv6 intero** (bassa, `worker.js:255`): con un /64 si hanno infiniti "indirizzi"; resta il
   tetto di 40 nidi al giorno, che però chiunque può esaurire (si bloccano i nidi nuovi per quel giorno, non il vostro).
9. **Il rid non controlla il tipo di azione** (bassa, CONFERMATO, `core.js:335-338`): lo stesso rid mandato per un'altra
   azione rimanda il risultato della prima e non la fa. L'app non lo fa mai (la chiave di `unsure` contiene il tipo).
   Patch facoltativa P6 (provata con tutti i test):
   ```js
   // vecchio
         if (old) return { result: old.result || { ok: true }, event: null, again: old };
   // nuovo
         if (old && (!old.type || old.type === type)) return { result: old.result || { ok: true }, event: null, again: old }; // lo stesso rid per un'altra azione non la "salta"
   ```
10. **Città del meteo senza tetto di lunghezza** (nota, `core.js:185`): nome e regione arrivano da Open-Meteo così come
    sono (escapati bene nell'interfaccia). Patch facoltativa P7:
    ```js
    // vecchio
      return { name: g.name, region: g.admin1 || g.country || '', lat: Math.round(g.latitude * 100) / 100, lon: Math.round(g.longitude * 100) / 100 };
    // nuovo
      return { name: String(g.name || '').slice(0, 60), region: String(g.admin1 || g.country || '').slice(0, 60), lat: Math.round(g.latitude * 100) / 100, lon: Math.round(g.longitude * 100) / 100 };
    ```
11. **Il token nella diretta va nell'indirizzo** (nota): `EventSource` non manda intestazioni, quindi `events?pid=…&token=…`;
    può finire nei log delle richieste di Cloudflare. Accettabile per due persone; volendo, un biglietto a scadenza breve.
12. **Nessuna intestazione di sicurezza sui file** (nota): niente CSP, `X-Content-Type-Options`, `frame-ancestors`.
    L'app oggi non ha XSS, quindi è solo una cintura in più; un file `_headers` in app/ lo farebbe, ma `index.html` ha un
    `onload` in linea (i caratteri di Google) che una CSP severa blocca: da provare su un iPhone vero prima.
13. **La diretta si prepara anche senza nessuno collegato** (nota di costo): in `NestDO.broadcast` (`worker.js:86`) e in
    node.mjs il messaggio (avanzamento + stato leggero + JSON di ~35 KB) si calcola a ogni azione anche con zero dirette
    aperte. Basta `if (!this.room || !this.clients.size) return;` all'inizio del callback del Coalescer.

## Controllato e a posto

- **Accessi**: ogni operazione tranne `join`, `recover` e la creazione vuole `pid` + `token` (confronto a tempo costante);
  anche `pulse` ed `events`; `pid` come `__proto__`/`constructor` non passano (test nuovo, 9 op × 8 accessi sbagliati).
- **Segreti**: token dell'altro, chiavi di recupero (e impronte), chiave VAPID privata, abbonamenti, rid, sid e
  `room.data.*` non compaiono mai in risposte, eventi, diretta o stato (test nuovo con due telefoni sul Worker finto).
  `vapidKey` è solo la pubblica.
- **rid** (tappa 29): per giocatore (lo stesso rid di un altro è un'azione nuova), scadono dopo `RID_MS`, al massimo
  `RID_KEEP`, eventi grandi ridotti sotto `RID_EVENT_MAX`, fuori dallo stato; l'ingresso ripetuto ridà lo stesso posto
  solo entro `RID_MS` e solo se il giocatore c'è ancora (test nuovo). Un rid è casuale a 64 bit e non viaggia mai all'altro.
- **liveFor / sid**: salta solo gli eventi di quella pagina; un sid non valido vale null; nessun modo di conoscere il sid
  dell'altro. **rev** e **pulse**: solo chi c'è e il numero, niente stato.
- **abandoned() e avvisi**: nessuna sveglia senza visite, ripartono alla prima apertura; **GateDO**: salva solo l'impronta
  con il sale del giorno, lascia passare se si rompe (come voluto).
- **Corpi delle richieste**: 64 KB sul Worker (413), 20 KB sul PC; un corpo non oggetto vale `{}`.
- **Crescita**: tutte le liste hanno un tetto (bigliettini 20, regali in consegna, foto, date, `guide.seen`, rid, join,
  `recoverFails`, abbonamenti 3 a testa).
- **CORS**: nessuna intestazione `Access-Control-*`, e l'accesso è con intestazioni proprie, niente cookie: niente CSRF.
  **SSRF**: le notifiche partono solo verso i servizi push veri (`validSubscription`).
- **XSS** (`js/app.js`, `js/ui/*`): nessun punto sfruttabile. Tutti i testi liberi (bigliettini, risposte, messaggi dei
  regali, didascalie, titoli del calendario, città, nomignoli) passano da `esc`/`ui.esc`, anche negli attributi
  (`title`, `aria-label`, `value`, `placeholder`, `alt`); la nuvoletta, i suggerimenti e il tutorial usano `textContent`;
  i colori dei giocatori sono solo quelli di `S.COLORS`; le foto sono `data:` con `encodeURIComponent`; le notifiche del
  service worker sono solo testo. L'interfaccia non conta sulla pulizia dei nomi fatta dal server (il test nuovo mette
  `<img onerror>` anche nei nomi e nel nome del cucciolo).
- **sw.js**: non intercetta richieste non GET, `/api/` né altre origini; sul sito vero risponde solo con la copia della
  versione in uso (l'elenco `FILES`) o con la rete, senza salvare altro: nessun dato di un nido può finire a un altro.
  La copia delle risposte reindirizzate e il ripiego sulla pagina per le navigazioni offline vanno bene.

## Come applicare e verificare

1. Applicare P1–P5 (le facoltative P6–P7 se volete). Ogni "vecchio" compare una sola volta nel suo file.
2. `node --test tests/`: i 5 test "P1"…"P5" di `tests/review-security.test.mjs` passano da ⚠ a ✔; togliere i `{ todo: … }`.
3. Lo stesso prima/dopo, fuori dal progetto: gli script sono nella scratchpad di questa sessione
   (`C:\Users\olivi\AppData\Local\Temp\claude\32f622e169a0f32a\d80e728e-475d-475d-80b6-5e46af6ecbc9\scratchpad\`):
   `patches.mjs` (le patch), `apply-patches.mjs` (le applica a una copia), `verify.mjs` (scenari su `orig/` e `patched/`).
