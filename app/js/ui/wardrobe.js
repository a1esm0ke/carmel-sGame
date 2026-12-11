// Modulo "wardrobe": l'armadio. Il pulsante con la gruccia, il foglio "Armadio" e gli accessori disegnati sul cucciolo.
// Disegni nelle coordinate del cucciolo (0..120): piedi y=110, occhi y=66 (x 45 e 75), cima della testa y≈30.
// I cappelli stanno tra y 20 e 40: antenne, foglia, fiamma, stella e orecchie della specie spuntano fuori.
import * as W from '../features/wardrobe.js';
import * as R from '../rarity.js';
import { creatureHatDy } from '../art.js';

const INK = '#2b1838';
const st = { slot: 'testa', try: null, autoAt: null, btn: null, msg: '' };

// ---------- i disegni ----------
const HEART = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';
const flower = (x, y, petal, r = 3) => {
  const ps = [0, 72, 144, 216, 288].map(a => {
    const rad = (a - 90) * Math.PI / 180;
    return `<circle cx="${(x + Math.cos(rad) * r).toFixed(1)}" cy="${(y + Math.sin(rad) * r).toFixed(1)}" r="${(r * 0.85).toFixed(1)}"/>`;
  }).join('');
  return `<g fill="${petal}">${ps}</g><circle cx="${x}" cy="${y}" r="${(r * 0.7).toFixed(1)}" fill="#ffc23d"/>`;
};
// punto su una curva quadratica, per infilare perline e conchiglie
const qpt = (p0, p1, p2, u) => [
  (1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * p1[0] + u * u * p2[0],
  (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * p1[1] + u * u * p2[1],
];
const arms = (c, w = 2.6) => `<path d="M34.5 63 Q26 61 18 59 M85.5 63 Q94 61 102 59" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

const ART = {
  // ----- testa -----
  lana: () => `<g transform="rotate(-6 60 36)">
    <path d="M35 37 C35 18 85 18 85 37Z" fill="#ff8fa8"/>
    <g stroke="#ff6f91" stroke-width="2" opacity=".7" stroke-linecap="round"><path d="M48 33 Q47 26 50 22"/><path d="M60 33 V21"/><path d="M72 33 Q73 26 70 22"/></g>
    <path d="M44 25 Q50 21 57 21" stroke="#fff" stroke-width="2.5" fill="none" opacity=".6" stroke-linecap="round"/>
    <rect x="32" y="32" width="56" height="10" rx="5" fill="#ff6f91"/>
    <path d="M38 37 h44" stroke="#ffd0da" stroke-width="2" stroke-dasharray="3 3"/>
    <circle cx="69" cy="19" r="6.5" fill="#fff6f8"/><circle cx="67" cy="17" r="2" fill="#fff"/></g>`,
  berretto: () => `<path d="M36 38 C36 21 84 21 84 38Z" fill="#3d7bff"/>
    <path d="M60 22 V38" stroke="#2e62d6" stroke-width="1.6" opacity=".7"/><path d="M46 26 Q60 20 74 26" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>
    <path d="M78 34 Q98 31 106 39 Q96 44 77 40Z" fill="#2e62d6"/>
    <rect x="35" y="35" width="50" height="5" rx="2.5" fill="#2e62d6"/>
    <circle cx="60" cy="22.5" r="2.6" fill="#ffc23d"/>
    <path transform="translate(50 30) scale(.55)" d="${HEART}" fill="#fff"/>`,
  fiori: () => `<path d="M33 39 Q60 27 87 39" stroke="#5fb84a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g fill="#7fcb5e"><ellipse cx="41" cy="34" rx="3.5" ry="2" transform="rotate(-30 41 34)"/><ellipse cx="79" cy="34" rx="3.5" ry="2" transform="rotate(30 79 34)"/><ellipse cx="54" cy="31" rx="3" ry="1.8"/><ellipse cx="67" cy="31" rx="3" ry="1.8"/></g>
    ${flower(35, 37, '#ff8fa8')}${flower(47, 32, '#fff')}${flower(60, 30, '#b48ae6', 3.5)}${flower(73, 32, '#fff')}${flower(85, 37, '#ff8fa8')}`,
  paglia: () => `<ellipse cx="60" cy="37" rx="38" ry="7.5" fill="#e8b65a"/><ellipse cx="60" cy="35.5" rx="35" ry="5.5" fill="#f7d98c"/>
    <path d="M42 36 C42 18 78 18 78 36Z" fill="#f3cf7a"/>
    <g stroke="#d9a645" stroke-width="1.4" opacity=".7" fill="none"><path d="M45 27 Q60 24 75 27"/><path d="M28 37 Q60 42 92 37"/></g>
    <path d="M42.5 31 Q60 34 77.5 31 L78 36 Q60 39 42 36Z" fill="#ff8fa8"/>
    <path d="M74 33 l7 -4 v9z" fill="#ff6f91"/>${flower(76, 33, '#fff', 2.4)}`,
  fiocco: () => `<g transform="rotate(-18 42 33)">
    <path d="M42 33 C34 24 27 27 28 33 C27 39 34 42 42 33Z" fill="#e23d78"/>
    <path d="M42 33 C50 24 57 27 56 33 C57 39 50 42 42 33Z" fill="#e23d78"/>
    <path d="M40 35 L36 44 M44 35 L48 44" stroke="#e23d78" stroke-width="3" stroke-linecap="round"/>
    <path d="M31 30 Q34 28 37 30" stroke="#ff8fa8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <circle cx="42" cy="33" r="3.6" fill="#ff6f91"/></g>`,
  cuffie: () => `<path d="M19 60 C19 17 101 17 101 60" stroke="#8a5cf6" stroke-width="5.5" fill="none" stroke-linecap="round"/>
    <path d="M27 40 C36 26 52 22 60 22" stroke="#c7aef0" stroke-width="2" fill="none" stroke-linecap="round"/>
    <rect x="10" y="51" width="15" height="22" rx="7" fill="#8a5cf6"/><rect x="95" y="51" width="15" height="22" rx="7" fill="#8a5cf6"/>
    <rect x="20" y="54" width="6" height="16" rx="3" fill="#ff8fa8"/><rect x="94" y="54" width="6" height="16" rx="3" fill="#ff8fa8"/>
    <path d="M12.5 57 v8" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>
    <path d="M104 46 q4 -3 3 -8 M107 50 q6 -4 5 -12" stroke="#ffc23d" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  cuoco: () => `<g fill="#fff" stroke="#efdbe3" stroke-width="1.5"><circle cx="46" cy="23" r="9"/><circle cx="74" cy="23" r="9"/><circle cx="60" cy="17" r="11"/></g>
    <path d="M40 22 Q60 30 80 22 V30 H40Z" fill="#fff"/>
    <rect x="40" y="28" width="40" height="12" rx="3" fill="#fff" stroke="#efdbe3" stroke-width="1.5"/>
    <path d="M47 28 V40 M60 28 V40 M73 28 V40" stroke="#efdbe3" stroke-width="1.4"/>
    <path d="M52 12 Q56 9 61 9" stroke="#efdbe3" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  corona: () => `<path d="M38 40 L37 23 L46 31 L53 19 L60 29 L67 19 L74 31 L83 23 L82 40Z" fill="#ffc23d" stroke="#f0a92a" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M38 35 H82" stroke="#f0a92a" stroke-width="1.4"/>
    <circle cx="60" cy="35" r="2.8" fill="#e23d78"/><circle cx="48" cy="35.5" r="2.2" fill="#3d7bff"/><circle cx="72" cy="35.5" r="2.2" fill="#2fa36b"/>
    <g fill="#fff6a8"><circle cx="37" cy="23" r="2"/><circle cx="53" cy="19" r="2"/><circle cx="67" cy="19" r="2"/><circle cx="83" cy="23" r="2"/></g>`,
  natale: () => `<path d="M37 37 C38 20 58 11 78 16 C89 19 96 28 98 41 L91 40 C88 31 82 26 74 25 C80 30 83 34 83 37Z" fill="#e23d3d"/>
    <path d="M46 24 Q56 17 68 17" stroke="#ff7a7a" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/>
    <rect x="32" y="32" width="56" height="10" rx="5" fill="#fff"/><g fill="#efdbe3"><circle cx="40" cy="37" r="1.6"/><circle cx="52" cy="38" r="1.6"/><circle cx="66" cy="36" r="1.6"/><circle cx="79" cy="38" r="1.6"/></g>
    <circle cx="97" cy="42" r="5.5" fill="#fff"/><circle cx="95.5" cy="40.5" r="1.8" fill="#fff6f8"/>`,
  cilindro: () => `<g transform="rotate(-8 60 38)">
    <ellipse cx="60" cy="38" rx="27" ry="5" fill="${INK}"/>
    <path d="M45 37 V14 Q45 11 48 11 H72 Q75 11 75 14 V37Z" fill="${INK}"/>
    <rect x="45" y="29" width="30" height="5" fill="#e23d78"/>
    <path d="M49 15 V27" stroke="#fff" stroke-width="2" opacity=".25" stroke-linecap="round"/>
    <path transform="translate(69 31.5) scale(.38)" d="${HEART}" fill="#ffc23d"/></g>`,

  // ----- collo -----
  sciarpa: () => `<path d="M74 94 L86 91 L90 113 L78 115Z" fill="#e23d3d"/>
    <path d="M76.5 101 L88 98.5 M78 108 L89.5 105.5" stroke="#fff" stroke-width="3"/>
    <path d="M79 115 v3 M83 114.5 v3 M87 113.5 v3" stroke="#e23d3d" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M21 85 Q60 104 99 85" stroke="#e23d3d" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="M21 85 Q60 104 99 85" stroke="#fff" stroke-width="11" fill="none" stroke-dasharray="5 9" stroke-dashoffset="2"/>
    <path d="M30 86 Q60 99 90 86" stroke="#fff" stroke-width="1.5" fill="none" opacity=".35"/>`,
  cuori: () => `<path d="M74 94 L86 91 L90 113 L78 115Z" fill="#ff8fa8"/>
    <path transform="translate(82 105) scale(.45)" d="${HEART}" fill="#fff"/>
    <path d="M79 115 v3 M83 114.5 v3 M87 113.5 v3" stroke="#ff8fa8" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M21 85 Q60 104 99 85" stroke="#ff8fa8" stroke-width="11" fill="none" stroke-linecap="round"/>
    ${[0.12, 0.3, 0.5, 0.7, 0.88].map(u => { const [x, y] = qpt([21, 85], [60, 104], [99, 85], u); return `<path transform="translate(${x.toFixed(1)} ${(y - 1).toFixed(1)}) scale(.42)" d="${HEART}" fill="${u === 0.5 ? '#e23d78' : '#fff'}"/>`; }).join('')}`,
  bandana: () => `<path d="M37 90 Q60 99 83 90 L63 111 Q60 114 57 111Z" fill="#3d7bff"/>
    <path d="M24 86 Q60 100 96 86" stroke="#3d7bff" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g fill="#fff"><circle cx="50" cy="98" r="1.6"/><circle cx="60" cy="101" r="1.6"/><circle cx="70" cy="98" r="1.6"/><circle cx="56" cy="106" r="1.4"/><circle cx="64" cy="106" r="1.4"/><circle cx="44" cy="93" r="1.3"/><circle cx="76" cy="93" r="1.3"/></g>
    <path d="M94 85 l7 -4 M95 88 l7 2" stroke="#3d7bff" stroke-width="3" stroke-linecap="round"/>`,
  papillon: () => `<path d="M60 93 L46 85.5 Q42.5 93 46 100.5Z M60 93 L74 85.5 Q77.5 93 74 100.5Z" fill="#8a5cf6"/>
    <path d="M49 89 Q47.5 93 49 97 M71 89 Q72.5 93 71 97" stroke="#c7aef0" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="56.5" y="89" width="7" height="8" rx="3" fill="#ffc23d"/>`,
  conchiglie: () => {
    const P0 = [26, 86], P1 = [60, 103], P2 = [94, 86];
    const shells = [0.16, 0.33, 0.5, 0.67, 0.84].map((u, i) => {
      const [x, y] = qpt(P0, P1, P2, u);
      const c = ['#ffd0da', '#fff6e6', '#ffb3c5', '#fff6e6', '#ffd0da'][i];
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path d="M-4.2 -1 Q0 -6 4.2 -1 L0.8 5 h-1.6Z" fill="${c}" stroke="#e2b07a" stroke-width="1"/><path d="M0 -3.5 V4 M-2.2 -2 L-0.4 4 M2.2 -2 L0.4 4" stroke="#e2b07a" stroke-width=".7"/></g>`;
    }).join('');
    const beads = [0.08, 0.25, 0.42, 0.58, 0.75, 0.92].map(u => { const [x, y] = qpt(P0, P1, P2, u); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.7" fill="#8fd0ff"/>`; }).join('');
    return `<path d="M${P0} Q${P1} ${P2}" stroke="#c98a5a" stroke-width="1.6" fill="none"/>${beads}${shells}`;
  },
  campanello: () => `<path d="M27 86 Q60 101 93 86" stroke="#e23d3d" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M33 88 Q60 99 87 88" stroke="#ff7a7a" stroke-width="1.4" fill="none" opacity=".8"/>
    <circle cx="60" cy="100" r="6.5" fill="#ffc23d"/><path d="M53.6 100 H66.4" stroke="#f0a92a" stroke-width="1.4"/>
    <circle cx="60" cy="103" r="1.6" fill="#a8744a"/><path d="M60 103 v2.5" stroke="#a8744a" stroke-width="1.4"/>
    <circle cx="57.5" cy="97.5" r="1.6" fill="#fff" opacity=".8"/>`,

  // ----- viso -----
  sole: () => `${arms(INK)}<path d="M56 63 Q60 60 64 63" stroke="${INK}" stroke-width="2.6" fill="none"/>
    <rect x="33" y="57" width="24" height="17" rx="8" fill="${INK}" stroke="#ff8fa8" stroke-width="2.2"/>
    <rect x="63" y="57" width="24" height="17" rx="8" fill="${INK}" stroke="#ff8fa8" stroke-width="2.2"/>
    <path d="M37 66 L43 60 M67 66 L73 60" stroke="#fff" stroke-width="2.2" opacity=".55" stroke-linecap="round"/>`,
  tondi: () => `${arms('#c98a5a', 2.2)}<path d="M55.5 64 Q60 61 64.5 64" stroke="#c98a5a" stroke-width="2.2" fill="none"/>
    <circle cx="45" cy="66" r="10.5" fill="#bfe4ff" fill-opacity=".28" stroke="#c98a5a" stroke-width="2.4"/>
    <circle cx="75" cy="66" r="10.5" fill="#bfe4ff" fill-opacity=".28" stroke="#c98a5a" stroke-width="2.4"/>
    <path d="M39 62 Q41 59 44 58.5 M69 62 Q71 59 74 58.5" stroke="#fff" stroke-width="1.8" fill="none" opacity=".8" stroke-linecap="round"/>`,
  monocolo: () => `<path d="M84 71 Q93 84 86 97" stroke="#ffc23d" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>
    <circle cx="75" cy="66" r="11" fill="#e4f4ff" fill-opacity=".3" stroke="#ffc23d" stroke-width="3"/>
    <path d="M69 61 Q71.5 58.5 75 58" stroke="#fff" stroke-width="1.8" fill="none" opacity=".85" stroke-linecap="round"/>`,
  cuore: () => `${arms('#e23d78')}<path d="M55 63 Q60 60 65 63" stroke="#e23d78" stroke-width="2.6" fill="none"/>
    <path transform="translate(45 64) scale(1.55)" d="${HEART}" fill="#ff4d7a" fill-opacity=".85" stroke="#e23d78" stroke-width="1.4"/>
    <path transform="translate(75 64) scale(1.55)" d="${HEART}" fill="#ff4d7a" fill-opacity=".85" stroke="#e23d78" stroke-width="1.4"/>
    <path d="M39 61 Q41 58 44 58 M69 61 Q71 58 74 58" stroke="#fff" stroke-width="1.8" fill="none" opacity=".7" stroke-linecap="round"/>`,
  // ----- solo nella Vetrina Rarità -----
  cerchietto: () => `<path d="M30 42 Q60 20 90 42" stroke="#e23d78" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M44 22 q0 -6 4 -10" stroke="#e23d78" stroke-width="1.8" fill="none"/><path d="M76 22 q0 -6 -4 -10" stroke="#e23d78" stroke-width="1.8" fill="none"/>
    <path transform="translate(48 12) scale(.8)" d="${HEART}" fill="#ff4d7a"/><path transform="translate(72 12) scale(.8)" d="${HEART}" fill="#ff8fa8"/>
    <path transform="translate(60 28) scale(.5)" d="${HEART}" fill="#fff"/>`,
  mago: () => `<g transform="rotate(-10 60 36)"><ellipse cx="60" cy="37" rx="32" ry="6" fill="#4a3aa8"/>
    <path d="M42 36 Q50 20 58 6 Q61 1 64 6 Q70 20 78 36Z" fill="#6b5ad6"/>
    <path d="M44 32 Q60 36 76 32 L77 36 Q60 40 43 36Z" fill="#ffc23d"/>
    <g fill="#ffd34d"><path d="M56 18 l1.2 2.6 2.8 .4 -2 2 .5 2.8 -2.5 -1.3 -2.5 1.3 .5 -2.8 -2 -2 2.8 -.4z"/><circle cx="66" cy="26" r="1.6"/><circle cx="52" cy="28" r="1.2"/></g>
    <circle cx="61" cy="5" r="3" fill="#ffd34d"/></g>`,
  stelle: () => `<path d="M34 40 Q60 30 86 40" stroke="#ffc23d" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${[[38, 30, 5], [49, 24, 6], [60, 18, 8], [71, 24, 6], [82, 30, 5]].map(([x, y, r]) => `<path d="M${x} ${y - r} Q${x + r * .25} ${y - r * .25} ${x + r} ${y} Q${x + r * .25} ${y + r * .25} ${x} ${y + r} Q${x - r * .25} ${y + r * .25} ${x - r} ${y} Q${x - r * .25} ${y - r * .25} ${x} ${y - r}Z" fill="#ffd34d" stroke="#f0a92a" stroke-width="1"/>`).join('')}
    <circle cx="60" cy="18" r="2" fill="#fff"/><g fill="#fff6a8" class="tw"><circle cx="30" cy="22" r="1.4"/><circle cx="92" cy="20" r="1.4"/><circle cx="60" cy="6" r="1.2"/></g>`,
  salvagente: () => `<ellipse cx="60" cy="96" rx="40" ry="12" fill="none" stroke="#ffc23d" stroke-width="10"/>
    <path d="M22 92 a40 12 0 0 1 14 -6 M84 86 a40 12 0 0 1 14 6 M50 108 h20" stroke="#ff5a7a" stroke-width="10" fill="none"/>
    <g transform="translate(92 84)"><ellipse cx="0" cy="0" rx="8" ry="6" fill="#ffd34d"/><circle cx="5" cy="-6" r="4.5" fill="#ffd34d"/><path d="M9 -6 l5 1 -5 2z" fill="#f08a24"/><circle cx="6" cy="-7" r="1" fill="${INK}"/></g>`,
  lattea: () => `<path d="M74 94 L86 91 L90 113 L78 115Z" fill="#2a2d70"/>
    <path d="M21 85 Q60 104 99 85" stroke="#2a2d70" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M24 85 Q60 101 96 85" stroke="#8a94ff" stroke-width="3" fill="none" opacity=".55"/>
    <g fill="#fff6a8">${[0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92].map((u, i) => { const [x, y] = qpt([21, 85], [60, 104], [99, 85], u); return `<circle cx="${x.toFixed(1)}" cy="${(y + (i % 2 ? 2 : -2)).toFixed(1)}" r="${i % 3 ? 1.2 : 1.9}"/>`; }).join('')}<circle cx="82" cy="102" r="1.4"/><circle cx="85" cy="108" r="1.1"/></g>`,
  stellati: () => `${arms('#8a5cf6')}<path d="M55 63 Q60 60 65 63" stroke="#8a5cf6" stroke-width="2.6" fill="none"/>
    ${[45, 75].map(x => `<path d="M${x} 53 L${x + 3.5} 61 L${x + 12} 62 L${x + 5.5} 67.5 L${x + 7.5} 76 L${x} 71.5 L${x - 7.5} 76 L${x - 5.5} 67.5 L${x - 12} 62 L${x - 3.5} 61Z" fill="#ffd34d" fill-opacity=".85" stroke="#8a5cf6" stroke-width="2" stroke-linejoin="round"/>`).join('')}
    <circle cx="41" cy="62" r="1.6" fill="#fff"/><circle cx="71" cy="62" r="1.6" fill="#fff"/>`,
  // la mascherina: da sveglio sta sulla fronte, quando dorme scende sugli occhi
  mascherina: (o) => {
    const dy = o.sleep ? 20 : 0;
    return `<path d="M18 ${48 + dy} Q60 ${36 + dy} 102 ${48 + dy}" stroke="#8a5cf6" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g transform="translate(0 ${dy})"><path d="M33 44 Q60 35 87 44 Q90 56 74 56 Q66 56 60 52 Q54 56 46 56 Q30 56 33 44Z" fill="#b48ae6"/>
    <path d="M38 48 Q45 52 52 48 M68 48 Q75 52 82 48" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M40 50.5 l-1.5 2.5 M45 51.5 v2.8 M50 50.5 l1.5 2.5 M70 50.5 l-1.5 2.5 M75 51.5 v2.8 M80 50.5 l1.5 2.5" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M60 42 l1.2 2.6 2.8 .4 -2 2 .5 2.8 -2.5 -1.3 -2.5 1.3 .5 -2.8 -2 -2 2.8 -.4z" fill="#ffd34d"/></g>`;
  },
};

const DROOP = { sad: 1, sulk: .8, sick: 1, tired: .6, sleep: .7, hungry: .45, angry: .2, happy: 0, love: 0 };
// Dove poggia il cappello: Nuvola ha la nuvoletta in testa, il cappello ci sta sopra.
// (tappa 15: le creature nuove hanno la testa a y≈38 invece di 30, quindi il cappello scende di 7)
function hatShift(sp, expr) {
  const cr = creatureHatDy(sp, expr);
  if (cr != null) return cr;
  if (sp === 'nuvola') return -4 + (DROOP[expr] ?? .15) * 4 - (expr === 'happy' || expr === 'love' ? 2 : 0);
  if (sp === 'muschio') return 3;
  return 7;
}

// Da neonato è più basso, da adolescente un filo più alto (vedi AGES in js/art.js).
const AGE_DY = { neonato: 5, cucciolo: 1.5, adolescente: -3 };
// Quello che indossa, nelle coordinate del cucciolo. o: { party, sleep, age }
export function wearMarkup(sp, expr, wearing = {}, o = {}) {
  const sleep = o.sleep ?? expr === 'sleep';
  const piece = (id) => (id && ART[id] ? ART[id]({ sleep, sp }) : '');
  let out = '';
  if (wearing.collo) out += `<g class="wd-collo">${piece(wearing.collo)}</g>`;
  const face = wearing.viso && W.ITEMS[wearing.viso];
  if (face && (!sleep || face.night)) out += `<g class="wd-viso">${piece(wearing.viso)}</g>`;
  if (wearing.testa && !o.party) {
    const dy = hatShift(sp, expr) + (AGE_DY[o.age] || 0);
    out += `<g class="wd-testa"${dy ? ` transform="translate(0 ${dy.toFixed(1)})"` : ''}>${piece(wearing.testa)}</g>`;
  }
  return out;
}

// Anteprima di un accessorio da solo, su una sagoma del cucciolo
const GHOST = '<path d="M18 86 C18 55 36 38 60 38 C84 38 102 55 102 86 C102 103 88 110 60 110 C32 110 18 103 18 86Z" fill="#ffe3e8"/><g fill="#f0c4d0"><ellipse cx="45" cy="66" rx="5" ry="7"/><ellipse cx="75" cy="66" rx="5" ry="7"/></g>';
const VIEW = { testa: '8 4 104 62', collo: '8 66 104 56', viso: '8 40 104 50' };
export function itemSvg(id) {
  const d = W.ITEMS[id];
  return `<svg viewBox="${VIEW[d.slot]}" aria-hidden="true">${GHOST}${wearMarkup('briciola', 'neutral', { [d.slot]: id }, { sleep: false })}</svg>`;
}

// ---------- il foglio "Armadio" ----------
const CSS = `
.wd-btn { position: absolute; right: 12px; top: 118px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  background: #fff; box-shadow: 0 4px 0 rgba(43,24,56,.12); display: grid; place-items: center; color: ${INK}; }
.wd-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.wd-btn svg { width: 30px; height: 30px; }
.wd-btn[hidden] { display: none; }
.wd-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 44px 10px 0; }
.wd-top h2 { margin: 0 !important; }
.wd-coins { display: inline-flex; align-items: center; gap: 4px; background: #fff3d6; color: #8a5a3c; border-radius: 99px; padding: 4px 12px 4px 8px; font-weight: 800; font-variant-numeric: tabular-nums; }
.wd-coins svg, .wd-price svg { width: 16px; height: 18px; }
.wd-price { display: inline-flex; align-items: center; gap: 3px; font-variant-numeric: tabular-nums; }
.wd-stage { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 12px; align-items: center; background: linear-gradient(#ffeef2, #fff); border-radius: 22px; padding: 8px 12px 8px 8px; margin: 0 0 12px; }
.wd-stage svg { width: 132px; height: 132px; display: block; }
.wd-stage b { font-family: Fredoka, Nunito, sans-serif; font-size: 18px; display: block; line-height: 1.15; }
.wd-stage small { color: var(--soft); font-weight: 800; font-size: 14px; display: block; margin-top: 4px; }
.wd-stage .btn { min-height: 36px; font-size: 14px; padding: 0 14px; margin-top: 8px; }
.wd-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 480px) { .wd-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.wd-card { border: 1px solid var(--line); background: var(--card); border-radius: 18px; padding: 8px 10px 10px; display: grid; gap: 4px; position: relative; align-content: start; }
.wd-card.on { box-shadow: 0 0 0 3px var(--pink); }
.wd-card.try .wd-art { box-shadow: inset 0 0 0 2px #ffc23d; }
.wd-art { height: 74px; border-radius: 12px; background: #fff; display: grid; place-items: center; overflow: hidden; border: 0; padding: 0; width: 100%; }
.wd-art svg { width: 100%; height: 70px; }
.wd-card b { font-family: Fredoka, Nunito, sans-serif; font-size: 16px; line-height: 1.15; }
.wd-card small { color: var(--soft); font-weight: 800; font-size: 13px; }
.wd-card .btn { min-height: 38px; font-size: 14px; padding: 0 10px; width: 100%; }
.wd-card .btn[disabled] { opacity: .45; }
.wd-from { display: inline-flex; align-items: center; gap: 5px; font-weight: 800; font-size: 13px; color: var(--c); }
.wd-from i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); flex: none; }
.wd-badge { position: absolute; top: 6px; right: 8px; background: #2fa36b; color: #fff; border-radius: 99px; padding: 0 8px; font-size: 12px; font-weight: 800; }
.wd-badge.gift { background: #e23d78; }
.wd-sec { margin: 16px 0 8px !important; }
.wd-btns { display: grid; gap: 6px; }
`;

const HANGER = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M15.5 10.5 a4.5 4.5 0 1 1 6 4.2 c-1 .4 -1.5 1.1 -1.5 2.1 v1.2" stroke="currentColor" stroke-width="2.8" fill="none" stroke-linecap="round"/>
  <path d="M20 18 L5.5 27.5 Q3.5 30.5 7 30.5 H33 Q36.5 30.5 34.5 27.5 Z" fill="#ffe1e8" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/>
  <path transform="translate(20 25.5) scale(.5)" d="${HEART}" fill="#ff8fa8"/></svg>`;
const GIFT = '<svg viewBox="0 0 20 20" aria-hidden="true" style="width:15px;height:15px;vertical-align:-2px"><rect x="3" y="8" width="14" height="10" rx="2" fill="currentColor"/><rect x="2" y="5" width="16" height="4" rx="1.5" fill="currentColor"/><path d="M10 5 V18" stroke="#fff" stroke-width="2"/><path d="M10 5 C7 1 3 3 6 5 M10 5 C13 1 17 3 14 5" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>';

const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
const ACORN = (A) => `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;

function fromLabel(ui, o) {
  if (!o || !o.gift) return '';
  const pl = ui.player(o.by);
  return `<span class="wd-from" style="--c:${pl.color}"><i></i>Regalato da ${ui.esc(pl.name)}</span>`;
}

function openWardrobe(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet) return;
  const A = ui.A, esc = ui.esc, p = s.pet, w = W.wardrobeOf(s), t = ui.now();
  const coins = s.coins || 0;
  const wearing = { ...w.wearing };
  if (st.try) wearing[st.try.slot] = st.try.id;
  const party = ui.S.specialDay(s, t).length > 0;
  const preview = `<svg viewBox="-8 -6 136 124" aria-hidden="true">${A.petMarkup(p.species, 'happy', { form: p.form, age: ui.petAge })}${wearMarkup(p.species, 'happy', wearing, { party, age: ui.petAge })}</svg>`;
  const tryD = st.try && W.ITEMS[st.try.id];
  const tryOwned = st.try && w.owned[st.try.id];
  const stageText = tryD
    ? `<b>${esc(tryD.name)}</b><small>${tryOwned ? 'Gli sta benissimo.' : 'Così, per provare.'}</small>${tryOwned && w.wearing[tryD.slot] !== st.try.id ? `<button type="button" class="btn" data-wear="${st.try.id}">Indossa</button>` : ''}<button type="button" class="btn alt" data-untry="1">Basta provare</button>`
    : `<b>${esc(p.name)}</b><small>${Object.values(w.wearing).some(Boolean) ? 'Ecco cosa ha addosso.' : 'Per ora niente addosso. Tocca un accessorio per provarglielo.'}</small>${party && w.wearing.testa ? '<small>Oggi tiene il cappellino della festa.</small>' : ''}`;
  const tabs = W.SLOTS.map(x => `<button type="button" data-slot="${x.id}" class="${x.id === st.slot ? 'on' : ''}">${esc(x.label)}</button>`).join('');
  const ids = Object.keys(W.ITEMS).filter(id => W.ITEMS[id].slot === st.slot);
  const mine = ids.filter(id => w.owned[id]);
  const shop = ids.filter(id => !w.owned[id] && !W.ITEMS[id].vetrina);
  const card = (id) => {
    const d = W.ITEMS[id], o = w.owned[id], on = w.wearing[d.slot] === id;
    const tryOn = st.try && st.try.id === id;
    let btns = '', note = '';
    if (o) {
      btns = on ? `<button type="button" class="btn alt" data-off="${d.slot}">Togli</button>` : `<button type="button" class="btn" data-wear="${id}">Indossa</button>`;
      note = fromLabel(ui, o) || '<small>Nell\'armadio</small>';
    } else if (!W.inShop(s, t, id)) {
      btns = `<button type="button" class="btn alt" disabled>${esc(W.seasonNote(id))}</button>`;
      note = `<small><span class="wd-price">${d.price} ${ACORN(A)}</span></small>`;
    } else {
      const short = d.price - coins;
      note = `<small><span class="wd-price">${d.price} ${ACORN(A)}</span>${d.gift ? ' · solo da regalare' : d.season ? ' · di stagione' : ''}</small>`;
      if (short > 0) btns = `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`;
      else btns = (d.gift ? '' : `<button type="button" class="btn" data-buy="${id}">Compra</button>`)
        + `<button type="button" class="btn ${d.gift ? '' : 'alt'}" data-gift="${id}">${GIFT} Regalalo</button>`;
    }
    const badge = on ? '<span class="wd-badge">addosso</span>' : '';
    return `<div class="wd-card ${on ? 'on' : ''} ${tryOn ? 'try' : ''}">${badge}
      <button type="button" class="wd-art" data-try="${id}" aria-label="Prova ${esc(d.name)}">${itemSvg(id)}</button>
      <b>${esc(d.name)}</b><span>${R.badge(W.rarityOf(id))}</span>${note}<div class="wd-btns">${btns}</div></div>`;
  };
  const msg = st.msg; st.msg = '';
  ui.openSheet(`<div class="wd-top"><h2>Armadio</h2><span class="wd-coins">${ACORN(A)} ${coins}</span></div>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <div class="wd-stage">${preview}<div>${stageText}</div></div>
    <div class="tabs">${tabs}</div>
    ${mine.length ? `<div class="wd-grid">${mine.map(card).join('')}</div>` : `<p class="muted">Nell'armadio non c'è ancora niente per ${st.slot === 'viso' ? 'il viso' : st.slot === 'collo' ? 'il collo' : 'la testa'}.</p>`}
    ${shop.length ? `<h3 class="wd-sec">In negozio</h3><p class="muted">Un regalo lo rende felicissimo, e si ricorda di chi gliel'ha fatto.</p><div class="wd-grid">${shop.map(card).join('')}</div>` : ''}
    <button type="button" class="btn alt wide" data-goshop="armadio" style="margin-top:14px">Le rarità sono nella Vetrina del Negozio</button>`, 'wardrobe');
  bind(ui);
}

function reopen(ui, msg) {
  const B = document.getElementById('sheetBody');
  const panel = B && B.closest('.panel'), top = panel ? panel.scrollTop : 0;
  if (msg) st.msg = msg;
  openWardrobe(ui);
  if (panel) panel.scrollTop = top;
}

function bind(ui) {
  const B = document.getElementById('sheetBody');
  const on = (sel, fn) => B.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => fn(b)));
  on('[data-slot]', b => { ui.sfx.tap(); st.slot = b.dataset.slot; st.try = null; reopen(ui); });
  on('[data-try]', b => {
    const id = b.dataset.try, d = W.ITEMS[id];
    ui.sfx.pop();
    st.try = st.try && st.try.id === id ? null : { slot: d.slot, id };
    reopen(ui);
    const stage = document.querySelector('#sheetBody .wd-stage');
    if (stage && stage.scrollIntoView) stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  on('[data-goshop]', b => { ui.sfx.tap(); if (ui.openShop) ui.openShop(b.dataset.goshop); });
  on('[data-untry]', () => { ui.sfx.tap(); st.try = null; reopen(ui); });
  const run = async (b, type, args, done) => {
    b.disabled = true;
    const r = await ui.act(type, args);
    if (!r) { reopen(ui); return; }
    if (!r.ok) { ui.sfx.no(); reopen(ui, r.say); return; }
    done(r);
    reopen(ui);
  };
  on('[data-wear]', b => run(b, 'wardrobe.wear', { slot: W.ITEMS[b.dataset.wear].slot, id: b.dataset.wear }, (r) => {
    st.try = null; ui.react(r.say || r.anim !== 'happy' ? r : { ...r, say: 'Come sto?' });
  }));
  on('[data-off]', b => run(b, 'wardrobe.wear', { slot: b.dataset.off, id: null }, () => { st.try = null; ui.sfx.pop(); }));
  on('[data-buy]', b => run(b, 'wardrobe.buy', { id: b.dataset.buy }, (r) => {
    ui.sfx.coin();
    ui.toast(`${ui.esc(W.ITEMS[r.id].name)}: è nell'armadio`, '#ffc23d');
    st.try = { slot: r.slot, id: r.id };
  }));
  on('[data-gift]', b => run(b, 'wardrobe.gift', { id: b.dataset.gift }, (r) => {
    st.try = null;
    ui.react(r);
    ui.hearts(4);
  }));
}

export default {
  id: 'wardrobe',
  games: [],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'wardrobe-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    const stage = document.getElementById('stage');
    if (!stage) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wd-btn';
    btn.id = 'wardrobeBtn';
    btn.hidden = true;
    btn.setAttribute('aria-label', 'Armadio');
    btn.innerHTML = HANGER;
    btn.addEventListener('click', () => { ui.sfx.tap(); st.try = null; openWardrobe(ui); });
    stage.appendChild(btn);
    st.btn = btn;
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    if (sheetKind() === 'wardrobe' && !mine) reopen(ui);
    if (mine) return;
    const s = ui.s, d = r.id && W.ITEMS[r.id];
    const name = (s && s.pet && s.pet.name) || 'il cucciolo';
    if (ev.type === 'wardrobe.gift' && d) {
      ui.toastBy(ev.by, `ha regalato a ${name} ${d.un}`);
      ui.hearts(3);
      ui.setAnim('love');
    } else if (ev.type === 'wardrobe.wear' && d) {
      ui.toastBy(ev.by, `ha messo a ${name} ${d.il}`);
    } else if (ev.type === 'wardrobe.buy' && d) {
      ui.toastBy(ev.by, `ha comprato ${d.un} per l'armadio`);
    }
  },
  petOverlay(ui, p, expr) {
    const s = ui.s, w = W.wardrobeOf(s);
    if (!Object.values(w.wearing).some(Boolean)) return '';
    const party = ui.S.specialDay(s, ui.now()).length > 0;
    return wearMarkup(p.species, expr, w.wearing, { party, age: ui.petAge });
  },
  drawItems() { return ''; },
  frame(ui) {
    const s = ui.s;
    if (st.btn) {
      const show = !!(s && s.phase === 'pet' && s.pet && !s.pet.away && !ui.view.capture);
      if (st.btn.hidden === show) st.btn.hidden = !show;
    }
    // si è cambiato da sé: lo dice
    const auto = s && s.wardrobe && s.wardrobe.auto;
    const at = auto ? auto.at : 0;
    if (st.autoAt === null) { st.autoAt = at; return; }
    if (at !== st.autoAt) {
      st.autoAt = at;
      if (!auto || ui.now() - at > 20 * 60e3 || !s.pet || s.pet.asleep) return;
      const d = auto.id && W.ITEMS[auto.id];
      if (d) {
        const o = s.wardrobe.owned[auto.id];
        ui.say(o && o.gift && o.by ? `Oggi mi metto ${d.il} che mi ha regalato ${ui.player(o.by).name}!` : `Oggi mi metto ${d.il}!`);
        ui.setAnim('happy');
      } else if (auto.was && W.ITEMS[auto.was]) {
        ui.say(`Via ${W.ITEMS[auto.was].il}!`);
      }
      if (sheetKind() === 'wardrobe') reopen(ui);
    }
  },
  diary(ui) {
    const s = ui.s, w = W.wardrobeOf(s);
    const on = W.SLOTS.map(x => w.wearing[x.id]).filter(Boolean);
    const gifts = Object.entries(w.owned).filter(([id, o]) => o.gift && W.ITEMS[id]);
    if (!on.length && !gifts.length) return '';
    const esc = ui.esc;
    let html = '<h3>Armadio</h3>';
    if (on.length) html += `<p>Addosso: ${on.map(id => esc(W.ITEMS[id].il)).join(', ')}.</p>`;
    if (gifts.length) html += `<div class="chips">${gifts.map(([id, o]) => `<span style="box-shadow: inset 3px 0 0 ${ui.player(o.by).color}">${esc(W.ITEMS[id].name)}, da ${esc(ui.player(o.by).name)}</span>`).join('')}</div>`;
    return html;
  },
};
