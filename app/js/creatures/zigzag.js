// Solid, il serpentello di giada (specie epica 'zigzag'): due spire morbide una sull'altra fanno da corpo, sopra
// c'è il testone tondo col musetto chiaro. In cima una corona di squame d'oro che brilla, sulla fronte tre squamette
// d'oro a punta (lo sguardo che ipnotizza), rombi d'oro lungo le spire e la pancia chiara a scaglie sotto ogni giro.
// La punta della coda esce da un lato e si arriccia, con un anello d'oro: scodinzola se è felice, sta a terra se è giù.
// Quando è tranquillo o felice tira fuori la linguetta biforcuta. Arrabbiato: la corona si rizza e sibila.
import { LINE, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';
import { star4 } from './classiche-corpo.js';

const INK = '#2b1838';
const HEAD = 'M60 36 C82 36 94 50 94 65 C94 81 81 91 60 91 C39 91 26 81 26 65 C26 50 38 36 60 36Z';
const HEAD_SHADE = 'M94 65 C94 81 81 91 60 91 C75 87.5 86.5 79 88.6 63 C89.4 56 88 50 85 45.5 C90.5 50.5 94 57.5 94 65Z';
const CHIN = 'M33.6 79.4 C43 75.6 77 75.6 86.4 79.4 C82.4 86.6 72.4 89.8 60 89.8 C47.6 89.8 37.6 86.6 33.6 79.4Z';
// le due spire: quella sotto, larga, appoggiata a terra (y=110), e quella sopra, su cui posa la testa
const COIL_LO = 'M17 102 C17 95.2 30 92 60 92 C90 92 103 95.2 103 102 C103 108.4 92 111 60 111 C28 111 17 108.4 17 102Z';
// la spira di sopra scende a destra e diventa quella di sotto (si vede che è un unico serpentello arrotolato)
const COIL_HI = 'M25 90.5 C25 84 37 80.5 60 80.5 C80 80.5 91 82.6 95.6 87.6 C100.2 92.6 102.8 99 102.8 104 C102.8 108.6 99.6 111 95.2 111 C90.8 111 88.4 108.6 88.2 105 C88 101.4 86.8 99.4 82 99.5 C75 99.6 68 99.6 60 99.6 C35 99.6 25 96.8 25 90.5Z';
const BELLY_LO = 'M18.6 104 C30 106.6 45 107.4 60 107.4 C75 107.4 90 106.6 101.4 104 C100.4 108.6 90 110.2 60 110.2 C30 110.2 19.6 108.6 18.6 104Z';
const BELLY_HI = 'M26.4 93 C36 95.6 47 96.3 60 96.3 C70 96.3 78 96 85 95.2 C87.6 95.6 88.4 97.2 87.6 98.6 C82 98.9 72 98.8 60 98.8 C37 98.8 27.6 97.2 26.4 93Z';
// la punta della coda (disegnata a destra, poi specchiata a sinistra: così scodinzola dalla base)
const TAIL = 'M91 109.4 C102.5 110.4 111 105.4 114.2 97.2 C116.4 91 116.4 84 112.4 79.6 C109.6 76.6 104.4 76.8 103.6 80.4 C103.2 82.6 105 84 106.6 84.4 C108.6 88 108.6 92.6 106 96.2 C103 100.6 97 102 91 102Z';
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;
const ovals = (l) => l.map(([x, y, rx, ry = rx]) => `M${f(x - rx)} ${f(y)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`).join('');
const diamonds = (l) => l.map(([x, y, w, h = w * .85]) => `M${f(x)} ${f(y - h)}L${f(x + w)} ${f(y)}L${f(x)} ${f(y + h)}L${f(x - w)} ${f(y)}Z`).join('');
// una fila di rombi lungo una spira: centro della spira a y0, che scende di dy verso le estremità (semilarghezza hw)
const row = (xs, y0, dy, hw, w) => xs.map(x => [x, y0 + dy * ((x - 60) / hw) ** 2, w]);

// Una squama a punta della corona: base larga w in (x, by), alta h, inclinata di a gradi attorno alla base.
function spike(x, by, w, h, a) {
  const r = a * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
  const P = (dx, dy) => `${f(x + dx * cs - dy * sn)} ${f(by + dx * sn + dy * cs)}`;
  return `M${P(-w, 0)}C${P(-w * .95, -h * .5)} ${P(-w * .3, -h * .82)} ${P(0, -h)}C${P(w * .3, -h * .82)} ${P(w * .95, -h * .5)} ${P(w, 0)}Z`;
}
const rib = (x, by, h, a) => {
  const r = a * Math.PI / 180, P = (dy) => `${f(x - dy * Math.sin(r))} ${f(by + dy * Math.cos(r))}`;
  return `M${P(-h * .28)}L${P(-h * .78)}`;
};

export default {
  id: 'zigzag',
  head: { top: 34 },   // il cappello si posa sulla corona: le squame d'oro spuntano ai lati
  noTuft: true,        // niente ciuffo: ha la corona
  slim: .95,
  draw({ c, expr, droop: d, puff, g, age }) {
    const skin = soft('zigzag-skin', c.b1, { hi: light(c.b1, .45), lo: mix(c.b1, c.b2, .55) });
    const gold = soft('zigzag-gold', c.spot, { hi: '#fff7cf', lo: mix(c.spot, '#c0761a', .55), cx: .35, cy: .25 });
    const belly = soft('zigzag-belly', c.bl, { hi: '#ffffff', lo: mix(c.bl, c.b1, .3), cy: .2 });
    const defs = skin.def + gold.def + belly.def;
    const angry = expr === 'angry', sleep = expr === 'sleep';
    const goldLine = mix(c.spot, '#8a4b12', .55);
    const hy = puff ? -1.4 : d * 1.6;   // la testa: un filo su se è felice, un filo giù se è triste

    // ---- dietro: la corona di squame d'oro (fiera, giù o rizzata) e la coda ----
    const spread = angry ? 15 : puff ? 19 : lerp(21, 30, d), tall = angry ? 1.16 : puff ? 1.08 : 1 - d * .16, cy0 = 41 + hy + d * 1.5;
    const crownSet = [[-2, 40.5, 4.6, 13], [-1, 49, 5.2, 18], [0, 60, 6, 22], [1, 71, 5.2, 18], [2, 79.5, 4.6, 13]];
    let spikes = '', ribs = '';
    for (const [i, x, w, h] of crownSet) {
      const a = i * spread * (Math.abs(i) === 2 ? 1.05 : .8), by = cy0 + Math.abs(i) * 1.6;
      spikes += spike(x, by, w, h * tall, a);
      ribs += rib(x, by, h * tall, a);
    }
    const crown = grow(60, 40, g, `<path d="${spikes}" fill="${gold.url}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>`
      + `<path d="${ribs}" stroke="#fffbe6" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`
      + `<circle cx="60" cy="${f(cy0 - 22 * tall * .4)}" r="2.3" fill="${light(c.b1, .25)}" stroke="${LINE}" stroke-width="1.2"/><circle cx="59.2" cy="${f(cy0 - 22 * tall * .4 - .8)}" r=".8" fill="#fff"/>`
      + `<path class="twinkle" fill="#fffbe6" d="${star4(67, 24 + hy + d * 3, puff ? 3.2 : 2.4)}"/>`);
    const ta = lerp(-4, 34, d) - puff * 8;
    const tailIn = shape(TAIL, skin.url)
      + `<path d="M93 105.6 C101 106 108 102.6 111.4 96" stroke="${light(c.b1, .5)}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".7"/>`
      + `<path fill="${gold.url}" stroke="${goldLine}" stroke-width=".9" d="${diamonds([[100.4, 104.2, 2.4, 2], [107.4, 99.6, 2, 1.7]])}"/>`
      + `<ellipse cx="111.6" cy="89.6" rx="4.9" ry="2.3" transform="rotate(10 111.6 89.6)" fill="${gold.url}" stroke="${LINE}" stroke-width="1.6"/>`
      + `<path d="M108.4 88.6 Q111.6 89.4 114.6 88.4" stroke="#fffbe6" stroke-width="1" fill="none" stroke-linecap="round" opacity=".85"/>`;
    const tail = mirror(grow(93, 106, g, `<g transform="rotate(${f(ta)} 93 106)"><g class="${puff ? 'wag' : ''}">${tailIn}</g></g>`));
    const back = crown + tail;

    // ---- il corpo: le due spire con la pancia a scaglie e i rombi d'oro, poi la testa ----
    // le scaglie della pancia: archetti leggeri, non righe dritte
    const tick = (xs, y0, y1) => xs.map(x => `M${x} ${f(y0 + Math.abs(x - 60) * .05)}q1.3 ${f(y1 / 2)} 0 ${f(y1)}`).join('');
    const gem = (list) => `<path fill="${gold.url}" stroke="${goldLine}" stroke-width="1" stroke-linejoin="round" d="${diamonds(list)}"/>`
      + `<path fill="${c.b2}" opacity=".55" d="${diamonds(list.map(([x, y, w]) => [x, y, w * .36]))}"/>`;
    const lo = row([26, 37.5, 48.8, 60, 71.2, 82.5, 94], 99, 2.6, 43, 3.6);
    const hi = row([30.5, 89.5], 88.4, 2.2, 35, 3.1).concat([[96.4, 102.6, 2.8, 3.2]]);
    const coils = shape(COIL_LO, skin.url)
      + `<path d="${BELLY_LO}" fill="${belly.url}"/>`
      + `<path d="${tick([27, 35.5, 44, 52, 60, 68, 76, 84.5], 105.6, 3.6)}" stroke="${mix(c.bl, c.b2, .35)}" stroke-width="1" fill="none" opacity=".5"/>`
      + gem(lo)
      + shade('M103 102 C103 108.4 92 111 60 111 C80 108.6 96 106.4 99 97.4 C101.6 98.6 103 100.2 103 102Z', INK, .13)
      + gloss('M21.6 99.2 C25 95.6 34 93.6 46 93 C36 94.6 28 96.4 24.2 100.4Z', .5)
      + shade('M28 95 C40 100.6 80 100.6 92 95 C91 99.6 80 101.8 60 101.8 C40 101.8 29 99.6 28 95Z', INK, .16)
      + shape(COIL_HI, skin.url)
      + `<path d="${BELLY_HI}" fill="${belly.url}"/>`
      + `<path d="${tick([31, 38, 45, 52, 60, 68, 75, 82], 94.6, 3)}" stroke="${mix(c.bl, c.b2, .35)}" stroke-width="1" fill="none" opacity=".5"/>`
      + gem(hi)
      + shade('M102.8 104 C102.8 108.6 99.6 111 95.2 111 C98.6 108.4 99.6 102 97.4 95.4 C96.4 92 94.8 89.6 92.6 87.8 C96.6 89.6 102.8 96 102.8 104Z', INK, .15)
      + gloss('M27.6 88 C28.6 85.4 31 83.6 34.6 82.6 C32.4 84.6 30.6 86.4 29.6 88.8Z', .5)
      + shade('M34 84 C42 93.4 78 93.4 86 84 C84 91.6 74 94.4 60 94.4 C46 94.4 36 91.6 34 84Z', INK, .16);
    // la testa: tonda, col musetto chiaro, tre squamette d'oro in fronte e qualche squama sui lati
    const scallop = (x, y) => `M${x} ${y}q1.8 2 3.6 0q1.8 2 3.6 0M${x + 1.8} ${y + 3.4}q1.8 2 3.6 0`;
    const head = shape(HEAD, skin.url)
      + `<path d="${CHIN}" fill="${belly.url}"/>`
      + `<path d="M34.4 79.2 C43 75.8 77 75.8 85.6 79.2" stroke="${mix(c.b1, c.b2, .5)}" stroke-width="1.1" fill="none" opacity=".45"/>`
      + shade(HEAD_SHADE, INK, .13)
      + gloss('M33.6 56 C35.4 47.6 42.4 41.6 51 40 C44.6 43.8 39.6 49.2 37.6 56.6 C36.8 59 33.6 58.6 33.6 56Z', .55)
      + `<path d="${scallop(29.6, 60)} ${scallop(83.2, 60)}" stroke="${c.b2}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".4"/>`
      + `<path fill="${gold.url}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round" d="${diamonds([[60, 46.6, 3.1, 4.2], [52.6, 44.6, 2.2, 2.8], [67.4, 44.6, 2.2, 2.8]])}"/>`
      + `<path d="M59.2 44 L60 42.8" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".9"/>`;
    const body = coils + (hy ? `<g transform="translate(0 ${f(hy)})">${head}</g>` : head);

    // ---- il musetto: due narici e la linguetta biforcuta che guizza (tranquillo o felice) ----
    const nose = `<path fill="${dark(c.b1, .5)}" d="${ovals([[56.4, 74.2, 1.1, .8], [63.6, 74.2, 1.1, .8]])}"/>`;
    const happy = expr === 'happy' || expr === 'love';
    const tongueOn = happy || ((expr === 'neutral' || expr == null) && age !== 'neonato');
    const ty = happy ? 90.6 : 80.4, tl = happy ? 1 : .82;
    const fork = `M0 0V${f(-5.4 * tl)}L${f(-2.6 * tl)} ${f(-9 * tl)}M0 ${f(-5.4 * tl)}L${f(2.6 * tl)} ${f(-9 * tl)}`;
    const tongue = tongueOn ? `<g transform="translate(60 ${ty}) scale(1 -1)"><g class="flame"><path d="${fork}" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
      + `<path d="${fork}" stroke="#ff5f86" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>` : '';

    // felice: scintille d'oro; arrabbiato: sibila (due sbuffi a zig-zag ai lati della bocca)
    let aura = '', over = '';
    if (puff) aura = `<g class="twinkle" fill="${light(c.spot, .35)}"><path d="${star4(18, 40, 3.6)} ${star4(103, 44, 3)} ${star4(96, 20, 2.4)}"/></g>`;
    if (angry) over = `<path d="M95 76 l4 -2.4 l-1.6 3.4 l4.4 -2 M25 76 l-4 -2.4 l1.6 3.4 l-4.4 -2" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`;
    if (sleep) aura = `<path fill="${light(c.spot, .3)}" opacity=".6" d="${star4(96, 30, 2.2)}"/>`;

    return { defs, aura, back, body, nose: nose + tongue, over, shape: `${COIL_LO} ${COIL_HI} ${HEAD}`, shadowRx: 46 };
  },
};
