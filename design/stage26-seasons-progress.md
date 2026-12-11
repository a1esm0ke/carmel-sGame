# Tappa 26 (stagioni): diario di lavoro

Contratto: `app/js/features/seasons.md`. Server di prova: porta 5184. Test di partenza: 394 verdi.

## Piano (deciso dopo l'esplorazione)
- `js/features/seasons.js` (regole pure): stagione (dic-feb inverno, come art.js/yard.js), tempo finto per nido e per
  fasce di 3 ore (hash di nestSalt + data, copioni per stagione), temperatura finta, memoria minima del tempo vero in
  `s.seasons` (tick: solo quando arriva un campione nuovo `s.weather.at`): episodio di pioggia e di neve {from,to,on}.
  `envOf(s,t)` = { season, wk, temp, fake, puddles 0..1, snow 0..1, snowing, rainbow 0..1, frost 0..1, wind 0..1 }.
  `gearFor(env, outside, wearing, sp, t)` = strato meteo (impermeabile, stivaletti, ombrellino, cappellino+sciarpa <8°,
  paglia o occhiali >=26° col sole); vince l'armadio sullo stesso posto.
- `js/art.js`: `setEnvSource(fn)` (il modulo ui lo installa: app.js non si tocca), `opt.env` per test e pagina di prova;
  cielo più ricco (alba/tramonto), finestra con profondità, gocce sul vetro, brina, neve sul davanzale, arcobaleno,
  nebbia morbida, lampi leggeri; cortile: pozzanghere, neve accumulata (prato, steccato, albero, piscinetta, tetto),
  foglie e mucchi d'autunno, fiori/farfalle in primavera, lucciole d'estate; ombre di contatto; `weatherWearMarkup`.
  Id dei gradienti che cambiano: con suffisso dal contenuto (le foto usano roomMarkup nello stesso documento).
  Budget: yardMarkup < 30000 caratteri (test di yard), poche animazioni (strati interi animati, non goccia per goccia).
- `js/ui/seasons.js`: env in cache, petOverlay (strato meteo solo fuori / ritorno dalla passeggiata), drawItems
  (attaccapanni in casa con impermeabile/stivaletti/sciarpa), strato davanti in cortile (G.fx), reazioni rare,
  invito una volta (localStorage) a scegliere la città. Registrato PRIMA di wardrobe in ui/index.js (l'armadio sta sopra).
- `css/style.css`: animazioni ss-* + prefers-reduced-motion.
- `tests/seasons.test.mjs`; pagina di prova `design/stagioni.mjs` → `design/stagioni.html`.

## Fatto
- Esplorazione completa (art.js, app.js drawRoom/drawYard/petOverlay, wardrobe, yard, photos, test esistenti).
- `js/features/seasons.js` (registrato in features/index.js prima di life): fakeAt, weatherAt, record/tick, envOf,
  gearFor, onVisit (invito una volta per giocatore, s.seasons.asked). `tests/seasons.test.mjs`: 10 test verdi.

- (ripresa 3 dic) L'invito non usa più onVisit (rompeva tests/bond.test.mjs: 2 extras invece di 1): ora
  `SE.inviteDue(s,t)` + js/ui/seasons.js lo mostra una volta per telefono (localStorage). bond + seasons verdi.

- art.js: nuova sezione cielo/stanza/cortile incollata (backup del vecchio in scratchpad/art.before26.js),
  import phaseAt/seasonOfMonth; weatherWearMarkup + coatRackMarkup (dopo creatureHatDy); ombre di contatto
  morbide (pet + SH dei mobili); corrimano del muro. css/style.css: blocco ss-* in fondo (+ reduced-motion).
- design/stagioni.mjs → design/stagioni.html (18 scene + foglio delle specie); design/serve.mjs (porta 5186);
  .claude/launch.json: "nido-5184" e "stagioni-anteprima".
- envOf usa withSample (puro): il campione nuovo conta anche prima del tick (test non più ballerino, 5/5 verdi).
- index.html: modulepreload di js/features/seasons.js (art.js lo importa). Da aggiungere anche js/ui/seasons.js.

- Ritocchi visti nel browser: ombrellino più grande e centrato, impermeabile col colletto, brina a felci,
  attaccapanni (mensolina solo se c'è qualcosa appeso, ombrello a destra), casetta lontana spostata, sole del
  cortile dopo la casa, pioggia/temporale più scuri, nebbia di notte più tenue, tramonto più caldo, sempreverdi.
- `js/ui/seasons.js` scritto e registrato PRIMA di wardrobe in js/ui/index.js; modulepreload aggiunto.
  Suite completa: 413/413 verdi.

- Provato nell'app vera (server 5184, nido Z9ZXGX, 375x812) col tempo finto e i salti di tempo di prova:
  neve (stanza + cortile, accumulo, brina, comignolo), pioggia (gocce sul vetro, pozzanghere, ombrellino),
  dopo la pioggia (si scrolla, salta nella pozzanghera, stivaletti), ritorno dalla passeggiata (strato per 6 s),
  invito (toast una volta), attaccapanni accanto al guinzaglio. NB: il pannello del browser è nascosto → niente
  rAF: per far girare i fotogrammi ho sostituito requestAnimationFrame con setTimeout dalla console.
- Posti dell'attaccapanni spostati (sul telefono la scena è tagliata ~26 punti per lato) + guinzaglio come ostacolo.
- Strati pioggia/neve: la copia è un <use> con id dal contenuto; mucchi di foglie più leggeri. Cortile con tutti
  gli 11 oggetti nel caso peggiore: 28.6 KB (< 30000). Test dei disegni aggiunti: seasons 15/15.

- Reazioni solo col cucciolo sano (niente "che bello la pioggia" mentre sta male).
- FINITO (3 dic): suite completa 418/418 verdi, pagina di prova rigenerata, viewport riportato a desktop,
  server di prova fermati (si riaccendono con launch "nido-5184" e "stagioni-anteprima"). Resoconto mandato.

## Da segnalare (fuori dai miei file)
- js/ui/mind.js: le scene "window"/"sniff"/"hide" non guardano ui.inYard(): in cortile va alla finestra della stanza
  e dice "Cosa succede là fuori?".
- js/features/yard.js: visitatori e piscinetta usano solo il meteo vero; senza città il tempo finto è solo da vedere.

## Prossimo
- ui/seasons.js, css, pagina di prova, browser 375x812.
