# Moduli di Nido

Ogni funzione nuova è un modulo con due file:

- `js/features/<id>.js`: le **regole**. Gira identico sul server (che decide) e sui telefoni.
  Funzioni pure sullo stato: niente DOM, niente rete, niente `Math.random` (usa `S.rnd(s)`), niente `Date.now()` (usa `t`).
- `js/ui/<id>.js`: l'**interfaccia** sul telefono.

## Regole: `js/features/<id>.js`

```js
import * as S from '../sim.js';
export default {
  id: 'tug',
  // Azioni chiamate dal telefono con ui.act('tug.pull', {...}). Il server ha già fatto S.advance(s, t).
  // by = id di chi agisce. Ritornano { ok, say, anim, ...dati }. Gli argomenti vanno validati qui.
  actions: { pull(s, t, args, by) { ... } },
  quiet: ['pull'],          // azioni frequentissime: niente salvataggio immediato né controllo avvisi
  tick(s, t, h) { ... },    // facoltativo: ogni minuto simulato (h = ore trascorse), solo se il cucciolo è a casa
  notify(s, ev, others) { return [{ pid, title, body, tag }]; }, // facoltativo: notifiche push per l'altro
};
```

- Lo stato del modulo sta in `s[id]` (crealo pigramente) o dentro `s.pet[id]` se riguarda il cucciolo.
- Aiutanti da `sim.js`: `S.petReady(s)` (ritorna un risultato di errore o null), `S.res(ok, say, anim, extra)`,
  `S.care(s, t, by, bond)` (conta come cura: azzera abbandono e solitudine, alza il legame), `S.earn(s, n)` (zampette),
  `S.count(p, k)`, `S.habit(s, by, kind)`, `S.firstTime(s, key, t, testo)` (album), `S.log(s, t, testo, kind, by)`,
  `S.clamp(v)`, `S.rnd(s)`, `S.whoName(s, pid)`, `S.hourOf(t, s.tz)`, `S.MIN`, `S.HOUR`, `S.DAY`.
- Statistiche del cucciolo: `s.pet.full/clean/energy/mood/health` (0..100), `s.pet.asleep`, `s.pet.bond[pid]`.
- L'evento mandato all'altro telefono è `{ type: '<id>.<azione>', by, result, args, at }`.

## Interfaccia: `js/ui/<id>.js`

```js
export default {
  id: 'tug',
  games: [{ id: 'tug', label: 'Tira la corda', desc: '...', icon: '<svg viewBox="0 0 40 40">…</svg>', start(ui) { ... } }],
  install(ui) {},                 // una volta all'avvio
  onEvent(ev, ui, mine) {},       // eventi '<id>.*' dal server (mine = l'ho fatto io)
  drawItems(ui) { return ''; },   // SVG in più nella stanza (coordinate della scena 390x560, pavimento y=470)
  frame(ui, t, dt) {},            // a ogni fotogramma; ritorna true finché anima qualcosa (vedi "Fotogrammi" sotto)
  diary(ui) { return ''; },       // HTML in più nel Diario, scheda Stato
};
```

I giochi compaiono nel menu del pulsante **Gioca**. `ui` (vedi `makeUI()` in `js/app.js`) dà accesso a:
`ui.s` (stato), `ui.me.pid`, `ui.presence`, `ui.now()`, `ui.act(type, args, silent)`, `ui.say`, `ui.setAnim`,
`ui.react`, `ui.hearts`, `ui.sparkle`, `ui.star`, `ui.fxAdd(markup, layer, ms)`, `ui.coinFx`, `ui.splash`, `ui.sfx`, `ui.beep`,
`ui.toast`, `ui.toastBy`, `ui.player(pid)`, `ui.partnerId()`, `ui.svgPoint(e)`, `ui.screenPoint(x, y)`,
`ui.petScale(t)`, `ui.petBase()`, `ui.petBox(t)`, `ui.petAge` (neonato, cucciolo, adolescente o adulto: passatelo come `age` a `A.petMarkup` per disegnarlo alla sua età), `ui.view` (posizione `x`, `tx`, `busy`…), `ui.G` (livelli SVG),
`ui.walkTo(x, speed, then)`, `ui.setHint`, `ui.openSheet(html, kind)`, `ui.closeSheet()`, `ui.esc`, `ui.A` (disegni),
`ui.S` (sim), `ui.FLOOR`, `ui.rand`, `ui.clampN`, `ui.store`.

**Prendere i tocchi della scena**: `ui.capture({ down(pt, e), move(pt, e), up(pt, e), end() , hint: '...' })`.
Finché è attivo, i tocchi vanno al gioco e compare il pulsante "Fatto" (che chiama `end()` e rilascia).
`ui.release()` per uscire dal gioco da codice.

## Ganci aggiunti nella tappa 6

**Uscite** (es. la passeggiata). Nelle regole: `away: { walk(s, t, h) { ... } }`. Per far uscire il cucciolo,
un'azione imposta `s.pet.away = { kind: 'walk', from, until, label: 'A passeggio', ... }`. Finché `away.kind` c'è,
la simulazione non fa il tick normale ma chiama il tuo `away[kind](s, t, h)` ogni minuto simulato: sei tu a
decidere cosa cambia (fame, energia…) e a riportarlo a casa (`s.pet.away = null`, poi log, regali…).
Avvisi, azioni normali e nonna sono bloccati mentre è fuori.
Nell'interfaccia: `awayKinds: ['walk']`, `awayHint(ui)` (testo in alto, es. "Al parco, torna alle 18:40"),
`awayButton(ui)` → `{ label, run(ui) }` oppure null (pulsante grande in basso a destra).

**Sul cucciolo**: `petOverlay(ui, p, expr)` ritorna SVG nelle coordinate del cucciolo (0..120: piedi a y=110,
pancia y≈86, occhi y=66 con x 45 e 75, cima della testa y≈30, il "topper" della specie sopra fino a y≈5).
Segue posizione, scala e respiro del cucciolo. Ridisegnato solo quando il testo cambia.

**Stanza**: `ui.HM` (helper dell'arredamento: `HM.layoutOf(s)`, …), `ui.redrawRoom()` forza il ridisegno.

**Foglio "Cibo"**: `foodSection(ui)` ritorna HTML aggiunto in fondo al foglio Cibo; `bindFood(ui, el)` collega i pulsanti.
`ui.openFood()` riapre il foglio. Per riaprirlo dopo un'azione usa `ui.openFood()`.

## Ganci aggiunti nella tappa 7

- Regole: `onHatch(s, t, by)` dopo ogni nascita (l'uovo appena schiuso è in `s.lastEgg`, così si possono leggere dati
  messi dentro l'uovo, es. `s.lastEgg.inherit`). `onVisit(s, t, by, prevSeen)` alla prima apertura (ogni connessione):
  ritorna un testo breve da mostrare a quel giocatore (toast) o null. `S.layEgg(s, t)` depone un uovo nuovo
  (fase 'egg'; puoi aggiungere dati a `s.egg` subito dopo).
- `s.careDay[pid]` = data (AAAA-MM-GG, fuso della coppia) dell'ultima cura di ciascuno, aggiornata da ogni cura.
- Interfaccia: `callName(ui, pid)` ritorna come il cucciolo chiama quel giocatore (nomignolo) o null;
  `ui.callName(pid)` lo usa (saluti, ecc.).

## Rarità, negozio e visite (tappa 8)

- `js/rarity.js`: la scala unica `comune` → `non comune` → `raro` → `rarissimo` → `leggendario` (~1/200 o meno).
  `R.badge(r)` dà il distintivo HTML per le liste, `R.ofItem(d)` la rarità di un oggetto (campo `rarity` o dal prezzo),
  `R.norm('v')` traduce i vecchi codici della passeggiata. Probabilità e tempi in `BALANCE.md`.
- Modulo **shop** (Negozio, si apre toccando le zampette `#coins`): `shop.buy { key, gift? }` compra dalla Vetrina Rarità
  della settimana (`showcase(s, t)`: settimana ISO + nido, uguale ovunque), `shop.staple` la mela di scorta (o quella della nonna).
  Nell'interfaccia `ui.openShop(reparto)` con reparto `vetrina | mercato | casa | armadio | regali`.
- Oggetti `vetrina: true` in `home.ITEMS` / `wardrobe.ITEMS`: non si comprano dai cataloghi normali. Per darli si usano
  `H.grant(s, t, id, by, { price, how })` e `W.grant(s, t, id, by, { price, gift, how })` (`how: 'walk'` = trovato a passeggio, gratis).
  `months: [..]` = in vetrina solo in quei mesi.
- Modulo **rare**: le visite leggendarie di notte (`s.rare.visitor`), con `visitorNow(s, t)`; le foto le ritraggono (`ph.visitor`).

## Diario, Negozio e guida (tappe 10–12)

- **Collezioni nel Diario**: `diaryTiles(ui)` → `[{ id, label, count, icon, section, open, openLabel, empty }]`.
  La tessera apre la scheda `collezioni:<id>` con l'HTML di `diary(ui)` del modulo `section`;
  `open` è una chiave della guida (pulsante in fondo). Un modulo con una tessera non compare più nella scheda Lui.
- `diaryOptions(ui)` (HTML in fondo a Opzioni), `diaryPages = { nome: { title, html(ui) } }` (scheda `opzioni:nome`).
- **Guida**: `ui.guideOpen(key)` e i pulsanti `[data-guide-open="key"]` aprono una funzione (vedi `openFeature`
  in `js/ui/guide.js`); il catalogo delle Novità è `CATALOG` in `js/features/guide.js` (`card.when(s, t, pid)`).
- **Reparti del Negozio**: in `install(ui)` aggiungi `(ui.shopTabs = ui.shopTabs || []).push({ id, label, render(ui), bind(ui, el, run) })`.
  `run(btn, 'modulo.azione', args, done)` chiama l'azione, mostra l'errore o il testo ritornato da `done(r)`.
- **Archivio**: liste che crescono senza fine (registro, foto…) vanno in `js/archive.js`; `ui.archiveCount(nome)` per contarle.
- **Tocchi sulla stanza** senza giocare: `stage.addEventListener('pointerdown', fn, true)` in `install`,
  con `ui.svgPoint(e)`; se il tocco è tuo, `e.stopPropagation()` (vedi `js/ui/garden.js` per i vasi).

## Fotogrammi e batteria (tappa 21)
Il ciclo della stanza va a piena velocità solo quando qualcosa si muove; da fermo fa un fotogramma ogni 200 ms
(e niente del tutto con l'app in background). Per avere fotogrammi pieni:
- `frame(ui, t, dt)` ritorna `true` finché la tua animazione dura (a riposo `dt` può arrivare a 100 ms);
- `ui.wake(ms)`: piena velocità per `ms` millisecondi (`ui.wake()` = un fotogramma subito: utile da `setTimeout` o da un evento del server);
- si accorge da solo di: cucciolo che cammina o cambia posa, sguardo, `drawItems` che cambia, fumetto, `view.capture`, `view.mode !== 'idle'`,
  tocchi, risposte del server, `say`, `setAnim`, `walkTo`, `openSheet`/`closeSheet`.
Le animazioni CSS (respiro, effetti delle rarità) girano comunque. Chi ha un suo `requestAnimationFrame` (carte, cucina) non è toccato.

## Livelli e sblocchi (tappa 27)
Le funzioni si aprono con il livello del nido: tabella unica in `js/features/levels.js` (`UNLOCKS`), contratto in
`js/features/levels.md`, numeri in `BALANCE.md`. Valgono solo se esiste `s.levels`: lo crea il server (`Room.upgrade()`,
chiamato da `node.mjs` e `worker.js` per i nidi nuovi e per quelli di prima alla prima lettura). Senza `s.levels` è tutto aperto.
- Regole: `LV.unlocked(s, id)` (aperta? una volta aperta, per sempre), `LV.lockOf(s, id)` (perché è chiusa: livello, cosa manca,
  la frase), `LV.nextUnlocks(s)`, `LV.soonIds(s)` (le prossime 3, da mostrare "in arrivo").
- Il server rifiuta le azioni di una funzione chiusa prima di chiamarle: gancio `guard(s, t, type, args, by)` di un modulo
  (registrato in `S.actionGuards`). La mappa azione → funzione è `LV.featureOf`: una funzione nuova la aggiunge lì.
- Chi chiede una funzione la adatta: i passi della storia hanno `feature` + `alt` (un'alternativa di base finché è chiusa),
  le missioni il campo `f`, le voci della guida `lock` (niente Novità su una funzione chiusa).
- Interfaccia (`js/ui/levels.js`): `ui.lockOf(id)`, `ui.isSoon(id)`, `ui.lockGate(id)` all'inizio di un "apri" (se è chiusa
  mostra il foglio del lucchetto e ritorna true), `ui.lockSheet(id)`, `ui.gameLock(idDelGioco)`, `ui.partyPending()` (un
  avviso nella stanza aspetta la festa di uno sblocco). I pulsanti della colonna di destra li ordina `js/ui/levels.js`
  (niente buchi per quelli nascosti): un pulsante nuovo va aggiunto alla sua lista `COLUMN`.

## Mini tutorial (tappa 28)
`js/ui/tutorial.js`: pochi passi con una luce morbida sui pulsanti veri, "Salta" sempre visibile, "Rivedi il tutorial" in
Opzioni (`ui.openTutorial()` da codice). Niente stato condiviso: il ricordo è di ciascun telefono (`localStorage`,
`nido.tutorial.<codice>`). Parte da solo su un telefono nuovo per il nido e per un giocatore nuovo (entrato da meno di 3 giorni);
i telefoni che giocavano già vedono una volta sola la carta "Vuoi un giro veloce?". Logica pura esportata e provata in
`tests/tutorial.test.mjs`.
- Un avviso che compare da solo nella stanza chiede prima `ui.tutorialBusy()` (come le feste degli sblocchi) o
  `ui.tutorialBusy('guide')` (le Novità, che dopo il tutorial aspettano anche un po'). Il tutorial, a sua volta, aspetta che
  spariscano i riquadri dell'elenco `BUSY` in `js/ui/tutorial.js`: un riquadro nuovo di quel tipo va aggiunto lì.
- Le prime Novità che spiega (cibo, bagno, gioca e il livello) le segna come viste con `guide.seen`.
- Le sue classi hanno il prefisso `tu-`: una classe generica prende le regole di altri (`.done` è il pulsante Fatto della stanza).

## Carte (tappa 30)
Blackjack (`js/features/blackjack.js`, lui fa il banco) e burraco (`js/features/burraco.js`, voi due e lui in tre, o tu contro
lui). Le carte francesi si disegnano con `js/ui/deck.js` (`face(rank, suit)`, `joker()`, `back()`): un gioco nuovo con le carte
usa quello. Le mosse del cucciolo al burraco le gioca il server dentro l'azione che gli passa il turno (`S.rnd`, uguale per
tutti) e restano in `g.log` (passi numerati): l'interfaccia li racconta con calma togliendo dalla vista i passi non ancora
raccontati. Lo stato è condiviso: l'interfaccia mostra solo la tua mano. Premi, tempi e forza del cucciolo in `BALANCE.md`.
