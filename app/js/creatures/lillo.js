// Lillo, il draghetto delle fate: lilla e menta, tutto morbido. Cornini color panna, una cresta di menta
// tra le corna, orecchie a punta, alette da pipistrello color menta (aperte se è felice, giù se è triste),
// pancia a righe menta, macchioline sulle cosce e una coda con le punte che scodinzola.
import { LINE, LW, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const HEAD = 'M60 38 C80 38 92 50 92 66 C92 82 80 92 60 92 C40 92 28 82 28 66 C28 50 40 38 60 38Z';
const BODY = 'M38 84 C28 91 25 102 28 110 L92 110 C95 102 92 91 82 84Z';
const EAR = 'M33 56 C25 53 17 48 10 41 C11 51 17 61 30 66Z';
const EAR_IN = 'M29 58 C24 56 19 53 15 49 C17 55 21 60 28 63Z';
const HORN = 'M46 44 C43 36 43 29 46 22 C49 28 52 35 54 41Z';
const WING = 'M38 88 C31 79 21 68 6 62 C9 68 9 73 12 77 C9 79 10 84 14 86 C12 89 15 93 20 94 C24 97 30 97 35 96Z';
const THIGH = 'M25 110 C19 104 20 93 30 89 C39 86 45 95 44 106 L42 110Z';
const FOOT = 'M32 111 C30 106 34 103 41 103 C48 103 52 106 51 111Z';
const TAIL = 'M86 104 C98 106 108 103 112 95 C114 90 111 86 107 87 C108 92 104 97 96 98 C92 98 88 98 86 98Z';
// più ovali in un solo path (per tenere il disegno leggero)
const ovals = (l) => l.map(([x, y, rx, ry = rx]) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`).join('');
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;

export default {
  id: 'lillo',
  head: { top: 38 },
  draw({ c, droop, puff, g }) {
    const skin = soft('lillo-skin', c.b1), mint = soft('lillo-mint', c.spot, { hi: light(c.spot, .5) });
    const belly = soft('lillo-belly', c.bl, { hi: '#ffffff' }), horn = { url: '#f8ecd6' };
    const defs = skin.def + mint.def + belly.def;
    const vein = dark(c.spot, .25);
    // le ali: aperte e alte se è felice, ripiegate in giù se è triste
    const wa = lerp(4, -30, droop) + puff * 12, wk = 1 + puff * .08;
    const wing = grow(37, 90, g, `<g transform="rotate(${f(wa)} 37 90) translate(37 90) scale(${wk}) translate(-37 -90)">${shape(WING, mint.url, { w: LW2 + .4 })}<path d="M36 90 L8 63 M35 92 L12 78 M34 94 L15 87" stroke="${vein}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/></g>`);
    const spikes = `<path d="M92 99 l3 -5 l2 5Z M100 98 l3.5 -5 l1.5 5.5Z M107 93 l4.5 -3 l-.5 5Z" fill="${mint.url}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>`;
    const tail = grow(86, 102, g, `<g class="${puff ? 'wag' : ''}" transform="rotate(${f(droop * 8)} 86 102)">${spikes}${shape(TAIL, skin.url)}</g>`);
    const back = wing + mirror(wing) + tail;
    // orecchie a punta: giù se è triste, su se è felice
    const ea = lerp(0, 22, droop) - puff * 8;
    const ear = grow(31, 60, g, `<g transform="rotate(${f(ea)} 31 60)">${shape(EAR, skin.url, { w: LW2 + .4 })}<path d="${EAR_IN}" fill="${c.spot}" opacity=".85"/></g>`);
    const hornL = grow(49, 42, g, shape(HORN, horn.url, { w: LW2 }) + `<path d="M45.5 33 q3 -1 5 1 M45 38 q3.5 -1 6.5 1.5" stroke="${dark('#f6e8cf', .25)}" stroke-width="1" fill="none"/>`);
    const crest = grow(60, 40, g, shape('M53 41 C53 35 55 31 57 29 C58 33 59 34 60 34 C60 31 62 28 64 27 C64 32 66 36 67 41Z', mint.url, { w: LW2 }));
    const body = ear + mirror(ear) + shape(BODY, skin.url)
      + shape('M47 86 C45 97 50 107 60 107 C70 107 75 97 73 86Z', belly.url, { w: LW2 })
      + `<path d="M48.5 92 Q60 95 71.5 92 M48 98 Q60 101 72 98 M50 103.5 Q60 106 70 103.5" stroke="${dark(c.bl, .25)}" stroke-width="1.2" fill="none" opacity=".65"/>`
      + shape(THIGH, skin.url) + mirror(shape(THIGH, skin.url))
      + `<path fill="${c.spot}" opacity=".8" d="${ovals([[29, 97, 3, 2.2], [33.5, 92.5, 1.8, 1.4], [91, 97, 3, 2.2]])}"/>`
      + hornL + mirror(hornL) + crest
      + shape(HEAD, skin.url)
      + shade('M92 66 C92 82 80 92 60 92 C76 87 87 78 88 62Z', '#2b1838', .12)
      + gloss('M36 56 C38 48 45 43 52 41 C46 45 41 50 39 57Z', .5)
      + `<path fill="${c.spot}" opacity=".7" d="${ovals([[60, 45, 3.2, 2], [54, 47.5, 1.3], [66, 47.5, 1.3]])}"/>`;
    const nose = `<path fill="${dark(c.b1, .45)}" d="${ovals([[57, 75, 1.1, .8], [63, 75, 1.1, .8]])}"/>`;
    const foot = shape(FOOT, skin.url, { w: LW2 }) + `<path d="M38 111 v-3 M44 111 v-3" stroke="${LINE}" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>`;
    const limbs = `<g class="pet-paw pet-paw-l">${foot}</g><g class="pet-paw pet-paw-r">${mirror(foot)}</g>`;
    const cheeks = `<ellipse cx="34" cy="78" rx="6.5" ry="4.2" fill="${c.spot}" opacity=".55"/><ellipse cx="86" cy="78" rx="6.5" ry="4.2" fill="${c.spot}" opacity=".55"/>`;
    return { defs, back, body, nose, limbs, cheeks, shape: `${BODY} ${HEAD}`, shadowRx: 40 };
  },
};
