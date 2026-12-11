// Modulo "beauty": trucco e sfilate, l'interfaccia.
// - Trucco: lo specchio della vanità (un foglio con il cucciolo grande): scegli un prodotto e tocca (o trascina) sul viso.
//   Annulla, Struccalo e Fatto. Il trucco si disegna sul cucciolo con petOverlay, nelle sue coordinate (0..120).
// - Sfilata: abito (dall'armadio) e musica, poi la passerella nella stanza: camminata, piroetta e posa finale,
//   con "Scatta una foto". L'altra persona, se è online, la guarda dal vivo e la vota; se no, dal Diario.
// - Reparto "Trucco" del Negozio (shopTab / shopDone, usati da js/ui/shop.js).
import * as B from '../features/beauty.js';
import * as W from '../features/wardrobe.js';
import * as R from '../rarity.js';
import { wearMarkup } from './wardrobe.js';

const INK = '#2b1838', PINK = '#ff8fa8', SUN = '#ffc23d';
const HEART = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';
const STAR5 = 'M0 -1 L.29 -.4 .95 -.31 .47 .15 .59 .81 0 .5 -.59 .81 -.47 .15 -.95 -.31 -.29 -.4Z';
const SPARK = 'M0 -1 L.24 -.24 1 0 .24 .24 0 1 -.24 .24 -1 0 -.24 -.24Z';
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const $ = (id) => document.getElementById(id);
const sheetKind = () => { const el = $('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };

// ---------- il trucco, disegnato ----------
const CHEEKS = [[34, 78], [86, 78]], EYES = [[45, 66], [75, 66]], FEET = [[42, 108], [78, 108]];
// la bocca di ogni espressione (come in js/art.js), per ripassarla col rossetto
const LIPS = {
  happy: { d: 'M51 76 Q60 91 69 76 Z', w: 2.6, open: true }, love: { d: 'M51 76 Q60 91 69 76 Z', w: 2.6, open: true },
  sad: { d: 'M53 83 Q60 76 67 83', w: 4 }, sleep: { d: 'M56 80 Q60 82 64 80', w: 4 }, sick: { d: 'M51 81 q4.5 -4 9 0 q4.5 4 9 0', w: 4 },
  sulk: { d: 'M55 80 Q60 77 65 80', w: 4 }, angry: { d: 'M53 81 L67 79', w: 4 }, yuck: { d: 'M52 78 Q60 84 68 78', w: 4 },
  hungry: { el: [60, 80, 4.6, 5.6] }, tired: { el: [60, 80, 4.1, 3.6] }, eat: { el: [60, 80, 7.6, 6.6] },
  neutral: { d: 'M54 77 Q60 83 66 77', w: 4 },
};
function blush(id) {
  const d = B.PRODUCTS[id];
  return CHEEKS.map(([x, y]) => d.heart
    ? `<path transform="translate(${x} ${y + 1.5}) scale(.72)" d="${HEART}" fill="${d.color}" opacity=".7"/>`
    : `<ellipse cx="${x}" cy="${y}" rx="8.6" ry="5.4" fill="${d.color}" opacity=".55"/><ellipse cx="${x - 2.5}" cy="${y - 1.6}" rx="2.2" ry="1.2" fill="#fff" opacity=".45"/>`).join('');
}
function shadow(id) {
  const d = B.PRODUCTS[id];
  return EYES.map(([x]) => {
    const lid = `M${x - 9} 63.5 Q${x} 50 ${x + 9} 63.5 Q${x} 57 ${x - 9} 63.5Z`;
    if (d.rainbow) {
      return ['#8fd0ff', '#ffe066', '#ff8fa8'].map((c, i) => `<path d="M${x - 8 + i} ${62.5 - i * 2.4} Q${x} ${53 - i * 2.4} ${x + 8 - i} ${62.5 - i * 2.4}" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".9"/>`).join('');
    }
    let out = `<path d="${lid}" fill="${d.color}" opacity="${d.frost ? '.9' : '.75'}"/>`;
    if (d.shine || d.frost) out += `<g fill="#fff"><circle cx="${x - 4}" cy="56.5" r=".9"/><circle cx="${x + 3}" cy="55.2" r=".7"/><circle cx="${x + 6}" cy="58.5" r=".6"/></g>`;
    if (d.frost) out += `<path transform="translate(${x} 54.6) scale(1.6)" d="${SPARK}" fill="#fff"/>`;
    return out;
  }).join('');
}
function liner(id) {
  const d = B.PRODUCTS[id];
  const wing = (x, dir) => `<path d="M${x} 63 Q${x + dir * 4.5} 61.5 ${x + dir * 8} 56.5" stroke="${d.color}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  let out = wing(39, -1) + wing(81, 1);
  if (d.shine) out += `<g fill="#fff"><circle cx="33" cy="58" r=".8"/><circle cx="87" cy="58" r=".8"/></g>`;
  return out;
}
function lips(id, expr) {
  const d = B.PRODUCTS[id], m = LIPS[expr] || LIPS.neutral;
  let out;
  if (m.el) out = `<ellipse cx="${m.el[0]}" cy="${m.el[1]}" rx="${m.el[2]}" ry="${m.el[3]}" fill="none" stroke="${d.color}" stroke-width="2.2"/>`;
  else out = `<path d="${m.d}" stroke="${d.color}" stroke-width="${m.w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (d.gloss) out += m.open ? '<path d="M55 78.4 Q57.5 78 59 78.4" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".85"/>'
    : '<circle cx="57.5" cy="78.6" r="1" fill="#fff" opacity=".85"/>';
  if (d.pearl) out += '<g fill="#fff" stroke="#f0c4d8" stroke-width=".5"><circle cx="50.5" cy="76.6" r="1.3"/><circle cx="69.5" cy="76.6" r="1.3"/></g>';
  if (d.hearts) out += `<path transform="translate(71.5 75) scale(.3)" d="${HEART}" fill="${d.color}"/>`;
  return out;
}
function nails(id) {
  const d = B.PRODUCTS[id];
  return FEET.map(([x]) => [-5, 0, 5].map(dx => `<ellipse cx="${x + dx}" cy="110.4" rx="2" ry="1.45" fill="${d.color}" stroke="${INK}" stroke-opacity=".25" stroke-width=".5"/>${d.dots ? `<circle cx="${x + dx + .5}" cy="110" r=".5" fill="#fff"/>` : ''}`).join('')).join('');
}
function placed(id, x, y, i) {
  const d = B.PRODUCTS[id];
  if (!d) return '';
  if (d.kind === 'mark') return `<circle cx="${x}" cy="${y}" r="1.6" fill="${d.color}"/><circle cx="${x - .5}" cy="${y - .5}" r=".45" fill="#fff" opacity=".5"/>`;
  if (d.kind === 'glitter') {
    if (d.stars) return `<path class="bt-tw" style="animation-delay:${(i % 7) * 0.23}s" transform="translate(${x} ${y}) scale(${(2.2 + (i % 3) * 0.5).toFixed(1)})" d="${SPARK}" fill="${d.color}" stroke="${SUN}" stroke-width=".18"/>`;
    return `<circle cx="${x}" cy="${y}" r="${(0.9 + (i % 3) * 0.25).toFixed(2)}" fill="${d.color}"/><circle cx="${x - .3}" cy="${y - .3}" r=".35" fill="#fff"/>`;
  }
  if (d.shape === 'heart') return `<path transform="translate(${x} ${y + 1}) scale(.5)" d="${HEART}" fill="${d.color}" stroke="#fff" stroke-width="2.2" paint-order="stroke"/>`;
  if (d.shape === 'pumpkin') return `<g transform="translate(${x} ${y})"><ellipse rx="4.4" ry="3.6" fill="${d.color}" stroke="#fff" stroke-width="1"/><path d="M-1.6 -3.2 V3.2 M1.6 -3.2 V3.2" stroke="#e07a1f" stroke-width=".7"/><path d="M0 -3.4 q.6 -1.8 1.8 -2.2" stroke="#5fb84a" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>`;
  return `<path transform="translate(${x} ${y}) scale(5.2)" d="${STAR5}" fill="${d.color}" stroke="#fff" stroke-width=".22" stroke-linejoin="round" paint-order="stroke"/>`;
}
// Il trucco nelle coordinate del cucciolo. o.hideEyes: c'è qualcosa sugli occhi (occhiali): ombretto e eyeliner restano sotto.
export function lookMarkup(look, expr = 'neutral', o = {}) {
  if (!look || typeof look !== 'object') return '';
  const v = look.v || {};
  const ok = (k) => B.isProduct(v[k]) && B.PRODUCTS[v[k]].kind === k;
  let out = '';
  if (ok('blush')) out += blush(v.blush);
  if (!o.hideEyes && ok('shadow')) out += shadow(v.shadow);
  if (!o.hideEyes && ok('liner')) out += liner(v.liner);
  if (ok('lips')) out += lips(v.lips, expr);
  if (ok('nails')) out += nails(v.nails);
  (Array.isArray(look.m) ? look.m : []).forEach((e, i) => { if (Array.isArray(e) && B.isProduct(e[0])) out += placed(e[0], +e[1] || 0, +e[2] || 0, i); });
  return out ? `<g class="bt-look">${out}</g>` : '';
}
// Si vede qualcosa sugli occhi? (vedi wearMarkup in js/ui/wardrobe.js)
const eyesCovered = (wearing, expr) => {
  const face = wearing && wearing.viso && W.ITEMS[wearing.viso];
  return !!face && (expr !== 'sleep' || !!face.night);
};
// Il cucciolo con trucco e abito: per lo specchio, le sfilate e le foto.
export function dressedPet(A, sp, expr, o = {}) {
  const wearing = o.outfit || {};
  return A.petMarkup(sp, expr, { form: o.form || null, clean: 100, age: o.age })
    + lookMarkup(o.look, expr, { hideEyes: eyesCovered(wearing, expr) })
    + wearMarkup(sp, expr, wearing, { age: o.age });
}

// Il trucco in una foto (js/ui/photos.js): ph.look, sotto gli occhiali di ph.wear.
export function photoLookMarkup(ph) {
  if (!ph || !ph.look) return '';
  try { return lookMarkup(ph.look, ph.expr, { hideEyes: eyesCovered(ph.wear, ph.expr) }); } catch { return ''; }
}

// La passerella nella stanza (coordinate della scena 390x560): anche nelle foto delle sfilate.
export function runwayMarkup(name = '') {
  const bulbs = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, y = 412 + u * 148;
    const xl = 160 - u * 92, xr = 230 + u * 92;
    bulbs.push(`<circle cx="${f1(xl)}" cy="${f1(y)}" r="${f1(2.4 + u * 2)}" fill="${i % 2 ? '#fff6c9' : SUN}"/>`);
    bulbs.push(`<circle cx="${f1(xr)}" cy="${f1(y)}" r="${f1(2.4 + u * 2)}" fill="${i % 2 ? SUN : '#fff6c9'}"/>`);
  }
  const heads = [[22, 548, '#ffd0da'], [48, 556, '#d9c8f7'], [74, 560, '#bfe4ff'], [316, 560, '#ffe6a8'], [342, 554, '#ffd0da'], [368, 548, '#c9f0d9']]
    .map(([x, y, c]) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="15" ry="16" fill="${c}"/><ellipse cx="-9" cy="-12" rx="4" ry="6" fill="${c}"/><ellipse cx="9" cy="-12" rx="4" ry="6" fill="${c}"/></g>`).join('');
  const title = String(name || '').replace(/[<>&"]/g, '').slice(0, 18);
  return `<g class="bt-run">
    <rect x="0" y="0" width="390" height="560" fill="${INK}" opacity=".32"/>
    <path d="M70 70 L150 470 L250 470Z" fill="#fff6c9" opacity=".16"/><path d="M320 70 L140 470 L240 470Z" fill="#fff6c9" opacity=".16"/>
    <path d="M160 412 H230 L322 560 H68Z" fill="${PINK}"/>
    <path d="M182 412 H208 L250 560 H140Z" fill="#ffb3c5"/>
    <path d="M160 412 L68 560 M230 412 L322 560" stroke="${SUN}" stroke-width="3"/>
    <ellipse cx="195" cy="492" rx="70" ry="14" fill="#fff6c9" opacity=".28"/>
    ${bulbs.join('')}
    <g transform="translate(195 96)"><path d="M-118 -18 H118 L106 0 L118 18 H-118 L-106 0Z" fill="${PINK}" stroke="#fff" stroke-width="3"/>
      <text x="0" y="6" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="16" fill="#fff">${title ? `Passerella di ${title}` : 'Passerella'}</text></g>
    <g fill="${SUN}"><circle cx="70" cy="70" r="9"/><circle cx="320" cy="70" r="9"/></g><g fill="#fff"><circle cx="70" cy="70" r="4"/><circle cx="320" cy="70" r="4"/></g>
    ${heads}
  </g>`;
}

// ---------- icone dei prodotti ----------
export function productIcon(id) {
  const d = B.PRODUCTS[id];
  if (!d) return '';
  const c = d.color;
  const glow = R.rank(B.rarityOf(id)) >= 4 ? `<circle cx="20" cy="20" r="18" fill="#fff3b0" opacity=".7"/>` : '';
  let art;
  switch (d.kind) {
    case 'blush': art = `<circle cx="20" cy="21" r="14" fill="#f3e3ea" stroke="${INK}" stroke-width="2"/><circle cx="20" cy="21" r="9.5" fill="${c}"/>${d.heart ? `<path transform="translate(20 22) scale(.55)" d="${HEART}" fill="#fff" opacity=".7"/>` : '<ellipse cx="16.5" cy="17.5" rx="3" ry="1.8" fill="#fff" opacity=".55"/>'}`; break;
    case 'shadow': art = d.rainbow
      ? `<rect x="6" y="10" width="28" height="21" rx="6" fill="#f3e3ea" stroke="${INK}" stroke-width="2"/><circle cx="14" cy="20.5" r="5" fill="#8fd0ff"/><circle cx="20" cy="20.5" r="5" fill="#ffe066" opacity=".95"/><circle cx="26" cy="20.5" r="5" fill="${PINK}" opacity=".95"/>`
      : `<rect x="6" y="10" width="28" height="21" rx="6" fill="#f3e3ea" stroke="${INK}" stroke-width="2"/><ellipse cx="20" cy="20.5" rx="9" ry="6.5" fill="${c}"/>${d.shine || d.frost ? '<g fill="#fff"><circle cx="16" cy="18" r="1.3"/><circle cx="23" cy="22" r="1"/></g>' : ''}`; break;
    case 'liner': art = `<g transform="rotate(-40 20 20)"><rect x="17" y="5" width="6" height="24" rx="3" fill="${INK}"/><rect x="17" y="12" width="6" height="4" fill="${c === INK ? PINK : c}"/><path d="M17 29 L20 36 L23 29Z" fill="${c}"/></g>`; break;
    case 'lips': art = `<rect x="13" y="22" width="14" height="13" rx="3" fill="${INK}"/><rect x="14.5" y="18" width="11" height="6" rx="1.5" fill="#d9c8e0"/><path d="M15.5 18 V10 Q15.5 6 20 4 Q24.5 6 24.5 10 V18Z" fill="${c}" stroke="${INK}" stroke-width="1.5"/>${d.gloss ? '<path d="M18 9 V15" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>' : ''}${d.pearl ? '<circle cx="20" cy="29" r="2.2" fill="#fff"/>' : ''}`; break;
    case 'nails': art = `<rect x="15" y="5" width="10" height="9" rx="2" fill="${INK}"/><path d="M11 17 Q11 14 14 14 H26 Q29 14 29 17 V31 Q29 35 25 35 H15 Q11 35 11 31Z" fill="${c}" stroke="${INK}" stroke-width="2"/>${d.dots ? '<g fill="#fff"><circle cx="16" cy="21" r="1.4"/><circle cx="23" cy="25" r="1.4"/><circle cx="17" cy="30" r="1.4"/></g>' : '<path d="M15 19 V28" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>'}`; break;
    case 'mark': art = `<circle cx="20" cy="20" r="14" fill="#ffe3e8"/><circle cx="23" cy="22" r="3" fill="${c}"/><path d="M11 14 Q14 11 17 12" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; break;
    case 'glitter': art = d.stars
      ? `<path d="M12 12 H28 V33 Q28 36 25 36 H15 Q12 36 12 33Z" fill="#fff8e0" stroke="${SUN}" stroke-width="2"/><rect x="11" y="6" width="18" height="6" rx="2" fill="${SUN}"/><g fill="${SUN}"><path transform="translate(17 22) scale(4)" d="${SPARK}"/><path transform="translate(24 29) scale(3)" d="${SPARK}"/></g><path transform="translate(31 8) scale(3.5)" d="${SPARK}" fill="${SUN}"/>`
      : `<path d="M12 12 H28 V33 Q28 36 25 36 H15 Q12 36 12 33Z" fill="#fff" stroke="${INK}" stroke-width="2"/><rect x="11" y="6" width="18" height="6" rx="2" fill="${PINK}"/><g fill="${c}"><circle cx="17" cy="20" r="1.6"/><circle cx="23" cy="24" r="1.6"/><circle cx="18" cy="29" r="1.6"/><circle cx="24" cy="31" r="1.2"/></g>`; break;
    default: {
      const shape = d.shape === 'heart' ? `<path transform="translate(15 17) scale(.5)" d="${HEART}" fill="${c}"/><path transform="translate(25 27) scale(.4)" d="${HEART}" fill="${c}"/>`
        : d.shape === 'pumpkin' ? `<ellipse cx="15" cy="16" rx="5" ry="4" fill="${c}"/><ellipse cx="25" cy="27" rx="4.5" ry="3.6" fill="${c}"/>`
          : `<path transform="translate(15 16) scale(5)" d="${STAR5}" fill="${c}"/><path transform="translate(25 27) scale(4)" d="${STAR5}" fill="${c}"/>`;
      art = `<rect x="7" y="7" width="26" height="26" rx="5" fill="#fff" stroke="${INK}" stroke-width="2"/>${shape}`;
    }
  }
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${glow}${art}</svg>`;
}

// ---------- stile ----------
const CSS = `
.bt-look .bt-tw, .bt-tw { animation: bttw 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes bttw { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
.bt-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 44px 8px 0; }
.bt-top h2 { margin: 0 !important; }
.bt-mirror { position: relative; margin: 0 auto 10px; width: min(300px, 82vw); aspect-ratio: 1 / 1; border-radius: 50%; padding: 10px;
  background: radial-gradient(circle at 35% 30%, #fff, #ffeef2 60%, #ffd0da); box-shadow: 0 0 0 6px ${SUN}, 0 0 0 9px #fff3d6, 0 8px 22px rgba(43,24,56,.18); }
.bt-mirror svg { width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair; border-radius: 50%; }
.bt-mirror::before, .bt-mirror::after { content: ''; position: absolute; width: 14px; height: 14px; border-radius: 50%; background: #fff3d6; box-shadow: 0 0 0 3px ${SUN}; top: 50%; }
.bt-mirror::before { left: -16px; } .bt-mirror::after { right: -16px; }
.bt-tip { text-align: center; min-height: 22px; margin: 4px 0 8px; font-weight: 800; color: var(--soft); }
.bt-tip.warn { color: #e23d78; }
.bt-kinds { display: grid; gap: 8px; margin: 0 0 10px; }
.bt-kind { display: flex; align-items: center; gap: 8px; }
.bt-kind > small { flex: none; width: 78px; font-weight: 800; color: var(--soft); font-size: 13px; }
.bt-row { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding: 2px; }
.bt-row::-webkit-scrollbar { display: none; }
.bt-prod { flex: none; width: 52px; height: 52px; border-radius: 16px; border: 2px solid var(--line); background: #fff; padding: 4px; display: grid; place-items: center; }
.bt-prod svg { width: 40px; height: 40px; }
.bt-prod.on { border-color: ${PINK}; background: #ffeef2; box-shadow: 0 0 0 2px ${PINK}; }
.bt-prod.used::after { content: ''; position: absolute; }
.bt-prod.used { position: relative; }
.bt-prod.used::before { content: ''; position: absolute; right: 3px; top: 3px; width: 9px; height: 9px; border-radius: 50%; background: #2fa36b; border: 2px solid #fff; }
.bt-prod.r4 { border-color: ${SUN}; background: #fff8e0; }
.bt-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.bt-acts .btn { min-height: 44px; font-size: 15px; }
.bt-acts .main { grid-column: 1 / -1; }
.bt-opt { display: flex; gap: 6px; flex-wrap: wrap; margin: 4px 0 12px; }
.bt-opt button { border: 2px solid var(--line); background: #fff; border-radius: 99px; min-height: 40px; padding: 0 12px; font-weight: 800; font-size: 14px; color: ${INK}; display: inline-flex; align-items: center; gap: 6px; }
.bt-opt button.on { border-color: ${PINK}; background: #ffeef2; }
.bt-opt button svg { width: 30px; height: 26px; }
.bt-stage { display: grid; grid-template-columns: 128px minmax(0, 1fr); gap: 12px; align-items: center; background: linear-gradient(135deg, #fff3d6, #ffe1e8); border-radius: 22px; padding: 8px 12px 8px 8px; margin: 0 0 12px; }
.bt-stage svg { width: 128px; height: 128px; display: block; }
.bt-stage b { font-family: Fredoka, Nunito, sans-serif; font-size: 18px; display: block; line-height: 1.15; }
.bt-stage small { color: var(--soft); font-weight: 800; font-size: 13px; display: block; margin-top: 4px; }
.bt-tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
.bt-tags span { background: #fff; border-radius: 99px; padding: 2px 9px; font-size: 12px; font-weight: 800; color: #a86a00; box-shadow: inset 0 0 0 1.5px ${SUN}; }
.bt-hearts { display: flex; justify-content: center; gap: 6px; margin: 10px 0 14px; }
.bt-hearts button { border: 0; background: none; padding: 2px; width: 52px; height: 52px; }
.bt-hearts button svg { width: 100%; height: 100%; transition: transform .12s; }
.bt-hearts button:active svg { transform: scale(.86); }
.bt-hearts.small { justify-content: flex-start; margin: 6px 0 0; gap: 2px; }
.bt-hearts.small button { width: 38px; height: 38px; }
.bt-score { text-align: center; font-family: Fredoka, Nunito, sans-serif; font-size: 34px; font-weight: 700; margin: 4px 0; }
.bt-score small { font-size: 16px; color: var(--soft); }
.bt-awards { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin: 8px 0 12px; }
.bt-awards span { background: linear-gradient(#fff8e0, #fff3d6); border-radius: 99px; padding: 4px 12px; font-weight: 800; font-size: 14px; color: #a86a00; box-shadow: inset 0 0 0 2px ${SUN}; }
.bt-card { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 10px; align-items: center; border: 1px solid var(--line); background: var(--card); border-radius: 18px; padding: 6px 10px 8px 6px; margin: 0 0 8px; }
.bt-card svg.pv { width: 74px; height: 74px; display: block; }
.bt-card b { font-family: Fredoka, Nunito, sans-serif; font-size: 16px; }
.bt-card small { color: var(--soft); font-weight: 800; font-size: 13px; display: block; }
.bt-shot { position: absolute; left: 50%; top: 116px; transform: translateX(-50%); z-index: 4; border: 0; border-radius: 99px; min-height: 48px; padding: 0 20px 0 12px;
  background: ${INK}; color: #fff; font-weight: 800; font-size: 16px; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 5px 0 rgba(43,24,56,.25); animation: btpop .35s cubic-bezier(.2,1.4,.4,1); }
.bt-shot svg { width: 28px; height: 28px; }
@keyframes btpop { from { transform: translateX(-50%) scale(.4); opacity: 0; } }
.bt-flash { position: absolute; inset: 0; background: #fff; z-index: 5; pointer-events: none; animation: btflash .5s ease-out forwards; }
@keyframes btflash { from { opacity: .9; } to { opacity: 0; } }
`;

const ACORN = (A) => `<svg viewBox="0 0 20 22" aria-hidden="true" style="width:15px;height:17px;vertical-align:-3px">${A.acornMarkup}</svg>`;
const heartSvg = (on, size = 1) => `<svg viewBox="-11 -11 22 19" aria-hidden="true"><path d="${HEART}" transform="scale(${size})" fill="${on ? '#ff4d7a' : '#fff'}" stroke="${on ? '#e23d78' : '#e9c6d2'}" stroke-width="1.6"/></svg>`;
const CAMERA = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 13 a3 3 0 0 1 3 -3 h4 l2.5 -3.5 h7 L26 10 h4 a3 3 0 0 1 3 3 v15 a3 3 0 0 1 -3 3 H10 a3 3 0 0 1 -3 -3Z" fill="${PINK}"/><circle cx="20" cy="20.5" r="7.2" fill="#fff"/><circle cx="20" cy="20.5" r="4.6" fill="${INK}"/><circle cx="29" cy="14.5" r="1.6" fill="${SUN}"/></svg>`;
const ICON_TRUCCO = `<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="18" rx="13" ry="14" fill="#fff3d6" stroke="${SUN}" stroke-width="3"/><ellipse cx="20" cy="18" rx="9" ry="10" fill="#ffeef2"/><ellipse cx="15" cy="21" rx="3" ry="2" fill="${PINK}"/><ellipse cx="25" cy="21" rx="3" ry="2" fill="${PINK}"/><circle cx="16" cy="16" r="1.6" fill="${INK}"/><circle cx="24" cy="16" r="1.6" fill="${INK}"/><path d="M17.5 24 Q20 26 22.5 24" stroke="#e23d3d" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M20 32 V37 M14 37 H26" stroke="${SUN}" stroke-width="3" stroke-linecap="round"/><path transform="translate(33 7) scale(3.5)" d="${SPARK}" fill="${SUN}"/></svg>`;
const ICON_SFILATA = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M16 14 H24 L34 37 H6Z" fill="${PINK}"/><path d="M18.5 14 H21.5 L25 37 H15Z" fill="#ffb3c5"/><path d="M5 3 L14 22 L19 20Z M35 3 L26 22 L21 20Z" fill="${SUN}" opacity=".45"/><path transform="translate(20 9) scale(6)" d="${STAR5}" fill="${SUN}" stroke="${INK}" stroke-width=".25" stroke-linejoin="round"/></svg>`;

// ---------- lo specchio ----------
const mir = { sel: null, draft: { v: {}, m: [] }, undo: [], down: false, last: null, tip: '', warn: false, expr: 'happy', exprUntil: 0, zone: null };
const ZONE_POINTS = { blush: CHEEKS, shadow: [[45, 60], [75, 60]], liner: [[35, 60], [85, 60]], lips: [[60, 80]], nails: FEET };
const ZONE_HINT = { blush: 'Tocca le guance', shadow: 'Tocca sopra gli occhi', liner: 'Tocca l\'angolo degli occhi', lips: 'Tocca la bocca', nails: 'Tocca i piedini' };
const ZONE_WRONG = { blush: 'Il fard va sulle guance!', shadow: 'L\'ombretto va sopra gli occhi!', liner: 'L\'eyeliner va all\'angolo degli occhi!', lips: 'Il rossetto va sulla bocca!', nails: 'Lo smalto va sui piedini!' };
const copyLook = (l) => ({ v: { ...((l && l.v) || {}) }, m: ((l && l.m) || []).map(e => e.slice()) });
const lookEmpty = (l) => !l || (!Object.keys(l.v || {}).length && !(l.m || []).length);

function mirrorPet(ui) {
  const s = ui.s, p = s.pet, A = ui.A;
  const expr = performance.now() < mir.exprUntil ? mir.expr : 'happy';
  let zone = '';
  if (mir.sel) {
    const d = B.PRODUCTS[mir.sel];
    if (B.KINDS[d.kind].zone) zone = ZONE_POINTS[d.kind].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${d.kind === 'lips' ? 9 : 8}" fill="none" stroke="${SUN}" stroke-width="1.4" stroke-dasharray="3 2.4" class="bt-tw"/>`).join('');
  }
  return `${A.petMarkup(p.species, expr, { form: p.form, clean: 100, age: ui.petAge })}${lookMarkup(mir.draft, expr)}${zone}`;
}
function renderMirror(ui) {
  const svg = $('btMirror'), tip = $('btTip');
  if (!svg) return;
  svg.innerHTML = mirrorPet(ui);
  if (tip) { tip.textContent = mir.tip; tip.classList.toggle('warn', mir.warn); }
  const used = new Set(B.lookIds(mir.draft));
  document.querySelectorAll('#sheetBody [data-bt-prod]').forEach(b => {
    b.classList.toggle('on', b.dataset.btProd === mir.sel);
    b.classList.toggle('used', used.has(b.dataset.btProd));
  });
  const undo = $('btUndo');
  if (undo) undo.disabled = !mir.undo.length;
}
function openMirror(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet || s.pet.away) return;
  if (s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  const esc = ui.esc;
  mir.draft = copyLook(B.currentLook(s));
  mir.undo = []; mir.sel = null; mir.tip = 'Scegli un prodotto, poi tocca sul viso.'; mir.warn = false;
  const owned = Object.keys(B.PRODUCTS).filter(id => B.owns(s, id));
  const kinds = Object.keys(B.KINDS).map(k => {
    const ids = owned.filter(id => B.PRODUCTS[id].kind === k);
    if (!ids.length) return '';
    return `<div class="bt-kind"><small>${esc(B.KINDS[k].label)}</small><div class="bt-row">${ids.map(id => `<button type="button" class="bt-prod r${R.rank(B.rarityOf(id))}" data-bt-prod="${id}" aria-label="${esc(B.PRODUCTS[id].name)}" title="${esc(B.PRODUCTS[id].name)}">${productIcon(id)}</button>`).join('')}</div></div>`;
  }).join('');
  const more = Object.keys(B.PRODUCTS).length - owned.length;
  ui.openSheet(`<div class="bt-top"><h2>Lo specchio</h2></div>
    <div class="bt-mirror"><svg id="btMirror" viewBox="6 16 108 108" aria-label="${esc(s.pet.name)} allo specchio"></svg></div>
    <p class="bt-tip" id="btTip"></p>
    <div class="bt-kinds">${kinds}</div>
    <div class="bt-acts">
      <button type="button" class="btn alt" id="btUndo">Annulla</button>
      <button type="button" class="btn alt" id="btClear">Struccalo</button>
      <button type="button" class="btn main" id="btSave">Fatto, così è perfetto!</button>
    </div>
    ${more ? `<button type="button" class="btn alt wide" data-bt-goshop="1" style="margin-top:10px">Altri ${more} trucchi nel Negozio</button>` : ''}
    <p class="muted" style="margin-top:10px">Il trucco resta finché non gli fate il bagno (o al massimo due giorni).</p>`, 'beauty');
  bindMirror(ui);
  renderMirror(ui);
}
function mirrorPoint(svg, e) {
  const p = svg.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function pushUndo() { mir.undo.push(copyLook(mir.draft)); if (mir.undo.length > 40) mir.undo.shift(); }
function tryPlace(ui, pt, dragging) {
  const id = mir.sel;
  if (!id) { mir.tip = 'Prima scegli un prodotto qui sotto.'; mir.warn = true; return false; }
  const d = B.PRODUCTS[id], kind = d.kind, K = B.KINDS[kind];
  if (K.zone) {
    if (dragging) return false;
    const near = ZONE_POINTS[kind].some(([x, y]) => Math.hypot(pt.x - x, pt.y - y) < (kind === 'nails' ? 18 : 21));
    if (!near) { mir.tip = ZONE_WRONG[kind]; mir.warn = true; return false; }
    pushUndo();
    if (mir.draft.v[kind] === id) { delete mir.draft.v[kind]; mir.tip = `Via ${d.name.toLowerCase()}.`; }
    else { mir.draft.v[kind] = id; mir.tip = `${d.name}: che meraviglia!`; }
    mir.warn = false;
    return true;
  }
  const x = Math.round(pt.x), y = Math.round(pt.y);
  if (x < B.AREA.x0 || x > B.AREA.x1 || y < B.AREA.y0 || y > B.AREA.y1) { if (!dragging) { mir.tip = 'Un po\' più vicino, sul cucciolo!'; mir.warn = true; } return false; }
  const m = mir.draft.m;
  if (kind === 'glitter') {
    if (dragging && mir.last && Math.hypot(x - mir.last.x, y - mir.last.y) < 5.5) return false;
  } else if (dragging) return false;
  const same = m.filter(e => B.PRODUCTS[e[0]] && B.PRODUCTS[e[0]].kind === kind);
  if (!dragging) pushUndo();
  if (kind === 'mark') { mir.draft.m = m.filter(e => B.PRODUCTS[e[0]].kind !== 'mark'); mir.draft.m.push([id, x, y]); }
  else {
    if (same.length >= K.max) { mir.tip = `Bastano così: al massimo ${K.max} ${K.label.toLowerCase()}.`; mir.warn = true; return false; }
    if (m.length >= B.MAX_MARKS) { mir.tip = 'Basta così, è già un capolavoro!'; mir.warn = true; return false; }
    m.push([id, x, y]);
  }
  mir.last = { x, y };
  mir.tip = kind === 'glitter' ? 'Trascina il dito per spargerne ancora!' : `${d.name}: tocca ancora per metterne un altro.`;
  mir.warn = false;
  return true;
}
function bindMirror(ui) {
  const svg = $('btMirror'), body = $('sheetBody');
  body.querySelectorAll('[data-bt-prod]').forEach(b => b.addEventListener('click', () => {
    ui.sfx.pop();
    const id = b.dataset.btProd, d = B.PRODUCTS[id];
    mir.sel = mir.sel === id ? null : id;
    mir.tip = mir.sel ? (B.KINDS[d.kind].zone ? `${d.name}: ${ZONE_HINT[d.kind].toLowerCase()}.` : d.kind === 'glitter' ? `${d.name}: tocca o trascina sul viso.` : `${d.name}: tocca dove vuoi.`) : 'Scegli un prodotto, poi tocca sul viso.';
    mir.warn = false;
    renderMirror(ui);
  }));
  svg.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    mir.down = true; mir.last = null;
    try { svg.setPointerCapture(e.pointerId); } catch { /* ok */ }
    if (tryPlace(ui, mirrorPoint(svg, e), false)) {
      ui.beep(1200 + Math.random() * 500, 0.05, 'sine', 0.03);
      if (B.KINDS[B.PRODUCTS[mir.sel].kind].zone) { mir.expr = 'love'; mir.exprUntil = performance.now() + 900; setTimeout(() => renderMirror(ui), 950); }
    } else if (mir.warn) ui.sfx.no();
    renderMirror(ui);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!mir.down || !mir.sel || B.PRODUCTS[mir.sel].kind !== 'glitter') return;
    if (tryPlace(ui, mirrorPoint(svg, e), true)) { ui.beep(1800 + Math.random() * 900, 0.03, 'sine', 0.015); renderMirror(ui); }
  });
  const up = () => { mir.down = false; mir.last = null; };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  $('btUndo').addEventListener('click', () => {
    if (!mir.undo.length) return;
    ui.sfx.tap();
    mir.draft = mir.undo.pop();
    mir.tip = 'Annullato.'; mir.warn = false;
    renderMirror(ui);
  });
  $('btClear').addEventListener('click', () => {
    if (lookEmpty(mir.draft)) return;
    ui.sfx.pop();
    pushUndo();
    mir.draft = { v: {}, m: [] };
    mir.tip = 'Tutto struccato. Tocca Fatto per tenerlo così.'; mir.warn = false;
    renderMirror(ui);
  });
  $('btSave').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    const empty = lookEmpty(mir.draft);
    const had = !!B.currentLook(ui.s);
    if (empty && !had) { ui.closeSheet(); return; }
    const r = await ui.act(empty ? 'beauty.clear' : 'beauty.apply', empty ? {} : { look: mir.draft });
    if (!r) { b.disabled = false; return; }
    if (!r.ok) { ui.sfx.no(); mir.tip = r.say || 'Non si può adesso.'; mir.warn = true; renderMirror(ui); b.disabled = false; return; }
    ui.closeSheet();
    ui.react(r.say ? r : { ...r, say: empty ? 'Pulito pulito!' : 'Come sto?' });
    if (!empty) {
      const k = ui.petScale(ui.now()), base = ui.petBase();
      for (let i = 0; i < 6; i++) setTimeout(() => ui.star(ui.view.x + ui.rand(-40, 40) * k, base - ui.rand(30, 100) * k, i % 2 ? SUN : PINK), i * 90);
    }
  });
}

// ---------- la sfilata: preparazione ----------
const prep = { outfit: null, music: 'pop' };
const MUSIC_ICON = {
  pop: `<svg viewBox="0 0 30 26"><circle cx="9" cy="19" r="5" fill="${PINK}"/><path d="M13 19 V5 L25 2 V15" stroke="${INK}" stroke-width="2.4" fill="none"/><circle cx="21" cy="16" r="4.5" fill="${PINK}"/></svg>`,
  disco: `<svg viewBox="0 0 30 26"><circle cx="15" cy="14" r="10" fill="#d9c8f7" stroke="${INK}" stroke-width="2"/><path d="M5 14 H25 M15 4 V24 M8 7 L22 21 M22 7 L8 21" stroke="#fff" stroke-width="1.4"/><path d="M15 0 V4" stroke="${INK}" stroke-width="2"/></svg>`,
  jazz: `<svg viewBox="0 0 30 26"><path d="M6 4 V16 Q6 23 13 23 Q20 23 21 16 L24 9" stroke="${SUN}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="24" cy="7" r="3" fill="${INK}"/></svg>`,
  carillon: `<svg viewBox="0 0 30 26"><rect x="5" y="12" width="20" height="11" rx="3" fill="#bfe4ff" stroke="${INK}" stroke-width="2"/><path d="M15 12 V5" stroke="${INK}" stroke-width="2"/><path transform="translate(15 5) scale(4)" d="${STAR5}" fill="${SUN}"/></svg>`,
};
const TAG_LABEL = { tinta: 'Tutto in tinta', stagione: 'Di stagione', completo: 'Look completo' };
function openPrep(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet || s.pet.away) return;
  if (s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  if (run) return;
  const esc = ui.esc, A = ui.A, p = s.pet, w = W.wardrobeOf(s);
  if (!prep.outfit) prep.outfit = B.cleanOutfit(s, null);
  const outfit = B.cleanOutfit(s, prep.outfit);
  prep.outfit = outfit;
  const look = B.currentLook(s);
  const c = B.coherence(outfit, look, B.seasonOf(s, ui.now()));
  const slots = W.SLOTS.map(sl => {
    const ids = Object.keys(w.owned).filter(id => W.isItem(id) && W.ITEMS[id].slot === sl.id);
    const btn = (id) => `<button type="button" data-bt-slot="${sl.id}" data-id="${id || ''}" class="${(outfit[sl.id] || '') === (id || '') ? 'on' : ''}">${id ? esc(W.ITEMS[id].name) : 'Niente'}</button>`;
    return `<b>${esc(sl.label)}</b><div class="bt-opt">${btn(null)}${ids.map(btn).join('')}</div>`;
  }).join('');
  const none = !Object.keys(w.owned).some(W.isItem);
  const music = Object.entries(B.MUSIC).map(([k, m]) => `<button type="button" data-bt-music="${k}" class="${prep.music === k ? 'on' : ''}">${MUSIC_ICON[k]}${esc(m.label)}</button>`).join('');
  const b = B.beautyOf(s);
  const left = B.SHOW.perDay - (b.day === ui.S.dateKey(ui.now(), s.tz) ? b.today || 0 : 0);
  const pid = ui.partnerId();
  const live = pid && ui.presence.includes(pid);
  ui.openSheet(`<div class="bt-top"><h2>La sfilata</h2></div>
    <div class="bt-stage"><svg viewBox="-8 -6 136 124" aria-hidden="true">${dressedPet(A, p.species, 'happy', { form: p.form, outfit, look, age: ui.petAge })}</svg>
      <div><b>${esc(p.name)} in passerella</b><small>${look ? 'Con il trucco di adesso.' : 'Senza trucco: potete truccarlo allo specchio prima.'}</small>
      <div class="bt-tags">${c.tags.map(t => `<span>${TAG_LABEL[t]}</span>`).join('')}${c.bonus ? `<span>Stile +${c.bonus}</span>` : ''}</div></div></div>
    ${none ? '<p class="muted">L\'armadio è vuoto: sfila così com\'è (gli accessori si comprano nel Negozio).</p>' : slots}
    <b>La musica</b><div class="bt-opt">${music}</div>
    <p class="muted">${pid ? (live ? `${esc(ui.player(pid).name)} è online: guarda la sfilata dal vivo e la vota.` : `${esc(ui.player(pid).name)} la potrà votare dal Diario.`) : 'Quando ci sarà anche l\'altra persona, potrà votare le sfilate.'} Bonus di stile con i colori intonati e le cose di stagione.</p>
    <div class="row"><button type="button" class="btn alt" data-bt-mirror="1">Allo specchio</button>
    <button type="button" class="btn" id="btGo" ${left > 0 ? '' : 'disabled'}>${left > 0 ? 'Via alla sfilata!' : 'Basta per oggi'}</button></div>`, 'beauty-prep');
  const body = $('sheetBody');
  body.querySelectorAll('[data-bt-slot]').forEach(x => x.addEventListener('click', () => { ui.sfx.pop(); prep.outfit = { ...prep.outfit, [x.dataset.btSlot]: x.dataset.id || null }; openPrep(ui); }));
  body.querySelectorAll('[data-bt-music]').forEach(x => x.addEventListener('click', () => { prep.music = x.dataset.btMusic; playPreview(ui, prep.music); openPrep(ui); }));
  $('btGo').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const r = await ui.act('beauty.show', { outfit: prep.outfit, music: prep.music });
    if (!r) { btn.disabled = false; return; }
    if (!r.ok) { ui.react(r); btn.disabled = false; return; }
    ui.closeSheet();
    if (r.coins) setTimeout(() => ui.coinFx(r.coins), 9000);
    startRun(ui, r.show, true);
  });
}

// ---------- la musica (Web Audio, con ui.beep) ----------
const semi = (base, n) => base * Math.pow(2, n / 12);
const SONGS = {
  pop: { bpm: 236, lead: [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 4, 2], leadW: 'square', leadV: 0.018, base: 523, bass: [0, null, 0, null, -3, null, -3, null, -7, null, -7, null, -5, null, -5, null], bassB: 131 },
  disco: { bpm: 248, lead: [null, 7, null, 12, null, 10, null, 7, null, 7, null, 12, 14, 12, 10, 7], leadW: 'sawtooth', leadV: 0.01, base: 440, bass: [0, 12, 0, 12, 0, 12, 0, 12, 5, 17, 5, 17, 7, 19, 7, 19], bassB: 55, hat: true },
  jazz: { bpm: 180, lead: [7, null, 10, 9, null, 7, 5, null, 4, null, 7, null, 2, null, null, null], leadW: 'triangle', leadV: 0.03, base: 392, bass: [0, null, 4, null, 7, null, 9, null, 10, null, 9, null, 7, null, 4, null], bassB: 98, swing: true },
  carillon: { bpm: 168, lead: [12, 16, 19, 24, 19, 16, 12, 16, 14, 17, 21, 26, 21, 17, 14, 11], leadW: 'sine', leadV: 0.035, base: 523, bass: [0, null, null, null, null, null, null, null, 2, null, null, null, -5, null, null, null], bassB: 262 },
};
let music = null;
function startMusic(ui, kind) {
  stopMusic();
  holder = ui; if (ui.holdMusic) ui.holdMusic('sfilata', true); // la sfilata ha la sua musica
  const song = SONGS[kind] || SONGS.pop;
  const step = 60 / song.bpm;
  let i = 0;
  const bar = () => {
    for (let k = 0; k < 16; k++, i++) {
      const at = k * step + (song.swing && k % 2 ? step * 0.25 : 0);
      const n = song.lead[k], bn = song.bass[k];
      if (n !== null) ui.beep(semi(song.base, n), step * (song.leadW === 'sine' ? 2.4 : 0.9), song.leadW, song.leadV, at);
      if (bn !== null) ui.beep(semi(song.bassB, bn), step * 1.6, 'triangle', 0.05, at);
      if (song.hat && k % 2) ui.beep(7000, 0.02, 'square', 0.005, at);
    }
  };
  bar();
  music = setInterval(bar, step * 16 * 1000);
}
let holder = null;
function stopMusic() {
  if (music) { clearInterval(music); music = null; }
  if (holder) { if (holder.holdMusic) holder.holdMusic('sfilata', false); holder = null; }
}
function playPreview(ui, kind) {
  const song = SONGS[kind] || SONGS.pop, step = 60 / song.bpm;
  for (let k = 0; k < 8; k++) if (song.lead[k] !== null) ui.beep(semi(song.base, song.lead[k]), step * 0.9, song.leadW, song.leadV, k * step);
}

// ---------- la sfilata in passerella ----------
let run = null;      // { show, t0, mine, g, key, shot, ended }
const T = { intro: 900, walk: 6400, twirl: 7700, pose: 14500 };
function startRun(ui, sh, mine) {
  if (!sh || run) return;
  const G = ui.G;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  G.fx.appendChild(g);
  run = { show: sh, t0: performance.now(), mine, g, key: '', shot: null, flashes: 0 };
  G.pet.style.visibility = 'hidden';
  ui.capture({
    hint: mine ? 'In passerella! Tocca per i flash dei fotografi' : `La sfilata di ${sh.name}: tocca per i flash!`,
    down(pt) { flash(ui, pt.x, pt.y); },
    end() { stopRun(ui, true); },
  });
  startMusic(ui, sh.music);
  ui.redrawRoom();
}
function flash(ui, x, y) {
  ui.sparkle(x, y, '#fff');
  ui.beep(2400, 0.02, 'square', 0.02);
  if (run) run.flashes++;
}
function stopRun(ui, early) {
  const r = run;
  if (!r) return;
  run = null;
  stopMusic();
  if (r.g) r.g.remove();
  if (r.shot) r.shot.remove();
  ui.G.pet.style.visibility = '';
  ui.redrawRoom();
  if (!early) ui.release();
  setTimeout(() => afterShow(ui, r.show.id, r.mine), early ? 50 : 300);
}
function frameRun(ui) {
  const r = run;
  if (!r) return;
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet || s.pet.away) { stopRun(ui, true); return; }
  const el = performance.now() - r.t0, sh = r.show;
  const k0 = ui.petScale(ui.now());
  let x = 195, y = 425, k = k0 * 0.6, sx = 1, expr = 'happy', bob = 0;
  if (el < T.intro) { y = 420; k = k0 * 0.58; }
  else if (el < T.walk) {
    const u = (el - T.intro) / (T.walk - T.intro);
    const e = u * u * (3 - 2 * u);
    y = 418 + e * 74; k = k0 * (0.58 + e * 0.42);
    x = 195 + Math.sin(u * Math.PI * 6) * 7;
    bob = Math.abs(Math.sin(el / 150)) * 6 * k / k0;
  } else if (el < T.twirl) {
    const u = (el - T.walk) / (T.twirl - T.walk);
    y = 492; k = k0; sx = Math.cos(u * Math.PI * 4);
    if (Math.abs(sx) < 0.08) sx = sx < 0 ? -0.08 : 0.08;
    bob = Math.sin(u * Math.PI) * 14;
  } else if (el < T.pose) {
    y = 492; k = k0 * (1 + Math.sin((el - T.twirl) / 300) * 0.015); expr = 'love';
    if (!r.posed) {
      r.posed = true;
      ui.sfx.love();
      for (let i = 0; i < 6; i++) setTimeout(() => { if (run === r) flash(ui, ui.rand(30, 360), ui.rand(430, 540)); }, i * 260);
      for (let i = 0; i < 4; i++) setTimeout(() => { if (run === r) ui.fxAdd(`<g transform="translate(${195 + ui.rand(-50, 50)} ${492 - ui.rand(80, 130) * k0}) scale(1.4)"><path class="fx-up" d="${ui.A.heartPath}" fill="#ff4d7a"/></g>`); }, 200 + i * 180);
      showShotButton(ui, r);
    }
  } else { stopRun(ui, false); return; }
  if (el > T.intro && el < T.walk && Math.random() < 0.025) flash(ui, ui.rand(20, 370), ui.rand(440, 550));
  const key = expr;
  if (key !== r.key) {
    r.key = key;
    r.g.innerHTML = `<g class="bt-stand">${dressedPet(ui.A, sh.species, expr, { form: sh.form, outfit: sh.outfit, look: sh.look, age: ui.petAge })}</g>`;
  }
  const inner = r.g.firstElementChild;
  if (inner) inner.setAttribute('transform', `translate(${f1(x)} ${f1(y - 110 * k - bob)}) scale(${(k * sx).toFixed(3)} ${k.toFixed(3)}) translate(-60 0)`);
}
function showShotButton(ui, r) {
  const stage = $('stage');
  if (!stage) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'bt-shot';
  b.innerHTML = `${CAMERA}Scatta una foto`;
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    b.disabled = true;
    const fl = document.createElement('div');
    fl.className = 'bt-flash';
    stage.appendChild(fl);
    setTimeout(() => fl.remove(), 550);
    ui.beep(2400, 0.025, 'square', 0.035); ui.beep(420, 0.07, 'triangle', 0.06, 0.03);
    const res = await ui.act('photos.take', { expr: 'love', x: 195, y: ui.FLOOR, show: r.show.id, caption: `In passerella, ${r.show.name}`.slice(0, 60) });
    if (res && res.ok) { ui.toast('Foto della sfilata salvata nell\'album'); b.remove(); if (r.shot === b) r.shot = null; }
    else { b.disabled = false; if (res && res.say) ui.toast(ui.esc(res.say)); }
  });
  stage.appendChild(b);
  r.shot = b;
}

// ---------- dopo la sfilata: voto e risultati ----------
const awardsHtml = (ui, sh) => (sh.awards && sh.awards.length ? `<div class="bt-awards">${sh.awards.map(a => `<span>${ui.esc(B.AWARDS[a] || a)}</span>`).join('')}</div>` : '');
const showPreview = (ui, sh, expr = 'love', cls = '') => `<svg class="${cls}" viewBox="-8 -6 136 124" aria-hidden="true">${dressedPet(ui.A, sh.species, expr, { form: sh.form, outfit: sh.outfit, look: sh.look, age: ui.petAge })}</svg>`;
function afterShow(ui, id, mine) {
  const sh = B.findShow(ui.s, id);
  if (!sh) return;
  if (sh.score !== null && sh.score !== undefined) { openResult(ui, sh); return; }
  const me = ui.me && ui.me.pid;
  if (!mine && me && sh.by !== me) { openVote(ui, sh); return; }
  const pid = ui.partnerId();
  const esc = ui.esc;
  const live = pid && ui.presence.includes(pid);
  ui.openSheet(`<div class="bt-top"><h2>Che sfilata!</h2></div>
    <div class="bt-stage">${showPreview(ui, sh)}<div><b>${esc(sh.name)} ha fatto un figurone</b>
    <small>${pid ? (live ? `Aspettiamo i cuori di ${esc(ui.player(pid).name)}…` : `${esc(ui.player(pid).name)} la potrà votare dal Diario: vi arriva un avviso.`) : 'Quando arriva l\'altra persona, potrà votarla dal Diario.'}</small>
    <div class="bt-tags">${(sh.tags || []).map(t => `<span>${TAG_LABEL[t]}</span>`).join('')}${sh.bonus ? `<span>Stile +${sh.bonus}</span>` : ''}</div></div></div>
    <button type="button" class="btn wide" data-bt-close="1">Bravissimo!</button>`, 'beauty-wait');
  $('sheetBody').querySelector('[data-bt-close]').addEventListener('click', () => ui.closeSheet());
  ui.setAnim('love', 2000);
}
function openVote(ui, sh) {
  const esc = ui.esc;
  ui.openSheet(`<div class="bt-top"><h2>Vota la sfilata</h2></div>
    <div class="bt-stage">${showPreview(ui, sh)}<div><b>${esc(sh.name)}</b><small>Ha sfilato per ${esc(ui.player(sh.by).name)} sulle note di ${esc((B.MUSIC[sh.music] || B.MUSIC.pop).label.toLowerCase())}.</small>
    <div class="bt-tags">${(sh.tags || []).map(t => `<span>${TAG_LABEL[t]}</span>`).join('')}${sh.bonus ? `<span>Stile +${sh.bonus}</span>` : ''}</div></div></div>
    <p style="text-align:center;margin:0"><b>Quanti cuori gli dai?</b></p>
    <div class="bt-hearts">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-bt-v="${n}" aria-label="${n} ${n === 1 ? 'cuore' : 'cuori'}">${heartSvg(false)}</button>`).join('')}</div>`, 'beauty-vote');
  const btns = [...$('sheetBody').querySelectorAll('[data-bt-v]')];
  const paint = (n) => btns.forEach((b, i) => { b.innerHTML = heartSvg(i < n); });
  btns.forEach(b => {
    b.addEventListener('pointerenter', () => paint(+b.dataset.btV));
    b.addEventListener('click', async () => {
      const n = +b.dataset.btV;
      paint(n);
      btns.forEach(x => { x.disabled = true; });
      const r = await castVote(ui, sh.id, n);
      if (!r || !r.ok) { btns.forEach(x => { x.disabled = false; }); return; }
      const fresh = B.findShow(ui.s, sh.id) || r.show;
      openResult(ui, fresh);
    });
  });
}
async function castVote(ui, id, n) {
  const r = await ui.act('beauty.vote', { id, hearts: n });
  if (!r) return null;
  if (!r.ok) { ui.sfx.no(); ui.toast(ui.esc(r.say || 'Non si può votare.')); return r; }
  ui.sfx.love();
  ui.react(r);
  ui.hearts(Math.min(5, n));
  if (r.coins) ui.coinFx(r.coins);
  return r;
}
function openResult(ui, sh) {
  const esc = ui.esc;
  const voter = Object.keys(sh.votes || {})[0];
  const hearts = voter ? sh.votes[voter] : 0;
  const max = B.MAX_HEARTS + B.MAX_BONUS;
  ui.openSheet(`<div class="bt-top"><h2>Il verdetto</h2></div>
    <div class="bt-stage">${showPreview(ui, sh)}<div><b>${esc(sh.name)}</b>
    <small>${voter ? `${esc(ui.player(voter).name)}: ${hearts} ${hearts === 1 ? 'cuore' : 'cuori'}` : ''}${sh.bonus ? ` · stile +${sh.bonus}` : ''}</small>
    <div class="bt-hearts small">${[1, 2, 3, 4, 5].map(n => `<button type="button" disabled>${heartSvg(n <= hearts)}</button>`).join('')}</div></div></div>
    <p class="bt-score">${sh.score} <small>su ${max}</small></p>
    ${awardsHtml(ui, sh)}
    <button type="button" class="btn wide" data-bt-close="1">Evviva!</button>`, 'beauty-res');
  $('sheetBody').querySelector('[data-bt-close]').addEventListener('click', () => ui.closeSheet());
  if ((sh.awards || []).includes('stella')) { ui.sparkle(195, 300, SUN); ui.sfx.love(); }
}

// ---------- reparto "Trucco" del Negozio (js/ui/shop.js) ----------
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export function shopTab(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, t = ui.now();
  const list = B.catalog(s, t);
  const card = (x) => {
    const r = R.rank(x.rarity), short = x.price - s.coins;
    let btn;
    if (x.owned) btn = '<button type="button" class="btn alt" disabled>Nel beauty case</button>';
    else if (!x.available) btn = `<button type="button" class="btn alt" disabled>${esc(x.note)}</button>`;
    else if (short > 0) btn = `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`;
    else btn = `<button type="button" class="btn" data-bt-buy="${x.id}">Compra</button>`;
    const lim = x.available && !x.owned ? (x.legend ? 'Solo questa settimana' : x.months ? `Solo a ${MESI[x.months.find(m => m === +ui.S.dateKey(t, s.tz).slice(5, 7)) - 1] || MESI[x.months[0] - 1]}` : '') : '';
    return `<div class="sh-card r${r}">${lim ? `<span class="sh-lim">${lim}</span>` : ''}<div class="sh-art">${productIcon(x.id)}</div>
      <b>${esc(x.name)}</b><span>${R.badge(x.rarity)}</span><small>${esc(B.KINDS[x.kind].label)} · <span class="sh-price">${x.price} ${ACORN(A)}</span></small>${btn}</div>`;
  };
  return `<div class="sh-hero">${ICON_TRUCCO}<p><b>Il beauty case</b><br><span class="muted">Trucchi per lo specchio (si apre da Gioca, Trucco). Alcuni arrivano solo in certi mesi; la Polvere di stelle solo in una settimana di stelle ogni tanto.</span></p></div>
    <div class="sh-grid">${list.map(card).join('')}</div>
    <button type="button" class="btn alt wide sh-link" data-bt-mirror="1">Apri lo specchio</button>`;
}
export function shopDone(ui, r) {
  const d = B.PRODUCTS[r.id];
  if (R.rank(r.rarity) >= 4) { ui.hearts(3); ui.sparkle(195, 300, SUN); ui.sfx.love(); }
  return d ? `${R.badge(r.rarity)} ${ui.esc(d.name)}: è nel beauty case!` : 'Comprato!';
}

// ---------- il Diario ----------
const fmtDay = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
function diaryHtml(ui) {
  const s = ui.s, esc = ui.esc, me = ui.me && ui.me.pid;
  const b = B.beautyOf(s), look = B.currentLook(s);
  const owned = Object.keys(B.PRODUCTS).filter(id => B.owns(s, id)).length;
  const pend = me ? B.toVote(s, me).slice(-5).reverse() : [];
  const done = b.shows.filter(x => x.score !== null && x.score !== undefined).slice(-3).reverse();
  if (!look && !b.shows.length && owned <= 1) return '';
  let html = '<h3>Trucco e sfilate</h3>';
  html += `<p class="muted">${look ? `Truccato con: ${B.lookIds(look).map(id => esc(B.PRODUCTS[id].name.toLowerCase())).join(', ')}.` : 'Adesso è struccato.'} Nel beauty case: ${owned} ${owned === 1 ? 'trucco' : 'trucchi'}.</p>`;
  for (const sh of pend) {
    html += `<div class="bt-card" data-bt-card="${sh.id}">${showPreview(ui, sh, 'happy', 'pv')}<div><b>Da votare: la sfilata del ${fmtDay(sh.at)}</b><small>Per ${esc(ui.player(sh.by).name)}${sh.bonus ? `, stile +${sh.bonus}` : ''}</small>
      <div class="bt-hearts small">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-bt-vote="${sh.id}:${n}" aria-label="${n} ${n === 1 ? 'cuore' : 'cuori'}">${heartSvg(false)}</button>`).join('')}</div></div></div>`;
  }
  for (const sh of done) {
    html += `<div class="bt-card">${showPreview(ui, sh, 'love', 'pv')}<div><b>${sh.score} su ${B.MAX_HEARTS + B.MAX_BONUS}, il ${fmtDay(sh.at)}</b><small>${(sh.awards || []).map(a => esc(B.AWARDS[a] || a)).join(' · ') || 'Una bella sfilata'}</small></div></div>`;
  }
  return html;
}
async function diaryVote(ui, btn) {
  const [id, n] = btn.dataset.btVote.split(':').map(Number);
  const card = btn.closest('[data-bt-card]');
  if (card) card.querySelectorAll('[data-bt-vote]').forEach((x, i) => { x.disabled = true; x.innerHTML = heartSvg(i < n); });
  const r = await castVote(ui, id, n);
  if (!r || !r.ok) { if (card) card.querySelectorAll('[data-bt-vote]').forEach(x => { x.disabled = false; }); return; }
  const sh = B.findShow(ui.s, id) || r.show;
  if (card && sh) card.querySelector('div').innerHTML = `<b>${sh.score} su ${B.MAX_HEARTS + B.MAX_BONUS}!</b><small>${(sh.awards || []).map(a => ui.esc(B.AWARDS[a] || a)).join(' · ') || 'Grazie per il voto!'}</small>`;
}

// ---------- modulo ----------
const st = { washedAt: null };
export default {
  id: 'beauty',
  games: [
    { id: 'trucco', label: 'Trucco', desc: 'Lo specchio: fard, ombretto, brillantini e adesivi sul suo musetto.', icon: ICON_TRUCCO, start(ui) { openMirror(ui); } },
    { id: 'sfilata', label: 'Sfilata', desc: 'Abito, trucco e musica: in passerella! L\'altra persona vota con i cuori.', icon: ICON_SFILATA, start(ui) { prep.outfit = null; openPrep(ui); } },
  ],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'beauty-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openMirror = () => openMirror(ui);
    // il reparto Trucco nel Negozio (vedi js/ui/shop.js: ui.shopTabs)
    (ui.shopTabs = ui.shopTabs || []).push({
      id: 'trucco', label: 'Trucco', render: shopTab,
      bind(u, el, run) {
        el.querySelectorAll('[data-bt-buy]').forEach(b => b.addEventListener('click', () => run(b, 'beauty.buy', { id: b.dataset.btBuy }, (r) => shopDone(u, r))));
      },
    });
    document.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('[data-bt-vote], [data-bt-mirror], [data-bt-goshop]');
      if (!t || !ui.s) return;
      if (t.dataset.btVote) { diaryVote(ui, t); return; }
      ui.sfx.tap();
      if (t.dataset.btMirror) openMirror(ui);
      else if (t.dataset.btGoshop && ui.openShop) ui.openShop('trucco');
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    const s = ui.s;
    const name = (s && s.pet && s.pet.name) || 'il cucciolo';
    if (ev.type === 'beauty.show') {
      if (mine || !r.show) return;
      const petHere = s && s.phase === 'pet' && s.pet && !s.pet.away;
      if (petHere && !run && !ui.view.capture && !document.hidden && !['beauty', 'beauty-prep'].includes(sheetKind())) {
        ui.closeSheet();
        ui.toastBy(ev.by, `ha organizzato una sfilata: guarda!`);
        startRun(ui, r.show, false);
      } else {
        ui.toastBy(ev.by, `ha organizzato una sfilata di ${name}: votala dal Diario`);
      }
      return;
    }
    if (ev.type === 'beauty.vote') {
      if (mine) return;
      const sh = B.findShow(s, r.id) || r.show;
      if (!sh) return;
      ui.toastBy(ev.by, `ha dato ${r.hearts} ${r.hearts === 1 ? 'cuore' : 'cuori'} alla sfilata${(r.awards || []).includes('stella') ? ': Stella della passerella!' : ''}`);
      ui.hearts(Math.min(5, r.hearts || 1));
      if (!run && (sheetKind() === 'beauty-wait' || !sheetKind())) openResult(ui, sh);
      return;
    }
    if (mine) return;
    if (ev.type === 'beauty.apply') { ui.toastBy(ev.by, `ha truccato ${name}`); ui.setAnim('love', 1500); }
    else if (ev.type === 'beauty.clear') ui.toastBy(ev.by, `ha struccato ${name}`);
    else if (ev.type === 'beauty.buy' && B.PRODUCTS[r.id]) ui.toastBy(ev.by, `ha comprato ${B.PRODUCTS[r.id].name.toLowerCase()}`);
  },
  petOverlay(ui, p, expr) {
    const look = B.currentLook(ui.s);
    if (!look) return '';
    const wearing = W.wardrobeOf(ui.s).wearing;
    return lookMarkup(look, expr, { hideEyes: eyesCovered(wearing, expr) });
  },
  drawItems(ui) { return run ? runwayMarkup(run.show.name) : ''; },
  frame(ui) {
    frameRun(ui);
    // il bagno ha lavato via il trucco: lo dice
    const w = ui.s && ui.s.beauty && ui.s.beauty.washed;
    const at = w ? w.at : 0;
    if (st.washedAt === null) { st.washedAt = at; return !!run; }
    if (at !== st.washedAt) {
      st.washedAt = at;
      if (w && w.why === 'bath' && ui.now() - at < 5 * 60e3 && ui.s.pet && !ui.s.pet.asleep) ui.say('Addio trucco! Torno al naturale.');
      if (sheetKind() === 'beauty' && w && w.why !== 'clear') openMirror(ui);
    }
    return !!run; // la sfilata si anima a ogni fotogramma
  },
  diary(ui) { return diaryHtml(ui); },
};
