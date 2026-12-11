// Nuvola, la pecorella di nuvola (tappa 17): lana a riccioli che si gonfia quando è felice, musetto lilla,
// cornini a spirale, orecchiette che pendono e, quando è triste, una nuvoletta che piove.
import { soft, shape, gloss, shade, grow, light, mix, lerp, LINE } from './kit.js';
import { seat, mx, cloud } from './classiche-corpo.js';

const FACE = 'M60 44 C77 44 89 55 89 69 C89 83 77 92 60 92 C43 92 31 83 31 69 C31 55 43 44 60 44Z';
const FACE_SHADE = 'M89 69 C89 83 77 92 60 92 C74 88 85 80 86 64 C86.5 58 86 55 84 52 C87.5 56 89 62 89 69Z';
const EAR = 'M33 61 C25 56 15 58 11.5 64 C15.5 69 25 70.5 33 67Z';
const EAR_IN = 'M30 62.4 C24 59.6 18 60.6 15.5 64 C18.5 66.8 25 67.2 30 65.8Z';
const HORN = 'M40 49 C33 40 20 42 19.5 52 C19 60 29 63 31.5 56.5 C33 52 28.5 49.5 26.5 53';
const LEGFOOT = 'M17.5 107.4 C17.5 105 20.5 104 24.5 104 C28.5 104 31.5 105 31.5 107.4 C31.5 109.8 28.5 110.8 24.5 110.8 C20.5 110.8 17.5 109.8 17.5 107.4Z';

export default {
  id: 'nuvola',
  head: { top: 34 },
  hatDy: (expr) => (expr === 'happy' || expr === 'love' ? -2 : 0),
  draw({ c, expr, droop: d, puff, g }) {
    const wool = soft('nuvola-wool', c.bl, { hi: '#ffffff', lo: mix(c.bl, c.b2, .38) });
    const face = soft('nuvola-face', c.b1, { hi: light(c.b1, .45) });
    const defs = wool.def + face.def;
    const k = (1 + puff * .1) * (.8 + .2 * g), sink = (d * 2.5).toFixed(1);
    const big = (cx, cy, svg) => `<g transform="translate(${cx} ${cy}) scale(${k.toFixed(3)}) translate(${-cx} ${-cy})">${svg}</g>`;
    // la lana: dietro la testa (criniera), il corpo, il ciuffo sulla fronte
    const mane = big(60, 64, shape(cloud(60, 64, 36, 29, 13, .5, -Math.PI / 2), wool.url));
    const bodyW = big(60, 100, shape(cloud(60, 96, 33, 15, 11, .5, -Math.PI / 2), wool.url)
      + gloss('M36 92 C38 87 43 84 49 84 C44 86.5 40 89.5 38.5 93Z', .5));
    const fringe = `<g transform="translate(0 ${sink})">${big(60, 46, shape(cloud(60, 45.5, 17, 6, 8, .55, Math.PI), wool.url) + gloss('M48 42 C50 39.5 54 38.5 57 39 C54 40 51 41 49.5 43Z', .7))}</g>`;
    const er = puff ? 10 : lerp(0, -28, d);
    const ear = (s) => grow(s < 0 ? 32 : 88, 64, g, `<g transform="rotate(${(s * -er).toFixed(1)} ${s < 0 ? 32 : 88} 64)">${shape(s < 0 ? EAR : mx(EAR), face.url)}<path d="${s < 0 ? EAR_IN : mx(EAR_IN)}" fill="#ffc4dc"/></g>`);
    const hornCol = mix(c.b2, '#fff3dd', .45);
    const horn = (s) => grow(s < 0 ? 40 : 80, 49, g, `<path d="${s < 0 ? HORN : mx(HORN)}" stroke="${LINE}" stroke-width="8.4" fill="none" stroke-linecap="round"/><path d="${s < 0 ? HORN : mx(HORN)}" stroke="${hornCol}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    const tail = grow(92, 100, g, `<g class="${puff ? 'wag' : ''}">${shape(cloud(99, 96, 6.5, 5.5, 6, .55), wool.url)}</g>`);
    const sad = expr === 'sad' || expr === 'sulk' || expr === 'sick';
    const rain = sad ? `${shape(cloud(60, 6, 15, 4.5, 7, .55, Math.PI), '#c4cbe6', { w: 2 })}<g class="rain" stroke="#7f9ef5" stroke-width="2.4" stroke-linecap="round"><path d="M48 16 v6"/><path d="M60 19 v6"/><path d="M72 16 v6"/></g>` : '';
    const nose = shape('M57 74 C57 72.6 63 72.6 63 74 C63 75.6 61 77 60 77 C59 77 57 75.6 57 74Z', '#c27aa6', { w: 1.4 });
    return {
      defs,
      aura: rain,
      back: tail + mane,
      body: bodyW + seat({ torso: false, fur: face.url, leg: face.url, foot: mix(c.b2, LINE, .22), footD: LEGFOOT, hoof: mix(c.b2, LINE, .22) })
        + shape(FACE, face.url) + shade(FACE_SHADE, '#2b1838', .1) + gloss('M37 60 C39 53 44 49 50 47.5 C45 51 41 55 39.5 61Z', .45),
      front: ear(-1) + ear(1) + horn(-1) + horn(1) + fringe,
      nose,
      shape: `${FACE} ${cloud(60, 96, 33, 15, 11, .5, -Math.PI / 2)}`,
      shadowRx: 40,
    };
  },
};
