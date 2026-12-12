// La posa comune delle 6 specie classiche (tappa 17): un cucciolo seduto visto di fronte, testa grande,
// corpo a pera, cosce ai lati con le zampe di dietro, zampe davanti dritte con le dita.
// Tutto in coordinate 0..120 (piedi a y=110), occhi a (45,66)/(75,66), bocca ~(60,82), petto x60 y85..100.
import { LINE, LW, LW2, f, shape, gloss, shade } from './kit.js';

// Specchia un path (solo comandi assoluti M L C Q Z) attorno a x=60: il lato destro dal sinistro.
export const mx = (d) => { let i = 0; return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 === 0 ? f(120 - +n) : n)); };
// Lo stesso pezzo a sinistra e, specchiato, a destra.
export const both = (d, fill, o) => shape(d, fill, o) + shape(mx(d), fill, o);

// La testa: occhi a y 66, mento a y 92 (sotto c'è il petto per papillon e bavaglino).
export const HEAD = 'M60 37 C83 37 98 50 98 67 C98 83 82 92 60 92 C38 92 22 83 22 67 C22 50 37 37 60 37Z';
export const HEAD_SHADE = 'M98 67 C98 83 82 92 60 92 C77 88 90 79 93 63 C94 56 93 51 90 46 C95 52 98 59 98 67Z';
export const HEAD_GLOSS = 'M31 56 C32 47 40 41 49 40 C43 43 37 48 35 56 C34 59 31 59 31 56Z';

const TORSO = 'M40 80 C28 86 24 98 27 106 C28 109 31 110 35 110 L85 110 C89 110 92 109 93 106 C96 98 92 86 80 80Z';
const HAUNCH = 'M17 103 C14 91 22 82 33 83 C44 84 48 96 46 104 C45 108.5 42 110 38 110 L24 110 C20 110 17 107 17 103Z';
const FOOT = 'M14.5 107.2 C14.5 103.8 19.5 102.4 25.5 102.4 C31.5 102.4 35.5 104.4 35.5 107.2 C35.5 109.8 31.5 111 25 111 C19 111 14.5 109.8 14.5 107.2Z';
const LEG = 'M37 84 C36 95 36 103 36.5 107.5 C37.5 110.8 50.5 110.8 51.5 107.5 C52 103 52 95 51 84Z';
const BELLY = 'M50 86 C46 94 46 103 48 110 L72 110 C74 103 74 94 70 86 C66 84 54 84 50 86Z';
const TOES = 'M41.3 106.2 L41.3 109.6 M46.7 106.2 L46.7 109.6';

// Il corpo seduto (va disegnato PRIMA della testa: le zampe davanti partono da sotto il mento).
// o: fur (riempimento corpo), torso (false = niente corpo: lo disegna la specie, es. la lana), footD (path zampa dietro sinistra),
//    bellyDeco (svg sopra la pancia), belly, leg (riempimento zampe davanti), foot (zampe dietro), toes (dita sì/no),
//    pad (colore dei cuscinetti sotto le zampe dietro), hoof (colore degli zoccoli al posto delle dita).
export function seat(o) {
  const fur = o.fur, leg = o.leg || fur, foot = o.foot || fur;
  let s = (o.torso === false ? '' : shape(TORSO, fur) + both(HAUNCH, fur)) + both(o.footD || FOOT, foot);
  if (o.pad) s += `<g fill="${o.pad}"><ellipse cx="25" cy="107.2" rx="4.2" ry="2.2"/><ellipse cx="95" cy="107.2" rx="4.2" ry="2.2"/></g>`;
  if (o.belly) s += `<path d="${BELLY}" fill="${o.belly}"/>` + (o.bellyDeco || '');
  if (o.torso !== false) s += shade('M80 80 C92 86 96 98 93 106 C92 109 89 110 85 110 C89 102 88 90 77 83Z', '#2b1838', .1);
  let pawL = shape(LEG, leg), pawR = shape(mx(LEG), leg);
  if (o.hoof) {
    const H = 'M36.6 104.5 C37 103 51 103 51.4 104.5 L51.5 107.5 C50.5 110.8 37.5 110.8 36.5 107.5Z';
    pawL += shape(H, o.hoof, { w: LW2 + .4 });
    pawR += shape(mx(H), o.hoof, { w: LW2 + .4 });
  } else if (o.toes !== false) {
    pawL += `<path d="${TOES}" stroke="${LINE}" stroke-width="${LW2}" stroke-linecap="round" fill="none"/>`;
    pawR += `<path d="${mx(TOES)}" stroke="${LINE}" stroke-width="${LW2}" stroke-linecap="round" fill="none"/>`;
  }
  s += `<g class="pet-paw pet-paw-l">${pawL}</g><g class="pet-paw pet-paw-r">${pawR}</g>`;
  return s;
}
// La silhouette (per la tinta da malato): testa + corpo.
export const SHAPE = `${HEAD} ${TORSO}`;
// Testa con ombra a destra e riflesso in alto a sinistra.
export const head = (fill, d = HEAD) => shape(d, fill) + shade(HEAD_SHADE) + gloss(HEAD_GLOSS, .5);
export { LINE, LW, LW2 };

// Una nuvoletta a riccioli (lana, coda a pon pon): n gobbe attorno a un'ellisse, un solo contorno.
export function cloud(cx, cy, rx, ry, n, h = .55, a0 = 0) {
  const P = [];
  for (let i = 0; i < n; i++) { const a = a0 + i * 2 * Math.PI / n; P.push([Math.cos(a), Math.sin(a)]); }
  const pt = ([c, s], k = 0) => `${f(cx + (rx + k) * c)} ${f(cy + (ry + k) * s)}`;
  const bump = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) / n * h;
  let d = `M${pt(P[0])}`;
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; d += ` C${pt(p, bump)} ${pt(q, bump)} ${pt(q)}`; }
  return d + 'Z';
}
// Stelle: a cinque punte (r = raggio) e a quattro punte morbide.
export function star5(x, y, r) {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .48 : r; return `${f(x + rr * Math.cos(a))} ${f(y + rr * Math.sin(a))}`; });
  return `M${pts.join(' L')}Z`;
}
export const star4 = (x, y, r) => `M${f(x)} ${f(y - r)} Q${f(x + r * .22)} ${f(y - r * .22)} ${f(x + r)} ${f(y)} Q${f(x + r * .22)} ${f(y + r * .22)} ${f(x)} ${f(y + r)} Q${f(x - r * .22)} ${f(y + r * .22)} ${f(x - r)} ${f(y)} Q${f(x - r * .22)} ${f(y - r * .22)} ${f(x)} ${f(y - r)}Z`;
// Tanti puntini (lentiggini, squame) in un solo path: [[x, y, r], ...].
export const dots = (list) => list.map(([x, y, r]) => `M${f(x - r)} ${f(y)} a${r} ${r} 0 1 0 ${f(2 * r)} 0 a${r} ${r} 0 1 0 ${f(-2 * r)} 0`).join(' ');
