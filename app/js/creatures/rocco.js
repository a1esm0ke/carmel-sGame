// Rocco, il coccodrillino antico (tappa 19, rarissimo): seduto e paffuto, testone largo con gli occhi sulle due gobbe,
// muso largo con le narici a bottoncino, un sorrisone pieno di dentini bianchi, gola e pancia color crema a placche,
// le creste a spuntoni sui fianchi e sulla coda grossa che si arriccia a destra (e scodinzola se è felice),
// zampine palmate con gli artigli. In testa, tra le gobbe, una coroncina d'oro con le gemme che brilla.
import { LINE, LW, LW2, f, mix, light, dark, soft, vgrad, shape, gloss, shade, grow, lerp } from './kit.js';
import { mx, dots, star4 } from './classiche-corpo.js';

const INK = '#2b1838';
// La testa: due gobbe per gli occhi in cima (fino a y≈44.5), una conca in mezzo per la corona, mascelle larghe, mento a y 96.5.
const HEAD = 'M60 53.2 C63.6 53.2 65.6 46.8 70 44.6 C76.2 41.8 84.2 43 87.8 49 C89.4 51.8 89.6 55 88.8 57.6 C96.2 60.2 101.5 67 101.5 76.5'
  + ' C101.5 86.5 92.5 94.2 78 95.6 C72 96.2 66 96.5 60 96.5 C54 96.5 48 96.2 42 95.6 C27.5 94.2 18.5 86.5 18.5 76.5'
  + ' C18.5 67 23.8 60.2 31.2 57.6 C30.4 55 30.6 51.8 32.2 49 C35.8 43 43.8 41.8 50 44.6 C54.4 46.8 56.4 53.2 60 53.2Z';
const HEAD_SHADE = 'M88.8 57.6 C96.2 60.2 101.5 67 101.5 76.5 C101.5 86.5 92.5 94.2 78 95.6 C90 90 96.5 81 96 71 C95.6 65 92.6 60.6 88.8 57.6Z';
const HEAD_GLOSS = 'M33.6 54.6 C34 49.6 38 45.6 44.4 45 C39.8 47.4 37.4 50.4 36.4 54.4 C35.9 56.4 33.5 56.7 33.6 54.6Z'
  + ' M67.2 48.6 C69.2 46.2 72.2 45.1 75.4 45.1 C73.2 46.2 71.2 47.6 69.6 49.4 C68.8 50.3 66.6 49.9 67.2 48.6Z';
// La gola crema (mascella di sotto), dentro la testa.
const JAW = 'M28.5 84.5 C38 91.5 82 91.5 91.5 84.5 C90 92.5 80 96.5 60 96.5 C40 96.5 30 92.5 28.5 84.5Z';
// Il muso: una zona più chiara sotto gli occhi.
const SNOUT = 'M30 80 C30 73.5 42 71 60 71 C78 71 90 73.5 90 80 C90 85 80 88 60 88 C40 88 30 85 30 80Z';
// Il corpo seduto a pera, le cosce ai lati, la pancia a placche.
const TORSO = 'M38 84 C27 90 23 100 26 107 C27 109.5 30 110.5 34 110.5 L86 110.5 C90 110.5 93 109.5 94 107 C97 100 93 90 82 84Z';
const HAUNCH = 'M16.5 103 C13.5 91 21.5 82 33 83 C44 84 48 96 46 104 C45 108.5 42 110 38 110 L24 110 C20 110 16.5 107 16.5 103Z';
const BELLY = 'M47.5 88 C43.5 95 44 104 46.5 110.2 L73.5 110.2 C76 104 76.5 95 72.5 88 C67 86 53 86 47.5 88Z';
const BELLY_LINES = 'M46.2 94 Q60 97.4 73.8 94 M45.4 99.6 Q60 103 74.6 99.6 M45.8 105.2 Q60 108.2 74.2 105.2';
// La zampa di dietro (palmata, verso l'esterno) e quella davanti, tre dita tonde con gli artigli crema.
const FOOT = 'M34 106 C32 102.5 26 101.4 19.5 102.2 C14.5 102.9 10.6 104.6 9.8 107.4 C9.3 109.4 10.9 110.9 12.9 110.4 C14 111.5 16.4 111.6 17.8 110.7 C19 111.6 21.5 111.7 22.9 110.8 C26.5 111.5 31.5 111.2 34 109.6Z';
const FOOT_LINES = 'M12.9 110.4 L14.6 107.6 M17.8 110.7 L18.8 107.4 M22.9 110.8 L23.2 107.6';
const LEG = 'M39.5 87 C38 95 37 100.5 36 104 C33.8 105 32.6 107.6 34 109.6 C35.4 111.1 37.4 110.9 38.8 110.1 C40.3 111.3 42.7 111.3 44.2 110.2 C45.7 111.3 48.2 111.2 49.6 110 C51.8 110.3 53.2 108.3 52.2 105.8 C51.3 102.6 51.8 95 51.2 87Z';
const LEG_LINES = 'M38.8 110.1 L39.4 106.6 M44.2 110.2 L44.3 106.6';
const CLAWS = [[11.4, 110.6, 1], [15.6, 111.1, 1], [20.4, 111.2, 1], [36.2, 110.9, 1.05], [41.5, 111.3, 1.05], [46.9, 111.2, 1.05]];
// Le macchie scure (squame grandi) su testa e cosce.
const SPOTS = [[24, 96, 2.2], [21.5, 101.5, 1.5], [29, 92.5, 1.4], [96, 96, 2.2], [98.5, 101.5, 1.5], [91, 92.5, 1.4], [56.5, 55, 1.3], [63.5, 55, 1.3], [60, 58.5, 1]];
// La coroncina d'oro: tre punte con le perle, una fascia con le gemme.
const CROWN = 'M51.4 52.6 L50.2 43.4 L55.2 47.2 L60 39.4 L64.8 47.2 L69.8 43.4 L68.6 52.6 C64 54.2 56 54.2 51.4 52.6Z';

// punto e tangente di una cubica
const bz = (P, t) => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  const x = a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], y = a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1];
  const dx = 3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]);
  const dy = 3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]);
  const l = Math.hypot(dx, dy) || 1;
  return { x, y, tx: dx / l, ty: dy / l, nx: dy / l, ny: -dx / l }; // n: il lato "di sopra" (a sinistra della direzione)
};
// Una linea chiusa morbida (Catmull-Rom) per la sagoma della coda.
const smooth = (pts) => {
  const n = pts.length, p = (i) => pts[(i + n) % n];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const a = p(i - 1), b = p(i), c = p(i + 1), e = p(i + 2);
    d += ` C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
};
// Spuntoni (creste) lungo un fianco: base sul bordo, punta verso l'esterno.
const spikes = (P, list, side = 1) => list.map(([t, h, hw, w0 = 0]) => {
  const q = bz(P, t), ox = q.x + side * q.nx * w0, oy = q.y + side * q.ny * w0;
  return `M${f(ox - q.tx * hw)} ${f(oy - q.ty * hw)} L${f(ox + side * q.nx * h)} ${f(oy + side * q.ny * h)} L${f(ox + q.tx * hw)} ${f(oy + q.ty * hw)}Z`;
}).join(' ');

// La coda: una cubica dal fianco destro, arricciata in su (o distesa a terra se è giù), grossa alla base.
function tail(c, d, skin) {
  const up = [[84, 100], [106, 115.5], [127, 103], [115, 80]], dn = [[84, 102], [100, 113], [114, 112.5], [125, 107.5]];
  const P = up.map((p, i) => [lerp(p[0], dn[i][0], d), lerp(p[1], dn[i][1], d)]);
  const w = (t) => 9.6 * Math.pow(1 - t, .8) + 1.6;
  const N = 9, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, q = bz(P, t);
    top.push([q.x + q.nx * w(t), q.y + q.ny * w(t)]);
    bot.push([q.x - q.nx * w(t), q.y - q.ny * w(t)]);
  }
  const e = bz(P, 1);
  const outline = smooth([...top, [e.x + e.tx * 1.8, e.y + e.ty * 1.8], ...bot.reverse()]);
  // le creste: sul dorso della coda (il lato esterno della curva), più piccole verso la punta
  const ridge = spikes(P, [[.5, 4.4, 2.4], [.62, 4, 2.2], [.73, 3.5, 2], [.83, 2.9, 1.7], [.92, 2.2, 1.3]].map(([t, h, hw]) => [t, h, hw, w(t) - .6]), d > .5 ? 1 : -1);
  const bands = [.42, .58, .74].map((t) => { const q = bz(P, t), k = w(t) * .9; return `M${f(q.x + q.nx * k)} ${f(q.y + q.ny * k)} L${f(q.x - q.nx * k * .55)} ${f(q.y - q.ny * k * .55)}`; }).join(' ');
  const sh = [.25, .4, .55, .7].map((t, i) => { const q = bz(P, t), k = w(t) * .45; return `${i ? 'L' : 'M'}${f(q.x + q.nx * k)} ${f(q.y + q.ny * k)}`; }).join(' ');
  return shape(ridge, c.b2, { w: LW2 })
    + shape(outline, skin)
    + `<path d="${bands}" stroke="${c.b2}" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".45"/>`
    + `<path d="${sh}" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".35"/>`;
}

// Le zigzag di dentini lungo una curva (quadratica): base sulla curva, punta verso dir (+1 giù, -1 su).
function teeth(p0, p1, p2, ts, len, hw, dir) {
  return ts.map((t) => {
    const u = 1 - t, x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]), l = Math.hypot(dx, dy);
    const tx = dx / l, ty = dy / l, nx = -ty * dir, ny = tx * dir;
    return `M${f(x - tx * hw)} ${f(y - ty * hw)} L${f(x + nx * len)} ${f(y + ny * len)} L${f(x + tx * hw)} ${f(y + ty * hw)}Z`;
  }).join(' ');
}
const TOOTH = (d) => `<path d="${d}" fill="#fff" stroke="${LINE}" stroke-width=".8" stroke-linejoin="round"/>`;

// Il sorrisone coi cento dentini (tranquillo e felice); le altre espressioni usano la bocca comune.
function mouthFor(expr, baby) {
  const a = baby ? 40 : 34, b = 120 - a;
  if (expr === 'happy' || expr === 'love') {
    const p0 = [a, 77], p1 = [60, 89], p2 = [b, 77], q1 = [60, baby ? 103 : 106];
    const n = baby ? [.15, .29, .43, .57, .71, .85] : [.11, .22, .33, .44, .56, .67, .78, .89];
    return `<path d="M${a} 77 Q60 89 ${b} 77 Q60 ${q1[1]} ${a} 77Z" fill="#7a2b3b" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`
      + `<path d="M50.5 88.6 Q60 84.4 69.5 88.6 Q60 ${baby ? 91.6 : 93.2} 50.5 88.6Z" fill="#ff8fa8"/>`
      + TOOTH(teeth(p0, p1, p2, n, 3.3, 1.6, 1) + ' ' + teeth(p2, q1, p0, [.17, .31, .69, .83], 2.8, 1.5, 1));
  }
  if (expr === 'neutral' || expr == null) {
    const p0 = [a + 1, 78.5], p1 = [60, 92], p2 = [b - 1, 78.5];
    const n = baby ? [.2, .35, .5, .65, .8] : [.14, .26, .38, .5, .62, .74, .86];
    return TOOTH(teeth(p0, p1, p2, n, 3.3, 1.75, 1) + ' ' + teeth(p0, p1, p2, [.05, .95], 2.8, 1.4, -1))
      + `<path d="M${p0[0]} ${p0[1]} Q60 92 ${p2[0]} ${p2[1]} M${p0[0] - 1.6} ${p0[1] - 2.2} Q${p0[0] - .4} ${p0[1] + .4} ${p0[0] + 1.4} ${p0[1] + .6} M${p2[0] + 1.6} ${p2[1] - 2.2} Q${p2[0] + .4} ${p2[1] + .4} ${p2[0] - 1.4} ${p2[1] + .6}" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  }
  return undefined;
}

export default {
  id: 'rocco',
  head: { top: 44 },
  noTuft: true,
  slim: .9,
  draw({ c, expr, droop, puff, g, age }) {
    const skin = soft('rocco-skin', c.b1, { hi: light(c.b1, .38), lo: dark(c.b1, .22) });
    const cream = soft('rocco-cream', c.bl, { hi: '#fffdf2', lo: mix(c.bl, '#d9c98a', .5) });
    const gold = vgrad('rocco-gold', light(c.spot, .45), mix(c.spot, '#d08a1a', .55));
    const defs = skin.def + cream.def + gold.def;

    // la coda: arricciata e scodinzolante se è felice, distesa a terra se è giù
    const tr = puff ? -10 : lerp(0, 6, droop);
    const back = grow(86, 106, g, `<g transform="rotate(${f(tr)} 86 104)"><g class="${puff ? 'wag' : ''}">${tail(c, Math.min(1, droop * 1.2), skin.url)}</g></g>`)
      // le creste che spuntano dietro le spalle, ai due lati
      + grow(60, 96, g, shape((() => { const L = [[24, 82], [19, 86], [15.5, 92], [14.5, 99]]; const s = spikes(L, [[.2, 4, 2.4], [.5, 4, 2.4], [.8, 3.6, 2.2]], -1); return s + ' ' + mx(s); })(), c.b2, { w: LW2 }));

    const foot = shape(FOOT, skin.url, { w: LW2 }) + shape(mx(FOOT), skin.url, { w: LW2 });
    const frontLeg = (s) => {
      const m = (p) => s < 0 ? p : mx(p);
      const nails = CLAWS.slice(3).map(([x, y, r]) => [s < 0 ? x : 120 - x, y, r]);
      return `<g class="pet-paw pet-paw-${s < 0 ? 'l' : 'r'}">${shape(m(LEG), skin.url, { w: LW2 })}`
        + `<path d="${m(LEG_LINES)}" stroke="${LINE}" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".75"/>`
        + `<path d="${dots(nails)}" fill="${c.bl}" stroke="${LINE}" stroke-width=".7"/></g>`;
    };
    const hindNails = CLAWS.slice(0, 3).flatMap(([x, y, r]) => [[x, y, r], [120 - x, y, r]]);
    const body = shape(TORSO, skin.url) + shape(HAUNCH, skin.url) + shape(mx(HAUNCH), skin.url)
      + `<path d="${dots(SPOTS.slice(0, 6))}" fill="${c.b2}" opacity=".42"/>`
      + foot
      + shape(BELLY, cream.url, { w: LW2 })
      + `<path d="${BELLY_LINES}" stroke="${mix(c.bl, '#8a6a3a', .45)}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/>`
      + shade('M82 84 C93 90 97 100 94 107 C93 109.5 90 110.5 86 110.5 C90 102 89 92 79 86Z', INK, .1)
      + frontLeg(-1) + frontLeg(1)
      + `<path d="${FOOT_LINES} ${mx(FOOT_LINES)}" stroke="${LINE}" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".75"/>`
      + `<path d="${dots(hindNails)}" fill="${c.bl}" stroke="${LINE}" stroke-width=".7"/>`
      // la testa: pelle, gola crema, contorno, ombra a destra, luci sulle gobbe
      + `<path d="${HEAD}" fill="${skin.url}"/>`
      + `<path d="${JAW}" fill="${cream.url}"/>`
      + shade(HEAD_SHADE, INK, .13)
      + `<path d="${HEAD}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`
      + gloss(HEAD_GLOSS, .5)
      + `<path d="M35.5 57.5 Q45 49 54.5 57.5 M65.5 57.5 Q75 49 84.5 57.5" stroke="${c.b2}" stroke-width="1.7" fill="none" stroke-linecap="round" opacity=".5"/>`
      + `<path d="${dots(SPOTS.slice(6))}" fill="${c.b2}" opacity=".4"/>`;

    // il muso (scende un filo se è giù) e la coroncina
    const sy = f(droop * 1.6);
    const snout = `<path d="${SNOUT}" fill="${light(c.b1, .22)}" opacity=".55" transform="translate(0 ${sy})"/>`
      + gloss('M36 76.5 C38 74.2 43 73 47 73.2 C43 74.4 40 75.6 38 77.4 C37 78.2 35.4 77.6 36 76.5Z', .3);
    const cr = droop > .5 ? -7 * droop : puff ? 4 : 0;
    const sparkle = `<path class="twinkle" d="${star4(72.5, 38, 3)}" fill="${light(c.spot, .25)}"/>`
      + (puff ? `<path class="twinkle" style="animation-delay:.5s" d="${star4(46.5, 37.5, 2.3)} ${star4(79.5, 45.5, 1.7)}" fill="${light(c.spot, .5)}"/>` : '');
    const crown = grow(60, 52, g, `<g transform="rotate(${f(cr)} 60 52)">`
      + shape(CROWN, gold.url, { w: LW2 })
      + `<path d="M51.3 49.4 C56 50.8 64 50.8 68.7 49.4" stroke="${mix(c.spot, '#b06a10', .6)}" stroke-width="1.1" fill="none"/>`
      + `<path d="${dots([[50.2, 43.2, 1.5], [60, 39.2, 1.7], [69.8, 43.2, 1.5]])}" fill="#fff8e0" stroke="${LINE}" stroke-width=".8"/>`
      + `<path d="M60 48.6 L62 51 L60 53.2 L58 51Z" fill="#ff4d7a" stroke="${LINE}" stroke-width=".8" stroke-linejoin="round"/>`
      + `<path d="${dots([[54.6, 51.4, 1.15], [65.4, 51.4, 1.15]])}" fill="#5fc8ff" stroke="${LINE}" stroke-width=".7"/>`
      + gloss('M52.6 50.6 L52 45.6 L54 47.2Z M58.6 46.2 L60 42.4 L60.6 45Z', .6)
      + `</g>${sparkle}`);

    // le narici: due bottoncini sul muso
    const nose = `<g transform="translate(0 ${sy})">${shape('M51.6 75.4 C51.6 73 57.8 73 57.8 75.4 C57.8 77.4 51.6 77.4 51.6 75.4Z M62.2 75.4 C62.2 73 68.4 73 68.4 75.4 C68.4 77.4 62.2 77.4 62.2 75.4Z', light(c.b1, .12), { w: 1.5 })}`
      + `<path d="${dots([[54.9, 75.3, .95], [65.1, 75.3, .95]])}" fill="${INK}"/></g>`;

    return {
      defs, back, body, front: snout + crown, nose,
      mouth: mouthFor(expr, age === 'neonato'),
      shape: `${HEAD} ${TORSO}`,
      shadowRx: 44,
    };
  },
};
