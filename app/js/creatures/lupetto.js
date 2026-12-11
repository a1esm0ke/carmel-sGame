// Lupetto, il cucciolo di lupo grigio: fiero e coraggioso. Orecchie grandi a punta con l'interno chiaro,
// maschera chiara sul muso con i ciuffi sulle guance, due macchioline chiare sopra gli occhi, gorgiera
// soffice sul petto e una coda folta con la punta chiara che scodinzola quando è felice (e cade quando è giù).
import { LINE, LW, LW2, f, mix, light, soft, vgrad, shape, gloss, shade, grow, lerp } from './kit.js';
import { seat, mx, SHAPE } from './classiche-corpo.js';

// La testa: tonda in alto, con due ciuffi per guancia che sporgono ai lati, mento a y 93.5.
const HEAD = 'M60 37 C82 37 96 50 97 64 C97.5 69 99 72 102.5 75 C99.5 76 97.5 77 96.5 78.5 C99 81 101.5 84 103 87.5 C98 88 94 88 90.5 87.5 C84 91 73 93.5 60 93.5'
  + ' C47 93.5 36 91 29.5 87.5 C26 88 22 88 17 87.5 C18.5 84 21 81 23.5 78.5 C22.5 77 20.5 76 17.5 75 C21 72 22.5 69 23 64 C24 50 38 37 60 37Z';
// La maschera chiara: sale a striscia tra gli occhi, passa sotto gli occhi e scende sulle guance coi ciuffi.
const MASK = 'M60 50 C63.5 50 64.5 57 65.5 63 C66.5 69 70.5 73 77 74 C84 75 91 74.5 96.5 78.5 C99 81 101.5 84 103 87.5 C98 88 94 88 90.5 87.5 C84 91 73 93.5 60 93.5'
  + ' C47 93.5 36 91 29.5 87.5 C26 88 22 88 17 87.5 C18.5 84 21 81 23.5 78.5 C29 74.5 36 75 43 74 C49.5 73 53.5 69 54.5 63 C55.5 57 56.5 50 60 50Z';
// Il "cappuccio" più scuro sulla fronte, a punta verso la striscia chiara.
const CAP = 'M41 42 C49 37.8 71 37.8 79 42 C74 45.5 66 46.5 60 51 C54 46.5 46 45.5 41 42Z';
const HEAD_SHADE = 'M97 64 C97.5 69 99 72 102.5 75 C99 76 96 77 94 78 C95 70 94 58 89 48 C94 52 96.5 58 97 64Z';
const HEAD_GLOSS = 'M30 57 C31 48 39 41.5 48 40.3 C42 43.5 36.5 48.5 34.3 56.5 C33.5 59.5 30 59.5 30 57Z';
// La gorgiera sul petto: ciuffi chiari sotto il mento.
const RUFF = 'M42 86 C43 94 47 99.5 52 101.5 L55 98.6 L58 102.6 L60 99.4 L62 102.6 L65 98.6 L68 101.5 C73 99.5 77 94 78 86Z';
// L'orecchio sinistro (dietro la testa) e il suo interno chiaro.
const EAR = 'M28.5 55 C24.5 42 24.5 29 29 17 C30.4 15.8 32 15.8 33.4 16.8 C40.5 22.5 48 31 53 41.5Z';
const EAR_IN = 'M33.5 47 C31.5 38.5 31.3 30 32.8 23.5 C38 28 43 34 47 41.5Z';
const EAR_TIP = 'M27.6 24.5 C28 21.8 28.4 19.3 29 17 C30.4 15.8 32 15.8 33.4 16.8 C35.4 18.4 37.4 20.2 39.3 22.2 C35.5 22 31 22.8 27.6 24.5Z';
const NOSE = 'M53.8 72.4 C53.8 69.6 66.2 69.6 66.2 72.4 C66.2 75.4 62.6 77.8 60 77.8 C57.4 77.8 53.8 75.4 53.8 72.4Z';
const BROWS = 'M40.5 55.8 C41 53.4 45.6 52.4 47.8 54 C48.6 55.4 46 57.2 43.4 57.4 C41.6 57.5 40.3 57 40.5 55.8Z';

// La coda folta: due pose con gli stessi comandi (su = fiera, giù = a terra) e in mezzo si mescolano.
const TAIL_UP = 'M84 106 C100 110 116 102 118 88 C120 77 118 66 111 55 C105 61 101 69 100.5 77 C100 86 93 93 84 97Z';
const TAIL_DN = 'M84 106 C93 110.5 103 111.5 110 110.8 C114 110.3 118 108 118 102.5 C113 100.5 106 101 101 101.8 C95 102.5 89 101 84 99Z';
const TIP_UP = 'M111 55 C116 60 119.5 67 119.6 74 L115.6 72 L112.2 75.4 L108.4 72.4 L101.8 74.6 C103 67 106.5 60.5 111 55Z';
const TIP_DN = 'M118 102.5 C119 105.5 117 109 113.5 110.6 L112.4 106.8 L109.8 109.2 L108.8 104.8 L106.4 101.3 C110 100.6 114.5 100.8 118 102.5Z';
const FUR_UP = 'M113 93 C114.5 87 114 82 112.5 78.5';
const FUR_DN = 'M107 107.8 C104 108.4 100.5 108.4 97.5 107.8';
// Mescola due path con la stessa struttura, numero per numero.
const blend = (a, b, k) => { const B = b.match(/-?\d*\.?\d+/g); let i = 0; return a.replace(/-?\d*\.?\d+/g, (n) => f(lerp(+n, +B[i++], k))); };

export default {
  id: 'lupetto',
  head: { top: 37 },
  draw({ c, droop: d, puff, g }) {
    const fur = soft('lupetto-fur', c.b1);
    const mask = soft('lupetto-mask', c.bl, { hi: '#ffffff', lo: mix(c.bl, c.b1, .4) });
    const ear = vgrad('lupetto-ear', mix(c.b1, c.b2, .5), c.b1);
    const inner = soft('lupetto-inner', mix(c.bl, c.spot, .28), { cx: .5, cy: .7, hi: '#fff8ec' });
    const tailG = soft('lupetto-tail', c.b1, { cx: .7, cy: .25, lo: mix(c.b1, c.b2, .45) });
    const leg = vgrad('lupetto-leg', c.b1, light(c.b1, .45));
    const defs = fur.def + mask.def + ear.def + inner.def + tailG.def + leg.def;

    // la coda: alta e fiera, scodinzola se è felice, giù a terra se è triste
    const td = Math.min(1, d * 1.15);
    const tail = blend(TAIL_UP, TAIL_DN, td), tip = blend(TIP_UP, TIP_DN, td);
    const tailSvg = `<g transform="rotate(${f(puff ? 7 : 0)} 86 104)"><g class="${puff ? 'wag' : ''}">`
      + shape(tail, tailG.url) + `<path d="${tip}" fill="${c.bl}"/>`
      + `<path d="${blend(FUR_UP, FUR_DN, td)}" stroke="${mix(c.b1, c.b2, .6)}" stroke-width="${LW2}" fill="none" stroke-linecap="round" opacity=".6"/>`
      + `<path d="${tail}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/></g></g>`;

    // le orecchie: dritte e un filo verso l'interno se è felice, aperte e basse se è giù
    const a = puff ? 4 : -lerp(0, 40, d), ey = puff ? -1.5 : d * 3;
    const oneEar = (s) => {
      const m = (p) => (s < 0 ? p : mx(p)), px = s < 0 ? 41 : 79;
      return grow(px, 47, g, `<g transform="translate(0 ${f(ey)}) rotate(${f(s * -a)} ${px} 47)">`
        + shape(m(EAR), ear.url) + `<path d="${m(EAR_TIP)}" fill="${c.b2}" opacity=".7"/>`
        + shape(m(EAR_IN), inner.url, { w: LW2 }) + `</g>`);
    };
    const back = grow(106, 106, g, tailSvg) + oneEar(-1) + oneEar(1);

    const body = seat({ fur: fur.url, belly: c.bl, leg: leg.url, foot: fur.url, pad: mix(c.b1, c.b2, .35) })
      + shape(RUFF, mask.url, { w: LW2 })
      + shape(HEAD, fur.url)
      + `<path d="${CAP}" fill="${c.b2}" opacity=".32"/>`
      + `<path d="${MASK}" fill="${mask.url}"/>`
      + shade(HEAD_SHADE, '#2b1838', .13)
      + `<path d="${HEAD}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`
      + gloss(HEAD_GLOSS, .45);
    // macchioline chiare sopra gli occhi, ombra sotto il muso, ciuffetti di pelo sulle guance
    const front = `<path d="${BROWS} ${mx(BROWS)}" fill="${c.bl}" opacity=".9"/>`
      + shade('M47 86.5 C52 91 68 91 73 86.5 C67 89.5 53 89.5 47 86.5Z', c.b2, .22)
      + `<path d="M24.5 82.5 l4 1.2 M95.5 82.5 l-4 1.2 M54.5 95 l1.5 2.6 M65.5 95 l-1.5 2.6" stroke="${mix(c.bl, c.b1, .7)}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`;
    const nose = shape(NOSE, '#2e2433', { w: 1.6 }) + `<ellipse cx="57.6" cy="71.9" rx="2.3" ry="1.1" fill="#fff" opacity=".7"/>`;
    return { defs, back, body, front, nose, shape: `${HEAD} ${SHAPE}`, shadowRx: 42 };
  },
};
