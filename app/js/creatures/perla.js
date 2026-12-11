// Perla, la coniglietta (tappa 17): orecchie lunghe (dritte se felice, giù se triste), una perla appesa sulla
// fronte, musetto a cuscinetti col nasino rosa, zampone di dietro e codina a pon pon; una stella d'oro se è felice.
import { soft, shape, gloss, grow, mix, lerp, LINE } from './kit.js';
import { SHAPE, head, seat, mx, cloud, star5 } from './classiche-corpo.js';

const EAR = 'M50.5 42 C44 31 40.5 16 42 6 C43 -0.5 52.5 -1 54 5 C56.5 15 58 29 57.5 41Z';
const EAR_IN = 'M50.6 36.5 C46.6 27 45 16 46.2 9 C47 5 50.6 5 51.4 8.6 C53 16 54 26.5 54 35.5Z';
const BIGFOOT = 'M11 107 C11 103.2 17.5 101.6 25 101.6 C32.5 101.6 36.5 104 36.5 107.2 C36.5 110 32 111.2 24 111.2 C16 111.2 11 110 11 107Z';

export default {
  id: 'perla',
  head: { top: 38 },
  draw({ c, expr, droop: d, puff, g }) {
    const fur = soft('perla-fur', c.b1, { hi: '#ffffff', lo: mix(c.b1, c.b2, .45) });
    const pearl = soft('perla-pearl', '#f6e2f2', { hi: '#ffffff', lo: '#c7a6d8', cx: .35, cy: .3, r: .75 });
    const defs = fur.def + pearl.def;
    const pink = '#ffb0cc';
    // orecchie: dritte e un po' aperte; giù (a orecchie cadenti) quando è triste
    const er = puff ? 2 : lerp(-8, -96, d);
    const ear = (s) => {
      const px = s < 0 ? 53 : 67;
      return grow(px, 41, g, `<g transform="rotate(${(-s * er).toFixed(1)} ${px} 41)">${shape(s < 0 ? EAR : mx(EAR), fur.url)}<path d="${s < 0 ? EAR_IN : mx(EAR_IN)}" fill="${pink}"/>${gloss(s < 0 ? 'M44.6 12 C45 7.5 47 5 49 4.6 C47.4 7 46.4 10 46 14Z' : mx('M44.6 12 C45 7.5 47 5 49 4.6 C47.4 7 46.4 10 46 14Z'), .6)}</g>`);
    };
    const tail = grow(94, 100, g, `<g class="${puff ? 'wag' : ''}">${shape(cloud(99, 98, 7, 6.5, 7, .5), '#ffffff')}</g>`);
    const gem = `<path d="M52 38.6 Q60 44 68 38.6" stroke="#e0a83e" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M60 42.6 L60 45" stroke="#e0a83e" stroke-width="1.5"/>`
      + `<circle cx="60" cy="50.2" r="5" fill="${pearl.url}" stroke="${LINE}" stroke-width="1.5"/><ellipse cx="58.3" cy="48.5" rx="1.7" ry="1.2" fill="#fff"/><path d="M57.4 52.6 Q60 54.4 62.6 52.4" stroke="#fff" stroke-width=".9" fill="none" opacity=".7"/>`;
    const muzzle = `<g fill="#ffffff"><ellipse cx="55.4" cy="79.5" rx="6.4" ry="5.2"/><ellipse cx="64.6" cy="79.5" rx="6.4" ry="5.2"/></g><g fill="${c.b2}" opacity=".7"><circle cx="52" cy="78.4" r=".9"/><circle cx="54.6" cy="81.4" r=".9"/><circle cx="68" cy="78.4" r=".9"/><circle cx="65.4" cy="81.4" r=".9"/></g>`;
    const star = puff ? `<g class="twinkle">${shape(star5(101, 22, 7), '#ffc23d', { w: 1.8 })}</g>` : '';
    return {
      defs,
      aura: star,
      back: tail + ear(-1) + ear(1),
      body: seat({ fur: fur.url, belly: '#ffffff', footD: BIGFOOT, pad: pink }) + head(fur.url),
      front: muzzle + gem,
      nose: shape('M56.6 73.8 C56.6 72 63.4 72 63.4 73.8 C63.4 75.6 61.2 77.2 60 77.2 C58.8 77.2 56.6 75.6 56.6 73.8Z', '#ff8fb4', { w: 1.4 }),
      shape: SHAPE,
      shadowRx: 40,
    };
  },
};
