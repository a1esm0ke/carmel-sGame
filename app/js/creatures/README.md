# Le creature illustrate (tappa 17)

Ogni specie ha un file `js/creatures/<id>.js` (l'id è la chiave di `SPECIES` in `js/sim.js`) e una riga nella sua lista:
`js/creatures/classiche.js` (le 6 di sempre) o `js/creatures/nuove.js` (le specie nuove). Se una specie è registrata, `petMarkup` in
`js/art.js` usa il suo disegno; altrimenti resta quello vecchio. Gli attrezzi comuni sono in `js/creatures/kit.js`.

## Lo stile
Il modello sono illustrazioni da app per bambini/coppie: un cucciolo morbido, seduto, visto di fronte (o di tre quarti
leggero), con **contorno prugna** (`LINE`, spessore `LW`), **sfumature** morbide (luce in alto a sinistra, `soft()`),
un **riflesso lucido** sulla testa (`gloss()`), un'**ombra** interna sul lato destro e sotto (`shade()`), pancia
più chiara, zampine con i cuscinetti o le dita accennate. Pochi dettagli ma curati: niente rumore, niente testo.
Colori: quelli di `SPECIES[id].colors` (`b1` corpo, `b2` scuro/dettagli, `bl` pancia/muso, `spot` accento).

## Il contratto
```js
export default {
  id: 'beagle',
  head: { top: 36 },        // y della cima della testa (senza orecchie/corna): sposta cappelli, guscio e ciuffo
  hatDy: (expr) => 0,       // facoltativo: ritocco del cappello per un'espressione
  draw({ sp, c, expr, droop, puff, g, age }) {
    return { defs, aura, back, body, front, limbs, shape, eyes, mouth, nose, cheeks, over, shadowRx };
  },
};
```
- `droop` 0..1: quanto è giù (triste, malato, stanco): orecchie che cadono, coda bassa, ali chiuse.
- `puff` 0/1: felice o innamorato: coda che scodinzola (`class="wag"`), orecchie su, ali aperte.
- `g` 0.58 (neonato), 0.82 (cucciolo), 1 (adolescente/adulto): rimpicciolisci orecchie, code, corna, ali con `grow()`.
- `expr`: neutral, happy, love, sad, sulk, sick, tired, sleep, hungry, angry, eat, yuck… (vedi `eyes()` in art.js).

Ordine di disegno: `defs`, `aura` (dietro a tutto), ombra a terra, poi dentro il respiro: `back` (code, ali,
orecchie dietro) → `body` (corpo + testa) → `front` (macchie, muso, ciuffi) → sporco → **occhi comuni** →
guance → `nose` → **bocca comune** → `limbs` (zampe davanti, sopra la pancia) → età, forma da adulto, cappellino → `over`.

### Dove deve stare cosa (perché trucco, occhiali, cappelli e vestiti tornino)
- Riquadro 0..120 × 0..120, piedi appoggiati a **y=110**, centro x=60, larghezza del corpo circa 20..100.
- **Occhi** a (45,66) e (75,66), circa 12×16: il viso deve avere spazio lì. **Bocca** attorno a (60,82).
  **Guance** a (34,78) e (86,78). Se il muso (beagle, T-rex) lo richiede, `nose` va tra occhi e bocca (≈ y 74..80).
- **Petto** a x=60, y 85..100: lì vanno papillon, cuore e bavaglino delle forme adulte. Testa fascia a y≈55.
- `noTuft: true` (nel modulo, accanto a `head`): niente ciuffo da adolescente.
- `shape`: un path della silhouette del corpo (serve per la tinta verde da malato). Default: il vecchio corpo tondo.
- `eyes`/`mouth`: lasciali `undefined` per usare quelli comuni (consigliato: le espressioni sono già tutte lì).
  `cheeks: false` per toglierle, o una stringa SVG per guance diverse.
- Gli id delle sfumature: `cr-<specie>-<parte>` (ci pensa `soft('<specie>-<parte>', ...)`).
- Classi CSS di animazione già pronte: `wag`, `flame`, `twinkle`, `rain`, `smoke`.

## Provare
`node design/eta.mjs neutral,happy,sad` rigenera `design/creature-eta.html` con tutte le specie e le età.

## Le specie più rare (epico, rarissimo)
`petMarkup` aggiunge da solo un livello in più alle specie con `rarity: 'epico'` (Tic, Volt, Solid) o `'rarissimo'`
(Rocco, Stellino), ovunque compaiano: non va disegnato nel file della creatura.
- **Epico**: aura calda oro-arancio che pulsa, un anello con un filo di luce dorata, scintille che salgono ai lati.
- **Rarissimo**: alone prismatico (lilla, ciano, rosa, oro) che gira piano, cerchio cangiante a terra, stelline in
  orbita (non per Stellino, che ha già il suo cielo) e un luccichio accanto alla testa (`head.top`).
- Più tenue quando dorme o sta male (`tier-calm`), più vivo da felice o innamorato (`tier-joy`), un po' più stretto da neonato.
- **`petMarkup(sp, expr, { plain: true })`** toglie il livello: per le icone piccole (es. 40px) o le sagome nere
  (`filter: brightness(0)`), dove l'alone sarebbe solo un disco scuro.
- Le uova di queste specie, sopra 70 di calore, mostrano puntini oro-arancio (epico) o riflessi cangianti e stelline (rarissimo).
- Animazioni: classi `tier-*` in fondo a `css/style.css` (solo transform/opacity; ferme con "riduci movimento").
  `tierOf(sp)` in `art.js` dice `'epic'`, `'myth'` o `null`.
