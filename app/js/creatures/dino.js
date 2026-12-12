// Dino, il piccolo tirannosauro: testone piatto in cima con le arcate sopra gli occhi, sorriso largo coi dentini,
// gola e pancia color crema, braccine corte sul petto, cosce grosse, piedi a tre dita e una coda robusta
// che spazza il pavimento (o si alza e scodinzola, se è felice). Se si arrabbia pesta i piedi: un po' di polvere.
import { LINE, LW2, f, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const INK = '#2b1838';
const HEAD = 'M29 52 C32 41 40 35 49 36 C54 33.5 66 33.5 71 36 C80 35 88 41 91 52 C95 60 98 69 98 78 C98 89 86 94 60 94 C34 94 22 89 22 78 C22 69 25 60 29 52Z';
const CHIN = 'M35 86 C43 91.5 77 91.5 85 86 C84 92 75 95 60 95 C45 95 36 92 35 86Z';
const BODY = 'M36 85 C26 92 23 102 26 110 L94 110 C97 102 94 92 84 85Z';
const THIGH = 'M23 110 C17 104 18 92 28 88 C38 85 45 94 44 106 L42 110Z';
const FOOT = 'M31 111 C29 106 33 103 41 103 C49 103 53 106 52 111Z';
const ARM = 'M47 89 C42 88.5 39.5 92 41.5 95 C43.5 97 47.5 96 49.5 94 C51.5 92 51 89 47 89Z';
const TAIL = 'M37 91 C25 89 13 92 6 99 C2 103 0 107 2 109.5 C10 111 24 110.5 38 108Z';
// più ovali in un solo path (per tenere il disegno leggero)
const ovals = (l) => l.map(([x, y, rx, ry = rx]) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`).join('');
const mirror = (svg) => `<g transform="matrix(-1 0 0 1 120 0)">${svg}</g>`;
const TOOTH = (d) => `<path d="${d}" fill="#fff" stroke="${LINE}" stroke-width=".8" stroke-linejoin="round"/>`;

// La bocca da T-rex (largo sorriso coi dentini) per le espressioni tranquille e felici; le altre restano quelle comuni.
function mouthFor(expr) {
  if (expr === 'happy' || expr === 'love') {
    return `<path d="M43 77 Q60 99 77 77 Q60 82 43 77Z" fill="#7a2b3b" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<path d="M52 87.5 Q60 84 68 87.5 Q60 93 52 87.5Z" fill="#ff8fa8"/>`
      + TOOTH('M46.6 78 l1.9 3.6 l1.9 -3.6Z M69.6 78 l1.9 3.6 l1.9 -3.6Z');
  }
  if (expr === 'neutral' || expr == null) {
    return `<path d="M45 79 Q60 88 75 79" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      + TOOTH('M49.4 81.4 l1.7 3.3 l1.7 -3.3Z M67.2 81.4 l1.7 3.3 l1.7 -3.3Z');
  }
  return undefined;
}

export default {
  id: 'dino',
  head: { top: 35 },
  draw({ c, expr, droop, puff, g }) {
    const skin = soft('dino-skin', c.b1), cream = soft('dino-cream', c.bl, { hi: '#fffdf0' });
    const defs = skin.def + cream.def;
    const spots = (pts) => `<path fill="${c.b2}" opacity=".45" d="${ovals(pts)}"/>`;
    // la coda: alta e scodinzolante se è felice, distesa a terra se è giù
    const ta = lerp(-4, 5, droop) - puff * 16;
    const back = grow(36, 102, g, `<g transform="rotate(${f(ta)} 36 102)"><g class="${puff ? 'wag' : ''}">${shape(TAIL, skin.url)}${spots([[17, 102.5, 1.7], [24, 99, 1.3], [10, 106, 1.1]])}</g></g>`);
    const body = shape(BODY, skin.url)
      + shape('M45 88 C43 98 49 107 60 107 C71 107 77 98 75 88Z', cream.url, { w: LW2 })
      + `<path d="M49.5 96 Q60 99 70.5 96 M48.5 101.5 Q60 104.5 71.5 101.5" stroke="${dark(c.bl, .3)}" stroke-width="1.3" fill="none" opacity=".6"/>`
      + shape(THIGH, skin.url) + mirror(shape(THIGH, skin.url))
      + spots([[27, 95, 1.7], [31.5, 100, 1.2], [92, 96, 1.7], [88, 100.5, 1.1]])
      + shape(HEAD, skin.url)
      + shape(CHIN, cream.url, { w: 0 })
      + shade('M91 52 C95 60 98 69 98 78 C98 87 90 92 80 93 C90 86 93 72 88 55Z', '#2b1838', .14)
      + gloss('M33 54 C35 46 41 41 48 39 C42 44 38 48 36 56Z', .45)
      // le arcate sopra gli occhi e le macchioline sulla testa
      + `<path d="M37 53 Q45 49 53 53 M67 53 Q75 49 83 53" stroke="${dark(c.b1, .2)}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"/>`
      + spots([[56, 39, 1.8], [62.5, 37.5, 1.3], [68, 40, 1.5], [50, 41, 1.1]]);
    const nose = `<path fill="${dark(c.b1, .45)}" d="${ovals([[55, 73, 1.7, 1.1], [65, 73, 1.7, 1.1]])}"/>`;
    const arm = shape(ARM, skin.url, { w: LW2 }) + `<path d="M41.8 94.8 l-1.6 1.8 M44.8 96.4 l-.8 2" stroke="${LINE}" stroke-width="1.1" stroke-linecap="round"/>`;
    const foot = shape(FOOT, skin.url, { w: LW2 }) + `<path fill="${c.bl}" stroke="${LINE}" stroke-width=".8" d="${ovals([[35.5, 109.4, 2.4, 1.7], [41.5, 109.8, 2.4, 1.7], [47.5, 109.4, 2.4, 1.7]])}"/>`;
    const ay = droop * 2.5;
    const limbs = `<g class="pet-paw pet-paw-l">${foot}</g><g class="pet-paw pet-paw-r">${mirror(foot)}</g>` + `<g transform="translate(0 ${f(ay)})">${arm}${mirror(arm)}</g>`;
    // i passi pesanti: un po' di polvere quando si arrabbia
    const aura = expr === 'angry' ? `<path class="smoke" fill="#c9b49a" opacity=".6" d="${ovals([[20, 108, 4], [13, 104, 2.6], [100, 108, 4], [107, 104, 2.6]])}"/>` : '';
    return { defs, aura, back, body, nose, mouth: mouthFor(expr), limbs, shape: `${BODY} ${HEAD}`, shadowRx: 42 };
  },
};
