// Proposte di nuovi disegni per le creature di Nido: tre stili, sei specie ciascuno.
// Stesso contratto di petMarkup (js/art.js): coordinate 0..120, piedi a y=110, occhi a (45,66) e (75,66),
// così le espressioni (occhi e bocca) restano quelle del gioco e lo stile scelto si può montare senza toccare il resto.
import { SPECIES } from '../app/js/sim.js';
import { eyesMarkup, mouthMarkup } from '../app/js/art.js';

const INK = '#2b1838';
const lerp = (a, b, k) => a + (b - a) * k;
export const DROOP = { sad: 1, sulk: .8, sick: 1, tired: .6, sleep: .7, hungry: .45, angry: .2, happy: 0, love: 0 };

const cheeks = (y = 78, dx = 0) => `<ellipse cx="${34 + dx}" cy="${y}" rx="7" ry="4.5" fill="#ff8fa8" opacity=".7"/><ellipse cx="${86 - dx}" cy="${y}" rx="7" ry="4.5" fill="#ff8fa8" opacity=".7"/>`;
const shine = (d) => `<path d="${d}" stroke="#fff" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>`;
const star5 = (x, y, r, fill, cls = '') => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; return `${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`; });
  return `<path class="${cls}" d="M${pts.join(' L')}Z" fill="${fill}"/>`;
};
function face(expr, c, cheekY = 78) {
  return `<g class="eyes">${eyesMarkup(expr, c)}</g>${cheeks(cheekY)}${mouthMarkup(expr)}`;
}

// =====================================================================
// A — ANIMALETTI: corpo a pera con braccine, orecchie e code diverse per ogni specie.
// =====================================================================
const A_BODY = 'M24 82 C22 52 38 36 60 36 C82 36 98 52 96 82 C96 101 82 110 60 110 C38 110 24 101 24 82Z';
function animaletti(sp, expr) {
  const c = SPECIES[sp].colors, d = DROOP[expr] ?? .15, happy = expr === 'happy' || expr === 'love';
  let back = '', front = '', extra = '';
  if (sp === 'briciola') { // cagnolino: orecchie morbide che pendono, coda che scodinzola
    const ear = (s) => `<path transform="rotate(${s * lerp(-8, 18, d)} ${60 + s * 26} 44)" d="M${60 + s * 18} 42 C${60 + s * 40} 34 ${60 + s * 46} 56 ${60 + s * 40} 74 C${60 + s * 36} 82 ${60 + s * 28} 74 ${60 + s * 26} 62Z" fill="${c.b2}"/>`;
    back = `<path class="${happy ? 'wag' : ''}" d="M92 92 C108 88 112 74 106 66" stroke="${c.b2}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    front = ear(-1) + ear(1) + `<ellipse cx="60" cy="46" rx="9" ry="5" fill="${c.bl}" opacity=".8"/>`;
  } else if (sp === 'muschio') { // orsetto del bosco: orecchie tonde, ciuffo di muschio, macchie
    back = `<circle cx="34" cy="44" r="11" fill="${c.b2}"/><circle cx="34" cy="44" r="5.5" fill="${c.bl}"/><circle cx="86" cy="44" r="11" fill="${c.b2}"/><circle cx="86" cy="44" r="5.5" fill="${c.bl}"/>`;
    front = `<g transform="translate(0 ${d * 3})"><circle cx="52" cy="38" r="6" fill="#5fb84a"/><circle cx="60" cy="35" r="7" fill="#6fc456"/><circle cx="68" cy="38" r="6" fill="#5fb84a"/><circle cx="57" cy="33" r="1.6" fill="#fff6a8"/></g>`
      + `<circle cx="28" cy="92" r="3" fill="${c.b2}" opacity=".5"/><circle cx="92" cy="60" r="2.5" fill="${c.b2}" opacity=".5"/>`;
  } else if (sp === 'nuvola') { // pecorella di nuvola: lana a riccioli, cornette arrotolate
    const k = happy ? 1.12 : 1;
    const wool = [[30, 50], [42, 40], [60, 36], [78, 40], [90, 50], [96, 66], [24, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y + d * 4}" r="${11 * k}" fill="#eef1ff"/>`).join('');
    back = wool;
    front = `<path d="M34 50 c-10 -2 -12 10 -4 12 c4 1 6 -4 2 -5" stroke="${c.b2}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M86 50 c10 -2 12 10 4 12 c-4 1 -6 -4 -2 -5" stroke="${c.b2}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    if (expr === 'sad' || expr === 'sulk' || expr === 'sick') extra = `<g stroke="#8fb0ff" stroke-width="2.5" stroke-linecap="round"><path d="M40 26 v6"/><path d="M60 22 v6"/><path d="M80 26 v6"/></g>`;
  } else if (sp === 'brace') { // draghetto: cornini, alette, coda con la fiammella
    back = `<path d="M92 96 C110 96 114 82 108 74" stroke="${c.b2}" stroke-width="7" fill="none" stroke-linecap="round"/><g class="flame" transform="translate(108 70)"><path d="M0 4 C-7 0 -4 -8 0 -13 C2 -7 6 -8 5 -12 C10 -4 7 2 0 4Z" fill="#ffc23d"/></g>`
      + `<path transform="rotate(${lerp(0, 20, d)} 24 70)" d="M26 70 C10 62 6 50 12 44 C18 52 24 56 30 58Z" fill="${c.b2}"/><path transform="rotate(${lerp(0, -20, d)} 96 70)" d="M94 70 C110 62 114 50 108 44 C102 52 96 56 90 58Z" fill="${c.b2}"/>`;
    front = `<path d="M44 40 L40 26 L52 37Z M76 40 L80 26 L68 37Z" fill="#ffe0c8"/><g fill="${c.b2}" opacity=".55"><path d="M48 100 h24 M46 94 h28" stroke="${c.b2}" stroke-width="2"/></g>`;
    if (expr === 'angry' || expr === 'sulk') extra = `<g fill="#9a8f9e" opacity=".75"><circle cx="38" cy="22" r="6"/><circle cx="30" cy="12" r="4"/><circle cx="84" cy="20" r="5"/></g>`;
  } else if (sp === 'perla') { // coniglietta: orecchie lunghe, perla sulla fronte, codina a pon pon
    const ear = (s) => `<g transform="rotate(${s * lerp(-6, 40, d)} ${60 + s * 14} 42)"><ellipse cx="${60 + s * 14}" cy="20" rx="8" ry="22" fill="${c.b1}"/><ellipse cx="${60 + s * 14}" cy="22" rx="4" ry="15" fill="#ffb0cc"/></g>`;
    back = ear(-1) + ear(1) + `<circle cx="98" cy="96" r="8" fill="#fff"/>`;
    front = `<circle cx="60" cy="46" r="4.5" fill="#fff" stroke="#f0b8d0" stroke-width="1.5"/><circle cx="58.6" cy="44.6" r="1.4" fill="#fff" opacity=".9"/>`;
    if (happy) extra = star5(100, 22, 6, '#ffc23d');
  } else { // stellino: gattino notturno, orecchie a punta, coda con la stella, lentiggini di stelle
    back = `<path d="M94 98 C112 98 114 78 104 70" stroke="${c.b2}" stroke-width="6" fill="none" stroke-linecap="round"/>${star5(104, 66, 8, '#ffd34d', 'twinkle')}`;
    front = `<path transform="rotate(${lerp(0, -18, d)} 38 44)" d="M30 50 L32 26 L50 40Z" fill="${c.b1}"/><path transform="rotate(${lerp(0, 18, d)} 82 44)" d="M90 50 L88 26 L70 40Z" fill="${c.b1}"/><path d="M34 45 L35 32 L45 40Z M86 45 L85 32 L75 40Z" fill="#8a90e8"/>`
      + `<g fill="#ffd34d" opacity=".85"><circle cx="32" cy="64" r="1.6"/><circle cx="90" cy="84" r="1.4"/><circle cx="40" cy="98" r="1.3"/><circle cx="86" cy="56" r="1.3"/></g>`;
  }
  return `<ellipse cx="60" cy="112" rx="34" ry="6" fill="#000" opacity=".14"/><g class="breathe">${extra}${back}
    <path d="${A_BODY}" fill="${c.b1}"/>
    <path d="M96 82 C96 101 82 110 60 110 C78 104 90 94 91 78Z" fill="${c.b2}" opacity=".35"/>
    ${shine('M32 56 C38 44 48 40 58 39')}
    <ellipse cx="60" cy="92" rx="22" ry="15" fill="${c.bl}"/>
    ${front}
    <ellipse cx="27" cy="88" rx="6" ry="8" fill="${c.b1}" transform="rotate(20 27 88)"/><ellipse cx="93" cy="88" rx="6" ry="8" fill="${c.b1}" transform="rotate(-20 93 88)"/>
    ${face(expr, c)}
    <ellipse cx="44" cy="108" rx="9" ry="5" fill="${c.b2}"/><ellipse cx="76" cy="108" rx="9" ry="5" fill="${c.b2}"/></g>`;
}

// =====================================================================
// B — MOCHI: pupazzetti morbidi e schiacciati, dettagli piccoli e tondi.
// =====================================================================
const B_BODY = 'M14 94 C14 62 34 42 60 42 C86 42 106 62 106 94 C106 106 92 110 60 110 C28 110 14 106 14 94Z';
function mochi(sp, expr) {
  const c = SPECIES[sp].colors, d = DROOP[expr] ?? .15, happy = expr === 'happy' || expr === 'love';
  const squash = happy ? 'scale(1.04 .97)' : d > .6 ? 'scale(1.06 .94)' : '';
  let top = '', mark = '';
  if (sp === 'briciola') {
    top = `<circle cx="36" cy="50" r="8" fill="${c.b2}"/><circle cx="84" cy="50" r="8" fill="${c.b2}"/>`;
    mark = `<g fill="${c.b2}" opacity=".5"><circle cx="30" cy="70" r="2"/><circle cx="92" cy="74" r="2.2"/><circle cx="26" cy="86" r="1.6"/><circle cx="96" cy="90" r="1.8"/></g>`;
  } else if (sp === 'muschio') {
    top = `<path d="M38 50 C38 38 52 34 60 40 C68 34 82 38 82 50 C72 46 48 46 38 50Z" fill="${c.b2}"/><circle cx="50" cy="42" r="1.8" fill="#fff6a8"/><circle cx="70" cy="41" r="1.5" fill="#fff6a8"/>`;
  } else if (sp === 'nuvola') {
    const k = happy ? 1.15 : 1;
    top = `<circle cx="42" cy="${48 + d * 5}" r="${9 * k}" fill="#eef1ff"/><circle cx="60" cy="${42 + d * 5}" r="${11 * k}" fill="#f6f8ff"/><circle cx="78" cy="${48 + d * 5}" r="${9 * k}" fill="#eef1ff"/>`;
    if (expr === 'sad' || expr === 'sulk' || expr === 'sick') mark = `<g stroke="#8fb0ff" stroke-width="2.5" stroke-linecap="round"><path d="M44 30 v6"/><path d="M60 26 v6"/><path d="M76 30 v6"/></g>`;
  } else if (sp === 'brace') {
    top = `<path d="M46 46 L42 34 L54 43Z M74 46 L78 34 L66 43Z" fill="#ffe0c8"/>`;
    mark = `<path d="M22 84 q4 -6 8 0 q-4 4 -8 0Z M90 84 q4 -6 8 0 q-4 4 -8 0Z" fill="#ffc23d" opacity=".8"/>`;
    if (expr === 'angry' || expr === 'sulk') mark += `<g fill="#9a8f9e" opacity=".75"><circle cx="40" cy="30" r="5"/><circle cx="82" cy="28" r="5"/></g>`;
  } else if (sp === 'perla') {
    const ear = (s) => `<g transform="rotate(${s * lerp(-4, 50, d)} ${60 + s * 16} 46)"><ellipse cx="${60 + s * 16}" cy="32" rx="6" ry="14" fill="${c.b1}"/><ellipse cx="${60 + s * 16}" cy="34" rx="3" ry="9" fill="#ffb0cc"/></g>`;
    top = ear(-1) + ear(1);
    mark = `<circle cx="60" cy="52" r="3.6" fill="#fff" stroke="#f0b8d0" stroke-width="1.4"/>`;
  } else {
    top = `<path d="M30 56 L34 38 L48 48Z M90 56 L86 38 L72 48Z" fill="${c.b1}"/>`;
    mark = star5(60, 52, 6, '#ffd34d', 'twinkle') + `<g fill="#ffd34d" opacity=".8"><circle cx="28" cy="80" r="1.5"/><circle cx="92" cy="72" r="1.3"/></g>`;
  }
  return `<ellipse cx="60" cy="112" rx="40" ry="6" fill="#000" opacity=".14"/><g class="breathe"><g transform="translate(60 110) ${squash} translate(-60 -110)">
    ${top}<path d="${B_BODY}" fill="${c.b1}"/>
    <path d="M106 94 C106 106 92 110 60 110 C82 104 98 96 100 80Z" fill="${c.b2}" opacity=".3"/>
    ${shine('M26 70 C30 58 40 50 52 47')}
    ${mark}${face(expr, c, 80)}
    <ellipse cx="38" cy="106" rx="7" ry="4" fill="${c.b2}" opacity=".7"/><ellipse cx="82" cy="106" rx="7" ry="4" fill="${c.b2}" opacity=".7"/></g></g>`;
}

// =====================================================================
// C — SPIRITELLI: corpi a goccia con una punta che si muove, segni sulla fronte, un po' magici.
// =====================================================================
function spiritelli(sp, expr) {
  const c = SPECIES[sp].colors, d = DROOP[expr] ?? .15, happy = expr === 'happy' || expr === 'love';
  const tipX = lerp(60, 84, d), tipY = lerp(10, 30, d);
  const curl = (col) => `<path d="M${tipX} ${tipY} c6 -6 14 -2 12 5 c-1 5 -8 5 -8 1 c0 -3 4 -3 4 -1" stroke="${col}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const body = `M60 ${tipY} C${tipX - 6} ${tipY + 10} ${lerp(64, 80, d)} 34 ${lerp(70, 84, d)} 38 C92 46 102 60 102 80 C102 98 86 110 60 110 C34 110 18 98 18 80 C18 56 36 40 50 34 C56 30 ${tipX - 14} ${tipY + 8} 60 ${tipY}Z`;
  let tip = '', marks = '', aura = '';
  if (sp === 'briciola') {
    tip = curl(c.b2);
    marks = `<g fill="${c.b2}" opacity=".45"><circle cx="34" cy="60" r="2.2"/><circle cx="40" cy="54" r="1.6"/><circle cx="86" cy="62" r="2"/><circle cx="80" cy="56" r="1.4"/></g><path d="M56 46 q4 -5 8 0" stroke="${c.b2}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  } else if (sp === 'muschio') {
    tip = curl(c.b2) + `<circle cx="${tipX + 9}" cy="${tipY + 2}" r="2" fill="#eaffb0"/>`;
    marks = `<path d="M22 78 C30 70 40 74 46 70 C54 66 66 66 74 70 C80 74 90 70 98 78 C96 86 24 86 22 78Z" fill="${c.b2}" opacity=".28"/>`
      + `<g fill="#eaffb0"><circle class="twinkle" cx="28" cy="50" r="1.6"/><circle class="twinkle" cx="96" cy="58" r="1.4" style="animation-delay:.6s"/></g>`;
  } else if (sp === 'nuvola') {
    aura = `<ellipse cx="60" cy="76" rx="${happy ? 52 : 46}" ry="${happy ? 44 : 38}" fill="#eef1ff" opacity=".55"/>`;
    tip = `<circle cx="${tipX}" cy="${tipY + 4}" r="6" fill="#f6f8ff"/><circle cx="${tipX - 8}" cy="${tipY + 10}" r="5" fill="#f6f8ff"/>`;
    if (expr === 'sad' || expr === 'sulk' || expr === 'sick') marks = `<g stroke="#8fb0ff" stroke-width="2.5" stroke-linecap="round"><path d="M38 28 v6"/><path d="M82 30 v6"/></g>`;
  } else if (sp === 'brace') {
    tip = `<g class="flame" transform="translate(${tipX} ${tipY + 4})"><path d="M0 6 C-10 0 -6 -10 -1 -18 C1 -9 7 -10 6 -16 C14 -6 10 4 0 6Z" fill="#ffc23d"/><path d="M0 5 C-5 2 -3 -4 0 -8 C1 -4 4 -4 3 -7 C6 -2 4 3 0 5Z" fill="#ff8a3d"/></g>`;
    marks = `<path d="M30 60 l6 4 M84 60 l-6 4 M28 70 l6 2 M86 70 l-6 2" stroke="${c.b2}" stroke-width="3" stroke-linecap="round" opacity=".6"/>`;
    if (expr === 'angry' || expr === 'sulk') marks += `<g fill="#9a8f9e" opacity=".75"><circle cx="34" cy="22" r="6"/><circle cx="26" cy="12" r="4"/></g>`;
  } else if (sp === 'perla') {
    tip = `<path d="M${tipX} ${tipY} q2 8 0 12" stroke="#d7a3c1" stroke-width="1.5" fill="none"/><circle cx="${tipX}" cy="${tipY + 15}" r="5" fill="#fff" stroke="#f0b8d0" stroke-width="1.5"/>`;
    marks = `<path d="M60 44 l3 6 -3 6 -3 -6Z" fill="#f0b8d0"/>`;
    if (happy) marks += star5(100, 30, 6, '#ffc23d');
  } else {
    aura = `<circle cx="60" cy="74" r="50" fill="#8a90e8" opacity=".12"/>`;
    tip = star5(tipX, tipY - 2, 8, '#ffd34d', 'twinkle');
    marks = `<g fill="#fff" opacity=".85"><circle cx="30" cy="62" r="1.6"/><circle cx="92" cy="80" r="1.4"/><circle cx="40" cy="96" r="1.2"/><circle cx="84" cy="52" r="1.2"/><circle cx="70" cy="98" r="1"/></g>`;
  }
  return `${aura}<ellipse cx="60" cy="112" rx="32" ry="5" fill="#000" opacity=".12"/><g class="breathe float">
    <path d="${body}" fill="${c.b1}"/>
    <path d="M102 80 C102 98 86 110 60 110 C80 104 94 92 96 74Z" fill="${c.b2}" opacity=".35"/>
    ${shine('M30 62 C34 50 42 42 52 38')}
    <path d="M26 58 C16 50 14 40 20 36 C24 44 30 48 34 50Z M94 58 C104 50 106 40 100 36 C96 44 90 48 86 50Z" fill="${c.b1}"/>
    ${tip}${marks}
    <path d="M20 96 C14 102 18 108 26 104 M100 96 C106 102 102 108 94 104" stroke="${c.b1}" stroke-width="8" fill="none" stroke-linecap="round"/>
    ${face(expr, c)}</g>`;
}

export const STYLES = [
  { id: 'A', name: 'Animaletti', text: 'Ogni specie è un animaletto riconoscibile: un cagnolino, un orsetto del bosco, una pecorella di nuvola, un draghetto, una coniglietta e un gattino delle stelle. Orecchie e code si muovono con l\'umore.', draw: animaletti },
  { id: 'B', name: 'Mochi', text: 'Pupazzetti morbidi e un po\' schiacciati, come dolcetti di riso: forme semplicissime, dettagli piccoli e tondi. Il più "tenero da stringere".', draw: mochi },
  { id: 'C', name: 'Spiritelli', text: 'Creature a goccia, un po\' magiche, con una punta che si piega quando sono giù e un segno diverso per ogni specie. Il più "fiabesco".', draw: spiritelli },
];
