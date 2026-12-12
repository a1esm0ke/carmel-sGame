// Briciola, il cagnolino (tappa 17): orecchie morbide che pendono ai lati, muso e striscia color panna,
// nasone lucido, coda a falce con la punta chiara che scodinzola quando è felice.
import { soft, shape, gloss, shade, grow, light, dark, lerp } from './kit.js';
import { SHAPE, head, seat, mx, LINE } from './classiche-corpo.js';

const EAR = 'M40 42 C29 37 16 43 13 57 C10 70 13 82 20 85 C27 87 31 80 31 70 C31 60 35 50 40 42Z';
const EAR_HI = 'M33 45 C25 45 19 52 18 61 C20 55 25 49 33 45Z';
const EAR_IN = 'M31 50 C24 50 19 59 19 69 C19 75 22 79 25 75 C28 70 27 59 31 50Z';
const MUZZLE = 'M57 41 C55 51 54.5 61 53 70 C45 71.5 41.5 79 45 85.5 C48.5 90.5 71.5 90.5 75 85.5 C78.5 79 75 71.5 67 70 C65.5 61 65 51 63 41 C61 40.2 59 40.2 57 41Z';
const TAIL = 'M84 103 C95 102 102 96 104 86 C105 80 105 75 103 71 C101 68.5 97.5 69.5 97.5 73 C98.5 84 94 92 82 96Z';
const TAIL_TIP = 'M103 71 C101 68.5 97.5 69.5 97.5 73 C97.8 76 98 78.5 97.9 80.5 C100 81.5 102.5 81.5 104.6 80.6 C105 77 104.5 73.5 103 71Z';
const NOSE = 'M54.6 73.6 C54.6 70.6 65.4 70.6 65.4 73.6 C65.4 76.4 62.4 78.6 60 78.6 C57.6 78.6 54.6 76.4 54.6 73.6Z';

export default {
  id: 'briciola',
  head: { top: 37 },
  draw({ c, droop: d, puff, g }) {
    const fur = soft('briciola-fur', c.b1), ear = soft('briciola-ear', c.b2, { hi: light(c.b2, .3) });
    const defs = fur.def + ear.def;
    const tr = puff ? -8 : lerp(-2, 62, d);
    const tail = `<g transform="rotate(${tr.toFixed(1)} 85 100)"><g class="${puff ? 'wag' : ''}">${shape(TAIL, c.b2 === c.b1 ? c.b1 : ear.url)}${shape(TAIL_TIP, c.bl, { w: 0, stroke: 'none' })}<path d="${TAIL}" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/></g></g>`;
    const er = puff ? 16 : lerp(2, -9, d);
    const oneEar = (s) => {
      const p = s < 0 ? EAR : mx(EAR), hi = s < 0 ? EAR_HI : mx(EAR_HI), inside = s < 0 ? EAR_IN : mx(EAR_IN), px = s < 0 ? 37 : 83;
      return grow(px, 44, g, `<g transform="rotate(${(s * -er).toFixed(1)} ${px} 44)">${shape(p, ear.url)}${shade(inside, dark(c.b2, .22), .32)}${gloss(hi, .4)}</g>`);
    };
    const freckles = `<g fill="${c.b2}" opacity=".55"><circle cx="48.5" cy="79" r="1.1"/><circle cx="47" cy="82.6" r="1.1"/><circle cx="71.5" cy="79" r="1.1"/><circle cx="73" cy="82.6" r="1.1"/></g>`;
    const coat = `<g fill="${c.b2}" opacity=".27"><path d="M22 98Q20 88 30 85Q36 87 36 94Q31 98 22 98Z"/><path d="M98 98Q100 88 90 85Q84 87 84 94Q89 98 98 98Z"/></g>`
      + `<path d="M27 89q-2 3-1 6M93 89q2 3 1 6" fill="none" stroke="${dark(c.b2, .2)}" stroke-width="1.2" opacity=".42" stroke-linecap="round"/>`;
    return {
      defs,
      back: grow(85, 100, g, `<g transform="translate(5 -4)">${tail}</g>`),
      body: seat({ fur: fur.url, belly: c.bl, foot: fur.url }) + head(fur.url),
      front: coat + `<path d="${MUZZLE}" fill="${c.bl}"/>` + shade('M44.6 84.8 C49 90.6 71 90.6 75.4 84.8 C70 88 50 88 44.6 84.8Z', dark(c.b1), .25) + freckles + oneEar(-1) + oneEar(1),
      nose: shape(NOSE, '#3b2433', { w: 1.6 }) + `<ellipse cx="57.4" cy="72.9" rx="2.3" ry="1.2" fill="#fff" opacity=".7"/>`,
      shape: SHAPE,
      shadowRx: 40,
    };
  },
};
