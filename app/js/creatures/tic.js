// Tic, l'orologio da taschino che ha preso vita: la cassa di metallo è la testa, il quadrante è il viso
// (gli occhi sopra le lancette), la corona con l'anello in cima, la chiavetta della carica sul fianco,
// un corpicino tondo con le braccine incrociate e due ingranaggi per piedi.
// Le lancette cambiano con l'umore: 10:10 quando sorride, 8:20 quando è giù, mezzogiorno e venti di solito.
import { LINE, LW, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';

const CX = 60, CY = 63, R = 37, DIAL = 28.5;
const INK = '#2b1838';
const BODY = 'M34 96 C34 86 46 82 60 82 C74 82 86 86 86 96 C86 105 76 110 60 110 C44 110 34 105 34 96Z';
const KEY = 'M10 90 C3 84 3 76 9 76 C13 76 14 81 14.5 86 C15 81 16 76 20 76 C26 76 26 84 19 90Z';
const rad = (deg) => (deg - 90) * Math.PI / 180;
const at = (deg, r) => [CX + r * Math.cos(rad(deg)), CY + r * Math.sin(rad(deg))];

// un ingranaggio di n denti attorno a (x, y)
function gear(x, y, r, n = 8) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = Math.PI / n * .55;
    for (const [da, rr] of [[-w * 1.25, r * .78], [-w * .7, r], [w * .7, r], [w * 1.25, r * .78]]) pts.push(`${f(x + rr * Math.cos(a + da))} ${f(y + rr * Math.sin(a + da))}`);
  }
  return `M${pts.join(' L')}Z`;
}
// i segni delle ore: doppi a 12, 3, 6 e 9 (come i numeri romani), singoli sulle altre
const TICKS = Array.from({ length: 12 }, (_, i) => {
  const deg = i * 30, main = i % 3 === 0;
  const one = (d) => { const [x1, y1] = at(d, DIAL - 5.5), [x2, y2] = at(d, DIAL - 2); return `M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}`; };
  return main ? one(deg - 2.4) + one(deg + 2.4) : one(deg);
}).join(' ');
const hand = (deg, len, w) => {
  const [tx, ty] = at(deg, len), [bx, by] = at(deg + 180, 4), [lx, ly] = at(deg - 90, w), [rx, ry] = at(deg + 90, w);
  const [mx, my] = at(deg, len * .62);
  const [mlx, mly] = [mx + (lx - CX) * 1.6, my + (ly - CY) * 1.6], [mrx, mry] = [mx + (rx - CX) * 1.6, my + (ry - CY) * 1.6];
  return `M${f(bx)} ${f(by)} L${f(lx)} ${f(ly)} L${f(mlx)} ${f(mly)} L${f(tx)} ${f(ty)} L${f(mrx)} ${f(mry)} L${f(rx)} ${f(ry)}Z`;
};

export default {
  id: 'tic',
  head: { top: 21 },  // il cappello si appoggia sulla corona (la cassa comincia a y=26)
  noTuft: true,              // niente ciuffo da adolescente: è un orologio
  hatDy: () => 0,
  draw({ c, expr, droop, puff, g }) {
    const metal = soft('tic-metal', c.b1, { lo: dark(c.b1, .3) }), brass = soft('tic-brass', c.spot, { hi: light(c.spot, .55) });
    const face = soft('tic-dial', c.bl, { hi: '#ffffff', lo: mix(c.bl, c.b1, .45), cx: .42, cy: .36 });
    const defs = metal.def + brass.def + face.def;
    // le lancette: [ore, minuti]
    const [hDeg, mDeg] = puff ? [-60, 60] : droop > .6 ? [240, 120] : expr === 'angry' ? [-45, 45] : [125, 0];
    const crown = grow(60, 27, g, `<ellipse cx="60" cy="11.5" rx="6.5" ry="5.5" fill="none" stroke="${LINE}" stroke-width="4.6"/><ellipse cx="60" cy="11.5" rx="6.5" ry="5.5" fill="none" stroke="${c.spot}" stroke-width="2"/>`
      + shape('M56.5 27 L56.5 21 L63.5 21 L63.5 27Z', metal.url, { w: LW2 })
      + shape('M54 21.5 C54 16 66 16 66 21.5 C66 23.5 54 23.5 54 21.5Z', brass.url, { w: LW2 }));
    // la chiavetta della carica: gira (scodinzola) se è felice, pende se è giù
    const ka = lerp(0, -38, droop);
    const key = grow(27, 96, g, `<g transform="rotate(${f(ka)} 27 96)"><g class="${puff ? 'wag' : ''}"><path d="M28 96 H14.5 V88" stroke="${LINE}" stroke-width="5.4" fill="none" stroke-linejoin="round"/><path d="M28 96 H14.5 V88" stroke="${c.b1}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>`
      + `${shape(KEY, metal.url, { w: LW2 })}<g fill="${dark(c.b1, .2)}"><circle cx="9" cy="81" r="1.6"/><circle cx="20" cy="81" r="1.6"/></g></g></g>`);
    const back = crown + key;
    const body = shape(BODY, metal.url)
      + `<path d="M38 100 C46 106 74 106 82 100" stroke="${dark(c.b1, .25)}" stroke-width="1.4" fill="none" opacity=".7"/>`
      + `<circle cx="${CX}" cy="${CY}" r="${R}" fill="${metal.url}" stroke="${LINE}" stroke-width="${LW}"/>`
      + `<circle cx="${CX}" cy="${CY}" r="${R - 4.5}" fill="${dark(c.b1, .12)}" stroke="${dark(c.b1, .35)}" stroke-width="1.2"/>`
      + `<circle cx="${CX}" cy="${CY}" r="${DIAL}" fill="${face.url}" stroke="${LINE}" stroke-width="${LW2}"/>`
      + gloss('M30 48 C34 38 43 31 53 29 C45 34 38 40 34 50Z', .6)
      + shade(`M${CX + R} ${CY} A${R} ${R} 0 0 1 ${CX} ${CY + R} C${CX + 22} ${CY + 30} ${CX + 32} ${CY + 18} ${CX + 33} ${CY - 6}Z`, INK, .16)
      + `<path d="${TICKS}" stroke="${dark(c.b2, .2)}" stroke-width="1.5" stroke-linecap="round"/>`
      // le lancette dietro agli occhi
      + `<path d="${hand(mDeg, 23, 1.3)} ${hand(hDeg, 15, 1.6)}" fill="${INK}" opacity=".85"/>`
      + `<circle cx="${CX}" cy="${CY}" r="2.6" fill="${c.spot}" stroke="${INK}" stroke-width="1"/>`;
    // gli occhi comuni, ma con le palpebre del colore del quadrante quando è stanco
    let eyes;
    if (expr === 'tired' || expr === 'sick') {
      const line = (d) => `<path d="${d}" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
      eyes = `<ellipse cx="45" cy="66" rx="6" ry="8" fill="${INK}"/><ellipse cx="75" cy="66" rx="6" ry="8" fill="${INK}"/><circle cx="47" cy="63" r="2.4" fill="#fff"/><circle cx="77" cy="63" r="2.4" fill="#fff"/>`
        + `<path d="M37 66 Q45 55 53 66Z M67 66 Q75 55 83 66Z" fill="${c.bl}"/>` + line('M37 66 H53') + line('M67 66 H83');
    }
    // le braccine a tubo incrociate sul petto, e i piedi a ingranaggio
    const ay = droop * 3;
    const arms = `<g transform="translate(0 ${f(ay)})">`
      + `<path d="M27 86 C34 96 50 99 66 93" stroke="${LINE}" stroke-width="7.6" fill="none" stroke-linecap="round"/><path d="M27 86 C34 96 50 99 66 93" stroke="${c.b1}" stroke-width="3.8" fill="none" stroke-linecap="round"/>`
      + `<path d="M93 86 C86 96 70 99 54 93" stroke="${LINE}" stroke-width="7.6" fill="none" stroke-linecap="round"/><path d="M93 86 C86 96 70 99 54 93" stroke="${light(c.b1, .15)}" stroke-width="3.8" fill="none" stroke-linecap="round"/>`
      + `<path d="M34 92.5 l1.6 -3 M40 95.5 l1.2 -3.2 M86 92.5 l-1.6 -3 M80 95.5 l-1.2 -3.2" stroke="${dark(c.b1, .3)}" stroke-width="1.1" stroke-linecap="round"/></g>`;
    const feet = [42, 78].map((x, i) => `<g class="pet-paw pet-paw-${i ? 'r' : 'l'} pet-gear"><path d="${gear(x, 103.5, 7.5)}" fill="${brass.url}" stroke="${LINE}" stroke-width="${LW2}" stroke-linejoin="round"/><circle cx="${x}" cy="103.5" r="2.4" fill="${dark(c.spot, .35)}"/></g>`).join('');
    const limbs = feet + arms;
    // allo scoccare della felicità suona: le righine dello squillo attorno alla corona
    const aura = puff ? `<g class="twinkle" stroke="${c.spot}" stroke-width="2.2" stroke-linecap="round"><path d="M44 12 l-6 -3 M43 19 l-7 1 M76 12 l6 -3 M77 19 l7 1"/></g>` : '';
    return { defs, aura, back, body, eyes, limbs, shape: `M${CX - R} ${CY} A${R} ${R} 0 1 1 ${CX + R} ${CY} A${R} ${R} 0 1 1 ${CX - R} ${CY}Z ${BODY}`, shadowRx: 34 };
  },
};
