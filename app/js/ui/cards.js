// Modulo "cards": le carte a tutta arte delle specie, come le carte da collezione che si sbustano sul telefono.
// - openCard(ui, id, opts): la carta grande sopra a tutto, con lo scenario animato (il "video": strati SVG
//   in parallasse e animazioni CSS in loop), il cucciolo che respira e saltella, la cornice e la lamina olografica
//   secondo la rarità (raro: riflesso, epico: oro, rarissimo: arcobaleno). Si inclina seguendo il dito
//   (e il telefono, se lo permettete con il pulsante). Si chiude toccando fuori, con la X o trascinando giù.
// - openPack(ui, id, done): la bustina "Nido" da aprire alla nascita. Si strappa scorrendo sulla linea (o toccando),
//   la carta esce coperta, si gira e si rivela; epici e rarissimi con lampo, raggi e scintille. Poi done().
// - Nell'album "Famiglia e specie": tenendo premuta (o toccando) una specie vista si apre la sua carta.
// Le parti pure (dati della carta, statistiche, numeri, scenari) sono esportate per i test.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as LF from '../features/life.js';
import * as A0 from '../art.js';
import * as CL from '../features/collection.js';

const IDS = Object.keys(S.SPECIES);
const f = (n, p = 1) => +(+n).toFixed(p);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const escH = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- dati della carta (puri) ----------
export function numberOf(id) {
  const n = IDS.indexOf(id) + 1;
  return { n, total: IDS.length, text: `${n}/${IDS.length}` };
}

// 1..5 da un valore in [lo, hi]
const pips = (v, lo, hi) => clamp(Math.round((v - lo) / (hi - lo) * 4) + 1, 1, 5);
const AMOUNT = ['pochissima', 'poca', 'normale', 'tanta', 'tantissima'];
const BATH = ['lo odia', 'non gli piace', 'così così', 'gli piace', 'lo adora'];
const hhmm = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function statsOf(sp) {
  const fame = pips(sp.hunger ?? 1, 0.8, 1.3), sonno = pips(sp.sleepy ?? 1, 0.8, 1.3);
  const bagno = clamp(Math.round(sp.bath ?? 0) + 3, 1, 5);
  return [
    { key: 'fame', label: 'Fame', value: fame, text: AMOUNT[fame - 1] },
    { key: 'sonno', label: 'Sonno', value: sonno, text: AMOUNT[sonno - 1] },
    { key: 'bagno', label: 'Bagno', value: bagno, text: BATH[bagno - 1] },
    { key: 'sveglia', label: 'Sveglia', value: 0, text: `alle ${hhmm(sp.wake ?? 7)}` },
  ];
}
export function tastesOf(sp) {
  const lab = (k) => (S.FOODS[k] ? S.FOODS[k].label : k);
  return { likes: (sp.likes || []).map(lab), hates: (sp.hates || []).map(lab) };
}
// La cornice: comune, non comune e raro hanno la finestra; epico, rarissimo (e la segreta) sono a tutta arte.
export function frameOf(sp) {
  const t = R.tier(sp.rarity);
  const full = t.rank >= R.rank(R.EPIC) || !!sp.secret;
  const foil = t.id === R.VERY_RARE || t.rank >= 3 || sp.secret ? 'rainbow' : t.id === R.EPIC ? 'gold' : t.id === R.RARE ? 'sheen' : t.id === R.UNCOMMON ? 'faint' : 'none';
  const kind = t.id === R.EPIC ? 'epic' : t.rank >= 3 || sp.secret ? 'vr' : `t${Math.floor(t.rank)}`;
  return { full, foil, kind, tier: t.id, rank: t.rank };
}
export function cardData(id, opts = {}) {
  const sp = S.SPECIES[id];
  if (!sp) return null;
  const sc = SCENES[id] || SCENES.briciola;
  return {
    id, label: sp.label, rarity: R.norm(sp.rarity), secret: !!sp.secret, blurb: sp.blurb,
    number: numberOf(id), stats: statsOf(sp), tastes: tastesOf(sp), delicate: !!sp.sickAt,
    frame: frameOf(sp), scene: sc.name, yours: opts.name ? String(opts.name) : '',
  };
}

// ---------- disegni di base per gli scenari ----------
function prng(seed) { let x = seed % 2147483647 || 1; return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646; }
const seedOf = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
const T = (x, y, inner, s = 1, rot = 0) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''}${s !== 1 ? ` scale(${f(s, 3)})` : ''}">${inner}</g>`;
// animazione: classe a-*, durata, ritardo (negativo: già a metà quando si apre), variabili CSS in più
const an = (cls, d, dl, inner, vars = '') => `<g class="${cls}" style="--d:${f(d, 2)}s;--dl:${f(dl, 2)}s;${vars}">${inner}</g>`;
const grad = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${f(i / Math.max(1, stops.length - 1), 2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const radial = (id, c, o = 1) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const skyRect = (W, H, id, stops) => `<defs>${grad(id, stops)}</defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`;
function hills(W, H, y, amp, n, fill, ph = 0, op = 1) {
  let d = `M-10 ${f(H)} L-10 ${f(y)}`;
  const step = (W + 20) / n;
  for (let i = 0; i < n; i++) {
    const x0 = -10 + i * step, a = amp * (0.6 + 0.4 * Math.sin(i * 1.9 + ph));
    d += ` Q${f(x0 + step / 2)} ${f(y - a * 2)} ${f(x0 + step)} ${f(y)}`;
  }
  return `<path d="${d} L${f(W + 10)} ${f(H)}Z" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
}
const groundTop = (W, H, y, fill, bump = 8) => `<path d="M-10 ${f(y)} Q${f(W * 0.25)} ${f(y - bump)} ${f(W / 2)} ${f(y - bump * 0.6)} T${f(W + 10)} ${f(y)} V${f(H + 10)} H-10Z" fill="${fill}"/>`;
const cloud = (fill, op = 1) => `<g fill="${fill}" opacity="${op}"><ellipse cx="0" cy="0" rx="26" ry="10"/><circle cx="-10" cy="-6" r="10"/><circle cx="6" cy="-9" r="13"/><circle cx="18" cy="-3" r="8"/></g>`;
const tuft = (fill) => `<path d="M-8 0 Q-7 -10 -10 -16 Q-3 -9 -1 0 Q0 -13 3 -19 Q4 -8 2 0 Q5 -9 10 -13 Q7 -5 6 0Z" fill="${fill}"/>`;
const flower = (petal, mid, stem = '#4f9a3a') => `<path d="M0 0 Q1 -8 0 -16" stroke="${stem}" stroke-width="1.6" fill="none"/><g transform="translate(0 -17)" fill="${petal}"><circle cx="0" cy="-4" r="3.4"/><circle cx="4" cy="-1" r="3.4"/><circle cx="2.5" cy="3.4" r="3.4"/><circle cx="-2.5" cy="3.4" r="3.4"/><circle cx="-4" cy="-1" r="3.4"/><circle r="2.5" fill="${mid}"/></g>`;
const butterfly = (c) => `<g class="a-flap" style="--d:.16s;--dl:0s"><path d="M0 0 C-8 -11 -13 -2 -6 2 C-10 8 -3 9 0 2 C3 9 10 8 6 2 C13 -2 8 -11 0 0Z" fill="${c}"/><path d="M-5 -3 C-7 -6 -9 -3 -6 -1Z M5 -3 C7 -6 9 -3 6 -1Z" fill="#fff" opacity=".6"/></g><path d="M0 -4 V4" stroke="#3b2a1a" stroke-width="1.5" stroke-linecap="round"/>`;
const leaf = (c) => `<path d="M0 -6 C5 -4 6 3 0 7 C-6 3 -5 -4 0 -6Z" fill="${c}"/><path d="M0 -5 V6" stroke="#000" stroke-opacity=".18" stroke-width=".8"/>`;
const roundTree = (trunk, crown, hi) => `<rect x="-3" y="-24" width="6" height="24" rx="2" fill="${trunk}"/><g fill="${crown}"><circle cy="-36" r="17"/><circle cx="-12" cy="-27" r="12"/><circle cx="12" cy="-28" r="13"/></g>${hi ? `<circle cx="-6" cy="-42" r="6" fill="${hi}" opacity=".5"/>` : ''}`;
const pine = (c, snow) => `<rect x="-2.5" y="-8" width="5" height="9" fill="#3a2a2a"/><path d="M0 -62 L15 -36 H8 L21 -14 H10 L24 -4 H-24 L-10 -14 H-21 L-8 -36 H-15Z" fill="${c}"/>${snow ? `<path d="M0 -62 L7 -50 L3 -51 L0 -47 L-3 -51 L-7 -50Z M-8 -36 H8 L12 -30 L6 -32 L0 -29 L-6 -32 L-12 -30Z M-10 -14 H10 L15 -9 L7 -11 L0 -8 L-7 -11 L-15 -9Z" fill="${snow}"/>` : ''}`;
const starPath = (r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)} `; } return d + 'Z'; };
const twinkle = (x, y, r, c, d, dl, lo = 0.2) => T(x, y, an('a-tw', d, dl, `<path d="${starPath(r)}" fill="${c}"/>`, `--lo:${lo}`));
const dot = (x, y, r, c, op = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
function rays(R0, n, c, op) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n, b = a + Math.PI / n * 0.45;
    d += `M0 0 L${f(Math.cos(a) * R0)} ${f(Math.sin(a) * R0)} L${f(Math.cos(b) * R0)} ${f(Math.sin(b) * R0)}Z `;
  }
  return `<path d="${d}" fill="${c}" opacity="${op}"/>`;
}
function gear(r, teeth, fill, hole) {
  const ri = r * 0.8, n = teeth * 4;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, rr = (i % 4 === 1 || i % 4 === 2) ? r : ri;
    d += `${i ? 'L' : 'M'}${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)} `;
  }
  return `<path d="${d}Z" fill="${fill}"/><circle r="${f(ri * 0.62)}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="${f(r * 0.08)}"/><circle r="${f(r * 0.22)}" fill="${hole}"/>`;
}
function fern(len, c, flip = 1) {
  const pt = (t) => [flip * (len * 0.55 * t * t), -len * t]; // stelo curvo
  let out = `<path d="M0 0 Q${f(flip * len * 0.05)} ${f(-len * 0.6)} ${f(flip * len * 0.55)} ${f(-len)}" stroke="${c}" stroke-width="2.2" fill="none"/>`;
  for (let k = 1; k <= 9; k++) {
    const t = k / 10, [x, y] = pt(t), sz = len * 0.2 * (1 - t * 0.55);
    out += `<ellipse cx="${f(x - sz * 0.55)}" cy="${f(y)}" rx="${f(sz * 0.6)}" ry="${f(sz * 0.2)}" fill="${c}" transform="rotate(${f(-20 + flip * 10)} ${f(x)} ${f(y)})"/>`;
    out += `<ellipse cx="${f(x + sz * 0.55)}" cy="${f(y)}" rx="${f(sz * 0.6)}" ry="${f(sz * 0.2)}" fill="${c}" transform="rotate(${f(20 + flip * 10)} ${f(x)} ${f(y)})"/>`;
  }
  return out;
}
const fish = (c, fin) => `<path d="M0 0 C6 -7 18 -7 22 0 C18 7 6 7 0 0Z" fill="${c}"/><path d="M1 0 L-7 -6 L-5 0 L-7 6Z" fill="${fin || c}"/><circle cx="16" cy="-1.5" r="1.4" fill="#1d1d2b"/>`;
const bubble = (r) => `<circle r="${f(r)}" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-opacity=".75" stroke-width="1"/><circle cx="${f(-r * 0.35)}" cy="${f(-r * 0.35)}" r="${f(r * 0.25)}" fill="#fff" opacity=".8"/>`;
const lotus = (c1, c2) => `<ellipse cx="0" cy="2" rx="13" ry="3.5" fill="#3f8a52"/><path d="M0 0 C-4 -6 -3 -12 0 -15 C3 -12 4 -6 0 0Z" fill="${c1}"/><path d="M0 0 C-8 -3 -11 -8 -10 -11 C-5 -10 -2 -6 0 0Z M0 0 C8 -3 11 -8 10 -11 C5 -10 2 -6 0 0Z" fill="${c2}"/>`;
const reeds = (c, h) => `<path d="M0 0 Q-2 ${f(-h * 0.6)} -1 ${f(-h)} M4 0 Q5 ${f(-h * 0.5)} 7 ${f(-h * 0.85)} M-4 0 Q-7 ${f(-h * 0.4)} -9 ${f(-h * 0.7)}" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="-1" cy="${f(-h)}" rx="2" ry="5" fill="#7a4a2a"/>`;
const zz = (c) => `<text font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="14" fill="${c}">z<tspan font-size="10" dy="-6">z</tspan></text>`;
const banana = () => `<g fill="#ffd34d" stroke="#c99a1e" stroke-width=".8"><path d="M0 0 C-2 6 0 12 5 15 C2 10 2 5 3 0Z"/><path d="M2 0 C3 6 6 11 11 12 C7 8 6 4 5 0Z"/><path d="M-1 0 C-6 5 -6 11 -3 15 C-4 9 -2 5 1 0Z"/></g><rect x="-1" y="-4" width="5" height="5" rx="1" fill="#6b4a1e"/>`;

// particelle che salgono (spore, braci, bolle, menta...)
function risers(r, n, W, y0, y1, draw, d0, d1, vars = '') {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = y0 + r() * (y1 - y0), d = d0 + r() * (d1 - d0);
    out += T(x, y, an('a-rise', d, -r() * d, draw(i, r), `--sx:${f((r() - 0.5) * 30)}px;${vars}`));
  }
  return out;
}
function fallers(r, n, W, y0, draw, d0, d1, fall) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, d = d0 + r() * (d1 - d0);
    out += T(x, y0 - r() * 20, an('a-fall', d, -r() * d, draw(i, r), `--sx:${f((r() - 0.3) * 50)}px;--dy:${f(fall)}px;--rot:${f(200 + r() * 300)}deg`));
  }
  return out;
}
function starfield(r, n, W, h, c = '#fff') {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * h, s = 0.6 + r() * 1.3;
    out += i % 3 ? an('a-tw', 1.5 + r() * 3, -r() * 4, dot(x, y, s * 0.8, c), '--lo:.25') : twinkle(x, y, s * 2.2, c, 1.2 + r() * 2.5, -r() * 3);
  }
  return out;
}

// ---------- gli scenari: uno per specie ----------
// draw(W, H, G, r) → { sky, far, mid, ground, front }; G = la linea del terreno (dove poggiano i piedi).
export const SCENES = {
  briciola: {
    name: 'Prato al sole',
    draw(W, H, G, r) {
      const sun = T(W * 0.78, G * 0.24, an('a-spin', 60, 0, rays(W * 0.2, 14, '#fff3a6', 0.5)) + `<circle r="${f(W * 0.1)}" fill="#ffe680" opacity=".45"/><circle r="${f(W * 0.07)}" fill="#ffd84d"/>`);
      return {
        sky: skyRect(W, H, 'cdS', ['#71c2ff', '#bfe8ff', '#fff2c2']) + sun,
        far: T(-50, G * 0.3, an('a-drift', 80, -25, cloud('#fff', 0.95), `--dx:${W + 100}px`)) + T(-50, G * 0.52, an('a-drift', 110, -80, cloud('#fff', 0.8), `--dx:${W + 100}px`), 0.7) + hills(W, H, G - 30, 13, 3, '#b8e89c', 1),
        mid: hills(W, H, G - 12, 9, 4, '#93d672', 2.4) + T(W * 0.12, G - 14, roundTree('#8a5a3a', '#5fae4a', '#a6e38a'), 0.65) + T(W * 0.9, G - 16, roundTree('#8a5a3a', '#4f9a3a', '#a6e38a'), 0.8),
        ground: groundTop(W, H, G - 4, '#86cf63', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#76c055"/>`
          + Array.from({ length: 10 }, () => dot(r() * W, G + 2 + r() * (H - G), 1.6, ['#fff', '#ffd84d', '#ff8fb0'][Math.floor(r() * 3)])).join(''),
        front: [0.05, 0.2, 0.8, 0.95].map((x, i) => T(W * x, G + 10 + i % 2 * 6, an('a-sway', 2.4 + i * 0.3, -i, tuft('#5fae4a'), '--a:5deg'))).join('')
          + [0.14, 0.3, 0.72, 0.87].map((x, i) => T(W * x, G + 6 + (i % 2) * 8, an('a-sway', 2 + i * 0.4, -i * 0.7, flower(['#fff', '#ff6b8a', '#ffd84d', '#fff'][i], ['#ffc23d', '#ffe680', '#e0832f', '#ffc23d'][i]), '--a:6deg'), 0.9)).join('')
          + [[0.2, 0.45, '#ff9ad5', 7], [0.7, 0.35, '#ffd84d', 9], [0.55, 0.62, '#8fd3ff', 8]].map(([x, y, c, d], i) => T(W * x, G * y, an('a-wander', d, -i * 2.5, an('a-float', 1.4, -i * 0.4, butterfly(c), '--a:-5px'), `--wx:${f(W * 0.12 * (i % 2 ? -1 : 1))}px`))).join(''),
      };
    },
  },
  muschio: {
    name: 'Bosco delle spore',
    draw(W, H, G, r) {
      const mush = (cap, s) => `<rect x="-3" y="-10" width="6" height="10" rx="2" fill="#f3e8d0"/><path d="M-11 -9 Q0 -24 11 -9Z" fill="${cap}"/><circle cx="-4" cy="-14" r="1.6" fill="#fff" opacity=".8"/><circle cx="4" cy="-12" r="1.3" fill="#fff" opacity=".8"/>` + T(0, -14, an('a-pulse', 2.2 + s, -s, `<circle r="16" fill="url(#cdMg)"/>`, '--lo:.35;--s:1.25'));
      return {
        sky: skyRect(W, H, 'cdS', ['#0b2b2e', '#14463f', '#2c6b4d']) + `<defs>${radial('cdSp', '#e6ff9a')}${radial('cdMg', '#ffe27a', 0.6)}</defs>` + `<ellipse cx="${f(W / 2)}" cy="${f(G * 0.35)}" rx="${f(W * 0.5)}" ry="${f(G * 0.3)}" fill="#7fe0a0" opacity=".12"/>`,
        far: Array.from({ length: 6 }, (_, i) => T(W * (i / 5) + (r() - 0.5) * 20, G - 10, pine('#123b33'), 1.1 + r() * 0.5)).join(''),
        mid: [0.06, 0.93].map((x, i) => `<rect x="${f(W * x - 10)}" y="-10" width="20" height="${f(G + 10)}" fill="#24493a"/><path d="M${f(W * x - 10)} ${f(G * 0.4)} q6 6 0 14" stroke="#3d6e52" stroke-width="3" fill="none"/>`).join('') + hills(W, H, G - 6, 6, 4, '#1d4a34', 1),
        ground: groundTop(W, H, G - 2, '#2f6b3f', 5) + `<rect y="${f(G + 10)}" width="${W}" height="${f(H)}" fill="#265a35"/>` + T(W * 0.2, G + 2, mush('#ff8f5a', 0)) + T(W * 0.82, G + 4, mush('#ffd24d', 1), 0.8) + T(W * 0.68, G + 10, mush('#ff8f5a', 0.5), 0.55),
        front: [-1, 1].map((fl, i) => T(i ? W + 4 : -4, G + 22, an('a-sway', 3.5, -i * 1.2, fern(W * 0.22, '#3f8a4a', -fl), '--a:3deg'))).join('')
          + risers(r, 16, W, G * 0.55, G + 10, () => `<circle r="5" fill="url(#cdSp)"/><circle r="1.4" fill="#f4ffc8"/>`, 6, 11, `--dy:-${f(G * 0.8)}px`)
          + Array.from({ length: 5 }, () => an('a-tw', 1 + r() * 1.5, -r() * 2, `<circle cx="${f(r() * W)}" cy="${f(G * (0.3 + r() * 0.5))}" r="1.8" fill="#fff6a6"/>`, '--lo:0')).join(''),
      };
    },
  },
  nuvola: {
    name: 'Sopra le nuvole',
    draw(W, H, G, r) {
      const big = (s) => T(0, 0, cloud('#fff', 1), s);
      const drifters = (n, y0, y1, op, s0) => Array.from({ length: n }, (_, i) => { const d = 40 + r() * 50; return T(-60, y0 + r() * (y1 - y0), an('a-drift', d, -r() * d, T(0, 0, cloud('#fff', op), s0 + r() * 0.5), `--dx:${W + 120}px`)); }).join('');
      return {
        sky: skyRect(W, H, 'cdS', ['#8fc0ff', '#c6dcff', '#ffe1ef']) + `<defs>${radial('cdSun', '#fff7d6', 0.9)}</defs>` + T(W * 0.25, G * 0.25, an('a-pulse', 4, 0, `<circle r="${f(W * 0.2)}" fill="url(#cdSun)"/>`, '--lo:.7;--s:1.08'))
          + `<path d="M${f(-W * 0.1)} ${f(G * 0.95)} A${f(W * 0.7)} ${f(W * 0.7)} 0 0 1 ${f(W * 1.1)} ${f(G * 0.95)}" fill="none" stroke-width="${f(W * 0.05)}" stroke="url(#cdRb)" opacity=".35"/><defs>${grad('cdRb', ['#ff8fb0', '#ffd36e', '#9dffb0', '#8fd3ff', '#c59dff'], 1, 0)}</defs>`,
        far: drifters(4, G * 0.15, G * 0.6, 0.7, 0.6),
        mid: drifters(3, G * 0.55, G * 0.85, 0.9, 1),
        ground: Array.from({ length: 7 }, (_, i) => T(W * (i / 6), G + 8 + (i % 2) * 6, big(1.5 + (i % 3) * 0.3))).join('') + `<rect y="${f(G + 10)}" width="${W}" height="${f(H)}" fill="#fff"/>` + `<rect y="${f(G + 18)}" width="${W}" height="${f(H)}" fill="#eef2ff"/>`,
        front: drifters(2, G * 0.9, G + 20, 0.85, 1.2) + Array.from({ length: 6 }, () => twinkle(r() * W, G * (0.1 + r() * 0.7), 2.4, '#fff', 1.2 + r() * 2, -r() * 2, 0.1)).join(''),
      };
    },
  },
  brace: {
    name: 'Il vulcano',
    draw(W, H, G, r) {
      const vx = W * 0.62, vy = G * 0.42;
      const volcano = `<path d="M${f(vx - W * 0.55)} ${f(G)} L${f(vx - W * 0.1)} ${f(vy)} Q${f(vx)} ${f(vy + 8)} ${f(vx + W * 0.1)} ${f(vy)} L${f(vx + W * 0.6)} ${f(G)}Z" fill="#3a1a22"/>`
        + `<path d="M${f(vx - 6)} ${f(vy + 4)} q-4 ${f(G * 0.2)} -18 ${f(G * 0.5)} M${f(vx + 8)} ${f(vy + 4)} q6 ${f(G * 0.25)} 22 ${f(G * 0.5)}" stroke="#ff6a2d" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
        + an('a-glow', 1.6, 0, `<ellipse cx="${f(vx)}" cy="${f(vy + 2)}" rx="${f(W * 0.1)}" ry="6" fill="#ffb347"/>`, '--lo:.5;--hi:1');
      const smoke = Array.from({ length: 4 }, (_, i) => T(vx + (r() - 0.5) * 10, vy - 4, an('a-rise', 7, -i * 1.75, `<circle r="${f(10 + i * 3)}" fill="#6b4a52" opacity=".55"/>`, `--sx:${f(20 + r() * 30)}px;--dy:-${f(G * 0.45)}px;--o:.7`))).join('');
      return {
        sky: skyRect(W, H, 'cdS', ['#1f0b1c', '#5a1f2e', '#d9532f', '#ff9a4a']) + starfield(r, 8, W, G * 0.25, '#ffd3a6'),
        far: smoke + volcano,
        mid: hills(W, H, G - 8, 9, 3, '#4a2128', 0.5) + T(W * 0.1, G - 6, `<path d="M-14 0 L-6 -20 L4 -12 L12 0Z" fill="#2e1418"/>`),
        ground: groundTop(W, H, G - 2, '#2b1316', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#241012"/>`
          + an('a-glow', 1.3, -0.5, `<path d="M${f(W * 0.08)} ${f(G + 12)} l14 6 l10 -3 l16 8 M${f(W * 0.7)} ${f(G + 9)} l12 7 l14 -2 l9 9" stroke="#ff5a1f" stroke-width="2.4" fill="none" stroke-linecap="round"/>`, '--lo:.35;--hi:1'),
        front: risers(r, 18, W, G * 0.5, G + 20, (i) => `<circle r="${i % 3 ? 1.6 : 2.4}" fill="${i % 2 ? '#ffb347' : '#ff6a2d'}"/>`, 3.5, 7, `--dy:-${f(G * 0.7)}px`),
      };
    },
  },
  perla: {
    name: 'Stagno sotto la luna',
    draw(W, H, G, r) {
      const mx = W * 0.72, my = G * 0.24, pondY = G - 6;
      return {
        sky: skyRect(W, H, 'cdS', ['#141a46', '#2c3576', '#6a63a8']) + `<defs>${radial('cdMoon', '#fff6e0', 0.7)}</defs>` + starfield(r, 20, W, G * 0.6)
          + T(mx, my, an('a-pulse', 3.5, 0, `<circle r="${f(W * 0.18)}" fill="url(#cdMoon)"/>`, '--lo:.6;--s:1.1') + `<circle r="${f(W * 0.08)}" fill="#fff6e0"/><circle cx="${f(W * 0.02)}" cy="${f(-W * 0.015)}" r="${f(W * 0.014)}" fill="#e8dcc0"/>`),
        far: hills(W, H, G - 26, 12, 3, '#232a5e', 0.8) + Array.from({ length: 4 }, (_, i) => T(W * (0.08 + i * 0.3), G - 22, pine('#1b2150'), 0.55 + r() * 0.2)).join(''),
        mid: `<rect y="${f(pondY - 14)}" width="${W}" height="${f(H)}" fill="#33428a"/>`
          + Array.from({ length: 4 }, (_, i) => an('a-wave', 2.4 + i * 0.4, -i, `<path d="M${f(mx - 18 + i * 3)} ${f(pondY - 10 + i * 4)} h${f(36 - i * 7)}" stroke="#fff6e0" stroke-width="2" stroke-linecap="round" opacity="${f(0.8 - i * 0.15, 2)}"/>`, '--a:5px')).join('')
          + [0.22, 0.48].map((x, i) => T(W * x, pondY - 6 + i * 3, an('a-ring', 3.5, -i * 1.7, `<ellipse rx="18" ry="4" fill="none" stroke="#bcc6ff" stroke-width="1.2"/>`))).join(''),
        ground: groundTop(W, H, G + 2, '#2d4f5a', 3) + `<rect y="${f(G + 10)}" width="${W}" height="${f(H)}" fill="#25424b"/>` + T(W * 0.86, G + 6, an('a-float', 2.6, 0, lotus('#ffd1e6', '#ff9ac6'), '--a:-2px')) + T(W * 0.12, G + 9, an('a-float', 3, -1, lotus('#fff', '#ffd1e6'), '--a:-2px'), 0.8),
        front: [0.04, 0.96].map((x, i) => T(W * x, G + 16, an('a-sway', 3, -i, reeds('#3f6a52', 46), '--a:3deg'))).join('')
          + Array.from({ length: 6 }, () => an('a-float', 2 + r() * 2, -r() * 2, an('a-tw', 1 + r(), -r(), dot(r() * W, G * (0.45 + r() * 0.45), 1.6, '#fff8b0'), '--lo:0'), '--a:-10px')).join(''),
      };
    },
  },
  tartufo: {
    name: 'Il parco in autunno',
    draw(W, H, G, r) {
      const lamp = `<rect x="-1.6" y="-56" width="3.2" height="56" fill="#3b3346"/><path d="M-6 -56 h12 l-2 -8 h-8Z" fill="#3b3346"/>` + T(0, -60, an('a-pulse', 2.5, 0, `<circle r="9" fill="#ffe7a0" opacity=".5"/>`, '--lo:.4'));
      const bench = `<rect x="-22" y="-14" width="44" height="4" rx="1" fill="#a0603a"/><rect x="-22" y="-22" width="44" height="4" rx="1" fill="#a0603a"/><path d="M-18 -10 v10 M18 -10 v10" stroke="#3b3346" stroke-width="2.5"/>`;
      return {
        sky: skyRect(W, H, 'cdS', ['#ffc98a', '#ffe2b8', '#fff4e0']) + T(-50, G * 0.28, an('a-drift', 90, -40, cloud('#fff', 0.7), `--dx:${W + 100}px`)),
        far: [0.1, 0.35, 0.62, 0.88].map((x, i) => T(W * x, G - 18, roundTree('#7a4a2a', ['#f08a24', '#e2563a', '#f6b73c', '#d9732a'][i], '#ffd08a'), 0.9 + (i % 2) * 0.2)).join(''),
        mid: hills(W, H, G - 8, 5, 3, '#c7d98a', 1) + `<path d="M${f(W * 0.3)} ${f(H)} Q${f(W * 0.45)} ${f(G)} ${f(W * 0.55)} ${f(G - 8)} L${f(W * 0.62)} ${f(G - 8)} Q${f(W * 0.6)} ${f(G)} ${f(W * 0.75)} ${f(H)}Z" fill="#e8d3a8"/>` + T(W * 0.84, G - 4, lamp, 0.9) + T(W * 0.14, G - 2, bench, 0.8),
        ground: groundTop(W, H, G - 2, '#b4cf7a', 3) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#a3c16a"/>` + Array.from({ length: 12 }, () => T(r() * W, G + 4 + r() * 24, leaf(['#f08a24', '#e2563a', '#f6b73c'][Math.floor(r() * 3)]), 0.8, r() * 360)).join('')
          + T(W * 0.73, G + 10, `<path d="M-8 0 h16" stroke="#f3ead8" stroke-width="5" stroke-linecap="round"/><circle cx="-9" cy="-2" r="3" fill="#f3ead8"/><circle cx="-9" cy="2" r="3" fill="#f3ead8"/><circle cx="9" cy="-2" r="3" fill="#f3ead8"/><circle cx="9" cy="2" r="3" fill="#f3ead8"/>`, 0.8, -12),
        front: fallers(r, 10, W, -10, (i) => T(0, 0, leaf(['#f08a24', '#e2563a', '#f6b73c', '#c9602a'][i % 4]), 1.1), 6, 11, G + 30),
      };
    },
  },
  pigiamino: {
    name: 'La cameretta',
    draw(W, H, G, r) {
      const wx = W * 0.26, wy = G * 0.18, ww = W * 0.3, wh = G * 0.4;
      const win = `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="#1c1a4a"/>` + `<circle cx="${f(wx + ww * 0.68)}" cy="${f(wy + wh * 0.32)}" r="${f(ww * 0.14)}" fill="#fff3c4"/><circle cx="${f(wx + ww * 0.74)}" cy="${f(wy + wh * 0.28)}" r="${f(ww * 0.12)}" fill="#1c1a4a"/>`
        + Array.from({ length: 5 }, () => twinkle(wx + 6 + r() * (ww - 12), wy + 6 + r() * (wh - 12), 2, '#fff', 1.2 + r() * 2, -r() * 2)).join('')
        + `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="none" stroke="#f3e6ff" stroke-width="5"/><path d="M${f(wx + ww / 2)} ${f(wy)} v${f(wh)} M${f(wx)} ${f(wy + wh / 2)} h${f(ww)}" stroke="#f3e6ff" stroke-width="3"/>`
        + `<path d="M${f(wx - 10)} ${f(wy - 4)} q${f(ww * 0.2)} ${f(wh * 0.5)} 0 ${f(wh + 10)} M${f(wx + ww + 10)} ${f(wy - 4)} q${f(-ww * 0.2)} ${f(wh * 0.5)} 0 ${f(wh + 10)}" stroke="#ffb3d1" stroke-width="10" fill="none" stroke-linecap="round"/>`;
      const garland = `<path d="M0 ${f(G * 0.08)} Q${f(W / 2)} ${f(G * 0.2)} ${W} ${f(G * 0.06)}" stroke="#d8c6ff" stroke-width="1.2" fill="none"/>` + Array.from({ length: 8 }, (_, i) => { const x = (i + 0.5) / 8 * W, y = G * 0.08 + Math.sin((i + 0.5) / 8 * Math.PI) * G * 0.1; return twinkle(x, y + 4, 4, ['#ffd84d', '#ff9ad5', '#9dffb0', '#8fd3ff'][i % 4], 1.4, -i * 0.3, 0.35); }).join('');
      const lamp = `<rect x="-2" y="-30" width="4" height="30" fill="#c9b6f0"/><path d="M-12 -30 L-8 -46 H8 L12 -30Z" fill="#ffd1a6"/>` + T(0, -36, an('a-pulse', 3, 0, `<circle r="22" fill="#ffd9a0" opacity=".35"/>`, '--lo:.5;--s:1.15'));
      return {
        sky: skyRect(W, H, 'cdS', ['#3a2d6b', '#5b4596', '#7b62b8']) + Array.from({ length: 6 }, (_, i) => `<path d="M${f(i * W / 5)} 0 v${f(G)}" stroke="#fff" stroke-opacity=".05" stroke-width="${f(W / 12)}"/>`).join(''),
        far: win + garland,
        mid: T(W * 0.86, G - 2, lamp, 1) + `<rect x="${f(W * 0.04)}" y="${f(G * 0.72)}" width="${f(W * 0.18)}" height="4" fill="#a68ad8"/>` + T(W * 0.08, G * 0.72, `<rect x="-6" y="-14" width="10" height="14" rx="2" fill="#ff9ab5"/><rect x="5" y="-18" width="8" height="18" rx="2" fill="#8fd3ff"/>`),
        ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#6a52a6"/><ellipse cx="${f(W / 2)}" cy="${f(G + 10)}" rx="${f(W * 0.42)}" ry="${f(16)}" fill="#ffb3d1"/><ellipse cx="${f(W / 2)}" cy="${f(G + 10)}" rx="${f(W * 0.34)}" ry="11" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 4"/>`
          + T(W * 0.12, G + 4, `<ellipse rx="20" ry="11" fill="#d8c6ff"/><ellipse rx="14" ry="6" cy="-2" fill="#fff" opacity=".35"/>`) + T(W * 0.88, G + 8, `<ellipse rx="16" ry="9" fill="#9dd6ff"/>`),
        front: Array.from({ length: 4 }, (_, i) => T(W * (0.58 + i * 0.07), G * 0.62, an('a-zz', 4, -i * 1, zz('#fff'), `--sx:${f(16 + i * 4)}px;--dy:-${f(G * 0.45)}px`))).join('')
          + risers(r, 6, W, G * 0.4, G, () => `<path d="${starPath(3)}" fill="#ffe680"/>`, 7, 10, `--dy:-${f(G * 0.5)}px`),
      };
    },
  },
  dino: {
    name: 'La giungla delle felci',
    draw(W, H, G, r) {
      const ptero = `<path d="M0 0 L-14 -5 L-6 0 L-14 5Z M0 0 L14 -5 L6 0 L14 5Z" fill="#4a6a3a"/><path d="M-2 0 h8" stroke="#4a6a3a" stroke-width="3" stroke-linecap="round"/>`;
      return {
        sky: skyRect(W, H, 'cdS', ['#a8e2c0', '#d8f2c6', '#fff3c2']) + T(W * 0.24, G * 0.3, `<circle r="${f(W * 0.09)}" fill="#fff6c9" opacity=".8"/>`),
        far: `<path d="M${f(W * 0.5)} ${f(G - 20)} L${f(W * 0.72)} ${f(G * 0.38)} L${f(W * 0.8)} ${f(G * 0.4)} L${f(W)} ${f(G - 20)}Z" fill="#8fb39a"/>` + T(W * 0.76, G * 0.36, an('a-rise', 6, 0, `<circle r="7" fill="#c9d8c9"/>`, `--dy:-${f(G * 0.2)}px;--sx:16px;--o:.8`))
          + T(-30, G * 0.3, an('a-drift', 26, -8, an('a-float', 0.6, 0, ptero, '--a:-4px'), `--dx:${W + 60}px`), 0.9) + hills(W, H, G - 22, 10, 3, '#7fb07a', 2),
        mid: [0.0, 0.3, 0.7, 1.0].map((x, i) => T(W * x, G - 6, an('a-sway', 4 + i * 0.5, -i, fern(W * (0.28 + (i % 2) * 0.08), '#4f8f42', i < 2 ? 1 : -1), '--a:3deg'))).join(''),
        ground: groundTop(W, H, G - 2, '#6aa84f', 5) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#5d9645"/>` + Array.from({ length: 5 }, () => T(r() * W, G + 4 + r() * 18, `<ellipse rx="6" ry="3" fill="#8a7a5a"/>`)).join(''),
        front: [-1, 1].map((fl, i) => T(i ? W * 1.02 : -W * 0.02, G + 24, an('a-sway', 3, -i, fern(W * 0.24, '#3d7a35', -fl), '--a:4deg'))).join('')
          + T(W * 0.26, G * 0.55, an('a-wander', 6, 0, `<g class="a-flap" style="--d:.08s;--dl:0s"><ellipse cx="-5" rx="6" ry="2" fill="#bfe8ff" opacity=".8"/><ellipse cx="5" rx="6" ry="2" fill="#bfe8ff" opacity=".8"/></g><path d="M0 -1 v10" stroke="#2f8a7a" stroke-width="2"/>`, '--wx:40px'))
          + risers(r, 8, W, G * 0.4, G, () => dot(0, 0, 1.2, '#fff8c0'), 8, 12, `--dy:-${f(G * 0.4)}px;--o:.7`),
      };
    },
  },
  lillo: {
    name: 'Il giardino delle fate',
    draw(W, H, G, r) {
      const bigFlower = (c, m, h) => `<path d="M0 0 Q4 ${f(-h * 0.5)} 0 ${f(-h)}" stroke="#6cc79a" stroke-width="3" fill="none"/>` + T(0, -h, `<g fill="${c}">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="10" transform="rotate(${a})"/>`).join('')}</g><circle r="5" fill="${m}"/>`);
      const mushroom = `<rect x="-5" y="-22" width="10" height="22" rx="3" fill="#fff7ef"/><path d="M-20 -20 Q0 -46 20 -20Z" fill="#c4a6f0"/><circle cx="-8" cy="-27" r="3" fill="#fff"/><circle cx="6" cy="-31" r="2.4" fill="#fff"/><path d="M-3 0 v-8 a3 3 0 0 1 6 0 v8Z" fill="#8fe0bd"/>`;
      return {
        sky: skyRect(W, H, 'cdS', ['#cdeee2', '#e8f7ef', '#f4e8ff']) + starfield(r, 6, W, G * 0.5, '#ffffff'),
        far: hills(W, H, G - 24, 10, 3, '#bfe9d6', 0.6) + [0.12, 0.88].map((x, i) => T(W * x, G - 18, an('a-sway', 5, -i * 2, bigFlower(i ? '#ffc7e6' : '#d9c8ff', '#fff2a6', G * 0.38), '--a:2deg'))).join(''),
        mid: T(W * 0.84, G - 4, mushroom, 1.1) + T(W * 0.18, G - 2, mushroom, 0.7) + hills(W, H, G - 8, 5, 4, '#a8e6c8', 3),
        ground: groundTop(W, H, G - 2, '#98deba', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#86d3aa"/>` + Array.from({ length: 8 }, () => dot(r() * W, G + 4 + r() * 26, 1.8, ['#fff', '#ffc7e6', '#d9c8ff'][Math.floor(r() * 3)])).join(''),
        front: [0.06, 0.28, 0.74, 0.94].map((x, i) => T(W * x, G + 10, an('a-sway', 2.2 + i * 0.3, -i, flower(['#d9c8ff', '#ffc7e6', '#fff', '#c4f2dc'][i], '#fff2a6', '#5fb88a'), '--a:7deg'), 0.85)).join('')
          + Array.from({ length: 9 }, (_, i) => T(r() * W, G * (0.2 + r() * 0.7), an('a-float', 2 + r() * 2, -r() * 3, an('a-tw', 0.8 + r(), -r(), `<circle r="4" fill="#fff" opacity=".35"/><path d="${starPath(2.6)}" fill="${i % 2 ? '#fff6a6' : '#c4f2dc'}"/>`, '--lo:.3'), '--a:-12px'))).join('')
          + risers(r, 5, W, G * 0.6, G, () => `<circle r="6" fill="#c4f2dc" opacity=".5"/>`, 6, 9, `--dy:-${f(G * 0.5)}px;--o:.6`),
      };
    },
  },
  tic: {
    name: "La bottega dell'orologiaio",
    draw(W, H, G, r) {
      const face = (R0) => `<circle r="${f(R0)}" fill="#fff4dc" stroke="#c9963a" stroke-width="${f(R0 * 0.1)}"/>` + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${f(Math.sin(a) * R0 * 0.78)}" cy="${f(-Math.cos(a) * R0 * 0.78)}" r="${f(R0 * 0.05)}" fill="#8c5a24"/>`; }).join('')
        + an('a-spin', 60, 0, `<path d="M0 ${f(R0 * 0.1)} V${f(-R0 * 0.7)}" stroke="#5b3a1c" stroke-width="${f(R0 * 0.05)}" stroke-linecap="round"/><circle r="0.1" cx="0" cy="${f(R0 * 0.7)}" fill="none"/>`)
        + an('a-spin', 8, 0, `<path d="M0 ${f(R0 * 0.12)} V${f(-R0 * 0.55)}" stroke="#2b1838" stroke-width="${f(R0 * 0.07)}" stroke-linecap="round"/><circle r="0.1" cx="0" cy="${f(R0 * 0.55)}" fill="none"/>`) + `<circle r="${f(R0 * 0.07)}" fill="#5b3a1c"/>`;
      return {
        sky: skyRect(W, H, 'cdS', ['#2a170b', '#5b3416', '#a8692a']) + `<defs>${radial('cdLamp', '#ffd98a', 0.8)}</defs>` + T(W * 0.5, G * 0.3, an('a-pulse', 3, 0, `<circle r="${f(W * 0.45)}" fill="url(#cdLamp)"/>`, '--lo:.55;--s:1.06')),
        far: T(W * 0.15, G * 0.28, an('a-spin', 24, 0, gear(W * 0.17, 12, '#7a4a1c', '#2a170b'))) + T(W * 0.92, G * 0.55, an('a-spinr', 18, 0, gear(W * 0.2, 14, '#8c5a24', '#2a170b'))) + T(W * 0.5, G * 0.24, face(W * 0.13)),
        mid: T(W * 0.32, G * 0.6, an('a-spinr', 9, 0, gear(W * 0.08, 9, '#d9a441', '#5b3416'))) + T(W * 0.78, G * 0.22, an('a-spin', 7, 0, gear(W * 0.06, 8, '#e8b74a', '#5b3416'))) + T(W * 0.08, G * 0.7, an('a-spin', 12, 0, gear(W * 0.1, 10, '#c9963a', '#5b3416')))
          + `<path d="M${f(W * 0.6)} 0 V${f(G * 0.1)}" stroke="#3b2412" stroke-width="2"/>` + T(W * 0.6, G * 0.1, an('a-sway', 1, 0, `<path d="M0 0 V${f(G * 0.25)}" stroke="#c9963a" stroke-width="2"/><circle cy="${f(G * 0.25)}" r="7" fill="#e8b74a"/>`, '--a:18deg'), 1),
        ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#6b4220"/><rect y="${f(G - 4)}" width="${W}" height="5" fill="#8c5a2c"/>` + Array.from({ length: 6 }, () => T(r() * W, G + 8 + r() * 20, gear(3 + r() * 3, 6, '#d9a441', '#6b4220'), 1, r() * 40)).join(''),
        front: risers(r, 12, W, G * 0.3, G, () => dot(0, 0, 1.4, '#ffe08a'), 6, 10, `--dy:-${f(G * 0.5)}px;--o:.8`) + T(W * 0.9, G + 14, an('a-spin', 5, 0, gear(W * 0.07, 8, '#f0c75a', '#6b4220'))),
      };
    },
  },
  lupetto: {
    name: 'Il bosco innevato',
    draw(W, H, G, r) {
      const mx = W * 0.62, my = G * 0.25, mr = W * 0.12;
      return {
        sky: skyRect(W, H, 'cdS', ['#0f1a36', '#22365e', '#4a6390']) + `<defs>${radial('cdMoon', '#eef4ff', 0.6)}</defs>` + starfield(r, 16, W, G * 0.6)
          + T(mx, my, `<circle r="${f(mr * 2.2)}" fill="url(#cdMoon)"/>` + [0, 1, 2].map(i => an('a-ring', 3.6, -i * 1.2, `<circle r="${f(mr * 1.3)}" fill="none" stroke="#dfe8ff" stroke-width="1.6"/>`)).join('') + `<circle r="${f(mr)}" fill="#f2f5ff"/><circle cx="${f(-mr * 0.3)}" cy="${f(-mr * 0.2)}" r="${f(mr * 0.18)}" fill="#d6ddf0"/><circle cx="${f(mr * 0.35)}" cy="${f(mr * 0.25)}" r="${f(mr * 0.12)}" fill="#d6ddf0"/>`),
        far: hills(W, H, G - 30, 14, 3, '#2b3d62', 1.5) + Array.from({ length: 7 }, (_, i) => T(W * (i / 6) + (r() - 0.5) * 16, G - 26, pine('#23345a', '#c9d6f0'), 0.6 + r() * 0.25)).join(''),
        mid: [0.06, 0.24, 0.8, 0.97].map((x, i) => T(W * x, G - 4, pine('#1a2848', '#e6eefc'), 1 + (i % 2) * 0.25)).join(''),
        ground: groundTop(W, H, G - 2, '#e8effc', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#dce6f8"/>` + `<path d="M${f(W * 0.1)} ${f(G + 14)} q20 -4 40 0 M${f(W * 0.62)} ${f(G + 22)} q24 -5 48 0" stroke="#b9c8e6" stroke-width="2" fill="none" stroke-linecap="round"/>`,
        front: fallers(r, 22, W, -10, (i) => `<circle r="${i % 3 ? 1.6 : 2.4}" fill="#fff"/>`, 6, 12, G + 40),
      };
    },
  },
  pinna: {
    name: 'In fondo al mare',
    draw(W, H, G, r) {
      const weed = (h, c) => `<path d="M0 0 C-6 ${f(-h * 0.3)} 6 ${f(-h * 0.6)} 0 ${f(-h)}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      const coral = `<path d="M0 0 V-16 M0 -10 L-8 -20 M0 -8 L7 -18 M-8 -20 V-26 M7 -18 L10 -25" stroke="#ff8fa8" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      const swimmers = [[G * 0.4, '#ffd24d', '#ff9a3d', 1, 14], [G * 0.62, '#ff8fa8', '#ff5f8a', 0.8, 18], [G * 0.25, '#8ff0e0', '#4fc8c0', 0.7, 22]].map(([y, c, fin, s, d], i) => T(-30, y, an('a-drift', d, -i * 6, an('a-float', 1.2, -i * 0.3, T(0, 0, fish(c, fin), s), '--a:-4px'), `--dx:${W + 60}px`))).join('');
      return {
        sky: skyRect(W, H, 'cdS', ['#5fc2e8', '#2a86c0', '#14507f']) + [0.15, 0.42, 0.7].map((x, i) => an('a-glow', 3 + i, -i, `<path d="M${f(W * x)} -10 L${f(W * x + 22)} -10 L${f(W * x + 70)} ${f(G)} L${f(W * x + 20)} ${f(G)}Z" fill="#e6fbff"/>`, '--lo:.04;--hi:.22')).join(''),
        far: T(W * 0.84, G * 0.3, an('a-float', 3, 0, `<path d="M-10 0 Q0 -14 10 0Z" fill="#e8c8ff" opacity=".8"/><path d="M-7 0 q2 10 -2 16 M0 0 q-2 12 1 18 M7 0 q2 10 -1 15" stroke="#e8c8ff" stroke-width="1.5" fill="none" opacity=".8"/>`, '--a:-12px'), 0.9),
        mid: swimmers + [0.06, 0.2, 0.86].map((x, i) => T(W * x, G + 2, an('a-sway', 3 + i * 0.5, -i, weed(G * (0.3 + i * 0.06), i % 2 ? '#2f9a6a' : '#3fb87a'), '--a:7deg'))).join(''),
        ground: groundTop(W, H, G - 2, '#e8d39a', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#dcc488"/>` + T(W * 0.78, G + 4, coral, 1.1) + T(W * 0.3, G + 8, `<path d="M-6 0 a6 6 0 0 1 12 0Z" fill="#ffb3c5"/><path d="M-4 0 l2 -5 M0 0 v-6 M4 0 l-2 -5" stroke="#ff8fa8" stroke-width="1"/>`) + T(W * 0.12, G + 12, `<path d="${starPath(6)}" fill="#ff9a5a"/>`),
        front: risers(r, 14, W, G * 0.6, G + 10, (i) => bubble(i % 3 ? 2.2 : 3.6), 4, 8, `--dy:-${f(G * 0.9)}px`),
      };
    },
  },
  volt: {
    name: "L'hangar al neon",
    draw(W, H, G, r) {
      const grid = Array.from({ length: 9 }, (_, i) => `<path d="M${f(W / 2)} ${f(G - 4)} L${f(-W + i * W * 0.375)} ${f(H)}" stroke="#3ff0ff" stroke-opacity=".35" stroke-width="1"/>`).join('')
        + Array.from({ length: 6 }, (_, i) => `<path d="M0 ${f(G + (i * i + 1) * 3)} H${W}" stroke="#3ff0ff" stroke-opacity="${f(0.4 - i * 0.04, 2)}" stroke-width="1"/>`).join('');
      const beam = (x, c, d, dl) => T(x, 0, an('a-beam', d, dl, `<path d="M-4 0 L4 0 L${f(W * 0.16)} ${f(G)} L${f(-W * 0.16)} ${f(G)}Z" fill="${c}" opacity=".18"/>`, '--a:16deg'));
      return {
        sky: skyRect(W, H, 'cdS', ['#060914', '#111a33', '#1c2850']) + Array.from({ length: 4 }, (_, i) => `<rect x="${f(W * (0.04 + i * 0.25))}" y="${f(G * 0.12)}" width="${f(W * 0.2)}" height="${f(G * 0.62)}" rx="4" fill="#141f3d" stroke="#25345e"/>`).join(''),
        far: Array.from({ length: 4 }, (_, i) => an('a-glow', 1.6 + i * 0.3, -i * 0.5, `<rect x="${f(W * (0.06 + i * 0.25))}" y="${f(G * 0.2)}" width="${f(W * 0.16)}" height="3" rx="1.5" fill="${i % 2 ? '#ff4fd8' : '#3ff0ff'}"/><rect x="${f(W * (0.06 + i * 0.25))}" y="${f(G * 0.66)}" width="${f(W * 0.1)}" height="3" rx="1.5" fill="${i % 2 ? '#3ff0ff' : '#ff4fd8'}"/>`, '--lo:.35;--hi:1')).join('')
          + Array.from({ length: 6 }, () => an('a-tw', 0.8 + r() * 1.5, -r() * 2, `<rect x="${f(r() * W)}" y="${f(G * (0.25 + r() * 0.35))}" width="${f(4 + r() * 10)}" height="2" fill="#3ff0ff"/>`, '--lo:0')).join(''),
        mid: beam(W * 0.25, '#3ff0ff', 3.2, 0) + beam(W * 0.75, '#ff4fd8', 3.8, -1.5) + `<rect y="-4" width="${W}" height="${f(G * 0.06)}" fill="#0b1124"/>` + [0.25, 0.75].map(x => `<rect x="${f(W * x - 8)}" y="${f(G * 0.04)}" width="16" height="5" rx="2" fill="#e8f9ff"/>`).join(''),
        ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#0e1430"/>` + grid + `<rect y="${f(G - 5)}" width="${W}" height="2" fill="#3ff0ff" opacity=".7"/>`,
        front: an('a-scan', 3.5, 0, `<rect y="0" width="${W}" height="2" fill="#3ff0ff" opacity=".45"/><rect y="2" width="${W}" height="14" fill="#3ff0ff" opacity=".06"/>`, `--dy:${f(G)}px`)
          + risers(r, 8, W, G * 0.6, G, (i) => `<rect x="-1" y="-1" width="2" height="2" fill="${i % 2 ? '#3ff0ff' : '#ff4fd8'}"/>`, 3, 6, `--dy:-${f(G * 0.5)}px`),
      };
    },
  },
  bongo: {
    name: 'Tra le liane',
    draw(W, H, G, r) {
      const vine = (len, i) => `<path d="M0 0 C8 ${f(len * 0.3)} -8 ${f(len * 0.6)} 0 ${f(len)}" stroke="#3d7a2a" stroke-width="3" fill="none"/>` + Array.from({ length: 4 }, (_, k) => T(k % 2 ? 4 : -4, len * (0.2 + k * 0.2), leaf('#5fae4a'), 1.4, k % 2 ? 60 : -60)).join('') + (i % 2 ? '' : T(2, len, banana(), 1.1));
      return {
        sky: skyRect(W, H, 'cdS', ['#7fd36a', '#bfe9a0', '#fff1b0']) + T(W * 0.7, G * 0.3, `<circle r="${f(W * 0.12)}" fill="#fff6c9" opacity=".7"/>`),
        far: Array.from({ length: 5 }, (_, i) => T(W * (i / 4), G - 30, roundTree('#4a3420', '#3f8a3a'), 1.3 + r() * 0.3)).join('') + hills(W, H, G - 16, 8, 3, '#4f9a3a', 0.5),
        mid: [0.12, 0.38, 0.66, 0.9].map((x, i) => T(W * x, -4, an('a-swing', 3 + i * 0.4, -i, vine(G * (0.36 + (i % 3) * 0.1), i), '--a:5deg'))).join('') + `<path d="M-10 0 Q${f(W / 2)} ${f(G * 0.12)} ${W + 10} 0" stroke="#3d7a2a" stroke-width="4" fill="none"/>`,
        ground: groundTop(W, H, G - 2, '#5d9a3a', 5) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#548c33"/>` + T(W * 0.82, G + 8, banana(), 1.3, 80) + T(W * 0.2, G + 12, `<path d="M-10 0 C-6 -4 6 -4 10 0 C6 2 -6 2 -10 0Z" fill="#ffd34d" stroke="#c99a1e"/>`),
        front: [-1, 1].map((fl, i) => T(i ? W : 0, G + 26, an('a-sway', 3, -i, `<path d="M0 0 C${f(fl * -10)} -30 ${f(fl * -40)} -40 ${f(fl * -60)} -36 C${f(fl * -40)} -24 ${f(fl * -20)} -12 0 0Z" fill="#3f8a3a"/><path d="M0 0 C${f(fl * -20)} -20 ${f(fl * -40)} -32 ${f(fl * -58)} -35" stroke="#2f6b2a" fill="none"/>`, '--a:4deg'))).join('')
          + fallers(r, 5, W, -10, () => leaf('#6fbf4a'), 8, 12, G + 30),
      };
    },
  },
  zigzag: {
    name: 'Il tempio di giada',
    draw(W, H, G, r) {
      const tx = W / 2, base = G - 6;
      const step = (y, w, h, c) => `<rect x="${f(tx - w / 2)}" y="${f(y - h)}" width="${f(w)}" height="${f(h)}" fill="${c}"/><rect x="${f(tx - w / 2)}" y="${f(y - h)}" width="${f(w)}" height="2.5" fill="#ffcf3d"/>`;
      const temple = step(base, W * 0.9, G * 0.12, '#1f6e58') + step(base - G * 0.12, W * 0.68, G * 0.12, '#24806a') + step(base - G * 0.24, W * 0.46, G * 0.12, '#2a9478')
        + `<path d="M${f(tx - W * 0.2)} ${f(base - G * 0.36)} L${f(tx)} ${f(base - G * 0.52)} L${f(tx + W * 0.2)} ${f(base - G * 0.36)}Z" fill="#1f6e58" stroke="#ffcf3d" stroke-width="2.5"/>` + T(tx, base - G * 0.43, `<circle r="5" fill="#ffcf3d"/>`);
      const pillar = `<rect x="-6" y="${f(-G * 0.62)}" width="12" height="${f(G * 0.62)}" fill="#2a9478"/><rect x="-9" y="${f(-G * 0.62)}" width="18" height="6" fill="#ffcf3d"/><rect x="-9" y="-6" width="18" height="6" fill="#ffcf3d"/><path d="M-6 ${f(-G * 0.45)} h12 M-6 ${f(-G * 0.25)} h12" stroke="#1f6e58" stroke-width="2"/>`;
      const lantern = `<path d="M0 -14 V-8" stroke="#c99a1e"/><rect x="-5" y="-8" width="10" height="13" rx="4" fill="#ff8f3d"/><rect x="-6" y="-9" width="12" height="2" fill="#ffcf3d"/>` + an('a-pulse', 1.8, 0, `<circle cy="-1" r="9" fill="#ffcf3d" opacity=".35"/>`, '--lo:.4;--s:1.2');
      return {
        sky: skyRect(W, H, 'cdS', ['#0c2f28', '#16564a', '#3a9c7c']) + `<defs>${grad('cdRay', ['#ffe68a', 'rgba(255,230,138,0)'])}</defs>`,
        far: temple + [0.3, 0.5, 0.7].map((x, i) => an('a-glow', 3 + i * 0.7, -i, `<path d="M${f(W * x - 6)} -10 L${f(W * x + 6)} -10 L${f(W * x + 34 - i * 20)} ${f(G)} L${f(W * x - 34 + i * 6)} ${f(G)}Z" fill="url(#cdRay)"/>`, '--lo:.15;--hi:.55')).join(''),
        mid: [0.07, 0.93].map(x => T(W * x, G - 2, pillar)).join('') + [0.24, 0.76].map((x, i) => T(W * x, G * 0.3, an('a-float', 2.6, -i, lantern, '--a:-6px'))).join(''),
        ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#2f8a6a"/>` + Array.from({ length: 7 }, (_, i) => `<path d="M${f(i * W / 6)} ${f(G - 4)} L${f(W / 2 + (i - 3) * W * 0.4)} ${f(H)}" stroke="#1f6e58" stroke-width="1.5"/>`).join('') + `<path d="M0 ${f(G + 12)} H${W} M0 ${f(G + 34)} H${W}" stroke="#1f6e58" stroke-width="1.5"/>`,
        front: risers(r, 14, W, G * 0.3, G, () => `<path d="${starPath(2)}" fill="#ffe68a"/>`, 6, 10, `--dy:-${f(G * 0.5)}px;--o:.9`),
      };
    },
  },
  rocco: {
    name: 'Il fiume dei re',
    draw(W, H, G, r) {
      const hz = G - 34, sx = W * 0.5;
      const pyr = (x, s, c) => T(x, hz, `<path d="M-40 0 L0 -36 L40 0Z" fill="${c}"/><path d="M0 -36 L40 0 H18Z" fill="#000" opacity=".15"/>`, s);
      const palm = `<path d="M0 0 Q3 -20 -2 -40" stroke="#3a1f2e" stroke-width="3" fill="none"/>` + [-60, -20, 20, 60, 100].map(a => `<path d="M-2 -40 q${f(Math.cos(a * Math.PI / 180) * 14)} ${f(-6 + Math.sin(a * Math.PI / 180) * 6)} ${f(Math.cos(a * Math.PI / 180) * 22)} ${f(4)}" stroke="#3a1f2e" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('');
      const bird = `<path d="M-6 0 Q-3 -4 0 0 Q3 -4 6 0" stroke="#4a2440" stroke-width="1.6" fill="none"/>`;
      return {
        sky: skyRect(W, H, 'cdS', ['#5a2f7a', '#c94f6a', '#ff8a4a', '#ffd36e']) + `<defs>${radial('cdSun', '#fff0a8', 0.9)}</defs>` + starfield(r, 5, W, G * 0.2, '#ffe0f0')
          + T(sx, hz, an('a-pulse', 4, 0, `<circle r="${f(W * 0.3)}" fill="url(#cdSun)"/>`, '--lo:.6;--s:1.08') + `<circle r="${f(W * 0.13)}" fill="#ffe27a"/>`),
        far: pyr(W * 0.15, 1, '#7a3a52') + pyr(W * 0.82, 0.8, '#6a3048') + pyr(W * 0.3, 0.55, '#8a4a5a') + `<rect y="${f(hz)}" width="${W}" height="3" fill="#7a3a52"/>`
          + Array.from({ length: 3 }, (_, i) => T(-20, G * (0.18 + i * 0.08), an('a-drift', 18 + i * 4, -i * 5, an('a-float', 0.5, -i * 0.2, bird, '--a:-3px'), `--dx:${W + 40}px`))).join(''),
        mid: `<rect y="${f(hz + 3)}" width="${W}" height="${f(H)}" fill="#e87a5a"/><rect y="${f(hz + 16)}" width="${W}" height="${f(H)}" fill="#c95a5a" opacity=".5"/>`
          + Array.from({ length: 5 }, (_, i) => an('a-wave', 2 + i * 0.3, -i * 0.5, `<path d="M${f(sx - 30 + i * 6)} ${f(hz + 6 + i * 5)} h${f(60 - i * 12)}" stroke="#ffe27a" stroke-width="2.4" stroke-linecap="round" opacity="${f(0.9 - i * 0.12, 2)}"/>`, '--a:6px')).join('')
          + [0.18, 0.4, 0.66, 0.86].map((x, i) => T(W * x, hz + 12 + (i % 2) * 8, an('a-float', 2.4 + i * 0.3, -i, lotus(i % 2 ? '#fff' : '#ffc7dc', i % 2 ? '#ffd9e8' : '#ff8fb8'), '--a:-2.5px'), 0.8)).join(''),
        ground: groundTop(W, H, G, '#d9a35a', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#c98a4a"/>` + T(W * 0.1, G + 2, palm, 1.2) + T(W * 0.92, G + 4, palm, 1),
        front: [0.03, 0.22, 0.8, 0.98].map((x, i) => T(W * x, G + 14, an('a-sway', 3 + i * 0.3, -i, reeds('#5a7a3a', 40 + i * 4), '--a:4deg'))).join('')
          + risers(r, 6, W, G * 0.5, G, () => dot(0, 0, 1.3, '#fff3b0'), 7, 10, `--dy:-${f(G * 0.4)}px;--o:.8`),
      };
    },
  },
  stellino: {
    name: 'La notte delle stelle cadenti',
    draw(W, H, G, r) {
      const shoot = (x, y, d, dl) => T(x, y, an('a-shoot', d, dl, `<path d="M0 0 L40 -22" stroke="url(#cdTail)" stroke-width="2.4" stroke-linecap="round"/><circle r="2.6" fill="#fff"/>`, `--dx:-${f(W * 0.5)}px;--dy:${f(W * 0.28)}px`));
      return {
        sky: skyRect(W, H, 'cdS', ['#070826', '#141a52', '#2a2d70']) + `<defs>${grad('cdTail', ['#ffffff', 'rgba(255,255,255,0)'], 1, -0.5)}${radial('cdMw', '#9aa0ff', 0.35)}</defs>`
          + `<ellipse cx="${f(W * 0.5)}" cy="${f(G * 0.35)}" rx="${f(W * 0.7)}" ry="${f(G * 0.12)}" fill="url(#cdMw)" transform="rotate(-24 ${f(W * 0.5)} ${f(G * 0.35)})"/>` + starfield(r, 34, W, G * 0.85, '#fff') + starfield(r, 8, W, G * 0.7, '#ffd34d'),
        far: shoot(W * 0.85, G * 0.12, 5, -1) + shoot(W * 0.6, G * 0.3, 7, -4.5) + shoot(W * 1.0, G * 0.4, 9, -7) + T(W * 0.18, G * 0.2, `<circle r="${f(W * 0.06)}" fill="#fff6c9"/><circle cx="${f(W * 0.025)}" cy="${f(-W * 0.012)}" r="${f(W * 0.055)}" fill="#141a52"/>`),
        mid: hills(W, H, G - 18, 12, 3, '#161a4a', 2),
        ground: groundTop(W, H, G - 2, '#1f2560', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#1a1f52"/>` + Array.from({ length: 7 }, () => an('a-tw', 1 + r() * 2, -r() * 2, dot(r() * W, G + 4 + r() * 30, 1.6, '#ffd34d'), '--lo:.2')).join(''),
        front: Array.from({ length: 5 }, () => T(r() * W, G * (0.3 + r() * 0.6), an('a-float', 2 + r() * 2, -r() * 2, an('a-tw', 1 + r(), -r(), `<path d="${starPath(3)}" fill="#ffe680"/>`, '--lo:.3'), '--a:-10px'))).join(''),
      };
    },
  },
};

// Le misure dello scenario: la finestra delle carte normali (280:232) o tutta la carta.
export const SCENE_BOX = { window: { W: 280, H: 232, G: 196 }, full: { W: 300, H: 420, G: 270 } };
export function sceneLayers(id, full) {
  const sc = SCENES[id] || SCENES.briciola, B = full ? SCENE_BOX.full : SCENE_BOX.window;
  const r = prng(seedOf(id) + (full ? 101 : 0));
  return sc.draw(B.W, B.H, B.G, r);
}

// ---------- la carta (DOM) ----------
const INK = '#2b1838';
const CSS = `
.cd-ov { position: fixed; inset: 0; z-index: 60; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
  background: radial-gradient(circle at 50% 37%, #70506e 0%, #382842 58%, #201c31 100%); touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; animation: cdFade .22s ease-out;
  padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
.cd-ov::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .2; background: radial-gradient(circle, #fff4d9 0 1px, transparent 1.5px) 0 0 / 31px 37px; }
.cd-ov.out { opacity: 0; transition: opacity .2s; }
@keyframes cdFade { from { opacity: 0; } }
.cd-x { position: absolute; right: 12px; top: calc(10px + env(safe-area-inset-top)); width: 42px; height: 42px; border-radius: 50%; border: 1px solid rgba(255,255,255,.3); background: rgba(255,250,242,.18); color: #fff; font: 700 26px/1 Nunito, sans-serif; z-index: 3; }
.cd-tools { display: flex; gap: 8px; align-items: center; min-height: 34px; }
.cd-pill { border: 1px solid rgba(255,255,255,.35); border-radius: 99px; background: rgba(255,250,242,.17); color: #fff; font: 800 13px/1 Nunito, sans-serif; padding: 9px 14px; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 3px 8px rgba(13,9,24,.12); }
.cd-pill svg { width: 15px; height: 15px; }
.cd-hint { color: rgba(255,255,255,.7); font: 700 12.5px/1.2 Nunito, sans-serif; text-align: center; }
.cd-stage { position: relative; width: var(--cw); height: calc(var(--cw) * 88 / 63); font-size: calc(var(--cw) / 22); perspective: 1100px; flex: none; --px: 0; --py: 0; }
.cd-tilt { position: absolute; inset: 0; transform: rotateX(calc(var(--py) * -11deg)) rotateY(calc(var(--px) * 13deg)); will-change: transform; }
.cd-card { position: absolute; inset: 0; border-radius: .95em; overflow: hidden; color: ${INK}; background: var(--fr); box-shadow: 0 1.1em 2.4em rgba(0,0,0,.43), 0 0 0 .08em rgba(255,255,255,.45) inset, 0 0 .3em rgba(255,243,210,.16);
  font-family: Nunito, sans-serif; isolation: isolate; transform: translateZ(0); }
.cd-card.nrm { display: flex; flex-direction: column; padding: .55em; gap: .32em; }
.cd-card.nrm::after { content: ''; position: absolute; inset: .28em; border: .045em solid rgba(255,255,255,.6); border-radius: .75em; pointer-events: none; z-index: 7; }
.cd-card.t0 { --fr: linear-gradient(160deg, #fffaf1, #efdfe0); --ed: #d8bbc7; }
.cd-card.t1 { --fr: linear-gradient(160deg, #f8fff2, #c9ead1); --ed: #82bf9d; }
.cd-card.t2 { --fr: linear-gradient(160deg, #f8fcff, #b7d9ef 55%, #eef6ff); --ed: #72abd4; }
.cd-card.epic { --fr: linear-gradient(135deg, #fff6c9, #e6b33a 24%, #fff3b8 46%, #b8801a 72%, #ffe38a); --ed: #b8801a; }
.cd-card.vr { --fr: #ffd9f0; }
.cd-card.vr::before { content: ''; position: absolute; left: -50%; top: -50%; width: 200%; height: 200%; z-index: -1;
  background: conic-gradient(from 0deg, #ff9ad5, #ffd36e, #9dffb0, #8fd3ff, #c59dff, #ff9ad5); animation: cdSpin 7s linear infinite; }
.cd-head { display: flex; align-items: center; gap: .35em; min-height: 1.6em; }
.cd-name { flex: 1; min-width: 0; font: 600 1.45em/1 Fredoka, Nunito, sans-serif; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cd-num { font: 800 .7em/1 Nunito, sans-serif; opacity: .7; white-space: nowrap; }
.cd-art { position: relative; overflow: hidden; border-radius: .45em; flex: none; aspect-ratio: 280 / 232; background: #222; box-shadow: 0 0 0 .16em var(--ed, #ccc); }
.cd-art.full { position: absolute; inset: .34em; aspect-ratio: auto; border-radius: .7em; box-shadow: 0 0 0 .1em rgba(255,255,255,.55); }
.cd-l { position: absolute; inset: -6%; transform: translate3d(calc(var(--px) * var(--dp) * -.9em), calc(var(--py) * var(--dp) * -.7em), 0); }
.cd-l svg, .cd-pet svg { display: block; width: 100%; height: 100%; overflow: visible; }
.cd-pet { position: absolute; transform: translate3d(calc(var(--px) * var(--dp) * -.9em), calc(var(--py) * var(--dp) * -.7em), 0); }
.cd-bob { width: 100%; height: 100%; animation: cdBob 3.8s ease-in-out infinite; transform-origin: 50% 92%; }
.cd-bob.hop { animation: cdHop .6s ease-out; }
@keyframes cdBob { 0%, 100% { transform: translateY(0); } 30% { transform: translateY(-2.2%); } 55% { transform: translateY(0); } 66% { transform: translateY(-7%) scale(.98, 1.03); } 74% { transform: translateY(0) scale(1.04, .96); } 80% { transform: translateY(0); } }
@keyframes cdHop { 0% { transform: translateY(0) scale(1.06, .94); } 35% { transform: translateY(-16%) scale(.96, 1.05); } 70% { transform: translateY(0) scale(1.05, .95); } 100% { transform: none; } }
.cd-strip { display: flex; justify-content: space-between; gap: .5em; font: 800 .62em/1.1 Nunito, sans-serif; opacity: .75; padding: 0 .2em; }
.cd-info { flex: 1; min-height: 0; overflow: hidden; background: rgba(255,253,247,.83); border: .045em solid rgba(117,72,97,.14); border-radius: .5em; padding: .45em .6em; display: flex; flex-direction: column; gap: .36em; font-size: .82em; line-height: 1.28; }
.cd-stats { display: grid; grid-template-columns: 1fr 1fr; gap: .2em .8em; }
.cd-stat { display: flex; align-items: center; gap: .35em; font-weight: 800; white-space: nowrap; }
.cd-stat b { min-width: 3.6em; font-weight: 800; opacity: .75; }
.cd-pips { display: inline-flex; gap: .16em; }
.cd-pips i { width: .62em; height: .62em; border-radius: 50%; background: rgba(43,24,56,.16); }
.cd-pips i.on { background: var(--pc, #8a5cf6); }
.cd-taste { font-weight: 800; }
.cd-taste span { margin-right: .6em; }
.cd-blurb { font-style: italic; font-weight: 700; opacity: .85; }
.cd-foot { display: flex; justify-content: space-between; align-items: center; font: 800 .62em/1.1 Nunito, sans-serif; padding: 0 .2em; opacity: .85; }
.cd-yours { color: #8a5cf6; }
.cd-full-top { position: absolute; left: .34em; right: .34em; top: .34em; padding: .65em .8em 1.6em; border-radius: .7em .7em 0 0; background: linear-gradient(rgba(0,0,0,.5), transparent); color: #fff;
  display: flex; align-items: center; gap: .4em; text-shadow: 0 .08em .3em rgba(0,0,0,.6); z-index: 2; }
.cd-full-top .cd-num { opacity: .9; }
.cd-full-bot { position: absolute; left: .34em; right: .34em; bottom: .34em; padding: 2.6em .8em .6em; border-radius: 0 0 .7em .7em; color: #fff; z-index: 2;
  background: linear-gradient(transparent, rgba(12,6,20,.62) 32%, rgba(12,6,20,.86)); display: flex; flex-direction: column; gap: .3em; font-size: .76em; line-height: 1.25; text-shadow: 0 .06em .2em rgba(0,0,0,.5); }
.cd-full-bot .cd-pips i { background: rgba(255,255,255,.25); }
.cd-full-bot .cd-pips i.on { background: var(--pc, #ffd34d); }
.cd-full-bot .cd-stat b { opacity: .85; }
.cd-full-bot .cd-foot { padding: 0; font-size: .82em; }
.cd-full-bot .cd-yours { color: #ffd9f0; }
.cd-rib { position: absolute; z-index: 6; top: 3.4em; left: 1.2em; background: #ff4d7a; color: #fff; font: 800 .62em/1 Nunito, sans-serif; padding: .45em .9em; border-radius: 99px; box-shadow: 0 .2em .5em rgba(0,0,0,.3); letter-spacing: .03em; }
.cd-card.full .cd-rib, .cd-card.epic .cd-rib, .cd-card.vr .cd-rib { top: 4.4em; }
.cd-foil { position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; border-radius: inherit; }
.cd-foil i { position: absolute; left: -50%; top: -50%; width: 200%; height: 200%; }
.cd-foil .fa { transform: translate3d(calc(var(--px) * 20%), calc(var(--py) * 14%), 0); }
.cd-foil .fb { transform: translate3d(calc(var(--px) * -24%), calc(var(--py) * -24%), 0); background: radial-gradient(circle at 50% 50%, rgba(255,255,255,.6), rgba(255,255,255,0) 22%); mix-blend-mode: overlay; }
.cd-foil .fc { transform: translate3d(calc(var(--px) * 8%), calc(var(--py) * 8%), 0); }
.f-faint .fa { background: linear-gradient(115deg, transparent 42%, rgba(255,255,255,.35) 50%, transparent 58%); mix-blend-mode: soft-light; }
.f-faint .fb { opacity: .5; }
.f-sheen .fa { background: linear-gradient(115deg, transparent 38%, rgba(255,255,255,.55) 47%, rgba(200,235,255,.4) 50%, transparent 60%); mix-blend-mode: screen; opacity: .55; }
.f-gold .fa { background: repeating-linear-gradient(120deg, rgba(255,220,120,0) 0 6%, rgba(255,214,110,.55) 9%, rgba(255,250,215,.85) 11%, rgba(255,196,80,.45) 13%, rgba(255,220,120,0) 16% 24%); mix-blend-mode: color-dodge; opacity: .3; }
.f-gold .fc { background: radial-gradient(circle, rgba(255,236,170,.9) 0 .06em, transparent .1em) 0 0 / 1.1em 1.3em; mix-blend-mode: overlay; opacity: .5; }
.f-rainbow .fa { background: repeating-linear-gradient(118deg, rgba(255,107,139,0) 0%, rgba(255,107,139,.85) 4%, #ffc56b 7%, #fff86b 10%, #6bffb5 13%, #6bd6ff 16%, #a56bff 19%, rgba(255,107,214,0) 23%, rgba(255,107,214,0) 50%); mix-blend-mode: overlay; opacity: .42; }
.f-rainbow .fc { background: radial-gradient(circle, rgba(255,255,255,.95) 0 .05em, transparent .09em) 0 0 / .9em 1.1em, radial-gradient(circle, rgba(255,255,255,.7) 0 .04em, transparent .08em) .45em .5em / .9em 1.1em; mix-blend-mode: overlay; opacity: .8; }
.cd-back { position: absolute; inset: 0; border-radius: .95em; overflow: hidden; background: radial-gradient(circle at 50% 40%, #cb8ba8, #724d7d 55%, #352747); box-shadow: 0 1.1em 2.4em rgba(0,0,0,.5);
  display: grid; place-items: center; }
.cd-back::before { content: ''; position: absolute; inset: .6em; border-radius: .6em; border: .18em solid rgba(255,227,138,.85);
  background: radial-gradient(circle, rgba(255,255,255,.14) 0 .12em, transparent .16em) 0 0 / 1.4em 1.4em; }
.cd-back svg { width: 62%; position: relative; }
.cd-back .q { position: absolute; font: 700 6em/1 Fredoka, Nunito, sans-serif; color: rgba(255,255,255,.92); text-shadow: 0 .05em .2em rgba(0,0,0,.4); }
.cd-unk-cap { color: #fff; font: 800 14px/1.3 Nunito, sans-serif; text-align: center; max-width: 80vw; }
.cd-still *, .cd-still *::before { animation: none !important; transition: none !important; }
/* l'album: tieni premuto */
.lf-album > div[data-cd-sp] { position: relative; cursor: pointer; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; transition: transform .45s ease-out; }
.lf-album > div.cd-hold { transform: scale(.93); }
.cd-ring { position: absolute; left: 50%; top: 38px; width: 74px; height: 74px; margin: -37px 0 0 -37px; pointer-events: none; transform: rotate(-90deg); }
.cd-ring circle { fill: none; stroke: #8a5cf6; stroke-width: 3.5; stroke-linecap: round; stroke-dasharray: 100; stroke-dashoffset: 100; animation: cdRingFill .45s linear forwards; }
@keyframes cdRingFill { to { stroke-dashoffset: 0; } }
.cd-open-btn { margin: 2px 0 8px; }
/* scenari: le animazioni */
.cd-art .a-float { animation: cdFloat var(--d) ease-in-out var(--dl) infinite alternate; }
.cd-art .a-drift { animation: cdDrift var(--d) linear var(--dl) infinite; }
.cd-art .a-rise { animation: cdRise var(--d) linear var(--dl) infinite; }
.cd-art .a-fall { animation: cdFall var(--d) linear var(--dl) infinite; }
.cd-art .a-tw { animation: cdTw var(--d) ease-in-out var(--dl) infinite alternate; }
.cd-art .a-spin, .cd-art .a-spinr { animation: cdSpin var(--d) linear var(--dl) infinite; transform-box: fill-box; transform-origin: 50% 50%; }
.cd-art .a-spinr { animation-direction: reverse; }
.cd-art .a-sway { animation: cdSway var(--d) ease-in-out var(--dl) infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
.cd-art .a-swing { animation: cdSway var(--d) ease-in-out var(--dl) infinite alternate; transform-box: fill-box; transform-origin: 50% 0; }
.cd-art .a-shoot { animation: cdShoot var(--d) ease-out var(--dl) infinite; }
.cd-art .a-flap { animation: cdFlap var(--d) ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 50%; }
.cd-art .a-wander { animation: cdWander var(--d) ease-in-out var(--dl) infinite; }
.cd-art .a-pulse { animation: cdPulse var(--d) ease-in-out var(--dl) infinite alternate; transform-box: fill-box; transform-origin: 50% 50%; }
.cd-art .a-ring { animation: cdRing var(--d) ease-out var(--dl) infinite; transform-box: fill-box; transform-origin: 50% 50%; }
.cd-art .a-beam { animation: cdSway var(--d) ease-in-out var(--dl) infinite alternate; transform-box: fill-box; transform-origin: 50% 0; }
.cd-art .a-glow { animation: cdGlow var(--d) ease-in-out var(--dl) infinite alternate; }
.cd-art .a-scan { animation: cdScan var(--d) linear var(--dl) infinite; }
.cd-art .a-zz { animation: cdZz var(--d) ease-out var(--dl) infinite; }
.cd-art .a-wave { animation: cdWave var(--d) ease-in-out var(--dl) infinite alternate; }
@keyframes cdFloat { to { transform: translateY(var(--a, -6px)); } }
@keyframes cdDrift { from { transform: translateX(0); } to { transform: translateX(var(--dx, 300px)); } }
@keyframes cdRise { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: var(--o, 1); } 78% { opacity: var(--o, 1); } 100% { transform: translate(var(--sx, 0px), var(--dy, -200px)); opacity: 0; } }
@keyframes cdFall { 0% { transform: translate(0, 0) rotate(0); opacity: 0; } 8% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translate(var(--sx, 20px), var(--dy, 300px)) rotate(var(--rot, 300deg)); opacity: 0; } }
@keyframes cdTw { to { opacity: var(--lo, .2); } }
@keyframes cdSpin { to { transform: rotate(360deg); } }
@keyframes cdSway { from { transform: rotate(calc(var(--a, 4deg) * -1)); } to { transform: rotate(var(--a, 4deg)); } }
@keyframes cdShoot { 0% { transform: translate(0, 0); opacity: 0; } 3% { opacity: 1; } 16% { transform: translate(var(--dx, -150px), var(--dy, 80px)); opacity: 0; } 100% { transform: translate(var(--dx, -150px), var(--dy, 80px)); opacity: 0; } }
@keyframes cdFlap { to { transform: scaleX(.25); } }
@keyframes cdWander { 0%, 100% { transform: translate(0, 0); } 25% { transform: translate(var(--wx, 30px), -18px); } 50% { transform: translate(calc(var(--wx, 30px) * 1.6), 6px); } 75% { transform: translate(calc(var(--wx, 30px) * .6), 16px); } }
@keyframes cdPulse { from { transform: scale(1); opacity: var(--lo, .55); } to { transform: scale(var(--s, 1.12)); opacity: 1; } }
@keyframes cdRing { from { transform: scale(.55); opacity: .85; } to { transform: scale(1.9); opacity: 0; } }
@keyframes cdGlow { from { opacity: var(--lo, .15); } to { opacity: var(--hi, .6); } }
@keyframes cdScan { from { transform: translateY(0); } to { transform: translateY(var(--dy, 200px)); } }
@keyframes cdZz { 0% { transform: translate(0, 0) scale(.5); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(var(--sx, 16px), var(--dy, -70px)) scale(1.15); opacity: 0; } }
@keyframes cdWave { to { transform: translateX(var(--a, 6px)); } }
/* la bustina */
.pk-zone { position: absolute; inset: 0; }
.pk-pack { position: absolute; z-index: 2; left: 11%; top: 2%; width: 78%; height: 96%; animation: pkIn .7s cubic-bezier(.2,1.4,.4,1) both; }
.pk-pack.wiggle { animation: pkWig .5s ease-in-out; }
.pk-pack.gone { pointer-events: none; transition: transform .6s cubic-bezier(.5,0,.8,.4), opacity .6s; transform: translateY(85%) rotate(6deg); opacity: 0; }
@keyframes pkIn { from { transform: translateY(-40%) scale(.6) rotate(-8deg); opacity: 0; } }
@keyframes pkWig { 25% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } 75% { transform: rotate(-2deg); } }
.pk-body, .pk-top { position: absolute; left: 0; right: 0; overflow: hidden; }
.pk-top { top: 0; height: 15%; z-index: 3; transform-origin: 90% 100%; }
.pk-top.torn { transition: transform .55s cubic-bezier(.3,.6,.4,1), opacity .55s .1s; transform: translate(40%, -140%) rotate(28deg); opacity: 0; }
.pk-body { top: 15%; bottom: 0; z-index: 2; }
.pk-body > svg, .pk-top > svg { position: absolute; left: 0; width: 100%; display: block; }
.pk-shine { position: absolute; inset: 0; overflow: hidden; pointer-events: none; mix-blend-mode: overlay; }
.pk-shine i { position: absolute; top: -20%; bottom: -20%; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.85), transparent); animation: pkShine 2.4s ease-in-out infinite; }
@keyframes pkShine { 0% { transform: translateX(0) skewX(-12deg); } 60%, 100% { transform: translateX(420%) skewX(-12deg); } }
.pk-cut { position: absolute; left: 4%; right: 4%; top: 15%; height: .2em; margin-top: -.1em; z-index: 4; border-radius: 99px; background: #fff; transform-origin: 0 50%; transform: scaleX(var(--cut, 0)); box-shadow: 0 0 .6em #fff; }
.pk-line { position: absolute; left: 4%; right: 4%; top: 15%; z-index: 4; border-top: .12em dashed rgba(255,255,255,.85); }
.pk-flip { position: absolute; inset: 0; z-index: 1; transform: translateY(7%) scale(.72); opacity: 0; }
.pk-flip.rise { opacity: 1; transition: transform .65s cubic-bezier(.2,.9,.3,1.1); transform: translateY(-46%) scale(.72); }
.pk-flip.center { z-index: 5; transition: transform .7s cubic-bezier(.3,1.2,.4,1); transform: none; opacity: 1; }
.pk-spin { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .8s cubic-bezier(.4,.1,.2,1); }
.pk-spin.flipped { transform: rotateY(180deg); }
.pk-spin.flat { transition: none; transform: none; }
.pk-face { position: absolute; inset: 0; -webkit-backface-visibility: hidden; backface-visibility: hidden; }
.pk-front { transform: rotateY(180deg); perspective: 1100px; }
.pk-spin.flat .pk-front { transform: none; }
.pk-spin.flat .pk-back { display: none; }
.pk-glow { position: absolute; inset: -4%; border-radius: 1.2em; opacity: 0; pointer-events: none; }
.pk-glow.on { animation: pkGlow .5s ease-in-out infinite alternate; }
.pk-glow.epic { box-shadow: 0 0 2.4em .6em #ffc23d, 0 0 0 .2em #ffe38a inset; }
.pk-glow.vr { box-shadow: 0 0 2.6em .7em #ff9ad5, 0 0 4em 1.2em rgba(143,211,255,.7); }
.pk-glow.t2 { box-shadow: 0 0 1.6em .3em #8fd3ff; }
@keyframes pkGlow { from { opacity: .35; } to { opacity: 1; } }
.pk-shake { animation: pkShake .12s linear infinite; }
@keyframes pkShake { 25% { transform: translate(.08em, -.05em) rotate(.6deg); } 75% { transform: translate(-.08em, .05em) rotate(-.6deg); } }
.pk-burst { position: absolute; left: 50%; top: 50%; width: 230%; height: 230%; margin: -115% 0 0 -115%; z-index: 0; pointer-events: none; opacity: 0; border-radius: 50%;
  -webkit-mask-image: radial-gradient(circle, #000 18%, transparent 68%); mask-image: radial-gradient(circle, #000 18%, transparent 68%); }
.pk-burst.on { transition: opacity .6s; opacity: 1; animation: cdSpin 9s linear infinite; }
.pk-burst.epic { background: repeating-conic-gradient(rgba(255,214,90,.75) 0 7deg, transparent 7deg 20deg); }
.pk-burst.vr { background: repeating-conic-gradient(rgba(255,154,213,.75) 0 6deg, transparent 6deg 12deg, rgba(143,211,255,.75) 12deg 18deg, transparent 18deg 24deg, rgba(255,227,110,.75) 24deg 30deg, transparent 30deg 36deg); }
.pk-burst.t2 { background: repeating-conic-gradient(rgba(170,220,255,.45) 0 6deg, transparent 6deg 24deg); }
.pk-flash { position: fixed; inset: 0; z-index: 70; pointer-events: none; background: #fff; opacity: 0; }
.pk-flash.go { animation: pkFlash .7s ease-out; }
.pk-flash.gold { background: radial-gradient(circle, #fff, #ffe38a 60%, #ffc23d); }
.pk-flash.rb { background: radial-gradient(circle, #fff, #ffd9f0 45%, #c59dff 75%, #8fd3ff); }
@keyframes pkFlash { 0% { opacity: 0; } 18% { opacity: .95; } 100% { opacity: 0; } }
.pk-sp { position: absolute; left: 50%; top: 50%; width: 1.3em; height: 1.3em; margin: -.65em 0 0 -.65em; z-index: 6; pointer-events: none; animation: pkSp 1.3s cubic-bezier(.1,.8,.3,1) forwards; }
@keyframes pkSp { 0% { transform: translate(0, 0) scale(.3) rotate(0); opacity: 1; } 100% { transform: translate(var(--dx), var(--dy)) scale(1) rotate(200deg); opacity: 0; } }
.pk-cap { color: #fff; text-align: center; min-height: 48px; font: 800 14px/1.3 Nunito, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.pk-cap b { font: 600 22px/1.1 Fredoka, Nunito, sans-serif; }
.pk-cap .new { background: #ff4d7a; color: #fff; border-radius: 99px; padding: 2px 10px; font-size: 12px; }
.pk-go { min-width: 180px; }
.pk-ov .cd-tools, .pk-ov .cd-hint, .pk-cap { position: relative; z-index: 2; }
.pk-skip { position: absolute; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); border: 0; background: none; color: rgba(255,255,255,.6); font: 800 13px/1 Nunito, sans-serif; padding: 10px; }
`;

const st = { ui: null, cur: null, pack: null, tiltOK: false, hold: null };
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const PC = { comune: '#8c7a93', 'non comune': '#2f8a57', raro: '#1f6ea0', epico: '#ffb347', rarissimo: '#ff9ad5', leggendario: '#e0a52a' };

function pipsHTML(n, c) { return `<span class="cd-pips" style="--pc:${c}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; }
function statsHTML(d) {
  const c = d.frame.full ? (d.frame.kind === 'epic' || d.frame.kind === 'leg' ? '#ffd34d' : '#ffb3e0') : PC[d.rarity] || '#8a5cf6';
  return `<div class="cd-stats">${d.stats.map(x => `<span class="cd-stat"><b>${x.label}</b>${x.value ? pipsHTML(x.value, c) : `<span>${escH(x.text)}</span>`}</span>`).join('')}</div>`;
}
const tasteHTML = (d) => `<div class="cd-taste">${d.tastes.likes.length ? `<span>Ama: ${d.tastes.likes.map(escH).join(', ')}</span>` : ''}${d.tastes.hates.length ? `<span>Odia: ${d.tastes.hates.map(escH).join(', ')}</span>` : ''}${d.delicate ? '<span>Delicato di salute</span>' : ''}</div>`;

// Il cucciolo grande: la scatola (in % dell'arte) con i piedi sulla linea del terreno.
function petBox(full) {
  const B = full ? SCENE_BOX.full : SCENE_BOX.window;
  const groundPct = -6 + 112 * B.G / B.H; // gli strati sono più grandi del 12% (parallasse)
  const k = full ? 66 : 50; // larghezza in % dell'arte
  const boxH = k * (B.W / B.H) * (136 / 144);
  const bottom = (100 - groundPct) - boxH * (10 / 136) - 0.6;
  return `left:${f(50 - k / 2)}%;width:${k}%;height:${f(boxH)}%;bottom:${f(bottom)}%`;
}
// o.layers / o.petSvg / o.petBox / o.petRot / o.calm: per le carte della collezione (olografiche, arte speciale).
function artHTML(ui, d, o) {
  const full = d.frame.full, B = full ? SCENE_BOX.full : SCENE_BOX.window;
  let L = o.layers;
  if (!L) { try { L = sceneLayers(d.id, full); } catch (err) { console.error(err); L = { sky: '', far: '', mid: '', ground: '', front: '' }; } }
  const layer = (html, dp) => `<div class="cd-l" style="--dp:${dp}"><svg viewBox="0 0 ${B.W} ${B.H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${html}</svg></div>`;
  let pet = o.petSvg;
  if (pet == null) { pet = ''; try { pet = artOf(ui).petMarkup(d.id, o.expr || 'happy', { form: o.form || null, age: o.age || undefined }); } catch (err) { console.error(err); } }
  const svg = `<svg viewBox="-12 -16 144 136" aria-hidden="true">${pet}</svg>`;
  const inner = o.petRot ? `<div class="cd-rot" style="transform:rotate(${f(o.petRot)}deg)">${svg}</div>` : svg;
  return `<div class="cd-art${full ? ' full' : ''}">${layer(L.sky, 0.1)}${layer(L.far, 0.3)}${layer(L.mid, 0.55)}${layer(L.ground, 0.8)}
    <div class="cd-pet" style="${o.petBox || petBox(full)};--dp:.95"><div class="cd-bob${o.calm ? ' calm' : ''}">${inner}</div></div>${layer(L.front, 1.25)}</div>`;
}
function cardHTML(ui, d, o) {
  const F = d.frame, badge = R.badge(d.rarity);
  const yours = d.yours ? `<span class="cd-yours">Il vostro: ${escH(d.yours)}</span>` : '<span></span>';
  const rib = (o.surprise ? '<div class="cd-rib">Sorpresa!</div>' : o.firstTime ? '<div class="cd-rib">Nuova specie!</div>' : ribHTML(o)) + (o.mark || '');
  const foil = F.foil !== 'none' ? `<div class="cd-foil f-${F.foil}"><i class="fa"></i><i class="fc"></i><i class="fb"></i></div>` : '';
  const num = `<span class="cd-num">N. ${d.number.text}</span>`;
  if (F.full) {
    return `<div class="cd-card ${F.cls || F.kind}" role="img" aria-label="Carta di ${escH(d.label)}">${artHTML(ui, d, o)}
      <div class="cd-full-top"><span class="cd-name">${escH(d.label)}</span>${badge}</div>
      <div class="cd-full-bot">${statsHTML(d)}${tasteHTML(d)}<div class="cd-blurb">${escH(d.blurb)}</div>
        <div class="cd-foot">${yours}<span>${d.secret ? 'Segreta · ' : ''}${escH(d.scene)} · ${num}</span></div></div>${rib}${foil}</div>`;
  }
  return `<div class="cd-card nrm ${F.cls || F.kind}" role="img" aria-label="Carta di ${escH(d.label)}">
    <div class="cd-head"><span class="cd-name">${escH(d.label)}</span>${badge}</div>${artHTML(ui, d, o)}
    <div class="cd-strip"><span>${escH(d.scene)}</span>${num}</div>
    <div class="cd-info">${statsHTML(d)}${tasteHTML(d)}<div class="cd-blurb">${escH(d.blurb)}</div></div>
    <div class="cd-foot">${yours}<span>Nido</span></div>${rib}${foil}</div>`;
}
const EGG = `<svg viewBox="0 0 100 120" aria-hidden="true"><ellipse cx="50" cy="64" rx="36" ry="46" fill="#fff4dc"/><path d="M22 60 q14 -10 28 0 t28 0" stroke="#ff8fb0" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="38" cy="82" r="6" fill="#8fd3ff"/><circle cx="62" cy="86" r="4.5" fill="#ffd34d"/><ellipse cx="38" cy="38" rx="9" ry="13" fill="#fff" opacity=".7"/>
  <text x="50" y="116" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="17" fill="#ffe38a" letter-spacing="2">NIDO</text></svg>`;
const backHTML = (q) => `<div class="cd-back">${EGG}${q ? '<span class="q">?</span>' : ''}</div>`;

function sizeStage(stage, extra = 0) {
  const vw = innerWidth, vh = innerHeight;
  const cw = Math.min(vw * 0.88, (vh * 0.78 - extra) * 63 / 88, 470);
  stage.style.setProperty('--cw', `${Math.max(200, Math.round(cw))}px`);
}

// Il controllo dell'inclinazione: dito (rAF), giroscopio (se permesso), deriva lenta quando nessuno tocca.
function tilter(stage, tiltEl, opts = {}) {
  const still = reduced();
  const c = { px: 0, py: 0, tx: 0, ty: 0, active: false, ori: null, base: null, raf: 0, alive: true, t0: performance.now(), lx: 9, ly: 9 };
  const write = () => {
    if (Math.abs(c.px - c.lx) < 0.002 && Math.abs(c.py - c.ly) < 0.002) return;
    c.lx = c.px; c.ly = c.py;
    stage.style.setProperty('--px', c.px.toFixed(3));
    stage.style.setProperty('--py', c.py.toFixed(3));
  };
  if (still) { c.px = 0.3; c.py = -0.2; write(); }
  function loop(now) {
    c.raf = 0;
    if (!c.alive) return;
    let gx = c.tx, gy = c.ty;
    if (!c.active) {
      if (c.ori) { gx = c.ori.x; gy = c.ori.y; } else { const k = (now - c.t0) / 1000; gx = Math.sin(k * 0.8) * 0.38; gy = Math.cos(k * 0.57) * 0.26; }
    }
    c.px += (gx - c.px) * (c.active ? 0.22 : 0.06);
    c.py += (gy - c.py) * (c.active ? 0.22 : 0.06);
    write();
    c.raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!still && !c.raf && c.alive) c.raf = requestAnimationFrame(loop); };
  const onOri = (e) => {
    if (e.gamma == null || e.beta == null) return;
    if (c.base == null) c.base = e.beta;
    c.ori = { x: clamp(e.gamma / 28, -1, 1), y: clamp((e.beta - c.base) / 28, -1, 1) };
  };
  c.useOrientation = () => { if (!still) addEventListener('deviceorientation', onOri); };
  c.point = (e) => {
    const b = tiltEl.getBoundingClientRect();
    c.tx = clamp(((e.clientX - b.left) / b.width - 0.5) * 2, -1, 1);
    c.ty = clamp(((e.clientY - b.top) / b.height - 0.5) * 2, -1, 1);
  };
  c.stop = () => { c.alive = false; if (c.raf) cancelAnimationFrame(c.raf); c.raf = 0; removeEventListener('deviceorientation', onOri); };
  c.kick = kick;
  if (st.tiltOK || (opts.autoOrientation && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function' && matchMedia('(pointer: coarse)').matches)) c.useOrientation();
  kick();
  return c;
}
const needsTiltAsk = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function' && !st.tiltOK;
const PHONE = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="1.5" width="10" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M1.5 7 q-1 3 0 6 M18.5 7 q1 3 0 6" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
function bindTiltAsk(btn, ctl) {
  if (!btn) return;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    try {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r === 'granted') { st.tiltOK = true; ctl.useOrientation(); btn.remove(); } else btn.textContent = 'Inclinazione non permessa';
    } catch { btn.remove(); }
  });
}

// Il dito sulla carta: inclina; trascinando giù (se permesso) chiude; un tocco sul cucciolo lo fa saltare.
function bindCardPointer(ui, stage, tiltEl, ctl, onSwipeClose) {
  let p = null;
  tiltEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    p = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: '', t: performance.now() };
    try { tiltEl.setPointerCapture(e.pointerId); } catch { /* già rilasciato */ }
    ctl.active = true; ctl.point(e); ctl.kick();
  });
  tiltEl.addEventListener('pointermove', (e) => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.mode && onSwipeClose && dy > 22 && dy > Math.abs(dx) * 1.3) p.mode = 'down';
    if (p.mode === 'down') { stage.style.transform = `translateY(${Math.max(0, dy)}px) scale(${f(1 - Math.min(dy, 300) / 1500, 3)})`; stage.style.opacity = String(f(1 - Math.min(dy, 300) / 500, 2)); return; }
    ctl.point(e);
  });
  const up = (e) => {
    if (!p || e.pointerId !== p.id) return;
    const dy = e.clientY - p.y, dx = e.clientX - p.x, moved = Math.hypot(dx, dy) > 10;
    ctl.active = false; ctl.tx = 0; ctl.ty = 0;
    if (p.mode === 'down') {
      if (dy > 110 && e.type === 'pointerup') { onSwipeClose(); p = null; return; }
      stage.style.transition = 'transform .25s, opacity .25s'; stage.style.transform = ''; stage.style.opacity = '';
      setTimeout(() => { stage.style.transition = ''; }, 260);
    } else if (!moved && e.type === 'pointerup') {
      const pet = tiltEl.querySelector('.cd-pet');
      const b = pet && pet.getBoundingClientRect();
      if (b && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom) {
        const bob = pet.querySelector('.cd-bob');
        bob.classList.remove('hop'); void bob.offsetWidth; bob.classList.add('hop');
        setTimeout(() => bob.classList.remove('hop'), 650);
        try { ui.sfx.happy(); } catch { /* niente suono */ }
      }
    }
    p = null;
  };
  tiltEl.addEventListener('pointerup', up);
  tiltEl.addEventListener('pointercancel', up);
}

function closeCurrent(now = false) {
  const c = st.cur;
  if (!c) return;
  st.cur = null;
  c.ctl && c.ctl.stop();
  removeEventListener('keydown', c.onKey);
  removeEventListener('resize', c.onResize);
  if (now || reduced()) c.ov.remove();
  else { c.ov.classList.add('out'); setTimeout(() => c.ov.remove(), 220); }
  try { c.onClose && c.onClose(); } catch (err) { console.error(err); }
}

// La carta grande sopra a tutto (overlay .cd-ov). below = didascalia al posto degli strumenti (dorso);
// reserve = px da lasciare liberi sotto la carta (la barra dei pulsanti della collezione).
function openBig(ui, inner, label, opts, below = '', reserve = 0) {
  closeCurrent(true);
  const ov = document.createElement('div');
  ov.className = `cd-ov${reduced() ? ' cd-still' : ''}`;
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', label);
  const ask = !below && !reduced() && needsTiltAsk();
  ov.innerHTML = `<button type="button" class="cd-x" aria-label="Chiudi">×</button>
    <div class="cd-stage"><div class="cd-tilt">${inner}</div></div>
    ${below || `<div class="cd-tools">${ask ? `<button type="button" class="cd-pill cd-gyro">${PHONE}Muovi col telefono</button>` : ''}</div>
    <div class="cd-hint">Muovi il dito sulla carta · trascina giù per chiudere</div>`}`;
  document.body.appendChild(ov);
  const stage = ov.querySelector('.cd-stage'), tiltEl = ov.querySelector('.cd-tilt');
  const onResize = () => sizeStage(stage, 70 + reserve);
  onResize();
  const ctl = tilter(stage, tiltEl, { autoOrientation: true });
  const cur = { ov, ctl, onClose: opts.onClose, onResize, onKey: (e) => { if (e.key === 'Escape') closeCurrent(); } };
  st.cur = cur;
  addEventListener('keydown', cur.onKey);
  addEventListener('resize', onResize);
  bindTiltAsk(ov.querySelector('.cd-gyro'), ctl);
  bindCardPointer(ui, stage, tiltEl, ctl, () => closeCurrent());
  ov.querySelector('.cd-x').addEventListener('click', (e) => { e.stopPropagation(); try { ui.sfx.tap(); } catch { /* */ } closeCurrent(); });
  ov.addEventListener('pointerdown', (e) => e.stopPropagation());
  const born = performance.now(); // su iOS il "click" del tocco che l'ha aperta arriva dopo, sopra la carta: lo ignoriamo
  ov.addEventListener('click', (e) => { if (performance.now() - born > 400 && !e.target.closest('.cd-tilt') && !e.target.closest('button')) closeCurrent(); });
  try { below ? ui.sfx.tap() : ui.sfx.pop(); } catch { /* */ }
  return { ov, close: () => { if (st.cur === cur) closeCurrent(); } };
}

// Apre la carta di una specie. opts: { name, form, expr, age, owned, firstTime, surprise, hidden, onClose }
export function openCard(ui, speciesId, opts = {}) {
  const d = cardData(speciesId, opts);
  if (!d) return null;
  if (opts.hidden) return openBig(ui, backHTML(true), 'Carta da scoprire', opts, `<div class="cd-unk-cap">${R.badge(d.rarity)}<br>N. ${d.number.text}: non l'avete ancora incontrato.<br>Chissà da quale uovo uscirà…</div>`);
  return openBig(ui, cardHTML(ui, d, opts), `Carta di ${d.label}`, opts);
}

// ---------- la bustina ----------
const PACK_TOP = `<svg viewBox="0 0 100 24" preserveAspectRatio="none" style="top:0;height:100%"><defs>${grad('pkT', ['#ffd36e', '#ff8fb0'], 1, 1)}</defs>
  <path d="M0 4 ${Array.from({ length: 20 }, (_, i) => `L${i * 5 + 2.5} 0 L${i * 5 + 5} 4`).join(' ')} V24 H0Z" fill="url(#pkT)"/><path d="M0 9 H100" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/></svg>`;
const PACK_BODY = `<svg viewBox="0 0 100 136" preserveAspectRatio="none" style="top:0;height:100%"><defs>${grad('pkB', ['#ff8fb0', '#a77bff', '#5b33b8'], 0.6, 1)}</defs>
  <path d="M0 0 H100 V132 ${Array.from({ length: 20 }, (_, i) => `L${100 - i * 5 - 2.5} 136 L${100 - i * 5 - 5} 132`).join(' ')} Z" fill="url(#pkB)"/>
  <path d="M0 126 H100" stroke="#fff" stroke-opacity=".4" stroke-width=".8"/></svg>
  <div style="position:absolute;inset:6% 8% 10%;display:flex;flex-direction:column;align-items:center;justify-content:space-between;color:#fff;text-align:center">
    <div style="font:700 3.2em/1 Fredoka,Nunito,sans-serif;letter-spacing:.06em;text-shadow:0 .08em 0 #5b33b8,0 .1em .5em rgba(0,0,0,.35)">NIDO</div>
    <div style="width:62%">${EGG.replace('NIDO', '')}</div>
    <div style="font:800 .8em/1.2 Nunito,sans-serif;opacity:.95">Busta della nascita<br>1 carta · ${IDS.length} da collezionare</div>
  </div>`;
const STAR_SVG = (c) => `<svg viewBox="-10 -10 20 20" width="100%" height="100%"><path d="${starPath(9)}" fill="${c}"/></svg>`;

// Apre la bustina della specie e chiama done() una volta sola, alla fine (o se qualcosa va storto).
export function openPack(ui, speciesId, done, opts = {}) {
  if (st.pack) return true; // ce n'è già una aperta: chiamerà lei done
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    const P = st.pack;
    st.pack = null;
    try { P && P.ctl && P.ctl.stop(); } catch { /* */ }
    try { P && P.timers.forEach(clearTimeout); } catch { /* */ }
    try { if (P) { removeEventListener('resize', P.onResize); P.ov.classList.add('out'); setTimeout(() => P.ov.remove(), 220); } } catch { /* */ }
    try { done && done(); } catch (err) { console.error(err); }
  };
  try {
    const d = cardData(speciesId, opts);
    if (!d) { finish(); return false; }
    closeCurrent(true);
    const L = LF.viewOf(ui.s);
    const e = L.species && L.species[speciesId];
    const firstTime = opts.firstTime ?? !(e && e.n > 0);
    const kind = d.frame.kind, big = kind === 'epic' || kind === 'vr', still = reduced();
    const ov = document.createElement('div');
    ov.className = `cd-ov pk-ov${still ? ' cd-still' : ''}`;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Bustina da aprire');
    ov.innerHTML = `<div class="pk-cap"><b>È pronto!</b><span>Aprite la bustina per scoprire chi è nato</span></div>
      <div class="cd-stage">
        <div class="pk-burst ${kind}"></div>
        <div class="pk-flip"><div class="pk-glow ${kind}"></div><div class="pk-spin"><div class="pk-face pk-back">${backHTML(false)}</div><div class="pk-face pk-front"><div class="cd-tilt">${cardHTML(ui, d, { ...opts, firstTime })}</div></div></div></div>
        <div class="pk-pack"><div class="pk-top">${PACK_TOP}</div><div class="pk-body">${PACK_BODY}<div class="pk-shine"><i></i></div></div><div class="pk-line"></div><div class="pk-cut"></div></div>
      </div>
      <div class="cd-hint pk-hint">Scorri il dito sulla linea per strapparla (o toccala)</div>
      <div class="cd-tools pk-tools"></div>
      <button type="button" class="pk-skip">Salta</button>`;
    document.body.appendChild(ov);
    const stage = ov.querySelector('.cd-stage'), pack = ov.querySelector('.pk-pack'), flip = ov.querySelector('.pk-flip'), spin = ov.querySelector('.pk-spin');
    const glow = ov.querySelector('.pk-glow'), burst = ov.querySelector('.pk-burst'), cap = ov.querySelector('.pk-cap'), hint = ov.querySelector('.pk-hint');
    const P = { ov, ctl: null, timers: [], onResize: () => sizeStage(stage, 150) };
    st.pack = P;
    P.onResize();
    addEventListener('resize', P.onResize);
    const later = (fn, ms) => { P.timers.push(setTimeout(() => { if (finished) return; try { fn(); } catch (err) { console.error(err); finish(); } }, ms)); };
    const beep = (...a) => { try { ui.beep(...a); } catch { /* */ } };
    ov.addEventListener('pointerdown', (e) => e.stopPropagation());
    ov.querySelector('.pk-skip').addEventListener('click', (e) => { e.stopPropagation(); finish(); });
    // un'occhiata ogni tanto, per invitare a strapparla
    const wig = setInterval(() => { if (finished || torn) { clearInterval(wig); return; } pack.classList.remove('wiggle'); void pack.offsetWidth; pack.classList.add('wiggle'); }, 2600);
    P.timers.push(wig);
    try { ui.sfx.ding(); } catch { /* */ }

    let torn = false, drag = null;
    const cutEl = ov.querySelector('.pk-cut');
    pack.addEventListener('pointerdown', (e) => {
      if (torn) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, max: 0 };
      try { pack.setPointerCapture(e.pointerId); } catch { /* */ }
    });
    pack.addEventListener('pointermove', (e) => {
      if (!drag || torn || e.pointerId !== drag.id) return;
      const w = pack.getBoundingClientRect().width;
      const k = clamp(Math.abs(e.clientX - drag.x) / (w * 0.55), 0, 1);
      if (k > drag.max) { drag.max = k; cutEl.style.setProperty('--cut', k.toFixed(3)); if (Math.random() < 0.3) beep(1400 + k * 900, 0.02, 'square', 0.012); }
      if (k >= 1) tear();
    });
    const upPack = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      const wasMax = drag.max;
      drag = null;
      if (torn) return;
      if (e.type === 'pointerup' && (moved < 12 || wasMax > 0.45)) tear();
      else cutEl.style.setProperty('--cut', '0');
    };
    pack.addEventListener('pointerup', upPack);
    pack.addEventListener('pointercancel', upPack);

    const sparks = (n, colors) => {
      for (let i = 0; i < n; i++) {
        const s = document.createElement('div');
        s.className = 'pk-sp';
        const a = Math.random() * Math.PI * 2, dist = 6 + Math.random() * 10;
        s.style.setProperty('--dx', `${f(Math.cos(a) * dist, 2)}em`);
        s.style.setProperty('--dy', `${f(Math.sin(a) * dist, 2)}em`);
        s.style.animationDelay = `${f(Math.random() * 0.25, 2)}s`;
        s.innerHTML = STAR_SVG(colors[i % colors.length]);
        stage.appendChild(s);
        P.timers.push(setTimeout(() => s.remove(), 1700));
      }
    };
    const flash = (cls) => {
      const el = document.createElement('div');
      el.className = `pk-flash ${cls}`;
      ov.appendChild(el);
      void el.offsetWidth; el.classList.add('go');
      P.timers.push(setTimeout(() => el.remove(), 800));
    };
    const reveal = () => {
      if (!still) { spin.classList.add('flipped'); }
      glow.classList.remove('on'); flip.classList.remove('pk-shake');
      const colors = kind === 'vr' ? ['#ff9ad5', '#ffd36e', '#9dffb0', '#8fd3ff', '#c59dff'] : kind === 'epic' ? ['#ffd34d', '#ffe9a6', '#ffb347'] : ['#fff', '#ffe9a6'];
      later(() => {
        if (big && !still) { flash(kind === 'vr' ? 'rb' : 'gold'); sparks(kind === 'vr' ? 26 : 18, colors); }
        else if (kind === 't2' && !still) sparks(10, ['#bfe8ff', '#fff']);
        if (kind === 'vr') [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((fq, i) => beep(fq, 0.18, 'triangle', 0.05, i * 0.12));
        else if (kind === 'epic') [523, 659, 784, 1046, 1318].forEach((fq, i) => beep(fq, 0.16, 'triangle', 0.05, i * 0.1));
        else { try { ui.sfx.hatch(); } catch { /* */ } }
      }, still ? 0 : 380);
      later(() => {
        spin.classList.add('flat');
        if (!big) burst.classList.remove('on');
        P.ctl = tilter(stage, ov.querySelector('.pk-front .cd-tilt'), { autoOrientation: true });
        bindCardPointer(ui, stage, ov.querySelector('.pk-front .cd-tilt'), P.ctl, null);
        const T2 = R.tier(d.rarity);
        cap.innerHTML = `<b>${escH(d.label)}!</b><span>${R.badge(d.rarity)}${firstTime ? ' <span class="new">Nuova specie!</span>' : ''}</span>`;
        hint.textContent = T2.rank >= 3 ? 'Una carta rarissima per il vostro nido!' : T2.rank >= 2.5 ? 'Una carta epica per il vostro nido!' : 'Muovi il dito sulla carta';
        const tools = ov.querySelector('.pk-tools');
        tools.innerHTML = `${needsTiltAsk() && !still ? `<button type="button" class="cd-pill cd-gyro">${PHONE}Muovi col telefono</button>` : ''}<button type="button" class="btn pk-go">Continua</button>`;
        bindTiltAsk(tools.querySelector('.cd-gyro'), P.ctl);
        tools.querySelector('.pk-go').addEventListener('click', (e) => { e.stopPropagation(); try { ui.sfx.tap(); } catch { /* */ } finish(); });
        ov.querySelector('.pk-skip').remove();
      }, still ? 0 : 850);
    };
    function tear() {
      if (torn) return;
      torn = true;
      clearInterval(wig);
      hint.textContent = '';
      cap.innerHTML = '<b>Ecco la carta…</b>';
      ov.querySelector('.pk-top').classList.add('torn');
      ov.querySelector('.pk-line').style.opacity = '0'; cutEl.style.opacity = '0';
      [900, 700, 520, 380].forEach((fq, i) => beep(fq, 0.035, 'square', 0.025, i * 0.03));
      beep(180, 0.25, 'sawtooth', 0.012, 0.05);
      if (still) { pack.remove(); flip.classList.add('center'); reveal(); return; }
      later(() => { flip.classList.add('rise'); try { ui.sfx.pop(); } catch { /* */ } }, 300);
      later(() => { pack.classList.add('gone'); flip.classList.add('center'); }, 1050);
      later(() => pack.remove(), 1750);
      const wait = big ? 1500 : kind === 't2' ? 700 : 350;
      later(() => {
        if (big || kind === 't2') {
          glow.classList.add('on'); burst.classList.add('on');
          if (big) {
            flip.classList.add('pk-shake');
            cap.innerHTML = `<b>${kind === 'vr' ? 'Qualcosa di rarissimo…' : 'Qualcosa di speciale…'}</b>`;
            [392, 440, 494, 523, 587, 659].forEach((fq, i) => beep(fq, 0.12, 'triangle', 0.035, i * 0.2));
          }
        }
      }, 1650);
      later(reveal, 1650 + wait);
    }
    return true;
  } catch (err) {
    console.error(err);
    finish();
    return false;
  }
}

// ---------- la collezione (tappa 20): ogni carta del catalogo ----------
// Specie (normale, olografica, arte speciale), luoghi e momenti. Contratto: js/features/collection.md
const TOT = () => CL.TOTAL();
const numText = (c) => `${c.n}/${TOT()}`;
const artOf = (ui) => (ui && ui.A && ui.A.petMarkup ? ui.A : A0);

// Le tavolozze "luccicanti" delle olografiche: stesse chiavi di SPECIES[sp].colors (b1 corpo, b2 scuro, bl pancia, spot accento).
export const HOLO_COLORS = {
  briciola: { b1: '#eef1f6', b2: '#98a4b8', bl: '#ffffff', spot: '#7fb8e8' },   // argento e bianco
  muschio: { b1: '#f7b6c8', b2: '#c46a88', bl: '#fff0f4', spot: '#e86b9a' },    // muschio di ciliegio
  nuvola: { b1: '#ffd7a8', b2: '#e8956b', bl: '#fff6ea', spot: '#ff9a7a' },     // nuvola al tramonto
  brace: { b1: '#5c9dff', b2: '#2f4fc6', bl: '#d8ecff', spot: '#3dd6ff' },      // fiamma blu
  perla: { b1: '#bfeef0', b2: '#5aa9b8', bl: '#ffffff', spot: '#7fdce6' },      // perla acquamarina
  tartufo: { b1: '#4f5a80', b2: '#262c45', bl: '#dce2f2', spot: '#8fd3ff' },    // Zeus: blu di mezzanotte
  pigiamino: { b1: '#8fdcc4', b2: '#3f9a86', bl: '#e2fbf3', spot: '#ff9ac6' },  // pigiama menta
  dino: { b1: '#ff8f7a', b2: '#c2463a', bl: '#fff0d6', spot: '#ffb347' },       // rubino e corallo
  lillo: { b1: '#ffe08a', b2: '#d49a35', bl: '#fff7d6', spot: '#ff9ad5' },      // fata dorata
  tic: { b1: '#c9d6e6', b2: '#5f7391', bl: '#f4f8ff', spot: '#7fd3ff' },        // acciaio azzurro
  lupetto: { b1: '#e8774a', b2: '#9c3f22', bl: '#fff2e6', spot: '#ffd34d' },    // volpe rossa
  pinna: { b1: '#ff9ab5', b2: '#d1567a', bl: '#fff0f5', spot: '#ffd34d' },      // corallo rosa
  volt: { b1: '#34302a', b2: '#d4a537', bl: '#1a1612', spot: '#ffcf3d' },       // nero e oro
  bongo: { b1: '#f0b84a', b2: '#a86a1e', bl: '#fff1cf', spot: '#ff7a5c' },      // scimmietta d'oro
  zigzag: { b1: '#9b6fe0', b2: '#5a3a9e', bl: '#f1e6ff', spot: '#ffcf3d' },     // ametista
  rocco: { b1: '#f6efe2', b2: '#d4a537', bl: '#fffdf6', spot: '#ff8fa8' },      // albino e oro
  stellino: { b1: '#f7a8d8', b2: '#a8509a', bl: '#fff0fb', spot: '#ffe680' },   // aurora rosa
};

// Rinomina gli id (sfumature) di un pezzo di SVG: così due disegni con colori diversi non si rubano le sfumature.
export function suffixIds(svg, suf) {
  return String(svg).replace(/\bid="([^"]+)"/g, `id="$1${suf}"`).replace(/url\(#([^)]+)\)/g, `url(#$1${suf})`).replace(/href="#([^"]+)"/g, `href="#$1${suf}"`);
}

// La cornice di una carta del catalogo: kind = t0 t1 t2 epic vr leg (dalla rarità), cls = le classi della carta.
export function catalogFrame(card) {
  const t = R.tier(card.rarity);
  const kind = t.rank >= 4 ? 'leg' : t.rank >= 3 ? 'vr' : t.id === R.EPIC ? 'epic' : `t${Math.floor(t.rank)}`;
  const isSp = card.kind === 'specie', arte = isSp && card.variant === 'arte';
  const full = isSp ? (arte || frameOf(S.SPECIES[card.species]).full) : true;
  let foil = { leg: 'leg', vr: 'rainbow', epic: 'gold', t2: 'sheen', t1: 'faint', t0: 'none' }[kind];
  if (isSp && card.variant === 'holo') foil = 'holo';
  else if (arte && (foil === 'none' || foil === 'faint')) foil = 'sheen';
  const cls = (arte ? 'arte' : kind) + (kind === 'leg' ? ' shine' : '');
  return { full, foil, kind, cls, tier: t.id, rank: t.rank };
}
const setLabel = (c) => (c.kind === 'specie' ? CL.VARIANT_LABEL[c.variant] : c.kind === 'luogo' ? 'Luogo' : storyChapterOf(c) ? `La storia · Capitolo ${storyChapterOf(c)}` : c.secret ? 'Momento segreto' : 'Momento di coppia');

// ---------- disegni in più per le scene ----------
const heartD = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';
const heart = (c, s = 1) => `<path d="${heartD}" fill="${c}"${s !== 1 ? ` transform="scale(${f(s, 2)})"` : ''}/>`;
const confetti = (r, n, W, cols, fall) => fallers(r, n, W, -10, (i) => (i % 3 ? `<rect x="-2.6" y="-1.4" width="5.2" height="2.8" rx=".8" fill="${cols[i % cols.length]}"/>` : `<circle r="2" fill="${cols[i % cols.length]}"/>`), 4, 8, fall);
// pioggia e gocce: cadono dritte (niente rotazione)
function drops(r, n, W, y0, fall, draw, d0, d1, sx = -10) {
  let out = '';
  for (let i = 0; i < n; i++) { const d = d0 + r() * (d1 - d0); out += T(r() * (W + 30) - 15, y0 - r() * 30, an('a-fall', d, -r() * d, draw(i), `--sx:${f(sx)}px;--dy:${f(fall)}px;--rot:0deg`)); }
  return out;
}
const rainLine = () => '<path d="M0 0 l-2.5 12" stroke="#dfe8ff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>';
const dropD = '<path d="M0 -4 Q3 1 0 3 Q-3 1 0 -4Z" fill="#8fd3ff"/>';
const balloon = (c) => `<path d="M0 0 q-5 18 3 40" stroke="#fff" stroke-opacity=".8" stroke-width="1" fill="none"/><ellipse cy="-15" rx="12" ry="15" fill="${c}"/><ellipse cx="-4" cy="-20" rx="3" ry="5" fill="#fff" opacity=".5"/><path d="M-2.5 0 h5 l-2.5 -3Z" fill="${c}"/>`;
const hotAir = (c1, c2) => `<path d="M0 -40 C24 -40 30 -14 9 6 L-9 6 C-30 -14 -24 -40 0 -40Z" fill="${c1}"/><path d="M0 -40 C9 -40 11 -14 3.5 6 L-3.5 6 C-11 -14 -9 -40 0 -40Z" fill="${c2}"/><path d="M-21 -22 H21" stroke="${c2}" stroke-width="2.5"/><path d="M-8 6 L-5 16 M8 6 L5 16" stroke="#6b4a2a" stroke-width="1"/><rect x="-6" y="16" width="12" height="8" rx="1.5" fill="#a0603a"/>`;
const kite = (c1, c2) => `<path d="M0 -18 L12 0 L0 22 L-12 0Z" fill="${c1}"/><path d="M0 -18 L12 0 L0 0Z M0 0 L-12 0 L0 22Z" fill="${c2}"/><path d="M0 22 q6 10 0 20 q-6 10 0 20" stroke="${c2}" stroke-width="1.4" fill="none"/><path d="M-3 32 l6 -3 M-3 52 l6 -3" stroke="${c1}" stroke-width="3" stroke-linecap="round"/>`;
const skyLantern = `<circle cy="0" r="17" fill="#ffc36e" opacity=".22"/><path d="M-7 -12 h14 l3 18 h-20Z" fill="#ff9f43"/><path d="M-4 -10 h8 l1.5 14 h-11Z" fill="#ffe08a" opacity=".7"/><rect x="-5" y="6" width="10" height="2" fill="#8a4a2a"/>`;
const gull = '<path d="M-8 0 Q-4 -5 0 0 Q4 -5 8 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
const birdD = (c) => `<path d="M-6 0 Q-3 -4 0 0 Q3 -4 6 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const duck = (c = '#fff') => `<ellipse cx="0" cy="0" rx="12" ry="6" fill="${c}"/><path d="M-12 -1 l-5 -4 l2 6Z" fill="${c}"/><circle cx="8" cy="-8" r="5" fill="${c === '#fff' ? '#3f9a6a' : c}"/><path d="M12 -8 l6 1 l-6 2Z" fill="#ff9a3d"/><circle cx="9" cy="-9" r="1" fill="#1d1d2b"/><path d="M-4 -2 q4 -4 8 0" stroke="#000" stroke-opacity=".15" fill="none"/>`;
const firefly = (r, n, W, y0, y1) => Array.from({ length: n }, () => an('a-float', 2 + r() * 2, -r() * 2, an('a-tw', 0.8 + r(), -r(), dot(r() * W, y0 + r() * (y1 - y0), 1.7, '#fff59a'), '--lo:0'), '--a:-10px')).join('');
const planet = (R0, c1, c2, ring) => `<circle r="${f(R0)}" fill="${c1}"/><path d="M${f(-R0)} 0 A${f(R0)} ${f(R0)} 0 0 0 ${f(R0)} 0 Q0 ${f(R0 * 0.35)} ${f(-R0)} 0Z" fill="${c2}" opacity=".6"/>${ring ? `<ellipse rx="${f(R0 * 1.8)}" ry="${f(R0 * 0.45)}" fill="none" stroke="${ring}" stroke-width="${f(R0 * 0.18)}" transform="rotate(-18)"/>` : ''}`;
const spoon = (c) => `<rect x="-2.6" y="0" width="5.2" height="70" rx="2.6" fill="${c}"/><ellipse cx="0" cy="-8" rx="9" ry="12" fill="${c}"/><ellipse cx="-2" cy="-10" rx="3" ry="5" fill="#fff" opacity=".3"/>`;
const cookie = (s = 1) => `<g transform="scale(${f(s, 2)})"><circle r="9" fill="#e0a55a"/><circle r="9" fill="none" stroke="#b87a3a" stroke-width="1.2"/><circle cx="-3" cy="-2" r="1.5" fill="#5b3a1c"/><circle cx="3" cy="1" r="1.5" fill="#5b3a1c"/><circle cx="-1" cy="4" r="1.3" fill="#5b3a1c"/></g>`;
const loaf = (s = 1) => `<g transform="scale(${f(s, 2)})"><ellipse rx="16" ry="9" fill="#d08a3a"/><ellipse cy="-2" rx="14" ry="6" fill="#e8a65a"/><path d="M-8 -4 l4 -3 M-1 -5 l4 -3 M6 -4 l4 -3" stroke="#a0602a" stroke-width="1.6" stroke-linecap="round"/></g>`;
const umbrellaUnder = '<path d="M62 -32 V44" stroke="#6b4a2a" stroke-width="2.6" stroke-linecap="round"/>';
const umbrellaOver = '<path d="M6 14 Q8 -34 62 -36 Q116 -34 118 14 Q105 6 91 14 Q77 6 62 14 Q47 6 33 14 Q19 6 6 14Z" fill="#ffcf3d" stroke="#4a2f45" stroke-width="2.4" stroke-linejoin="round"/>'
  + '<path d="M62 -36 Q48 -20 47 10 M62 -36 Q76 -20 77 10" stroke="#ff8a3d" stroke-width="3" fill="none"/><circle cx="62" cy="-38" r="3" fill="#4a2f45"/><path d="M22 -8 Q30 -24 46 -29" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>';

// ---------- l'arte speciale: una scena e una posa per specie ----------
// pose: k = larghezza in %, dx/dy = spostamento in %, rot = gradi, party = cappellino, under/over = svg nelle coordinate del cucciolo.
const ARTE_DRAW = {
  festa(W, H, G, r) {
    const cols = ['#ff4d7a', '#ffd34d', '#8fd3ff', '#9dffb0', '#c59dff'];
    const bunt = (y, dl) => `<path d="M-5 ${f(y)} Q${f(W / 2)} ${f(y + 52)} ${f(W + 5)} ${f(y)}" stroke="#fff" stroke-width="1.2" fill="none"/>`
      + Array.from({ length: 11 }, (_, i) => { const t = (i + 0.5) / 11; return T(-5 + t * (W + 10), y + 26 * 2 * t * (1 - t), an('a-swing', 2 + (i % 3) * 0.4, dl - i * 0.3, `<path d="M-7 0 H7 L0 15Z" fill="${cols[i % 5]}"/>`, '--a:7deg')); }).join('');
    const cake = `<rect x="-40" y="0" width="80" height="6" rx="2" fill="#c78a5a"/><path d="M-34 6 v34 M34 6 v34" stroke="#a86a3a" stroke-width="4"/>`
      + `<rect x="-26" y="-24" width="52" height="24" rx="4" fill="#fff0f6"/><path d="M-26 -18 q4.3 7 8.6 0 t8.6 0 t8.6 0 t8.6 0 t8.6 0 t8.6 0 V-24 H-26Z" fill="#ff8fb8"/>`
      + `<rect x="-17" y="-42" width="34" height="18" rx="3" fill="#ffd1e6"/><path d="M-17 -37 q4.25 6 8.5 0 t8.5 0 t8.5 0 t8.5 0 V-42 H-17Z" fill="#c59dff"/>`
      + [-9, 0, 9].map((x, i) => `<rect x="${x - 1.5}" y="-54" width="3" height="12" rx="1" fill="${cols[i + 2]}"/>` + T(x, -57, an('a-pulse', 0.4 + i * 0.07, -i * 0.1, '<path d="M0 3 C-3 0 -2 -3 0 -6 C2 -3 3 0 0 3Z" fill="#ffb347"/>', '--lo:.8;--s:1.2'))).join('');
    const gift = (c, rb) => `<rect x="-14" y="-24" width="28" height="24" rx="2" fill="${c}"/><rect x="-2.5" y="-24" width="5" height="24" fill="${rb}"/><rect x="-16" y="-28" width="32" height="6" rx="2" fill="${c}"/><path d="M0 -28 C-8 -38 -14 -30 0 -28 C14 -30 8 -38 0 -28Z" fill="${rb}"/>`;
    return {
      sky: skyRect(W, H, 'caS', ['#ff9ac6', '#ffc8de', '#ffe9c9']) + Array.from({ length: 18 }, (_, i) => dot((i % 6 + 0.5) * W / 6, Math.floor(i / 6) * G * 0.28 + G * 0.12 + (i % 2) * 12, 3, '#fff', 0.35)).join(''),
      far: bunt(G * 0.04, 0) + bunt(G * 0.2, -1),
      mid: [[0.08, 0.5, '#ff4d7a'], [0.2, 0.38, '#ffd34d'], [0.84, 0.36, '#8fd3ff'], [0.95, 0.5, '#c59dff']].map(([x, y, c], i) => T(W * x, G * y, an('a-float', 2.4 + i * 0.4, -i, balloon(c), '--a:-8px'))).join('') + T(W * 0.86, G - 40, cake, 0.95),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#d98ab0"/><ellipse cx="${f(W / 2)}" cy="${f(G + 14)}" rx="${f(W * 0.44)}" ry="18" fill="#ffe08a"/><ellipse cx="${f(W / 2)}" cy="${f(G + 14)}" rx="${f(W * 0.36)}" ry="12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="5 5"/>`,
      front: T(W * 0.1, G + 34, gift('#8fd3ff', '#ff4d7a')) + T(W * 0.2, G + 40, gift('#9dffb0', '#c59dff'), 0.7) + confetti(r, 30, W, cols.concat(['#fff']), G + 150)
        + Array.from({ length: 5 }, () => twinkle(r() * W, G * (0.1 + r() * 0.6), 3, '#fff', 1 + r() * 2, -r() * 2)).join(''),
    };
  },
  pioggia(W, H, G, r) {
    const house = (w, h, c, roof) => `<rect x="${f(-w / 2)}" y="${f(-h)}" width="${f(w)}" height="${f(h)}" fill="${c}"/><path d="M${f(-w / 2 - 5)} ${f(-h)} L0 ${f(-h - w * 0.45)} L${f(w / 2 + 5)} ${f(-h)}Z" fill="${roof}"/>`
      + an('a-glow', 2 + w * 0.02, -w * 0.03, `<rect x="${f(-w * 0.3)}" y="${f(-h * 0.7)}" width="${f(w * 0.22)}" height="${f(w * 0.22)}" fill="#ffd98a"/><rect x="${f(w * 0.08)}" y="${f(-h * 0.7)}" width="${f(w * 0.22)}" height="${f(w * 0.22)}" fill="#ffd98a"/>`, '--lo:.5;--hi:1');
    const lamp = `<rect x="-2" y="-90" width="4" height="90" fill="#2d3550"/><path d="M-9 -90 h18 l-4 -12 h-10Z" fill="#2d3550"/>` + T(0, -88, an('a-pulse', 2.6, 0, '<circle r="26" fill="#ffe7a0" opacity=".35"/>', '--lo:.5;--s:1.1')) + '<circle cy="-88" r="5" fill="#fff3c4"/>';
    return {
      sky: skyRect(W, H, 'caS', ['#56688a', '#8396b8', '#b9c7da']) + [0.15, 0.55, 0.9].map((y, i) => T(-60, G * (0.08 + i * 0.1), an('a-drift', 60 + i * 20, -i * 25, T(0, 0, cloud('#6d7c9c', 0.9), 1.6), `--dx:${W + 120}px`))).join(''),
      far: [[0.1, 60, 70], [0.3, 50, 90], [0.52, 64, 60], [0.74, 46, 84], [0.92, 58, 72]].map(([x, w, h], i) => T(W * x, G - 30, house(w, h, ['#46557a', '#3f4c6e', '#4b5b82'][i % 3], '#2f3a58'))).join(''),
      mid: T(W * 0.1, G - 4, lamp) + hills(W, H, G - 22, 4, 3, '#3a4664', 1),
      ground: `<rect y="${f(G - 6)}" width="${W}" height="${f(H)}" fill="#4a5670"/><rect y="${f(G - 6)}" width="${W}" height="3" fill="#6a7896"/>`
        + [[0.22, 22], [0.7, 30], [0.48, 46]].map(([x, y], i) => `<ellipse cx="${f(W * x)}" cy="${f(G + y)}" rx="28" ry="6" fill="#7d8db0" opacity=".6"/>` + T(W * x, G + y, an('a-ring', 1.6, -i * 0.5, '<ellipse rx="14" ry="3" fill="none" stroke="#dfe8ff" stroke-width="1"/>'))).join(''),
      front: drops(r, 48, W, -10, G + 120, rainLine, 0.7, 1.1, -20),
    };
  },
  arcobaleno(W, H, G, r) {
    const bands = ['#ff6b8b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#9775fa'];
    const bow = bands.map((c, i) => `<path d="M${f(-W * 0.12 + i * 9)} ${f(G * 0.86)} A${f(W * 0.62 - i * 9)} ${f(W * 0.62 - i * 9)} 0 0 1 ${f(W * 1.12 - i * 9)} ${f(G * 0.86)}" fill="none" stroke="${c}" stroke-width="9.5"/>`).join('');
    return {
      sky: skyRect(W, H, 'caS', ['#7cc8ff', '#c4e8ff', '#fff3d8']) + T(W * 0.82, G * 0.12, an('a-spin', 50, 0, rays(W * 0.16, 12, '#fff6b0', 0.5)) + `<circle r="${f(W * 0.06)}" fill="#ffe066"/>`),
      far: an('a-glow', 4, 0, bow, '--lo:.55;--hi:.9') + T(W * 0.0, G * 0.82, cloud('#fff', 1), 1.6) + T(W * 1.0, G * 0.82, cloud('#fff', 1), 1.6) + hills(W, H, G - 26, 12, 3, '#a8e08a', 1.2),
      mid: hills(W, H, G - 10, 8, 4, '#8fd672', 2.2) + T(W * 0.1, G - 12, roundTree('#8a5a3a', '#5fae4a', '#a6e38a'), 0.7) + T(W * 0.92, G - 14, roundTree('#8a5a3a', '#4f9a3a', '#a6e38a'), 0.85),
      ground: groundTop(W, H, G - 4, '#86cf63', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#76c055"/>` + [[0.25, 24], [0.74, 36]].map(([x, y], i) => `<ellipse cx="${f(W * x)}" cy="${f(G + y)}" rx="26" ry="6" fill="#b9e4ff"/>` + T(W * x, G + y, an('a-ring', 3, -i * 1.4, '<ellipse rx="12" ry="3" fill="none" stroke="#fff" stroke-width="1"/>'))).join(''),
      front: [0.06, 0.2, 0.8, 0.94].map((x, i) => T(W * x, G + 10 + (i % 2) * 8, an('a-sway', 2 + i * 0.4, -i, flower(['#ff6b8b', '#ffe066', '#74c0fc', '#9775fa'][i], '#fff'), '--a:6deg'), 0.95)).join('')
        + [[0.25, 0.4, '#ff9ad5', 7], [0.75, 0.3, '#ffd84d', 9]].map(([x, y, c, d], i) => T(W * x, G * y, an('a-wander', d, -i * 2.5, an('a-float', 1.4, -i * 0.4, butterfly(c), '--a:-5px'), `--wx:${f(W * 0.1 * (i % 2 ? -1 : 1))}px`))).join('')
        + Array.from({ length: 6 }, () => twinkle(r() * W, G * (0.2 + r() * 0.6), 2.4, '#fff', 1.2 + r() * 2, -r() * 2, 0.1)).join(''),
    };
  },
  falo(W, H, G, r) {
    const fire = '<path d="M-20 6 L20 -4 M-20 -4 L20 6" stroke="#6b3a1c" stroke-width="7" stroke-linecap="round"/>'
      + an('a-pulse', 0.5, 0, '<path d="M0 2 C-16 -4 -10 -24 0 -38 C3 -25 13 -27 11 -36 C23 -18 16 -1 0 2Z" fill="#ff7a2d"/>', '--lo:.85;--s:1.08')
      + an('a-pulse', 0.36, -0.2, '<path d="M0 0 C-8 -4 -5 -15 0 -23 C2 -15 7 -16 7 -21 C12 -11 8 -3 0 0Z" fill="#ffd34d"/>', '--lo:.8;--s:1.14');
    const tent = '<path d="M0 -70 L50 0 H-50Z" fill="#e8774a"/><path d="M0 -70 L50 0 H20Z" fill="#000" opacity=".18"/><path d="M0 -50 L14 0 H-14Z" fill="#ffd98a" opacity=".8"/><path d="M0 -70 L0 -78" stroke="#6b3a1c" stroke-width="2"/>';
    return {
      sky: skyRect(W, H, 'caS', ['#0d0b26', '#251a4a', '#4a2448']) + starfield(r, 26, W, G * 0.6) + T(W * 0.8, G * 0.14, `<circle r="${f(W * 0.06)}" fill="#fff3d0"/><circle cx="${f(W * 0.025)}" cy="${f(-W * 0.015)}" r="${f(W * 0.055)}" fill="#251a4a"/>`),
      far: Array.from({ length: 8 }, (_, i) => T(W * (i / 7), G - 24, pine('#140f2a'), 0.8 + r() * 0.5)).join(''),
      mid: T(W * 0.12, G - 2, tent, 0.9) + hills(W, H, G - 8, 5, 3, '#1f1630', 1),
      ground: groundTop(W, H, G - 2, '#2a1c2e', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#24182a"/>` + an('a-glow', 0.8, 0, `<ellipse cx="${f(W * 0.84)}" cy="${f(G + 16)}" rx="${f(W * 0.3)}" ry="30" fill="#ff8a3d" opacity=".35"/>`, '--lo:.5;--hi:1'),
      front: T(W * 0.84, G + 18, fire) + `<path d="M${f(W + 4)} ${f(G - 30)} L${f(W * 0.86)} ${f(G - 4)}" stroke="#a0703a" stroke-width="2.5"/><rect x="${f(W * 0.86 - 5)}" y="${f(G - 10)}" width="10" height="8" rx="3" fill="#fff6ea" transform="rotate(-40 ${f(W * 0.86)} ${f(G - 6)})"/>`
        + risers(r, 16, W * 0.3, G - 30, G + 10, (i) => `<circle r="${i % 3 ? 1.4 : 2.2}" fill="${i % 2 ? '#ffb347' : '#ff6a2d'}"/>`, 2.5, 5, `--dy:-${f(G * 0.6)}px`).replace(/translate\((\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.7)} `),
    };
  },
  ciliegi(W, H, G, r) {
    const blossoms = (n, spread) => Array.from({ length: n }, () => { const x = (r() - 0.5) * spread, y = (r() - 0.5) * spread * 0.6; return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5 + r() * 6)}" fill="${['#ffb3d1', '#ffd6e8', '#ff9ac6'][Math.floor(r() * 3)]}"/>`; }).join('');
    const branch = (fl) => `<path d="M0 0 C${f(fl * 40)} 20 ${f(fl * 70)} 30 ${f(fl * 110)} 70 M${f(fl * 50)} 24 C${f(fl * 60)} 50 ${f(fl * 50)} 70 ${f(fl * 60)} 96" stroke="#6b3a3a" stroke-width="6" fill="none" stroke-linecap="round"/>`
      + T(fl * 60, 34, blossoms(14, 70)) + T(fl * 106, 70, blossoms(10, 54)) + T(fl * 58, 96, blossoms(8, 44));
    const petal = (i) => `<ellipse rx="3.4" ry="2" fill="${i % 2 ? '#ffb3d1' : '#ffd6e8'}"/>`;
    return {
      sky: skyRect(W, H, 'caS', ['#ffd3e6', '#ffeaf3', '#fffaf6']) + T(W * 0.5, G * 0.3, `<circle r="${f(W * 0.12)}" fill="#fff" opacity=".7"/>`),
      far: `<path d="M${f(W * 0.2)} ${f(G - 30)} L${f(W * 0.5)} ${f(G * 0.42)} L${f(W * 0.8)} ${f(G - 30)}Z" fill="#e9b6cf"/><path d="M${f(W * 0.43)} ${f(G * 0.5)} L${f(W * 0.5)} ${f(G * 0.42)} L${f(W * 0.57)} ${f(G * 0.5)} L${f(W * 0.53)} ${f(G * 0.53)} L${f(W * 0.5)} ${f(G * 0.5)} L${f(W * 0.47)} ${f(G * 0.53)}Z" fill="#fff"/>` + hills(W, H, G - 24, 8, 3, '#d8ecc0', 1),
      mid: T(-6, -6, an('a-swing', 5, 0, branch(1), '--a:1.5deg')) + T(W + 6, -10, an('a-swing', 6, -2, branch(-1), '--a:1.5deg')),
      ground: groundTop(W, H, G - 2, '#c8e6b0', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#b8dc9c"/>` + Array.from({ length: 14 }, () => `<ellipse cx="${f(r() * W)}" cy="${f(G + 4 + r() * 40)}" rx="3" ry="1.8" fill="#ffc2dc"/>`).join(''),
      front: fallers(r, 24, W, -10, petal, 6, 11, G + 120),
    };
  },
  cuscini(W, H, G, r) {
    const cols = ['#ffd34d', '#ff9ac6', '#9dffb0', '#8fd3ff'];
    const lights = Array.from({ length: 12 }, (_, i) => { const t = (i + 0.5) / 12, x = t * W, y = G * 0.16 + 4 * G * 0.1 * t * (1 - t); return twinkle(x, y + 6, 4, cols[i % 4], 1.2 + (i % 3) * 0.3, -i * 0.3, 0.35); }).join('');
    const pillow = (w, h, c, s) => `<rect x="${f(-w / 2)}" y="${f(-h)}" width="${f(w)}" height="${f(h)}" rx="${f(h * 0.4)}" fill="${c}"/><path d="M${f(-w / 2 + 6)} ${f(-h / 2)} h${f(w - 12)}" stroke="${s}" stroke-width="2" stroke-dasharray="3 4"/>`;
    return {
      sky: skyRect(W, H, 'caS', ['#2e2244', '#4a3360', '#6a4670']),
      far: `<path d="M-10 ${f(G * 0.12)} Q${f(W / 2)} ${f(G * 0.36)} ${f(W + 10)} ${f(G * 0.12)} L${f(W + 10)} ${f(G)} L${f(W * 0.86)} ${f(G)} Q${f(W * 0.8)} ${f(G * 0.5)} ${f(W / 2)} ${f(G * 0.4)} Q${f(W * 0.2)} ${f(G * 0.5)} ${f(W * 0.14)} ${f(G)} L-10 ${f(G)}Z" fill="#ff9ab5"/>`
        + `<path d="M-10 ${f(G * 0.12)} Q${f(W / 2)} ${f(G * 0.36)} ${f(W + 10)} ${f(G * 0.12)}" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-dasharray="2 8" fill="none"/>`
        + `<path d="M-10 ${f(G * 0.16)} Q${f(W / 2)} ${f(G * 0.36)} ${f(W + 10)} ${f(G * 0.16)}" stroke="#5a4a6a" stroke-width="1" fill="none"/>` + lights,
      mid: T(W * 0.08, G - 2, pillow(56, 26, '#8fd3ff', '#fff') + T(4, -26, pillow(46, 22, '#ffd34d', '#fff'))) + T(W * 0.92, G - 2, pillow(56, 28, '#c59dff', '#fff') + T(-4, -28, pillow(44, 22, '#9dffb0', '#fff'))),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#5a3a6a"/><ellipse cx="${f(W / 2)}" cy="${f(G + 12)}" rx="${f(W * 0.46)}" ry="20" fill="#8a5c9a"/>` + Array.from({ length: 6 }, (_, i) => T(W * (0.15 + i * 0.14), G + 12 + (i % 2) * 6, `<path d="${starPath(3.4)}" fill="#ffd9a0" opacity=".7"/>`)).join(''),
      front: Array.from({ length: 3 }, (_, i) => T(W * (0.62 + i * 0.06), G * 0.6, an('a-zz', 4, -i * 1.3, zz('#fff'), `--sx:${f(14 + i * 4)}px;--dy:-${f(G * 0.4)}px`))).join('') + firefly(r, 5, W, G * 0.3, G),
    };
  },
  stelle(W, H, G, r) {
    const shoot = (x, y, d, dl) => T(x, y, an('a-shoot', d, dl, '<path d="M0 0 L40 -22" stroke="url(#caTail)" stroke-width="2.2" stroke-linecap="round"/><circle r="2.4" fill="#fff"/>', `--dx:-${f(W * 0.5)}px;--dy:${f(W * 0.28)}px`));
    return {
      sky: skyRect(W, H, 'caS', ['#081037', '#18296a', '#33509a']) + `<defs>${grad('caTail', ['#ffffff', 'rgba(255,255,255,0)'], 1, -0.5)}${radial('caMw', '#a0b0ff', 0.3)}</defs>`
        + `<ellipse cx="${f(W * 0.5)}" cy="${f(G * 0.3)}" rx="${f(W * 0.7)}" ry="${f(G * 0.1)}" fill="url(#caMw)" transform="rotate(18 ${f(W * 0.5)} ${f(G * 0.3)})"/>` + starfield(r, 40, W, G * 0.8),
      far: T(W * 0.78, G * 0.18, `<circle r="${f(W * 0.15)}" fill="#fff6c9" opacity=".12"/><circle r="${f(W * 0.08)}" fill="#fff3c4"/><circle cx="${f(W * 0.035)}" cy="${f(-W * 0.02)}" r="${f(W * 0.072)}" fill="#18296a"/>`) + shoot(W * 0.9, G * 0.1, 6, -2) + shoot(W * 0.6, G * 0.32, 9, -6) + hills(W, H, G - 26, 14, 3, '#14204a', 0.6),
      mid: T(W * 0.1, G - 10, roundTree('#0f173a', '#132050'), 1.3) + hills(W, H, G - 8, 6, 3, '#1a2c55', 2),
      ground: groundTop(W, H, G - 2, '#1d3550', 8) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#18304a"/>` + Array.from({ length: 8 }, () => T(r() * W, G + 8 + r() * 34, tuft('#244a5a'), 0.7)).join(''),
      front: Array.from({ length: 3 }, (_, i) => T(W * (0.6 + i * 0.06), G * 0.68, an('a-zz', 4.4, -i * 1.4, zz('#dfe8ff'), `--sx:${f(16 + i * 4)}px;--dy:-${f(G * 0.42)}px`))).join('') + firefly(r, 8, W, G * 0.4, G + 20),
    };
  },
  spiaggia(W, H, G, r) {
    const sea = G * 0.58;
    const boat = '<path d="M-16 0 H16 L10 7 H-10Z" fill="#c0603a"/><path d="M0 0 V-30 L18 -4Z" fill="#fff"/><path d="M-1 -26 L-14 -4 H-1Z" fill="#ff8fa8"/>';
    const castle = '<rect x="-26" y="-22" width="52" height="22" fill="#e8c27a"/><rect x="-30" y="-36" width="16" height="36" fill="#e0b56a"/><rect x="14" y="-36" width="16" height="36" fill="#e0b56a"/><rect x="-8" y="-44" width="16" height="22" fill="#e8c27a"/>'
      + '<path d="M-30 -36 h4 v-4 h4 v4 h4 v-4 h4 v4 M14 -36 h4 v-4 h4 v4 h4 v-4 h4 v4 M-8 -44 h4 v-4 h4 v4 h4 v-4 h4 v4" stroke="#e0b56a" stroke-width="3" fill="none"/><path d="M-5 0 v-10 a5 5 0 0 1 10 0 v10Z" fill="#a8803a"/><path d="M0 -48 v-14 l10 4 l-10 4" stroke="#6b4a2a" fill="#ff4d7a"/>';
    const crab = '<ellipse rx="9" ry="6" fill="#ff6b5a"/><circle cx="-3" cy="-7" r="1.6" fill="#1d1d2b"/><circle cx="3" cy="-7" r="1.6" fill="#1d1d2b"/><path d="M-9 -2 q-6 -6 -3 -10 M9 -2 q6 -6 3 -10" stroke="#ff6b5a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    return {
      sky: skyRect(W, H, 'caS', ['#5ccaff', '#b4e8ff', '#fff3d0']) + T(W * 0.2, G * 0.16, an('a-spin', 60, 0, rays(W * 0.15, 12, '#fff6b0', 0.5)) + `<circle r="${f(W * 0.06)}" fill="#ffe066"/>`)
        + T(-50, G * 0.2, an('a-drift', 70, -20, cloud('#fff', 0.95), `--dx:${W + 100}px`)) + [0, 1].map(i => T(-20, G * (0.26 + i * 0.08), an('a-drift', 16 + i * 5, -i * 7, an('a-float', 0.6, -i * 0.3, gull, '--a:-3px'), `--dx:${W + 40}px`))).join(''),
      far: `<rect y="${f(sea)}" width="${W}" height="${f(H)}" fill="#2fa8d8"/><rect y="${f(sea)}" width="${W}" height="3" fill="#1f88c0"/>` + T(W * 0.7, sea - 2, an('a-float', 3, 0, boat, '--a:-2px'), 0.8)
        + Array.from({ length: 5 }, (_, i) => an('a-wave', 2.4 + i * 0.3, -i * 0.6, `<path d="M${f(W * (0.05 + i * 0.19))} ${f(sea + 14 + (i % 3) * 12)} q8 -4 16 0 t16 0" stroke="#bfeaff" stroke-width="2" fill="none" stroke-linecap="round"/>`, '--a:8px')).join(''),
      mid: an('a-wave', 3, 0, `<path d="M-20 ${f(G - 12)} Q${f(W * 0.25)} ${f(G - 20)} ${f(W * 0.5)} ${f(G - 12)} T${f(W + 20)} ${f(G - 12)} V${f(G)} H-20Z" fill="#fff" opacity=".75"/>`, '--a:10px'),
      ground: groundTop(W, H, G - 4, '#f3d79a', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#ecca82"/>` + T(W * 0.14, G + 30, `<path d="${starPath(7)}" fill="#ff9a5a"/>`) + T(W * 0.7, G + 44, '<path d="M-7 0 a7 7 0 0 1 14 0Z" fill="#ffd1dc"/><path d="M-4 0 l2 -6 M0 0 v-7 M4 0 l-2 -6" stroke="#ff8fa8" stroke-width="1"/>'),
      front: T(W * 0.87, G + 18, castle, 0.9) + T(W * 0.12, G + 14, an('a-wander', 6, 0, crab, '--wx:24px'), 0.9),
    };
  },
  tramonto(W, H, G, r) {
    const fl = (c) => `<path d="M0 0 v-14" stroke="#5a3a4a" stroke-width="1.5"/><circle cy="-15" r="4" fill="${c}"/>`;
    return {
      sky: skyRect(W, H, 'caS', ['#4b2c7a', '#c2507a', '#ff8a5a', '#ffd27a']) + `<defs>${radial('caSun', '#fff0a8', 0.9)}</defs>` + T(W * 0.5, G * 0.66, an('a-pulse', 4, 0, `<circle r="${f(W * 0.34)}" fill="url(#caSun)"/>`, '--lo:.6;--s:1.08') + `<circle r="${f(W * 0.14)}" fill="#ffe27a"/>`)
        + Array.from({ length: 3 }, (_, i) => T(-20, G * (0.16 + i * 0.07), an('a-drift', 20 + i * 4, -i * 6, an('a-float', 0.5, -i * 0.2, birdD('#4a2440'), '--a:-3px'), `--dx:${W + 40}px`))).join(''),
      far: hills(W, H, G * 0.7, 10, 3, '#7a3a6a', 1) + hills(W, H, G * 0.8, 8, 4, '#8f4a72', 2.4),
      mid: Array.from({ length: 30 }, () => T(r() * W, G * (0.84 + r() * 0.14), fl(['#ffb3d1', '#ffe08a', '#ff8fb0', '#fff'][Math.floor(r() * 4)]), 0.6 + r() * 0.3)).join(''),
      ground: groundTop(W, H, G - 2, '#a24f6e', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#8e4262"/>` + Array.from({ length: 14 }, () => dot(r() * W, G + 6 + r() * 50, 2.4, ['#ffd27a', '#ffb3d1', '#fff'][Math.floor(r() * 3)])).join(''),
      front: [0.04, 0.16, 0.84, 0.96].map((x, i) => T(W * x, G + 26, an('a-sway', 2.4 + i * 0.3, -i, flower(['#ffb3d1', '#ffe08a', '#fff', '#ff8fb0'][i], '#ff8a5a', '#6a3a4a'), '--a:6deg'), 1.5)).join('') + firefly(r, 6, W, G * 0.5, G)
        + risers(r, 8, W, G * 0.7, G + 20, (i) => `<ellipse rx="2.6" ry="1.5" fill="${i % 2 ? '#ffd6e8' : '#ffe8a0'}"/>`, 6, 10, `--dy:-${f(G * 0.5)}px;--o:.8`),
    };
  },
  mongolfiere(W, H, G, r) {
    return {
      sky: skyRect(W, H, 'caS', ['#ffb49a', '#ffd6b6', '#fff2da']) + T(W * 0.8, G * 0.64, `<circle r="${f(W * 0.1)}" fill="#fff0b0" opacity=".9"/>`) + T(-50, G * 0.3, an('a-drift', 90, -30, cloud('#fff', 0.8), `--dx:${W + 100}px`)),
      far: [[0.2, 0.3, '#c59dff', '#fff', 0.5], [0.68, 0.18, '#8fd3ff', '#fff', 0.4], [0.9, 0.42, '#9dffb0', '#ffd34d', 0.45]].map(([x, y, a, b, s], i) => T(W * x, G * y, an('a-float', 4 + i, -i * 1.3, hotAir(a, b), '--a:-12px'), s)).join('') + hills(W, H, G - 30, 12, 3, '#d8b8a0', 1),
      mid: T(W * 0.14, G * 0.46, an('a-float', 5, -1, hotAir('#ff6b8b', '#ffd34d'), '--a:-14px'), 1) + T(W * 0.86, G * 0.2, an('a-float', 6, -3, hotAir('#ffa94d', '#ff6b8b'), '--a:-10px'), 0.8) + hills(W, H, G - 12, 8, 4, '#b8d88a', 2),
      ground: groundTop(W, H, G - 4, '#9ccf7a', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#8cc46a"/>`,
      front: [0.04, 0.22, 0.8, 0.96].map((x, i) => T(W * x, G + 14 + (i % 2) * 8, an('a-sway', 2.4 + i * 0.3, -i, tuft('#6aa84f'), '--a:5deg'))).join('')
        + Array.from({ length: 2 }, (_, i) => T(-20, G * (0.1 + i * 0.1), an('a-drift', 22 + i * 4, -i * 8, an('a-float', 0.5, -i * 0.2, birdD('#8a5a6a'), '--a:-3px'), `--dx:${W + 40}px`))).join(''),
    };
  },
  neve(W, H, G, r) {
    const snowman = '<circle cy="-16" r="18" fill="#fff"/><circle cy="-44" r="12" fill="#fff"/><circle cx="-4" cy="-46" r="1.6" fill="#2b1838"/><circle cx="4" cy="-46" r="1.6" fill="#2b1838"/><path d="M0 -43 l9 2 l-9 2Z" fill="#ff8a3d"/>'
      + '<path d="M-11 -35 q11 6 22 0" stroke="#e23d3d" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M8 -33 l4 12" stroke="#e23d3d" stroke-width="5" stroke-linecap="round"/><path d="M-16 -24 l-16 -12 M16 -24 l16 -12" stroke="#6b4a2a" stroke-width="2.4" stroke-linecap="round"/>'
      + '<circle cy="-20" r="1.8" fill="#2b1838"/><circle cy="-12" r="1.8" fill="#2b1838"/><path d="M-11 -54 h22 v-4 h-4 v-12 h-14 v12 h-4Z" fill="#3d4a66"/>';
    return {
      sky: skyRect(W, H, 'caS', ['#a9c8ec', '#d6e6f8', '#f4f9ff']) + T(W * 0.2, G * 0.16, `<circle r="${f(W * 0.07)}" fill="#fffbe6" opacity=".85"/>`),
      far: hills(W, H, G - 34, 14, 3, '#c9d9f0', 1.5) + Array.from({ length: 8 }, (_, i) => T(W * (i / 7) + (r() - 0.5) * 14, G - 30, pine('#6a8ab8', '#f4f8ff'), 0.55 + r() * 0.2)).join(''),
      mid: [0.04, 0.96].map((x, i) => T(W * x, G - 4, pine('#4a6a98', '#ffffff'), 1.2 + i * 0.1)).join('') + T(W * 0.86, G + 4, snowman, 1),
      ground: groundTop(W, H, G - 2, '#f3f7ff', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#e6eefc"/>` + `<path d="M${f(W * 0.1)} ${f(G + 20)} q20 -5 40 0 M${f(W * 0.56)} ${f(G + 34)} q26 -5 52 0" stroke="#c4d4ee" stroke-width="2" fill="none" stroke-linecap="round"/>`
        + [[0.16, 30, 7], [0.24, 36, 5], [0.7, 46, 6]].map(([x, y, s]) => `<circle cx="${f(W * x)}" cy="${f(G + y)}" r="${s}" fill="#fff" stroke="#c4d4ee"/>`).join(''),
      front: fallers(r, 26, W, -10, (i) => `<circle r="${i % 3 ? 1.6 : 2.6}" fill="#fff"/>`, 6, 12, G + 120),
    };
  },
  bolle(W, H, G, r) {
    const bub = (R0) => `<circle r="${f(R0)}" fill="url(#caBub)" stroke="#fff" stroke-opacity=".85" stroke-width="1.2"/><path d="M${f(-R0 * 0.6)} ${f(-R0 * 0.2)} A${f(R0 * 0.65)} ${f(R0 * 0.65)} 0 0 1 ${f(-R0 * 0.1)} ${f(-R0 * 0.62)}" stroke="#fff" stroke-width="${f(R0 * 0.12)}" fill="none" stroke-linecap="round"/>`;
    return {
      sky: skyRect(W, H, 'caS', ['#8de0d2', '#cff4ec', '#fffbe8']) + `<defs><radialGradient id="caBub" cx=".35" cy=".35"><stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".7" stop-color="#c8f0ff" stop-opacity=".15"/><stop offset=".88" stop-color="#ff9ad5" stop-opacity=".35"/><stop offset="1" stop-color="#ffe066" stop-opacity=".5"/></radialGradient></defs>`
        + T(W * 0.8, G * 0.14, `<circle r="${f(W * 0.07)}" fill="#fff6c0"/>`),
      far: hills(W, H, G - 28, 10, 5, '#5fae7a', 1) + Array.from({ length: 14 }, (_, i) => `<path d="M${f(i * W / 13)} ${f(G - 6)} v-30 l4 -6 l4 6 v30Z" fill="#fff" opacity=".9"/>`).join('') + `<rect y="${f(G - 26)}" width="${W}" height="4" fill="#fff" opacity=".9"/>`,
      mid: [0.1, 0.9].map((x, i) => T(W * x, G, an('a-sway', 3 + i, -i, flower(i ? '#ff9ad5' : '#ffd34d', '#fff'), '--a:5deg'), 1.6)).join(''),
      ground: groundTop(W, H, G - 4, '#8fd47a', 5) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#7cc86a"/>` + Array.from({ length: 10 }, () => dot(r() * W, G + 4 + r() * 40, 1.8, ['#fff', '#ffd84d', '#ff8fb0'][Math.floor(r() * 3)])).join(''),
      front: risers(r, 14, W, G * 0.5, G + 30, (i) => bub([16, 9, 12, 6, 20][i % 5]), 7, 12, `--dy:-${f(G * 0.9)}px`),
    };
  },
  lanterne(W, H, G, r) {
    const lake = G * 0.68;
    return {
      sky: skyRect(W, H, 'caS', ['#100a2c', '#2c1a58', '#683a78', '#d0705a']) + starfield(r, 22, W, G * 0.5),
      far: `<path d="M-10 ${f(lake)} L${f(W * 0.2)} ${f(lake - 50)} L${f(W * 0.36)} ${f(lake - 20)} L${f(W * 0.58)} ${f(lake - 64)} L${f(W * 0.8)} ${f(lake - 24)} L${f(W + 10)} ${f(lake - 44)} V${f(lake)}Z" fill="#23163f"/>`,
      mid: `<rect y="${f(lake)}" width="${W}" height="${f(H)}" fill="#2a2050"/>` + Array.from({ length: 6 }, (_, i) => an('a-glow', 1.6 + i * 0.3, -i * 0.4, `<path d="M${f(W * (0.1 + i * 0.16))} ${f(lake + 10 + (i % 3) * 10)} h14" stroke="#ffb347" stroke-width="2.4" stroke-linecap="round"/>`, '--lo:.2;--hi:.8')).join(''),
      ground: groundTop(W, H, G - 2, '#1a1230', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#160f2a"/>`,
      front: risers(r, 12, W, G * 0.4, G + 10, (i) => T(0, 0, skyLantern, [1, 0.7, 0.85][i % 3]), 9, 15, `--dy:-${f(G * 0.85)}px;--sx:12px`) + firefly(r, 4, W, G * 0.7, G + 30),
    };
  },
  aquiloni(W, H, G, r) {
    const hand = [W * 0.6, G * 0.8];
    const k3 = [[0.18, 0.16, '#ff6b8b', '#ffd34d'], [0.5, 0.08, '#8fd3ff', '#fff'], [0.84, 0.2, '#9dffb0', '#c59dff']];
    return {
      sky: skyRect(W, H, 'caS', ['#72c4ff', '#b8e2ff', '#eef8ff']) + [0.12, 0.36].map((y, i) => T(-60, G * y, an('a-drift', 50 + i * 20, -i * 30, cloud('#fff', 0.9), `--dx:${W + 120}px`))).join(''),
      far: k3.map(([x, y]) => `<path d="M${f(W * x)} ${f(G * y + 22)} Q${f((W * x + hand[0]) / 2)} ${f(G * 0.6)} ${f(hand[0])} ${f(hand[1])}" stroke="#fff" stroke-opacity=".7" stroke-width=".8" fill="none"/>`).join('')
        + k3.map(([x, y, a, b], i) => T(W * x, G * y, an('a-float', 2 + i * 0.6, -i, an('a-swing', 1.8 + i * 0.3, -i, kite(a, b), '--a:6deg'), '--a:-8px'))).join(''),
      mid: hills(W, H, G - 22, 12, 3, '#8fd06a', 1.4),
      ground: groundTop(W, H, G - 4, '#7cc35a', 8) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#6db04c"/>`,
      front: [0.06, 0.24, 0.78, 0.95].map((x, i) => T(W * x, G + 14 + (i % 2) * 8, an('a-sway', 1.4 + i * 0.2, -i, tuft('#5fae4a'), '--a:9deg'))).join('')
        + [0.3, 0.5, 0.75].map((y, i) => T(-60, G * y, an('a-drift', 5 + i * 2, -i * 2, '<path d="M0 0 q20 -8 40 0 t40 0" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" fill="none" stroke-linecap="round"/>', `--dx:${W + 120}px`))).join('')
        + fallers(r, 4, W, -10, () => leaf('#6fbf4a'), 5, 8, G + 60),
    };
  },
  aurora(W, H, G, r) {
    const rib = (y, c, d, dl) => an('a-glow', d, dl, an('a-wave', d * 1.3, dl, `<path d="M-40 ${f(y)} C${f(W * 0.25)} ${f(y - 40)} ${f(W * 0.55)} ${f(y + 34)} ${f(W + 40)} ${f(y - 24)}" stroke="${c}" stroke-width="34" fill="none" stroke-linecap="round" opacity=".75"/><path d="M-40 ${f(y - 8)} C${f(W * 0.25)} ${f(y - 48)} ${f(W * 0.55)} ${f(y + 26)} ${f(W + 40)} ${f(y - 32)}" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>`, '--a:18px'), '--lo:.35;--hi:.9');
    const lake = G * 0.72;
    return {
      sky: skyRect(W, H, 'caS', ['#04102a', '#0c2446', '#173e5a']) + starfield(r, 30, W, G * 0.7),
      far: rib(G * 0.2, '#5cffb0', 4, 0) + rib(G * 0.32, '#5ce0ff', 5, -2) + rib(G * 0.12, '#ff7ad9', 6, -3.5)
        + `<path d="M-10 ${f(lake)} L${f(W * 0.18)} ${f(lake - 60)} L${f(W * 0.34)} ${f(lake - 26)} L${f(W * 0.6)} ${f(lake - 80)} L${f(W * 0.84)} ${f(lake - 30)} L${f(W + 10)} ${f(lake - 54)} V${f(lake)}Z" fill="#1c2f4a"/>`
        + `<path d="M${f(W * 0.6 - 16)} ${f(lake - 60)} L${f(W * 0.6)} ${f(lake - 80)} L${f(W * 0.6 + 16)} ${f(lake - 60)} L${f(W * 0.6 + 6)} ${f(lake - 64)} L${f(W * 0.6)} ${f(lake - 58)} L${f(W * 0.6 - 6)} ${f(lake - 64)}Z M${f(W * 0.18 - 12)} ${f(lake - 45)} L${f(W * 0.18)} ${f(lake - 60)} L${f(W * 0.18 + 12)} ${f(lake - 45)}Z" fill="#e8f2ff"/>`,
      mid: `<rect y="${f(lake)}" width="${W}" height="${f(H)}" fill="#10243a"/>` + an('a-glow', 4, -1, `<path d="M0 ${f(lake + 12)} h${W}" stroke="#5cffb0" stroke-width="8" opacity=".25"/><path d="M${f(W * 0.2)} ${f(lake + 26)} h${f(W * 0.6)}" stroke="#5ce0ff" stroke-width="5" opacity=".2"/>`, '--lo:.3;--hi:1'),
      ground: groundTop(W, H, G - 2, '#d8e6f5', 5) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#c8d8ec"/>`,
      front: Array.from({ length: 8 }, () => twinkle(r() * W, G + 10 + r() * 50, 2.2, '#fff', 1 + r() * 2, -r() * 2, 0.1)).join('') + [0.05, 0.95].map((x, i) => T(W * x, G + 2, pine('#0f2238', '#e8f2ff'), 1.1 + i * 0.1)).join(''),
    };
  },
  luna(W, H, G, r) {
    const rocket = '<path d="M0 -70 C14 -54 14 -24 10 0 H-10 C-14 -24 -14 -54 0 -70Z" fill="#f4f4fa"/><path d="M0 -70 C6 -64 9 -58 10 -52 H-10 C-9 -58 -6 -64 0 -70Z" fill="#ff4d7a"/><circle cy="-38" r="6" fill="#8fd3ff" stroke="#3d4a66" stroke-width="2"/>'
      + '<path d="M-10 -16 L-22 4 L-10 0Z M10 -16 L22 4 L10 0Z" fill="#ff4d7a"/>' + T(0, 2, an('a-pulse', 0.3, 0, '<path d="M-6 0 Q0 18 6 0Z" fill="#ffb347"/>', '--lo:.7;--s:1.2'));
    return {
      sky: skyRect(W, H, 'caS', ['#04030d', '#100c26', '#1e1842']) + starfield(r, 36, W, G * 0.85),
      far: T(W * 0.24, G * 0.2, an('a-pulse', 5, 0, `<circle r="${f(W * 0.15)}" fill="#6ac8ff" opacity=".18"/>`, '--lo:.6;--s:1.06') + `<circle r="${f(W * 0.1)}" fill="#3d8ce0"/><path d="M${f(-W * 0.06)} ${f(-W * 0.05)} q10 -6 16 2 q-4 8 -12 6Z M${f(W * 0.01)} ${f(W * 0.02)} q12 -4 16 6 q-8 6 -14 0Z" fill="#5fc86a"/><path d="M${f(-W * 0.1)} 0 A${f(W * 0.1)} ${f(W * 0.1)} 0 0 0 ${f(W * 0.1)} 0" fill="#000" opacity=".25"/>`)
        + T(W * 0.86, G * 0.12, planet(10, '#e8a65a', '#b8702a', '#ffe0a0')) + `<path d="M-10 ${f(G - 20)} Q${f(W * 0.3)} ${f(G - 44)} ${f(W * 0.55)} ${f(G - 26)} T${f(W + 10)} ${f(G - 30)} V${f(G)} H-10Z" fill="#5a5a72"/>`,
      mid: T(W * 0.88, G - 2, rocket, 0.95) + `<path d="M${f(W * 0.12)} ${f(G)} v-46" stroke="#ddd" stroke-width="2"/>` + T(W * 0.12, G - 46, an('a-sway', 2, 0, '<path d="M0 0 h22 v14 h-22Z" fill="#ff4d7a"/><path d="M8 4 h6 M11 2 v10" stroke="#fff" stroke-width="2"/>', '--a:3deg')),
      ground: groundTop(W, H, G - 2, '#a8a8bc', 5) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#9a9ab0"/>` + [[0.16, 24, 16], [0.7, 40, 22], [0.42, 56, 12], [0.9, 20, 10]].map(([x, y, rr]) => `<ellipse cx="${f(W * x)}" cy="${f(G + y)}" rx="${rr}" ry="${f(rr * 0.35)}" fill="#7e7e96"/><ellipse cx="${f(W * x)}" cy="${f(G + y - 1)}" rx="${f(rr * 0.8)}" ry="${f(rr * 0.22)}" fill="#8a8aa2"/>`).join(''),
      front: risers(r, 10, W, G * 0.6, G + 30, () => dot(0, 0, 1.3, '#e8e8ff'), 8, 12, `--dy:-${f(G * 0.5)}px;--o:.6`),
    };
  },
  galassia(W, H, G, r) {
    const arms = Array.from({ length: 2 }, (_, k) => Array.from({ length: 22 }, (_, i) => { const a = i * 0.32 + k * Math.PI, rr = 6 + i * 3.4; return dot(Math.cos(a) * rr, Math.sin(a) * rr * 0.55, 2.2 - i * 0.06, i % 3 ? '#e0c8ff' : '#ffe680', 0.9 - i * 0.025); }).join('')).join('');
    const shoot = (x, y, d, dl) => T(x, y, an('a-shoot', d, dl, '<path d="M0 0 L40 -22" stroke="url(#caTail)" stroke-width="2.2" stroke-linecap="round"/><circle r="2.4" fill="#fff"/>', `--dx:-${f(W * 0.5)}px;--dy:${f(W * 0.28)}px`));
    return {
      sky: skyRect(W, H, 'caS', ['#08031c', '#24104a', '#4a1a66']) + `<defs>${radial('caNeb', '#ff7ad9', 0.45)}${radial('caNeb2', '#5ce0ff', 0.35)}${grad('caTail', ['#ffffff', 'rgba(255,255,255,0)'], 1, -0.5)}</defs>`
        + `<ellipse cx="${f(W * 0.35)}" cy="${f(G * 0.4)}" rx="${f(W * 0.5)}" ry="${f(G * 0.25)}" fill="url(#caNeb)"/><ellipse cx="${f(W * 0.75)}" cy="${f(G * 0.25)}" rx="${f(W * 0.4)}" ry="${f(G * 0.2)}" fill="url(#caNeb2)"/>` + starfield(r, 40, W, G * 0.9),
      far: T(W * 0.52, G * 0.3, an('a-spin', 70, 0, `<circle r="12" fill="#fff6d0" opacity=".9"/><circle r="26" fill="#ffe0f6" opacity=".25"/>${arms}`)) + shoot(W * 0.95, G * 0.08, 7, -2),
      mid: T(W * 0.15, G * 0.62, an('a-float', 5, 0, planet(16, '#8fd3ff', '#4a7ad0', '#ffd1e6'), '--a:-6px')) + T(W * 0.88, G * 0.5, an('a-float', 4, -2, planet(9, '#ffb38a', '#d06a5a'), '--a:-5px')),
      ground: `<path d="M-40 ${f(H)} L-40 ${f(G + 20)} Q${f(W / 2)} ${f(G - 34)} ${f(W + 40)} ${f(G + 20)} L${f(W + 40)} ${f(H)}Z" fill="#3a2a7a"/>` + `<path d="M-40 ${f(G + 20)} Q${f(W / 2)} ${f(G - 34)} ${f(W + 40)} ${f(G + 20)}" stroke="#8a7aff" stroke-width="2" fill="none" opacity=".6"/>`
        + Array.from({ length: 6 }, (_, i) => an('a-tw', 1 + i * 0.3, -i * 0.4, dot(W * (0.1 + i * 0.16), G + 18 + (i % 2) * 14, 2, '#ffe680'), '--lo:.3')).join(''),
      front: Array.from({ length: 6 }, () => T(r() * W, G * (0.2 + r() * 0.7), an('a-float', 2 + r() * 2, -r() * 2, an('a-tw', 1 + r(), -r(), `<path d="${starPath(3.2)}" fill="#ffe680"/>`, '--lo:.3'), '--a:-10px'))).join(''),
    };
  },
};
// La scena e la posa dell'arte speciale di ogni specie.
export const ARTE = {
  briciola: { draw: 'festa', name: 'La festa a sorpresa', expr: 'happy', pose: { party: true }, bg: ['#ff9ac6', '#ffc8de', '#ffe9c9'], gr: '#d98ab0' },
  muschio: { draw: 'pioggia', name: "Sotto l'ombrello", expr: 'happy', pose: { k: 58, under: umbrellaUnder, over: umbrellaOver, dy: -2 }, bg: ['#56688a', '#8396b8', '#b9c7da'], gr: '#4a5670' },
  nuvola: { draw: 'arcobaleno', name: 'Dopo il temporale', expr: 'happy', pose: {}, bg: ['#7cc8ff', '#c4e8ff', '#fff3d8'], gr: '#86cf63' },
  brace: { draw: 'falo', name: 'Il falò sotto le stelle', expr: 'happy', pose: { dx: -8, k: 58 }, bg: ['#0d0b26', '#251a4a', '#4a2448'], gr: '#2a1c2e' },
  perla: { draw: 'ciliegi', name: 'I ciliegi in fiore', expr: 'love', pose: {}, bg: ['#ffd3e6', '#ffeaf3', '#fffaf6'], gr: '#c8e6b0' },
  tartufo: { draw: 'cuscini', name: 'Il fortino di cuscini', expr: 'sleep', pose: { k: 60, dy: -1, rot: -4 }, bg: ['#2e2244', '#4a3360', '#6a4670'], gr: '#8a5c9a' },
  pigiamino: { draw: 'stelle', name: 'Addormentato sotto le stelle', expr: 'sleep', pose: { k: 60, dx: -4, rot: 5 }, bg: ['#081037', '#18296a', '#33509a'], gr: '#1d3550' },
  dino: { draw: 'spiaggia', name: 'Una giornata al mare', expr: 'happy', pose: { dx: -4 }, bg: ['#5ccaff', '#b4e8ff', '#fff3d0'], gr: '#f3d79a' },
  lillo: { draw: 'tramonto', name: 'I fiori al tramonto', expr: 'love', pose: {}, bg: ['#4b2c7a', '#c2507a', '#ff8a5a', '#ffd27a'], gr: '#a24f6e' },
  tic: { draw: 'mongolfiere', name: "Le mongolfiere all'alba", expr: 'happy', pose: {}, bg: ['#ffb49a', '#ffd6b6', '#fff2da'], gr: '#9ccf7a' },
  lupetto: { draw: 'neve', name: 'Giochi nella neve', expr: 'happy', pose: { dx: -6 }, bg: ['#a9c8ec', '#d6e6f8', '#f4f9ff'], gr: '#f3f7ff' },
  pinna: { draw: 'bolle', name: 'Le bolle di sapone', expr: 'happy', pose: {}, bg: ['#8de0d2', '#cff4ec', '#fffbe8'], gr: '#8fd47a' },
  volt: { draw: 'lanterne', name: 'Le lanterne nel cielo', expr: 'love', pose: {}, bg: ['#100a2c', '#2c1a58', '#683a78', '#d0705a'], gr: '#1a1230' },
  bongo: { draw: 'aquiloni', name: 'Gli aquiloni sulla collina', expr: 'happy', pose: { dx: -2 }, bg: ['#72c4ff', '#b8e2ff', '#eef8ff'], gr: '#7cc35a' },
  zigzag: { draw: 'aurora', name: "L'aurora boreale", expr: 'love', pose: {}, bg: ['#04102a', '#0c2446', '#173e5a'], gr: '#d8e6f5' },
  rocco: { draw: 'luna', name: 'Sulla Luna', expr: 'happy', pose: { k: 58, dx: -4 }, bg: ['#04030d', '#100c26', '#1e1842'], gr: '#a8a8bc' },
  stellino: { draw: 'galassia', name: 'Il cuore della galassia', expr: 'love', pose: {}, bg: ['#08031c', '#24104a', '#4a1a66'], gr: '#3a2a7a' },
};
export function arteLayers(sp) {
  const th = ARTE[sp] || ARTE.briciola, B = SCENE_BOX.full;
  return ARTE_DRAW[th.draw](B.W, B.H, B.G, prng(seedOf(`arte:${sp}`)));
}
// La scatola del cucciolo nella tutta arte, secondo la posa.
function poseBox(p = {}) {
  const B = SCENE_BOX.full, groundPct = -6 + 112 * B.G / B.H;
  const k = p.k || 62, boxH = k * (B.W / B.H) * (136 / 144);
  const bottom = (100 - groundPct) - boxH * (10 / 136) - 0.6 - (p.dy || 0);
  return `left:${f(50 - k / 2 + (p.dx || 0))}%;width:${k}%;height:${f(boxH)}%;bottom:${f(bottom)}%`;
}

// ---------- i luoghi ----------
const ICON = {
  casa: '<rect x="10" y="80" width="80" height="12" rx="3" fill="#c48a5e"/><rect x="18" y="56" width="56" height="26" rx="8" fill="#8a5cf6"/><rect x="14" y="44" width="10" height="38" rx="4" fill="#6c42d8"/><rect x="26" y="52" width="20" height="10" rx="5" fill="#fff"/><rect x="78" y="34" width="3" height="48" fill="#6b4a2a"/><path d="M70 34 h18 l-4 -14 h-10Z" fill="#ffd1a6"/><circle cx="79" cy="30" r="14" fill="#ffe7a0" opacity=".4"/>',
  parco: '<rect x="0" y="74" width="100" height="26" fill="#86cf63"/><rect x="30" y="36" width="8" height="40" fill="#8a5a3a"/><circle cx="34" cy="30" r="20" fill="#5fae4a"/><circle cx="22" cy="40" r="12" fill="#4f9a3a"/><circle cx="48" cy="38" r="12" fill="#6fbf56"/><rect x="54" y="62" width="38" height="5" rx="2" fill="#a0603a"/><rect x="54" y="54" width="38" height="5" rx="2" fill="#a0603a"/><path d="M58 67 v10 M88 67 v10" stroke="#3b3346" stroke-width="3"/>',
  panetteria: `<g transform="translate(40 60) rotate(-20)">${loaf(1.6)}</g><rect x="56" y="22" width="12" height="64" rx="6" fill="#e0a55a" transform="rotate(18 62 54)"/><path d="M58 32 l8 -3 M57 44 l8 -3 M56 56 l8 -3 M55 68 l8 -3" stroke="#a0602a" stroke-width="2" transform="rotate(18 62 54)"/><path d="M30 30 q-4 -8 0 -14 M42 26 q-4 -8 0 -14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`,
  lago: `<rect x="0" y="52" width="100" height="48" fill="#4fa8d8"/><path d="M8 66 q8 -4 16 0 t16 0 M54 82 q8 -4 16 0 t16 0" stroke="#bfeaff" stroke-width="2.5" fill="none" stroke-linecap="round"/><g transform="translate(52 56) scale(1.8)">${duck()}</g><path d="M0 52 L20 30 L36 46 L58 22 L80 44 L100 32 V52Z" fill="#7aa6c8"/>`,
  collina: '<circle cx="64" cy="56" r="20" fill="#ffd36e"/><path d="M0 70 Q40 40 100 64 V100 H0Z" fill="#8f4a72"/><path d="M0 84 Q50 64 100 84 V100 H0Z" fill="#6a3a6a"/><rect x="14" y="72" width="6" height="6" fill="#ffd98a"/><rect x="26" y="74" width="5" height="5" fill="#ffd98a"/>',
  mercato: '<path d="M30 52 L38 92 H62 L70 52Z" fill="#8fb0c8"/><path d="M30 52 H70" stroke="#6a8aa8" stroke-width="3"/><g fill="#ff6b8b"><circle cx="38" cy="38" r="9"/><circle cx="60" cy="34" r="9"/></g><g fill="#ffd34d"><circle cx="50" cy="26" r="9"/><circle cx="28" cy="48" r="7"/></g><g fill="#c59dff"><circle cx="70" cy="46" r="8"/><circle cx="50" cy="44" r="7"/></g><circle cx="50" cy="26" r="3" fill="#fff"/>',
  orto: '<path d="M26 60 H74 L68 92 H32Z" fill="#d0703a"/><rect x="22" y="56" width="56" height="8" rx="2" fill="#e08a4a"/><path d="M50 58 V30" stroke="#4f9a3a" stroke-width="4"/><path d="M50 40 C36 34 32 20 38 16 C46 22 50 30 50 40Z M50 34 C62 26 70 26 72 32 C64 38 56 38 50 34Z" fill="#6fbf4a"/><circle cx="66" cy="46" r="5" fill="#ff5a4a"/>',
  cucina: '<rect x="14" y="60" width="72" height="34" rx="4" fill="#e8e8f0"/><rect x="24" y="70" width="52" height="18" rx="3" fill="#ff9a4a" opacity=".8"/><path d="M28 60 V46 H72 V60" fill="#5a6a8a"/><rect x="24" y="42" width="52" height="6" rx="3" fill="#3d4a66"/><path d="M40 34 q-4 -8 0 -14 M52 32 q-4 -8 0 -14 M64 34 q-4 -8 0 -14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
  notte: `<rect width="100" height="100" fill="#101c4e" opacity=".3"/><circle cx="40" cy="42" r="20" fill="#fff6d0"/><circle cx="48" cy="36" r="18" fill="#23306e"/><g fill="#ffe680"><path transform="translate(72 26)" d="${starPath(6)}"/><path transform="translate(78 60)" d="${starPath(4)}"/><path transform="translate(22 76)" d="${starPath(4)}"/></g><path d="M0 88 Q50 70 100 88 V100 H0Z" fill="#0e1638"/>`,
};
const PLACE_DRAW = {
  casa(W, H, G, r) {
    const wx = W * 0.56, wy = G * 0.12, ww = W * 0.34, wh = G * 0.36;
    const win = `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="#26285e"/><circle cx="${f(wx + ww * 0.7)}" cy="${f(wy + wh * 0.3)}" r="${f(ww * 0.13)}" fill="#fff3c4"/>`
      + Array.from({ length: 5 }, () => twinkle(wx + 8 + r() * (ww - 16), wy + 8 + r() * (wh - 16), 2.2, '#fff', 1.2 + r() * 2, -r() * 2)).join('')
      + `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="none" stroke="#fff6ea" stroke-width="5"/><path d="M${f(wx + ww / 2)} ${f(wy)} v${f(wh)} M${f(wx)} ${f(wy + wh / 2)} h${f(ww)}" stroke="#fff6ea" stroke-width="3"/>`
      + [0, 1].map(i => T(i ? wx + ww + 8 : wx - 8, wy - 6, an('a-swing', 4 + i, -i * 2, `<path d="M-8 0 h16 q-6 ${f(wh * 0.5)} 4 ${f(wh + 14)} h-16 q-8 ${f(-wh * 0.5)} -4 ${f(-wh - 14)}Z" fill="#ff9ab5"/>`, '--a:2deg'))).join('');
    const lamp = `<rect x="-2" y="-100" width="4" height="100" fill="#6b4a2a"/><ellipse cy="0" rx="14" ry="4" fill="#6b4a2a"/><path d="M-18 -100 L-12 -124 H12 L18 -100Z" fill="#ffd1a6"/>` + T(0, -108, an('a-pulse', 3, 0, '<circle r="44" fill="#ffd9a0" opacity=".35"/>', '--lo:.5;--s:1.12'));
    const bed = '<rect x="-80" y="-34" width="160" height="34" rx="12" fill="#8a5cf6"/><rect x="-92" y="-66" width="16" height="70" rx="6" fill="#6c42d8"/><rect x="-74" y="-48" width="46" height="20" rx="10" fill="#fff"/><path d="M-20 -34 h100 v20 h-100Z" fill="#a77bff"/><path d="M-10 -26 h80" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 5"/>';
    return {
      sky: skyRect(W, H, 'cpS', ['#f7d9c2', '#f3c6ad', '#eab89a']) + Array.from({ length: 7 }, (_, i) => `<path d="M${f(i * W / 6)} 0 v${f(G)}" stroke="#fff" stroke-opacity=".12" stroke-width="${f(W / 14)}"/>`).join(''),
      far: win + T(W * 0.24, G * 0.3, `<rect x="-24" y="-20" width="48" height="40" rx="3" fill="#fff6ea" stroke="#c48a5e" stroke-width="4"/>${T(0, 2, heart('#ff6b8b', 1.6))}`),
      mid: T(W * 0.1, G + 6, lamp) + T(W * 0.92, G, `<path d="M-10 0 h20 l-3 -18 h-14Z" fill="#d0703a"/>` + an('a-sway', 4, 0, '<path d="M0 -18 C-14 -30 -12 -46 -4 -50 C0 -40 2 -30 0 -18Z M0 -18 C12 -32 18 -40 14 -50 C6 -44 2 -32 0 -18Z" fill="#5fae4a"/>', '--a:3deg')),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#c48a5e"/>` + Array.from({ length: 5 }, (_, i) => `<path d="M0 ${f(G + 10 + i * 18)} H${W}" stroke="#a8704a" stroke-width="1.5"/>`).join('')
        + `<ellipse cx="${f(W * 0.6)}" cy="${f(G + 46)}" rx="${f(W * 0.36)}" ry="22" fill="#ff9ab5"/><ellipse cx="${f(W * 0.6)}" cy="${f(G + 46)}" rx="${f(W * 0.28)}" ry="15" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="4 4"/>` + T(W * 0.46, G + 22, bed, 0.95),
      front: risers(r, 10, W, G * 0.3, G, () => dot(0, 0, 1.3, '#fff3c4'), 7, 11, `--dy:-${f(G * 0.4)}px;--o:.7`),
    };
  },
  parco(W, H, G, r) {
    const bench = '<rect x="-34" y="-20" width="68" height="6" rx="2" fill="#a0603a"/><rect x="-34" y="-32" width="68" height="6" rx="2" fill="#a0603a"/><path d="M-28 -14 v14 M28 -14 v14" stroke="#3b3346" stroke-width="3"/>';
    const squirrel = '<path d="M10 0 C24 -2 26 -24 14 -28 C8 -20 16 -12 6 -6Z" fill="#c0703a"/><ellipse cx="0" cy="-6" rx="7" ry="8" fill="#d0803a"/><circle cx="-2" cy="-16" r="5" fill="#d0803a"/><circle cx="-4" cy="-17" r="1" fill="#1d1d2b"/><path d="M-3 -21 l1 -4 l2 3Z" fill="#c0703a"/>';
    return {
      sky: skyRect(W, H, 'cpS', ['#79c6ff', '#c2e9ff', '#f2fbff']) + T(W * 0.85, G * 0.14, `<circle r="${f(W * 0.07)}" fill="#ffe680"/>`) + [0.14, 0.32].map((y, i) => T(-50, G * y, an('a-drift', 80 + i * 30, -i * 40, cloud('#fff', 0.95), `--dx:${W + 100}px`))).join(''),
      far: hills(W, H, G - 30, 12, 3, '#b8e89c', 1) + [0.3, 0.5, 0.7].map((x, i) => T(W * x, G - 26, roundTree('#8a5a3a', ['#6fbf56', '#5fae4a', '#7cc85f'][i]), 0.7)).join(''),
      mid: T(W * 0.12, G - 6, roundTree('#7a4a2a', '#4f9a3a', '#a6e38a'), 1.7) + T(W * 0.6, G + 6, bench, 1.3) + T(W * 0.72, G - 36, an('a-float', 1.2, 0, squirrel, '--a:-2px')) + `<path d="M${f(W * 0.3)} ${f(H)} Q${f(W * 0.42)} ${f(G)} ${f(W * 0.5)} ${f(G - 10)} L${f(W * 0.56)} ${f(G - 10)} Q${f(W * 0.56)} ${f(G)} ${f(W * 0.72)} ${f(H)}Z" fill="#e8d8a8"/>`,
      ground: groundTop(W, H, G - 4, '#86cf63', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#76c055"/>` + `<path d="M${f(W * 0.36)} ${f(H)} Q${f(W * 0.46)} ${f(G + 30)} ${f(W * 0.52)} ${f(G + 6)} L${f(W * 0.6)} ${f(G + 6)} Q${f(W * 0.62)} ${f(G + 30)} ${f(W * 0.8)} ${f(H)}Z" fill="#ecdcb0"/>`,
      front: [0.06, 0.24, 0.86, 0.96].map((x, i) => T(W * x, G + 30 + (i % 2) * 10, an('a-sway', 2.2 + i * 0.3, -i, flower(['#fff', '#ff6b8a', '#ffd84d', '#c59dff'][i], '#ffc23d'), '--a:6deg'), 1.1)).join('')
        + [[0.3, 0.5, '#ff9ad5', 7], [0.8, 0.36, '#ffd84d', 9]].map(([x, y, c, d], i) => T(W * x, G * y, an('a-wander', d, -i * 2.5, an('a-float', 1.4, -i * 0.4, butterfly(c), '--a:-5px'), `--wx:${f(W * 0.12 * (i % 2 ? -1 : 1))}px`))).join(''),
    };
  },
  panetteria(W, H, G, r) {
    const top = G * 0.06, aw = G * 0.44;
    const scal = Array.from({ length: 10 }, (_, i) => `<path d="M${f(W * 0.06 + i * W * 0.088)} ${f(aw)} q${f(W * 0.044)} 14 ${f(W * 0.088)} 0Z" fill="${i % 2 ? '#fff' : '#e8504a'}"/>`).join('');
    return {
      sky: skyRect(W, H, 'cpS', ['#ffd9a8', '#ffeccc', '#fff8ec']),
      far: `<rect x="${f(W * 0.04)}" y="${f(top)}" width="${f(W * 0.92)}" height="${f(G)}" fill="#f3e2c8"/>` + [0.2, 0.5, 0.8].map(x => `<rect x="${f(W * x - 18)}" y="${f(top + 18)}" width="36" height="42" rx="3" fill="#8fc8e8" stroke="#fff" stroke-width="4"/><rect x="${f(W * x - 22)}" y="${f(top + 60)}" width="44" height="8" rx="2" fill="#c0703a"/>` + T(W * x - 10, top + 60, `<g fill="#ff6b8b"><circle r="4"/><circle cx="10" r="4"/><circle cx="20" r="4"/></g>`)).join('')
        + `<rect x="${f(W * 0.2)}" y="${f(aw - 46)}" width="${f(W * 0.6)}" height="26" rx="5" fill="#6b3a1c"/><text x="${f(W / 2)}" y="${f(aw - 27)}" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="17" fill="#ffe7a0" letter-spacing="2">PANETTERIA</text>`,
      mid: `<path d="M${f(W * 0.06)} ${f(aw - 18)} H${f(W * 0.94)} L${f(W * 0.94)} ${f(aw)} H${f(W * 0.06)}Z" fill="#e8504a"/>` + Array.from({ length: 5 }, (_, i) => `<rect x="${f(W * 0.06 + i * W * 0.176 + W * 0.088)}" y="${f(aw - 18)}" width="${f(W * 0.088)}" height="18" fill="#fff"/>`).join('') + scal
        + `<rect x="${f(W * 0.1)}" y="${f(aw + 22)}" width="${f(W * 0.56)}" height="${f(G - aw - 30)}" rx="4" fill="#ffe8c0" stroke="#8a5a3a" stroke-width="5"/>`
        + T(W * 0.24, G - 30, loaf(1.3)) + T(W * 0.44, G - 34, loaf(1.1)) + T(W * 0.34, G - 60, `<rect x="-30" y="-5" width="60" height="10" rx="5" fill="#e0a55a" transform="rotate(-8)"/>`) + T(W * 0.56, G - 56, cookie(1.2))
        + `<rect x="${f(W * 0.72)}" y="${f(aw + 22)}" width="${f(W * 0.18)}" height="${f(G - aw - 22)}" rx="3" fill="#8a5a3a"/><circle cx="${f(W * 0.86)}" cy="${f(G - 40)}" r="3" fill="#ffd34d"/>` + T(W * 0.81, aw + 18, an('a-swing', 1.2, 0, '<path d="M0 0 v6" stroke="#6b4a2a"/><path d="M-6 14 Q0 2 6 14Z" fill="#ffd34d"/>', '--a:14deg')),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#d8c8b0"/>` + Array.from({ length: 16 }, (_, i) => `<rect x="${f((i % 8) * W / 8 + (Math.floor(i / 8) % 2) * W / 16)}" y="${f(G + 10 + Math.floor(i / 8) * 24)}" width="${f(W / 8 - 4)}" height="20" rx="4" fill="#cbb89c"/>`).join(''),
      front: risers(r, 8, W * 0.5, G * 0.5, G - 40, () => '<path d="M0 0 q-5 -6 0 -12 q5 -6 0 -12" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>', 4, 6, `--dy:-${f(G * 0.35)}px;--o:.7`).replace(/translate\((\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.12)} `)
        + [0.3, 0.62].map((x, i) => T(W * x, G + 30, an('a-float', 0.5 + i * 0.1, -i * 0.2, '<ellipse rx="7" ry="5" fill="#a0704a"/><circle cx="6" cy="-4" r="4" fill="#a0704a"/><path d="M10 -4 l3 1 l-3 1Z" fill="#ffb347"/><circle cx="7" cy="-5" r=".9" fill="#1d1d2b"/>', '--a:-5px'))).join(''),
    };
  },
  lago(W, H, G, r) {
    const wy = G * 0.56;
    return {
      sky: skyRect(W, H, 'cpS', ['#8fd2ff', '#d0efff', '#fff9e6']) + T(W * 0.3, G * 0.16, `<circle r="${f(W * 0.07)}" fill="#ffe680"/>`) + T(-50, G * 0.2, an('a-drift', 90, -30, cloud('#fff', 0.9), `--dx:${W + 100}px`)),
      far: `<path d="M-10 ${f(wy)} L${f(W * 0.2)} ${f(wy - 60)} L${f(W * 0.4)} ${f(wy - 24)} L${f(W * 0.66)} ${f(wy - 76)} L${f(W * 0.9)} ${f(wy - 30)} L${f(W + 10)} ${f(wy - 40)} V${f(wy)}Z" fill="#7aa6c8"/><path d="M${f(W * 0.66 - 14)} ${f(wy - 58)} L${f(W * 0.66)} ${f(wy - 76)} L${f(W * 0.66 + 14)} ${f(wy - 58)}Z" fill="#fff"/>`
        + Array.from({ length: 9 }, (_, i) => T(W * (i / 8), wy, pine('#3f8a5a'), 0.4 + r() * 0.15)).join(''),
      mid: `<rect y="${f(wy)}" width="${W}" height="${f(H)}" fill="#4fa8d8"/>` + Array.from({ length: 4 }, (_, i) => an('a-wave', 2.4 + i * 0.4, -i, `<path d="M${f(W * 0.3 - 20 + i * 4)} ${f(wy + 10 + i * 8)} h${f(40 - i * 8)}" stroke="#fff6c0" stroke-width="2.4" stroke-linecap="round" opacity="${f(0.85 - i * 0.15, 2)}"/>`, '--a:6px')).join('')
        + [[0.2, 30, 22], [0.62, 50, 30]].map(([x, y, d], i) => T(W * x, wy + y, an('a-drift', d, -i * 8, an('a-float', 1.6, -i, duck(i ? '#fff' : '#ffd34d'), '--a:-2px'), `--dx:${f(W * 0.3)}px`))).join('')
        + [0.4, 0.78].map((x, i) => T(W * x, wy + 66 + i * 10, an('a-ring', 3.2, -i * 1.5, '<ellipse rx="18" ry="4" fill="none" stroke="#dff4ff" stroke-width="1.2"/>'))).join(''),
      ground: groundTop(W, H, G + 20, '#a8d07a', 6) + `<rect y="${f(G + 28)}" width="${W}" height="${f(H)}" fill="#96c46a"/>` + T(W * 0.5, G + 8, an('a-float', 3, 0, lotus('#ffd1e6', '#ff9ac6'), '--a:-2px'), 1.2) + T(W * 0.3, G + 2, '<ellipse rx="14" ry="4" fill="#3f8a52"/>'),
      front: [0.03, 0.14, 0.88, 0.98].map((x, i) => T(W * x, G + 34, an('a-sway', 3 + i * 0.3, -i, reeds('#4f7a3a', 56 + i * 4), '--a:3deg'))).join('')
        + T(W * 0.7, G * 0.7, an('a-wander', 6, 0, '<g class="a-flap" style="--d:.08s;--dl:0s"><ellipse cx="-5" rx="6" ry="2" fill="#bfe8ff" opacity=".8"/><ellipse cx="5" rx="6" ry="2" fill="#bfe8ff" opacity=".8"/></g><path d="M0 -1 v10" stroke="#2f8a7a" stroke-width="2"/>', '--wx:-40px')),
    };
  },
  collina(W, H, G, r) {
    const town = Array.from({ length: 9 }, (_, i) => { const x = W * (0.04 + i * 0.11), w = 18 + (i % 3) * 6, h = 16 + ((i * 7) % 5) * 5, y = G * 0.74;
      return `<rect x="${f(x)}" y="${f(y - h)}" width="${w}" height="${f(h)}" fill="#5a3a6a"/><path d="M${f(x - 2)} ${f(y - h)} L${f(x + w / 2)} ${f(y - h - 9)} L${f(x + w + 2)} ${f(y - h)}Z" fill="#4a2e5a"/>` + an('a-tw', 1.6 + (i % 4) * 0.6, -i * 0.4, `<rect x="${f(x + 4)}" y="${f(y - h + 5)}" width="4" height="4" fill="#ffd98a"/><rect x="${f(x + w - 8)}" y="${f(y - h + 5)}" width="4" height="4" fill="#ffd98a"/>`, '--lo:.4'); }).join('');
    return {
      sky: skyRect(W, H, 'cpS', ['#3d2a6e', '#b84f78', '#ff9a5a', '#ffd890']) + `<defs>${radial('cpSun', '#fff0a8', 0.9)}</defs>` + T(W * 0.7, G * 0.6, an('a-pulse', 4, 0, `<circle r="${f(W * 0.3)}" fill="url(#cpSun)"/>`, '--lo:.6;--s:1.08') + `<circle r="${f(W * 0.12)}" fill="#ffe27a"/>`)
        + Array.from({ length: 3 }, (_, i) => T(-20, G * (0.18 + i * 0.08), an('a-drift', 20 + i * 4, -i * 6, an('a-float', 0.5, -i * 0.2, birdD('#4a2440'), '--a:-3px'), `--dx:${W + 40}px`))).join(''),
      far: `<rect y="${f(G * 0.74)}" width="${W}" height="${f(H)}" fill="#7a4a72"/>` + town,
      mid: `<path d="M-10 ${f(H)} L-10 ${f(G * 0.66)} Q${f(W * 0.3)} ${f(G * 0.5)} ${f(W * 0.6)} ${f(G * 0.86)} T${f(W + 10)} ${f(G)} V${f(H)}Z" fill="#5a3a6a"/>` + T(W * 0.18, G * 0.6, roundTree('#2e1a3a', '#3a2248'), 1.2) + T(W * 0.18 + 10, G * 0.6 - 26, an('a-swing', 2.6, 0, '<path d="M0 0 v30 M12 0 v30" stroke="#2e1a3a" stroke-width="1.2"/><rect x="-2" y="30" width="16" height="3" fill="#2e1a3a"/>', '--a:10deg')),
      ground: groundTop(W, H, G + 6, '#4f3a6a', 10) + `<rect y="${f(G + 14)}" width="${W}" height="${f(H)}" fill="#46325e"/>` + `<path d="M${f(W * 0.4)} ${f(H)} Q${f(W * 0.5)} ${f(G + 40)} ${f(W * 0.62)} ${f(G + 4)}" stroke="#7a5a8a" stroke-width="14" fill="none" stroke-linecap="round"/>`,
      front: [0.3, 0.55, 0.8].map((y, i) => T(-60, G * y, an('a-drift', 6 + i * 2, -i * 2, '<path d="M0 0 q20 -8 40 0 t40 0" stroke="#ffe0d0" stroke-opacity=".6" stroke-width="1.6" fill="none" stroke-linecap="round"/>', `--dx:${W + 120}px`))).join('')
        + risers(r, 8, W, G * 0.8, G + 30, () => '<path d="M0 0 v-5 M-3 -6 l3 1 l3 -1" stroke="#fff" stroke-width="1" fill="none"/>', 6, 10, `--dy:-${f(G * 0.5)}px;--sx:40px;--o:.8`)
        + [0.05, 0.94].map((x, i) => T(W * x, G + 34, an('a-sway', 1.6 + i * 0.3, -i, tuft('#3a2a4a'), '--a:8deg'), 1.4)).join(''),
    };
  },
  mercato(W, H, G, r) {
    const stall = (a, b) => `<rect x="-36" y="-36" width="72" height="36" fill="#c0905a"/><path d="M-40 -80 H40 L44 -64 H-44Z" fill="${a}"/>` + [0, 2, 4, 6].map(i => `<path d="M${-40 + i * 11.4} -80 h11.4 l1 16 h-11.4Z" fill="${b}"/>`).join('')
      + `<path d="M-44 -64 ${Array.from({ length: 8 }, (_, i) => `q5.5 8 11 0`).join(' ')}" fill="${a}"/><path d="M-38 -64 v28 M38 -64 v28" stroke="#8a5a3a" stroke-width="3"/>`
      + [-24, -4, 16].map((x, i) => `<path d="M${x - 8} -36 l2 -12 h12 l2 12Z" fill="#8fb0c8"/>` + `<g fill="${['#ff6b8b', '#ffd34d', '#c59dff'][i]}"><circle cx="${x - 3}" cy="-52" r="5"/><circle cx="${x + 4}" cy="-54" r="5"/><circle cx="${x}" cy="-59" r="5"/></g>`).join('');
    const cols = ['#ff6b8b', '#ffd34d', '#8fd3ff', '#9dffb0', '#c59dff'];
    return {
      sky: skyRect(W, H, 'cpS', ['#bfe6ff', '#e6f6ff', '#fffaf0']),
      far: Array.from({ length: 5 }, (_, i) => `<rect x="${f(i * W / 5)}" y="${f(G * (0.12 + (i % 2) * 0.08))}" width="${f(W / 5 + 1)}" height="${f(G)}" fill="${['#ffd6c2', '#fff0c2', '#d6ecff', '#ffe0ec', '#e6ffd6'][i]}"/>` + `<rect x="${f(i * W / 5 + 14)}" y="${f(G * 0.3)}" width="16" height="22" fill="#8fc8e8"/><rect x="${f(i * W / 5 + 34)}" y="${f(G * 0.3)}" width="16" height="22" fill="#8fc8e8"/>`).join('')
        + `<path d="M-5 ${f(G * 0.1)} Q${f(W / 2)} ${f(G * 0.3)} ${f(W + 5)} ${f(G * 0.1)}" stroke="#fff" stroke-width="1.2" fill="none"/>` + Array.from({ length: 11 }, (_, i) => { const t = (i + 0.5) / 11; return T(-5 + t * (W + 10), G * 0.1 + 0.4 * G * t * (1 - t), an('a-swing', 2 + (i % 3) * 0.4, -i * 0.3, `<path d="M-6 0 H6 L0 12Z" fill="${cols[i % 5]}"/>`, '--a:7deg')); }).join(''),
      mid: T(W * 0.18, G - 4, stall('#ff8fb0', '#fff'), 1) + T(W * 0.82, G - 4, stall('#9dd6a0', '#fff'), 1) + T(W * 0.5, G - 30, stall('#ffd34d', '#fff'), 0.7),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#d8cfc0"/>` + Array.from({ length: 24 }, () => `<ellipse cx="${f(r() * W)}" cy="${f(G + 6 + r() * 60)}" rx="7" ry="3" fill="#c8bca8"/>`).join(''),
      front: fallers(r, 18, W, -10, (i) => `<ellipse rx="3.4" ry="2" fill="${cols[i % 5]}"/>`, 6, 11, G + 120) + T(W * 0.5, G * 0.5, an('a-wander', 8, 0, an('a-float', 1.4, 0, butterfly('#ff9ad5'), '--a:-5px'), '--wx:30px')),
    };
  },
  orto(W, H, G, r) {
    const wx = W * 0.12, wy = G * 0.08, ww = W * 0.76, wh = G * 0.6, sill = G - 6;
    const pot = (plant) => `<path d="M-20 -26 H20 L16 0 H-16Z" fill="#d0703a"/><rect x="-23" y="-30" width="46" height="7" rx="2" fill="#e08a4a"/>` + T(0, -28, plant);
    const sprout = (c) => an('a-sway', 2.4, 0, `<path d="M0 0 V-26" stroke="#4f9a3a" stroke-width="3"/><path d="M0 -14 C-14 -18 -18 -30 -12 -34 C-4 -28 0 -22 0 -14Z M0 -20 C12 -28 20 -28 22 -22 C14 -16 6 -16 0 -20Z" fill="${c}"/>`, '--a:5deg');
    const tomato = an('a-sway', 3, -1, '<path d="M0 0 V-50" stroke="#4f9a3a" stroke-width="3"/><path d="M0 -20 C-16 -24 -20 -36 -14 -40 C-6 -34 0 -28 0 -20Z M0 -34 C14 -42 22 -42 24 -36 C16 -30 8 -30 0 -34Z" fill="#5fae4a"/><circle cx="-10" cy="-28" r="6" fill="#ff5a4a"/><circle cx="12" cy="-24" r="5.5" fill="#ff5a4a"/><circle cx="4" cy="-48" r="5" fill="#ff8a4a"/>', '--a:3deg');
    const can = '<path d="M-22 -10 h34 v26 h-34Z" fill="#6ac0e0"/><path d="M12 -6 L40 -26 l4 4 L16 6Z" fill="#6ac0e0"/><ellipse cx="42" cy="-24" rx="6" ry="3" fill="#4fa0c8" transform="rotate(-36 42 -24)"/><path d="M-22 -4 q-12 4 0 16" stroke="#4fa0c8" stroke-width="4" fill="none"/>';
    return {
      sky: skyRect(W, H, 'cpS', ['#8fd2ff', '#d6f0ff', '#fffbe6']) + T(wx + ww * 0.75, wy + wh * 0.25, `<circle r="${f(W * 0.07)}" fill="#ffe680"/>`) + T(-50, wy + wh * 0.4, an('a-drift', 70, -20, cloud('#fff', 0.9), `--dx:${W + 100}px`)),
      far: `<path d="M0 0 H${W} V${f(H)} H0Z M${f(wx)} ${f(wy)} V${f(wy + wh)} H${f(wx + ww)} V${f(wy)}Z" fill="#fbe9d6" fill-rule="evenodd"/><rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" fill="none" stroke="#fff" stroke-width="7"/><path d="M${f(wx + ww / 2)} ${f(wy)} v${f(wh)}" stroke="#fff" stroke-width="5"/>`,
      mid: `<rect x="-10" y="${f(sill)}" width="${f(W + 20)}" height="12" rx="3" fill="#c48a5e"/>` + T(W * 0.86, G * 0.38, an('a-swing', 3, 0, can, '--a:5deg')),
      ground: `<rect y="${f(sill + 12)}" width="${W}" height="${f(H)}" fill="#f3dcc2"/>`,
      front: T(W * 0.16, sill, pot(sprout('#6fbf4a'))) + T(W * 0.4, sill, pot(tomato)) + T(W * 0.64, sill, pot(sprout('#8fd06a'))) + T(W * 0.86, sill, pot(an('a-sway', 2.6, -1, '<path d="M0 0 V-16" stroke="#4f9a3a" stroke-width="3"/><circle cx="-6" cy="-14" r="5" fill="#ff4d6a"/><circle cx="6" cy="-16" r="4.5" fill="#ff4d6a"/><path d="M-10 -18 l4 -4 l4 4 M2 -20 l4 -4 l4 4" stroke="#4f9a3a" stroke-width="2" fill="none"/>', '--a:4deg')), 0.85)
        + drops(r, 10, W * 0.16, G * 0.4, G * 0.5, () => dropD, 1, 1.6, -8).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.66)} `)
        + T(W * 0.3, G * 0.45, an('a-wander', 7, 0, an('a-float', 1.4, 0, butterfly('#ffd84d'), '--a:-5px'), '--wx:30px')),
    };
  },
  cucina(W, H, G, r) {
    const counter = G - 30;
    const pot = '<path d="M-30 -36 H30 V-4 Q30 0 26 0 H-26 Q-30 0 -30 -4Z" fill="#e8504a"/><rect x="-34" y="-40" width="68" height="6" rx="3" fill="#c03a3a"/><path d="M-34 -28 h-8 M34 -28 h8" stroke="#c03a3a" stroke-width="5" stroke-linecap="round"/>';
    const tools = ['<path d="M0 0 v40" stroke="#8a8aa0" stroke-width="3"/><ellipse cy="46" rx="8" ry="6" fill="#a8a8bc"/>', '<path d="M0 0 v34" stroke="#a0603a" stroke-width="4"/><rect x="-7" y="34" width="14" height="18" rx="3" fill="#a0603a"/>', '<path d="M0 0 v30" stroke="#8a8aa0" stroke-width="3"/><path d="M-6 30 h12 v20 h-12Z" fill="none" stroke="#a8a8bc" stroke-width="2"/>'];
    return {
      sky: skyRect(W, H, 'cpS', ['#fff4e6', '#ffe6cc', '#ffd9b8']) + Array.from({ length: 9 }, (_, i) => `<path d="M${f(i * W / 8)} 0 v${f(counter)} M0 ${f(i * counter / 8)} h${W}" stroke="#e8c8a8" stroke-width="1"/>`).join(''),
      far: `<rect x="${f(W * 0.08)}" y="${f(G * 0.14)}" width="${f(W * 0.84)}" height="6" rx="2" fill="#a0603a"/>` + [0.16, 0.3, 0.44].map((x, i) => `<rect x="${f(W * x - 10)}" y="${f(G * 0.14 - 28)}" width="20" height="28" rx="5" fill="${['#ffd34d', '#ff8fb0', '#9dd6a0'][i]}" opacity=".85"/><rect x="${f(W * x - 11)}" y="${f(G * 0.14 - 32)}" width="22" height="6" rx="2" fill="#c0905a"/>`).join('')
        + `<path d="M${f(W * 0.58)} ${f(G * 0.24)} H${f(W * 0.9)}" stroke="#8a8aa0" stroke-width="3"/>` + tools.map((t, i) => T(W * (0.64 + i * 0.1), G * 0.24, an('a-swing', 2 + i * 0.4, -i, t, '--a:5deg'))).join(''),
      mid: `<rect x="${f(W * 0.3)}" y="${f(counter)}" width="${f(W * 0.4)}" height="${f(G - counter + 60)}" fill="#e8e8f0"/>` + an('a-glow', 1.4, 0, `<rect x="${f(W * 0.35)}" y="${f(counter + 26)}" width="${f(W * 0.3)}" height="40" rx="4" fill="#ff9a4a"/>`, '--lo:.5;--hi:1')
        + [0.36, 0.44, 0.56, 0.64].map(x => `<circle cx="${f(W * x)}" cy="${f(counter + 12)}" r="4" fill="#3d4a66"/>`).join('') + T(W * 0.5, counter, pot),
      ground: `<rect y="${f(counter)}" width="${f(W * 0.3)}" height="${f(H)}" fill="#c99a6a"/><rect x="${f(W * 0.7)}" y="${f(counter)}" width="${f(W * 0.3)}" height="${f(H)}" fill="#c99a6a"/><rect y="${f(counter)}" width="${W}" height="6" fill="#e0b88a"/>`
        + T(W * 0.15, counter, `<rect x="-34" y="-4" width="68" height="4" rx="2" fill="#8a8aa0"/>${[-22, 0, 22].map(x => T(x, -9, cookie(1))).join('')}`) + T(W * 0.86, counter, '<ellipse cx="-8" cy="-9" rx="7" ry="9" fill="#fff6ea"/><ellipse cx="8" cy="-8" rx="6.5" ry="8" fill="#f3dcc2"/>'),
      front: risers(r, 8, W * 0.2, counter - 50, counter - 40, () => '<circle r="9" fill="#fff" opacity=".55"/>', 3, 5, `--dy:-${f(G * 0.4)}px;--sx:10px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.4)} `)
        + risers(r, 10, W, counter - 20, G, () => dot(0, 0, 1.3, '#fff'), 6, 9, `--dy:-${f(G * 0.4)}px;--o:.8`),
    };
  },
  notte(W, H, G, r) {
    const cons = [[0.46, 0.3], [0.56, 0.22], [0.66, 0.32], [0.76, 0.24], [0.86, 0.34]].map(([x, y]) => [W * x, G * y]);
    const shoot = (x, y, d, dl) => T(x, y, an('a-shoot', d, dl, '<path d="M0 0 L40 -22" stroke="url(#cpTail)" stroke-width="2.2" stroke-linecap="round"/><circle r="2.4" fill="#fff"/>', `--dx:-${f(W * 0.5)}px;--dy:${f(W * 0.28)}px`));
    return {
      sky: skyRect(W, H, 'cpS', ['#050a26', '#101c4e', '#23306e']) + `<defs>${grad('cpTail', ['#ffffff', 'rgba(255,255,255,0)'], 1, -0.5)}${radial('cpMoon', '#fff6e0', 0.6)}</defs>` + starfield(r, 50, W, G * 0.9),
      far: an('a-glow', 3, 0, `<path d="M${cons.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')}" stroke="#bcc6ff" stroke-width="1" fill="none"/>`, '--lo:.2;--hi:.6') + cons.map(([x, y], i) => twinkle(x, y, 3.4, '#fff', 1.4 + i * 0.3, -i * 0.4, 0.5)).join('')
        + T(W * 0.24, G * 0.3, `<circle r="${f(W * 0.2)}" fill="url(#cpMoon)"/><circle r="${f(W * 0.09)}" fill="#fff6e0"/><circle cx="${f(-W * 0.025)}" cy="${f(W * 0.02)}" r="${f(W * 0.016)}" fill="#e8dcc0"/><circle cx="${f(W * 0.03)}" cy="${f(-W * 0.02)}" r="${f(W * 0.012)}" fill="#e8dcc0"/>`) + shoot(W * 0.9, G * 0.08, 6, -1) + shoot(W * 0.5, G * 0.4, 8, -5),
      mid: `<path d="M-10 ${f(G * 0.8)} L${f(W * 0.2)} ${f(G * 0.6)} L${f(W * 0.4)} ${f(G * 0.74)} L${f(W * 0.66)} ${f(G * 0.56)} L${f(W + 10)} ${f(G * 0.76)} V${f(G)} H-10Z" fill="#1c2a62"/>` + Array.from({ length: 10 }, (_, i) => an('a-tw', 1.4 + (i % 4) * 0.5, -i * 0.3, dot(W * (0.06 + i * 0.1), G * (0.86 + (i % 3) * 0.03), 1.6, '#ffd98a'), '--lo:.3')).join(''),
      ground: groundTop(W, H, G - 2, '#22356a', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#1d2e5e"/>` + T(W * 0.86, G - 2, roundTree('#0e1638', '#13204a', '#2a3a78'), 1.6),
      front: firefly(r, 10, W, G * 0.5, G + 40),
    };
  },
};
export const PLACE_ART = Object.fromEntries(CL.PLACES.map(p => [p.id, { icon: ICON[p.id] || ICON.casa, draw: PLACE_DRAW[p.id] || PLACE_DRAW.casa,
  bg: { casa: ['#f7d9c2', '#eab89a'], parco: ['#79c6ff', '#c2e9ff'], panetteria: ['#ffd9a8', '#fff8ec'], lago: ['#8fd2ff', '#d0efff'], collina: ['#b84f78', '#ff9a5a', '#ffd890'], mercato: ['#bfe6ff', '#fffaf0'], orto: ['#d6f0ff', '#fbe9d6'], cucina: ['#fff4e6', '#ffd9b8'], notte: ['#050a26', '#23306e'] }[p.id] || ['#fff', '#eee'],
  gr: { casa: '#c48a5e', parco: '#86cf63', panetteria: '#d8c8b0', lago: '#a8d07a', collina: '#4f3a6a', mercato: '#d8cfc0', orto: '#c48a5e', cucina: '#c99a6a', notte: '#0f1a3a' }[p.id] || '#ccc' }]));

// ---------- i momenti ----------
// P(x, yPiedi, larghezza) = il vostro cucciolo dentro la scena (stringa vuota se non c'è).
const ICON_M = {
  nascita: `<g transform="translate(50 54)">${rays(46, 12, '#ffe680', 0.45)}</g><ellipse cx="50" cy="60" rx="24" ry="30" fill="#fff4dc"/><path d="M28 52 L36 46 L42 54 L50 44 L58 54 L64 46 L72 52" stroke="#c9963a" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="50" cy="48" r="5" fill="#fff" opacity=".9"/>`,
  'prima-ricetta': `<path d="M18 50 H82 Q80 84 50 86 Q20 84 18 50Z" fill="#8fd3ff"/><ellipse cx="50" cy="50" rx="32" ry="8" fill="#fff4dc"/><path d="M58 48 L74 16" stroke="#a8a8bc" stroke-width="4" stroke-linecap="round"/><g transform="translate(76 78)">${cookie(1.3)}</g>`,
  'cucinato-insieme': `<g transform="translate(36 74) rotate(-24)">${spoon('#c0905a')}</g><g transform="translate(64 74) rotate(24)">${spoon('#e0b070')}</g><g transform="translate(50 26) scale(2.4)">${heart('#ff4d7a')}</g>`,
  'prima-foto': '<rect x="14" y="34" width="72" height="48" rx="8" fill="#3d4a66"/><rect x="30" y="26" width="22" height="10" rx="3" fill="#3d4a66"/><circle cx="50" cy="58" r="17" fill="#8fd3ff" stroke="#fff" stroke-width="4"/><circle cx="45" cy="53" r="4" fill="#fff" opacity=".8"/><rect x="68" y="40" width="12" height="7" rx="2" fill="#ffe680"/><path d="M80 22 l4 -10 M88 30 l10 -4 M86 18 l8 -8" stroke="#ffe680" stroke-width="3" stroke-linecap="round"/>',
  'orto-insieme': '<path d="M18 46 h38 v30 h-38Z" fill="#6ac0e0"/><path d="M54 50 L80 32 l4 4 L58 62Z" fill="#6ac0e0"/><path d="M18 52 q-12 6 0 18" stroke="#4fa0c8" stroke-width="5" fill="none"/><path d="M70 92 V76 M70 80 C60 76 58 68 62 66 C68 70 70 74 70 80Z M70 78 C78 72 84 72 86 76 C80 80 74 80 70 78Z" stroke="#4f9a3a" stroke-width="3" fill="#6fbf4a"/>'
    + `<g transform="translate(34 24) scale(1.6)">${heart('#ff4d7a')}</g><g transform="translate(52 16) scale(1.2)">${heart('#ff9ac6')}</g>`,
  sfilata: '<path d="M30 100 L44 40 H56 L70 100Z" fill="#ff6b8b"/><path d="M30 0 L44 40 H56 L70 0" fill="#fff6c0" opacity=".35"/><g fill="#ffe680">' + `<path transform="translate(50 30)" d="${starPath(10)}"/></g><g fill="#2b1838"><circle cx="14" cy="92" r="9"/><circle cx="86" cy="92" r="9"/></g>`,
  incontro: '<path d="M10 92 C10 62 20 52 32 52 C44 52 50 62 50 92Z" fill="#4a2f45"/><path d="M18 58 l-2 -14 l10 8Z M42 58 l2 -14 l-10 8Z" fill="#4a2f45"/><path d="M52 92 C52 64 60 54 70 54 C82 54 90 64 90 92Z" fill="#6a4a65"/><circle cx="60" cy="54" r="7" fill="#6a4a65"/><circle cx="82" cy="54" r="7" fill="#6a4a65"/>' + `<g transform="translate(50 30) scale(2.6)">${heart('#ff4d7a')}</g>`,
  matrimonio: '<circle cx="40" cy="58" r="20" fill="none" stroke="#ffc23d" stroke-width="7"/><circle cx="60" cy="58" r="20" fill="none" stroke="#ffe08a" stroke-width="7"/><path d="M60 32 l6 -8 h-12Z" fill="#bfefff" stroke="#fff"/>' + `<g fill="#ff9ac6"><circle cx="20" cy="22" r="4"/><circle cx="82" cy="20" r="3.5"/><circle cx="86" cy="86" r="3"/></g>`,
  regina: '<path d="M18 72 L14 32 L32 50 L50 24 L68 50 L86 32 L82 72Z" fill="#ffc23d" stroke="#c88a12" stroke-width="2.5" stroke-linejoin="round"/><rect x="18" y="70" width="64" height="12" rx="3" fill="#e0a52a"/><circle cx="50" cy="56" r="10" fill="#8a1a5a"/><text x="50" y="61.5" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="15" fill="#ffe08a">C</text><circle cx="14" cy="30" r="3.5" fill="#ff4d7a"/><circle cx="50" cy="22" r="3.5" fill="#8fd3ff"/><circle cx="86" cy="30" r="3.5" fill="#9dffb0"/>',

  // il calendario di coppia (tappa 23)
  conosciuti: '<rect x="18" y="56" width="64" height="6" rx="3" fill="#8a5a3c"/><path d="M26 62 v20 M74 62 v20" stroke="#6b3a2a" stroke-width="5"/><path d="M28 50 q0 -14 10 -14 q10 0 10 14Z" fill="#8a5cf6"/><path d="M52 50 q0 -14 10 -14 q10 0 10 14Z" fill="#ff6b8b"/><circle cx="38" cy="30" r="7" fill="#8a5cf6"/><circle cx="62" cy="30" r="7" fill="#ff6b8b"/>' + `<g transform="translate(50 16) scale(1.5)">${heart('#ff4d7a')}</g>`,
  anniversario: `<g transform="translate(50 52)">${rays(40, 12, '#ffe0ec', 0.8)}</g><g transform="translate(50 50) scale(4)">${heart('#ff4d7a')}</g><path d="M38 44 q4 -6 9 -4" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/><circle cx="20" cy="22" r="3" fill="#ffc23d"/><circle cx="82" cy="80" r="3.5" fill="#ffc23d"/>`,
  compleanno: '<rect x="22" y="56" width="56" height="28" rx="5" fill="#fff0f6"/><path d="M22 62 q7 8 14 0 t14 0 t14 0 t14 0 V56 H22Z" fill="#ff8fb8"/><rect x="32" y="38" width="36" height="18" rx="4" fill="#ffd1e6"/><path d="M41 38 v-12 M50 38 v-14 M59 38 v-12" stroke="#8fd3ff" stroke-width="3.5"/><path d="M41 22 c-3 -3 -2 -6 0 -8 c2 2 3 5 0 8Z M50 20 c-3 -3 -2 -6 0 -8 c2 2 3 5 0 8Z M59 22 c-3 -3 -2 -6 0 -8 c2 2 3 5 0 8Z" fill="#ffb347"/>',
  'in-viaggio': '<rect x="22" y="40" width="56" height="42" rx="7" fill="#ff8f3d"/><path d="M40 40 v-8 a4 4 0 0 1 4 -4 h12 a4 4 0 0 1 4 4 v8" stroke="#8a4a2a" stroke-width="4" fill="none"/><path d="M22 54 h56" stroke="#c96a2a" stroke-width="3"/><circle cx="34" cy="68" r="5" fill="#8fd3ff"/><rect x="52" y="62" width="16" height="10" rx="2" fill="#ffe680"/><path d="M70 14 l18 -6 -6 18 -4 -8Z" fill="#fff" stroke="#3d4a66" stroke-width="2" stroke-linejoin="round"/>',
  'giorno-nostro': '<rect x="20" y="24" width="60" height="60" rx="8" fill="#fff" stroke="#c59dff" stroke-width="3"/><path d="M20 38 a8 8 0 0 1 8 -14 h44 a8 8 0 0 1 8 14Z" fill="#c59dff"/><path d="M34 18 v12 M66 18 v12" stroke="#5b33b8" stroke-width="4" stroke-linecap="round"/>' + `<g transform="translate(50 60) scale(2)">${heart('#ff4d7a')}</g>` + '<ellipse cx="50" cy="60" rx="17" ry="14" fill="none" stroke="#ffc23d" stroke-width="2.5"/>',
};
const MOMENT_DRAW = {
  nascita(W, H, G, r, P) {
    const ex = W / 2, ey = G - 20;
    const egg = P ? `<path d="M${f(ex - 46)} ${f(ey - 40)} L${f(ex - 32)} ${f(ey - 52)} L${f(ex - 18)} ${f(ey - 40)} L${f(ex - 4)} ${f(ey - 54)} L${f(ex + 10)} ${f(ey - 40)} L${f(ex + 24)} ${f(ey - 52)} L${f(ex + 38)} ${f(ey - 40)} L${f(ex + 48)} ${f(ey - 46)} Q${f(ex + 54)} ${f(ey + 20)} ${f(ex)} ${f(ey + 22)} Q${f(ex - 54)} ${f(ey + 20)} ${f(ex - 46)} ${f(ey - 40)}Z" fill="#fff4dc"/><path d="M${f(ex - 30)} ${f(ey - 6)} q14 -10 28 0 t28 0" stroke="#ff8fb0" stroke-width="7" fill="none" stroke-linecap="round"/>`
      : `<ellipse cx="${f(ex)}" cy="${f(ey - 30)}" rx="52" ry="66" fill="#fff4dc"/><path d="M${f(ex - 34)} ${f(ey - 26)} q17 -12 34 0 t34 0" stroke="#ff8fb0" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="${f(ex - 18)}" cy="${f(ey + 2)}" r="8" fill="#8fd3ff"/><circle cx="${f(ex + 20)}" cy="${f(ey + 6)}" r="6" fill="#ffd34d"/><ellipse cx="${f(ex - 20)}" cy="${f(ey - 70)}" rx="11" ry="16" fill="#fff" opacity=".7"/>`
        + an('a-glow', 0.9, 0, `<path d="M${f(ex - 30)} ${f(ey - 60)} L${f(ex - 16)} ${f(ey - 72)} L${f(ex - 4)} ${f(ey - 58)} L${f(ex + 8)} ${f(ey - 76)} L${f(ex + 22)} ${f(ey - 62)} L${f(ex + 32)} ${f(ey - 70)}" stroke="#ffd34d" stroke-width="4" fill="none" stroke-linejoin="round"/>`, '--lo:.4;--hi:1')
        + `<path d="M${f(ex - 30)} ${f(ey - 60)} L${f(ex - 16)} ${f(ey - 72)} L${f(ex - 4)} ${f(ey - 58)} L${f(ex + 8)} ${f(ey - 76)} L${f(ex + 22)} ${f(ey - 62)} L${f(ex + 32)} ${f(ey - 70)}" stroke="#9a6a2a" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`;
    return {
      sky: skyRect(W, H, 'cmS', ['#2b1650', '#5b33b8', '#a77bff']) + `<defs>${radial('cmGl', '#ffe9a6', 0.8)}</defs>`,
      far: T(ex, ey - 40, an('a-spin', 30, 0, rays(W * 0.75, 16, '#ffe9a6', 0.22)) + an('a-pulse', 2, 0, `<circle r="${f(W * 0.36)}" fill="url(#cmGl)"/>`, '--lo:.6;--s:1.1')) + starfield(r, 14, W, G * 0.6, '#fff6d0'),
      mid: `<ellipse cx="${f(ex)}" cy="${f(G + 10)}" rx="${f(W * 0.36)}" ry="26" fill="#c9963a"/>` + Array.from({ length: 14 }, (_, i) => `<path d="M${f(ex - W * 0.34 + i * W * 0.05)} ${f(G + 2 + (i % 3) * 6)} q${f(12)} -8 ${f(26)} ${f(2)}" stroke="#e8c070" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join(''),
      ground: `<rect y="${f(G + 30)}" width="${W}" height="${f(H)}" fill="#3a1f6a"/>` + (P ? P(ex, ey - 30, 150) : '') + egg + (P ? T(ex + 58, ey - 96, an('a-float', 2.4, 0, `<path d="M-22 6 L-14 -2 L-6 6 L2 -4 L10 6 L18 -2 L24 6 Q20 -28 0 -28 Q-20 -28 -22 6Z" fill="#fff4dc" transform="rotate(24)"/>`, '--a:-6px')) : ''),
      front: risers(r, 14, W, G * 0.3, G, (i) => `<path d="${starPath(i % 2 ? 2.4 : 3.6)}" fill="${i % 3 ? '#ffe680' : '#fff'}"/>`, 4, 7, `--dy:-${f(G * 0.6)}px`),
    };
  },
  'prima-ricetta'(W, H, G, r) {
    const table = G - 20;
    const bowl = '<path d="M-56 0 H56 Q52 54 0 56 Q-52 54 -56 0Z" fill="#8fd3ff"/><path d="M-56 0 H56 Q52 54 0 56 Q-52 54 -56 0Z" fill="#000" opacity=".06"/><ellipse rx="56" ry="12" fill="#fff4dc"/><ellipse cx="-10" cy="-2" rx="20" ry="4" fill="#fff" opacity=".7"/><path d="M-50 14 Q0 30 50 14" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/>';
    const whisk = '<path d="M0 0 L0 -60" stroke="#a0603a" stroke-width="7" stroke-linecap="round"/><path d="M0 0 C-14 20 -6 34 0 36 C6 34 14 20 0 0 M0 0 C-6 20 -2 34 0 36 C2 34 6 20 0 0" stroke="#a8a8bc" stroke-width="2" fill="none"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#ffe9d6', '#ffd9bf', '#ffcaa8']) + `<rect x="${f(W * 0.08)}" y="${f(G * 0.1)}" width="${f(W * 0.32)}" height="${f(G * 0.32)}" rx="5" fill="#bfe6ff" stroke="#fff" stroke-width="6"/>` + T(W * 0.3, G * 0.2, '<circle r="10" fill="#ffe680"/>'),
      far: `<rect x="${f(W * 0.5)}" y="${f(G * 0.2)}" width="${f(W * 0.42)}" height="5" fill="#a0603a"/>` + [0.58, 0.7, 0.82].map((x, i) => `<rect x="${f(W * x - 10)}" y="${f(G * 0.2 - 26)}" width="20" height="26" rx="5" fill="${['#ffd34d', '#ff8fb0', '#9dd6a0'][i]}"/>`).join(''),
      mid: `<rect y="${f(table)}" width="${W}" height="${f(H)}" fill="#fff"/>` + Array.from({ length: 10 }, (_, i) => Array.from({ length: 6 }, (_, j) => (i + j) % 2 ? '' : `<rect x="${f(i * W / 10)}" y="${f(table + j * 22)}" width="${f(W / 10)}" height="22" fill="#ff8fa8" opacity=".55"/>`).join('')).join(''),
      ground: T(W * 0.18, table + 6, '<path d="M-26 0 L-20 -54 H20 L26 0Z" fill="#f3e6d0"/><path d="M-20 -54 L-14 -64 H14 L20 -54Z" fill="#e8d8b8"/><text x="0" y="-22" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="11" fill="#a0603a">FARINA</text>')
        + `<ellipse cx="${f(W * 0.3)}" cy="${f(table + 12)}" rx="30" ry="6" fill="#fff" opacity=".9"/>` + T(W * 0.52, table - 26, bowl) + T(W * 0.58, table - 30, an('a-sway', 1.2, 0, whisk, '--a:8deg'))
        + T(W * 0.84, table + 20, `<ellipse rx="40" ry="10" fill="#fff" stroke="#e0d0c0" stroke-width="2"/>${[[-18, -6], [0, -8], [18, -6], [-8, -16], [10, -16]].map(([x, y]) => T(x, y, cookie(1))).join('')}`)
        + T(W * 0.86, table - 30, '<ellipse cx="-8" rx="7" ry="9" fill="#fff6ea"/><ellipse cx="8" cy="1" rx="6.5" ry="8" fill="#f3dcc2"/>'),
      front: risers(r, 12, W, table - 40, table, () => '<circle r="5" fill="#fff" opacity=".7"/>', 3, 6, `--dy:-${f(G * 0.35)}px;--sx:20px`) + risers(r, 4, W * 0.3, table - 40, table - 30, () => heart('#ff6b8b', 0.9), 4, 6, `--dy:-${f(G * 0.4)}px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.38)} `),
    };
  },
  'cucinato-insieme'(W, H, G, r) {
    const cy = G - 10;
    const pot = '<path d="M-66 -60 H66 V-8 Q66 0 58 0 H-58 Q-66 0 -66 -8Z" fill="#e8504a"/><rect x="-72" y="-66" width="144" height="10" rx="5" fill="#c03a3a"/><path d="M-72 -46 h-14 M72 -46 h14" stroke="#c03a3a" stroke-width="8" stroke-linecap="round"/><ellipse cy="-62" rx="60" ry="8" fill="#ffd38a"/><path d="M-40 -30 q10 -8 20 0" stroke="#fff" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#ffd6c2', '#ffe9dc', '#fff4ec']) + Array.from({ length: 7 }, (_, i) => `<path d="M${f(i * W / 6)} 0 v${f(G)}" stroke="#ffc8b0" stroke-width="1"/>`).join(''),
      far: T(W * 0.5, G * 0.2, an('a-pulse', 2.4, 0, '<circle r="70" fill="#fff" opacity=".5"/>', '--lo:.5;--s:1.1')),
      mid: '',
      ground: `<rect y="${f(cy)}" width="${W}" height="${f(H)}" fill="#c99a6a"/><rect y="${f(cy)}" width="${W}" height="8" fill="#e0b88a"/><ellipse cx="${f(W / 2)}" cy="${f(cy + 4)}" rx="80" ry="8" fill="#3d4a66"/>` + T(W / 2, cy, pot)
        + T(W * 0.42, cy - 64, an('a-swing', 1.6, 0, T(0, 0, spoon('#c0905a'), 1.4, 148), '--a:7deg')) + T(W * 0.58, cy - 64, an('a-swing', 1.6, -0.8, T(0, 0, spoon('#e0b070'), 1.4, 212), '--a:7deg')),
      front: risers(r, 10, W * 0.5, cy - 90, cy - 70, (i) => heart(i % 2 ? '#ff6b8b' : '#ff9ac6', 1 + (i % 3) * 0.3), 4, 7, `--dy:-${f(G * 0.6)}px;--sx:16px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.25)} `)
        + risers(r, 6, W * 0.4, cy - 80, cy - 70, () => '<circle r="10" fill="#fff" opacity=".5"/>', 3, 5, `--dy:-${f(G * 0.4)}px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.3)} `),
    };
  },
  'prima-foto'(W, H, G, r, P) {
    const px = W / 2, py = G * 0.44;
    const photo = `<rect x="-78" y="-90" width="156" height="184" rx="4" fill="#fff"/><rect x="-66" y="-78" width="132" height="132" fill="url(#cmPh)"/>`
      + (P ? P(0, 50, 118) : `${T(-22, 30, '<path d="M-20 24 C-20 -4 -10 -14 0 -14 C10 -14 20 -4 20 24Z" fill="#8a5cf6"/><circle cy="-22" r="12" fill="#8a5cf6"/>')}${T(22, 30, '<path d="M-20 24 C-20 -4 -10 -14 0 -14 C10 -14 20 -4 20 24Z" fill="#ff6b8b"/><circle cy="-22" r="12" fill="#ff6b8b"/>')}${T(0, -30, heart('#ff4d7a', 2))}`)
      + '<text x="0" y="80" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="600" font-size="16" fill="#5b33b8">noi ♥</text>';
    const camera = '<rect x="-46" y="-30" width="92" height="60" rx="10" fill="#3d4a66"/><rect x="-30" y="-40" width="26" height="12" rx="3" fill="#3d4a66"/><circle r="22" fill="#2b3550" stroke="#fff" stroke-width="5"/><circle r="12" fill="#6ac8ff"/><circle cx="-5" cy="-5" r="4" fill="#fff" opacity=".8"/><rect x="24" y="-24" width="14" height="9" rx="2" fill="#ffe680"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#2a1a4a', '#4a2a7a', '#7a4aa8']) + `<defs>${grad('cmPh', ['#8fd3ff', '#ffd6e8'])}</defs>`,
      far: T(px, py, an('a-spin', 40, 0, rays(W * 0.7, 14, '#fff', 0.08))),
      mid: T(px, py, an('a-float', 3, 0, T(0, 0, photo, 1, -6), '--a:-8px')),
      ground: `<rect y="${f(G + 10)}" width="${W}" height="${f(H)}" fill="#5a3a2a"/><rect y="${f(G + 10)}" width="${W}" height="6" fill="#7a5a3a"/>` + T(W * 0.74, G + 4, camera, 0.9),
      front: T(W * 0.74 + 28, G - 18, an('a-glow', 1.4, 0, `${rays(60, 10, '#fff', 0.8)}<circle r="22" fill="#fff"/>`, '--lo:0;--hi:1')) + Array.from({ length: 8 }, () => twinkle(r() * W, r() * G, 3, '#ffe680', 1 + r() * 2, -r() * 2, 0.1)).join(''),
    };
  },
  'orto-insieme'(W, H, G, r) {
    const can = '<path d="M-36 -18 h56 v40 h-56Z" fill="#6ac0e0"/><path d="M20 -12 L64 -42 l6 6 L26 12Z" fill="#6ac0e0"/><ellipse cx="68" cy="-40" rx="9" ry="4" fill="#4fa0c8" transform="rotate(-36 68 -40)"/><path d="M-36 -8 q-18 6 0 24" stroke="#4fa0c8" stroke-width="6" fill="none"/><path d="M-30 -12 h20" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/>';
    const sprout = (c, h) => `<path d="M0 0 V${-h}" stroke="#4f9a3a" stroke-width="3"/><path d="M0 ${-h * 0.6} C-14 ${-h * 0.7} -18 ${-h - 4} -12 ${-h - 8} C-4 ${-h - 2} 0 ${-h * 0.8} 0 ${-h * 0.6}Z M0 ${-h * 0.75} C12 ${-h - 4} 20 ${-h - 4} 22 ${-h + 2} C14 ${-h * 0.6} 6 ${-h * 0.6} 0 ${-h * 0.75}Z" fill="${c}"/>`;
    return {
      sky: skyRect(W, H, 'cmS', ['#bfe9ff', '#e8f8ff', '#fffbe8']) + T(W * 0.84, G * 0.12, an('a-spin', 50, 0, rays(W * 0.14, 12, '#fff6b0', 0.5)) + `<circle r="${f(W * 0.06)}" fill="#ffe066"/>`),
      far: hills(W, H, G - 36, 14, 3, '#b8e89c', 1),
      mid: T(W * 0.3, G * 0.34, an('a-swing', 2.6, 0, can, '--a:4deg')) + drops(r, 14, W * 0.16, G * 0.3, G * 0.62, () => dropD, 0.9, 1.4, 4).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.46)} `),
      ground: groundTop(W, H, G - 6, '#86cf63', 5) + `<rect y="${f(G + 6)}" width="${W}" height="${f(H)}" fill="#76c055"/><path d="M${f(W * 0.1)} ${f(G + 10)} H${f(W * 0.9)} V${f(G + 34)} H${f(W * 0.1)}Z" fill="#8a5a3a" rx="10"/>`
        + [0.18, 0.32, 0.5, 0.64, 0.8].map((x, i) => T(W * x, G + 14, an('a-sway', 2 + i * 0.3, -i, sprout(i % 2 ? '#8fd06a' : '#6fbf4a', 20 + (i % 3) * 8), '--a:6deg'))).join(''),
      front: risers(r, 6, W * 0.5, G * 0.5, G, (i) => heart(i % 2 ? '#ff4d7a' : '#ff9ac6', 1.4), 4, 6, `--dy:-${f(G * 0.5)}px;--sx:12px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.25)} `)
        + T(W * 0.7, G * 0.5, an('a-wander', 7, 0, an('a-float', 1.4, 0, butterfly('#ff9ad5'), '--a:-5px'), '--wx:-30px')),
    };
  },
  sfilata(W, H, G, r, P) {
    const beam = (x, c, d, dl) => T(x, -10, an('a-beam', d, dl, `<path d="M-6 0 L6 0 L${f(W * 0.22)} ${f(G)} L${f(-W * 0.22)} ${f(G)}Z" fill="${c}" opacity=".2"/>`, '--a:14deg'));
    const cols = ['#ff4d7a', '#ffd34d', '#8fd3ff', '#c59dff'];
    return {
      sky: skyRect(W, H, 'cmS', ['#140a26', '#2a1240', '#4a1a5a']) + [0, 1].map(i => `<path d="M${i ? W + 4 : -4} -4 Q${i ? W - 40 : 40} ${f(G * 0.4)} ${i ? W - 10 : 10} ${f(G)} H${i ? W + 4 : -4}Z" fill="#a8203a"/>`).join(''),
      far: beam(W * 0.2, '#ff9ad5', 3, 0) + beam(W * 0.5, '#fff6c0', 3.6, -1) + beam(W * 0.8, '#8fd3ff', 3.2, -2) + T(W / 2, G * 0.36, an('a-pulse', 1.6, 0, `<path d="${starPath(16)}" fill="#ffe680"/>`, '--lo:.7;--s:1.15')),
      mid: `<path d="M${f(W * 0.18)} ${f(H)} L${f(W * 0.42)} ${f(G * 0.44)} H${f(W * 0.58)} L${f(W * 0.82)} ${f(H)}Z" fill="#ff6b8b"/><path d="M${f(W * 0.42)} ${f(G * 0.44)} H${f(W * 0.58)}" stroke="#ffd1e0" stroke-width="2"/>`
        + Array.from({ length: 8 }, (_, i) => { const t = i / 7, y = G * 0.46 + t * (H - G * 0.46), xl = W * (0.42 - t * 0.24), xr = W * (0.58 + t * 0.24); return an('a-tw', 0.8, -i * 0.1, dot(xl, y, 1.6 + t * 2, '#fff6c0') + dot(xr, y, 1.6 + t * 2, '#fff6c0'), '--lo:.3'); }).join(''),
      ground: (P ? P(W / 2, G + 18, 130) : '') + Array.from({ length: 9 }, (_, i) => `<circle cx="${f(W * (i / 8))}" cy="${f(H - 22 + (i % 2) * 8)}" r="${f(20 + (i % 3) * 3)}" fill="#1a0f2a"/>`).join(''),
      front: Array.from({ length: 8 }, () => twinkle(r() * W, G * (0.5 + r() * 0.6), 5, '#fff', 0.6 + r() * 1.2, -r() * 2, 0)).join('') + confetti(r, 16, W, cols, G + 150),
    };
  },
  incontro(W, H, G, r) {
    const bench = '<rect x="-90" y="-30" width="180" height="8" rx="3" fill="#6b3a3a"/><rect x="-90" y="-48" width="180" height="8" rx="3" fill="#6b3a3a"/><path d="M-80 -22 v22 M80 -22 v22" stroke="#2b1838" stroke-width="5"/>';
    const a = '<path d="M-28 0 C-28 -46 -16 -60 0 -60 C16 -60 28 -46 28 0Z" fill="#6a4478"/><path d="M-18 -52 l-6 -22 l16 12Z M18 -52 l6 -22 l-16 12Z" fill="#6a4478"/><path d="M28 -10 C40 -10 44 -24 40 -34" stroke="#6a4478" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M16 -56 C26 -48 28 -30 28 0" stroke="#ffc0a8" stroke-width="3" fill="none" opacity=".8"/>';
    const b = '<path d="M-28 0 C-28 -44 -16 -58 0 -58 C16 -58 28 -44 28 0Z" fill="#7a5068"/><circle cx="-18" cy="-54" r="10" fill="#7a5068"/><circle cx="18" cy="-54" r="10" fill="#7a5068"/><path d="M-16 -56 C-26 -48 -28 -30 -28 0" stroke="#ffc0a8" stroke-width="3" fill="none" opacity=".8"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#1d1440', '#5a2a6a', '#d0607a', '#ffb07a']) + starfield(r, 14, W, G * 0.4) + T(W * 0.8, G * 0.14, `<circle r="${f(W * 0.06)}" fill="#fff3d0"/>`),
      far: Array.from({ length: 7 }, (_, i) => `<rect x="${f(i * W / 7)}" y="${f(G * (0.6 + (i % 3) * 0.05))}" width="${f(W / 7 - 4)}" height="${f(G)}" fill="#3a2050"/>`).join('') + Array.from({ length: 10 }, (_, i) => an('a-tw', 1.5 + (i % 3) * 0.5, -i * 0.3, dot(W * (0.05 + i * 0.1), G * (0.7 + (i % 2) * 0.06), 1.6, '#ffd98a'), '--lo:.3')).join(''),
      mid: T(W * 0.5, G - 6, bench) + T(W * 0.32, G - 36, a) + T(W * 0.68, G - 36, b),
      ground: groundTop(W, H, G - 2, '#2a1838', 4) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#24142f"/>`,
      front: T(W * 0.5, G * 0.6, an('a-pulse', 0.9, 0, `<circle r="34" fill="#ff7aa8" opacity=".3"/>${heart('#ff4d7a', 3.4)}`, '--lo:.8;--s:1.15')) + risers(r, 8, W * 0.4, G * 0.5, G * 0.7, (i) => heart(i % 2 ? '#ff6b8b' : '#ffb3d1', 1.1), 4, 6, `--dy:-${f(G * 0.45)}px;--sx:14px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + W * 0.3)} `) + firefly(r, 6, W, G * 0.3, G + 20),
    };
  },
  matrimonio(W, H, G, r) {
    const ax = W / 2, ay = G - 4, R0 = W * 0.4;
    const arch = `<path d="M${f(ax - R0)} ${f(ay)} V${f(ay - R0 * 0.8)} A${f(R0)} ${f(R0)} 0 0 1 ${f(ax + R0)} ${f(ay - R0 * 0.8)} V${f(ay)}" stroke="#7fbf7a" stroke-width="12" fill="none"/>`
      + Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = Math.PI * (1 - t); const x = t < 0.15 ? ax - R0 : t > 0.85 ? ax + R0 : ax + Math.cos(a) * R0, y = t < 0.15 ? ay - (t / 0.15) * R0 * 0.8 : t > 0.85 ? ay - ((1 - t) / 0.15) * R0 * 0.8 : ay - R0 * 0.8 - Math.sin(a) * R0 * 0.85; return `<circle cx="${f(x + (i % 2 ? 4 : -4))}" cy="${f(y)}" r="${f(6 + (i % 3) * 2)}" fill="${['#fff', '#ffb3d1', '#ffe08a'][i % 3]}"/>`; }).join('');
    const rings = '<circle cx="-16" r="26" fill="none" stroke="#ffc23d" stroke-width="7"/><circle cx="16" r="26" fill="none" stroke="#ffe08a" stroke-width="7"/><path d="M16 -30 l9 -12 h-18Z" fill="#bfefff" stroke="#fff" stroke-width="1.5"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#fff3f8', '#ffe0ec', '#ffd0e0']) + T(ax, G * 0.3, an('a-spin', 50, 0, rays(W * 0.8, 16, '#fff', 0.35))),
      far: hills(W, H, G - 20, 8, 3, '#f0d8e4', 1) + arch,
      mid: T(ax, G * 0.42, an('a-pulse', 1.8, 0, '<circle r="54" fill="#fff6c0" opacity=".5"/>', '--lo:.5;--s:1.12') + an('a-float', 3, 0, rings, '--a:-6px')),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#e8f2e0"/><path d="M${f(ax - 40)} ${f(G - 4)} L${f(ax - 90)} ${f(H)} H${f(ax + 90)} L${f(ax + 40)} ${f(G - 4)}Z" fill="#fff"/>` + Array.from({ length: 12 }, () => `<ellipse cx="${f(ax + (r() - 0.5) * 140)}" cy="${f(G + 10 + r() * 60)}" rx="3" ry="1.8" fill="#ffb3d1"/>`).join(''),
      front: fallers(r, 22, W, -10, (i) => `<ellipse rx="3.4" ry="2" fill="${['#ffb3d1', '#fff', '#ffe08a'][i % 3]}"/>`, 6, 10, G + 120)
        + [[0.16, 0.2], [0.82, 0.14]].map(([x, y], i) => T(W * x, G * y, an('a-wander', 8 + i, -i * 3, an('a-flap', 0.3, 0, '<path d="M0 0 C-10 -10 -18 -4 -20 2 C-12 0 -6 2 0 4 C6 2 12 0 20 2 C18 -4 10 -10 0 0Z" fill="#fff"/>'), `--wx:${i ? -30 : 30}px`))).join(''),
    };
  },
  regina(W, H, G, r) {
    const cx = W / 2, cy = G * 0.5;
    const crown = '<path d="M-74 40 L-84 -40 L-40 0 L0 -64 L40 0 L84 -40 L74 40Z" fill="#ffc23d" stroke="#c88a12" stroke-width="4" stroke-linejoin="round"/><path d="M-60 30 L-66 -14 L-36 12 L0 -40 L36 12 L66 -14 L60 30Z" fill="#ffe08a" opacity=".5"/>'
      + '<rect x="-78" y="36" width="156" height="26" rx="6" fill="#e0a52a" stroke="#c88a12" stroke-width="3"/><circle cx="-84" cy="-44" r="8" fill="#ff4d7a"/><circle cy="-70" r="9" fill="#8fd3ff"/><circle cx="84" cy="-44" r="8" fill="#9dffb0"/>'
      + '<ellipse cy="14" rx="22" ry="25" fill="#8a1a5a" stroke="#ffe08a" stroke-width="3"/><text x="0" y="27" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="36" fill="#ffe08a">C</text>'
      + '<circle cx="-50" cy="49" r="5" fill="#ff4d7a"/><circle cx="50" cy="49" r="5" fill="#8fd3ff"/><circle cy="49" r="5" fill="#9dffb0"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#1a0a2e', '#3a0f4e', '#6a1a6a']) + `<defs>${radial('cmGold', '#ffd34d', 0.55)}</defs>` + starfield(r, 24, W, G, '#ffe08a'),
      far: T(cx, cy, an('a-spin', 40, 0, rays(W * 0.8, 18, '#ffd34d', 0.18)) + an('a-pulse', 2.4, 0, `<circle r="${f(W * 0.4)}" fill="url(#cmGold)"/>`, '--lo:.6;--s:1.08')),
      mid: T(cx, G - 16, '<ellipse rx="96" ry="24" fill="#a8205a"/><ellipse cy="-6" rx="86" ry="18" fill="#c8306a"/><path d="M-96 0 l-8 22 M96 0 l8 22" stroke="#ffc23d" stroke-width="4"/><circle cx="-104" cy="26" r="6" fill="#ffc23d"/><circle cx="104" cy="26" r="6" fill="#ffc23d"/>'),
      ground: `<rect y="${f(G + 10)}" width="${W}" height="${f(H)}" fill="#2a0a3a"/>` + T(cx, G - 86, an('a-float', 3, 0, crown, '--a:-6px'), 0.9),
      front: Array.from({ length: 10 }, () => twinkle(r() * W, r() * G, 4, '#fff6c0', 1 + r() * 2, -r() * 2, 0.1)).join('') + risers(r, 10, W, G * 0.4, G, () => `<path d="${starPath(2.6)}" fill="#ffd34d"/>`, 5, 8, `--dy:-${f(G * 0.5)}px`),
    };
  },
  // ---------- il calendario di coppia (tappa 23) ----------
  conosciuti(W, H, G, r) {
    const cups = '<path d="M-30 -18 h20 v14 a10 10 0 0 1 -20 0Z" fill="#fff"/><path d="M-10 -14 a5 5 0 0 1 0 10" stroke="#fff" stroke-width="3" fill="none"/><path d="M10 -18 h20 v14 a10 10 0 0 1 -20 0Z" fill="#fff"/><path d="M30 -14 a5 5 0 0 1 0 10" stroke="#fff" stroke-width="3" fill="none"/>';
    const table = '<ellipse rx="70" ry="12" fill="#a8693a"/><ellipse cy="-3" rx="70" ry="10" fill="#d8955a"/><path d="M0 8 V80 M-26 80 H26" stroke="#5a3a2a" stroke-width="7" stroke-linecap="round"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#ff9a7a', '#ffc6a0', '#ffe8c8', '#fff4e0']) + `<defs>${radial('cmSun', '#fff0b8', 0.9)}</defs>` + T(W * 0.7, G * 0.34, an('a-pulse', 4, 0, `<circle r="${f(W * 0.26)}" fill="url(#cmSun)"/>`, '--lo:.6;--s:1.08') + `<circle r="${f(W * 0.1)}" fill="#ffe08a"/>`),
      far: Array.from({ length: 8 }, (_, i) => `<rect x="${f(i * W / 8)}" y="${f(G * (0.52 + (i % 3) * 0.06))}" width="${f(W / 8 - 3)}" height="${f(G)}" rx="3" fill="#c9786a" opacity=".55"/>`).join('')
        + T(-50, G * 0.18, an('a-drift', 80, -30, cloud('#fff', 0.8), `--dx:${W + 100}px`)),
      mid: T(W * 0.5, G - 60, table) + T(W * 0.5, G - 64, cups) + [[-20, 0], [20, -1.2]].map(([x, dl]) => T(W * 0.5 + x, G - 92, an('a-rise', 3, dl, heart('#ff6b8b', 0.9), `--dy:-${f(G * 0.3)}px;--sx:6px`))).join(''),
      ground: `<rect y="${f(G)}" width="${W}" height="${f(H)}" fill="#b8a08a"/>` + Array.from({ length: 24 }, (_, i) => `<rect x="${f((i % 8) * W / 8 + (Math.floor(i / 8) % 2) * 18)}" y="${f(G + 8 + Math.floor(i / 8) * 34)}" width="${f(W / 8 - 6)}" height="26" rx="6" fill="#cdb69e"/>`).join(''),
      front: fallers(r, 14, W, -10, (i) => `<ellipse rx="3.2" ry="2" fill="${i % 2 ? '#ffb3d1' : '#fff'}"/>`, 6, 10, G + 140) + risers(r, 6, W, G * 0.5, G, (i) => heart(i % 2 ? '#ff4d7a' : '#ff9ac6', 0.8), 5, 8, `--dy:-${f(G * 0.5)}px`),
    };
  },
  anniversario(W, H, G, r) {
    const cols = ['#ff4d7a', '#ffc23d', '#ff9ac6', '#fff'];
    const burst = (x, y, c, d) => T(x, y, an('a-pulse', 1.6, d, Array.from({ length: 12 }, (_, k) => { const a = k * Math.PI / 6; return `<circle cx="${f(Math.cos(a) * 28)}" cy="${f(Math.sin(a) * 28)}" r="3" fill="${c}"/>`; }).join('') + heart(c, 1.6), '--lo:.3;--s:1.3'));
    const cake = '<rect x="-46" y="-30" width="92" height="30" rx="5" fill="#fff0f6"/><path d="M-46 -24 q7.7 9 15.3 0 t15.3 0 t15.3 0 t15.3 0 t15.3 0 t15.3 0 V-30 H-46Z" fill="#e8507a"/><rect x="-30" y="-54" width="60" height="24" rx="4" fill="#ffd1e6"/><ellipse cy="-62" rx="34" ry="5" fill="#fff" opacity=".6"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#22082e', '#521a52', '#a8305e', '#e8607a']) + starfield(r, 18, W, G * 0.55, '#ffe0f0'),
      far: burst(W * 0.25, G * 0.24, '#ff9ac6', 0) + burst(W * 0.74, G * 0.18, '#ffc23d', -0.8) + burst(W * 0.52, G * 0.42, '#ff4d7a', -0.4),
      mid: hills(W, H, G - 6, 10, 3, '#3a1440', 1),
      ground: `<rect y="${f(G)}" width="${W}" height="${f(H)}" fill="#2a0e30"/><ellipse cx="${f(W / 2)}" cy="${f(G + 46)}" rx="80" ry="12" fill="#5a2050"/>` + T(W / 2, G + 44, cake) + T(W / 2, G - 30, an('a-float', 2.4, 0, heart('#ff4d7a', 2.4), '--a:-6px')),
      front: fallers(r, 22, W, -10, (i) => heart(cols[i % cols.length], 0.6), 6, 10, G + 160) + Array.from({ length: 6 }, () => twinkle(r() * W, r() * G, 3, '#fff', 1 + r() * 2, -r() * 2)).join(''),
    };
  },
  compleanno(W, H, G, r, P) {
    const cols = ['#ff4d7a', '#ffd34d', '#8fd3ff', '#9dffb0', '#c59dff'];
    const bunt = `<path d="M-5 ${f(G * 0.06)} Q${f(W / 2)} ${f(G * 0.06 + 46)} ${f(W + 5)} ${f(G * 0.06)}" stroke="#fff" stroke-width="1.2" fill="none"/>`
      + Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 9; return T(-5 + t * (W + 10), G * 0.06 + 46 * 2 * t * (1 - t), an('a-swing', 2 + (i % 3) * 0.4, -i * 0.3, `<path d="M-8 0 H8 L0 16Z" fill="${cols[i % 5]}"/>`, '--a:7deg')); }).join('');
    const cake = '<rect x="-44" y="-34" width="88" height="34" rx="5" fill="#fff0f6"/><path d="M-44 -26 q7.3 9 14.6 0 t14.6 0 t14.6 0 t14.6 0 t14.6 0 t14.6 0 V-34 H-44Z" fill="#ff8fb8"/><rect x="-28" y="-60" width="56" height="26" rx="4" fill="#c59dff"/><path d="M-28 -52 q7 7 14 0 t14 0 t14 0 t14 0 V-60 H-28Z" fill="#fff"/>'
      + [-14, 0, 14].map((x, i) => `<rect x="${x - 2}" y="-76" width="4" height="16" rx="1.5" fill="${cols[i + 2]}"/>` + T(x, -80, an('a-pulse', 0.4 + i * 0.07, -i * 0.1, '<path d="M0 4 C-4 0 -3 -4 0 -8 C3 -4 4 0 0 4Z" fill="#ffb347"/>', '--lo:.8;--s:1.25'))).join('');
    const cx = P ? W * 0.67 : W / 2;
    return {
      sky: skyRect(W, H, 'cmS', ['#bfe6ff', '#ffe1f0', '#fff6d6']) + Array.from({ length: 12 }, (_, i) => dot((i % 4 + 0.5) * W / 4, Math.floor(i / 4) * G * 0.25 + G * 0.2, 4, '#fff', 0.5)).join(''),
      far: bunt + [[0.26, 0.4, '#ff4d7a'], [0.34, 0.3, '#ffd34d'], [0.66, 0.32, '#8fd3ff'], [0.74, 0.44, '#9dffb0']].map(([x, y, c], i) => T(W * x, G * y, an('a-float', 2.2 + i * 0.4, -i, balloon(c), '--a:-9px'))).join(''),
      mid: '',
      ground: `<rect y="${f(G)}" width="${W}" height="${f(H)}" fill="#ffd8a8"/><ellipse cx="${f(cx)}" cy="${f(G + 8)}" rx="${P ? 52 : 70}" ry="10" fill="#e8b888"/>` + T(cx, G + 6, cake, P ? 0.75 : 1) + (P ? P(W * 0.36, G + 14, 100) : ''),
      front: confetti(r, 30, W, cols.concat(['#fff']), G + 150),
    };
  },
  'in-viaggio'(W, H, G, r) {
    const plane = '<path d="M-30 0 L24 -4 Q34 0 24 4 Z" fill="#fff"/><path d="M-2 -2 L-14 -22 H-6 L10 -2Z M-2 2 L-14 20 H-6 L10 2Z" fill="#e8eef8"/><path d="M-30 0 L-36 -10 H-30 L-24 -1Z" fill="#ff6b8b"/><circle cx="14" cy="-1" r="1.6" fill="#8fd3ff"/><circle cx="8" cy="-1" r="1.6" fill="#8fd3ff"/>';
    const suitcase = '<rect x="-46" y="-70" width="92" height="70" rx="10" fill="#ff8f3d"/><path d="M-16 -70 v-12 a6 6 0 0 1 6 -6 h20 a6 6 0 0 1 6 6 v12" stroke="#8a4a2a" stroke-width="6" fill="none"/><path d="M-46 -48 h92" stroke="#c96a2a" stroke-width="4"/><circle cx="-26" cy="-26" r="9" fill="#8fd3ff"/><rect x="2" y="-36" width="28" height="16" rx="3" fill="#ffe680"/><path d="M-8 -14 l6 4 8 -10" stroke="#fff" stroke-width="3" fill="none"/><circle cx="-34" cy="2" r="5" fill="#3d4a66"/><circle cx="34" cy="2" r="5" fill="#3d4a66"/>';
    return {
      sky: skyRect(W, H, 'cmS', ['#3aa0f0', '#8ed2ff', '#e2f5ff']) + T(W * 0.2, G * 0.18, `<circle r="${f(W * 0.08)}" fill="#fff6c0"/>`),
      far: [0.14, 0.34, 0.56].map((y, i) => T(-60, G * y, an('a-drift', 40 + i * 14, -i * 16, T(0, 0, cloud('#fff', 0.9), 1.2 + i * 0.2), `--dx:${W + 120}px`))).join('')
        + T(-40, G * 0.28, an('a-drift', 14, -4, an('a-float', 1.2, 0, plane, '--a:-5px'), `--dx:${W + 80}px`)),
      mid: hills(W, H, G - 4, 16, 4, '#9ad67a', 0.5) + `<path d="M${f(W * 0.8)} ${f(G - 10)} l14 -60 l14 60Z" fill="#7a8aa8"/><path d="M${f(W * 0.8 + 6)} ${f(G - 36)} h16" stroke="#fff" stroke-width="2"/>`,
      ground: `<rect y="${f(G)}" width="${W}" height="${f(H)}" fill="#7cc062"/><path d="M${f(W * 0.44)} ${f(G)} L${f(W * 0.3)} ${f(H)} H${f(W * 0.7)} L${f(W * 0.56)} ${f(G)}Z" fill="#d8c8a8"/>` + T(W * 0.5, G + 70, an('a-float', 2.6, 0, suitcase, '--a:-3px')),
      front: T(W * 0.2, G * 0.6, an('a-wander', 7, 0, an('a-float', 1.4, 0, '<path d="M-12 0 L12 -6 L0 6 L-2 0Z" fill="#fff" stroke="#3d4a66" stroke-width="1.4" stroke-linejoin="round"/>', '--a:-6px'), '--wx:60px'))
        + Array.from({ length: 5 }, () => twinkle(r() * W, G * (0.1 + r() * 0.5), 3, '#fff', 1 + r() * 2, -r() * 2)).join(''),
    };
  },
  'giorno-nostro'(W, H, G, r) {
    const page = '<rect x="-80" y="-90" width="160" height="170" rx="14" fill="#fff"/><path d="M-80 -62 a14 14 0 0 1 14 -28 h132 a14 14 0 0 1 14 28Z" fill="#c59dff"/><path d="M-44 -100 v22 M44 -100 v22" stroke="#5b33b8" stroke-width="7" stroke-linecap="round"/>'
      + Array.from({ length: 20 }, (_, i) => `<rect x="${-66 + (i % 5) * 28}" y="${-50 + Math.floor(i / 5) * 30}" width="20" height="20" rx="4" fill="#f1e8ff"/>`).join('');
    return {
      sky: skyRect(W, H, 'cmS', ['#d8c8ff', '#f0e4ff', '#fff0f8']) + Array.from({ length: 8 }, (_, i) => `<path d="M${f(i * W / 7)} 0 v${f(G)}" stroke="#fff" stroke-opacity=".35" stroke-width="${f(W / 16)}"/>`).join(''),
      far: T(W / 2, G * 0.5, an('a-spin', 50, 0, rays(W * 0.8, 14, '#fff', 0.3))),
      mid: T(W / 2, G * 0.52, an('a-float', 3, 0, page + T(14, 4, an('a-pulse', 1.2, 0, `<circle r="20" fill="none" stroke="#ffc23d" stroke-width="4"/>${heart('#ff4d7a', 1.5)}`, '--lo:.85;--s:1.15')), '--a:-6px')),
      ground: `<rect y="${f(G + 20)}" width="${W}" height="${f(H)}" fill="#b89ae6"/><rect y="${f(G + 20)}" width="${W}" height="6" fill="#d0b8f4"/>`,
      front: risers(r, 10, W, G * 0.6, G + 20, (i) => (i % 2 ? heart('#ff9ac6', 0.9) : `<path d="${starPath(3.4)}" fill="#ffd34d"/>`), 5, 8, `--dy:-${f(G * 0.6)}px`)
        + Array.from({ length: 8 }, () => twinkle(r() * W, r() * G, 3, '#fff', 1 + r() * 2, -r() * 2, 0.1)).join(''),
    };
  },
};
export const MOMENT_ART = Object.fromEntries(CL.MOMENTS.map(m => [m.id, { icon: ICON_M[m.id] || ICON_M.nascita, draw: MOMENT_DRAW[m.id] || MOMENT_DRAW.nascita,
  bg: { nascita: ['#5b33b8', '#a77bff'], 'prima-ricetta': ['#ffe9d6', '#ffcaa8'], 'cucinato-insieme': ['#ffd6c2', '#fff4ec'], 'prima-foto': ['#2a1a4a', '#7a4aa8'], 'orto-insieme': ['#bfe9ff', '#fffbe8'], sfilata: ['#140a26', '#4a1a5a'], incontro: ['#5a2a6a', '#d0607a', '#ffb07a'], matrimonio: ['#fff3f8', '#ffd0e0'], regina: ['#1a0a2e', '#6a1a6a'], conosciuti: ['#ff9a7a', '#ffe8c8'], anniversario: ['#521a52', '#e8607a'], compleanno: ['#bfe6ff', '#fff6d6'], 'in-viaggio': ['#3aa0f0', '#e2f5ff'], 'giorno-nostro': ['#d8c8ff', '#fff0f8'] }[m.id] || ['#fff', '#eee'],
  gr: null }]));
export function placeLayers(id) { const d = PLACE_ART[id], B = SCENE_BOX.full; return d ? d.draw(B.W, B.H, B.G, prng(seedOf(`luogo:${id}`))) : null; }
export function momentLayers(id, P = null) {
  const m = /^storia-(\d+)$/.exec(String(id || '')); // le carte della storia (tappa 24): kind 'momento', moment 'storia-<n>'
  if (m && STORY_DRAW[+m[1]]) { const B = SCENE_BOX.full; return STORY_DRAW[+m[1]](B.W, B.H, B.G, prng(seedOf(`storia:${+m[1]}`)), P); }
  const d = MOMENT_ART[id], B = SCENE_BOX.full; return d ? d.draw(B.W, B.H, B.G, prng(seedOf(`momento:${id}`)), P) : null;
}

// ---------- la storia a capitoli (tappa 24): una scena per capitolo ----------
// Le stesse scene fanno da carta esclusiva 'storia:<n>' e da illustrazione del capitolo in js/ui/story.js
// (storyLayers con un'altra scatola: tutto è disegnato in proporzione a W e G). P = il vostro cucciolo (o null).
const STORY_INK = '#2b1838';
const cushionD = 'M-62 0 C-70 -30 -44 -46 0 -44 C44 -46 70 -30 62 0 C42 9 -42 9 -62 0Z';
const parchment = (w, h, c = '#f6e3b4', e = '#c9a46a') => `<path d="M0 0 L${f(w)} ${f(-h * 0.12)} L${f(w * 0.96)} ${f(h * 0.3)} L${f(w * 0.88)} ${f(h * 0.22)} L${f(w * 0.8)} ${f(h * 0.4)} L${f(w * 0.68)} ${f(h * 0.28)} L${f(w * 0.56)} ${f(h * 0.44)} L${f(w * 0.42)} ${f(h * 0.3)} L${f(w * 0.3)} ${f(h * 0.4)} L${f(w * 0.18)} ${f(h * 0.3)}Z" fill="${c}" stroke="${e}" stroke-width="1.4" stroke-linejoin="round"/>`;
const mushroom = (c, s = 1) => `<g transform="scale(${f(s, 2)})"><path d="M-4 0 Q-5 -9 -3 -12 H3 Q5 -9 4 0Z" fill="#fff4e0"/><path d="M-13 -11 Q-12 -24 0 -25 Q12 -24 13 -11Z" fill="${c}"/><circle cx="-5" cy="-17" r="2.2" fill="#fff"/><circle cx="4" cy="-20" r="1.8" fill="#fff"/><circle cx="7" cy="-14" r="1.5" fill="#fff"/></g>`;
const owl = `<ellipse cx="0" cy="0" rx="13" ry="15" fill="#b98a5a"/><ellipse cx="0" cy="4" rx="8" ry="9" fill="#f0d8b0"/><path d="M-12 -10 L-9 -19 L-4 -12Z M12 -10 L9 -19 L4 -12Z" fill="#9a6a3a"/>`
  + `<circle cx="-5" cy="-6" r="5" fill="#fff"/><circle cx="5" cy="-6" r="5" fill="#fff"/><path d="M-2 -1 L0 2 L2 -1Z" fill="#f0a030"/>`;
const owlEyes = '<circle cx="-5" cy="-6" r="2.4" fill="#2b1838"/><circle cx="5" cy="-6" r="2.4" fill="#2b1838"/><circle cx="-4.2" cy="-7" r=".8" fill="#fff"/><circle cx="5.8" cy="-7" r=".8" fill="#fff"/>';
const whisper = (c) => `<path d="M0 0 q6 -5 12 0 t12 0" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
const lanternP = (c) => `<path d="M0 -10 v4" stroke="#6b4a2a" stroke-width="1"/><ellipse cy="2" rx="7" ry="9" fill="${c}"/><path d="M-7 2 h14 M-5 -4 h10 M-5 8 h10" stroke="#fff" stroke-opacity=".45" stroke-width="1"/><rect x="-3" y="-7" width="6" height="2" fill="#6b4a2a"/><rect x="-3" y="11" width="6" height="2" fill="#6b4a2a"/>`;
const crystal = (c1, c2, s = 1) => `<g transform="scale(${f(s, 2)})"><path d="M-10 0 L-12 -20 L-6 -34 L0 -20 L-2 0Z" fill="${c1}"/><path d="M-2 0 L0 -26 L6 -44 L12 -26 L10 0Z" fill="${c2}"/><path d="M8 0 L12 -16 L18 -24 L20 -12 L16 0Z" fill="${c1}"/><path d="M6 -44 L4 -26 L1 -4" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" fill="none"/></g>`;
const dreamB = (inner) => `<circle r="12" fill="#fff" fill-opacity=".12" stroke="#fff" stroke-opacity=".7" stroke-width="1"/><circle cx="-4" cy="-4" r="2.4" fill="#fff" opacity=".7"/>${inner}`;
const windmill = (W, G, x, y) => `<path d="M${f(x - 9)} ${f(y)} L${f(x - 5)} ${f(y - 44)} H${f(x + 5)} L${f(x + 9)} ${f(y)}Z" fill="#fff6ea" stroke="${STORY_INK}" stroke-width="1.2"/><rect x="${f(x - 3)}" y="${f(y - 14)}" width="6" height="14" rx="3" fill="#c98a4a"/>`
  + T(x, y - 44, an('a-spin', 6, 0, [0, 90, 180, 270].map(a => `<path d="M0 0 L-3 -26 L3 -28 L4 0Z" fill="#ffe1e8" stroke="${STORY_INK}" stroke-width="1" transform="rotate(${a})"/>`).join('') + '<circle r="2.6" fill="#2b1838"/>'));
const chest = (open) => `<rect x="-34" y="-30" width="68" height="30" rx="5" fill="#b8702a" stroke="${STORY_INK}" stroke-width="1.6"/><path d="M-34 -18 h68" stroke="#e0a52a" stroke-width="4"/><rect x="-6" y="-22" width="12" height="12" rx="2" fill="#ffd34d" stroke="${STORY_INK}" stroke-width="1.2"/>`
  + (open ? `<path d="M-34 -30 L-30 -58 Q0 -66 30 -58 L34 -30Z" fill="#9a5a20" stroke="${STORY_INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M-31 -52 Q0 -60 31 -52" stroke="#e0a52a" stroke-width="3.4" fill="none"/>` : '');
const nestBowl = (w) => `<path d="M${f(-w)} -6 Q${f(-w * 0.9)} 26 0 28 Q${f(w * 0.9)} 26 ${f(w)} -6 Q0 10 ${f(-w)} -6Z" fill="#b07a44"/>`
  + Array.from({ length: 7 }, (_, i) => `<path d="M${f(-w * 0.96 + i * w * 0.05)} ${f(-2 + i * 4)} Q0 ${f(16 + i * 2)} ${f(w * 0.96 - i * w * 0.05)} ${f(-2 + i * 4)}" stroke="${i % 2 ? '#8a5a2a' : '#d09a5a'}" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('')
  + `<ellipse cy="-6" rx="${f(w)}" ry="7" fill="none" stroke="#8a5a2a" stroke-width="3"/>`;
const STORY_DRAW = {
  // 1. La mappa strappata: la stanza di sera, la mappa che spunta da sotto il cuscino
  1(W, H, G, r, P) {
    const wx = W * 0.6, wy = G * 0.1, ww = W * 0.3, wh = G * 0.34;
    const mapX = W * 0.62, mapY = G + 10;
    return {
      sky: skyRect(W, H, 'cs1S', ['#f6d6c4', '#eec0ae', '#e2a898']) + Array.from({ length: 8 }, (_, i) => `<path d="M${f(i * W / 7)} 0 v${f(G)}" stroke="#fff" stroke-opacity=".12" stroke-width="${f(W / 16)}"/>`).join(''),
      far: `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="#2a2a66"/>` + Array.from({ length: 5 }, () => twinkle(wx + 8 + r() * (ww - 16), wy + 8 + r() * (wh - 16), 2.3, '#fff6c0', 1.2 + r() * 2, -r() * 2)).join('')
        + `<circle cx="${f(wx + ww * 0.28)}" cy="${f(wy + wh * 0.3)}" r="${f(ww * 0.12)}" fill="#fff3c4"/><rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" rx="6" fill="none" stroke="#fff6ea" stroke-width="5"/><path d="M${f(wx + ww / 2)} ${f(wy)} v${f(wh)} M${f(wx)} ${f(wy + wh / 2)} h${f(ww)}" stroke="#fff6ea" stroke-width="3"/>`
        + [0, 1].map(i => T(i ? wx + ww + 7 : wx - 7, wy - 6, an('a-swing', 4.4 + i, -i * 2, `<path d="M-8 0 h16 q-6 ${f(wh * 0.5)} 4 ${f(wh + 14)} h-16 q-8 ${f(-wh * 0.5)} -4 ${f(-wh - 14)}Z" fill="#c59dff"/>`, '--a:2deg'))).join('')
        + T(W * 0.24, G * 0.3, `<rect x="-22" y="-18" width="44" height="36" rx="3" fill="#fff6ea" stroke="#c48a5e" stroke-width="4"/>${T(0, 2, heart('#ff6b8b', 1.4))}`),
      mid: T(W * 0.1, G + 4, `<rect x="-2" y="-96" width="4" height="96" fill="#6b4a2a"/><ellipse rx="14" ry="4" fill="#6b4a2a"/><path d="M-18 -96 L-12 -120 H12 L18 -96Z" fill="#ffd1a6"/>` + T(0, -104, an('a-pulse', 3, 0, '<circle r="42" fill="#ffd9a0" opacity=".35"/>', '--lo:.5;--s:1.12'))),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#c48a5e"/>` + Array.from({ length: 6 }, (_, i) => `<path d="M0 ${f(G + 10 + i * 18)} H${W}" stroke="#a8704a" stroke-width="1.5"/>`).join('')
        + `<ellipse cx="${f(W * 0.5)}" cy="${f(G + 40)}" rx="${f(W * 0.44)}" ry="22" fill="#ff9ab5"/><ellipse cx="${f(W * 0.5)}" cy="${f(G + 40)}" rx="${f(W * 0.36)}" ry="15" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="4 4"/>`
        + `<defs>${radial('cs1G', '#fff3a0', 0.95)}</defs>` + T(mapX - 30, mapY + 4, an('a-pulse', 1.8, 0, '<ellipse rx="46" ry="20" fill="url(#cs1G)"/>', '--lo:.4;--s:1.15'))
        + T(mapX, mapY, `<path d="${cushionD}" fill="#ff8fb0" stroke="${STORY_INK}" stroke-width="1.6"/><path d="M-40 -30 Q0 -40 40 -30" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/><circle cy="-20" r="3" fill="#e8507a"/>`, 0.9)
        + T(mapX - 62, mapY - 2, parchment(54, 30) + '<path d="M10 4 q10 6 20 0 t18 2" stroke="#e8507a" stroke-width="1.6" stroke-dasharray="3 3" fill="none"/><path d="M38 -2 l5 5 M43 -2 l-5 5" stroke="#e8507a" stroke-width="1.8" stroke-linecap="round"/>', 1.25, -10)
        + twinkle(mapX - 52, mapY - 4, 5, '#fff', 1.2, 0, 0.1),
      front: (P ? P(W * 0.2, G + 30, Math.min(W * 0.36, G * 0.42)) : '') + risers(r, 10, W, G * 0.3, G, () => dot(0, 0, 1.3, '#fff3c4'), 7, 11, `--dy:-${f(G * 0.4)}px;--o:.7`),
    };
  },
  // 2. Il bosco dei sussurri: tronchi alti, raggi di luce, un gufetto che parla piano
  2(W, H, G, r, P) {
    const trunk = (x, w, c) => `<path d="M${f(x - w / 2)} ${f(G + 8)} Q${f(x - w * 0.3)} ${f(G * 0.5)} ${f(x - w * 0.4)} -10 H${f(x + w * 0.4)} Q${f(x + w * 0.3)} ${f(G * 0.5)} ${f(x + w / 2)} ${f(G + 8)}Z" fill="${c}"/>`;
    const tx = W * 0.82, hy = G * 0.48;
    return {
      sky: skyRect(W, H, 'cs2S', ['#b4e2cf', '#dcf2e2', '#fbf6df']) + `<defs>${grad('cs2B', ['rgba(255,246,190,.75)', 'rgba(255,246,190,0)'])}</defs>`,
      far: Array.from({ length: 7 }, (_, i) => T(W * (i / 6), G - 4, pine(i % 2 ? '#9fd2b4' : '#b2dcc2'), 0.9 + (i % 3) * 0.15)).join('')
        + [0.28, 0.5, 0.7].map((x, i) => T(W * x, -6, an('a-beam', 5 + i, -i * 1.5, `<path d="M-14 0 L14 0 L${f(40 + i * 8)} ${f(G * 1.05)} L${f(-6 + i * 8)} ${f(G * 1.05)}Z" fill="url(#cs2B)"/>`, '--a:3deg'))).join(''),
      mid: trunk(W * 0.08, W * 0.16, '#7a5236') + trunk(tx, W * 0.2, '#8a5e3c')
        + `<ellipse cx="${f(tx)}" cy="${f(hy)}" rx="${f(W * 0.06)}" ry="${f(W * 0.075)}" fill="#3a2414"/>` + T(tx, hy + 4, owl + an('a-tw', 2.6, 0, owlEyes, '--lo:.15'), 0.95)
        + [0, 1, 2].map(i => T(tx - W * 0.1 - i * 16, hy - 10 - i * 12, an('a-tw', 1.6, -i * 0.5, an('a-float', 1.6, -i * 0.5, whisper('#fff'), '--a:-4px'), '--lo:0'))).join('')
        + T(W * 0.08, G * 0.36, `<path d="M0 0 C10 -6 16 -2 20 4" stroke="#5a3a24" stroke-width="3" fill="none"/>`) + T(W * 0.16, G * 0.36, an('a-sway', 3, 0, leaf('#7cc06a'), '--a:12deg')),
      ground: groundTop(W, H, G - 2, '#7cc06a', 8) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#6ab05a"/>`
        + T(W * 0.56, G + 16, mushroom('#ff5a5a', 1.1)) + T(W * 0.64, G + 22, mushroom('#ff8a5a', 0.7)) + T(W * 0.2, G + 30, mushroom('#c59dff', 0.8))
        + T(W * 0.04, G + 30, fern(46, '#4f9a3a'), 1) + T(W * 0.96, G + 34, fern(46, '#4f9a3a', -1), 1),
      front: (P ? P(W * 0.38, G + 30, Math.min(W * 0.36, G * 0.42)) : '') + fallers(r, 9, W, -10, (i) => leaf(['#9dd16a', '#ffc23d', '#7cc06a'][i % 3]), 7, 12, G + 120)
        + [0.3, 0.74].map((x, i) => T(W * x, G + 40, an('a-sway', 2 + i * 0.4, -i, tuft('#5aa04a'), '--a:7deg'), 1.3)).join(''),
    };
  },
  // 3. Il lago delle lucciole: il tramonto viola, la luna che sale, mille lucine
  3(W, H, G, r, P) {
    const wy = G * 0.6;
    return {
      sky: skyRect(W, H, 'cs3S', ['#2c2a6a', '#6a4a96', '#d8809a', '#ffc49a']) + starfield(r, 14, W, G * 0.35, '#fff6d0')
        + `<defs>${radial('cs3M', '#fff6d8', 0.6)}</defs>` + T(W * 0.72, G * 0.28, `<circle r="${f(W * 0.16)}" fill="url(#cs3M)"/><circle r="${f(W * 0.07)}" fill="#fff4d0"/>`),
      far: `<path d="M-10 ${f(wy)} Q${f(W * 0.2)} ${f(wy - 46)} ${f(W * 0.42)} ${f(wy - 18)} T${f(W * 0.8)} ${f(wy - 30)} T${f(W + 10)} ${f(wy - 12)} V${f(wy)}Z" fill="#4a3a7a"/>`
        + Array.from({ length: 10 }, (_, i) => T(W * (i / 9), wy, pine('#2e2a5a'), 0.36 + r() * 0.14)).join(''),
      mid: `<rect y="${f(wy)}" width="${W}" height="${f(H)}" fill="#3a4a8e"/>` + T(W * 0.72, wy + 6, '<ellipse rx="20" ry="4" fill="#fff4d0" opacity=".5"/>')
        + Array.from({ length: 5 }, (_, i) => an('a-wave', 2.4 + i * 0.4, -i, `<path d="M${f(W * 0.72 - 24 + i * 4)} ${f(wy + 12 + i * 8)} h${f(48 - i * 9)}" stroke="#ffd6a0" stroke-width="2.2" stroke-linecap="round" opacity="${f(0.8 - i * 0.13, 2)}"/>`, '--a:6px')).join('')
        + T(W * 0.12, wy + 26, an('a-drift', 40, -10, an('a-float', 2, 0, `<path d="M-16 0 H16 L11 7 H-11Z" fill="#a0603a"/><path d="M0 0 V-14" stroke="#6b4a2a" stroke-width="1.4"/>${T(0, -18, an('a-glow', 1.6, 0, '<circle r="9" fill="#ffd36e" opacity=".5"/>', '--lo:.25;--hi:.7'))}${T(0, -18, lanternP('#ffb347'), 0.6)}`, '--a:-2px'), `--dx:${f(W * 0.4)}px`)),
      ground: groundTop(W, H, G + 14, '#2e4a4e', 6) + `<rect y="${f(G + 22)}" width="${W}" height="${f(H)}" fill="#284044"/>` + T(W * 0.52, G + 6, an('a-float', 3, 0, lotus('#ffd1e6', '#ff9ac6'), '--a:-2px'), 1.1),
      front: (P ? P(W * 0.34, G + 30, Math.min(W * 0.36, G * 0.42)) : '') + firefly(r, 16, W, G * 0.35, G + 40)
        + [0.03, 0.14, 0.88, 0.98].map((x, i) => T(W * x, G + 36, an('a-sway', 3 + i * 0.3, -i, reeds('#2a4a3a', 50 + i * 4), '--a:3deg'))).join(''),
    };
  },
  // 4. La panetteria incantata: il forno acceso, la frusta che gira da sola, pagnotte che volano
  4(W, H, G, r, P) {
    const ox = W * 0.8, oy = G - 10, ctr = G - 34;
    const oven = `<path d="M-46 0 V-60 Q-46 -100 0 -100 Q46 -100 46 -60 V0Z" fill="#c8664a" stroke="${STORY_INK}" stroke-width="1.6"/>`
      + Array.from({ length: 6 }, (_, i) => `<path d="M-46 ${-14 - i * 15} H46" stroke="#a84e38" stroke-width="1.2"/>`).join('')
      + `<path d="M-26 0 V-40 Q-26 -64 0 -64 Q26 -64 26 -40 V0Z" fill="#3a1a14"/>` + an('a-glow', 1.2, 0, '<path d="M-22 0 V-36 Q-22 -58 0 -58 Q22 -58 22 -36 V0Z" fill="#ff8a3a"/>', '--lo:.45;--hi:.95')
      + T(-8, -4, an('a-pulse', 0.5, 0, '<path d="M0 0 C-7 -6 -5 -14 0 -20 C5 -14 7 -6 0 0Z" fill="#ffd36e"/>', '--lo:.7;--s:1.2')) + T(8, -4, an('a-pulse', 0.6, -0.2, '<path d="M0 0 C-6 -5 -4 -12 0 -17 C4 -12 6 -5 0 0Z" fill="#ffe680"/>', '--lo:.7;--s:1.25'));
    return {
      sky: skyRect(W, H, 'cs4S', ['#ffe4bc', '#ffd29e', '#f6bc86']) + Array.from({ length: 9 }, (_, i) => `<path d="M0 ${f(i * G / 8)} H${W}" stroke="#f0b47a" stroke-width="1"/>`).join(''),
      far: `<rect x="${f(W * 0.06)}" y="${f(G * 0.2)}" width="${f(W * 0.5)}" height="6" rx="2" fill="#a0603a"/>` + T(W * 0.16, G * 0.2 - 8, loaf(0.9)) + T(W * 0.34, G * 0.2 - 8, loaf(0.8))
        + [0.47, 0.53].map((x, i) => `<rect x="${f(W * x - 7)}" y="${f(G * 0.2 - 22)}" width="14" height="22" rx="4" fill="${i ? '#ff8fb0' : '#9dd6a0'}"/>`).join('')
        + `<rect x="${f(W * 0.06)}" y="${f(G * 0.42)}" width="${f(W * 0.5)}" height="6" rx="2" fill="#a0603a"/>` + [0.14, 0.26, 0.38, 0.5].map(x => T(W * x, G * 0.42 - 9, cookie(0.9))).join('')
        + T(ox, oy, oven),
      mid: `<rect x="${f(-10)}" y="${f(ctr)}" width="${f(W * 0.62)}" height="${f(G - ctr + 10)}" fill="#c48a5e" stroke="${STORY_INK}" stroke-width="1.4"/><rect x="-10" y="${f(ctr - 6)}" width="${f(W * 0.64)}" height="8" rx="3" fill="#e0b080"/>`
        + T(W * 0.2, ctr - 2, '<path d="M-20 -18 H20 Q18 0 0 0 Q-18 0 -20 -18Z" fill="#8fd3ff" stroke="#2b1838" stroke-width="1.2"/><ellipse cy="-18" rx="20" ry="4" fill="#fff4dc"/>')
        + T(W * 0.2, ctr - 22, an('a-swing', 0.6, 0, '<path d="M0 0 V-24" stroke="#a8a8bc" stroke-width="2.4"/><ellipse cy="4" rx="6" ry="9" fill="none" stroke="#a8a8bc" stroke-width="1.6"/>', '--a:20deg'))
        + T(W * 0.44, ctr - 4, '<rect x="-24" y="-5" width="48" height="10" rx="5" fill="#e0a55a"/><rect x="-32" y="-3" width="10" height="6" rx="3" fill="#a0603a"/><rect x="22" y="-3" width="10" height="6" rx="3" fill="#a0603a"/>', 1, -6)
        + [[0.36, 0.3, 1.1], [0.56, 0.5, 0.9]].map(([x, y, s], i) => T(W * x, G * y, an('a-float', 2.4 + i * 0.6, -i, loaf(s) + twinkle(18, -10, 4, '#fff', 1.2, -i, 0.1), '--a:-10px'))).join('')
        + T(W * 0.66, G * 0.24, an('a-float', 2, -1, cookie(1.1), '--a:-8px')),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#f0e0c8"/>` + Array.from({ length: 24 }, (_, i) => ((i + Math.floor(i / 8)) % 2 ? `<rect x="${f((i % 8) * W / 8)}" y="${f(G - 4 + Math.floor(i / 8) * 22)}" width="${f(W / 8)}" height="22" fill="#e2c8a8"/>` : '')).join(''),
      front: (P ? P(W * 0.5, G + 32, Math.min(W * 0.36, G * 0.42)) : '') + risers(r, 12, W * 0.7, ctr - 20, G, () => `<path d="${starPath(2.4)}" fill="#fff"/>`, 5, 8, `--dy:-${f(G * 0.5)}px;--o:.85`)
        + risers(r, 5, W * 0.16, oy - 110, oy - 100, () => '<path d="M0 0 q-5 -6 0 -12 q5 -6 0 -12" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>', 4, 6, `--dy:-${f(G * 0.25)}px;--o:.6`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + ox - W * 0.08)} `),
    };
  },
  // 5. Il mercato dei mille colori: lanterne, tende a righe, petali di tutti i colori
  5(W, H, G, r, P) {
    const cols = ['#ff6b8b', '#ffd34d', '#8fd3ff', '#9dffb0', '#c59dff', '#ff9a4a'];
    const stall = (a, b, goods) => `<rect x="-38" y="-34" width="76" height="34" fill="#c0905a" stroke="${STORY_INK}" stroke-width="1.2"/><path d="M-36 -34 V-72 M36 -34 V-72" stroke="#8a5a3a" stroke-width="3"/>`
      + `<path d="M-44 -86 H44 L48 -70 H-48Z" fill="${a}" stroke="${STORY_INK}" stroke-width="1.2"/>` + [0, 2, 4, 6].map(i => `<path d="M${-44 + i * 12.6} -86 h12.6 l1 16 h-12.6Z" fill="${b}"/>`).join('')
      + `<path d="M-48 -70 ${Array.from({ length: 8 }, () => 'q6 8 12 0').join(' ')}" fill="${a}" stroke="${STORY_INK}" stroke-width="1"/>` + goods;
    const flowersBox = [-24, -4, 16].map((x, i) => `<path d="M${x - 8} -34 l2 -10 h12 l2 10Z" fill="#8fb0c8"/><g fill="${cols[i * 2]}"><circle cx="${x - 3}" cy="-48" r="5"/><circle cx="${x + 4}" cy="-50" r="5"/><circle cx="${x}" cy="-55" r="5"/></g>`).join('');
    const fabric = [-26, -10, 6, 22].map((x, i) => `<rect x="${x - 6}" y="-52" width="12" height="18" rx="5" fill="${cols[(i + 1) % 6]}" stroke="${STORY_INK}" stroke-width=".8"/><path d="M${x - 6} -46 h12" stroke="#fff" stroke-opacity=".5"/>`).join('');
    return {
      sky: skyRect(W, H, 'cs5S', ['#ffcfe4', '#ffe9d2', '#fff8ec']) + T(W * 0.5, G * 0.2, an('a-spin', 60, 0, rays(W * 0.7, 16, '#fff', 0.28))),
      far: Array.from({ length: 6 }, (_, i) => `<rect x="${f(i * W / 6)}" y="${f(G * (0.18 + (i % 2) * 0.08))}" width="${f(W / 6 + 1)}" height="${f(G)}" fill="${['#ffd6c2', '#e6ffd6', '#d6ecff', '#fff0c2', '#ffe0ec', '#ece4ff'][i]}"/><rect x="${f(i * W / 6 + W / 24)}" y="${f(G * 0.34)}" width="${f(W / 14)}" height="${f(G * 0.1)}" fill="#8fc8e8"/>`).join('')
        + `<path d="M-5 ${f(G * 0.08)} Q${f(W / 2)} ${f(G * 0.34)} ${f(W + 5)} ${f(G * 0.08)}" stroke="#6b4a2a" stroke-width="1" fill="none"/>`
        + Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 9; return T(-5 + t * (W + 10), G * 0.08 + 0.5 * G * t * (1 - t) + 8, an('a-swing', 2.4 + (i % 3) * 0.4, -i * 0.4, lanternP(cols[i % 6]) + an('a-glow', 1.8, -i * 0.3, `<circle cy="2" r="12" fill="${cols[i % 6]}"/>`, '--lo:.05;--hi:.35'), '--a:6deg')); }).join(''),
      mid: T(W * 0.17, G - 2, stall('#ff8fb0', '#fff', flowersBox), 0.95) + T(W * 0.83, G - 2, stall('#8fd3ff', '#fff', fabric), 0.95) + T(W * 0.5, G - 30, stall('#ffd34d', '#fff', flowersBox), 0.62),
      ground: `<rect y="${f(G - 4)}" width="${W}" height="${f(H)}" fill="#e6d8c2"/>` + Array.from({ length: 26 }, () => `<ellipse cx="${f(r() * W)}" cy="${f(G + 6 + r() * 70)}" rx="7" ry="3" fill="#d6c6aa"/>`).join('')
        + [0.06, 0.94].map((x, i) => T(W * x, G + 30, `<path d="M-10 0 L-8 -22 H8 L10 0Z" fill="#8fb0c8"/>` + [-5, 0, 5].map((dx, k) => T(dx, -20, an('a-sway', 2 + k * 0.3, -k - i, flower(cols[(k + i * 3) % 6], '#ffc23d'), '--a:5deg'))).join(''))).join(''),
      front: (P ? P(W * 0.5, G + 34, Math.min(W * 0.36, G * 0.42)) : '') + fallers(r, 20, W, -10, (i) => `<ellipse rx="3.6" ry="2" fill="${cols[i % 6]}"/>`, 6, 11, G + 130)
        + [[0.3, 0.46, '#ff9ad5', 8], [0.72, 0.36, '#ffd84d', 9]].map(([x, y, c, d], i) => T(W * x, G * y, an('a-wander', d, -i * 3, an('a-float', 1.4, -i * 0.4, butterfly(c), '--a:-5px'), `--wx:${f(W * 0.1 * (i % 2 ? -1 : 1))}px`))).join(''),
    };
  },
  // 6. La collina del vento: gli aquiloni, il mulino, il vento che pettina l'erba
  6(W, H, G, r, P) {
    const hx = W * 0.62, hy = G * 0.56;
    const px = W * 0.3, py = G + 30;
    const string = (kx, ky) => `<path d="M${f(px + 14)} ${f(py - 34)} Q${f((px + kx) / 2 + 20)} ${f((py + ky) / 2 + 30)} ${f(kx)} ${f(ky + 22)}" stroke="#fff" stroke-opacity=".85" stroke-width="1" fill="none"/>`;
    return {
      sky: skyRect(W, H, 'cs6S', ['#5ab8f6', '#a6dcff', '#e8f7ff']) + T(W * 0.12, G * 0.14, `<circle r="${f(W * 0.06)}" fill="#fff3a8"/>`)
        + [0.12, 0.26, 0.4].map((y, i) => T(-60, G * y, an('a-drift', 16 + i * 6, -i * 7, T(0, 0, cloud('#fff', 0.95), 1 + i * 0.2), `--dx:${W + 120}px`))).join(''),
      far: `<path d="M-10 ${f(G * 0.8)} Q${f(W * 0.3)} ${f(G * 0.62)} ${f(hx)} ${f(hy)} Q${f(W * 0.86)} ${f(G * 0.58)} ${f(W + 10)} ${f(G * 0.7)} V${f(G)} H-10Z" fill="#9fd88a"/>` + windmill(W, G, hx + W * 0.08, hy + 4),
      mid: string(W * 0.56, G * 0.22) + string(W * 0.82, G * 0.12)
        + T(W * 0.56, G * 0.22, an('a-swing', 1.6, 0, an('a-float', 2.2, 0, kite('#ff6b8b', '#ffd34d'), '--a:-8px'), '--a:12deg'))
        + T(W * 0.82, G * 0.12, an('a-swing', 1.9, -0.6, an('a-float', 2.6, -1, kite('#a77bff', '#8fd3ff'), '--a:-10px'), '--a:14deg'), 0.8),
      ground: `<path d="M-10 ${f(H)} V${f(G - 6)} Q${f(W * 0.4)} ${f(G - 34)} ${f(W + 10)} ${f(G - 2)} V${f(H)}Z" fill="#7cc862"/><rect y="${f(G + 16)}" width="${W}" height="${f(H)}" fill="#6ab852"/>`
        + `<path d="M${f(W * 0.4)} ${f(H)} Q${f(W * 0.5)} ${f(G + 30)} ${f(W * 0.66)} ${f(G - 12)}" stroke="#e8d8a8" stroke-width="12" fill="none" stroke-linecap="round"/>`,
      front: (P ? P(px, py, Math.min(W * 0.36, G * 0.42)) : '') + [0.08, 0.2, 0.78, 0.9].map((x, i) => T(W * x, G + 38 + (i % 2) * 6, an('a-sway', 1.2 + i * 0.2, -i * 0.3, flower(['#fff', '#ff6b8a', '#ffd84d', '#c59dff'][i], '#ffc23d'), '--a:14deg'), 1.1)).join('')
        + [0.3, 0.5, 0.7].map((y, i) => T(-70, G * y, an('a-drift', 3 + i, -i * 1.4, '<path d="M0 0 q20 -8 40 0 t40 0" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" fill="none" stroke-linecap="round"/>', `--dx:${W + 140}px`))).join('')
        + fallers(r, 8, W, -10, (i) => `<ellipse rx="3.4" ry="2" fill="${['#fff', '#ffd1e6', '#ffe680'][i % 3]}"/>`, 4, 7, G + 100).replace(/--sx:[^;"]*/g, '--sx:120px'),
    };
  },
  // 7. La grotta dei sogni: cristalli che respirano, bolle di sogno che salgono
  7(W, H, G, r, P) {
    const ax = W * 0.5, ay = G * 0.52;
    const tites = Array.from({ length: 9 }, (_, i) => { const x = W * (i / 8), h = 18 + ((i * 7) % 5) * 9; return `<path d="M${f(x - 12)} -2 L${f(x)} ${f(h)} L${f(x + 12)} -2Z" fill="${i % 2 ? '#2e2058' : '#3a2a6a'}"/>`; }).join('');
    const inner = [`<path d="${starPath(5)}" fill="#ffe680"/>`, '<path d="M2 -6 a6 6 0 1 0 4 10 a5 5 0 0 1 -4 -10z" fill="#fff4c9"/>', heart('#ff9ac6', 0.7), `<g fill="#9dffb0">${leaf('#9dffb0')}</g>`];
    return {
      sky: skyRect(W, H, 'cs7S', ['#120a2a', '#24164a', '#3a2668']),
      far: `<ellipse cx="${f(ax)}" cy="${f(ay)}" rx="${f(W * 0.3)}" ry="${f(G * 0.34)}" fill="#1a2a6a"/>` + Array.from({ length: 8 }, () => twinkle(ax + (r() - 0.5) * W * 0.44, ay + (r() - 0.6) * G * 0.4, 2.4, '#fff', 1 + r() * 2, -r() * 2)).join('')
        + `<path d="M${f(ax - W * 0.3)} ${f(G)} L${f(ax - W * 0.3)} ${f(ay)} A${f(W * 0.3)} ${f(G * 0.34)} 0 0 1 ${f(ax + W * 0.3)} ${f(ay)} L${f(ax + W * 0.3)} ${f(G)} H${f(W + 10)} V-10 H-10 V${f(G)}Z" fill="#2a1c52"/>` + tites,
      mid: T(W * 0.12, G + 6, an('a-glow', 2.4, 0, crystal('#6ae0e0', '#a0fff0', 1.2), '--lo:.65;--hi:1')) + T(W * 0.86, G + 8, an('a-glow', 2.8, -1, crystal('#d08aff', '#ffb8f0', 1.1), '--lo:.65;--hi:1'))
        + T(W * 0.7, G - 2, an('a-glow', 2, -0.5, crystal('#ff9ac6', '#ffd1e6', 0.6), '--lo:.6;--hi:1'))
        + `<defs>${radial('cs7G', '#a0fff0', 0.5)}</defs>` + T(W * 0.12, G - 20, an('a-pulse', 2.4, 0, `<circle r="${f(W * 0.12)}" fill="url(#cs7G)"/>`, '--lo:.4;--s:1.2'))
        + drops(r, 4, W, 30, G - 30, () => '<path d="M0 -4 Q3 1 0 3 Q-3 1 0 -4Z" fill="#a0d8ff" opacity=".8"/>', 2.2, 3.4, 0),
      ground: groundTop(W, H, G - 2, '#3a2a5e', 6) + `<rect y="${f(G + 8)}" width="${W}" height="${f(H)}" fill="#33244f"/>` + `<ellipse cx="${f(W * 0.42)}" cy="${f(G + 30)}" rx="${f(W * 0.24)}" ry="12" fill="#5a8a6a"/><ellipse cx="${f(W * 0.42)}" cy="${f(G + 27)}" rx="${f(W * 0.2)}" ry="8" fill="#6fa07a"/>`,
      front: (P ? P(W * 0.42, G + 30, Math.min(W * 0.36, G * 0.42)) : '') + risers(r, 7, W, G * 0.8, G + 20, (i) => dreamB(inner[i % inner.length]), 7, 11, `--dy:-${f(G * 0.85)}px;--sx:16px;--o:.95`)
        + T(W * 0.56, G * 0.66, an('a-zz', 2.6, 0, zz('#d8ccff'), '--dy:-40px;--sx:18px')),
    };
  },
  // 8. Il tesoro del nido: il baule aperto nel nido, la luce che sale, i ricordi del viaggio intorno
  8(W, H, G, r, P) {
    const cx = W * 0.6, cy = G + 18, k = Math.min(W, G * 1.3) / 300;
    const keep = [
      parchment(26, 14), leaf('#7cc06a'), loaf(0.6), flower('#ff6b8a', '#ffc23d'), kite('#ff6b8b', '#ffd34d'), crystal('#6ae0e0', '#a0fff0', 0.4), lanternP('#ffb347'),
    ];
    return {
      sky: skyRect(W, H, 'cs8S', ['#ffe6a0', '#ffd0a0', '#ffb6b0']) + T(cx, G * 0.6, an('a-spin', 40, 0, rays(W * 0.9, 18, '#fff', 0.34))),
      far: hills(W, H, G - 10, 10, 3, '#f6b88a', 1) + Array.from({ length: 7 }, () => twinkle(r() * W, r() * G * 0.6, 3.4, '#fff', 1.2 + r() * 2, -r() * 2)).join(''),
      mid: `<defs>${radial('cs8G', '#fff6c0', 0.95)}</defs>` + T(cx, cy - 46, an('a-pulse', 2.6, 0, `<ellipse rx="${f(W * 0.3)}" ry="${f(G * 0.3)}" fill="url(#cs8G)"/>`, '--lo:.55;--s:1.1')),
      ground: groundTop(W, H, G + 4, '#e8a070', 6) + `<rect y="${f(G + 12)}" width="${W}" height="${f(H)}" fill="#d89060"/>`
        + T(cx, cy + 6, nestBowl(W * 0.24)) + T(cx, cy, chest(true), 1.3 * k)
        + T(cx, cy - 64 * k, an('a-float', 2.4, 0, heart('#ff4d7a', 1.6) + T(10, -6, heart('#ff9ac6', 1.1)), '--a:-10px'))
        + [[0.42, 14, 1], [0.8, 12, 1.1], [0.88, 20, 1], [0.95, 8, 1], [0.06, -2, 0.5], [0.12, 16, 1], [0.76, -6, 0.8]].map(([x, y, sc], i) => T(W * x, G + y, keep[i], sc)).join(''),
      front: (P ? P(W * 0.26, G + 34, Math.min(W * 0.36, G * 0.42)) : '') + risers(r, 12, W * 0.5, cy - 40, cy, (i) => (i % 3 ? `<path d="${starPath(3)}" fill="#fff6c0"/>` : heart('#ff9ac6', 0.6)), 4, 7, `--dy:-${f(G * 0.7)}px;--sx:10px`).replace(/translate\((-?\d+(?:\.\d+)?) /g, (m, x) => `translate(${f(+x + cx - W * 0.25)} `)
        + Array.from({ length: 6 }, () => twinkle(r() * W, r() * G, 3, '#fff', 1 + r() * 2, -r() * 2, 0.1)).join(''),
    };
  },
};
// Le miniature (ferme, viewBox 0 0 100 100) e i fondi.
const STORY_ICON = {
  1: `<ellipse cx="50" cy="78" rx="40" ry="8" fill="#c48a5e" opacity=".5"/><g transform="translate(58 66) rotate(-8)">${parchment(34, 20)}</g><g transform="translate(44 70)"><path d="${cushionD}" fill="#ff8fb0" stroke="${STORY_INK}" stroke-width="2" transform="scale(.6)"/></g><circle cx="86" cy="58" r="4" fill="#fff6c0"/>`,
  2: `<rect x="10" y="10" width="16" height="84" fill="#7a5236"/><rect x="70" y="6" width="20" height="88" fill="#8a5e3c"/><ellipse cx="80" cy="46" rx="7" ry="9" fill="#3a2414"/><g transform="translate(80 49) scale(.6)">${owl}${owlEyes}</g><g transform="translate(40 36)">${whisper('#fff')}</g><g transform="translate(46 50)">${whisper('#fff')}</g><g transform="translate(50 92)">${mushroom('#ff5a5a', 1.1)}</g>`,
  3: '<rect width="100" height="100" fill="#4a3a7a" opacity=".25"/><circle cx="68" cy="30" r="12" fill="#fff4d0"/><rect y="56" width="100" height="44" fill="#3a4a8e"/><path d="M58 66 h20 M62 74 h12" stroke="#ffd6a0" stroke-width="3" stroke-linecap="round"/>' + [[20, 40], [34, 26], [46, 48], [82, 52], [26, 60], [12, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff59a" opacity=".5"/><circle cx="${x}" cy="${y}" r="2" fill="#fff59a"/>`).join(''),
  4: `<path d="M28 86 V48 Q28 22 56 22 Q84 22 84 48 V86Z" fill="#c8664a"/><path d="M42 86 V60 Q42 44 56 44 Q70 44 70 60 V86Z" fill="#ff8a3a"/><g transform="translate(30 40) rotate(-14)">${loaf(1.2)}</g><g transform="translate(78 16)"><path d="${starPath(7)}" fill="#fff"/></g><path d="M50 40 l2 -6 M60 38 l3 -5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
  5: '<path d="M4 30 Q50 52 96 30" stroke="#6b4a2a" stroke-width="1.6" fill="none"/>' + [[16, 36, '#ff6b8b'], [34, 42, '#ffd34d'], [52, 44, '#8fd3ff'], [70, 41, '#9dffb0'], [86, 35, '#c59dff']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y + 8}" rx="6" ry="8" fill="${c}"/>`).join('') + '<path d="M18 66 H82 L86 78 H14Z" fill="#ff8fb0"/><rect x="22" y="78" width="56" height="16" fill="#c0905a"/><g fill="#ffd34d"><circle cx="34" cy="70" r="4"/><circle cx="66" cy="70" r="4"/></g>',
  6: `<path d="M0 82 Q50 56 100 76 V100 H0Z" fill="#7cc862"/><g transform="translate(36 34) scale(1.3)">${kite('#ff6b8b', '#ffd34d')}</g><g transform="translate(74 22) scale(.9)">${kite('#a77bff', '#8fd3ff')}</g><path d="M6 60 q14 -6 28 0 M60 54 q12 -5 24 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  7: `<rect width="100" height="100" rx="12" fill="#24164a" opacity=".35"/><path d="M0 0 L12 22 L24 0 L36 16 L48 0 L60 20 L72 0 L84 14 L100 0Z" fill="#2e2058"/><g transform="translate(26 90)">${crystal('#6ae0e0', '#a0fff0', 1.1)}</g><g transform="translate(76 92)">${crystal('#d08aff', '#ffb8f0', 0.9)}</g><g transform="translate(56 42)">${dreamB(`<path d="${starPath(5)}" fill="#ffe680"/>`)}</g><g transform="translate(40 60) scale(.7)">${dreamB(heart('#ff9ac6', 0.7))}</g>`,
  8: `<g transform="translate(50 50)">${rays(46, 12, '#fff3c4', 0.6)}</g><g transform="translate(50 80)">${nestBowl(36)}</g><g transform="translate(50 76) scale(1.05)">${chest(true)}</g><g transform="translate(50 30) scale(1.6)">${heart('#ff4d7a')}</g>`,
};
const STORY_BG = { 1: ['#f6d6c4', '#e2a898'], 2: ['#b4e2cf', '#fbf6df'], 3: ['#2c2a6a', '#d8809a', '#ffc49a'], 4: ['#ffe4bc', '#f6bc86'], 5: ['#ffcfe4', '#fff8ec'], 6: ['#5ab8f6', '#e8f7ff'], 7: ['#120a2a', '#3a2668'], 8: ['#ffe6a0', '#ffb6b0'] };
export const STORY_ART = Object.fromEntries(Object.keys(STORY_DRAW).map(n => [n, { icon: STORY_ICON[n], draw: STORY_DRAW[n], bg: STORY_BG[n] }]));
// Il numero del capitolo di una carta della storia (0 se non lo è): 'storia:<n>'.
export function storyChapterOf(card) {
  if (!card) return 0;
  const m = /^storia:(\d+)$/.exec(String(card.id || ''));
  const n = m ? +m[1] : (card.set === 'storia' || card.kind === 'storia') ? +(card.chapter || card.n) || 0 : 0;
  return STORY_DRAW[n] ? n : 0;
}
// Gli strati della scena del capitolo n. o: { pet (id specie o { species, form, age }), A (disegni), box: { W, H, G } }
export function storyLayers(n, o = {}) {
  const d = STORY_DRAW[n];
  if (!d) return null;
  const B = o.box || SCENE_BOX.full;
  const P = o.pet ? petEmbed(o.A || A0, o.pet) : null;
  return d(B.W, B.H, B.G, prng(seedOf(`storia:${n}`)), P);
}
// La scena come HTML (gli strati in parallasse, come nelle carte): per l'interfaccia della storia.
export function storySceneHTML(n, o = {}) {
  const B = o.box || SCENE_BOX.full;
  const L = storyLayers(n, o);
  return L ? suffixIds(layersHTML(L, B), o.suffix || '-st') : '';
}

// Il vostro cucciolo dentro una scena (piedi in x,y; larghezza w). pet = id della specie o { species, form, age }.
function petEmbed(A, pet) {
  const sp = pet && (typeof pet === 'string' ? pet : pet.species);
  if (!sp || !S.SPECIES[sp]) return null;
  let m = '';
  try { m = A.petMarkup(sp, 'happy', { plain: true, form: (pet && pet.form) || null, age: (pet && pet.age) || undefined }); } catch (err) { console.error(err); return null; }
  return (x, y, w) => { const h = w * 136 / 144; return `<svg x="${f(x - w / 2)}" y="${f(y - h * 126 / 136)}" width="${f(w)}" height="${f(h)}" viewBox="-12 -16 144 136" overflow="visible">${m}</svg>`; };
}

const layersHTML = (L, B, list = ['sky', 'far', 'mid', 'ground', 'front']) => {
  const dp = { sky: 0.1, far: 0.3, mid: 0.55, ground: 0.8, front: 1.25 };
  return list.map(k => `<div class="cd-l" style="--dp:${dp[k]}"><svg viewBox="0 0 ${B.W} ${B.H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${L[k] || ''}</svg></div>`).join('');
};
const EMPTY_L = { sky: '', far: '', mid: '', ground: '', front: '' };
const ribHTML = (o) => (o.isNew ? '<div class="cd-rib">Nuova!</div>' : o.gift ? `<div class="cd-rib gift">Regalo di ${escH(typeof o.gift === 'string' ? o.gift : o.gift.name || '')}</div>` : '');

// La carta grande di qualunque carta del catalogo (stringa HTML). ui serve solo per ui.A (i disegni): va bene anche { }.
export function bigCardHTML(ui, cardId, opts = {}) {
  const card = CL.cardById(cardId);
  if (!card) return '';
  const A = artOf(ui), fr = catalogFrame(card);
  if (card.kind === 'specie') {
    const sp = card.species, v = card.variant;
    const d = cardData(sp, opts);
    d.rarity = card.rarity; d.frame = fr; d.number = { n: card.n, total: TOT(), text: numText(card) };
    const o = { ...opts, A };
    if (v === 'holo') {
      o.petSvg = suffixIds(A.petMarkup(sp, opts.expr || 'happy', { form: opts.form || null, age: opts.age || undefined, colors: HOLO_COLORS[sp] }), '-holo');
      o.mark = '<span class="cd-mark holo">Olografica</span>';
    } else if (v === 'arte') {
      const th = ARTE[sp] || ARTE.briciola, p = th.pose || {};
      d.scene = th.name;
      try { o.layers = arteLayers(sp); } catch (err) { console.error(err); o.layers = EMPTY_L; }
      o.petSvg = (p.under || '') + A.petMarkup(sp, th.expr, { form: opts.form || null, age: opts.age || undefined, party: !!p.party }) + (p.over || '');
      o.petBox = poseBox(p); o.calm = th.expr === 'sleep'; o.petRot = p.rot || 0;
      o.mark = '<span class="cd-mark arte">Arte speciale</span>';
    }
    return cardHTML(ui, d, o);
  }
  const isPlace = card.kind === 'luogo', B = SCENE_BOX.full, chap = storyChapterOf(card);
  let L;
  try { L = chap ? storyLayers(chap, { A, pet: opts.pet }) : isPlace ? placeLayers(card.place) : momentLayers(card.moment, petEmbed(A, opts.pet)); } catch (err) { console.error(err); L = null; }
  const foil = fr.foil !== 'none' ? `<div class="cd-foil f-${fr.foil}"><i class="fa"></i><i class="fc"></i><i class="fb"></i></div>` : '';
  return `<div class="cd-card cd-pm ${fr.cls}" role="img" aria-label="Carta: ${escH(card.label)}"><div class="cd-art full">${layersHTML(L || EMPTY_L, B)}</div>
    <div class="cd-full-top"><span class="cd-name">${escH(card.label)}</span>${R.badge(card.rarity)}</div>
    <div class="cd-full-bot"><div class="cd-blurb">${escH(card.blurb || '')}</div>
      <div class="cd-foot"><span>${escH(setLabel(card))}</span><span class="cd-num">N. ${numText(card)}</span></div></div>${ribHTML(opts)}${foil}</div>`;
}

// ---------- la miniatura per il raccoglitore ----------
const _tone = new Map(), _thumb = new Map();
function sceneTone(sp) {
  if (_tone.has(sp)) return _tone.get(sp);
  let t = { stops: ['#e8dff5', '#fff'], gr: '#cbbbe0' };
  try {
    const L = sceneLayers(sp, false);
    const stops = [...L.sky.matchAll(/stop-color="(#[0-9a-fA-F]{3,6})"/g)].slice(0, 4).map(m => m[1]);
    const g = /fill="(#[0-9a-fA-F]{3,6})"/.exec(L.ground);
    if (stops.length >= 2) t = { stops, gr: g ? g[1] : t.gr };
  } catch (err) { console.error(err); }
  _tone.set(sp, t);
  return t;
}
const bgCss = (stops, gr) => `${gr ? `linear-gradient(transparent 74%, ${gr} 74%), ` : ''}linear-gradient(${stops.join(', ')})`;
function thumbArt(A, card) {
  const key = card.id + (A === A0 ? '' : '*');
  if (_thumb.has(key)) return _thumb.get(key);
  let out;
  if (card.kind === 'specie') {
    const sp = card.species, v = card.variant, th = v === 'arte' ? ARTE[sp] : null, p = (th && th.pose) || {};
    const tone = th ? { stops: th.bg, gr: th.gr } : sceneTone(sp);
    let pet = '';
    try { pet = A.petMarkup(sp, th ? th.expr : 'happy', { plain: true, party: !!p.party, colors: v === 'holo' ? HOLO_COLORS[sp] : undefined }); } catch (err) { console.error(err); }
    if (v === 'holo') pet = suffixIds(pet, '-holo');
    out = { bg: bgCss(tone.stops, tone.gr), svg: `<svg class="ct-pet" viewBox="-12 -16 144 136" aria-hidden="true">${p.under || ''}${pet}${p.over || ''}</svg>`, extra: v === 'holo' ? '<i class="ct-holo"></i>' : '' };
  } else {
    const chap = storyChapterOf(card);
    const def = chap ? STORY_ART[chap] : card.kind === 'luogo' ? PLACE_ART[card.place] : MOMENT_ART[card.moment];
    out = { bg: bgCss(def.bg, null), svg: `<svg class="ct-ico" viewBox="0 0 100 100" aria-hidden="true">${def.icon}</svg>`, extra: '' };
  }
  _thumb.set(key, out);
  return out;
}
// La miniatura: opts { missing, count, isNew, gift (nome o { name }) }. Larghezza: variabile CSS --tw (96px).
export function cardThumb(ui, cardId, opts = {}) {
  const card = CL.cardById(cardId);
  if (!card) return '';
  const fr = catalogFrame(card), id = escH(card.id);
  const n = `<span class="ct-n">${card.n}</span>`;
  const gem = card.secret && opts.missing ? '' : `<i class="ct-gem" style="background:${R.color(card.rarity)}"></i>`;
  if (opts.missing) {
    return `<div class="ct ct-miss" data-card-id="${id}" role="img" aria-label="Carta n. ${card.n}: da trovare">${n}<span class="ct-q">?</span><span class="ct-set">${escH(setLabel(card))}</span>${gem}</div>`;
  }
  let a;
  try { a = thumbArt(artOf(ui), card); } catch (err) { console.error(err); a = { bg: '#eee', svg: '', extra: '' }; }
  const cnt = opts.count > 1 ? `<span class="ct-x">×${Math.floor(opts.count)}</span>` : '';
  const nw = opts.isNew ? '<span class="ct-new">Nuova!</span>' : '';
  const gn = opts.gift ? (typeof opts.gift === 'string' ? opts.gift : opts.gift.name || '') : '';
  const gift = opts.gift ? `<span class="ct-gift">${gn ? `Regalo di ${escH(gn)}` : 'Regalo!'}</span>` : '';
  const tag = card.variant === 'holo' ? '<span class="ct-tag holo">✦</span>' : card.variant === 'arte' ? '<span class="ct-tag arte">★</span>' : '';
  return `<div class="ct ct-${fr.cls.split(' ')[0]}" data-card-id="${id}" role="img" aria-label="${escH(card.label)}, ${escH(setLabel(card))}, ${escH(R.label(card.rarity))}, n. ${card.n}">`
    + `<div class="ct-art" style="background:${a.bg}">${a.svg}${a.extra}</div><div class="ct-lab">${escH(card.label)}</div>${n}${tag}${gem}${cnt}${nw}${gift}</div>`;
}

const CSS2 = `
/* tappa 20: cornici nuove (leggendaria, arte speciale), lamina olografica, segni */
.cd-card.leg { --fr: linear-gradient(135deg, #fff3c4, #f2c14e 20%, #fffbe6 38%, #d99a1f 58%, #fff0b3 78%, #c88a12); --ed: #c88a12; }
.cd-card.arte { --fr: linear-gradient(135deg, #f4f6fa, #c9ced8 18%, #fff6d6 34%, #e2b64a 50%, #f8f9fc 66%, #b9c0cc 82%, #ffe7a0); --ed: #b9c0cc; }
.cd-card.shine::after { content: ''; position: absolute; inset: 0; z-index: 7; pointer-events: none; border-radius: inherit;
  background: linear-gradient(105deg, transparent 38%, rgba(255,250,220,.0) 42%, rgba(255,250,220,.75) 50%, rgba(255,250,220,0) 58%, transparent 62%);
  transform: translateX(-110%); animation: cdShine 3.6s ease-in-out infinite; mix-blend-mode: overlay; }
.cd-card.shine { box-shadow: 0 1.1em 2.4em rgba(0,0,0,.5), 0 0 0 .08em rgba(255,255,255,.25) inset, 0 0 1.6em rgba(255,200,80,.55); }
@keyframes cdShine { 0% { transform: translateX(-110%); } 55%, 100% { transform: translateX(110%); } }
.f-holo .fa { background: repeating-linear-gradient(125deg, rgba(255,80,160,0) 0%, rgba(255,90,160,.8) 3%, rgba(255,220,90,.8) 6%, rgba(90,255,170,.8) 9%, rgba(90,200,255,.8) 12%, rgba(170,110,255,.8) 15%, rgba(255,80,160,0) 18%, rgba(255,80,160,0) 34%); mix-blend-mode: overlay; opacity: .36; }
.f-holo .fc { background: radial-gradient(circle, #fff 0 .05em, transparent .09em) 0 0 / .7em .8em, radial-gradient(circle, rgba(255,255,255,.8) 0 .04em, transparent .08em) .35em .4em / .7em .8em; mix-blend-mode: overlay; opacity: .6; }
.f-holo .fb { background: radial-gradient(circle at 50% 50%, rgba(255,255,255,.5), rgba(255,255,255,0) 22%); }
.f-leg .fa { background: repeating-linear-gradient(120deg, rgba(255,220,120,0) 0 5%, rgba(255,214,110,.6) 8%, rgba(255,250,215,.95) 10%, rgba(255,160,200,.5) 12%, rgba(140,220,255,.45) 14%, rgba(255,220,120,0) 17% 26%); mix-blend-mode: color-dodge; opacity: .32; }
.f-leg .fc { background: radial-gradient(circle, rgba(255,246,200,.95) 0 .06em, transparent .1em) 0 0 / .9em 1em; mix-blend-mode: overlay; opacity: .8; }
.cd-mark { position: absolute; z-index: 6; right: 1.2em; top: 3.4em; font: 800 .6em/1 Nunito, sans-serif; padding: .45em .9em; border-radius: 99px; color: #2b1838; letter-spacing: .03em; box-shadow: 0 .2em .5em rgba(0,0,0,.25); }
.cd-card.arte .cd-mark, .cd-card.epic .cd-mark, .cd-card.vr .cd-mark, .cd-card.leg .cd-mark { top: 4.4em; }
.cd-mark.holo { background: linear-gradient(90deg, #ff9ad5, #ffd36e, #9dffb0, #8fd3ff, #c59dff); }
.cd-mark.arte { background: linear-gradient(90deg, #f4f6fa, #e2b64a, #f8f9fc); }
.cd-rib.gift { background: #8a5cf6; }
.cd-pm .cd-full-bot { font-size: .9em; padding-top: 3em; }
.cd-pm .cd-blurb { font-size: 1.05em; line-height: 1.3; }
.cd-bob.calm { animation: cdCalm 4.6s ease-in-out infinite; }
@keyframes cdCalm { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.02, .975); } }
.cd-rot { width: 100%; height: 100%; transform-origin: 50% 92%; }
/* la miniatura del raccoglitore (cardThumb): larghezza con --tw */
.ct { --tw0: var(--tw, 96px); position: relative; width: var(--tw0); aspect-ratio: 63 / 88; font-size: calc(var(--tw0) / 10); border-radius: .75em; padding: .36em;
  display: flex; flex-direction: column; gap: .26em; overflow: hidden; color: ${INK}; font-family: Nunito, sans-serif; background: var(--fr, #eee); box-sizing: border-box;
  box-shadow: 0 .25em .6em rgba(43,24,56,.22), 0 0 0 .06em rgba(255,255,255,.4) inset; contain: layout paint; -webkit-user-select: none; user-select: none; text-align: left; }
.ct, .ct * { animation: none !important; transition: none !important; }
.ct.ct-t0 { --fr: linear-gradient(160deg, #fffafc, #e8d8e8); }
.ct.ct-t1 { --fr: linear-gradient(160deg, #f4fff7, #b9e6c9); }
.ct.ct-t2 { --fr: linear-gradient(160deg, #f0f9ff, #a8d4f4 55%, #e7f3ff); }
.ct.ct-epic { --fr: linear-gradient(135deg, #fff6c9, #e6b33a 24%, #fff3b8 46%, #b8801a 72%, #ffe38a); }
.ct.ct-vr { --fr: linear-gradient(135deg, #ff9ad5, #ffd36e 25%, #9dffb0 50%, #8fd3ff 75%, #c59dff); }
.ct.ct-leg { --fr: linear-gradient(135deg, #fff3c4, #f2c14e 20%, #fffbe6 38%, #d99a1f 58%, #fff0b3 78%, #c88a12); box-shadow: 0 .25em .6em rgba(43,24,56,.22), 0 0 .8em rgba(255,190,60,.6); }
.ct.ct-arte { --fr: linear-gradient(135deg, #f4f6fa, #c9ced8 18%, #fff6d6 34%, #e2b64a 50%, #f8f9fc 66%, #b9c0cc 82%, #ffe7a0); }
.ct-art { position: relative; flex: 1; min-height: 0; border-radius: .5em; overflow: hidden; box-shadow: 0 0 0 .1em rgba(255,255,255,.6); }
.ct-art svg { position: absolute; display: block; overflow: visible; }
.ct-pet { left: 6%; width: 88%; bottom: 3%; height: auto; aspect-ratio: 144 / 136; }
.ct-ico { left: 12%; top: 10%; width: 76%; height: 76%; }
.ct-holo { position: absolute; inset: 0; background: linear-gradient(125deg, rgba(255,90,160,.0) 10%, rgba(255,90,160,.45) 25%, rgba(255,220,90,.45) 38%, rgba(90,255,170,.4) 52%, rgba(90,200,255,.45) 66%, rgba(170,110,255,.45) 80%, transparent 92%); mix-blend-mode: overlay; }
.ct-lab { font: 600 1.12em/1.1 Fredoka, Nunito, sans-serif; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 .2em .1em; }
.ct-n { position: absolute; left: .7em; top: .7em; font: 800 .8em/1 Nunito, sans-serif; background: rgba(255,255,255,.85); color: ${INK}; border-radius: 99px; padding: .22em .45em; }
.ct-gem { position: absolute; right: .75em; bottom: 2.05em; width: .7em; height: .7em; border-radius: 50%; box-shadow: 0 0 0 .14em #fff; }
.ct-tag { position: absolute; right: .7em; top: .66em; font: 800 .9em/1 Nunito, sans-serif; width: 1.5em; height: 1.5em; display: grid; place-items: center; border-radius: 50%; color: #fff; text-shadow: 0 0 .2em rgba(0,0,0,.4); }
.ct-tag.holo { background: linear-gradient(135deg, #ff9ad5, #ffd36e, #9dffb0, #8fd3ff); }
.ct-tag.arte { background: linear-gradient(135deg, #c9ced8, #e2b64a); }
.ct-x { position: absolute; right: .6em; top: 2.5em; font: 800 .85em/1 Nunito, sans-serif; background: ${INK}; color: #fff; border-radius: 99px; padding: .25em .45em; }
.ct-new { position: absolute; left: -2.2em; bottom: 3.1em; width: 8em; transform: rotate(-30deg); background: #ff4d7a; color: #fff; text-align: center; font: 800 .78em/1.7 Nunito, sans-serif; box-shadow: 0 .1em .3em rgba(0,0,0,.25); }
.ct-gift { position: absolute; left: .36em; right: .36em; bottom: 2.45em; background: #8a5cf6; color: #fff; text-align: center; font: 800 .72em/1.6 Nunito, sans-serif; border-radius: .3em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 .3em; }
.ct.ct-miss { background: radial-gradient(circle at 50% 45%, #a77bff, #5b33b8 60%, #2d1466); color: #fff; align-items: center; justify-content: center; }
.ct-miss::before { content: ''; position: absolute; inset: .4em; border-radius: .5em; border: .12em solid rgba(255,227,138,.75); background: radial-gradient(circle, rgba(255,255,255,.14) 0 .12em, transparent .16em) 0 0 / 1.2em 1.2em; }
.ct-q { position: relative; font: 700 4em/1 Fredoka, Nunito, sans-serif; color: rgba(255,255,255,.9); text-shadow: 0 .05em .2em rgba(0,0,0,.4); }
.ct-set { position: relative; font: 800 .72em/1.2 Nunito, sans-serif; opacity: .85; text-align: center; padding: 0 .6em; }
.ct-miss .ct-n { background: rgba(255,255,255,.2); color: #fff; }
.ct-miss .ct-gem { bottom: .9em; right: 50%; margin-right: -.35em; }
/* la bustina da 5 */
.pk5-card.enter { transform: translateX(115%) rotate(10deg) scale(.9); opacity: 0; transition: none; }
.pk5-card.leave { transition: transform .4s cubic-bezier(.5,0,.8,.4), opacity .4s; transform: translateX(-125%) rotate(-12deg) scale(.9); opacity: 0; }
.pk5-card.leave-r { transition: transform .4s cubic-bezier(.5,0,.8,.4), opacity .4s; transform: translateX(125%) rotate(12deg) scale(.9); opacity: 0; }
.pk-glow.leg { box-shadow: 0 0 2.8em .9em #ffc23d, 0 0 5em 1.6em rgba(255,240,180,.8), 0 0 0 .24em #fff3c4 inset; }
.pk-burst.leg { background: repeating-conic-gradient(rgba(255,214,90,.85) 0 5deg, transparent 5deg 10deg, rgba(255,250,215,.8) 10deg 15deg, transparent 15deg 22deg); }
.pk5-dots { display: flex; gap: 7px; justify-content: center; min-height: 8px; position: relative; z-index: 2; }
.pk5-dots i { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,.25); }
.pk5-dots i.on { background: #fff; }
.pk5-sum { --tw: min(28vw, 118px); display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: min(94vw, 680px); position: relative; z-index: 2; padding: 4px; }
.pk5-sum[hidden] { display: none; }
.pk5-th { border: 0; padding: 0; background: none; border-radius: .9em; cursor: pointer; animation: pk5In .45s cubic-bezier(.2,1.4,.4,1) var(--dl, 0ms) both; }
@keyframes pk5In { from { transform: translateY(30px) scale(.7); opacity: 0; } }
.cd-still .pk5-th { animation: none; }
`;

// Apre qualunque carta del catalogo, grande e animata (stessa scena di openCard: inclinazione, lamina, chiusura).
// opts: { pet (per i momenti: id della specie o { species, form, age }), name, form, age, fresh|isNew, gift (nome),
//         missing (dorso con "?"), how (come si trova, sotto il dorso), locked, bar (default true: lascia ~100px sotto
//         la carta per la barra dei pulsanti dell'interfaccia; false = carta più grande), onClose }
// Ritorna { ov, close }: ov è l'overlay (.cd-ov), dove l'interfaccia può aggiungere la sua barra.
export function openCatalogCard(ui, cardId, opts = {}) {
  const card = CL.cardById(cardId);
  if (!card) return null;
  const o = { ...opts, isNew: !!(opts.isNew || opts.fresh) };
  const reserve = opts.bar === false ? 0 : 100;
  if (opts.missing) {
    const lock = opts.locked ?? card.secret;
    const cap = `<div class="cd-unk-cap">${lock ? '' : `${R.badge(card.rarity)}<br>`}${escH(lock ? 'Una carta segreta' : `${setLabel(card)} · N. ${numText(card)}`)}<br>${escH(opts.how || 'Non l\'avete ancora trovata.')}</div>`;
    return openBig(ui, backHTML(true), 'Carta da trovare', o, cap, reserve);
  }
  return openBig(ui, bigCardHTML(ui, cardId, o), `Carta: ${card.label}`, o, '', reserve);
}

// ---------- la bustina da 5 ----------
const packBody = (title, sub) => PACK_BODY.replace('Busta della nascita<br>1 carta · ' + IDS.length + ' da collezionare', `${escH(title)}<br>${escH(sub)}`);

// Apre una bustina di carte del catalogo: si strappa come openPack, poi le carte una alla volta (tocca o scorri),
// alla fine il riepilogo con "Fatto". done() è chiamata sempre, una volta sola (anche con "Salta" o in caso di errore).
// opts: { fresh: [id nuovi], title, dust (polvere guadagnata, solo da mostrare), pet (per i momenti) }
export function openPackOf(ui, cardIds, done, opts = {}) {
  let finished = false, P = null;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (P) {
      if (st.pack === P) st.pack = null;
      try { P.ctl && P.ctl.stop(); } catch { /* */ }
      P.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
      removeEventListener('resize', P.onResize);
      removeEventListener('keydown', P.onKey);
      try { P.ov.classList.add('out'); setTimeout(() => P.ov.remove(), 220); } catch { /* */ }
    }
    try { done && done(); } catch (err) { console.error(err); }
  };
  try {
    if (st.pack) { finish(); return false; }
    const cards = (Array.isArray(cardIds) ? cardIds : []).map(id => CL.cardById(id)).filter(Boolean);
    if (!cards.length) { finish(); return false; }
    closeCurrent(true);
    const fresh = new Set(Array.isArray(opts.fresh) ? opts.fresh : []);
    const still = reduced(), title = String(opts.title || 'Bustina');
    const cOpts = opts.pet ? { pet: opts.pet } : {};
    const ov = document.createElement('div');
    ov.className = `cd-ov pk-ov pk5-ov${still ? ' cd-still' : ''}`;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', title);
    ov.innerHTML = `<div class="pk-cap"><b>${escH(title)}</b><span>${cards.length} carte da scoprire</span></div>
      <div class="cd-stage pk5-stage"><div class="pk-burst"></div>
        <div class="pk-pack"><div class="pk-top">${PACK_TOP}</div><div class="pk-body">${packBody(title, `${cards.length} carte · ${TOT()} da collezionare`)}<div class="pk-shine"><i></i></div></div><div class="pk-line"></div><div class="pk-cut"></div></div>
      </div>
      <div class="pk5-sum" hidden></div>
      <div class="cd-hint pk-hint">Scorri il dito sulla linea per strapparla (o toccala)</div>
      <div class="pk5-dots" aria-hidden="true">${cards.map(() => '<i></i>').join('')}</div>
      <div class="cd-tools pk-tools"></div>
      <button type="button" class="pk-skip">Salta</button>`;
    document.body.appendChild(ov);
    const $ = (q) => ov.querySelector(q);
    const stage = $('.cd-stage'), pack = $('.pk-pack'), burst = $('.pk-burst'), cap = $('.pk-cap'), hint = $('.pk-hint'), tools = $('.pk-tools'), sum = $('.pk5-sum'), cutEl = $('.pk-cut');
    const dots = [...ov.querySelectorAll('.pk5-dots i')];
    P = { ov, ctl: null, timers: [], onResize: () => sizeStage(stage, 175), onKey: null };
    st.pack = P;
    P.onResize();
    addEventListener('resize', P.onResize);
    const later = (fn, ms) => { P.timers.push(setTimeout(() => { if (finished) return; try { fn(); } catch (err) { console.error(err); finish(); } }, ms)); };
    const beep = (...a) => { try { ui.beep(...a); } catch { /* */ } };
    let i = -1, ready = false, cur = null, torn = false, inSum = false;

    const sparks = (n, colors) => {
      for (let k = 0; k < n; k++) {
        const s = document.createElement('div');
        s.className = 'pk-sp';
        const a = Math.random() * Math.PI * 2, dist = 6 + Math.random() * 10;
        s.style.setProperty('--dx', `${f(Math.cos(a) * dist, 2)}em`);
        s.style.setProperty('--dy', `${f(Math.sin(a) * dist, 2)}em`);
        s.style.animationDelay = `${f(Math.random() * 0.25, 2)}s`;
        s.innerHTML = STAR_SVG(colors[k % colors.length]);
        stage.appendChild(s);
        P.timers.push(setTimeout(() => s.remove(), 1700));
      }
    };
    const flash = (cls) => {
      const el = document.createElement('div');
      el.className = `pk-flash ${cls}`;
      ov.appendChild(el);
      void el.offsetWidth; el.classList.add('go');
      P.timers.push(setTimeout(() => el.remove(), 800));
    };
    const isBig = (k) => k === 'epic' || k === 'vr' || k === 'leg';

    const makeCard = (c) => {
      const el = document.createElement('div');
      el.className = 'pk-flip pk5-card';
      el.innerHTML = `<div class="pk-glow ${catalogFrame(c).kind}"></div><div class="pk-spin"><div class="pk-face pk-back">${backHTML(false)}</div><div class="pk-face pk-front"><div class="cd-tilt">${bigCardHTML(ui, c.id, { ...cOpts, isNew: fresh.has(c.id) })}</div></div></div>`;
      stage.insertBefore(el, stage.querySelector('.pk-pack'));
      return el;
    };
    const showCard = (k) => {
      if (inSum || !cur) return;
      i = k; ready = false;
      const c = cards[k], fr = catalogFrame(c);
      dots.forEach((d, j) => d.classList.toggle('on', j <= k));
      const el = k === 0 && cur && cur.el ? cur.el : makeCard(c);
      cur = { el, c, fr, tiltEl: null };
      burst.className = `pk-burst ${fr.kind}`;
      cap.innerHTML = `<b>Carta ${k + 1} di ${cards.length}</b>`;
      hint.textContent = '';
      if (still) { el.classList.add('center'); reveal(); return; }
      if (k > 0) { el.classList.add('enter'); void el.offsetWidth; el.classList.remove('enter'); el.classList.add('center'); }
      later(buildUp, k === 0 ? 0 : 420);
    };
    const buildUp = () => {
      if (inSum || !cur) return;
      const { el, fr } = cur, kind = fr.kind;
      if (isBig(kind) || kind === 't2') { el.querySelector('.pk-glow').classList.add('on'); burst.classList.add('on'); }
      if (isBig(kind)) {
        el.classList.add('pk-shake');
        cap.innerHTML = `<b>${kind === 'leg' ? 'Qualcosa di leggendario…' : kind === 'vr' ? 'Qualcosa di rarissimo…' : 'Qualcosa di speciale…'}</b>`;
        const notes = kind === 'leg' ? [392, 440, 494, 523, 587, 659, 698, 784] : [392, 440, 494, 523, 587, 659];
        notes.forEach((fq, j) => beep(fq, 0.12, 'triangle', 0.035, j * (kind === 'leg' ? 0.2 : 0.2)));
      }
      later(reveal, kind === 'leg' ? 1900 : isBig(kind) ? 1400 : kind === 't2' ? 600 : 240);
    };
    const reveal = () => {
      if (inSum || !cur) return;
      const { el, c, fr } = cur, kind = fr.kind, big = isBig(kind);
      const spin = el.querySelector('.pk-spin');
      if (!still) spin.classList.add('flipped');
      el.querySelector('.pk-glow').classList.remove('on'); el.classList.remove('pk-shake');
      const colors = kind === 'leg' ? ['#ffd34d', '#fff6c0', '#ffb347', '#ff9ad5', '#8fd3ff'] : kind === 'vr' ? ['#ff9ad5', '#ffd36e', '#9dffb0', '#8fd3ff', '#c59dff'] : kind === 'epic' ? ['#ffd34d', '#ffe9a6', '#ffb347'] : ['#fff', '#ffe9a6'];
      later(() => {
        if (big && !still) { flash(kind === 'vr' ? 'rb' : 'gold'); sparks(kind === 'leg' ? 34 : kind === 'vr' ? 26 : 18, colors); if (kind === 'leg') later(() => { flash('gold'); sparks(16, colors); }, 420); }
        else if (kind === 't2' && !still) sparks(10, ['#bfe8ff', '#fff']);
        if (kind === 'leg') [523, 659, 784, 1046, 1318, 1046, 1318, 1568, 2093].forEach((fq, j) => beep(fq, 0.2, 'triangle', 0.05, j * 0.12));
        else if (kind === 'vr') [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((fq, j) => beep(fq, 0.18, 'triangle', 0.05, j * 0.12));
        else if (kind === 'epic') [523, 659, 784, 1046, 1318].forEach((fq, j) => beep(fq, 0.16, 'triangle', 0.05, j * 0.1));
        else if (fresh.has(c.id)) { try { ui.sfx.hatch(); } catch { /* */ } } else { try { ui.sfx.pop(); } catch { /* */ } }
      }, still ? 0 : 380);
      later(() => {
        spin.classList.add('flat');
        if (!big) burst.classList.remove('on');
        cur.tiltEl = el.querySelector('.pk-front .cd-tilt');
        P.ctl = tilter(stage, cur.tiltEl, { autoOrientation: true });
        cap.innerHTML = `<b>${escH(c.label)}</b><span>${R.badge(c.rarity)} ${escH(setLabel(c))}${fresh.has(c.id) ? ' <span class="new">Nuova!</span>' : ''}</span>`;
        hint.textContent = i < cards.length - 1 ? `Tocca o scorri per la prossima · ${i + 1}/${cards.length}` : 'Tocca per vederle tutte';
        ready = true;
      }, still ? 0 : 850);
    };
    const next = (dir = 'l') => {
      if (!ready || finished || inSum) return;
      ready = false;
      try { ui.sfx.tap(); } catch { /* */ }
      if (P.ctl) { P.ctl.stop(); P.ctl = null; }
      const el = cur && cur.el;
      burst.classList.remove('on');
      if (el) { if (still) el.remove(); else { el.classList.add(dir === 'r' ? 'leave-r' : 'leave'); later(() => el.remove(), 400); } }
      if (i + 1 < cards.length) later(() => showCard(i + 1), still ? 0 : 280);
      else later(summary, still ? 0 : 320);
    };
    const summary = () => {
      if (finished || inSum) return;
      inSum = true; ready = false; torn = true;
      if (P.ctl) { P.ctl.stop(); P.ctl = null; }
      stage.remove(); hint.remove();
      const dw = $('.pk5-dots'); if (dw) dw.remove();
      const sk = $('.pk-skip'); if (sk) sk.remove();
      const nNew = cards.filter(c => fresh.has(c.id)).length;
      const dust = +opts.dust > 0 ? ` · +${Math.floor(+opts.dust)} ✦` : '';
      cap.innerHTML = `<b>${escH(title)}</b><span>${nNew ? `${nNew === 1 ? 'Una carta nuova' : `${nNew} carte nuove`}!` : 'Nessuna nuova questa volta'}${dust}</span>`;
      sum.innerHTML = cards.map((c, k) => `<button type="button" class="pk5-th" data-k="${k}" style="--dl:${k * 70}ms" aria-label="Apri ${escH(c.label)}">${cardThumb(ui, c.id, { isNew: fresh.has(c.id) })}</button>`).join('');
      sum.hidden = false;
      tools.innerHTML = '<button type="button" class="btn pk-go">Fatto</button>';
      tools.querySelector('.pk-go').addEventListener('click', (e) => { e.stopPropagation(); try { ui.sfx.tap(); } catch { /* */ } finish(); });
      sum.addEventListener('click', (e) => {
        const b = e.target.closest('.pk5-th');
        if (!b) return;
        e.stopPropagation();
        const c = cards[+b.dataset.k];
        if (c) openCatalogCard(ui, c.id, { ...cOpts, isNew: fresh.has(c.id), bar: false });
      });
      try { ui.sfx.ding(); } catch { /* */ }
    };
    const skip = () => {
      if (finished || inSum) return;
      clearInterval(wig);
      summary();
    };

    // lo strappo (come openPack)
    const wig = setInterval(() => { if (finished || torn) { clearInterval(wig); return; } pack.classList.remove('wiggle'); void pack.offsetWidth; pack.classList.add('wiggle'); }, 2600);
    P.timers.push(wig);
    try { ui.sfx.ding(); } catch { /* */ }
    let drag = null;
    pack.addEventListener('pointerdown', (e) => {
      if (torn) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, max: 0 };
      try { pack.setPointerCapture(e.pointerId); } catch { /* */ }
    });
    pack.addEventListener('pointermove', (e) => {
      if (!drag || torn || e.pointerId !== drag.id) return;
      const w = pack.getBoundingClientRect().width;
      const k = clamp(Math.abs(e.clientX - drag.x) / (w * 0.55), 0, 1);
      if (k > drag.max) { drag.max = k; cutEl.style.setProperty('--cut', k.toFixed(3)); if (Math.random() < 0.3) beep(1400 + k * 900, 0.02, 'square', 0.012); }
      if (k >= 1) tear();
    });
    const upPack = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y), wasMax = drag.max;
      drag = null;
      if (torn) return;
      if (e.type === 'pointerup' && (moved < 12 || wasMax > 0.45)) tear();
      else cutEl.style.setProperty('--cut', '0');
    };
    pack.addEventListener('pointerup', upPack);
    pack.addEventListener('pointercancel', upPack);
    function tear() {
      if (torn) return;
      torn = true;
      clearInterval(wig);
      hint.textContent = '';
      cap.innerHTML = '<b>Ecco le carte…</b>';
      $('.pk-top').classList.add('torn');
      $('.pk-line').style.opacity = '0'; cutEl.style.opacity = '0';
      [900, 700, 520, 380].forEach((fq, j) => beep(fq, 0.035, 'square', 0.025, j * 0.03));
      beep(180, 0.25, 'sawtooth', 0.012, 0.05);
      const el = makeCard(cards[0]);
      cur = { el };
      if (still) { pack.remove(); showCard(0); return; }
      later(() => { el.classList.add('rise'); try { ui.sfx.pop(); } catch { /* */ } }, 300);
      later(() => { pack.classList.add('gone'); el.classList.add('center'); }, 1050);
      later(() => pack.remove(), 1750);
      later(() => showCard(0), 1650);
    }

    // tocco o scorrimento: la prossima; trascinare piano sulla carta la inclina
    let pd = null;
    ov.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!ready || inSum || (e.target.closest && e.target.closest('button'))) return;
      pd = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), onCard: !!(cur && cur.tiltEl && e.target.closest && e.target.closest('.pk5-card')) };
      if (pd.onCard && P.ctl) { try { ov.setPointerCapture(e.pointerId); } catch { /* */ } P.ctl.active = true; P.ctl.point(e); P.ctl.kick(); }
    });
    ov.addEventListener('pointermove', (e) => { if (pd && e.pointerId === pd.id && pd.onCard && P.ctl) P.ctl.point(e); });
    const upOv = (e) => {
      if (!pd || e.pointerId !== pd.id) return;
      const p = pd; pd = null;
      if (P.ctl) { P.ctl.active = false; P.ctl.tx = 0; P.ctl.ty = 0; }
      if (e.type !== 'pointerup') return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, fast = performance.now() - p.t < 450;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2 && (fast || !p.onCard)) next(dx > 0 ? 'r' : 'l');
      else if (Math.hypot(dx, dy) < 12) next('l');
    };
    ov.addEventListener('pointerup', upOv);
    ov.addEventListener('pointercancel', upOv);
    $('.pk-skip').addEventListener('click', (e) => { e.stopPropagation(); skip(); });
    P.onKey = (e) => {
      if (st.cur) return; // c'è una carta aperta sopra il riepilogo: ci pensa lei
      if (e.key === 'Escape') { if (inSum) finish(); else skip(); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { if (!torn) tear(); else if (ready) next('l'); }
    };
    addEventListener('keydown', P.onKey);
    return true;
  } catch (err) {
    console.error(err);
    finish();
    return false;
  }
}

// ---------- album: tieni premuto ----------
function petOpts(ui, id) {
  const p = ui.s && ui.s.phase === 'pet' ? ui.s.pet : null;
  if (p && p.species === id) return { name: p.name, form: p.form || null, age: ui.petAge, owned: true };
  return { owned: true };
}
function openFromCell(ui, cell) {
  const id = cell.dataset.cdSp;
  if (!S.SPECIES[id]) return;
  if (cell.dataset.cdUnk) openCard(ui, id, { hidden: true });
  else openCard(ui, id, petOpts(ui, id));
}
function bindAlbum(ui) {
  const cancel = () => {
    const h = st.hold;
    if (!h) return;
    st.hold = null;
    clearTimeout(h.timer);
    h.cell.classList.remove('cd-hold');
    if (h.ring) h.ring.remove();
  };
  document.addEventListener('pointerdown', (e) => {
    const cell = e.target && e.target.closest && e.target.closest('[data-cd-sp]');
    if (!cell || (e.button && e.button > 0)) return;
    cancel();
    cell.classList.add('cd-hold');
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.setAttribute('class', 'cd-ring'); ring.setAttribute('viewBox', '0 0 40 40');
    ring.innerHTML = '<circle cx="20" cy="20" r="18" pathLength="100"/>';
    if (!reduced()) cell.appendChild(ring);
    const h = { cell, ring, id: e.pointerId, x: e.clientX, y: e.clientY };
    h.timer = setTimeout(() => { if (st.hold !== h) return; cancel(); try { navigator.vibrate && navigator.vibrate(12); } catch { /* */ } openFromCell(ui, cell); }, 450);
    st.hold = h;
  });
  document.addEventListener('pointermove', (e) => { const h = st.hold; if (h && e.pointerId === h.id && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) cancel(); }, { passive: true });
  document.addEventListener('pointerup', (e) => {
    const h = st.hold;
    if (!h || e.pointerId !== h.id) return;
    cancel();
    openFromCell(ui, h.cell); // anche un tocco veloce apre la carta
  });
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('scroll', cancel, true);
  document.addEventListener('contextmenu', (e) => { if (e.target && e.target.closest && e.target.closest('[data-cd-sp]')) e.preventDefault(); });
  // pulsanti "La sua carta" (scheda del cucciolo) e qualunque [data-card-open]
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('[data-card-open]');
    if (!b) return;
    const id = b.dataset.cardOpen;
    if (!S.SPECIES[id]) return;
    try { ui.sfx.tap(); } catch { /* */ }
    openCard(ui, id, petOpts(ui, id));
  });
}

export default {
  id: 'cards',
  games: [],
  install(ui) {
    st.ui = ui;
    const el = document.createElement('style');
    el.textContent = CSS + CSS2;
    document.head.appendChild(el);
    ui.openCard = (id, o) => openCard(ui, id, o);
    ui.openPack = (id, done, o) => openPack(ui, id, done, o);
    ui.closeCard = () => closeCurrent();
    ui.openCatalogCard = (id, o) => openCatalogCard(ui, id, o);
    ui.openPackOf = (ids, done, o) => openPackOf(ui, ids, done, o);
    ui.cardThumb = (id, o) => cardThumb(ui, id, o);
    bindAlbum(ui);
  },
};
