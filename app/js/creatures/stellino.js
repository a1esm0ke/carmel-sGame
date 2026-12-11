// Stellino, il gattino delle stelle (tappa 17, la specie segreta): blu notte, orecchie a punta, ciuffi sulle guance,
// una stellina d'oro in fronte e lentiggini a stella, coda a ricciolo con la stella che brilla, un'aura di cielo.
import { soft, shape, gloss, shade, grow, light, dark, mix, lerp, LINE } from './kit.js';
import { HEAD_SHADE, HEAD_GLOSS, seat, mx, star4, star5 } from './classiche-corpo.js';

const HEAD = 'M60 37 C83 37 97 50 98 64 C98.4 70 100.6 74 103.5 77.5 C100 78.4 98.8 80 99.6 83.6 C94.5 83 89 87.5 82 90 C76 92 68 92 60 92 C52 92 44 92 38 90 C31 87.5 25.5 83 20.4 83.6 C21.2 80 20 78.4 16.5 77.5 C19.4 74 21.6 70 22 64 C23 50 37 37 60 37Z';
const EAR = 'M27.5 57 C25.5 45 26.5 33 29.5 23.5 C38 27 45.5 33.5 50 40.5Z';
const EAR_IN = 'M31.5 50.5 C30.5 43 31 36 32.6 30.5 C37.6 33.4 41.6 36.6 44.4 40.2Z';
const MUZZLE = 'M60 70.5 C68.5 70.5 74 75 74 80.5 C74 86 68 89 60 89 C52 89 46 86 46 80.5 C46 75 51.5 70.5 60 70.5Z';
const TAIL = 'M86 104 C100 106.5 109 99 108.5 88 C108 80 103 74 104.5 66';
const TORSO_SHAPE = 'M40 80 C28 86 24 98 27 106 C28 109 31 110 35 110 L85 110 C89 110 92 109 93 106 C96 98 92 86 80 80Z';

export default {
  id: 'stellino',
  head: { top: 37 },
  draw({ c, droop: d, puff, g }) {
    const fur = soft('stellino-fur', c.b1, { hi: light(c.b1, .3), lo: dark(c.b1, .25) });
    const sky = `<radialGradient id="cr-stellino-sky"><stop offset="0" stop-color="#8a90e8" stop-opacity=".3"/><stop offset=".7" stop-color="#8a90e8" stop-opacity=".14"/><stop offset="1" stop-color="#8a90e8" stop-opacity="0"/></radialGradient>`;
    const defs = fur.def + sky;
    const gold = c.spot || '#ffd34d';
    const er = puff ? 8 : lerp(0, -30, d);
    const ear = (s) => {
      const px = s < 0 ? 38 : 82;
      return grow(px, 48, g, `<g transform="rotate(${(s * -er).toFixed(1)} ${px} 48)">${shape(s < 0 ? EAR : mx(EAR), fur.url)}<path d="${s < 0 ? EAR_IN : mx(EAR_IN)}" fill="#9a9ff0"/></g>`);
    };
    const tr = puff ? -6 : lerp(0, 50, d);
    const tail = grow(86, 100, g, `<g transform="rotate(${tr.toFixed(1)} 86 100)"><g class="${puff ? 'wag' : ''}"><path d="${TAIL}" stroke="${LINE}" stroke-width="10.4" fill="none" stroke-linecap="round"/><path d="${TAIL}" stroke="${c.b1}" stroke-width="5.6" fill="none" stroke-linecap="round"/>`
      + `<g class="twinkle">${shape(star5(104.5, 61, 8), gold, { w: 1.8 })}</g></g></g>`);
    const aura = `<circle cx="60" cy="70" r="58" fill="url(#cr-stellino-sky)"/><g fill="${gold}"><path class="twinkle" d="${star4(14, 40, 3)}"/><path class="twinkle" style="animation-delay:.6s" d="${star4(108, 36, 2.4)}"/><path class="twinkle" style="animation-delay:1.2s" d="${star4(12, 90, 2.2)}"/></g>`;
    const freckles = `<g fill="${gold}"><path d="${star4(29.5, 71, 1.9)}"/><path d="${star4(34.5, 73.6, 1.4)}"/><path d="${star4(90.5, 71, 1.9)}"/><path d="${star4(85.5, 73.6, 1.4)}"/></g>`;
    const whisk = `<path d="M44 79 L31 77 M44 82 L32 83.5 M76 79 L89 77 M76 82 L88 83.5" stroke="${c.bl}" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>`;
    const belly = `<g fill="${gold}" opacity=".9"><path d="${star4(57, 97, 1.6)}"/><path d="${star4(63.5, 102, 1.3)}"/></g>`;
    return {
      defs,
      aura,
      back: tail + ear(-1) + ear(1),
      body: seat({ fur: fur.url, belly: mix(c.b1, c.bl, .45), bellyDeco: belly }) + shape(HEAD, fur.url) + shade(HEAD_SHADE, '#100a30', .18) + gloss(HEAD_GLOSS, .3),
      front: `<path d="${MUZZLE}" fill="${mix(c.b1, c.bl, .45)}"/>` + whisk + freckles + shape(star5(60, 47.5, 4.6), gold, { w: 1.4 }),
      nose: shape('M56.8 74 C56.8 72.4 63.2 72.4 63.2 74 C63.2 75.6 61.2 77 60 77 C58.8 77 56.8 75.6 56.8 74Z', '#ff9fc4', { w: 1.4 }),
      shape: `${HEAD} ${TORSO_SHAPE}`,
      shadowRx: 40,
    };
  },
};
