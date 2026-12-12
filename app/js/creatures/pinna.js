// Pinna, lo squaletto che ha lasciato il mare: seduto sulla coda, tutto tondo, azzurro sopra e bianco sotto
// (muso e pancia), una grande pinna dorsale in cima alla testa, le branchie sui fianchi, le pinne pettorali
// come braccine (su se è felice, giù se è triste) e la coda a mezzaluna che sbuca dietro e scodinzola.
// Sorride con tutti i dentini; quando è felice gli girano attorno le bollicine.
import { LINE, LW2, f, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const INK = '#2b1838';
const BODY = 'M60 40 C80 40 92.5 53 93.5 70 C94.5 84 97.5 97 96 105 C95 110 90 111 84 111 L36 111 C30 111 25 110 24 105 C22.5 97 25.5 84 26.5 70 C27.5 53 40 40 60 40Z';
const BELLY = 'M30.5 77 C40 71 50 70.5 60 70.5 C70 70.5 80 71 89.5 77 C90 90 88 101 82 109.5 L38 109.5 C32 101 30 90 30.5 77Z';
const FIN = 'M47 47 C49 37 55 27 67 19 C69 22 69.5 26 69.5 30 C70 36 72 41 75 47Z';
const PEC = 'M31 87 C23 88 15 93 9.5 101 C9 103.5 11 104.5 13.5 104 C20 102 27 99 32 95Z';
const TAIL = 'M83 99 C93 97 102 89 108 78 C110 74.5 114.5 75.5 114 79.5 C113 90 109 98.5 104.5 103.5 C108.5 105 112 107.5 113.5 110.5 C110 113.5 97 113 83 110.5Z';
const FOOT = 'M33 111 C32 106.5 36 104.5 42 104.5 C48 104.5 51 107 50.5 111Z';
const ovals = (l) => l.map(([x, y, rx, ry = rx]) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`).join('');
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;

// Una fila di dentini triangolari appesi a una curva quadratica (x0,y0)-(cx,cy)-(x1,y1).
function teeth(x0, y0, cx, cy, x1, y1, n, h, t0 = .08, t1 = .92) {
  const P = (t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + 1) / n;
    const [ax, ay] = P(a), [bx, by] = P(b), [mx, my] = P((a + b) / 2);
    d += `M${f(ax)} ${f(ay)}L${f(mx)} ${f(my + h)}L${f(bx)} ${f(by)}Z`;
  }
  return `<path d="${d}" fill="#fff" stroke="${LINE}" stroke-width=".7" stroke-linejoin="round"/>`;
}

// La bocca da squaletto (sorriso coi dentini) per le espressioni tranquille e felici; le altre restano quelle comuni.
function mouthFor(expr) {
  if (expr === 'happy' || expr === 'love') {
    return `<path d="M44 78 Q60 97 76 78 Q60 82.5 44 78Z" fill="#7a2b3b" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>`
      + `<path d="M52.5 88.6 Q60 84.6 67.5 88.6 Q60 93.4 52.5 88.6Z" fill="#ff8fa8"/>`
      + teeth(44.8, 78.4, 60, 82.6, 75.2, 78.4, 7, 3.4);
  }
  if (expr === 'neutral' || expr == null) {
    return `<path d="M47 79 Q60 89.5 73 79 Q60 83.5 47 79Z" fill="#7a2b3b" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
      + teeth(47.8, 79.4, 60, 83.4, 72.2, 79.4, 6, 2.5, .1, .9);
  }
  return undefined;
}

export default {
  id: 'pinna',
  head: { top: 40 },
  noTuft: true,
  draw({ c, expr, droop, puff, g }) {
    const skin = soft('pinna-skin', c.b1, { hi: light(c.b1, .45) });
    const fin = soft('pinna-fin', c.b1, { lo: c.b2, cx: .3, cy: .25 });
    const belly = soft('pinna-belly', c.bl, { hi: '#ffffff', lo: '#d6e6f5', cy: .2 });
    const defs = skin.def + fin.def + belly.def;
    const edge = dark(c.b1, .15);
    // la coda a mezzaluna: alta e scodinzolante se è felice, a terra se è giù
    const ta = lerp(-2, 14, droop) - puff * 10;
    const tail = grow(86, 107, g, `<g transform="rotate(${f(ta)} 86 107)"><g class="${puff ? 'wag' : ''}">${shape(TAIL, fin.url)}`
      + `<path d="M90 100.5 C97 97 103 90 107.5 82" stroke="${light(c.b1, .45)}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/></g></g>`);
    // la pinna dorsale: dritta e fiera, un filo piegata se è giù
    const dorsal = grow(61, 46, g, `<g transform="rotate(${f(droop * 9 - puff * 3)} 61 46)">${shape(FIN, fin.url)}`
      + gloss('M51 42 C53 35 57 29 62 25 C58 31 55 36 54 43Z', .45) + '</g>');
    const back = tail + dorsal;
    const gills = `<path d="M29.5 60 q2.2 3.6 1.4 8.2 M33.2 60.6 q2 3.2 1.3 7.4" stroke="${dark(c.b1, .3)}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".8"/>`;
    const body = shape(BODY, skin.url)
      + `<path d="${BELLY}" fill="${belly.url}"/>`
      + `<path d="M30.5 77 C40 71 50 70.5 60 70.5 C70 70.5 80 71 89.5 77" stroke="${edge}" stroke-width="1" fill="none" opacity=".35"/>`
      + shade('M93.5 70 C94.5 84 97.5 97 96 105 C95 110 90 111 84 111 L80 111 C89 101 92 86 90 64 C89 56 86 50 82 46 C89 51 93 60 93.5 70Z', '#2b1838', .13)
      + gloss('M35 60 C37 51 44 45 52 43 C46 47 41 52 39 60Z', .55)
      + gills + mirror(gills)
      + `<path d="M50 99 Q60 102 70 99" stroke="${dark(c.bl, .18)}" stroke-width="1.2" fill="none" opacity=".6" stroke-linecap="round"/>`;
    // il musetto: due narici piccolissime
    const nose = `<path fill="${dark(c.b1, .4)}" d="${ovals([[55.5, 71.5, 1, .7], [64.5, 71.5, 1, .7]])}"/>`;
    // le pinne pettorali come braccine: su se è felice, giù e molli se è triste
    const pa = lerp(0, -22, droop) + puff * 20;
    const pec = grow(31, 91, g, `<g transform="rotate(${f(pa)} 31 91)">${shape(PEC, fin.url, { w: LW2 + .4 })}`
      + `<path d="M28 91 C22 93 17 96 13 100.5" stroke="${light(c.b1, .4)}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/></g>`);
    const foot = shape(FOOT, skin.url, { w: LW2 }) + `<path d="M39 110.5 q2 -2.5 4.5 -2.5" stroke="#fff" stroke-width="1.2" fill="none" opacity=".5" stroke-linecap="round"/>`;
    const limbs = `<g class="pet-paw pet-paw-l">${foot}</g><g class="pet-paw pet-paw-r">${mirror(foot)}</g>` + pec + mirror(pec);
    // le bollicine attorno quando è felice (o una gocciolina sulla testa)
    const aura = puff ? `<g class="twinkle" fill="${light(c.b1, .7)}" fill-opacity=".45" stroke="${c.b1}" stroke-width="1.3"><path d="${ovals([[16, 52, 4], [10.5, 41, 2.4], [104, 46, 3.2], [109, 34, 1.9], [106, 62, 1.6]])}"/></g>`
      + `<path d="M14.5 50.5 a2 2 0 0 1 2 -2 M103 44.8 a1.6 1.6 0 0 1 1.6 -1.6" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/>`
      : expr === 'sad' ? `<path d="M88 44 q3 4.5 0 6.5 q-3 -2 0 -6.5Z" fill="#8fd3ff" stroke="${INK}" stroke-width=".9" opacity=".9"/>` : '';
    const cheeks = `<ellipse cx="34" cy="78" rx="6.5" ry="4.2" fill="${c.spot}" opacity=".6"/><ellipse cx="86" cy="78" rx="6.5" ry="4.2" fill="${c.spot}" opacity=".6"/>`;
    return { defs, aura, back, body, nose, mouth: mouthFor(expr), cheeks, limbs, shape: BODY, shadowRx: 40 };
  },
};
