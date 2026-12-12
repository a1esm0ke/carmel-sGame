// Zeus (id tartufo), il cucciolo di beagle: testa grande, lista bianca sul muso, orecchie lunghe che pendono,
// sella scura sulla schiena, petto e zampine bianche, coda con la punta bianca che scodinzola.
import { LINE, LW, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const HEAD = 'M60 36 C80 36 92 48 92 64 C92 80 82 92 60 92 C38 92 28 80 28 64 C28 48 40 36 60 36Z';
const BODY = 'M37 84 C28 90 24 100 25 110 L95 110 C96 100 92 90 83 84Z';
const EAR = 'M39 43 C28 40 19 50 18 64 C17 77 21 87 28 89 C34 90 37 83 36 75 C35 63 40 51 39 43Z';
const BLAZE = 'M56.5 37 C55.6 46 55.2 55 54.8 63 C47 67 42 75 44 83 C46 90.5 53 93 60 93 C67 93 74 90.5 76 83 C78 75 73 67 65.2 63 C64.8 55 64.4 46 63.5 37Z';
const LEG = 'M35 93 C33 100 33 106 35 111 L49 111 C50 105 49 99 47 93Z';
const HAUNCH = 'M25 110 C19 106 19 95 28 90 C37 87 42 97 41 110Z';
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;

export default {
  id: 'tartufo',
  head: { top: 37 },
  draw({ c, droop, puff, g }) {
    const fur = soft('tartufo-fur', c.b1), ear = soft('tartufo-ear', mix(c.b1, c.b2, .38), { cx: .3, cy: .2 });
    const white = soft('tartufo-white', c.bl, { hi: '#ffffff', lo: mix(c.bl, '#e8cfae', .7) });
    const defs = fur.def + ear.def + white.def;
    // la coda: su e scodinzolante se è felice, giù a terra se è triste
    const tipX = lerp(104, 112, droop), tipY = lerp(74, 104, droop) - puff * 4;
    const tail = grow(88, 102, g, `<g class="${puff ? 'wag' : ''}"><path d="M86 103 C100 102 ${f(tipX - 2)} ${f(tipY + 16)} ${f(tipX)} ${f(tipY)}" stroke="${LINE}" stroke-width="9.6" fill="none" stroke-linecap="round"/>`
      + `<path d="M86 103 C100 102 ${f(tipX - 2)} ${f(tipY + 16)} ${f(tipX)} ${f(tipY)}" stroke="${c.b1}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      + `<circle cx="${f(tipX)}" cy="${f(tipY)}" r="3.4" fill="${c.bl}" stroke="${LINE}" stroke-width="${LW2}"/></g>`);
    const back = tail;
    const body = shape(BODY, fur.url)
      // la sella scura sulle spalle
      + shape('M30 89 C26 95 25 102 26 108 L33 105 C34 97 37 91 42 86 C38 85 33 86 30 89Z', c.b2, { w: 0 })
      + mirror(shape('M30 89 C26 95 25 102 26 108 L33 105 C34 97 37 91 42 86 C38 85 33 86 30 89Z', c.b2, { w: 0 }))
      + shape('M48 85 C47 96 52 105 60 105 C68 105 73 96 72 85Z', white.url, { w: LW2 })
      + shape(HAUNCH, fur.url) + mirror(shape(HAUNCH, fur.url))
      + `<ellipse cx="25" cy="108" rx="8" ry="4.2" fill="${c.bl}" stroke="${LINE}" stroke-width="${LW2}"/><ellipse cx="95" cy="108" rx="8" ry="4.2" fill="${c.bl}" stroke="${LINE}" stroke-width="${LW2}"/>`
      + shape(HEAD, fur.url)
      + shape(BLAZE, white.url, { w: 0 })
      + shade('M92 64 C92 80 82 92 60 92 C76 87 86 77 88 61Z', '#2b1838', .14)
      + gloss('M37 52 C40 44 47 40 53 39 C48 43 43 47 40 54Z', .5)
      // la guancia del muso, un'ombra sotto il naso
      + shade('M49 80 C52 86 68 86 71 80 C68 84 52 84 49 80Z', '#7a5a3a', .18);
    // le orecchie lunghe: dritte in fuori se è felice, giù e strette se è triste
    const a = lerp(2, -7, droop) + puff * 12, dy = droop * 2.5;
    const earL = grow(34, 46, g, `<g transform="translate(0 ${f(dy)}) rotate(${f(a)} 34 46)">${shape(EAR, ear.url)}${shade('M22 70 C22 80 25 86 29 87 C25 82 24 76 25 68Z', '#2b1838', .18)}</g>`);
    const front = earL + mirror(earL);
    const nose = `<ellipse cx="60" cy="73" rx="5.2" ry="3.7" fill="#3a2421" stroke="${LINE}" stroke-width="1.2"/><ellipse cx="58.3" cy="71.7" rx="1.9" ry="1" fill="#fff" opacity=".6"/>`;
    const leg = shape(LEG, white.url) + `<path d="M39 111 v-3.5 M44.5 111 v-3.5" stroke="${LINE}" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`;
    const limbs = `<g class="pet-paw pet-paw-l">${leg}</g><g class="pet-paw pet-paw-r">${mirror(leg)}</g>`;
    return { defs, back, body, front, nose, limbs, shape: `${BODY} ${HEAD}`, shadowRx: 40 };
  },
};
