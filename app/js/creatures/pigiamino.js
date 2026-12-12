// Pigiamino, il pupazzo morbido col cappuccio: un fagiolone di peluche viola, il cappuccio più scuro
// che gli incornicia il viso, due puntini sulla fronte, le manine giunte sul petto e i piedoni tondi.
// Le due alette ai lati del cappuccio fanno da orecchie: su quando è felice, giù quando è triste.
import { LINE, LW, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const HOOD = 'M20 96 C16 70 22 40 44 31 C55 27 66 27 77 31 C98 40 104 70 100 96 C98 108 86 111 60 111 C34 111 22 108 20 96Z';
const FACE = 'M29 96 C26 76 32 50 50 43 C56 41 64 41 70 43 C88 50 94 76 91 96 C88 104 32 104 29 96Z';
const FLAP = 'M24 70 C16 66 10 70 8 78 C14 80 19 82 23 84Z';
const FOOT = 'M30 110 C26 110 25 103 30 99 C35 96 42 97 45 101 C48 105 47 110 42 111Z';
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;

export default {
  id: 'pigiamino',
  head: { top: 32 },
  noTuft: true,
  draw({ c, droop, puff, g }) {
    const hoodC = mix(c.b1, c.b2, .5);
    const hood = soft('pigiamino-hood', hoodC, { cx: .35, cy: .25 }), face = soft('pigiamino-face', c.b1, { cx: .4, cy: .3 });
    const belly = soft('pigiamino-belly', c.bl, { hi: '#ffffff' });
    const defs = hood.def + face.def + belly.def;
    // le alette del cappuccio
    const a = lerp(-6, 26, droop) - puff * 16;
    const flap = grow(24, 76, g, `<g transform="rotate(${f(a)} 24 76)">${shape(FLAP, hood.url)}</g>`);
    const back = flap + mirror(flap);
    const body = shape(HOOD, hood.url)
      + gloss('M30 58 C33 46 41 37 52 33 C44 39 37 47 33 60Z', .35)
      + shade('M100 96 C98 108 86 111 60 111 C80 106 94 98 96 74Z', '#2b1838', .18)
      + shape(FACE, face.url, { w: LW2 })
      // le cuciture morbide del cappuccio e del sacco
      + `<path d="M33 98 C42 103 78 103 87 98" stroke="${dark(hoodC, .2)}" stroke-width="1.6" fill="none" stroke-dasharray="2.5 3" stroke-linecap="round" opacity=".7"/>`
      + `<ellipse cx="60" cy="94" rx="17" ry="9" fill="${belly.url}" opacity=".95"/>`
      + gloss('M40 56 C43 50 48 46 54 45 C48 49 44 53 42 58Z', .4)
      + `<g fill="${dark(c.b1, .25)}" opacity=".55"><ellipse cx="51" cy="51" rx="2.2" ry="1.6"/><ellipse cx="68" cy="50" rx="2.2" ry="1.6"/></g>`;
    const foot = shape(FOOT, face.url) + `<g fill="${light(c.b1, .45)}"><ellipse cx="36" cy="105" rx="3.6" ry="2.8"/><circle cx="31.5" cy="101" r="1.4"/><circle cx="36" cy="99.6" r="1.4"/><circle cx="40.5" cy="100.6" r="1.4"/></g>`;
    // le manine giunte sul petto (più giù e aperte se è triste)
    const hy = droop * 3, hs = dark(c.b1, .3);
    const hands = `<g transform="translate(0 ${f(hy)})">`
      + shape('M47 95 C46 98.5 49 101 53 101 C57 101 60 99 59.6 96.5 C59.2 93.5 50.5 92.5 47 95Z', c.b1, { w: 1.3, stroke: hs })
      + shape('M73 95 C74 98.5 71 101 67 101 C63 101 60 99 60.4 96.5 C60.8 93.5 69.5 92.5 73 95Z', c.b1, { w: 1.3, stroke: hs })
      + `<path d="M52 96.5 v2.4 M55.5 96.8 v2.2 M68 96.5 v2.4 M64.5 96.8 v2.2" stroke="${hs}" stroke-width=".9" stroke-linecap="round" opacity=".6"/></g>`;
    const limbs = `<g class="pet-paw pet-paw-l">${foot}</g><g class="pet-paw pet-paw-r">${mirror(foot)}</g>` + hands;
    return { defs, back, body, limbs, shape: HOOD, shadowRx: 42 };
  },
};
