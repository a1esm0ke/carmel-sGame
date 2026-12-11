// Le carte francesi disegnate in SVG (tappa 30), per il blackjack (js/ui/blackjack.js) e il burraco (js/ui/burraco.js).
// Solo disegni, niente stato e niente DOM: stesso input, stesso SVG (si tengono in una piccola memoria).
//   face(rank, suit)  → <svg> di una carta: rank 1..13 (1 = asso, 11-13 fante, donna, re), suit 0..3 (cuori, quadri, fiori, picche)
//   joker()           → il jolly (una stella e il cappello a sonagli)
//   back()            → il dorso, rosa con la zampetta (come il memory a due)
//   pip(suit)         → il seme da solo, per i testi ("7 ♥")
// L'indice nell'angolo (valore e seme) è grande: nelle mani a ventaglio si vede solo quello, anche su un telefono piccolo.
// Le carte sono 60×84 (viewBox); chi le usa decide la misura con il CSS (width; l'altezza segue).

const INK = '#2b1838';
export const RED = '#e2364f';
export const SUIT_COLOR = [RED, RED, INK, INK];
export const RANKS = ['★', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_SYM = ['♥', '♦', '♣', '♠'];
export const SUIT_NAME = ['cuori', 'quadri', 'fiori', 'picche'];
const FONT = 'font-family="Fredoka, Nunito, sans-serif" font-weight="700"';

// I semi, centrati in (0, 0), alti circa 17.
const SHAPE = [
  '<path d="M0 7.4C-1.6 5.8-8.6 1.4-8.6-3.2C-8.6-6.2-6.4-8.2-3.9-8.2C-2.1-8.2-.7-7.1 0-5.6C.7-7.1 2.1-8.2 3.9-8.2C6.4-8.2 8.6-6.2 8.6-3.2C8.6 1.4 1.6 5.8 0 7.4Z"/>',
  '<path d="M0-8.8L6.8 0L0 8.8L-6.8 0Z"/>',
  '<circle cx="0" cy="-4.1" r="3.9"/><circle cx="-4.3" cy="1.5" r="3.9"/><circle cx="4.3" cy="1.5" r="3.9"/><path d="M-1.1 .6L-2.7 8.4H2.7L1.1 .6Z"/>',
  '<path d="M0-8.6C1.7-5.7 8.4-2.5 8.4 1.6C8.4 4.4 6.4 6.1 4.1 6.1C2.7 6.1 1.5 5.4.9 4.5L2.5 8.6H-2.5L-.9 4.5C-1.5 5.4-2.7 6.1-4.1 6.1C-6.4 6.1-8.4 4.4-8.4 1.6C-8.4-2.5-1.7-5.7 0-8.6Z"/>',
];
const pipAt = (suit, x, y, k, flip = false) =>
  `<g transform="translate(${x} ${y}) scale(${k})${flip ? ' rotate(180)' : ''}" fill="${SUIT_COLOR[suit]}">${SHAPE[suit]}</g>`;
export const pip = (suit) => `<svg class="dk-pip" viewBox="-10 -10 20 20" aria-hidden="true">${pipAt(suit, 0, 0, 1)}</svg>`;

// Dove stanno i semi delle carte dal 2 al 10 (colonne 22, 30, 38; quelli in basso capovolti, come nelle carte vere).
const L = 21.5, C = 30, R = 38.5;
const LAYOUT = {
  2: [[C, 24], [C, 64]],
  3: [[C, 24], [C, 44], [C, 64]],
  4: [[L, 24], [R, 24], [L, 64], [R, 64]],
  5: [[L, 24], [R, 24], [C, 44], [L, 64], [R, 64]],
  6: [[L, 24], [R, 24], [L, 44], [R, 44], [L, 64], [R, 64]],
  7: [[L, 24], [R, 24], [C, 34], [L, 44], [R, 44], [L, 64], [R, 64]],
  8: [[L, 24], [R, 24], [C, 34], [L, 44], [R, 44], [C, 54], [L, 64], [R, 64]],
  9: [[L, 22], [R, 22], [L, 37.3], [R, 37.3], [C, 44], [L, 50.7], [R, 50.7], [L, 66], [R, 66]],
  10: [[L, 22], [R, 22], [C, 29.6], [L, 37.3], [R, 37.3], [L, 50.7], [R, 50.7], [C, 58.4], [L, 66], [R, 66]],
};

function corner(rank, suit) {
  const col = SUIT_COLOR[suit], ten = rank === 10;
  return `<text x="${ten ? 3.2 : 5.6}" y="20" ${FONT} font-size="${ten ? 17 : 20}" ${ten ? 'letter-spacing="-1.4"' : ''} fill="${col}">${RANKS[rank]}</text>${pipAt(suit, 11.4, 31, 0.62)}`;
}
const FRAME = '<rect x="1" y="1" width="58" height="82" rx="7" fill="#fff" stroke="#d6c6dd" stroke-width="1.6"/>';
const PAPER = '<rect x="3.5" y="3.5" width="53" height="77" rx="5" fill="none" stroke="#f3ebf6" stroke-width="1"/>';

// Le figure: un riquadro con la lettera grande e un segno (corona del re, diadema della donna, berretto del fante).
function court(rank, suit) {
  const col = SUIT_COLOR[suit], soft = suit < 2 ? '#ffe3e8' : '#ece6f3';
  let sign = '';
  if (rank === 13) sign = `<path d="M21 31l3.2-7 5.8 5 5.8-5 3.2 7z" fill="#ffc23d" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="24.2" cy="24" r="1.4" fill="${col}"/><circle cx="30" cy="22.6" r="1.4" fill="${col}"/><circle cx="35.8" cy="24" r="1.4" fill="${col}"/>`;
  else if (rank === 12) sign = `<path d="M22 31q8-10 16 0" fill="none" stroke="#ffc23d" stroke-width="2.6" stroke-linecap="round"/><circle cx="30" cy="24.6" r="2.4" fill="${col}" stroke="#ffc23d" stroke-width="1.2"/><circle cx="25" cy="27.4" r="1.2" fill="#ffc23d"/><circle cx="35" cy="27.4" r="1.2" fill="#ffc23d"/>`;
  else sign = `<path d="M22 31q1-7 8-7.4q6 .2 8 4.4l-3 3z" fill="${col}"/><path d="M36.5 25.6q4.4-4.8 6.4-1.4q-3 .4-5.2 3.4" fill="#ffc23d" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;
  return `<rect x="14.5" y="15" width="31" height="54" rx="4.5" fill="${soft}" stroke="${col}" stroke-width="1.4"/>${sign}
    <text x="30" y="54" text-anchor="middle" ${FONT} font-size="24" fill="${col}">${RANKS[rank]}</text>${pipAt(suit, 30, 62, 0.42)}`;
}

const memo = new Map();
export function face(rank, suit) {
  const r = Math.max(1, Math.min(13, rank | 0)), su = Math.max(0, Math.min(3, suit | 0));
  const key = `${r}:${su}`;
  if (memo.has(key)) return memo.get(key);
  let mid;
  if (r === 1) mid = pipAt(su, 30, 44, 1.85);
  else if (r >= 11) mid = court(r, su);
  else mid = LAYOUT[r].map(([x, y]) => pipAt(su, x, y, 0.62, y > 46)).join('');
  const svg = `<svg class="dk-card" viewBox="0 0 60 84" aria-hidden="true">${FRAME}${PAPER}${corner(r, su)}${mid}<g transform="rotate(180 30 42)">${corner(r, su)}</g></svg>`;
  memo.set(key, svg);
  return svg;
}

const STAR = (x, y, k, fill) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-9l2.6 5.6 6.1.7-4.5 4.2 1.2 6L0 4.5l-5.4 3 1.2-6-4.5-4.2 6.1-.7z" fill="${fill}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`;
let jokerSvg = '';
export function joker() {
  if (jokerSvg) return jokerSvg;
  jokerSvg = `<svg class="dk-card" viewBox="0 0 60 84" aria-hidden="true">${FRAME}<rect x="3.5" y="3.5" width="53" height="77" rx="5" fill="#fff7e0"/>
    ${STAR(11.5, 14.5, 0.78, '#8a5cf6')}<g transform="rotate(180 30 42)">${STAR(11.5, 14.5, 0.78, '#8a5cf6')}</g>
    <path d="M16 50 Q18 33 23 27 Q26 37 30 40 Q34 37 37 27 Q42 33 44 50 Z" fill="#ff8fa8" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M30 40 Q29 30 30 23 Q31 30 30 40" fill="#8a5cf6"/><path d="M16 50 Q30 45 44 50 L43.5 55 Q30 50 16.5 55 Z" fill="#ffc23d" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="23" cy="26" r="2.6" fill="#ffc23d" stroke="${INK}" stroke-width="1.2"/><circle cx="37" cy="26" r="2.6" fill="#ffc23d" stroke="${INK}" stroke-width="1.2"/><circle cx="30" cy="21.6" r="2.6" fill="#ffc23d" stroke="${INK}" stroke-width="1.2"/>
    <text x="30" y="68" text-anchor="middle" ${FONT} font-size="10.5" letter-spacing=".8" fill="#8a5cf6">JOLLY</text></svg>`;
  return jokerSvg;
}

let backSvg = '';
export function back() {
  if (backSvg) return backSvg;
  let dots = '';
  for (let y = 9; y < 80; y += 9) for (let x = (y % 18 ? 9 : 13.5); x < 56; x += 9) dots += `<circle cx="${x}" cy="${y}" r="1.4"/>`;
  backSvg = `<svg class="dk-card" viewBox="0 0 60 84" aria-hidden="true"><rect x="1" y="1" width="58" height="82" rx="7" fill="#ff8fa8" stroke="#e06a87" stroke-width="1.6"/>
    <g fill="#fff" opacity=".28">${dots}</g><rect x="5" y="5" width="50" height="74" rx="5" fill="none" stroke="#fff" stroke-width="2"/>
    <g transform="translate(30 42) scale(1.5)" fill="#fff"><ellipse cx="0" cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g></svg>`;
  return backSvg;
}
