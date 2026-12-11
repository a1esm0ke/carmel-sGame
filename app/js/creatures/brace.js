// Brace, il draghetto di fuoco (tappa 17): cornini color panna, pinne-orecchie, cresta, alette da pipistrello
// che si aprono quando è felice e si chiudono quando è giù, pancia a scaglie e coda con la fiammella.
import { soft, vgrad, shape, grow, light, dark, mix, lerp, LINE, LW2 } from './kit.js';
import { SHAPE, head, seat, mx, dots } from './classiche-corpo.js';

const HORN = 'M41 45 C38.5 37 36 30 31.5 24 C40 26 47.5 33 50.5 41.5Z';
const FIN = 'M28 49 C21 43.5 14 40.5 9.5 41.5 C11.5 46.5 15 53 25 58.5Z';
const FIN_RIB = 'M25 52 C20 48.5 15.5 45.5 12 43.5';
const CREST = 'M52 40 C53 36 54.5 32.5 56.5 29.5 C58 32.5 59 35 60 37.5 C61 35 62 32.5 63.5 29.5 C65.5 32.5 67 36 68 40Z';
const WING = 'M38 88 C29 83 18 77 8 66.5 C5 70.5 3.5 75 4 80 C8 80.5 10.5 83 11.5 87 C15.5 86.5 18.5 88.5 20 92 C26 91 32 91 38 93Z';
const WING_RIB = 'M37 89 C27 84 17 79 5 79.5 M37 90.5 C30 89 24 88 12 87';
const MUZZLE = 'M60 69.5 C70.5 69.5 76.5 74.5 76.5 80.5 C76.5 86.5 70 90 60 90 C50 90 43.5 86.5 43.5 80.5 C43.5 74.5 49.5 69.5 60 69.5Z';
const TAIL = 'M84 104 C98 106.5 108 100 110.5 88 C111.5 82 110 78 107 75.5 C106 82 103 89 95 93.5 C90 96 86 96.5 81 96Z';
const FLAME = 'M0 4 C-8 1 -6.5 -8 0 -15 C1.5 -9 6 -9.5 5.5 -14 C11 -6 8.5 2.5 0 4Z';
const FLAME_IN = 'M0 2.6 C-4 1 -2.6 -3.8 0 -6.8 C1 -4.2 3 -4.4 3 -6 C5.2 -2.4 3.4 1.6 0 2.6Z';

export default {
  id: 'brace',
  head: { top: 37 },
  draw({ c, expr, droop: d, puff, g }) {
    const fur = soft('brace-fur', c.b1), wing = soft('brace-wing', mix(c.b2, c.b1, .35), { hi: light(c.b1, .25) });
    const horn = vgrad('brace-horn', '#fff6e8', '#f2c79a'), belly = vgrad('brace-belly', light(c.bl, .4), c.bl);
    const defs = fur.def + wing.def + horn.def + belly.def;
    // ali: aperte se felice, chiuse e piccole se giù
    const wr = puff ? -12 : lerp(0, 22, d), ws = puff ? 1.06 : 1 - d * .28;
    const wingOne = (s) => {
      const px = s < 0 ? 38 : 82;
      return `<g transform="translate(${px} 90) rotate(${(s * -wr).toFixed(1)}) scale(${ws.toFixed(2)}) translate(${-px} -90)">${shape(s < 0 ? WING : mx(WING), wing.url)}<path d="${s < 0 ? WING_RIB : mx(WING_RIB)}" stroke="${LINE}" stroke-width="${LW2}" fill="none" stroke-linecap="round" opacity=".7"/></g>`;
    };
    const wings = grow(38, 90, g, wingOne(-1)) + grow(82, 90, g, wingOne(1));
    // coda con la fiammella (più piccola quando è giù)
    const tr = puff ? -4 : lerp(0, 40, d), fk = 1 - d * .3;
    const flame = `<g transform="translate(108.5 72) scale(${fk.toFixed(2)})"><g class="flame">${shape(FLAME, '#ffc23d', { w: 1.8 })}<path d="${FLAME_IN}" fill="#ff8a3d"/></g></g>`;
    const tail = grow(86, 100, g, `<g transform="rotate(${tr.toFixed(1)} 86 100)"><g class="${puff ? 'wag' : ''}">${shape(TAIL, fur.url)}${shape('M104 86 L109.5 83.5 L107.5 90Z M98 93 L103.5 93 L99.5 98Z', c.b2, { w: 1.6 })}${flame}</g></g>`);
    const fin = (s) => {
      const fr = puff ? 10 : lerp(0, -24, d), px = s < 0 ? 26 : 94;
      return grow(px, 52, g, `<g transform="rotate(${(s * -fr).toFixed(1)} ${px} 52)">${shape(s < 0 ? FIN : mx(FIN), wing.url)}<path d="${s < 0 ? FIN_RIB : mx(FIN_RIB)}" stroke="${LINE}" stroke-width="1.4" fill="none" opacity=".55" stroke-linecap="round"/></g>`);
    };
    const horns = grow(46, 42, g, shape(HORN, horn.url, { w: 2.2 }) + `<path d="M38.5 35 L44.5 32.5 M36 30 L41 28" stroke="#d9a272" stroke-width="1.3" stroke-linecap="round"/>`)
      + grow(74, 42, g, shape(mx(HORN), horn.url, { w: 2.2 }) + `<path d="${mx('M38.5 35 L44.5 32.5 M36 30 L41 28')}" stroke="#d9a272" stroke-width="1.3" stroke-linecap="round"/>`);
    const plates = `<path d="M50 93 Q60 96 70 93 M48.6 100 Q60 103.4 71.4 100" stroke="${dark(c.bl, .3)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    const smoke = expr === 'angry' || expr === 'sulk' ? `<g class="smoke" fill="#a79caa" opacity=".8"><circle cx="38" cy="22" r="6"/><circle cx="30" cy="12" r="4"/><circle cx="84" cy="20" r="5"/><circle cx="91" cy="10" r="3.4"/></g>` : '';
    return {
      defs,
      aura: smoke,
      back: tail + wings,
      body: seat({ fur: fur.url, belly: belly.url, bellyDeco: plates }) + head(fur.url) + grow(60, 40, g, shape(CREST, c.b2, { w: 2 })),
      front: horns + fin(-1) + fin(1) + `<path d="${MUZZLE}" fill="${light(c.b1, .38)}"/>`
        + `<path d="${dots([[31, 60, 1.5], [27.5, 66, 1.2], [89, 60, 1.5], [92.5, 66, 1.2]])}" fill="${dark(c.b2, .2)}" opacity=".5"/>`,
      nose: `<g fill="${dark(c.b2, .35)}"><ellipse cx="56" cy="74.6" rx="1.6" ry="1.2"/><ellipse cx="64" cy="74.6" rx="1.6" ry="1.2"/></g>`,
      shape: SHAPE,
      shadowRx: 40,
    };
  },
};
