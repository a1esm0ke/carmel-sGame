// Disegni di Nido: tutto SVG generato da codice, nessuna immagine esterna.
import { SPECIES, hourOf, dateKey } from './sim.js';
import { ITEMS as HOME_ITEMS, layers, layoutOf } from './features/home.js';
import { CREATURES } from './creatures/index.js';
import { phaseAt, seasonOfMonth } from './features/seasons.js';

const INK = '#2b1838';
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- il cucciolo (coordinate 0..120, piedi a y=110) ----------

// Lo stile delle creature (tappa 15, "misto"): corpo morbido che si schiaccia un po' con l'umore,
// orecchie e code da animaletto diverse per ogni specie, e un tocco magico (perla, stella, spore, aura).
// back = dietro al corpo (orecchie, code, ali), front = sopra al corpo (ciuffi, segni), aura = dietro a tutto.
export const BODY = 'M18 86 C18 55 36 38 60 38 C84 38 102 55 102 86 C102 103 88 110 60 110 C32 110 18 103 18 86Z';
const star5 = (x, y, r, fill, cls = '') => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; return `${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`; });
  return `<path class="${cls}" d="M${pts.join(' L')}Z" fill="${fill}"/>`;
};
// g = quanto sono cresciuti orecchie, code e cornini (neonato piccolini, da adolescente in poi interi).
const Z = (x, y, g, inner) => g < 1 ? `<g transform="translate(${x} ${y}) scale(${g}) translate(${-x} ${-y})">${inner}</g>` : inner;
function parts(sp, droop, puff, expr, g = 1, c0 = null) {
  const c = c0 || SPECIES[sp].colors, d = droop;
  const sadish = expr === 'sad' || expr === 'sulk' || expr === 'sick';
  let aura = '', back = '', front = '';
  if (sp === 'briciola') { // cagnolino: orecchie morbide che pendono, coda che scodinzola, lentiggini
    const ear = (s) => Z(60 + s * 20, 44, g, `<path transform="rotate(${s * lerp(-8, 18, d)} ${60 + s * 26} 46)" d="M${60 + s * 18} 44 C${60 + s * 40} 36 ${60 + s * 46} 58 ${60 + s * 40} 76 C${60 + s * 36} 84 ${60 + s * 28} 76 ${60 + s * 26} 64Z" fill="${c.b2}"/>`);
    back = Z(96, 94, g, `<path class="${puff ? 'wag' : ''}" d="M96 94 C110 90 114 76 108 68" stroke="${c.b2}" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    front = ear(-1) + ear(1) + `<g fill="${c.b2}" opacity=".45"><circle cx="30" cy="72" r="1.8"/><circle cx="26" cy="78" r="1.5"/><circle cx="90" cy="72" r="1.8"/><circle cx="94" cy="78" r="1.5"/></g>`;
  } else if (sp === 'muschio') { // orsetto del bosco: orecchie tonde, ciuffo di muschio, spore che brillano
    const ear = (x) => Z(x < 60 ? 40 : 80, 52, g, `<circle cx="${x}" cy="47" r="11" fill="${c.b2}"/><circle cx="${x}" cy="47" r="5.5" fill="${c.bl}"/>`);
    back = ear(33) + ear(87);
    front = Z(60, 42, g, `<g transform="translate(0 ${(d * 3).toFixed(1)})"><circle cx="52" cy="40" r="6" fill="#5fb84a"/><circle cx="60" cy="37" r="7" fill="#6fc456"/><circle cx="68" cy="40" r="6" fill="#5fb84a"/><circle cx="57" cy="35" r="1.6" fill="#fff6a8"/></g>`);
    aura = `<g fill="#eaffb0"><circle class="twinkle" cx="16" cy="54" r="1.8"/><circle class="twinkle" cx="104" cy="62" r="1.6" style="animation-delay:.7s"/><circle class="twinkle" cx="98" cy="40" r="1.3" style="animation-delay:1.3s"/></g>`;
  } else if (sp === 'nuvola') { // pecorella di nuvola: lana a riccioli che si gonfia, piovigginosa quando è triste
    const k = (1 + puff * 0.14) * (0.7 + 0.3 * g);
    back = [[30, 52], [42, 42], [60, 38], [78, 42], [90, 52], [98, 68], [22, 68]].map(([x, y]) => `<circle cx="${x}" cy="${(y + d * 4).toFixed(1)}" r="${(11 * k).toFixed(1)}" fill="#eef1ff"/>`).join('');
    front = Z(34, 56, g, `<path d="M34 53 c-10 -2 -12 10 -4 12 c4 1 6 -4 2 -5" stroke="${c.b2}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`)
      + Z(86, 56, g, `<path d="M86 53 c10 -2 12 10 4 12 c-4 1 -6 -4 -2 -5" stroke="${c.b2}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`);
    if (sadish) aura = `<g class="rain" stroke="#8fb0ff" stroke-width="2.5" stroke-linecap="round"><path d="M40 24 v6"/><path d="M60 20 v6"/><path d="M80 24 v6"/></g>`;
  } else if (sp === 'brace') { // draghetto: cornini, alette, coda con la fiammella; se si arrabbia fuma
    const k = 1 - d * 0.3;
    back = Z(96, 98, g, `<path d="M96 98 C112 98 116 84 110 76" stroke="${c.b2}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <g transform="translate(110 72) scale(${k.toFixed(2)})"><g class="flame"><path d="M0 4 C-8 0 -5 -9 0 -15 C2 -8 7 -9 6 -14 C11 -5 8 2 0 4Z" fill="#ffc23d"/><path d="M0 3 C-4 1 -2 -4 0 -7 C1 -4 3 -4 3 -6 C5 -2 3 2 0 3Z" fill="#ff8a3d"/></g></g>`)
      + Z(26, 70, g, `<path transform="rotate(${lerp(0, 20, d).toFixed(1)} 24 72)" d="M24 72 C8 64 4 52 10 46 C16 54 22 58 28 60Z" fill="${c.b2}"/>`)
      + Z(94, 70, g, `<path transform="rotate(${lerp(0, -20, d).toFixed(1)} 96 72)" d="M96 72 C112 64 116 52 110 46 C104 54 98 58 92 60Z" fill="${c.b2}"/>`);
    front = Z(47, 42, g, `<path d="M45 42 L41 28 L53 39Z" fill="#ffe0c8"/>`) + Z(73, 42, g, `<path d="M75 42 L79 28 L67 39Z" fill="#ffe0c8"/>`)
      + `<path d="M48 101 h24 M46 95 h28" stroke="${c.b2}" stroke-width="2" opacity=".5"/>`;
    if (expr === 'angry' || expr === 'sulk') aura = `<g class="smoke" fill="#9a8f9e" opacity=".75"><circle cx="38" cy="22" r="6"/><circle cx="30" cy="12" r="4"/><circle cx="84" cy="20" r="5"/></g>`;
  } else if (sp === 'perla') { // coniglietta: orecchie lunghe, una perla appesa, codina a pon pon
    const ear = (s) => Z(60 + s * 14, 44, g, `<g transform="rotate(${(s * lerp(-6, 40, d)).toFixed(1)} ${60 + s * 14} 44)"><ellipse cx="${60 + s * 14}" cy="22" rx="8" ry="22" fill="${c.b1}"/><ellipse cx="${60 + s * 14}" cy="24" rx="4" ry="15" fill="#ffb0cc"/></g>`);
    back = ear(-1) + ear(1) + Z(98, 98, g, `<circle cx="100" cy="98" r="8" fill="#fff"/>`);
    front = `<path d="M60 40 q-1 5 0 8" stroke="#d7a3c1" stroke-width="1.4" fill="none"/><circle cx="60" cy="51" r="4.2" fill="#fff" stroke="#f0b8d0" stroke-width="1.5"/><circle cx="58.8" cy="49.8" r="1.3" fill="#fff"/>`;
    if (puff) aura = star5(100, 22, 6, '#ffc23d');
  } else { // stellino: gattino notturno, orecchie a punta, coda a ricciolo con la stella, un'aura di cielo
    aura = `<circle cx="60" cy="76" r="50" fill="#8a90e8" opacity=".12"/>`;
    back = Z(96, 100, g, `<path d="M96 100 C114 100 116 80 106 72 c-6 -5 -12 0 -8 4" stroke="${c.b2}" stroke-width="6" fill="none" stroke-linecap="round"/>${star5(104, 62, 8, '#ffd34d', 'twinkle')}`);
    front = Z(40, 50, g, `<path transform="rotate(${lerp(0, -18, d).toFixed(1)} 38 46)" d="M29 54 L31 28 L50 42Z" fill="${c.b1}"/><path d="M33 48 L34 34 L44 42Z" fill="#8a90e8"/>`)
      + Z(80, 50, g, `<path transform="rotate(${lerp(0, 18, d).toFixed(1)} 82 46)" d="M91 54 L89 28 L70 42Z" fill="${c.b1}"/><path d="M87 48 L86 34 L76 42Z" fill="#8a90e8"/>`);
  }
  return { aura, back, front };
}

function eyes(expr, c) {
  // Occhioni lucidi come nelle illustrazioni: pupilla scura, iride tinta col colore della specie, due riflessi.
  const iris = (c && (c.spot || c.b2)) || '#7a4a6a';
  const one = (x) => `<ellipse cx="${x}" cy="66" rx="6.4" ry="8.2" fill="${INK}"/><ellipse cx="${x}" cy="69.4" rx="4.7" ry="4.4" fill="${iris}" opacity=".5"/>`
    + `<path d="M${x - 3.5} 70.7Q${x} 73.1 ${x + 3.4} 70.7" fill="none" stroke="#fff" stroke-width=".9" opacity=".36"/>`
    + `<circle cx="${x + 2.2}" cy="62.4" r="2.8" fill="#fff"/><circle cx="${x - 2.5}" cy="70.4" r="1.3" fill="#fff" opacity=".85"/>`
    + `<path d="M${x - 4.7} 61.2Q${x} 57.8 ${x + 4.8} 61.2" fill="none" stroke="#fff" stroke-width="1" opacity=".25" stroke-linecap="round"/>`;
  const open = one(45) + one(75);
  const line = (d) => `<path d="${d}" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  switch (expr) {
    case 'sleep':
      return line('M38 66 Q45 71 52 66 M52 66 l2.4 -1.6') + line('M68 66 Q75 71 82 66 M68 66 l-2.4 -1.6');
    case 'love': {
      const h = (x) => `<path d="M${x} 72 C${x - 10} 64 ${x - 7} 56 ${x} 61 C${x + 7} 56 ${x + 10} 64 ${x} 72Z" fill="#ff4d7a" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="${x - 3.6}" cy="62.6" rx="1.8" ry="1.3" fill="#fff" opacity=".8"/>`;
      return h(45) + h(75);
    }
    case 'yuck':
      return line('M39 61 L49 66 L39 71') + line('M81 61 L71 66 L81 71');
    case 'happy':
      return line('M38 68 Q45 59 52 68') + line('M68 68 Q75 59 82 68');
    case 'tired': case 'sick':
      return open + `<path d="M37 66 Q45 55 53 66Z M67 66 Q75 55 83 66Z" fill="${c.b1}"/>` + line('M37 66 H53') + line('M67 66 H83');
    case 'angry':
      return open + line('M37 54 L51 59') + line('M83 54 L69 59');
    case 'sad': case 'sulk':
      return open + line('M38 57 L51 54') + line('M82 57 L69 54');
    default:
      return open;
  }
}

// Guance a due velature: leggibili anche a dimensione telefono, senza coprire i segni delle singole specie.
function softCheeks(expr) {
  const op = expr === 'sleep' || expr === 'sick' ? .37 : expr === 'happy' || expr === 'love' ? .72 : .56;
  const one = (x, flip) => `<ellipse cx="${x}" cy="78" rx="7.5" ry="4.7" fill="#ff8fa8" opacity="${op}"/>`
    + `<ellipse cx="${x - 1.8 * flip}" cy="76.7" rx="3.5" ry="1.5" fill="#fff6ef" opacity=".42"/>`;
  return one(34, 1) + one(86, -1);
}

function mouth(expr) {
  const st = (d) => `<path d="${d}" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const open = (d, tongue) => `<path d="${d}" fill="#7a2b3b" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>${tongue ? `<path d="${tongue}" fill="#ff8fa8"/>` : ''}`;
  switch (expr) {
    case 'happy': case 'love':
      return open('M51 78 Q60 81.5 69 78 Q67.5 92 60 92 Q52.5 92 51 78Z', 'M54.6 87.4 Q60 83.4 65.4 87.4 Q63.4 90.6 60 90.6 Q56.6 90.6 54.6 87.4Z');
    case 'sad': return st('M53 84 Q60 77 67 84');
    case 'hungry': return open('M56 80 Q56 75.5 60 75.5 Q64 75.5 64 80 Q64 85 60 85 Q56 85 56 80Z') + `<path d="M66 82 q2.4 6 0 8.4 q-2.4 -2.4 0 -8.4Z" fill="#8fd3ff" stroke="${INK}" stroke-width="1" opacity=".95"/>`;
    case 'sleep': return st('M56 80 Q60 82.5 64 80');
    case 'sick': return st('M51 81 q4.5 -4 9 0 q4.5 4 9 0');
    case 'sulk': return st('M55 81 Q60 77.5 65 81') + `<circle cx="88" cy="76" r="7" fill="#ff8fa8" opacity=".55"/>`;
    case 'angry': return st('M53 82 Q60 78.5 67 81');
    case 'eat': return `<ellipse class="chomp" cx="60" cy="81" rx="7" ry="6" fill="#7a2b3b" stroke="${INK}" stroke-width="2"/>`;
    case 'yuck': return st('M52 78 Q60 84 68 78') + `<path d="M58 81 Q60 92 66 88 Q66 82 63 80Z" fill="#ff6f91" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
    case 'tired': return open('M56.5 80.5 Q56.5 77.5 60 77.5 Q63.5 77.5 63.5 80.5 Q63.5 83.5 60 83.5 Q56.5 83.5 56.5 80.5Z');
    default: return st('M53 79 Q56.5 83.2 60 79.6 Q63.5 83.2 67 79');
  }
}

// Gli accessori della forma adulta e il cappellino delle feste.
const FORM_ART = {
  sportivo: `<path d="M22 55 Q60 38 98 55" stroke="#e23d3d" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M25 53 Q60 39 95 53" stroke="#fff" stroke-width="2" fill="none" opacity=".85"/>`,
  goloso: `<path d="M41 87 Q60 106 79 87 Q60 95 41 87Z" fill="#fff" stroke="#3d7bff" stroke-width="2"/><circle cx="52" cy="93" r="1.6" fill="#3d7bff"/><circle cx="66" cy="94" r="1.6" fill="#3d7bff"/>`,
  coccolone: `<path transform="translate(60 94) scale(1.5)" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="#ff4d7a"/>`,
  elegante: `<path d="M60 93 L46 86 L46 100Z M60 93 L74 86 L74 100Z" fill="#2b1838"/><circle cx="60" cy="93" r="3.6" fill="#e23d78"/>`,
};
const PARTY_HAT = `<g transform="rotate(-14 60 30)"><path d="M47 35 L60 3 L73 35Z" fill="#3d7bff"/><path d="M51 26 L69 26 M49 32 L71 32 M54 18 L66 18" stroke="#ffc23d" stroke-width="3"/><circle cx="60" cy="3" r="4.5" fill="#ff8fa8"/></g>`;

// ---------- le età (tappa 16): il disegno cresce con lui ----------
// neonato: orecchie e code piccoline, occhioni, ciuccio/biberon/bavaglino; cucciolo: quasi intero;
// adolescente: un po' più alto, con un ciuffo ribelle; adulto: com'è, più la sua forma da grande.
const TUFT = (sp, c) => sp === 'muschio' || sp === 'perla' ? '' : `<path d="M57 41 C50 31 58 23 66 27 C61 27 60 31 63 34 C64 30 69 30 70 33 C66 33 64 37 63 41Z" fill="${c.b2}"/>`;
// Il neonato (primi 3 giorni): le cose da piccolo, che cambiano col momento:
// il sonaglino quando è felice, il biberon quando ha fame o mangia, il ciuccio il resto del tempo.
const PACIFIER = `<g class="ciuccio"><circle cx="60" cy="90" r="4" fill="none" stroke="#8ec9ff" stroke-width="2.4"/>`
  + `<ellipse cx="60" cy="83" rx="8.5" ry="5.2" fill="#bfe3ff" stroke="#6fb3ea" stroke-width="1.6"/><ellipse cx="57.5" cy="81.6" rx="2.6" ry="1.3" fill="#fff" opacity=".8"/>`
  + `<circle cx="60" cy="83.4" r="2.4" fill="#ffd34d"/></g>`;
// Il biberon: la tettarella in bocca (60,83) e il fondo appoggiato alla zampina destra, come se bevesse.
const BOTTLE = `<g class="biberon" transform="translate(61 82) rotate(-38)"><path d="M-3 8 Q0 -2 3 8Z" fill="#ffc98f" stroke="#e0a066" stroke-width="1.1"/>`
  + `<rect x="-6" y="7" width="12" height="4" rx="1.5" fill="#ffb0cc" stroke="#e892b2" stroke-width="1"/>`
  + `<rect x="-6.5" y="10.5" width="13" height="20" rx="5" fill="#fff" stroke="#b9a6c8" stroke-width="1.5"/>`
  + `<rect x="-5" y="17" width="10" height="12" rx="4" fill="#fff3d0"/><path d="M-4 15 h3 M-4 20 h3 M-4 25 h3" stroke="#b9a6c8" stroke-width=".9"/>`
  + `<path d="M3.6 13 v14" stroke="#fff" stroke-width="1.5" opacity=".9" stroke-linecap="round"/></g>`;
// Il sonaglino: il manico parte dalla zampina destra e la pallina sta accanto alla pancia.
const RATTLE = `<g class="sonaglino"><path d="M73 107 L79 93" stroke="#ffd34d" stroke-width="3.4" stroke-linecap="round"/>`
  + `<circle cx="72.5" cy="108" r="3" fill="#ffb0cc" stroke="#e892b2" stroke-width="1.1"/>`
  + `<circle cx="81" cy="87.5" r="7" fill="#c7b8ff" stroke="#8d7ad6" stroke-width="1.5"/><path d="M74.5 87.5 h13 M81 81 v13" stroke="#fff" stroke-width="1.5" opacity=".7"/>`
  + `<circle cx="78.6" cy="85" r="2" fill="#fff" opacity=".85"/></g>`;
// Le eccezioni: dove un oggetto copre qualcosa (il sorrisone di Pinna), lo si sposta un po'.
const BABY_FIX = { pinna: { rattle: 'translate(6 5)' }, dino: { rattle: 'translate(3 3)' }, rocco: { rattle: 'translate(6 5)' } };
const fix = (sp, k, svg) => { const t = BABY_FIX[sp] && BABY_FIX[sp][k]; return t ? `<g transform="${t}">${svg}</g>` : svg; };
const babyThings = (c, expr, sp) => expr === 'happy' || expr === 'love' ? fix(sp, 'rattle', RATTLE)
  : expr === 'hungry' || expr === 'eat' ? fix(sp, 'bottle', BOTTLE) : fix(sp, 'pacifier', PACIFIER);
export const AGES = {
  neonato: { g: .58, eye: 1.13, sx: 1.03, sy: .94, chest: babyThings },
  cucciolo: { g: .82, eye: 1.06, sx: 1, sy: .98 },
  adolescente: { g: 1, eye: 1, sx: .97, sy: 1.04, extra: (sp, c) => TUFT(sp, c) },
  adulto: { g: 1, eye: 1, sx: 1, sy: 1 },
};
export const ageKey = (label) => { const k = String(label || '').toLowerCase(); return AGES[k] ? k : 'adulto'; };

// ---------- i tocchi delle specie più rare (epico, rarissimo) ----------
// Un livello in più attorno al cucciolo, ovunque compaia: dietro (aura, alone, cerchio a terra) e davanti
// (scintille che salgono, stelline in orbita, un luccichio). Pochi elementi, solo animazioni CSS di
// transform/opacity (classi tier-* in css/style.css), niente filtri, niente caso: stesso input → stesso SVG.
// Più tenue quando dorme o sta male, più vivo quando è felice; un po' più piccolo da neonato. o.plain = niente.
const TIER_OF = { epico: 'epic', rarissimo: 'myth' };
export const tierOf = (sp) => (SPECIES[sp] && TIER_OF[SPECIES[sp].rarity]) || null;
const spark = (x, y, r) => { const q = r * .28, p = (n) => n.toFixed(1);
  return `M${p(x)} ${p(y - r)} Q${p(x + q)} ${p(y - q)} ${p(x + r)} ${p(y)} Q${p(x + q)} ${p(y + q)} ${p(x)} ${p(y + r)} Q${p(x - q)} ${p(y + q)} ${p(x - r)} ${p(y)} Q${p(x - q)} ${p(y - q)} ${p(x)} ${p(y - r)}Z`; };
const onRing = (cx, cy, r, deg) => { const a = deg * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const arc = (cx, cy, r, a0, a1) => { const [x0, y0] = onRing(cx, cy, r, a0), [x1, y1] = onRing(cx, cy, r, a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
const delay = (s) => `style="animation-delay:${s}s"`;
// Le scintille dell'epico: [x, y, r, ritardo (negativo: già a metà giro), colore]
const EMBERS = [[14, 104, 2.6, -.2, '#ff922b'], [106, 100, 2.3, -1.4, '#ffc02d'], [24, 92, 1.9, -2.5, '#ffc02d'], [97, 108, 2.7, -3.1, '#ff922b']];
const EMBERS_JOY = [[9, 88, 1.7, -.8, '#ffd34d'], [111, 92, 1.8, -2, '#ff922b']];
const PRISM = ['#b197fc', '#66d9e8', '#f783ac', '#ffd43b'];   // lilla, ciano, rosa, oro
function tierLayer(sp, expr, droop, puff, ag, top = 38) {
  const t = tierOf(sp);
  if (!t) return null;
  const calm = expr === 'sleep' || expr === 'sick' || droop > .6;
  const mood = calm ? 'calm' : puff ? 'joy' : 'idle';
  const op = calm ? .5 : puff ? 1 : .85;
  const k = ag.g < .7 ? .86 : ag.g < .9 ? .94 : 1;   // neonato e cucciolo: alone un po' più stretto
  const fit = (svg) => (k !== 1 ? `<g transform="translate(60 110) scale(${k}) translate(-60 -110)">${svg}</g>` : svg);
  const wrap = (svg) => `<g class="tier tier-${t} tier-${mood}" opacity="${op}">${fit(svg)}</g>`;
  if (t === 'epic') {
    const back = `<defs><radialGradient id="tier-epic-g"><stop offset=".35" stop-color="#ffd34d" stop-opacity=".5"/><stop offset=".74" stop-color="#ff922b" stop-opacity=".24"/><stop offset="1" stop-color="#ff922b" stop-opacity="0"/></radialGradient></defs>`
      + wrap(`<circle class="tier-aura" cx="60" cy="70" r="59" fill="url(#tier-epic-g)"/>`
      + `<circle cx="60" cy="70" r="54" fill="none" stroke="#ff922b" stroke-width="1.5" opacity=".5"/>`
      + `<g class="tier-rim" fill="none" stroke="#ffd34d" stroke-linecap="round"><path d="${arc(60, 70, 54, 194, 254)}" stroke-width="3.4"/><path d="${arc(60, 70, 54, 292, 320)}" stroke-width="2.2"/></g>`);
    const list = calm ? EMBERS.slice(0, 2) : puff ? EMBERS.concat(EMBERS_JOY) : EMBERS;
    const front = wrap(list.map(([x, y, r, dl, col], i) => i >= 4
      ? `<path class="tier-ember" ${delay(dl)} d="${spark(x, y, r * 1.8)}" fill="${col}"/>`
      : `<circle class="tier-ember" ${delay(dl)} cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`).join(''));
    return { back, front };
  }
  // rarissimo: alone prismatico che gira piano, cerchio a terra cangiante, stelline in orbita, un luccichio sulla testa.
  const halo = PRISM.map((col, i) => `<path d="${arc(60, 70, 53, i * 90 + 6, i * 90 + 84)}" stroke="${col}"/>`).join('');
  const back = wrap(`<g class="tier-ground" fill="none"><ellipse cx="60" cy="112" rx="43" ry="7.5" stroke="#b197fc" stroke-width="1.6"/><ellipse cx="60" cy="112" rx="33" ry="5.2" stroke="#66d9e8" stroke-width="1.1" opacity=".8"/></g>`
    + `<circle cx="60" cy="70" r="47" fill="none" stroke="#e5dbff" stroke-width="1" opacity=".55"/>`
    + `<g class="tier-halo" fill="none" stroke-width="3" stroke-linecap="round" opacity=".55"><circle cx="60" cy="70" r="53" stroke="none"/>${halo}</g>`);
  // Stellino ha già il suo cielo con le stelline: niente orbita, solo il luccichio.
  const stars = sp === 'stellino' ? [] : [[30, 4.2, '#ffd43b'], [150, 3.4, '#66d9e8'], [270, 3, '#f783ac']].concat(puff ? [[210, 3, '#b197fc']] : []);
  const orbit = stars.length ? `<g class="tier-orbit"><circle cx="60" cy="70" r="55" fill="none"/>${stars.map(([a, r, col], i) => { const [x, y] = onRing(60, 70, 55, a);
    return `<path class="twinkle" ${delay(-i * .5)} d="${spark(x, y, r)}" fill="${col}" stroke="#fff" stroke-width=".8"/>`; }).join('')}</g>` : '';
  const gr = calm ? 3 : puff ? 5.5 : 4.5, gy = Math.max(12, top + 1);
  const glint = calm ? '' : `<path class="tier-glint" ${delay(-2.5)} d="${spark(85, gy, gr)}" fill="#fff" stroke="#ffd43b" stroke-width=".8"/><circle class="tier-glint" ${delay(-3)} cx="92" cy="${gy + 6}" r="1.4" fill="#ffd43b"/>`;
  return { back, front: wrap(orbit + glint) };
}

export function petMarkup(sp, expr, o = {}) {
  // o.colors: un'altra tavolozza per il disegno (es. le carte olografiche); stesse chiavi b1, b2, bl, spot.
  const c = o.colors ? { ...SPECIES[sp].colors, ...o.colors } : SPECIES[sp].colors;
  const droop = { sad: 1, sulk: .8, sick: 1, tired: .6, sleep: .7, hungry: .45, angry: .2, happy: 0, love: 0 }[expr] ?? .15;
  const puff = expr === 'happy' || expr === 'love' ? 1 : 0;
  const dirt = Math.max(0, (50 - (o.clean ?? 100)) / 50);
  const blot = dirt > 0 ? `<g fill="#7a5a3a" opacity="${(dirt * .75).toFixed(2)}">
      <ellipse cx="30" cy="84" rx="7" ry="5"/><ellipse cx="88" cy="58" rx="5" ry="4"/><ellipse cx="70" cy="98" rx="8" ry="4"/><circle cx="40" cy="48" r="3"/></g>` : '';
  const stink = (o.clean ?? 100) < 25 ? `<g class="stink" stroke="#8bb36a" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8">
      <path d="M22 40 q-5 -6 0 -12 q5 -6 0 -12"/><path d="M98 40 q-5 -6 0 -12 q5 -6 0 -12"/></g>` : '';
  const sickTint = expr === 'sick' ? `<path d="${BODY}" fill="#7fc97a" opacity=".22"/><path d="M92 50 q4 6 0 9 q-4 -3 0 -9Z" fill="#8fd3ff"/>` : '';
  const glow = o.glow ? `<circle cx="60" cy="74" r="58" fill="#ffd34d" opacity=".2" class="glow"/>` : '';
  const stars = sp === 'stellino' ? `<g fill="#ffd34d" opacity=".85"><circle cx="30" cy="64" r="1.6"/><circle cx="92" cy="82" r="1.4"/><circle cx="40" cy="98" r="1.3"/><circle cx="86" cy="56" r="1.3"/></g>` : '';
  const ag = AGES[o.age] || AGES.adulto;
  const cr = CREATURES[sp];
  const tl = (!o.plain && tierLayer(sp, expr, droop, puff, ag, cr && cr.head && cr.head.top != null ? cr.head.top : 38)) || { back: '', front: '' };
  if (cr) return creatureMarkup(cr, { sp, c, expr, droop, puff, ag, o, glow, blot, stink, tl });
  const pt = parts(sp, droop, puff, expr, ag.g, c);
  const sx = (puff ? 1.04 : droop > .6 ? 1.05 : 1) * ag.sx, sy = (puff ? .97 : droop > .6 ? .95 : 1) * ag.sy;
  const squash = sx !== 1 || sy !== 1 ? `translate(60 110) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-60 -110)` : '';
  const eyeK = ag.eye !== 1 ? `transform="translate(60 68) scale(${ag.eye}) translate(-60 -68)"` : '';
  return `${glow}${pt.aura}${tl.back}<g class="pet-shadow"><ellipse cx="60" cy="112" rx="41" ry="7.5" fill="#000" opacity=".06"/><ellipse cx="60" cy="111.6" rx="29" ry="5" fill="#000" opacity=".12"/></g>
  <g class="breathe"><g transform="${squash}">
    ${pt.back}
    <path d="${BODY}" fill="${c.b1}"/>
    <path d="M102 86 C102 103 88 110 60 110 C80 104 94 94 96 78Z" fill="${c.b2}" opacity=".35"/>
    <path d="M30 58 C36 46 46 41 57 40" stroke="#fff" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>
    <ellipse cx="60" cy="91" rx="24" ry="16" fill="${c.bl}"/>
    ${pt.front}
    <ellipse cx="22" cy="88" rx="6" ry="8" fill="${c.b1}" transform="rotate(20 22 88)"/><ellipse cx="98" cy="88" rx="6" ry="8" fill="${c.b1}" transform="rotate(-20 98 88)"/>
    ${stars}${blot}${sickTint}
    <g class="gaze"><g class="eyes"><g ${eyeK}>${eyes(expr, c)}</g></g></g>
    <g class="pet-cheeks">${softCheeks(expr)}</g>
    <g class="pet-mouth">${mouth(expr)}</g>
    <ellipse cx="43" cy="108" rx="10" ry="5" fill="${c.b2}"/><ellipse cx="77" cy="108" rx="10" ry="5" fill="${c.b2}"/>
    ${ag.extra ? ag.extra(sp, c, expr) : ''}${ag.chest ? ag.chest(c, expr, sp) : ''}
    ${o.form && FORM_ART[o.form] ? FORM_ART[o.form] : ''}
    ${o.party ? PARTY_HAT : ''}
    ${stink}
  </g></g>${tl.front}`;
}

// Le creature illustrate (js/creatures/<id>.js, tappa 17): stesso schema, ma corpo, zampe e testa sono loro.
// Restano in comune occhi, bocca, guance, sporco, età, forme da adulto e cappellino: così trucco e vestiti tornano.
// Quanto stringere in larghezza le creature un po' troppo "a panettone" (1 = com'è). Il centro (x=60) resta lì.
const SLIM = { briciola: .87, brace: .9, pigiamino: .88, dino: .9, lillo: .91, tartufo: .92, nuvola: .93, stellino: .93, muschio: .96, lupetto: .9, volt: .92 };
function creatureMarkup(cr, k) {
  const { sp, c, expr, droop, puff, ag, o, glow, blot, stink, tl } = k;
  const d = cr.draw({ sp, c, expr, droop, puff, g: ag.g, age: o.age || 'adulto' }) || {};
  const top = (cr.head && cr.head.top) ?? 38, dy = top - 38;
  const lift = (svg) => (svg && dy ? `<g transform="translate(0 ${dy})">${svg}</g>` : svg || '');
  const slim = cr.slim ?? SLIM[sp] ?? 1;
  const sx = (puff ? 1.03 : droop > .6 ? 1.04 : 1) * ag.sx * slim, sy = (puff ? .98 : droop > .6 ? .96 : 1) * ag.sy;
  const squash = sx !== 1 || sy !== 1 ? `translate(60 110) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-60 -110)` : '';
  const eyeK = ag.eye !== 1 ? `transform="translate(60 68) scale(${ag.eye}) translate(-60 -68)"` : '';
  const sick = expr === 'sick' ? `<path d="${d.shape || BODY}" fill="#7fc97a" opacity=".22"/><path d="M92 50 q4 6 0 9 q-4 -3 0 -9Z" fill="#8fd3ff"/>` : '';
  const cheeks = d.cheeks === false ? '' : d.cheeks || softCheeks(expr);
  return `${d.defs ? `<defs>${d.defs}</defs>` : ''}${glow}${d.aura || ''}${tl.back}<g class="pet-shadow"><ellipse cx="60" cy="112" rx="${Math.round((d.shadowRx || 36) * 1.14)}" ry="7.5" fill="#000" opacity=".06"/><ellipse cx="60" cy="111.6" rx="${Math.round((d.shadowRx || 36) * .8)}" ry="5" fill="#000" opacity=".12"/></g>
  <g class="breathe"><g transform="${squash}">
    ${d.back || ''}${d.body || ''}${d.front || ''}
    ${blot}${sick}
    <g class="gaze"><g class="eyes"><g ${eyeK}>${d.eyes != null ? d.eyes : eyes(expr, c)}</g></g></g>
    <g class="pet-cheeks">${cheeks}</g>${d.nose || ''}<g class="pet-mouth">${d.mouth != null ? d.mouth : mouth(expr)}</g>
    ${d.limbs || ''}
    ${lift(ag.extra && !(ag === AGES.adolescente && cr.noTuft) ? ag.extra(sp, c, expr) : '')}${ag.chest ? ag.chest(c, expr, sp) : ''}
    ${o.form && FORM_ART[o.form] ? FORM_ART[o.form] : ''}
    ${lift(o.party ? PARTY_HAT : '')}
    ${stink}${d.over || ''}
  </g></g>${tl.front}`;
}
// Quanto spostare il cappello per una creatura illustrata (null = regola vecchia).
export function creatureHatDy(sp, expr) {
  const cr = CREATURES[sp];
  if (!cr) return null;
  const top = (cr.head && cr.head.top) ?? 38;
  return (top - 38) + 7 + (typeof cr.hatDy === 'function' ? cr.hatDy(expr) || 0 : cr.hatDy || 0);
}

// ---------- lo strato "meteo" del cucciolo (tappa 26) ----------
// Quello che mette per uscire col tempo che fa (js/features/seasons.js: gearFor), sopra il disegno e sotto l'armadio
// (js/ui/seasons.js è registrato prima di wardrobe): impermeabile giallo, stivaletti e ombrellino; cappellino e
// sciarpa col freddo; paglia o occhiali col sole caldo. Stessi punti di aggancio dell'armadio (js/ui/wardrobe.js):
// i cappelli sono disegnati per una testa a y≈30 e scendono di creatureHatDy + l'età; sciarpa e occhiali stanno
// dove stanno quelli dell'armadio; impermeabile e stivaletti si stringono con la creatura (SLIM) come il corpo.
const WEAR_AGE_DY = { neonato: 5, cucciolo: 1.5, adolescente: -3 };
const NO_BOOTS = new Set(['zigzag']); // il serpente non ha zampe: niente stivaletti
const YEL = '#ffd23f', YEL2 = '#f0b31a', YEL3 = '#e0a317';
const RAINCOAT = `<path d="M26 86Q60 102 94 86L99 103Q60 114 21 103Z" fill="${YEL}" stroke="${YEL3}" stroke-width="1.4" stroke-linejoin="round"/>`
  + `<path d="M21.6 101.2Q60 112.4 98.4 101.2L99 103Q60 114 21 103Z" fill="${YEL2}"/><path d="M60 99V111.5" stroke="${YEL3}" stroke-width="1.4"/>`
  + `<path d="M43 91.5L60 99.5L53.5 104.5ZM77 91.5L60 99.5L66.5 104.5Z" fill="#ffe27a" stroke="${YEL3}" stroke-width="1.1" stroke-linejoin="round"/>`
  + `<g fill="#fff6d0" stroke="${YEL3}" stroke-width=".8"><rect x="62.2" y="102.4" width="4.4" height="2.2" rx="1.1"/><rect x="62.2" y="107" width="4.4" height="2.2" rx="1.1"/></g>`
  + `<path d="M76 102h9v3.4q-4.5 2 -9 0z" fill="${YEL2}"/><path d="M31 94Q29 99 30.5 103" stroke="#fff" stroke-width="2.4" fill="none" opacity=".55" stroke-linecap="round"/>`;
const BOOT = `<path d="M-6 95.5h11q1.6 0 1.6 1.6v8.4q5 .6 6 3.6q.4 1.6 -1.5 1.6h-17.6q-1.5 0 -1.5 -1.5v-12.1q0 -1.6 1.6 -1.6z" fill="${YEL}" stroke="${YEL3}" stroke-width="1.3" stroke-linejoin="round"/>`
  + `<path d="M-7.6 110.6h19" stroke="#c98a12" stroke-width="2" stroke-linecap="round"/><path d="M-6.4 98.6h11.6" stroke="${YEL2}" stroke-width="1.6"/><path d="M-3.4 100.5v6" stroke="#fff" stroke-width="1.8" opacity=".6" stroke-linecap="round"/>`;
const BOOTS = `<g transform="translate(42 0) scale(-1 1)">${BOOT}</g><g transform="translate(78 0)">${BOOT}</g>`;
const BEANIE = `<g transform="rotate(5 60 34)"><path d="M36 37C36 17 84 17 84 37Z" fill="#5b8def"/>`
  + `<g stroke="#4a76d1" stroke-width="2" opacity=".75" stroke-linecap="round" fill="none"><path d="M47 33Q46 26 49 21"/><path d="M60 33V20"/><path d="M73 33Q74 26 71 21"/></g>`
  + `<path d="M45 24Q51 20 58 20" stroke="#fff" stroke-width="2.4" fill="none" opacity=".5" stroke-linecap="round"/>`
  + `<rect x="33" y="32" width="54" height="10" rx="5" fill="#fff"/><path d="M38 37h44" stroke="#5b8def" stroke-width="2.2" stroke-dasharray="4 3"/>`
  + `<circle cx="61" cy="17" r="6.5" fill="#fff"/><circle cx="59" cy="15" r="2" fill="#eef3ff"/></g>`;
const SCARF = `<path d="M34 94L46 92L42 114L30 113Z" fill="#5b8def"/><path d="M33 101L44.5 99M31.5 108L43 106" stroke="#fff" stroke-width="3"/>`
  + `<path d="M31 113v3M35 113.6v3M39 114v3" stroke="#5b8def" stroke-width="1.8" stroke-linecap="round"/>`
  + `<path d="M21 85Q60 104 99 85" stroke="#5b8def" stroke-width="11" fill="none" stroke-linecap="round"/>`
  + `<path d="M21 85Q60 104 99 85" stroke="#fff" stroke-width="11" fill="none" stroke-dasharray="4 8" stroke-dashoffset="3"/>`
  + `<path d="M30 86Q60 99 90 86" stroke="#fff" stroke-width="1.5" fill="none" opacity=".35"/>`;
const DAISY = (x, y) => `<g fill="#fff">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - 2.6}" rx="1.5" ry="2.4" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="1.5" fill="#ffc23d"/>`;
const STRAW = `<ellipse cx="60" cy="37.5" rx="41" ry="8" fill="#e3ae4f"/><ellipse cx="60" cy="36" rx="38" ry="6" fill="#f7d98c"/>`
  + `<path d="M43 36C43 19 77 19 77 36Z" fill="#f3cf7a"/><g stroke="#d9a645" stroke-width="1.3" opacity=".7" fill="none"><path d="M46 27Q60 24 74 27"/><path d="M25 38Q60 44 95 38"/></g>`
  + `<path d="M43.5 31Q60 34 76.5 31L77 36Q60 39 43 36Z" fill="#5b8def"/>${DAISY(47, 33.5)}`;
const LENS = 'M33 59Q33 56 36 56H54.5Q57.5 56 57.2 59L56 67.5Q55 73 49 73H41Q35 73 34 67.5Z';
const SHADES = `<path d="M34.5 63Q26 61 18 59M85.5 63Q94 61 102 59" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
  + `<path d="M56.5 62.5Q60 60 63.5 62.5" stroke="${INK}" stroke-width="2.4" fill="none"/>`
  + `<path d="${LENS}" fill="${INK}" stroke="#ffc23d" stroke-width="1.6"/><path d="${LENS}" transform="translate(120 0) scale(-1 1)" fill="${INK}" stroke="#ffc23d" stroke-width="1.6"/>`
  + `<path d="M38 66L44 59.5M68 66L74 59.5" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;
// L'ombrellino, nella zampina destra: la cupola sopra la testa, inclinata verso di lei (yb = il bordo di sotto).
function umbrellaSvg(dy, age) {
  const k = age === 'neonato' ? 0.84 : age === 'cucciolo' ? 0.93 : 1, yb = 5 + dy, cx = 82, x0 = cx - 50, top = yb - 30;
  let ribs = '';
  for (let i = 1; i < 5; i++) ribs += `M${cx} ${top}L${x0 + i * 20} ${yb}`;
  return `<g transform="translate(96 96) scale(${k}) translate(-96 -96)">`
    + `<path d="M95 97Q96 105 100.5 105Q105 105 105 100" stroke="#8a5a3c" stroke-width="3" fill="none" stroke-linecap="round"/>`
    + `<path d="M95 97L${cx} ${yb}" stroke="#9a6a45" stroke-width="2.4" stroke-linecap="round"/>`
    + `<g transform="rotate(-10 ${cx} ${yb})"><path d="M${x0} ${yb}Q${cx} ${yb - 60} ${x0 + 100} ${yb}${'q-10 6 -20 0'.repeat(5)}Z" fill="#ff6f91"/>`
    + `<path d="M${cx} ${top}L${x0 + 20} ${yb}q10 6 20 0ZM${cx} ${top}L${x0 + 60} ${yb}q10 6 20 0Z" fill="#ffc2d1"/>`
    + `<path d="${ribs}" stroke="#e0567a" stroke-width="1" opacity=".55"/>`
    + `<path d="M${x0 + 10} ${yb - 6}Q${x0 + 20} ${yb - 20} ${cx - 8} ${top + 2}" stroke="#fff" stroke-width="2.6" fill="none" opacity=".55" stroke-linecap="round"/>`
    + `<path d="M${cx} ${top}v-5" stroke="#8a5a3c" stroke-width="2.2" stroke-linecap="round"/><circle cx="${cx}" cy="${top - 5.5}" r="1.8" fill="#ffc23d"/></g></g>`;
}
// gear: { coat, boots, umbrella, beanie, scarf, straw, shades } (js/features/seasons.js gearFor). o: { age }
export function weatherWearMarkup(sp, expr, gear, o = {}) {
  if (!gear || !SPECIES[sp]) return '';
  const age = AGES[o.age] ? o.age : 'adulto', ag = AGES[age], cr = CREATURES[sp];
  const slim = ((cr && cr.slim) ?? SLIM[sp] ?? 1) * ag.sx;
  const body = (svg) => (Math.abs(slim - 1) > 0.005 ? `<g transform="translate(60 0) scale(${slim.toFixed(3)} 1) translate(-60 0)">${svg}</g>` : svg);
  const hd = creatureHatDy(sp, expr);
  const dy = (hd != null ? hd : 7) + (WEAR_AGE_DY[age] || 0);
  const head = (svg) => `<g transform="translate(0 ${Math.round(dy * 10) / 10})">${svg}</g>`;
  let out = '';
  if (gear.boots && !NO_BOOTS.has(sp)) out += body(BOOTS);
  if (gear.coat) out += body(RAINCOAT);
  if (gear.scarf) out += SCARF;
  if (gear.shades && expr !== 'sleep') out += SHADES;
  if (gear.beanie) out += head(BEANIE);
  else if (gear.straw) out += head(STRAW);
  if (gear.umbrella && expr !== 'sleep') out += umbrellaSvg(dy, age);
  return out ? `<g class="ss-wear">${out}</g>` : '';
}
// L'attaccapanni in casa: quello che si è tolto rientrando (js/ui/seasons.js trova un posto libero sul muro).
// x, y: il centro della mensolina coi pomelli; ombrello e stivaletti stanno per terra contro il muro (y=438).
// o.wet: appena bagnati (gocciolano, con una pozzetta sotto).
export function coatRackMarkup(gear, x, y, o = {}) {
  if (!gear) return '';
  const fy = 438 - y, wet = !!o.wet;
  let s = `<g transform="translate(${x} ${y})">`;
  // la mensolina coi pomelli solo se c'è qualcosa da appendere
  if (gear.coat || gear.scarf || gear.beanie || gear.straw) s += `<rect x="-23" y="3" width="46" height="7" rx="3.5" fill="${INK}" opacity=".08"/>`
    + `<rect x="-24" y="-6" width="48" height="11" rx="4" fill="#c98a5a"/><rect x="-24" y="-6" width="48" height="3.4" rx="1.7" fill="#e2b07a"/>`
    + `<g fill="#a8744a"><circle cx="-14" cy="0" r="3"/><circle cx="0" cy="0" r="3"/><circle cx="14" cy="0" r="3"/></g>`;
  if (gear.coat) s += `<g transform="translate(-14 0)"><path d="M-12 10L-15 58Q0 64 15 58L12 10Q0 4 -12 10Z" fill="${YEL}" stroke="${YEL3}" stroke-width="1.3" stroke-linejoin="round"/>`
    + `<path d="M-7 1Q0 -5 7 1L10 12Q0 16 -10 12Z" fill="${YEL2}"/><path d="M0 14V60" stroke="${YEL3}" stroke-width="1.2"/>`
    + `<g fill="#fff6d0" stroke="${YEL3}" stroke-width=".7"><circle cx="3.5" cy="24" r="1.5"/><circle cx="3.5" cy="34" r="1.5"/><circle cx="3.5" cy="44" r="1.5"/></g>`
    + `<path d="M-9 18Q-11 34 -10 50" stroke="#fff" stroke-width="2.2" fill="none" opacity=".5" stroke-linecap="round"/>`
    + (wet ? `<g class="ss-drip2"><path d="M-6 63v1.4M7 64v1.4" stroke="#9fd0ff" stroke-width="2.6" stroke-linecap="round"/></g>` : '') + '</g>';
  if (gear.scarf) s += `<path d="M-3 1L-6 42H0L2 3Z" fill="#5b8def"/><path d="M2 2L5 34H11L4 1Z" fill="#4a76d1"/><path d="M-5 14h5M-5.6 26h5M5 12h4M5.6 24h4" stroke="#fff" stroke-width="2.4"/>`;
  if (gear.beanie) s += `<g transform="translate(14 0) rotate(8)"><path d="M-10 10C-10 -2 10 -2 10 10Z" fill="#5b8def"/><rect x="-11" y="8" width="22" height="6" rx="3" fill="#fff"/><circle cx="0" cy="-3" r="3.6" fill="#fff"/></g>`;
  else if (gear.straw) s += `<g transform="translate(15 6) rotate(-10)"><ellipse rx="17" ry="5" fill="#e3ae4f"/><ellipse cy="-1" rx="15.5" ry="3.6" fill="#f7d98c"/><path d="M-8 -1C-8 -11 8 -11 8 -1Z" fill="#f3cf7a"/><path d="M-8 -3.5Q0 -2 8 -3.5V-1Q0 .5 -8 -1Z" fill="#5b8def"/></g>`;
  if (gear.umbrella) s += `<g transform="translate(34 ${fy}) scale(-1 1)"><ellipse cx="2" cy="1" rx="7" ry="2" fill="${INK}" opacity=".1"/>${wet ? '<ellipse cx="3" cy="1.5" rx="10" ry="2.6" fill="#9fc3e0" opacity=".6"/>' : ''}`
    + `<path d="M0 0L-8 -70" stroke="#9a6a45" stroke-width="2" stroke-linecap="round"/><path d="M-1.5 -12L-6.5 -62L-1 -60L4 -14Z" fill="#ff6f91"/><path d="M-4 -40L1 -42" stroke="#ffc2d1" stroke-width="1.6"/>`
    + `<path d="M-8 -70q-1 -6 4 -6q4 0 3 4" stroke="#8a5a3c" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
  if (gear.boots) s += `<g transform="translate(2 ${fy})"><ellipse cy="1" rx="17" ry="2.6" fill="${INK}" opacity=".1"/>${wet ? '<ellipse cx="2" cy="1.5" rx="20" ry="3" fill="#9fc3e0" opacity=".55"/>' : ''}`
    + `<g transform="translate(-7 -88.5) scale(-.8 .8)">${BOOT}</g><g transform="translate(7 -88.5) scale(.8)">${BOOT}</g></g>`;
  return s + '</g>';
}

// ---------- uovo (coordinate 0..120) ----------

export function eggMarkup(sp, warmth, holding, glow = '#ffc23d') {
  const spot = SPECIES[sp].colors.spot;
  const cracks = [
    warmth > 40 ? 'M60 40 l-5 9 7 5 -6 9' : '',
    warmth > 70 ? 'M80 62 l-8 4 4 7 -7 4' : '',
    warmth > 90 ? 'M38 70 l8 3 -3 7 8 3' : '',
  ].filter(Boolean).map(d => `<path d="${d}" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`).join('');
  const halo = holding ? `<circle cx="60" cy="72" r="58" fill="${glow}" opacity=".25"/>` : '';
  const sh = eggShine(sp, warmth);
  return `${halo}${sh.back}<ellipse cx="60" cy="112" rx="28" ry="5" fill="#000" opacity=".14"/>
    <g class="egg">
      <path d="M60 22 C86 22 96 60 96 78 C96 98 82 110 60 110 C38 110 24 98 24 78 C24 60 34 22 60 22Z" fill="#fff6e6" stroke="#f0c98a" stroke-width="3"/>
      <path d="M96 78 C96 98 82 110 60 110 C76 104 88 92 90 72Z" fill="#f0c98a" opacity=".35"/>
      <g fill="${spot}" opacity=".85"><circle cx="46" cy="52" r="5"/><circle cx="70" cy="44" r="3.5"/><circle cx="78" cy="80" r="6"/><circle cx="44" cy="90" r="4"/><circle cx="62" cy="70" r="3"/></g>
      <path d="M40 44 C44 36 50 32 56 31" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${sh.shell}
      ${cracks}
    </g>${sh.front}`;
}
// Le uova delle specie epiche e rarissime: qualcosa si intuisce solo quando l'uovo è ben caldo (> 70),
// così la sorpresa resta. Epico: puntini e un filo di luce arancio-oro; rarissimo: riflessi cangianti e stelline.
const EGG_PLAIN = { back: '', shell: '', front: '' };
function eggShine(sp, warmth) {
  const t = tierOf(sp);
  if (!t || !(warmth > 70)) return EGG_PLAIN;
  if (t === 'epic') return {
    back: `<g class="tier tier-epic" opacity=".14"><ellipse class="tier-aura" cx="60" cy="72" rx="46" ry="50" fill="#ff922b"/></g>`,
    shell: `<g fill="#ff922b" opacity=".8"><circle cx="56" cy="40" r="1.6"/><circle cx="36" cy="72" r="1.9"/><circle cx="84" cy="64" r="1.5"/><circle cx="58" cy="98" r="1.8"/></g>`
      + `<g fill="#ffd34d"><circle cx="66" cy="56" r="1.4"/><circle cx="50" cy="78" r="1.3"/><circle cx="72" cy="94" r="1.5"/></g>`
      + `<path class="tier-sheen" d="M85 52 C90.5 62 92.5 74 90.5 87" stroke="#ffd34d" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    front: '',
  };
  return {
    back: `<g class="tier tier-myth" opacity=".16"><ellipse class="tier-aura" cx="60" cy="72" rx="46" ry="50" fill="#b197fc"/></g>`,
    shell: `<g opacity=".6"><g class="tier-sheen" fill="none" stroke-linecap="round" stroke-width="3.6"><path d="M31 82 C31 94 39 103 49 106" stroke="#b197fc"/><path d="M36 64 C34 70 33.5 76 34.5 81" stroke="#66d9e8"/><path d="M89 66 C91 74 91 84 88 92" stroke="#f783ac"/><path d="M64 26 C72 27 78 31 82 37" stroke="#ffd43b"/></g></g>`,
    front: `<g stroke="#fff" stroke-width=".8"><path class="twinkle" fill="#ffd43b" d="${spark(17, 46, 4.2)}"/><path class="twinkle" fill="#66d9e8" ${delay(-.6)} d="${spark(104, 38, 3.4)}"/><path class="twinkle" fill="#f783ac" ${delay(-1.1)} d="${spark(105, 92, 3)}"/></g>`,
  };
}

// ---------- il cielo, la stanza e il cortile (tappe 21-22; più belli e col tempo vero dalla tappa 26) ----------
// Alba e tramonto seguono la stagione (phaseAt in js/features/seasons.js): d'inverno fa buio presto, d'estate le sere
// sono lunghe. Il cielo sfuma su tre colori che cambiano piano col sole, le nuvole prendono il colore dell'ora e la
// luna ha la sua fase vera. Il tempo (pozzanghere, neve per terra, brina, arcobaleno, tempo finto senza città) arriva
// da opt.env (test e pagina di prova) o da setEnvSource, che js/ui/seasons.js installa all'avvio: così chi disegna la
// stanza (js/app.js) non cambia. Senza nessuno dei due si disegna il tempo semplice di opt.weather.
// Il movimento è solo CSS (classi ss-* in css/style.css): pioggia e neve sono strati interi, un elemento per strato.
// Gli id dei gradienti che cambiano col momento hanno un suffisso preso dal contenuto: le foto (js/ui/photos.js)
// disegnano un'altra stanza nello stesso documento, e ognuna deve vedere il suo cielo.
const hx = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function mixC(a, b, k) {
  if (!(k > 0)) return a;
  if (k >= 1) return b;
  const A = hx(a), B = hx(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
const mix3 = (a, b, k) => a.map((c, i) => mixC(c, b[i], k));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const n1 = (v) => Math.round(v * 10) / 10;
const n2 = (v) => Math.round(v * 100) / 100;
function idOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
const wetK = (wk) => wk === 'rain' || wk === 'storm';

// ----- il tempo da disegnare -----
let envSource = null;
// js/ui/seasons.js: (now, opt) → l'ambiente di envOf (js/features/seasons.js) per il nido di adesso, o null.
export function setEnvSource(fn) { envSource = typeof fn === 'function' ? fn : null; }
function envFor(now, opt, ph, season) {
  let e = opt.env || null;
  if (!e && envSource) { try { e = envSource(now, opt) || null; } catch { e = null; } }
  if (e) return e;
  const wk = opt.weather || null;
  return { wk, code: null, temp: null, fake: false, puddles: wetK(wk) ? 0.6 : 0, ice: false, snow: wk === 'snow' ? 0.6 : 0,
    snowing: wk === 'snow', rainbow: 0, frost: season === 'winter' ? (ph.kind === 'day' ? 0.3 : 0.5) : 0,
    wind: wk === 'storm' ? 1 : season === 'autumn' ? 0.5 : 0.15, season, sun: ph.sun };
}

// ----- il cielo -----
const SKY = {
  night: ['#171437', '#28225a', '#3a2f6b'],
  predawn: ['#262a63', '#62508f', '#e391a0'],
  sunrise: ['#5468b8', '#ec9fae', '#ffd09c'],
  morning: ['#7fb8ee', '#c4e3f7', '#ffe7c9'],
  day: ['#8fd0ff', '#b9e3ff', '#dff3ff'],
  golden: ['#89bdee', '#ffdcae', '#ffe3b0'],
  sunset: ['#5b62b6', '#ff9c88', '#ffc36a'],
  dusk: ['#2e3277', '#9b5b9b', '#ff9a72'],
};
// [ore dall'alba (o dal tramonto), colori]: tra un punto e l'altro i colori sfumano
const MORNING = [[-0.9, 'night'], [-0.3, 'predawn'], [0.4, 'sunrise'], [1.3, 'morning'], [2.2, 'day']];
const EVENING = [[-2.2, 'day'], [-1.1, 'golden'], [-0.1, 'sunset'], [0.6, 'dusk'], [1.1, 'night']];
function ramp(x, pts) {
  if (x <= pts[0][0]) return SKY[pts[0][1]];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return mix3(SKY[pts[i - 1][1]], SKY[pts[i][1]], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return SKY[pts[pts.length - 1][1]];
}
const OVER = { cloudy: ['#a7b6c8', '#c4cfdb', '#dfe5ec'], fog: ['#b7c1cd', '#d3dae2', '#e9edf1'], rain: ['#8d9bb0', '#aab6c4', '#cbd3dd'],
  storm: ['#5b6478', '#737d92', '#8d96a8'], snow: ['#c3ccd8', '#dbe2ea', '#eef2f7'] };
const OVER_NIGHT = ['#22233f', '#2e2f50', '#3b3a5e'];
function skyColors(ph, wk, code) {
  let c = ph.u + ph.rise < (ph.rise + ph.set) / 2 ? ramp(ph.u, MORNING) : ramp(ph.v, EVENING);
  if (wk && OVER[wk]) {
    const k = wk === 'cloudy' ? (code !== null && code <= 2 ? 0.3 : 0.62) : wk === 'storm' ? 0.9 : wk === 'rain' ? 0.86 : 0.78;
    c = ph.kind === 'night' ? mix3(c, OVER_NIGHT, k * 0.6) : mix3(c, OVER[wk], k);
  }
  return c;
}
// Il cielo di un momento: ora, colori (s1 in alto, s3 a metà, s2 in basso), meteo e stagione (fuso della coppia).
export function skyEnv(now, opt = {}) {
  const tz = opt.tz;
  const h = hourOf(now, tz), mo = +dateKey(now, tz).slice(5, 7);
  const season = seasonOfMonth(mo);
  const ph = phaseAt(h, mo);
  const env = envFor(now, opt, ph, season);
  const wk = env.wk || null;
  const [s1, s3, s2] = skyColors(ph, wk, env.code ?? null);
  return { tz, h, s1, s2, s3, kind: ph.kind, ph, wk, month: mo - 1, season, env };
}
export function lampOnAt(now, tz) {
  const k = phaseAt(hourOf(now, tz), +dateKey(now, tz).slice(5, 7)).kind;
  return k === 'night' || k === 'dusk';
}
const coveredBy = (env) => env.wk === 'rain' || env.wk === 'storm' || env.wk === 'snow' || env.wk === 'fog' || (env.wk === 'cloudy' && env.code === 3);
const sunK = (ph) => clamp01(ph.u / (ph.set - ph.rise));
const sunUp = (ph) => ph.u > -0.35 && ph.v < 0.35;
const lowSun = (ph) => ph.u < 1.1 || ph.v > -1.1;
function sunSvg(x, y, r, ph, strong) {
  const low = lowSun(ph), c = low ? '#ffb347' : '#ffd34d', g = low ? '#ffcf7a' : '#fff1a0';
  return `<circle cx="${x}" cy="${y}" r="${n1(r * 2.7)}" fill="${g}" opacity="${strong ? 0.24 : 0.15}"/><circle cx="${x}" cy="${y}" r="${n1(r * 1.6)}" fill="${g}" opacity=".32"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
}
// La luna con la sua fase vera (luna nuova di riferimento: 6 gennaio 2000).
const SYNODIC = 29.530588853 * 864e5, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
export function moonPhase(t) { const p = ((t - NEW_MOON) % SYNODIC) / SYNODIC; return p < 0 ? p + 1 : p; }
function moonSvg(x, y, r, t, shade) {
  const p = moonPhase(t), lit = 1 - Math.abs(p - 0.5) * 2;
  const id = `ssMoon${x}_${y}_${r}`, dx = n1((p < 0.5 ? -1 : 1) * 2.1 * r * lit);
  return `<circle cx="${x}" cy="${y}" r="${n1(r * 2.5)}" fill="#fff4c9" opacity="${n2(0.05 + 0.1 * lit)}"/>`
    + `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle cx="${x}" cy="${y}" r="${r}" fill="#fff4c9"/>`
    + `<circle cx="${n1(x - r * 0.3)}" cy="${n1(y - r * 0.2)}" r="${n1(r * 0.18)}" fill="#efe0a6"/><circle cx="${n1(x + r * 0.25)}" cy="${n1(y + r * 0.35)}" r="${n1(r * 0.12)}" fill="#efe0a6"/>`
    + (lit < 0.97 ? `<circle cx="${n1(x + dx)}" cy="${y}" r="${n1(r * 1.04)}" fill="${shade}" opacity=".9" clip-path="url(#${id})"/>` : '');
}
const starsSvg = (list, few) => `<g fill="#fff">${list.slice(0, few ? 4 : list.length).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.5 : 2.3}" opacity=".9" class="tw" style="animation-delay:${n2(i * 0.37)}s"/>`).join('')}</g>`;
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#b197fc'];
const rainbowSvg = (cx, cy, r, w, op) => `<g fill="none" stroke-width="${w}" opacity="${n2(op)}">${RAINBOW.map((c, i) => { const rr = n1(r - i * w); return `<path d="M${n1(cx - rr)} ${cy}A${rr} ${rr} 0 0 1 ${n1(cx + rr)} ${cy}" stroke="${c}"/>`; }).join('')}</g>`;
function cloudTint(ph, env, sky) {
  const wk = env.wk;
  if (wk === 'storm') return ['#6f7890', '#566076'];
  if (ph.kind === 'night') return wk && wk !== 'clear' ? ['#4c4a78', '#3d3b66'] : ['#5a5290', '#4a4380'];
  if (wk === 'rain') return ['#d3dae4', '#b3bdcb'];
  if (wk === 'snow' || wk === 'fog' || (wk === 'cloudy' && env.code !== 1 && env.code !== 2)) return ['#eef2f7', '#cdd6e1'];
  if (ph.kind === 'dawn' || ph.kind === 'dusk') { const f = mixC('#ffffff', sky[2], 0.5); return [f, mixC(f, sky[0], 0.32)]; }
  return ['#ffffff', '#e1ecf7'];
}
const cloudG = (x, y, k, t) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="6" rx="33" ry="8" fill="${t[1]}"/><ellipse rx="34" ry="11" fill="${t[0]}"/><ellipse cx="-13" cy="-8" rx="15" ry="11" fill="${t[0]}"/><ellipse cx="10" cy="-11" rx="17" ry="13" fill="${t[0]}"/></g>`;
// Colline e alberi lontani: il colore della stagione, la neve se c'è, e la luce dell'ora.
function tone(c, ph, snow = 0) {
  const x = snow > 0.05 ? mixC(c, '#f4f8fb', Math.min(1, 0.3 + snow)) : c;
  const k = ph.kind === 'night' ? 0.72 : ph.kind === 'dusk' ? 0.28 : ph.kind === 'dawn' ? 0.2 : 0;
  return k ? mixC(x, ph.kind === 'night' ? '#2a2550' : '#8a5a8a', k) : x;
}

// ----- pioggia, neve, foglie, lucciole: pochi elementi, mossi dal CSS -----
// Uno strato: tante gocce (o fiocchi) in un path solo, più la sua copia spostata di (dx, -h). Il CSS sposta il gruppo
// di (-dx, h) e ricomincia senza scatti; x copre dx in più per lato, così non restano buchi.
const rnd01 = (n) => { let h = Math.imul(n + 0x6d2b79f5, 1597334677) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h / 4294967296; };
// x in colonne uguali (con un po' di scarto), y a caso: le gocce si spargono senza righe né buchi.
function dropsPath(x0, y0, w, h, n, seed, f) {
  let d = '';
  for (let i = 0; i < n; i++) d += f(Math.round(x0 + (i + rnd01(seed * 977 + i * 2)) * w / n), Math.round(y0 + rnd01(seed * 977 + i * 2 + 1) * h));
  return d;
}
// La copia è un <use>: metà dei caratteri. L'id viene dal disegno stesso, così due scene uguali (la stanza e una foto)
// possono puntare l'una all'altra senza differenze.
const layer = (cls, d, dx, h, attrs) => { const id = 'ssL' + idOf(d); return `<g class="${cls}"${attrs}><path id="${id}" d="${d}"/><use href="#${id}" transform="translate(${dx} ${-h})"/></g>`; };
const LEAF_D = 'M0 0q5 -7 11 0q-5 6 -11 0z';
const leafFall = (x, y, col, dur, delay, cls = 'ss-leaf', d = LEAF_D) => `<g class="${cls}" style="animation-duration:${dur}s;animation-delay:-${delay}s"><path transform="translate(${x} ${y})" d="${d}" fill="${col}"/></g>`;
const PETAL_D = 'M0 0q3 -3.4 6 0q-3 3.4 -6 0z';
const fireflies = (list, k = 1) => list.map(([x, y], i) => `<g class="yd-drift" style="animation-delay:-${i * 1.3}s;animation-duration:${8 + (i % 4)}s"><g class="ss-ffly" style="animation-delay:-${n1(i * 0.7)}s"><circle cx="${x}" cy="${y}" r="${n1(6 * k)}" fill="#fff6a8" opacity=".25"/><circle cx="${x}" cy="${y}" r="${n1(2 * k)}" fill="#fffbd0"/></g></g>`).join('');
const butterfly = (x, y, c1, c2, delay) => `<g class="ss-bfly" style="animation-delay:-${delay}s"><g transform="translate(${x} ${y})"><g class="yd-flutter"><path d="M0 0C-7 -9 -12 -3 -8 2C-11 6 -5 9 0 3C5 9 11 6 8 2C12 -3 7 -9 0 0Z" fill="${c1}"/><circle cx="-5" cy="-2" r="1.5" fill="${c2}"/><circle cx="5" cy="-2" r="1.5" fill="${c2}"/></g><path d="M0 -3V5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g></g>`;
const smoke = (x, y, r = 4) => [0, 1.5, 3].map(d => `<circle class="ss-smoke" style="animation-delay:-${d}s" cx="${x}" cy="${y}" r="${r}" fill="#f4f1f6"/>`).join('');
const BOLT = (x, y, k) => `<path class="ss-bolt" transform="translate(${x} ${y}) scale(${k})" d="M0 0L-9 22H-2L-8 42L10 14H2L8 0Z" fill="#fff6c8"/>`;
const fogBand = (y, h, op, dur, delay) => `<g class="ss-fog" style="animation-duration:${dur}s;animation-delay:-${delay}s"><rect x="-60" y="${y}" width="510" height="${h}" fill="url(#ssFogG)" opacity="${op}"/></g>`;
const FOG_DEF = `<linearGradient id="ssFogG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;

// ---------- la stanza (viewBox 0 0 390 560, pavimento a y=430, finestra 40..180 × 80..220) ----------
// Libera il vetro in alto a sinistra per la costellazione segreta.
const WIN_STARS = [[163, 123], [62, 200], [130, 96], [150, 150], [72, 170], [112, 180], [146, 122]];
const HILL = { spring: ['#b8ddaa', '#9bd38a'], summer: ['#a6dc94', '#7fd16a'], autumn: ['#ecc48c', '#e0a458'], winter: ['#d3dee4', '#c5d6c2'] };
function miniTree(x, y, season, snow, ph) {
  const bark = tone('#8a5a3c', ph);
  const trunk = `<path d="M${x} ${y}v-12" stroke="${bark}" stroke-width="3" stroke-linecap="round"/>`;
  if (season === 'winter') return trunk + `<path d="M${x} ${y - 8}l-6 -7M${x} ${y - 10}l6 -8M${x} ${y - 12}v-6" stroke="${bark}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
    + (snow > 0.2 ? `<path d="M${x - 7} ${y - 15}h4M${x + 3} ${y - 18}h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` : '');
  const c1 = { spring: '#f7b6c8', summer: '#5fb84a', autumn: '#f0a030' }[season], c2 = { spring: '#7fcb5e', summer: '#4f9a3a', autumn: '#d9772a' }[season];
  return trunk + `<circle cx="${x}" cy="${y - 17}" r="9" fill="${tone(c2, ph)}"/><circle cx="${x - 2}" cy="${y - 19}" r="7.5" fill="${tone(c1, ph)}"/>`
    + (snow > 0.2 ? `<path d="M${x - 7} ${y - 24}q7 -5 14 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : '');
}
function miniHouse(x, y, ph, snow, smoky) {
  const lit = ph.kind === 'night' || ph.kind === 'dusk';
  return `<g transform="translate(${x} ${y})"><rect x="4" y="-16" width="3" height="6" fill="${tone('#c96a50', ph)}"/><rect x="-7" y="-7" width="14" height="9" fill="${tone('#ffe0cc', ph)}"/>`
    + `<path d="M-9 -7L0 -14L9 -7Z" fill="${tone(snow > 0.2 ? '#f4f8fb' : '#e07a5f', ph)}"/><rect x="-2.5" y="-5" width="5" height="4" fill="${lit ? '#ffd36b' : tone('#bfe4ff', ph)}"/></g>`
    + (smoky ? smoke(x + 5.5, y - 19, 2) : '');
}
const BLOSSOM = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd0dc"/><circle cx="${x}" cy="${y}" r="${n1(r * 0.38)}" fill="#ff8fa8"/>`;
const SPRING_BRANCH = `<path d="M186 82Q164 88 150 104M168 88Q160 80 150 79M157 97Q150 98 145 95" stroke="#8a5a3c" stroke-width="3" fill="none" stroke-linecap="round"/>`
  + `<g fill="#7fcb5e"><ellipse cx="160" cy="84" rx="4" ry="2" transform="rotate(-30 160 84)"/><ellipse cx="146" cy="104" rx="3.6" ry="1.8" transform="rotate(40 146 104)"/></g>`
  + [[151, 103], [157, 95], [166, 90], [151, 79], [176, 85], [144, 95], [182, 89]].map(([x, y], i) => BLOSSOM(x, y, i % 3 ? 3 : 3.6)).join('');
const FROST_CORNER = `<circle r="34" fill="url(#ssFrostG)"/>`
  + `<path d="M0 3Q14 5 27 13M7 4l3 -3M7 4l1 4M14 6l4 -2M14 6l1 5M20 9l4 -1M20 9v5M1 1Q11 12 19 25M6 7l4 -1M6 7l-2 4M11 13l4 0M11 13l-2 4M15 19l4 1M15 19l-3 3M3 0Q5 14 12 27M4 7l-3 2M4 7l3 -1M5 14l-3 3M5 14l3 0M8 21l-2 3M8 21l3 1" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".9"/>`
  + `<g fill="#fff"><circle cx="24" cy="18" r=".9"/><circle cx="17" cy="29" r=".8"/><circle cx="29" cy="6" r=".7"/></g>`;
function frostSvg(k) {
  if (!(k > 0.05)) return '';
  const corner = (x, y, sx, sy, s) => `<use href="#ssFrostCorner" transform="translate(${x} ${y}) scale(${n2(sx * s)} ${n2(sy * s)})"/>`;
  return `<g opacity="${n2(0.5 + 0.5 * k)}">${corner(40, 80, 1, 1, 0.45 + 0.6 * k)}${corner(180, 80, -1, 1, 0.4 + 0.55 * k)}${corner(40, 220, 1, -1, 0.55 + 0.75 * k)}${corner(180, 220, -1, -1, 0.55 + 0.75 * k)}</g>`;
}
const GLASS_DROPS = [[52, 92], [66, 118], [84, 98], [96, 136], [58, 160], [74, 188], [92, 174], [122, 92], [138, 116], [160, 102], [170, 132], [128, 168], [150, 184], [166, 200], [104, 206], [48, 206]];
function glassDrops(heavy) {
  const list = heavy ? GLASS_DROPS : GLASS_DROPS.filter((_, i) => i % 2 === 0);
  const drip = (x, y, dl) => `<g class="ss-drip" style="animation-delay:-${dl}s"><path d="M${x} ${y}v1.6" stroke="#e8f3ff" stroke-width="3.2" stroke-linecap="round" opacity=".75"/></g>`;
  return `<path d="${list.map(([x, y]) => `M${x} ${y}v1.4`).join('')}" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round" opacity=".55"/>`
    + `<path d="${list.map(([x, y]) => `M${n1(x - 0.7)} ${n1(y - 0.3)}v.1`).join('')}" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>`
    + drip(70, 96, 0) + (heavy ? drip(146, 104, 3.5) : '');
}
// La finestra: cielo, paesaggio e tempo dentro il vetro (già ritagliati da winClip).
function windowView(now, se) {
  const { ph, env, season } = se;
  const sky = [se.s1, se.s3, se.s2], wk = env.wk, night = ph.kind === 'night', snow = env.snow || 0, wet = wetK(wk);
  const covered = coveredBy(env);
  let v = `<rect x="40" y="80" width="140" height="140" fill="url(#skyG-${idOf(sky.join(''))})"/>`;
  if (night) {
    if (!covered || wk === 'cloudy') v += starsSvg(WIN_STARS, wk === 'cloudy');
    if (!covered) v += moonSvg(146, 108, 11, now, sky[0]);
  } else if (!covered && sunUp(ph)) {
    const k = sunK(ph);
    v += sunSvg(n1(48 + k * 124), n1(206 - Math.sin(k * Math.PI) * 96), 13, ph, season === 'summer');
  }
  if (env.rainbow > 0) v += rainbowSvg(150, 214, 92, 4.5, 0.55 * env.rainbow);
  const nCl = !wk || wk === 'clear' ? (night ? 0 : 1) : wk === 'fog' ? 1 : 3;
  if (nCl) v += `<g class="ss-drift">${[[70, 104, 0.62], [150, 124, 0.5], [104, 92, 0.78]].slice(0, nCl).map(([x, y, k]) => cloudG(x, y, k, cloudTint(ph, env, sky))).join('')}</g>`;
  v += `<path d="M40 192Q66 178 96 186Q130 172 180 184V220H40Z" fill="${tone(mixC(HILL[season][0], sky[2], 0.25), ph, snow)}"/>`
    + miniHouse(124, 182, ph, snow, season === 'winter' || (env.temp !== null && env.temp < 6))
    + `<path d="M40 202q30 -18 60 -6q30 -16 80 0V220H40Z" fill="${tone(HILL[season][1], ph, snow)}"/>` + miniTree(156, 197, season, snow, ph);
  if (season === 'spring') v += SPRING_BRANCH + (wet ? '' : leafFall(132, 88, '#ffd0dc', 7, 2, 'ss-leafW', PETAL_D));
  if (season === 'autumn' && !env.snowing) v += [[150, 74, '#e0832f', 5.5, 0], [96, 70, '#c94b2f', 6.5, 2.4], [62, 76, '#f0a030', 6, 4.2]]
    .slice(0, env.wind >= 0.7 ? 3 : 2).map(([x, y, c, d, dl]) => leafFall(x, y, c, d, dl, 'ss-leafW')).join('');
  if (season === 'summer' && (night || ph.kind === 'dusk') && !wet && wk !== 'fog') v += fireflies([[62, 196], [118, 190], [154, 205]], 0.7);
  if (wet) {
    v += layer('ss-rainW2', dropsPath(-2, 80, 224, 140, 22, 1, (x, y) => `M${x} ${y}l-2.4 8`), 42, 140, ' stroke="#eaf2ff" stroke-width="1.3" stroke-linecap="round" opacity=".55"')
      + layer('ss-rainW', dropsPath(-2, 80, 224, 140, wk === 'storm' ? 20 : 14, 4, (x, y) => `M${x} ${y}l-3.6 12`), 42, 140, ' stroke="#f2f7ff" stroke-width="2" stroke-linecap="round" opacity=".8"');
    if (wk === 'storm') v += BOLT(128, 84, 0.9) + `<rect class="ss-flash" x="40" y="80" width="140" height="140" fill="#fff"/>`;
  } else if (wk === 'snow') {
    v += `<g class="ss-sway snowwin">${layer('ss-snowW2', dropsPath(34, 80, 152, 140, 20, 2, (x, y) => `M${x} ${y}h0`), 0, 140, ' stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"')}</g>`
      + `<g class="ss-sway" style="animation-duration:5s">${layer('ss-snowW', dropsPath(34, 80, 152, 140, 11, 7, (x, y) => `M${x} ${y}h0`), 0, 140, ' stroke="#fff" stroke-width="4" stroke-linecap="round"')}</g>`;
  } else if (wk === 'fog') {
    v += `<rect x="40" y="80" width="140" height="140" fill="#fff" opacity=".3"/>` + fogBand(150, 60, 0.9, 18, 3) + fogBand(96, 50, 0.6, 24, 9);
  }
  // fuori, sul davanzale: la neve (che si alza piano) o qualche foglia d'autunno
  if (snow > 0.05) { const y = n1(217 - 11 * Math.min(1, snow)); v += `<path d="M40 221V${y}q8 -4 16 -1q10 -4 20 0q12 -5 24 -1q10 -3 20 0q12 -4 26 -1q8 -2 14 0V221Z" fill="#fff"/><path d="M44 ${n1(y + 2)}h20M90 ${n1(y + 1.5)}h18" stroke="#dfe9f3" stroke-width="1.4" stroke-linecap="round"/>`; }
  else if (season === 'autumn') v += `<path transform="translate(120 214) rotate(-20)" d="${LEAF_D}" fill="#e0832f"/><path transform="translate(160 216) rotate(15)" d="${LEAF_D}" fill="#c94b2f"/>`;
  // il vetro: un po' di ombra nello spessore del muro, i riflessi, la brina, le gocce
  v += `<path d="M40 80H180V85H45V220H40Z" fill="${INK}" opacity=".1"/><path d="M58 80h16l-34 52v-24zM150 150h9l-38 70h-9z" fill="#fff" opacity=".1"/>`;
  v += frostSvg(env.frost || 0);
  if (wet || env.puddles > 0.7) v += glassDrops(wet);
  return v;
}
const directSun = (ph, env) => ph.sun && (!env.wk || env.wk === 'clear'
  || (env.wk === 'cloudy' && (env.code === 1 || env.code === 2)));
// La luce del sole sul pavimento: i quattro vetri della finestra, che si spostano col sole.
function sunPatch(ph, env, season) {
  if (!directSun(ph, env)) return '';
  const low = lowSun(ph);
  const op = (season === 'summer' ? 0.22 : season === 'winter' ? 0.13 : 0.17) * (env.wk === 'cloudy' ? 0.55 : 1) * (low ? 0.8 : 1);
  const sk = (0.5 - sunK(ph)) * 150, top = 446, bot = 522, mid = 482;
  const X = (x, y) => n1(110 + (x - 110) * (1 + (y - top) / 260) + sk * (y - top) / (bot - top));
  const quad = (xa, xb, ya, yb) => `M${X(xa, ya)} ${ya}L${X(xb, ya)} ${ya}L${X(xb, yb)} ${yb}L${X(xa, yb)} ${yb}Z`;
  return `<ellipse cx="${X(110, mid)}" cy="484" rx="142" ry="55" fill="url(#lampG)" opacity="${n2(op * 1.6)}"/>`
    + `<path d="${quad(44, 107, top, mid - 4) + quad(113, 176, top, mid - 4) + quad(44, 107, mid + 4, bot) + quad(113, 176, mid + 4, bot)}" fill="${low ? '#ffd59a' : '#fff6d6'}" opacity="${n2(op)}"/>`;
}
const ROOM_DEFS = `<linearGradient id="ssWallShade" x1="0" y1="0" x2="0" y2="430" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${INK}" stop-opacity=".09"/><stop offset=".3" stop-color="${INK}" stop-opacity="0"/><stop offset=".82" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".08"/></linearGradient>`
  + `<linearGradient id="ssWallSide" x1="0" y1="0" x2="390" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${INK}" stop-opacity=".08"/><stop offset=".12" stop-color="${INK}" stop-opacity="0"/><stop offset=".88" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".12"/></linearGradient>`
  + `<linearGradient id="ssFloorShade" x1="0" y1="430" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${INK}" stop-opacity=".2"/><stop offset=".2" stop-color="${INK}" stop-opacity=".04"/><stop offset=".7" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".12"/></linearGradient>`
  + `<radialGradient id="ssWinGlow" cx="110" cy="150" r="215" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="ssFrostG"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#f4faff" stop-opacity=".45"/><stop offset="1" stop-color="#f4faff" stop-opacity="0"/></radialGradient>`
  + `<g id="ssFrostCorner">${FROST_CORNER}</g>`
  + `<radialGradient id="ssWinWarm" cx="110" cy="150" r="215" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>`
  + `<linearGradient id="nidoWallGlow" x1="0" y1="0" x2="390" y2="430" gradientUnits="userSpaceOnUse"><stop stop-color="#fff9e9" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#a95069" stop-opacity=".12"/></linearGradient>`
  + `<linearGradient id="nidoFloorGlow" x1="0" y1="430" x2="390" y2="560" gradientUnits="userSpaceOnUse"><stop stop-color="#fff8e8" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#93566a" stop-opacity=".13"/></linearGradient>`
  + `<radialGradient id="rlw"><stop stop-color="#ffb35c" stop-opacity=".38"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="rlp"><stop stop-color="#ffe6aa" stop-opacity=".38"/><stop offset="1" stop-color="#ffe6aa" stop-opacity="0"/></radialGradient>`
  + FOG_DEF;
const LIGHT_OF = { clear: 1, fog: 0.45, rain: 0.35, storm: 0.2, snow: 0.7 };
// [punto luce rispetto all'ancora, raggio sulla parete, raggio sul pavimento].
const ROOM_LIGHTS = {
  lampada_stelo: [0, -184, 145, 105], lampada_fungo: [0, -34, 86, 82],
  luna: [-6, 0, 100, 58], lanterna_lucciole: [0, -34, 88, 85],
};

// opt: { tz (il fuso della coppia, s.tz; senza, l'ora del telefono), weather, env, home, hide, nudge }
export function roomMarkup(now, opt = {}) {
  const se = skyEnv(now, opt);
  const { tz, ph, env, season, month } = se;
  const sky = [se.s1, se.s3, se.s2], night = ph.kind === 'night';
  let decor = '';
  if (month === 11) {
    const bulbs = ['#ff4d4d', '#ffc23d', '#3d7bff', '#2fa36b', '#ff8fa8'];
    decor += `<path d="M0 18 Q48 34 97 18 T194 18 T291 18 T390 18" stroke="#3a6b3a" stroke-width="2" fill="none"/>`
      + Array.from({ length: 16 }, (_, i) => `<circle class="bulb" cx="${12 + i * 25}" cy="${24 + (i % 2) * 4}" r="4.5" fill="${bulbs[i % 5]}" style="animation-delay:${(i % 4) * 0.4}s"/>`).join('');
  }
  const lampOn = night || ph.kind === 'dusk';
  const home = opt.home || layoutOf(null);
  const ctx = { lampOn, now, tz };
  const L = layers((home.items || []).filter(it => it.uid !== opt.hide));
  const nudge = opt.nudge || {};
  const put = (list) => list.map(it => placedMarkup(it, ctx, nudge[it.uid] || 0)).join('');
  // la luce che entra dalla finestra (di giorno), più calda all'alba e al tramonto; la sera quella della lampada
  const light = (night ? 0 : ph.kind === 'day' ? 1 : 0.6) * (LIGHT_OF[env.wk] ?? (env.wk === 'cloudy' ? (env.code === 3 ? 0.5 : 0.8) : 1))
    * (season === 'summer' ? 1 : season === 'winter' ? 0.75 : 0.9);
  const glowWin = light > 0.05 ? `<rect width="390" height="430" fill="url(#${lowSun(ph) ? 'ssWinWarm' : 'ssWinGlow'})" opacity="${n2(light)}"/>` : '';
  const emitters = lampOn ? [...L.wall, ...L.floor].flatMap(it => {
    const d = ROOM_LIGHTS[it.id];
    return d ? [{ x: it.x + (nudge[it.uid] || 0) + d[0], y: it.y + d[1], floorY: Math.max(448, Math.min(490, it.y + 22)), wallR: d[2], floorR: d[3] }] : [];
  }) : [];
  const lampWall = emitters.map(e => `<circle cx="${e.x}" cy="${e.y}" r="${e.wallR}" fill="url(#rlw)" opacity="${night ? '.9' : '.6'}"/>`).join('');
  const lampFloor = emitters.map(e => `<ellipse cx="${e.x}" cy="${e.floorY}" rx="${e.floorR}" ry="${Math.round(e.floorR * .38)}" fill="url(#rlp)" opacity="${night ? '.9' : '.6'}"/>`).join('');
  const castShadows = light > .2 && directSun(ph, env) ? `<g fill="${INK}" opacity="${n2(light * .11)}">${L.floor.map(it => {
    const box = HOME_ITEMS[it.id]?.box || [-20, -40, 20, 4];
    const width = box[2] - box[0], x = it.x + (nudge[it.uid] || 0), y = it.y + Math.min(8, box[3]) * .6 + 4;
    const reach = Math.min(80, -box[1] * (lowSun(ph) ? .42 : .26)) * (1 - 2 * sunK(ph));
    return `<ellipse cx="${n1(x + reach)}" cy="${n1(y)}" rx="${n1(Math.min(70, width * .33 + Math.abs(reach) * .22))}" ry="${n1(Math.max(3, Math.min(9, width * .09)))}"/>`;
  }).join('')}</g>` : '';
  const ambient = night ? '<rect width="390" height="560" fill="#302946" opacity=".1"/>'
    : ph.kind === 'dusk' ? '<rect width="390" height="560" fill="#54344c" opacity=".025"/>' : '';
  const svg = `<defs>
      <linearGradient id="skyG-${idOf(sky.join(''))}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
      <clipPath id="winClip"><rect x="40" y="80" width="140" height="140" rx="10"/></clipPath>
      <radialGradient id="lampG"><stop offset="0" stop-color="#ffd68a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd68a" stop-opacity="0"/></radialGradient>
      ${ROOM_DEFS}
    </defs>
    ${wallMarkup(home.wall)}
    <rect width="390" height="430" fill="url(#ssWallShade)"/><rect width="390" height="430" fill="url(#ssWallSide)"/><rect width="390" height="430" fill="url(#nidoWallGlow)"/>${glowWin}
    <path d="M0 26H390M0 272H390" fill="none" stroke="#fff" stroke-width="2" opacity=".26"/>
    <path d="M0 278H390" fill="none" stroke="${INK}" stroke-width="2" opacity=".08"/>
    <rect x="39" y="84" width="148" height="148" rx="12" fill="${INK}" opacity=".08"/>
    <g clip-path="url(#winClip)">${windowView(now, se)}</g>
    <rect x="37" y="78" width="146" height="145" rx="12" fill="none" stroke="${INK}" stroke-width="3" opacity=".12"/>
    <rect x="40" y="80" width="140" height="140" rx="10" fill="none" stroke="#fffaf0" stroke-width="8"/>
    <rect x="44.5" y="84.5" width="131" height="131" rx="6" fill="none" stroke="#eadfe7" stroke-width="1.2"/>
    <path d="M110 80V220M40 150H180" stroke="#fffaf0" stroke-width="7"/><path d="M45 154H176M114 85V215" stroke="${INK}" stroke-width="1.2" opacity=".12"/>
    <path d="M54 91V139M54 160V206" stroke="#fff" stroke-width="2.5" opacity=".28"/>
    <rect x="30" y="218" width="160" height="10" rx="5" fill="#fffaf0"/><path d="M35 220H185" stroke="#fff" stroke-width="1.5" opacity=".8"/><rect x="33" y="227" width="154" height="6" rx="3" fill="${INK}" opacity=".12"/>${decor}${lampWall}
    ${put(L.window)}${put(L.wall)}
    ${floorMarkup(home.floor)}
    <rect y="430" width="390" height="130" fill="url(#ssFloorShade)"/><rect y="430" width="390" height="130" fill="url(#nidoFloorGlow)"/>${light > 0.3 ? `<ellipse cx="110" cy="458" rx="96" ry="12" fill="#fff" opacity="${n2(0.1 * light)}"/>` : ''}
    ${put(L.rug)}${sunPatch(ph, env, season)}${castShadows}${put(L.floor)}${ambient}${lampFloor}`;
  return svg.replace(/>\s+</g, '><');
}

// ---------- il cortile (tappa 22): stesso cielo della finestra, ma grande ----------
// Prato da y=428 (piedi del cucciolo a y=470), staccionata da y=344, a sinistra un pezzo di casa con la porta
// e l'albero con l'altalena (corde e sedile li disegna js/ui/yard.js, perché oscillano). Piscinetta e sabbiera
// stanno fisse (YARD in js/features/home.js). Movimento solo con animazioni CSS (classi yd-* e ss-* in css/style.css).
// opt: { tz, weather, env, out (disposizione del cortile), hide, nudge, pool: 'open' | 'covered' | 'frozen' }.
const YARD_POOL = { x: 292, y: 488 }, YARD_SAND = { x: 128, y: 522 };
const GRASS = { spring: ['#9bd38a', '#86c574'], summer: ['#86cf6c', '#6fbd57'], autumn: ['#b9c76e', '#a3b15c'], winter: ['#c9dcc4', '#b6cdb0'] };
const LEAVES = { spring: ['#7fcb5e', '#5fb84a', '#9bd97c'], summer: ['#5fb84a', '#4f9a3a', '#6fc456'], autumn: ['#f0a030', '#e0832f', '#c94b2f'], winter: null };
const YHILL = { spring: ['#c4e3b4', '#9bd38a', '#88c878'], summer: ['#b2e0a0', '#7fd16a', '#6cc25a'], autumn: ['#efcf9c', '#e0a458', '#d39550'], winter: ['#dbe5ea', '#cbd9c8', '#bccdb8'] };
const YD_STARS = [[40, 60], [96, 40], [150, 76], [214, 34], [262, 96], [330, 50], [370, 120], [196, 140], [300, 170], [120, 200], [240, 210], [60, 130], [356, 220], [20, 250]];
// Le pozzanghere sul prato (x, y, raggio): la prima è sulla strada del cucciolo, ci salta dentro (js/ui/seasons.js).
export const YARD_PUDDLES = [[206, 474, 26], [352, 536, 21], [40, 478, 17], [262, 548, 14]];
function cloudsSvg(n, tint, op) {
  const C = [[60, 96, 1], [250, 70, 0.8], [170, 150, 0.7], [330, 130, 0.9]];
  return C.slice(0, n).map(([x, y, k], i) => `<g class="yd-cloud" style="animation-duration:${70 + i * 23}s;animation-delay:-${i * 17}s" opacity="${op}">${cloudG(x, y, k, tint)}</g>`).join('');
}
function yardTree(season, env, windy) {
  const snow = env.snow || 0;
  const trunk = `<ellipse cx="108" cy="443" rx="40" ry="6" fill="#000" opacity=".1"/><path d="M84 442 Q94 384 92 304 Q90 244 98 176 L118 176 Q112 248 116 304 Q118 384 132 442Z" fill="#9a6a45"/>
    <path d="M91 435Q100 357 99 301Q98 229 102 186" stroke="#d5a176" stroke-width="3" opacity=".45" fill="none" stroke-linecap="round"/>
    <path d="M104 190 Q108 260 110 330" stroke="#7a4e30" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/><path d="M98 360q4 10 2 22M120 300q-3 8 -1 16" stroke="#7a4e30" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>
    <path d="M94 438q-7 5 -17 5M121 438q8 6 19 5" stroke="#805234" stroke-width="3" fill="none" stroke-linecap="round" opacity=".65"/>
    <path d="M101 326q3 -5 7 -1q1 7 -4 9q-5 0 -3 -8zM110 276q2 -3 5 -1q2 5 -2 6q-4 0 -3 -5z" fill="#754b31" opacity=".52"/>
    <path d="M110 236 Q160 220 216 228 L216 238 Q160 232 114 250Z" fill="#9a6a45"/>
    <path d="M126 238Q168 224 207 231" stroke="#d7a77b" stroke-width="2.5" fill="none" opacity=".45"/>
    <path d="M96 196 Q70 170 54 150 M114 186 Q134 150 150 128 M104 182 Q104 140 110 104" stroke="#9a6a45" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  const L = LEAVES[season];
  const cap = (k) => (snow > 0.05 ? `<g fill="#fff" opacity="${n2(0.55 + 0.45 * snow)}">${k}</g>` : '');
  if (!L) { // inverno: rami spogli, con la neve che si posa
    const s = Math.min(1, snow);
    return trunk + `<g stroke="#9a6a45" stroke-width="3" fill="none" stroke-linecap="round"><path d="M54 150 l-14 -16 M54 150 l-4 -20 M150 128 l14 -14 M150 128 l2 -18 M110 104 l-10 -14 M110 104 l10 -12"/></g>`
      + cap(`<ellipse cx="54" cy="148" rx="9" ry="${n1(1 + 2.4 * s)}"/><ellipse cx="150" cy="126" rx="9" ry="${n1(1 + 2.4 * s)}"/><ellipse cx="110" cy="102" rx="8" ry="${n1(1 + 2.4 * s)}"/><ellipse cx="170" cy="225" rx="30" ry="${n1(1.5 + 2.5 * s)}"/><ellipse cx="44" cy="136" rx="5" ry="${n1(0.8 + 1.6 * s)}"/><ellipse cx="160" cy="116" rx="5" ry="${n1(0.8 + 1.6 * s)}"/>`);
  }
  const fl = season === 'spring' ? `<g>${[[70, 140], [104, 96], [146, 116], [92, 168], [168, 156], [50, 182], [130, 150], [120, 74], [84, 118], [150, 88], [62, 160], [186, 170], [112, 128], [138, 186]].map(([x, y], i) => BLOSSOM(x, y, i % 3 ? 3.4 : 4.2)).join('')}</g>`
    : season === 'autumn' ? `<g fill="#c94b2f">${[[60, 150], [140, 104], [100, 184]].map(([x, y]) => `<path d="M${x} ${y} q5 -7 10 0 q-5 5 -10 0z"/>`).join('')}</g>`
      : `<g fill="#ff5a5a">${[[80, 150], [132, 124], [112, 172], [160, 160], [64, 178]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5"/><circle cx="${x - 1.4}" cy="${y - 1.4}" r="1.3" fill="#fff" opacity=".6"/>`).join('')}</g>`;
  return trunk + `<g class="${windy ? 'ss-windy' : 'yd-leaves'}"><circle cx="108" cy="128" r="58" fill="${L[1]}"/><circle cx="58" cy="164" r="40" fill="${L[0]}"/><circle cx="164" cy="150" r="42" fill="${L[2]}"/>
    <circle cx="112" cy="84" r="40" fill="${L[0]}"/><circle cx="80" cy="110" r="30" fill="${L[2]}"/><circle cx="140" cy="182" r="26" fill="${L[1]}"/>
    <path d="M60 190 Q108 214 170 186" stroke="#000" stroke-width="10" fill="none" opacity=".05" stroke-linecap="round"/>
    <path d="M70 96 Q90 70 116 66M153 122q18 5 25 19" stroke="#fff" stroke-width="5" fill="none" opacity=".27" stroke-linecap="round"/>${fl}
    ${cap(`<ellipse cx="112" cy="48" rx="30" ry="${n1(3 + 5 * snow)}"/><ellipse cx="58" cy="127" rx="24" ry="${n1(2 + 4 * snow)}"/><ellipse cx="164" cy="111" rx="26" ry="${n1(2 + 4 * snow)}"/>`)}</g>`;
}
function yardHouse(night, lampOn, env, smoky) {
  const snow = env.snow || 0, win = lampOn ? '#ffe9a8' : '#bfe4ff';
  return `<rect x="26" y="104" width="13" height="28" fill="#c96a50"/><rect x="24" y="100" width="17" height="6" rx="2" fill="#a8574a"/>${smoky ? smoke(32, 94, 5) : ''}
    <rect x="-20" y="148" width="86" height="296" fill="#ffe0cc"/><rect x="-20" y="148" width="86" height="296" fill="url(#ssHouseShade)"/>
    <path d="M66 148 V444" stroke="#f0c4a8" stroke-width="4"/>
    <path d="M-20 152 L70 152 L70 136 L-20 120Z" fill="#e07a5f"/><path d="M-20 136 L70 146" stroke="#c96a50" stroke-width="2"/><path d="M-20 152H70" stroke="#c96a50" stroke-width="3" opacity=".5"/>
    <path d="M-9 127l6 17M13 131l5 16M36 135l4 14M58 139l2 9" stroke="#f8b18d" stroke-width="2" opacity=".7"/>
    ${snow > 0.05 ? `<path d="M-20 ${n1(120 - 5 * snow)} L70 ${n1(136 - 5 * snow)} L70 139 L-20 123Z" fill="#fff"/>${snow > 0.4 && env.temp !== null && env.temp <= 1 ? '<path d="M8 152l2 6l2 -6M30 152l2 8l2 -8M52 152l2 5l2 -5" fill="#e8f6ff"/>' : ''}` : ''}
    <rect x="14" y="196" width="40" height="52" rx="6" fill="${win}" stroke="#fff" stroke-width="5"/><path d="M34 196 V248 M14 222 H54" stroke="#fff" stroke-width="3"/>
    ${night ? '' : '<path d="M20 200l10 0l-12 18v-10z" fill="#fff" opacity=".35"/>'}
    <rect x="10" y="246" width="48" height="7" rx="3" fill="#fff"/>${snow > 0.15 ? `<rect x="11" y="${n1(244 - 2 * snow)}" width="46" height="${n1(2 + 2 * snow)}" rx="1.5" fill="#fff"/>` : ''}
    <path d="M18 250h32l-3 15H21Z" fill="#c97763" stroke="#9f6259" stroke-width="1.5"/><path d="M22 254h24" stroke="#f4ab8d" stroke-width="1.2"/>
    ${snow > 0.4 ? '<path d="M18 252q16 -5 32 0" stroke="#fff" stroke-width="3" fill="none"/>' : '<path d="M25 250q-6 -8 -2 -12q7 1 5 12M31 250q-2 -10 3 -14q6 5 1 14M39 250q-2 -9 5 -11q3 7 -2 11" fill="#6b9c68"/><circle cx="28" cy="244" r="3" fill="#f2a4b4"/><circle cx="38" cy="242" r="3" fill="#ffd394"/>'}
    <path d="M16 436 V352 Q16 326 38 326 Q60 326 60 352 V436Z" fill="#c98a5a" stroke="#a8744a" stroke-width="3"/>
    <path d="M26 360 Q26 338 38 338 Q50 338 50 360Z" fill="${win}" opacity=".9"/><circle cx="52" cy="392" r="3.4" fill="#ffc23d"/>
    <path d="M38 385c-8 -8 -13 2 0 11c13 -9 8 -19 0 -11z" fill="#e7ae9f" opacity=".75"/>
    <rect x="6" y="434" width="64" height="9" rx="4" fill="#e3dad0"/><rect x="-20" y="443" width="92" height="5" fill="#000" opacity=".06"/>
    ${night ? '<ellipse cx="40" cy="452" rx="58" ry="9" fill="#ffd68a" opacity=".2"/>' : ''}
    ${glow(66, 322, 46, lampOn)}<rect x="62" y="306" width="9" height="14" rx="3" fill="${lampOn ? '#ffe08a' : '#fff6d6'}" stroke="#a8744a" stroke-width="2"/>`;
}
function yardFence(snow, night) {
  let pick = '', tops = '';
  for (let x = 56; x < 392; x += 26) {
    pick += `M${x} 434 V358 L${x + 9} 346 L${x + 18} 358 V434Z`;
    if (snow > 0.05) tops += `<ellipse cx="${x + 9}" cy="${n1(350 - snow)}" rx="${n1(5 + 3 * snow)}" ry="${n1(1.5 + 2 * snow)}"/>`;
  }
  const col = night ? '#e8e0f0' : '#fff6e6';
  const rail = (y) => `<rect x="56" y="${n1(y - 1 - 2.5 * snow)}" width="340" height="${n1(1.5 + 2.5 * snow)}" rx="1"/>`;
  return `<rect x="56" y="368" width="340" height="8" rx="3" fill="#f0dcc0"/><rect x="56" y="404" width="340" height="8" rx="3" fill="#f0dcc0"/>
    <path d="${pick}" fill="${col}" stroke="#e2c9a0" stroke-width="2" stroke-linejoin="round"/>
    ${snow > 0.05 ? `<g fill="#fff">${tops}${rail(368)}${rail(404)}</g>` : ''}`;
}
function leafPile(x, y, s) {
  const C = ['#e0832f', '#c94b2f', '#f0a030', '#d9772a', '#b04a2a'];
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="2" rx="23" ry="4.5" fill="#000" opacity=".1"/><path d="M-21 2Q-12 -13 0 -13Q12 -13 21 2Z" fill="#c96a2a"/>`
    + [[-14, -2, 20], [-6, -8, 80], [4, -10, 140], [12, -3, 200], [-1, -4, 260], [0, -14, 100]].map(([dx, dy, r], i) => `<path transform="translate(${dx} ${dy}) rotate(${r})" d="M-5 0q5 -6 10 0q-5 5 -10 0z" fill="${C[i % 5]}"/>`).join('') + '</g>';
}
function yardLawn(season, env, ph, sky) {
  const snow = env.snow || 0, wk = env.wk;
  const [g1, g2] = GRASS[season];
  let tufts = '';
  const T = [[90, 456], [150, 500], [214, 462], [250, 540], [330, 452], [370, 510], [40, 520], [190, 548], [300, 548], [64, 480]];
  for (const [x, y] of T) tufts += `M${x - 4} ${y} l2 -7 l2 7 l2 -9 l2 9`;
  let deco = '';
  if (season === 'spring') deco = `<g>${[[70, 500, '#ff8fa8'], [104, 466, '#ffc23d'], [232, 520, '#fff'], [354, 470, '#b48ae6'], [42, 458, '#fff'], [206, 548, '#ff8fa8'], [372, 540, '#ffc23d'], [160, 470, '#fff'], [300, 530, '#ff8fa8']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${c}"/><circle cx="${x}" cy="${y}" r="1.4" fill="#ffc23d"/>`).join('')}`
    + `<g fill="#ffd0dc">${[[120, 452], [180, 490], [250, 470], [86, 530], [330, 500]].map(([x, y], i) => `<path transform="translate(${x} ${y}) rotate(${i * 40})" d="${PETAL_D}"/>`).join('')}</g></g>`;
  else if (season === 'summer') deco = `<g>${[[60, 506], [236, 524], [366, 474], [200, 470], [150, 540]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.8" fill="#fff"/><circle cx="${x}" cy="${y}" r="1.6" fill="#ffc23d"/>`).join('')}</g>`;
  else if (season === 'autumn') deco = `<g>${[[60, 500, '#e0832f'], [200, 470, '#c94b2f'], [244, 540, '#f0a030'], [360, 520, '#e0832f'], [96, 548, '#c94b2f'], [330, 460, '#f0a030'], [170, 520, '#d9772a'], [282, 452, '#e0832f']].map(([x, y, c], i) => `<path transform="rotate(${i * 50} ${x} ${y})" d="M${x - 6} ${y} q6 -8 12 0 q-6 6 -12 0z" fill="${c}"/>`).join('')}</g>`
    + leafPile(34, 540, 1) + leafPile(372, 470, 0.85);
  else if (!(snow > 0.05)) deco = `<g fill="#fff" opacity=".7">${[[80, 470], [160, 520], [262, 470], [340, 540], [40, 500]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>`;
  let over = '';
  // brina sull'erba nelle mattine fredde
  if (!(snow > 0.05) && env.frost > 0.4 && ph.kind !== 'day') over += `<rect y="428" width="390" height="132" fill="#eef6ff" opacity="${n2(0.12 + 0.15 * env.frost)}"/>`;
  // la neve per terra: copre piano il prato, con i mucchietti lungo la staccionata e contro la casa
  if (snow > 0.05) {
    const op = n2(0.3 + 0.65 * Math.min(1, snow));
    over += `<rect y="428" width="390" height="132" fill="#f6f9fc" opacity="${op}"/><path d="M0 446Q40 430 80 438Q140 428 200 436Q270 426 330 436Q362 430 390 438V428H0Z" fill="#fff" opacity="${op}"/>`
      + `<g fill="#fff" opacity="${op}"><ellipse cx="70" cy="540" rx="${n1(20 + 24 * snow)}" ry="${n1(4 + 5 * snow)}"/><ellipse cx="350" cy="532" rx="${n1(22 + 26 * snow)}" ry="${n1(4 + 5 * snow)}"/><ellipse cx="200" cy="556" rx="60" ry="${n1(3 + 4 * snow)}"/></g>`
      + (snow < 0.6 ? `<path d="${tufts}" stroke="${g2}" stroke-width="2" fill="none" opacity="${n2(0.9 - snow)}"/>` : '')
      + `<g fill="#cfe0f0" opacity=".5">${[[120, 470], [244, 500], [320, 474], [60, 500]].map(([x, y]) => `<path d="M${x} ${y}l3 -1l3 1"/>`).join('')}</g>`;
  }
  // le pozzanghere: riflettono il cielo, coi cerchi quando piove; d'inverno col ghiaccio
  if (env.puddles > 0.05) {
    const raining = wetK(wk);
    const water = env.ice ? '#dcefff' : mixC('#8fb8dc', sky[1], 0.35);
    over += YARD_PUDDLES.slice(0, env.puddles > 0.6 ? 4 : env.puddles > 0.3 ? 3 : 2).map(([x, y, r], i) => {
      const k = 0.45 + 0.55 * env.puddles, rx = n1(r * k), ry = n1(r * k * 0.26);
      return `<ellipse cx="${x}" cy="${y + 1}" rx="${n1(rx + 2.5)}" ry="${n1(ry + 1.6)}" fill="#5a6e48" opacity=".22"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${water}" opacity=".9"/>`
        + `<ellipse cx="${n1(x - rx * 0.3)}" cy="${n1(y - ry * 0.35)}" rx="${n1(rx * 0.36)}" ry="${n1(ry * 0.32)}" fill="#fff" opacity=".45"/>`
        + (env.ice ? `<path d="M${n1(x - rx * 0.5)} ${y}l${n1(rx * 0.3)} -2l${n1(rx * 0.25)} 3l${n1(rx * 0.3)} -2" stroke="#fff" stroke-width="1" fill="none"/>` : '')
        + (raining && !env.ice && i < 3 ? `<ellipse class="ss-ripple" style="animation-delay:-${n1(i * 0.55)}s" cx="${x + 4}" cy="${y}" rx="${n1(rx * 0.5)}" ry="${n1(ry * 0.5)}" fill="none" stroke="#fff" stroke-width="1.1"/>` : '');
    }).join('');
  }
  return `<rect y="428" width="390" height="132" fill="${g1}"/><path d="M0 470 Q100 456 200 476 T390 470 V560 H0Z" fill="${g2}" opacity=".55"/>
    <rect y="428" width="390" height="132" fill="url(#ssLawnShade)"/>
    <path d="${tufts}" stroke="${g2}" stroke-width="2" fill="none" stroke-linejoin="round" opacity=".9"/>
    <g fill="#000" opacity=".06"><ellipse cx="75" cy="455" rx="16" ry="4"/><ellipse cx="93" cy="477" rx="14" ry="3.6"/><ellipse cx="81" cy="501" rx="15" ry="4"/></g>
    <g fill="#e8e0d5"><ellipse cx="74" cy="452" rx="16" ry="5"/><ellipse cx="92" cy="474" rx="14" ry="4.5"/><ellipse cx="80" cy="498" rx="15" ry="5"/></g>
    ${deco}${over}`;
}
// La piscinetta (centrata sulla sua ancora). state: 'open' | 'covered' | 'frozen'. snow: la neve che c'è sopra (0..1).
export function poolMarkup(state = 'open', season = 'summer', wk = null, snow = wk === 'snow' ? 0.6 : 0) {
  let inside;
  if (state === 'open') {
    inside = `<ellipse cy="1" rx="52" ry="15" fill="#8fd3ff"/><ellipse cy="4" rx="44" ry="10" fill="#6fc0f2" opacity=".6"/>
      <g class="yd-wave" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"><path d="M-30 -2 q6 -3 12 0"/><path d="M8 4 q6 -3 12 0"/><path d="M-6 -7 q5 -2 10 0"/></g>`;
  } else if (state === 'frozen') {
    inside = `<ellipse cy="1" rx="52" ry="15" fill="#e4f4ff"/><ellipse cx="-12" cy="-2" rx="26" ry="6" fill="#fff" opacity=".7"/>
      <path d="M-30 4 l10 -4 6 5 9 -6 M14 -6 l8 6 10 -2" stroke="#a9cfe6" stroke-width="1.6" fill="none"/>`;
  } else {
    inside = `<ellipse cy="-1" rx="56" ry="17" fill="#7fb0e8"/><path d="M-50 -1 Q0 -24 50 -1" stroke="#a9cbf2" stroke-width="3" fill="none"/>
      <g stroke="#5a86c8" stroke-width="2" stroke-dasharray="3 5" fill="none"><ellipse cy="-1" rx="50" ry="13"/></g>
      ${season === 'autumn' ? `<g><path d="M-18 -6 q5 -7 10 0 q-5 5 -10 0z" fill="#e0832f"/><path d="M14 2 q5 -7 10 0 q-5 5 -10 0z" fill="#c94b2f"/></g>` : ''}`;
  }
  const cap = state !== 'open' && snow > 0.05 ? `<ellipse cx="4" cy="-2" rx="${n1(20 + 30 * Math.min(1, snow))}" ry="${n1(5 + 8 * Math.min(1, snow))}" fill="#fff"/><ellipse cx="-50" cy="-4" rx="10" ry="${n1(2 + 2 * snow)}" fill="#fff"/><ellipse cx="54" cy="-6" rx="9" ry="${n1(2 + 2 * snow)}" fill="#fff"/>` : '';
  return `<ellipse cy="19" rx="74" ry="11" fill="#000" opacity=".06"/><ellipse cy="18" rx="64" ry="8" fill="#000" opacity=".1"/>
    <ellipse cy="8" rx="66" ry="22" fill="#e86f8f"/><ellipse rx="66" ry="22" fill="#ff8fa8"/>
    <g fill="#fff" opacity=".9"><path d="M-62 -6 q4 -6 10 -9 l3 4 q-6 3 -9 8z"/><path d="M-8 -21 h16 v5 h-16z"/><path d="M50 -15 q6 3 10 9 l-4 3 q-3 -5 -9 -8z"/><path d="M-30 18 l-2 -5 q8 3 16 3 v5 q-8 0 -14 -3z"/><path d="M28 18 q6 -2 12 -5 l2 5 q-6 3 -13 5z"/></g>
    ${inside}${cap}`;
}
// Il davanti della piscinetta, sopra il cucciolo quando è in acqua (stesse coordinate di poolMarkup).
export function poolFrontMarkup() {
  return `<path d="M-52 1 Q-52 16 0 16 Q52 16 52 1 Q26 -3 0 -3 Q-26 -3 -52 1Z" fill="#8fd3ff" opacity=".78"/>
    <path d="M-66 0 Q-66 30 0 30 Q66 30 66 0 L52 2 Q52 17 0 17 Q-52 17 -52 2Z" fill="#ff8fa8"/>
    <g class="yd-wave" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"><path d="M-26 6 q6 -3 12 0"/><path d="M14 8 q6 -3 12 0"/></g>`;
}
// La sabbiera (centrata sulla sua ancora) e il suo bordo davanti. snow: la neve sopra (0..1).
export function sandMarkup(wk = null, snow = wk === 'snow' ? 0.6 : 0) {
  const white = snow > 0.3;
  const sand = white ? '#f4f8fb' : snow > 0.05 ? '#f6ecd2' : '#f3d89a';
  return `<ellipse cy="27" rx="78" ry="9" fill="#000" opacity=".06"/><ellipse cy="26" rx="70" ry="7" fill="#000" opacity=".1"/>
    <path d="M-54 -22 H54 L62 14 H-62Z" fill="#b0734a"/>
    <path d="M-50 -18 H50 L58 12 H-58Z" fill="${sand}"/>
    <path d="M-24 2 Q-8 -14 10 2Z" fill="${white ? '#fff' : '#e8c47c'}"/>
    ${white ? '' : '<g fill="#d9b06a" opacity=".7"><circle cx="-36" cy="-6" r="1.6"/><circle cx="30" cy="4" r="1.6"/><circle cx="20" cy="-10" r="1.4"/><circle cx="-12" cy="8" r="1.4"/></g>'}
    <path d="M-58 -26 H58 L56 -18 H-56Z" fill="${snow > 0.05 ? '#fff' : '#d9a066'}"/>
    <g transform="translate(34 -6)"><path d="M-8 -10 h16 l-3 14 h-10z" fill="#3d7bff"/><path d="M-8 -10 q8 -8 16 0" stroke="#3d7bff" stroke-width="2" fill="none"/><rect x="-9" y="-12" width="18" height="4" rx="2" fill="#6b9bff"/></g>
    <g transform="translate(-40 -2) rotate(-30)"><rect x="-1.5" y="-16" width="3" height="14" rx="1.5" fill="#ffc23d"/><path d="M-6 -2 h12 l-2 9 h-8z" fill="#ff5a5a"/></g>
    ${sandFrontMarkup()}`;
}
export function sandFrontMarkup() {
  return `<path d="M-64 12 H64 L66 24 H-66Z" fill="#c98a5a"/><path d="M-64 12 H64 L65 16 H-65Z" fill="#e2b07a"/>`;
}
const YARD_DEFS = `<linearGradient id="ssLawnShade" x1="0" y1="428" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity=".09"/><stop offset=".12" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>`
  + `<linearGradient id="ssHouseShade" x1="-20" y1="0" x2="66" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${INK}" stop-opacity=".1"/><stop offset=".6" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".06"/></linearGradient>` + FOG_DEF;
export function yardMarkup(now, opt = {}) {
  const se = skyEnv(now, opt);
  const { tz, ph, env, season } = se;
  const sky = [se.s1, se.s3, se.s2], wk = env.wk, night = ph.kind === 'night', snow = env.snow || 0, wet = wetK(wk);
  const lampOn = night || ph.kind === 'dusk';
  const covered = coveredBy(env);
  const skyId = 'ydSky-' + idOf(sky.join(''));
  let back = '', stars = '';
  if (night) {
    if (!covered || wk === 'cloudy') stars = starsSvg(YD_STARS, wk === 'cloudy');
    if (!covered) stars += moonSvg(300, 86, 18, now, sky[0]);
  } else if (!covered && sunUp(ph)) {
    const k = sunK(ph), sx = n1(96 + k * 270), sy = n1(238 - Math.sin(k * Math.PI) * 178);
    back += (season === 'summer' && !lowSun(ph) && wk !== 'cloudy' ? `<g fill="#fff6c0" opacity=".16">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="translate(${sx} ${sy}) rotate(${a})" d="M-5 -34L0 -70L5 -34Z"/>`).join('')}</g>` : '')
      + sunSvg(sx, sy, 22, ph, season === 'summer');
  }
  if (env.rainbow > 0) back += rainbowSvg(250, 400, 250, 9, 0.5 * env.rainbow);
  const cloudy = wk && wk !== 'clear';
  back += night ? cloudsSvg(cloudy ? 3 : 1, cloudTint(ph, env, sky), 0.6) : cloudsSvg(wk === 'fog' ? 1 : cloudy ? 4 : 2, cloudTint(ph, env, sky), cloudy ? 0.95 : 0.85);
  const [h0, h1, h2] = YHILL[season].map(c => tone(c, ph, snow));
  const L = LEAVES[season];
  const leafC = L && L.map(c => tone(c, ph));
  const capC = (list) => (snow > 0.05 ? `<g fill="${tone('#ffffff', ph)}" opacity="${n2(0.5 + 0.5 * snow)}">${list}</g>` : '');
  const bushes = L ? `<g>${[[70, 352, 26], [120, 344, 30], [176, 350, 26], [236, 342, 32], [296, 350, 28], [352, 344, 30], [392, 352, 24]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${leafC[i % 3]}"/>`).join('')}</g>`
      + capC([[120, 344, 30], [236, 342, 32], [352, 344, 30]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y - r + 4}" rx="${r * 0.7}" ry="${n1(2 + 3 * snow)}"/>`).join(''))
    : `<g fill="${tone('#7f9f88', ph)}">${[[90, 356, 24], [180, 352, 26], [270, 354, 24], [356, 350, 26]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.7}"/>`).join('')}</g>`
      + capC([[90, 356, 24], [180, 352, 26], [270, 354, 24], [356, 350, 26]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${n1(y - r * 0.5)}" rx="${n1(r * 0.8)}" ry="${n1(2 + 5 * snow)}"/>`).join(''));
  const bark = tone('#9a6a45', ph);
  const far = `<g>${[[250, 300], [330, 292]].map(([x, y]) => `<rect x="${x - 4}" y="${y}" width="8" height="40" fill="${bark}"/>${L ? `<circle cx="${x}" cy="${y - 8}" r="26" fill="${leafC[1]}"/><circle cx="${x - 12}" cy="${y + 4}" r="16" fill="${leafC[0]}"/>` : `<path d="M${x} ${y + 6} l-14 -22 M${x} ${y + 2} l12 -24" stroke="${bark}" stroke-width="3" fill="none"/>`}`).join('')}</g>`
    + `<g opacity=".75"><path d="M277 320v-24h25v24" fill="${tone('#f6dec2', ph)}"/><path d="M273 298l17 -13l16 13z" fill="${tone('#d88773', ph)}"/><rect x="284" y="302" width="7" height="8" rx="1" fill="${night ? '#ffe4a3' : '#cce1e3'}"/><path d="M275 320h29" stroke="${tone('#b99383', ph)}" stroke-width="2"/></g>`
    + capC(L ? `<ellipse cx="250" cy="270" rx="18" ry="${n1(2 + 3 * snow)}"/><ellipse cx="330" cy="262" rx="18" ry="${n1(2 + 3 * snow)}"/>` : '');
  // la vita della stagione: farfalle e petali di giorno in primavera, lucciole la sera d'estate, foglie d'autunno
  let life = '';
  const calm = !wet && wk !== 'fog' && !env.snowing;
  if (calm && (season === 'spring' || season === 'summer') && ph.kind === 'day') life += butterfly(228, 398, season === 'spring' ? '#ff9ec0' : '#8fd0ff', '#fff', 0) + butterfly(140, 380, season === 'spring' ? '#ffd34d' : '#ffb347', '#fff6d6', 7);
  if (calm && season === 'spring') life += [[64, 196, 11, 0], [134, 206, 13, 4], [172, 176, 12, 8]].map(([x, y, d, dl]) => leafFall(x, y, '#ffd0dc', d, dl, 'ss-leaf', PETAL_D)).join('');
  if (season === 'autumn' && !env.snowing) life += [[40, 150, '#e0832f', 9, 0], [120, 130, '#c94b2f', 10, 3], [180, 160, '#f0a030', 8.5, 6], [90, 200, '#d9772a', 11, 1.5], [260, 90, '#e0832f', 9.5, 4.5], [330, 120, '#c94b2f', 10.5, 7.5], [220, 60, '#f0a030', 12, 2.5]]
    .slice(0, 2 + Math.round((env.wind || 0) * 4)).map(([x, y, c, d, dl]) => leafFall(x, y, c, d, dl)).join('');
  if (calm && season === 'summer' && (night || ph.kind === 'dusk')) life += fireflies([[70, 400], [120, 360], [200, 384], [262, 410], [330, 372], [362, 424], [160, 306], [40, 330]]);
  // il tempo, davanti a tutto
  let fx = '';
  if (wet) {
    fx = layer('ss-rainY2', dropsPath(-84, 0, 558, 560, 46, 1, (x, y) => `M${x} ${y}l-1.5 10`), 84, 560, ' stroke="#eaf2ff" stroke-width="1.2" stroke-linecap="round" opacity=".45"')
      + layer('ss-rainY', dropsPath(-84, 0, 558, 560, wk === 'storm' ? 44 : 32, 6, (x, y) => `M${x} ${y}l-2.1 14`), 84, 560, ' stroke="#f2f7ff" stroke-width="1.8" stroke-linecap="round" opacity=".72"');
    fx = `<rect width="390" height="560" fill="#1d2236" opacity="${wk === 'storm' ? 0.24 : 0.09}"/>` + fx;
    if (wk === 'storm') fx += BOLT(268, 30, 1.6) + `<rect class="ss-flash" width="390" height="560" fill="#fff"/>`;
  } else if (wk === 'snow') {
    fx = `<g class="ss-sway" style="animation-duration:5.2s">${layer('ss-snowY2', dropsPath(-8, 0, 406, 560, 40, 2, (x, y) => `M${x} ${y}h0`), 0, 560, ' stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"')}</g>`
      + `<g class="ss-sway">${layer('ss-snowY', dropsPath(-8, 0, 406, 560, 26, 9, (x, y) => `M${x} ${y}h0`), 0, 560, ' stroke="#fff" stroke-width="3.8" stroke-linecap="round"')}</g>`;
  } else if (wk === 'fog') fx = `<g opacity="${night ? 0.5 : 1}"><rect width="390" height="560" fill="${night ? '#a9a6c8' : '#fff'}" opacity=".22"/>${fogBand(250, 130, 0.85, 20, 2) + fogBand(372, 120, 0.75, 26, 11) + fogBand(150, 90, 0.5, 30, 6)}</g>`;
  const out = opt.out || { items: [] };
  const ctx = { lampOn, now, tz, season, pool: opt.pool || 'open', yard: true };
  const Ly = layers((out.items || []).filter(it => it.uid !== opt.hide));
  const nudge = opt.nudge || {};
  // sul prato: oggetti, piscinetta e sabbiera, dal fondo verso chi guarda
  const ground = Ly.floor.map(it => [it.y, placedMarkup(it, ctx, nudge[it.uid] || 0)])
    .concat([[YARD_POOL.y, `<g transform="translate(${YARD_POOL.x} ${YARD_POOL.y})">${poolMarkup(ctx.pool, season, wk, snow)}</g>`],
      [YARD_SAND.y, `<g transform="translate(${YARD_SAND.x} ${YARD_SAND.y})">${sandMarkup(wk, snow)}</g>`]])
    .sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
  // di notte l'ombra della sera (luna e stelle sopra); al tramonto e all'alba una luce calda
  const golden = !night && !covered && (ph.v > -1.6 && ph.v < 0.4 || ph.u > -0.4 && ph.u < 1);
  const shade = night ? `<rect width="390" height="560" fill="#120d38" opacity=".4"/>`
    : (ph.kind === 'dusk' ? `<rect width="390" height="560" fill="#5a2f6a" opacity=".13"/><rect y="300" width="390" height="260" fill="#5a2f5a" opacity=".1"/>` : '') + (golden ? `<rect width="390" height="560" fill="#ffc27a" opacity=".08"/>` : '');
  const lights = lampOn ? (out.items || []).filter(it => it.uid !== opt.hide && HOME_ITEMS[it.id] && HOME_ITEMS[it.id].light)
    .map(it => { const [dx, dy, r] = HOME_ITEMS[it.id].light; return `<circle cx="${it.x + (nudge[it.uid] || 0) + dx}" cy="${it.y + dy}" r="${r}" fill="url(#lampG)" class="lamp"/>`; }).join('') : '';
  const smoky = season === 'winter' || (env.temp !== null && env.temp < 8);
  return `<defs>
      <linearGradient id="${skyId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
      <radialGradient id="lampG"><stop offset="0" stop-color="#ffd68a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd68a" stop-opacity="0"/></radialGradient>
      ${YARD_DEFS}
    </defs>
    <rect width="390" height="440" fill="url(#${skyId})"/>${back}
    <path d="M0 296Q70 266 150 290Q240 260 320 286Q360 276 390 282V440H0Z" fill="${mixC(h0, sky[2], night ? 0 : 0.35)}"/>
    <path d="M0 330 Q90 282 190 316 Q290 280 390 310 V440 H0Z" fill="${h1}"/><path d="M0 360 Q120 330 230 352 Q320 336 390 350 V440 H0Z" fill="${h2}"/>
    ${far}${bushes}
    ${yardFence(snow, night)}
    ${Ly.wall.map(it => placedMarkup(it, ctx, nudge[it.uid] || 0)).join('')}
    ${yardLawn(season, env, ph, sky)}
    ${yardHouse(night, lampOn, env, smoky)}
    ${yardTree(season, env, (env.wind || 0) >= 0.7)}
    ${ground}${life}${shade}${stars}${lights}${fx}`;
}
// Lo strato davanti al cucciolo, in cortile (js/ui/seasons.js lo mette in G.fx): poche gocce, fiocchi o foglie vicine.
export function yardFrontMarkup(env) {
  if (!env) return '';
  if (wetK(env.wk)) return layer('ss-rainF', dropsPath(-84, 0, 558, 560, 14, 3, (x, y) => `M${x} ${y}l-3 20`), 84, 560, ' stroke="#f2f7ff" stroke-width="2.4" stroke-linecap="round" opacity=".7"');
  if (env.wk === 'snow') return `<g class="ss-sway" style="animation-duration:4.4s">${layer('ss-snowF', dropsPath(-8, 0, 406, 560, 12, 5, (x, y) => `M${x} ${y}h0`), 0, 560, ' stroke="#fff" stroke-width="5.4" stroke-linecap="round" opacity=".95"')}</g>`;
  if (env.season === 'autumn' && env.wind >= 0.7 && !env.snowing) return [[300, 220, '#e0832f', 8, 1], [60, 260, '#c94b2f', 9.5, 5]].map(([x, y, c, d, dl]) => leafFall(x, y, c, d, dl)).join('');
  return '';
}
export const yardDarkMarkup = `<rect width="390" height="560" fill="#120a24" opacity=".45"/>`;

// ---------- carta da parati e pavimenti ----------

const WALL_STYLE = {
  rosa: { bg: '#ffe3e8', low: '#ffc7d4', rail: '#ffb3c5' },
  menta: { bg: '#e6f8f0', low: '#c3ecdb', rail: '#9fdcc2' },
  cielo: { bg: '#e4f2ff', low: '#c6e1fb', rail: '#a8cff7' },
  lilla: { bg: '#f2e9ff', low: '#ddcbf7', rail: '#c7aef0' },
  limone: { bg: '#fff7da', low: '#ffe596', rail: '#ffd34d' },
};
const grid = (dx, dy, f, x0 = 0, y0 = 0, x1 = 390, y1 = 300) => {
  let o = '';
  for (let j = 0, y = y0; y < y1; j++, y += dy) for (let x = x0 + (j % 2 ? dx / 2 : 0); x < x1 + dx; x += dx) o += f(x, y, j);
  return o;
};
const star4 = (x, y, r) => `<path d="M${x} ${y - r} Q${x + r * .25} ${y - r * .25} ${x + r} ${y} Q${x + r * .25} ${y + r * .25} ${x} ${y + r} Q${x - r * .25} ${y + r * .25} ${x - r} ${y} Q${x - r * .25} ${y - r * .25} ${x} ${y - r}Z"/>`;

export function wallMarkup(id) {
  const w = WALL_STYLE[id] || WALL_STYLE.rosa;
  let pat = '';
  if (id === 'menta') pat = `<g fill="#c8efde">${grid(34, 30, (x, y) => `<circle cx="${x}" cy="${y + 14}" r="5"/>`)}</g>`;
  else if (id === 'cielo') pat = `<g fill="#fff" opacity=".85">${grid(88, 70, (x, y) => `<ellipse cx="${x}" cy="${y + 34}" rx="14" ry="6"/><ellipse cx="${x + 8}" cy="${y + 30}" rx="9" ry="6"/>`)}</g>`;
  else if (id === 'lilla') pat = `<g fill="#dccbff">${grid(44, 40, (x, y, j) => star4(x, y + 20, j % 2 ? 5 : 7))}</g>`;
  else if (id === 'limone') pat = `<g fill="#ffe9a6" opacity=".7">${Array.from({ length: 13 }, (_, i) => `<rect x="${i * 32}" y="0" width="16" height="300"/>`).join('')}${Array.from({ length: 10 }, (_, i) => `<rect x="0" y="${i * 32}" width="390" height="16"/>`).join('')}</g>`;
  else pat = `<g opacity=".45" fill="#fff5ef">${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 46 + 8}" width="20" height="300"/>`).join('')}</g>`;
  return `<rect width="390" height="560" fill="${w.bg}"/>${pat}
    <rect y="300" width="390" height="130" fill="${w.low}"/>
    <g fill="none" stroke="#fffaf4" stroke-width="1.7" opacity=".35">${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 42 + 7} 310v112"/>`).join('')}</g>
    <g fill="none" stroke="#fffaf4" stroke-width="1.7" opacity=".24">${[14, 108, 202, 296].map(x => `<rect x="${x}" y="319" width="78" height="91" rx="8"/>`).join('')}</g>
    <path d="M0 416H390" stroke="${INK}" stroke-width="2" opacity=".08"/>
    <rect y="294" width="390" height="9" fill="${w.rail}"/><rect y="294" width="390" height="2" fill="#fff" opacity=".62"/><rect y="303" width="390" height="7" fill="${INK}" opacity=".06"/>`;
}

export function floorMarkup(id) {
  if (id === 'scacchi') {
    let t = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) if ((r + c) % 2) t += `<rect x="${c * 30}" y="${430 + r * 26}" width="30" height="26"/>`;
    return `<rect y="430" width="390" height="130" fill="#fff6f8"/><g fill="#ffc7d4">${t}</g><rect y="428" width="390" height="5" fill="#ff9fb6"/>`;
  }
  if (id === 'moquette') {
    const dots = grid(26, 18, (x, y, j) => `<circle cx="${x + (j % 3) * 3}" cy="${y + 8}" r="${1.4 + (j % 2) * .6}"/>`, 0, 436, 390, 560);
    return `<rect y="430" width="390" height="130" fill="#afcdfb"/><g fill="#93b6f0" opacity=".9">${dots}</g><rect y="428" width="390" height="5" fill="#8aaee8"/>`;
  }
  if (id === 'cotto') {
    let t = '';
    for (let r = 0; r < 5; r++) for (let c = -1; c < 9; c++) t += `<rect x="${c * 48 + (r % 2 ? 24 : 0) + 2}" y="${432 + r * 26}" width="44" height="22" rx="3"/>`;
    return `<rect y="430" width="390" height="130" fill="#c9764a"/><g fill="#e3925f">${t}</g><rect y="428" width="390" height="5" fill="#b0603a"/>`;
  }
  return `<rect y="430" width="390" height="130" fill="#edc7a6"/>
    <g fill="none" stroke="#d5a77e" stroke-width="1.7" opacity=".75">${[461, 497, 534].map(y => `<path d="M0 ${y} H390"/>`).join('')}
      <path d="M76 430L38 461M208 430L192 461M337 430L354 461M38 461L0 497M192 461L171 497M354 461L390 497M86 497L64 534M266 497L283 534"/></g>
    <g fill="none" stroke="#bd906f" stroke-width="1.1" opacity=".28"><path d="M21 448q11 -2 22 0M289 451q15 -3 26 0M313 518q14 -2 26 1M63 546q16 -2 31 0"/><ellipse cx="55" cy="480" rx="8" ry="2.3"/><ellipse cx="338" cy="542" rx="6" ry="2"/></g>
    <g fill="none" stroke="#fff6e8" stroke-width="1" opacity=".44">${[464, 500, 537].map(y => `<path d="M0 ${y}H390"/>`).join('')}</g>
    <rect y="426" width="390" height="7" fill="#dca987"/><path d="M0 426H390" stroke="#fff6e8" stroke-width="2" opacity=".68"/>`;
}

// ---------- i mobili (ogni disegno è centrato sulla sua ancora: piedi per il pavimento, centro per il muro) ----------

// ombra di contatto morbida: un alone largo e tenue più un nucleo più scuro sotto i piedi (tappa 26)
const SH = (rx, cy = 2) => { const ry = Math.max(3, rx / 7); return `<ellipse cx="0" cy="${cy}" rx="${Math.round(rx * 1.12)}" ry="${(ry * 1.3).toFixed(1)}" fill="#000" opacity=".06"/><ellipse cx="0" cy="${cy - .4}" rx="${Math.round(rx * .8)}" ry="${(ry * .8).toFixed(1)}" fill="#000" opacity=".11"/>`; };
const HEART = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';
const glow = (cx, cy, r, on) => (on ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#lampG)" class="lamp"/>` : '');
function curtains(main, dark, tie, extra) {
  const side = (m) => `<g transform="scale(${m} 1)">
      <path d="M-82 -76 H-36 Q-46 -20 -60 16 Q-46 38 -52 66 H-82 Z" fill="${main}"/>
      <path d="M-52 -76 Q-56 -30 -66 12" stroke="${dark}" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>
      <path d="M-70 -76 Q-72 -10 -74 60" stroke="${dark}" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>
      ${extra ? extra : ''}
      <ellipse cx="-61" cy="16" rx="10" ry="5" fill="${tie}"/><circle cx="-61" cy="16" r="3" fill="#fff" opacity=".7"/></g>`;
  return `${side(1)}${side(-1)}
    <rect x="-90" y="-82" width="180" height="7" rx="3.5" fill="#c98a5a"/><circle cx="-90" cy="-78.5" r="6" fill="#a8744a"/><circle cx="90" cy="-78.5" r="6" fill="#a8744a"/>`;
}

const ITEM_ART = {
  cuccia: () => `${SH(57, 4)}<ellipse cx="0" cy="-2" rx="57" ry="15" fill="#7248a5" stroke="#593786" stroke-width="2"/>
    <path d="M-57 -25Q-57 -42 -39 -43H39Q57 -42 57 -25V-9Q50 4 0 5Q-50 4 -57 -9Z" fill="#9364c4" stroke="#7045a2" stroke-width="2.3"/>
    <path d="M-47 -29Q-47 -38 -36 -38H36Q47 -38 47 -29" fill="none" stroke="#c2a0e3" stroke-width="3" opacity=".8"/>
    <ellipse cx="0" cy="-25" rx="45" ry="13" fill="#67429b"/><ellipse cx="0" cy="-27" rx="38" ry="8" fill="#ad80d4"/>
    <path d="M-35 -22Q0 -13 35 -22" fill="none" stroke="#d7b6e9" stroke-width="2" opacity=".6"/>
    <path d="M-49 -9Q0 3 49 -9" fill="none" stroke="#c397dc" stroke-width="2" opacity=".7"/>`,
  nuvola: () => `${SH(60, 12)}<rect x="-56" y="-14" width="112" height="26" rx="13" fill="#c9d3ff"/>
    <g fill="#eef1ff"><circle cx="-42" cy="-14" r="17"/><circle cx="-16" cy="-22" r="20"/><circle cx="14" cy="-22" r="20"/><circle cx="41" cy="-14" r="17"/></g>
    <ellipse cx="0" cy="-8" rx="50" ry="12" fill="#fff"/><ellipse cx="-34" cy="-14" rx="15" ry="7" fill="#ffd0da"/>
    <path d="M-34 -30 q8 -9 20 -7" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
    <g fill="#ffd34d"><path d="M48 -38 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/></g>`,
  cesta: () => `${SH(58, 9)}<path d="M-54 -20 Q-52 10 0 12 Q52 10 54 -20 Z" fill="#d9a066"/>
    <g stroke="#b87d44" stroke-width="2.5" fill="none" opacity=".8"><path d="M-50 -10 Q0 4 50 -10"/><path d="M-42 0 Q0 11 42 0"/></g>
    <g stroke="#b87d44" stroke-width="2" opacity=".5"><path d="M-30 -16 v24"/><path d="M-10 -16 v27"/><path d="M10 -16 v27"/><path d="M30 -16 v24"/></g>
    <ellipse cx="0" cy="-20" rx="55" ry="10" fill="#e8b67c"/><ellipse cx="0" cy="-21" rx="46" ry="7" fill="#ffb3c5"/>
    <path d="M-32 -22 h12 M-6 -22 h12 M20 -22 h12" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>`,
  baldacchino: () => `${SH(62, 9)}<rect x="-57" y="-100" width="6" height="108" rx="3" fill="#c98a5a"/><rect x="51" y="-100" width="6" height="108" rx="3" fill="#c98a5a"/>
    <path d="M-56 -100 Q-38 -60 -48 -26 Q-60 -62 -56 -100Z" fill="#ffd0da"/><path d="M56 -100 Q38 -60 48 -26 Q60 -62 56 -100Z" fill="#ffd0da"/>
    <path d="M-62 -100 Q0 -128 62 -100 Z" fill="#ff8fa8"/>
    <path d="M-62 -101 q10.3 10 20.6 0 q10.3 10 20.6 0 q10.3 10 20.6 0 q10.3 10 20.6 0 q10.3 10 20.6 0 q10.3 10 20.6 0z" fill="#ffb3c5"/>
    <circle cx="0" cy="-122" r="5" fill="#ffc23d"/>
    <rect x="-52" y="-24" width="104" height="30" rx="12" fill="#fff6e6"/><rect x="-52" y="-6" width="104" height="14" rx="6" fill="#e2b07a"/>
    <ellipse cx="0" cy="-22" rx="44" ry="9" fill="#ffe3e8"/><path transform="translate(0 -1)" d="${HEART}" fill="#ff8fa8"/>`,

  tappeto_rosa: () => `<ellipse cy="4" rx="132" ry="27" fill="#80455a" opacity=".12"/>
    <ellipse rx="130" ry="26" fill="#f28eab" stroke="#dc7295" stroke-width="2"/>
    <ellipse rx="116" ry="21" fill="none" stroke="#ffe2d6" stroke-width="2" opacity=".8"/>
    <ellipse rx="98" ry="16" fill="#f6a4b9" opacity=".7"/>
    <ellipse rx="81" ry="13" fill="none" stroke="#ffe6dc" stroke-width="1.5" opacity=".8"/>
    <g fill="#ffe8df" opacity=".68"><circle cx="-103" cy="0" r="1.5"/><circle cx="103" cy="0" r="1.5"/><circle cy="-20" r="1.3"/><circle cy="20" r="1.3"/></g>`,
  tappeto_arcobaleno: () => `<ellipse rx="110" ry="24" fill="#ff7f9e"/><ellipse rx="92" ry="20" fill="#ffc23d"/><ellipse rx="74" ry="16" fill="#8fd67a"/><ellipse rx="56" ry="12" fill="#8fd0ff"/><ellipse rx="38" ry="8" fill="#b48ae6"/><ellipse rx="20" ry="4" fill="#fff" opacity=".7"/>`,
  tappeto_stella: () => `<g transform="scale(1 .34)"><path d="M0 -100 L26 -34 L94 -30 L42 14 L58 82 L0 44 L-58 82 L-42 14 L-94 -30 L-26 -34Z" fill="#ffd34d" stroke="#ffc23d" stroke-width="10" stroke-linejoin="round"/>
    <path d="M0 -50 L12 -16 L46 -14 L20 8 L28 40 L0 22 L-28 40 L-20 8 L-46 -14 L-12 -16Z" fill="#fff1a8"/></g>`,

  lampada_stelo: (c) => `${SH(18)}<ellipse cx="0" cy="-1" rx="18" ry="5" fill="#ad7757" stroke="#8f5d47" stroke-width="1.5"/>
    <rect x="-4" y="-188" width="8" height="185" rx="3" fill="#aa7455"/><path d="M-1 -183V-10" stroke="#e9bb84" stroke-width="2" opacity=".75"/>
    <path d="M-26 -184L-17 -220Q0 -225 17 -220L26 -184Z" fill="${c.lampOn ? '#ffdb91' : '#ffe9c4'}" stroke="#b98b64" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-19 -214Q0 -218 19 -214" fill="none" stroke="#fff8dd" stroke-width="2.4" opacity=".8"/>
    <path d="M-26 -184Q0 -178 26 -184" fill="none" stroke="#ad7957" stroke-width="2"/>
    ${glow(0, -174, 110, c.lampOn)}`,
  lampada_fungo: (c) => `${SH(18)}<rect x="-6" y="-26" width="12" height="28" rx="5" fill="#fff6e6"/>
    <path d="M-23 -24 Q-23 -51 0 -51 Q23 -51 23 -24 Q0 -18 -23 -24Z" fill="${c.lampOn ? '#ff6f6f' : '#ff8a8a'}"/>
    <g fill="#fff"><circle cx="-10" cy="-36" r="3.6"/><circle cx="6" cy="-43" r="3"/><circle cx="13" cy="-31" r="2.5"/></g>${glow(0, -32, 64, c.lampOn)}`,
  luna: (c) => `${glow(-6, 0, 74, c.lampOn)}<path d="M2 -24 v-16" stroke="#c98a5a" stroke-width="2"/><circle cx="2" cy="-40" r="2.5" fill="#c98a5a"/>
    <path d="M6 -23 A24 24 0 1 0 6 23 A26 26 0 0 1 6 -23Z" fill="${c.lampOn ? '#fff1a8' : '#fff6d6'}" stroke="#ffc23d" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-19 -5 q3 3 6 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="-15" cy="4" rx="3.5" ry="2" fill="#ff8fa8"/>`,

  monstera: () => `${SH(26, 3)}<g stroke="#3f7f2e" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M0 -40 Q-14 -60 -24 -84"/><path d="M0 -40 Q16 -64 30 -86"/><path d="M0 -40 Q2 -74 8 -100"/></g>
    <path d="M-24 -84 C-44 -86 -46 -106 -30 -110 C-14 -106 -12 -90 -24 -84Z" fill="#4f9a3a"/>
    <path d="M30 -86 C50 -90 52 -108 38 -110 C22 -108 20 -94 30 -86Z" fill="#5fb84a"/>
    <path d="M8 -100 C-4 -108 0 -124 12 -122 C22 -116 20 -104 8 -100Z" fill="#7fcb5e"/>
    <path d="M-2 -46 C-26 -44 -40 -58 -36 -66 C-22 -68 -10 -60 -2 -46Z" fill="#7fcb5e"/>
    <path d="M2 -48 C22 -48 36 -60 34 -68 C20 -70 8 -62 2 -48Z" fill="#4f9a3a"/>
    <path d="M-20 -42 h40 l-5 42 h-30z" fill="#e2b07a"/><rect x="-23" y="-46" width="46" height="9" rx="4" fill="#c98a5a"/><path d="M-12 -28 h24" stroke="#fff" stroke-width="2.5" opacity=".5" stroke-linecap="round"/>`,
  cactus: () => `${SH(15)}<rect x="-7" y="-44" width="14" height="32" rx="7" fill="#5fb84a"/>
    <path d="M7 -26 h5 q4 0 4 -5 v-6" stroke="#5fb84a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M-7 -20 h-4 q-3 0 -3 -4 v-4" stroke="#5fb84a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g fill="#fff" opacity=".8"><circle cx="-2" cy="-36" r="1"/><circle cx="3" cy="-28" r="1"/><circle cx="-3" cy="-22" r="1"/></g>
    <circle cx="0" cy="-46" r="4.5" fill="#ff8fa8"/><circle cx="0" cy="-46" r="1.8" fill="#ffc23d"/>
    <path d="M-12 -14 h24 l-3 14 h-18z" fill="#ff8fa8"/><rect x="-14" y="-17" width="28" height="6" rx="3" fill="#ff6f91"/>`,
  pianta_appesa: () => `<path d="M0 -40 L-15 -11 M0 -40 L15 -11" stroke="#c98a5a" stroke-width="2"/><circle cx="0" cy="-41" r="3" fill="#c98a5a"/>
    <g stroke="#4f9a3a" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M-12 -6 q-10 18 -4 42"/><path d="M10 -6 q12 16 6 32"/><path d="M0 -4 q-2 14 2 22"/></g>
    <g fill="#7fcb5e"><ellipse cx="-19" cy="10" rx="5" ry="3" transform="rotate(-30 -19 10)"/><ellipse cx="-15" cy="24" rx="5" ry="3" transform="rotate(30 -15 24)"/><ellipse cx="-17" cy="36" rx="5" ry="3"/>
      <ellipse cx="20" cy="8" rx="5" ry="3" transform="rotate(30 20 8)"/><ellipse cx="16" cy="22" rx="5" ry="3" transform="rotate(-30 16 22)"/><ellipse cx="3" cy="16" rx="4" ry="2.6"/></g>
    <g fill="#5fb84a"><ellipse cx="-10" cy="-14" rx="8" ry="5"/><ellipse cx="8" cy="-15" rx="8" ry="5"/><ellipse cx="0" cy="-18" rx="7" ry="5"/></g>
    <path d="M-18 -12 h36 q0 18 -18 18 q-18 0 -18 -18z" fill="#fff6e6" stroke="#e2b07a" stroke-width="2"/><path d="M-8 -4 h16" stroke="#ff8fa8" stroke-width="3" stroke-linecap="round"/>`,

  quadro_cuore: () => `<rect x="-22" y="-22" width="44" height="44" rx="5" fill="#c98a5a"/><rect x="-17" y="-17" width="34" height="34" rx="2" fill="#fff6f8"/>
    <path transform="translate(0 1) scale(1.7)" d="${HEART}" fill="#ff4d7a"/><path d="M-6 -6 q2 -3 5 -2" stroke="#fff" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/>`,
  poster: () => `<rect x="-28" y="-35" width="56" height="70" rx="3" fill="#fffbe0"/>
    <g fill="none" stroke-width="5" stroke-linecap="round"><path d="M-18 8 A18 18 0 0 1 18 8" stroke="#ff6f91"/><path d="M-12 8 A12 12 0 0 1 12 8" stroke="#ffc23d"/><path d="M-6 8 A6 6 0 0 1 6 8" stroke="#8fd0ff"/></g>
    <g fill="#e2e7ff"><circle cx="-20" cy="10" r="5"/><circle cx="-14" cy="11" r="4"/><circle cx="20" cy="10" r="5"/><circle cx="14" cy="11" r="4"/></g>
    <path transform="translate(0 -18) scale(.8)" d="${HEART}" fill="#ff8fa8"/><path d="M-14 24 h28" stroke="#efdbe3" stroke-width="3" stroke-linecap="round"/>
    <rect x="-34" y="-40" width="16" height="7" rx="1" fill="#ffc23d" opacity=".75" transform="rotate(-20 -26 -36)"/><rect x="18" y="-40" width="16" height="7" rx="1" fill="#ffc23d" opacity=".75" transform="rotate(20 26 -36)"/>`,
  foto: () => `<g transform="rotate(-5)"><rect x="-22" y="-26" width="44" height="52" rx="2" fill="#fff" stroke="#efdbe3" stroke-width="2"/><rect x="-18" y="-22" width="36" height="34" fill="#bfe4ff"/>
    <path d="M-18 6 q10 -6 18 0 q10 -6 18 0 v6 h-36z" fill="#9bd38a"/>
    <ellipse cx="-7" cy="4" rx="7" ry="8" fill="#3d7bff"/><ellipse cx="7" cy="4" rx="7" ry="8" fill="#e23d78"/>
    <g fill="${INK}"><circle cx="-9" cy="2" r="1.2"/><circle cx="-5" cy="2" r="1.2"/><circle cx="5" cy="2" r="1.2"/><circle cx="9" cy="2" r="1.2"/></g>
    <path transform="translate(0 -12) scale(.7)" d="${HEART}" fill="#ff4d7a"/><circle cx="0" cy="-25" r="3" fill="#ff8fa8"/></g>`,

  mensola: () => `<g transform="translate(-291 -100)"><rect x="236" y="96" width="110" height="8" rx="4" fill="#c98a5a"/>
    <g><rect x="250" y="70" width="22" height="26" rx="4" fill="#ff8fa8"/><path d="M261 70 q-10 -16 -2 -24 q4 10 2 24 q6 -14 14 -16 q-2 10 -14 16" fill="#5fb84a"/></g>
    <rect x="292" y="62" width="40" height="34" rx="3" fill="#fff"/><rect x="297" y="67" width="30" height="24" fill="#bfe4ff"/><circle cx="312" cy="79" r="6" fill="#ffc23d"/></g>`,
  mensola_libri: () => `<path d="M-38 4 v8 h8 M38 4 v8 h-8" stroke="#a8744a" stroke-width="3" fill="none"/><rect x="-50" y="-4" width="100" height="8" rx="4" fill="#c98a5a"/>
    <rect x="-44" y="-34" width="10" height="30" rx="2" fill="#3d7bff"/><rect x="-33" y="-29" width="9" height="25" rx="2" fill="#ffc23d"/><rect x="-23" y="-36" width="11" height="32" rx="2" fill="#ff8fa8"/>
    <rect x="-8" y="-31" width="9" height="27" rx="2" fill="#5fb84a" transform="rotate(14 -4 -4)"/>
    <path d="M-42 -26 h6 M-21 -28 h7" stroke="#fff" stroke-width="2" opacity=".7"/>
    <rect x="14" y="-24" width="20" height="20" rx="6" fill="#e4f4ff" stroke="#bfe4ff" stroke-width="2"/><rect x="16" y="-28" width="16" height="5" rx="2" fill="#c98a5a"/>
    <g fill="#ffd34d"><circle cx="20" cy="-12" r="2"/><circle cx="27" cy="-16" r="1.6"/><circle cx="27" cy="-9" r="2"/></g>`,

  pouf: () => `${SH(30, 3)}<rect x="-28" y="-30" width="56" height="32" rx="14" fill="#ff8fa8"/><path d="M-28 -10 Q0 -2 28 -10" stroke="#ff6f91" stroke-width="2" fill="none" opacity=".5"/>
    <ellipse cx="0" cy="-28" rx="28" ry="9" fill="#ffb3c5"/><circle cx="0" cy="-28" r="3" fill="#ff6f91"/>
    <path d="M-17 -31 Q-8 -35 2 -35" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>`,
  poltrona: () => `${SH(44, 3)}<rect x="-34" y="-8" width="6" height="11" rx="2" fill="#a8744a"/><rect x="28" y="-8" width="6" height="11" rx="2" fill="#a8744a"/>
    <rect x="-34" y="-62" width="68" height="46" rx="20" fill="#ffc23d"/><path transform="translate(0 -44) scale(.9)" d="${HEART}" fill="#ff8fa8"/>
    <rect x="-38" y="-28" width="76" height="22" rx="10" fill="#ffd34d"/><ellipse cx="0" cy="-27" rx="26" ry="6" fill="#ffe08a"/>
    <rect x="-46" y="-42" width="17" height="36" rx="8.5" fill="#f0a92a"/><rect x="29" y="-42" width="17" height="36" rx="8.5" fill="#f0a92a"/>
    <path d="M-26 -56 q10 -4 20 -4" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`,
  cuscinone: () => `${SH(38, 3)}<path d="M-34 -2 Q-40 -22 -20 -24 Q0 -30 20 -24 Q40 -22 34 -2 Q0 6 -34 -2Z" fill="#8ee0c8"/>
    <path d="M-22 -18 Q0 -23 22 -18" stroke="#c4f2e4" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="0" cy="-11" r="3" fill="#5fc4a8"/>
    <g fill="#ffc23d"><circle cx="-36" cy="-2" r="3.5"/><circle cx="36" cy="-2" r="3.5"/><circle cx="-24" cy="-24" r="3"/><circle cx="24" cy="-24" r="3"/></g>`,

  tende_rosa: () => curtains('#ffb3c5', '#ff8fa8', '#ff6f91') + `<path d="M-90 -76 h180 v8 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0 q-11.25 11 -22.5 0z" fill="#ff8fa8"/>`,
  tende_pois: () => curtains('#ffd34d', '#f0a92a', '#ff8fa8', `<g fill="#fff" opacity=".85"><circle cx="-72" cy="-60" r="3"/><circle cx="-52" cy="-50" r="3"/><circle cx="-66" cy="-34" r="3"/><circle cx="-48" cy="-20" r="2.6"/><circle cx="-74" cy="-10" r="3"/><circle cx="-70" cy="30" r="3"/><circle cx="-58" cy="50" r="3"/><circle cx="-76" cy="56" r="2.6"/></g>`),
  tende_stelle: () => curtains('#8fb0ff', '#6b8fe8', '#ffc23d', `<g fill="#fff6a8">${star4(-70, -60, 5)}${star4(-50, -44, 4)}${star4(-68, -24, 5)}${star4(-76, 34, 4)}${star4(-60, 52, 5)}</g>`),

  cesta_giochi: () => `${SH(32, 3)}<circle cx="-12" cy="-30" r="11" fill="#ff5a7a"/><path d="M-23 -30 A11 11 0 0 0 -1 -30" fill="#fff" opacity=".9"/>
    <rect x="2" y="-40" width="14" height="14" rx="3" fill="#8fd0ff" transform="rotate(12 9 -33)"/><text x="9" y="-29" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="10" font-weight="700" fill="#fff" transform="rotate(12 9 -33)">A</text>
    <circle cx="20" cy="-36" r="5" fill="#c98a4a"/><circle cx="28" cy="-34" r="5" fill="#c98a4a"/><circle cx="24" cy="-28" r="8" fill="#c98a4a"/>
    <path d="M-30 -24 h60 l-6 26 h-48z" fill="#d9a066"/><g stroke="#b87d44" stroke-width="2" opacity=".6"><path d="M-27 -12 h54"/><path d="M-14 -22 v22 M0 -22 v24 M14 -22 v22"/></g>
    <rect x="-33" y="-28" width="66" height="8" rx="4" fill="#e8b67c"/>`,
  orsetto: () => `${SH(16)}<ellipse cx="-9" cy="-3" rx="7" ry="4.5" fill="#b87d44"/><ellipse cx="9" cy="-3" rx="7" ry="4.5" fill="#b87d44"/>
    <ellipse cx="0" cy="-15" rx="14" ry="13" fill="#c98a4a"/><ellipse cx="0" cy="-12" rx="8" ry="8" fill="#e8b67c"/>
    <circle cx="-10" cy="-44" r="5.5" fill="#c98a4a"/><circle cx="10" cy="-44" r="5.5" fill="#c98a4a"/><circle cx="-10" cy="-44" r="2.6" fill="#e8b67c"/><circle cx="10" cy="-44" r="2.6" fill="#e8b67c"/>
    <circle cx="0" cy="-35" r="12" fill="#c98a4a"/><ellipse cx="0" cy="-31" rx="5.5" ry="4" fill="#e8b67c"/><ellipse cx="0" cy="-33" rx="2" ry="1.5" fill="${INK}"/>
    <circle cx="-5" cy="-38" r="1.6" fill="${INK}"/><circle cx="5" cy="-38" r="1.6" fill="${INK}"/>
    <path d="M-7 -24 l7 3 7 -3 -2 5 -5 -2 -5 2z" fill="#ff8fa8"/>`,
  trenino: () => `${SH(28)}<path d="M-24 -10 h48" stroke="#a8744a" stroke-width="2"/>
    <rect x="-27" y="-22" width="22" height="15" rx="3" fill="#ff6f91"/><rect x="-24" y="-28" width="16" height="7" rx="2" fill="#ffc23d"/>
    <rect x="-2" y="-28" width="26" height="21" rx="4" fill="#3d7bff"/><rect x="10" y="-36" width="14" height="9" rx="2" fill="${INK}"/><rect x="13" y="-25" width="8" height="7" rx="1.5" fill="#bfe4ff"/>
    <rect x="0" y="-38" width="6" height="11" rx="2" fill="#ffc23d"/><circle cx="3" cy="-43" r="4" fill="#eef1ff"/>
    <g fill="${INK}"><circle cx="-21" cy="-5" r="4"/><circle cx="-11" cy="-5" r="4"/><circle cx="5" cy="-5" r="4"/><circle cx="18" cy="-5" r="4"/></g>
    <g fill="#fff"><circle cx="-21" cy="-5" r="1.4"/><circle cx="-11" cy="-5" r="1.4"/><circle cx="5" cy="-5" r="1.4"/><circle cx="18" cy="-5" r="1.4"/></g>`,

  bacheca: () => `<g transform="translate(-280 -155)"><rect x="236" y="122" width="88" height="66" rx="6" fill="#c98a4a"/><rect x="241" y="127" width="78" height="56" rx="3" fill="#e2b07a"/>
    <g fill="#c98a4a" opacity=".5"><circle cx="252" cy="140" r="1.4"/><circle cx="300" cy="150" r="1.4"/><circle cx="270" cy="170" r="1.4"/><circle cx="310" cy="134" r="1.4"/></g></g>`,
  lucine: (c) => {
    const cols = ['#ff8fa8', '#ffc23d', '#8fd0ff', '#5fb84a', '#b48ae6', '#ff8fa8', '#ffc23d'];
    return `<path d="M-82 -8 Q-41 22 0 -8 Q41 22 82 -8" stroke="#3a6b3a" stroke-width="2" fill="none"/>`
      + [-66, -44, -22, 0, 22, 44, 66].map((x, i) => {
        const k = x <= 0 ? (x + 82) / 82 : x / 82, y = -8 + 60 * k * (1 - k);
        return `${c.lampOn ? `<circle cx="${x}" cy="${(y + 6).toFixed(1)}" r="9" fill="${cols[i]}" opacity=".3"/>` : ''}<rect x="${x - 2}" y="${(y - 1).toFixed(1)}" width="4" height="4" fill="#3a6b3a"/><ellipse class="bulb" cx="${x}" cy="${(y + 6).toFixed(1)}" rx="3.6" ry="5" fill="${cols[i]}" style="animation-delay:${(i % 4) * 0.4}s"/>`;
      }).join('');
  },
  orologio: (c) => {
    const h = hourOf(c.now || 0, c.tz), m = Math.floor((h % 1) * 60 + 1e-6);
    const ha = ((h % 12) / 12) * 360, ma = (m / 60) * 360;
    return `<circle cx="-13" cy="-21" r="6" fill="#ffc23d"/><circle cx="13" cy="-21" r="6" fill="#ffc23d"/>
      <circle r="21" fill="#fff" stroke="#ff8fa8" stroke-width="5"/>
      <g fill="#efdbe3"><circle cx="0" cy="-14" r="2"/><circle cx="14" cy="0" r="2"/><circle cx="0" cy="14" r="2"/><circle cx="-14" cy="0" r="2"/></g>
      <path d="M0 0 V-9" stroke="${INK}" stroke-width="3" stroke-linecap="round" transform="rotate(${ha.toFixed(1)})"/>
      <path d="M0 0 V-14" stroke="${INK}" stroke-width="2" stroke-linecap="round" transform="rotate(${ma.toFixed(1)})"/>
      <circle r="2.5" fill="#ff6f91"/>`;
  },
};

// ----- solo nella Vetrina Rarità -----
Object.assign(ITEM_ART, {
  zucca: (c) => `${SH(26, 3)}${glow(0, -18, 46, c.lampOn)}<path d="M0 -36 q2 -6 7 -8" stroke="#5f8f3a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="-12" cy="-17" rx="13" ry="18" fill="#f08a24"/><ellipse cx="12" cy="-17" rx="13" ry="18" fill="#f08a24"/><ellipse cx="0" cy="-18" rx="13" ry="19" fill="#ffa13d"/>
    <path d="M-12 -22 l4 -5 4 5z M4 -22 l4 -5 4 5z" fill="${c.lampOn ? '#fff2a8' : INK}"/><path d="M-10 -11 q10 8 20 0 l-4 1 -3 -3 -3 3 -3 -3 -3 3z" fill="${c.lampOn ? '#fff2a8' : INK}"/>
    <path d="M-20 -28 q-3 8 0 18" stroke="#fff" stroke-width="2" opacity=".35" fill="none" stroke-linecap="round"/>`,
  carillon: (c) => `${SH(24, 3)}<rect x="-22" y="-16" width="44" height="18" rx="4" fill="#c98a5a"/><rect x="-22" y="-18" width="44" height="6" rx="3" fill="#e2b07a"/>
    <path d="M-16 -6 h32" stroke="#ffc23d" stroke-width="2" stroke-dasharray="2 3"/><circle cx="24" cy="-8" r="3" fill="#ffc23d"/><path d="M27 -8 h4 v-4" stroke="#ffc23d" stroke-width="2" fill="none"/>
    <ellipse cx="0" cy="-19" rx="12" ry="3" fill="#ffe1e8"/>
    <g class="hm-float"><circle cx="0" cy="-44" r="3.6" fill="#ffe3c8"/><path d="M0 -40 v10" stroke="#ff8fa8" stroke-width="3" stroke-linecap="round"/>
    <path d="M-9 -30 Q0 -36 9 -30 Q0 -26 -9 -30Z" fill="#ff8fa8"/><path d="M0 -38 l-7 -5 M0 -38 l7 -5" stroke="#ffe3c8" stroke-width="1.8" stroke-linecap="round"/><path d="M0 -29 v8" stroke="#ffe3c8" stroke-width="1.8"/></g>
    <g fill="${INK}" opacity=".55"><path d="M14 -36 v-7 l4 -1 v6" stroke="${INK}" stroke-width="1.2" fill="none"/><circle cx="13" cy="-36" r="1.6"/><circle cx="17" cy="-38" r="1.6"/></g>`,
  globo_neve: () => `${SH(24, 3)}<path d="M-20 0 L-16 -12 H16 L20 0Z" fill="#c98a5a"/><rect x="-18" y="-14" width="36" height="5" rx="2" fill="#e2b07a"/>
    <circle cx="0" cy="-32" r="21" fill="#dff3ff" stroke="#fff" stroke-width="2.5"/>
    <path d="M-17 -22 Q0 -28 17 -22 L15 -16 H-15Z" fill="#fff"/>
    <path d="M-8 -20 V-30 L0 -37 L8 -30 V-20Z" fill="#ff8fa8"/><path d="M-10 -29 L0 -39 L10 -29" stroke="#e23d78" stroke-width="2.4" fill="none" stroke-linejoin="round"/><rect x="-2.5" y="-27" width="5" height="7" rx="1" fill="#ffc23d"/>
    <path d="M12 -20 l3 -10 3 10z" fill="#2fa36b"/>
    <g fill="#fff" class="tw"><circle cx="-11" cy="-42" r="1.4"/><circle cx="6" cy="-46" r="1.2"/><circle cx="12" cy="-36" r="1.4"/><circle cx="-14" cy="-33" r="1.1"/><circle cx="2" cy="-44" r="1"/></g>
    <path d="M-12 -46 Q-6 -51 2 -51" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>`,
  lanterna_lucciole: (c) => `${SH(22, 3)}<circle cx="0" cy="-34" r="${c.lampOn ? 60 : 34}" fill="url(#lampG)" class="lamp"/>
    <path d="M0 -70 v-0 M-8 -66 Q0 -76 8 -66" stroke="#c98a5a" stroke-width="2.4" fill="none"/>
    <rect x="-16" y="-64" width="32" height="6" rx="3" fill="#c98a5a"/><rect x="-18" y="-6" width="36" height="8" rx="3" fill="#c98a5a"/>
    <rect x="-14" y="-58" width="28" height="52" rx="8" fill="#fff6d6" fill-opacity=".55" stroke="#e2b07a" stroke-width="2.4"/>
    <path d="M0 -58 V-6" stroke="#e2b07a" stroke-width="1.4" opacity=".6"/>
    <g fill="#fff2a8"><circle class="bulb" cx="-6" cy="-44" r="2.6"/><circle class="bulb" cx="5" cy="-36" r="2.4" style="animation-delay:.6s"/><circle class="bulb" cx="-3" cy="-22" r="2.6" style="animation-delay:1.1s"/><circle class="bulb" cx="7" cy="-50" r="2" style="animation-delay:1.6s"/><circle class="bulb" cx="6" cy="-16" r="2" style="animation-delay:.3s"/></g>
    <g fill="#ffd34d" opacity=".9"><circle cx="-22" cy="-62" r="1.6" class="tw"/><circle cx="20" cy="-72" r="1.4" class="tw" style="animation-delay:.8s"/></g>`,
  quadro_aurora: () => `<rect x="-36" y="-28" width="72" height="56" rx="6" fill="#ffc23d"/><rect x="-31" y="-23" width="62" height="46" rx="3" fill="#171437"/>
    <path d="M-31 -2 Q-14 -18 0 -6 Q14 6 31 -12" stroke="#5fe0b0" stroke-width="7" fill="none" opacity=".75"/>
    <path d="M-31 6 Q-10 -8 4 2 Q18 10 31 -2" stroke="#b48ae6" stroke-width="5" fill="none" opacity=".7"/>
    <path d="M-31 -10 Q-16 -24 2 -14 Q16 -6 31 -20" stroke="#8fd0ff" stroke-width="3" fill="none" opacity=".7"/>
    <path d="M-31 23 V14 L-18 6 L-6 14 L6 4 L20 14 L31 8 V23Z" fill="#2a2550"/>
    <g fill="#fff"><circle cx="-22" cy="-16" r="1.2" class="tw"/><circle cx="18" cy="-17" r="1.4" class="tw" style="animation-delay:.6s"/><circle cx="6" cy="-19" r="1" class="tw" style="animation-delay:1.2s"/></g>
    <path d="M-36 -28 l-4 -4 M36 -28 l4 -4" stroke="#ffc23d" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-31" r="3" fill="#ffc23d"/>`,
});

// ----- il cortile (tappa 22): c.season e c.pool arrivano dal disegno del cortile -----
const FLOWERS = { spring: ['#ff8fa8', '#ffc23d', '#b48ae6', '#fff'], summer: ['#ff5a7a', '#ffd34d', '#ff8f3d', '#8fd0ff'], autumn: ['#e0832f', '#c94b2f', '#ffc23d', '#b04a6a'], winter: ['#fff', '#fff', '#e8f0ff', '#fff'] };
Object.assign(ITEM_ART, {
  panchina: () => `${SH(52, 3)}<rect x="-44" y="-24" width="6" height="26" rx="2" fill="#8a5a3c"/><rect x="38" y="-24" width="6" height="26" rx="2" fill="#8a5a3c"/>
    <rect x="-48" y="-50" width="6" height="30" rx="2" fill="#a8744a"/><rect x="42" y="-50" width="6" height="30" rx="2" fill="#a8744a"/>
    <rect x="-50" y="-48" width="100" height="9" rx="4" fill="#d9a066"/><rect x="-50" y="-37" width="100" height="8" rx="4" fill="#c98a5a"/>
    <path transform="translate(0 -44) scale(.55)" d="${HEART}" fill="#ff8fa8"/>
    <rect x="-52" y="-28" width="104" height="9" rx="4" fill="#e2b07a"/><path d="M-44 -26 h30" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`,
  aiuola: (c) => {
    const F = FLOWERS[c.season] || FLOWERS.spring;
    const pts = [[-22, -14], [-10, -22], [2, -16], [14, -24], [24, -14], [-16, -6], [10, -8]];
    const stems = pts.map(([x, y]) => `M${x} -2 Q${x + 1} ${(y - 2) / 2} ${x} ${y}`).join(' ');
    const heads = c.season === 'winter'
      ? pts.map(([x, y]) => `<path d="M${x} ${y} q-3 4 0 6 q3 -2 0 -6z" fill="#fff" stroke="#c9d8e8" stroke-width=".8"/>`).join('')
      : pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${F[i % 4]}"/><circle cx="${x}" cy="${y}" r="1.7" fill="${i % 2 ? '#ffc23d' : '#fff6d6'}"/>`).join('');
    return `${SH(36, 4)}<ellipse cx="0" cy="0" rx="34" ry="9" fill="#8a5a3c"/><ellipse cx="0" cy="-2" rx="30" ry="7" fill="#9a6a45"/>
      <path d="${stems}" stroke="#4f9a3a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <g fill="#5fb84a"><ellipse cx="-6" cy="-8" rx="5" ry="2.4" transform="rotate(-30 -6 -8)"/><ellipse cx="18" cy="-8" rx="5" ry="2.4" transform="rotate(30 18 -8)"/></g>${heads}
      <g fill="#d8cfc4">${[-30, -18, -6, 6, 18, 30].map((x, i) => `<ellipse cx="${x}" cy="${i % 2 ? 6 : 5}" rx="6" ry="3.4"/>`).join('')}</g>`;
  },
  nano: () => `${SH(18)}<ellipse cx="-6" cy="-2" rx="6" ry="3.5" fill="#6b4a3a"/><ellipse cx="6" cy="-2" rx="6" ry="3.5" fill="#6b4a3a"/>
    <path d="M-13 -4 Q-15 -24 0 -26 Q15 -24 13 -4Z" fill="#3d7bff"/><rect x="-13" y="-12" width="26" height="4" rx="2" fill="#8a5a3c"/><rect x="-3" y="-13" width="6" height="6" rx="1" fill="#ffc23d"/>
    <circle cx="0" cy="-32" r="9" fill="#ffd9c2"/><path d="M-9 -30 Q-10 -14 0 -12 Q10 -14 9 -30 Q0 -24 -9 -30Z" fill="#fff"/>
    <circle cx="-3.4" cy="-34" r="1.4" fill="${INK}"/><circle cx="3.4" cy="-34" r="1.4" fill="${INK}"/><ellipse cx="0" cy="-30" rx="2.4" ry="2" fill="#ff8fa8"/>
    <path d="M-11 -36 Q-6 -62 4 -54 Q8 -44 11 -36Z" fill="#e23d3d"/><path d="M-11 -37 H11" stroke="#c42f2f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M13 -20 l6 -6" stroke="#8a5a3c" stroke-width="2.4" stroke-linecap="round"/><path d="M17 -28 l6 -2 -2 6z" fill="#9aa4b4"/>`,
  casetta_uccelli: () => `<rect x="-3" y="10" width="6" height="16" fill="#a8744a"/>
    <rect x="-16" y="-14" width="32" height="26" rx="3" fill="#ffc98f"/><path d="M-20 -12 L0 -30 L20 -12Z" fill="#e07a5f"/><path d="M-20 -12 L0 -30 L20 -12" stroke="#c96a50" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
    <circle cx="0" cy="-2" r="5.6" fill="#6b4a3a"/><path d="M-6 8 h12" stroke="#a8744a" stroke-width="2.4" stroke-linecap="round"/>
    <path transform="translate(10 -20) scale(.35)" d="${HEART}" fill="#fff"/>`,
  lanterne: (c) => {
    const cols = ['#ff8fa8', '#ffc23d', '#8fd0ff', '#b48ae6', '#ff8f3d'];
    return `<path d="M-72 0 Q0 22 72 0" stroke="#8a5a3c" stroke-width="1.6" fill="none"/>` + [-54, -27, 0, 27, 54].map((x, i) => {
      const y = (22 * (1 - (x / 72) ** 2)) * .5;
      return `<path d="M${x} ${y.toFixed(1)} v4" stroke="#8a5a3c" stroke-width="1.2"/><g transform="translate(${x} ${(y + 13).toFixed(1)})"><g class="yd-sway" style="animation-delay:${(i * .4).toFixed(1)}s">
        <ellipse rx="8" ry="10" fill="${cols[i]}" opacity="${c.lampOn ? 1 : .85}"/>${c.lampOn ? `<ellipse rx="4.5" ry="6" fill="#fff6d6" opacity=".75"/>` : ''}
        <path d="M-8 0 H8 M-6 -6 H6 M-6 6 H6" stroke="#fff" stroke-width="1" opacity=".55"/><rect x="-4" y="-12" width="8" height="3" rx="1" fill="#8a5a3c"/><rect x="-3" y="9" width="6" height="3" rx="1" fill="#8a5a3c"/></g></g>`;
    }).join('');
  },
  lampione: (c) => `${SH(14)}<rect x="-9" y="-6" width="18" height="8" rx="3" fill="#5a4a6a"/><rect x="-3" y="-80" width="6" height="76" rx="3" fill="#6b5a7c"/>
    <path d="M-12 -80 H12 L9 -96 H-9Z" fill="${c.lampOn ? '#ffe08a' : '#fff6d6'}" stroke="#5a4a6a" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M-10 -98 H10 L0 -106Z" fill="#5a4a6a"/><path d="M0 -96 V-80" stroke="#5a4a6a" stroke-width="1.4"/>
    ${c.lampOn ? '<circle cx="0" cy="-88" r="4" fill="#fff" opacity=".85"/>' : ''}`,
  cuccia_legno: () => `${SH(48, 6)}<rect x="-40" y="-46" width="80" height="52" rx="4" fill="#d9a066"/>
    <g stroke="#c98a5a" stroke-width="2" opacity=".7"><path d="M-40 -30 H40 M-40 -14 H40"/></g>
    <path d="M-48 -42 L0 -74 L48 -42Z" fill="#e07a5f"/><path d="M-48 -42 L0 -74 L48 -42" stroke="#c96a50" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M-18 6 V-20 Q-18 -36 0 -36 Q18 -36 18 -20 V6Z" fill="#6b4a3a"/><ellipse cx="0" cy="2" rx="16" ry="5" fill="#ff8fa8"/>
    <rect x="-14" y="-62" width="28" height="10" rx="3" fill="#fff6e6"/><path transform="translate(0 -57) scale(.4)" d="${HEART}" fill="#ff6f91"/>`,
  amaca: () => `${SH(62, 3)}<rect x="-62" y="-88" width="7" height="90" rx="3" fill="#a8744a"/><rect x="55" y="-88" width="7" height="90" rx="3" fill="#a8744a"/>
    <path d="M-56 -76 L-44 -62 M56 -76 L44 -62" stroke="#c9b08a" stroke-width="2"/>
    <path d="M-46 -62 Q0 -14 46 -62 Q0 -34 -46 -62Z" fill="#8fd0ff"/>
    <path d="M-38 -55 Q0 -22 38 -55" stroke="#fff" stroke-width="4" fill="none" opacity=".8"/><path d="M-42 -59 Q0 -18 42 -59" stroke="#ff8fa8" stroke-width="3" fill="none" opacity=".8"/>
    <g fill="#fff">${[-40, -30, 30, 40].map(x => `<circle cx="${x}" cy="${x < 0 ? -56 + (x + 40) * .5 : -56 + (40 - x) * .5}" r="1.4"/>`).join('')}</g>`,
  ciambella: (c) => {
    const open = (c.pool || 'open') === 'open';
    const duck = `<ellipse cx="0" cy="0" rx="22" ry="8" fill="#ffd34d"/><ellipse cx="0" cy="-1" rx="12" ry="3.6" fill="${open ? '#8fd3ff' : '#e6c04a'}"/>
      <path d="M-20 -2 q4 -4 10 -4" stroke="#fff" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/>
      <circle cx="19" cy="-10" r="7" fill="#ffd34d"/><path d="M25 -11 l7 2 -7 3z" fill="#ff8f3d"/><circle cx="20" cy="-12" r="1.3" fill="${INK}"/>`;
    return open ? `<g transform="translate(-22 -2)"><g class="yd-bob">${duck}</g></g>` : `<g transform="translate(64 6) rotate(-20)">${duck}</g>`;
  },
  girandola: () => `${SH(10)}<rect x="-1.6" y="-50" width="3.2" height="52" rx="1.6" fill="#c98a5a"/>
    <g transform="translate(0 -52)"><g class="yd-spin"><path d="M0 0 L0 -15 Q8 -12 0 0Z" fill="#ff8fa8"/><path d="M0 0 L15 0 Q12 8 0 0Z" fill="#ffc23d"/><path d="M0 0 L0 15 Q-8 12 0 0Z" fill="#8fd0ff"/><path d="M0 0 L-15 0 Q-12 -8 0 0Z" fill="#8fd16a"/></g><circle r="2.4" fill="#fff" stroke="${INK}" stroke-width="1"/></g>`,
  fontana: (c) => `${SH(46, 6)}<ellipse cx="0" cy="-2" rx="44" ry="13" fill="#c9d3e3"/><ellipse cx="0" cy="-8" rx="44" ry="13" fill="#e8eef7"/><ellipse cx="0" cy="-9" rx="36" ry="9" fill="#8fd3ff"/>
    <g class="yd-wave" stroke="#fff" stroke-width="1.8" fill="none" opacity=".8" stroke-linecap="round"><path d="M-20 -10 q5 -2 10 0"/><path d="M8 -7 q5 -2 10 0"/></g>
    <path d="M-7 -12 L-5 -58 H5 L7 -12Z" fill="#dfe6f2"/><path d="M-3 -54 V-16" stroke="#fff" stroke-width="2" opacity=".7"/>
    <ellipse cx="0" cy="-58" rx="20" ry="6" fill="#e8eef7"/><ellipse cx="0" cy="-59" rx="15" ry="4" fill="#8fd3ff"/>
    <path d="M-3 -62 L-2 -78 H2 L3 -62Z" fill="#dfe6f2"/><circle cx="0" cy="-82" r="5" fill="#ffd0e6" stroke="#f0a8c8" stroke-width="1.4"/>
    <g class="yd-water" stroke="#bfe8ff" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M0 -84 Q-14 -98 -18 -60"/><path d="M0 -84 Q14 -98 18 -60"/><path d="M-14 -58 Q-28 -46 -30 -12"/><path d="M14 -58 Q28 -46 30 -12"/></g>
    <g fill="#ffd34d">${[[-26, -70, 0], [24, -88, .7], [32, -40, 1.3], [-34, -36, 1.9]].map(([x, y, d]) => `<path class="twinkle" style="animation-delay:${d}s" d="M${x} ${y - 4} l1.2 2.8 2.8 1.2 -2.8 1.2 -1.2 2.8 -1.2 -2.8 -2.8 -1.2 2.8 -1.2z"/>`).join('')}</g>
    ${c.lampOn ? '<ellipse cx="0" cy="-9" rx="30" ry="7" fill="#bfe8ff" opacity=".45" class="lamp"/>' : ''}`,
});

function placedMarkup(it, ctx, dx = 0) {
  const a = ITEM_ART[it.id];
  return a ? `<g transform="translate(${it.x + dx} ${it.y})">${a(ctx)}</g>` : '';
}
// Il disegno di un oggetto da solo, centrato sulla sua ancora.
export function itemMarkup(id, ctx = {}) {
  const a = ITEM_ART[id];
  return a ? a({ lampOn: false, now: 0, ...ctx }) : '';
}
// Anteprima per il negozio: { viewBox, markup }.
export function itemPreview(id, now = 0, tz) {
  const d = HOME_ITEMS[id];
  if (!d) return { viewBox: '0 0 10 10', markup: '' };
  const [x0, y0, x1, y1] = d.box;
  const pad = 6, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, sz = Math.max(w, h);
  const vb = `${(x0 + x1) / 2 - sz / 2} ${(y0 + y1) / 2 - sz / 2} ${sz} ${sz}`;
  let back = d.zone === 'window' ? `<rect x="-70" y="-70" width="140" height="140" rx="10" fill="#bfe4ff" stroke="#fff" stroke-width="8"/><path d="M0 -70 V70 M-70 0 H70" stroke="#fff" stroke-width="6"/>` : '';
  // le cose del cortile: un pezzo di staccionata o di prato dietro
  if (d.out && d.zone === 'wall') {
    let p = '';
    for (let x = Math.floor((x0 - 40) / 26) * 26; x < x1 + 40; x += 26) p += `M${x} ${y1 + 40} V${y0 - 6} L${x + 9} ${y0 - 16} L${x + 18} ${y0 - 6} V${y1 + 40}Z`;
    back = `<path d="${p}" fill="#fff6e6" stroke="#e2c9a0" stroke-width="2"/><rect x="${x0 - 40}" y="${(y0 + y1) / 2 - 4}" width="${x1 - x0 + 80}" height="8" fill="#f0dcc0"/>`;
  } else if (d.out && d.pool) back = `<g transform="translate(0 0) scale(.62)">${poolMarkup('open')}</g>`;
  else if (d.out) back = `<ellipse cx="0" cy="3" rx="${((x1 - x0) / 2 + 8).toFixed(0)}" ry="7" fill="#9bd38a" opacity=".55"/>`;
  return { viewBox: vb, markup: back + itemMarkup(id, { now, tz, season: 'summer', pool: 'open' }) };
}

export const darkMarkup = `<defs><mask id="darkMask"><rect width="390" height="560" fill="#fff"/><rect x="40" y="80" width="140" height="140" rx="10" fill="#000" opacity=".55"/></mask></defs>
  <rect width="390" height="560" fill="#120a24" opacity=".66" mask="url(#darkMask)"/>`;

// ---------- oggetti ----------

export const FOOD_ICONS = {
  farina: `<path d="M10 14 q10 -6 20 0 l3 20 a3 3 0 0 1 -3 3 h-20 a3 3 0 0 1 -3 -3z" fill="#f2e6d0" stroke="#c9b08a" stroke-width="2"/><path d="M12 14 q8 4 16 0" stroke="#c9b08a" stroke-width="2" fill="none"/><path d="M20 20 v10 M16 24 l4 -3 4 3 M16 28 l4 -3 4 3" stroke="#e0a865" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  uova: `<ellipse cx="15" cy="23" rx="8" ry="10" fill="#fff4dc" stroke="#e0c9a0" stroke-width="2"/><ellipse cx="26" cy="25" rx="8" ry="10" fill="#fff" stroke="#e0c9a0" stroke-width="2"/><path d="M23 19 q2 -3 4 -2" stroke="#fff" stroke-width="2" fill="none"/>`,
  zucchero: `<rect x="8" y="20" width="11" height="11" rx="2" fill="#fff" stroke="#c9b3d6" stroke-width="2"/><rect x="21" y="20" width="11" height="11" rx="2" fill="#fff" stroke="#c9b3d6" stroke-width="2"/><rect x="14.5" y="9" width="11" height="11" rx="2" fill="#fff" stroke="#c9b3d6" stroke-width="2"/>`,
  burro: `<path d="M6 26 l6 -10 h22 l-6 10z" fill="#fff2a8" stroke="#d9c86a" stroke-width="2"/><path d="M6 26 h22 v6 h-22z" fill="#ffe680" stroke="#d9c86a" stroke-width="2"/><path d="M28 26 l6 -10 v6 l-6 10z" fill="#f2d65a" stroke="#d9c86a" stroke-width="2"/>`,
  verdure: `<path d="M9 31 L25 15 q5 -3 6 2 q1 4 -3 6 z" fill="#ff9a3d"/><path d="M14 26 l3 3 M18 22 l3 3" stroke="#e07a1f" stroke-width="1.6"/><path d="M30 14 q2 -8 6 -8 q-1 5 -4 9 M30 14 q6 -2 8 1 q-5 2 -8 0" fill="#5fb84a"/><path d="M7 20 q0 -8 6 -9 q2 7 -4 11z" fill="#5fb84a"/>`,
  mela: `<circle cx="20" cy="23" r="13" fill="#ff5a5a"/><path d="M27 18 a8 8 0 0 1 -6 -4" stroke="#fff" stroke-width="2.5" fill="none" opacity=".6" stroke-linecap="round"/><path d="M20 11 v-5" stroke="#8a5a3c" stroke-width="3" stroke-linecap="round"/><path d="M21 8 q8 -6 12 0 q-6 4 -12 0z" fill="#5fb84a"/>`,
  biscotto: `<circle cx="20" cy="21" r="14" fill="#e8a965"/><circle cx="20" cy="21" r="14" fill="none" stroke="#c98a4a" stroke-width="2"/><g fill="#6b3f22"><circle cx="14" cy="16" r="2.2"/><circle cx="24" cy="14" r="2"/><circle cx="26" cy="25" r="2.4"/><circle cx="15" cy="27" r="2"/></g>`,
  zuppa: `<path d="M5 20 h30 q0 15 -15 15 q-15 0 -15 -15z" fill="#fff"/><ellipse cx="20" cy="20" rx="15" ry="4" fill="#ffae3d"/><circle cx="15" cy="20" r="2" fill="#5fb84a"/><circle cx="24" cy="19" r="2" fill="#ff5a5a"/><g stroke="#c7b9cf" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M14 13 q-3 -4 0 -8"/><path d="M22 13 q-3 -4 0 -8"/></g>`,
  fragole: `<path d="M20 36 C8 28 7 16 13 13 q7 -3 7 2 q0 -5 7 -2 C33 16 32 28 20 36Z" fill="#ff3d5a"/><path d="M12 12 l8 3 8 -3 -4 -4 -4 3 -4 -3z" fill="#5fb84a"/><g fill="#ffe08a"><circle cx="15" cy="20" r="1.2"/><circle cx="21" cy="24" r="1.2"/><circle cx="26" cy="19" r="1.2"/><circle cx="18" cy="29" r="1.2"/></g>`,
  latte: `<path d="M12 10 h16 v4 l3 6 v15 a2 2 0 0 1 -2 2 h-18 a2 2 0 0 1 -2 -2 v-15 l3 -6z" fill="#fff" stroke="#c7d4ff" stroke-width="2"/><rect x="9" y="22" width="22" height="8" fill="#8fd0ff"/><rect x="12" y="6" width="16" height="5" rx="2" fill="#ff8fa8"/>`,
};

export function bowlMarkup(food) {
  return `<ellipse cx="0" cy="4" rx="24" ry="5" fill="#000" opacity=".14"/>
    <path d="M-22 -8 h44 q-2 14 -22 14 q-20 0 -22 -14z" fill="#3d7bff"/><ellipse cx="0" cy="-8" rx="22" ry="5" fill="#6b9bff"/>
    ${food ? `<g transform="translate(-14 -36) scale(.7)">${FOOD_ICONS[food]}</g>` : ''}`;
}

export const poopMarkup = `<ellipse cx="0" cy="2" rx="16" ry="4" fill="#000" opacity=".14"/>
  <path d="M-15 0 q0 -8 8 -8 q-2 -8 7 -10 q-1 -6 4 -8 q4 6 2 9 q8 2 6 9 q8 1 7 8z" fill="#9a6a45"/>
  <path d="M-6 -10 q6 2 12 0" stroke="#7a4e30" stroke-width="2" fill="none"/>
  <circle cx="-4" cy="-4" r="1.8" fill="${INK}"/><circle cx="5" cy="-4" r="1.8" fill="${INK}"/>`;

export const ballMarkup = `<circle r="13" fill="#e9577a"/>
  <path d="M-12.8 1Q0 -2 12.8 1A13 13 0 0 1 -12.8 1Z" fill="#fff7ed"/>
  <path d="M-12.5 1Q0 -2 12.5 1" fill="none" stroke="#b94a69" stroke-width="1.7"/>
  <path d="M-9 -7Q-5 -11 0 -11" fill="none" stroke="#ffc4d2" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
  <ellipse cx="-5.3" cy="-5.5" rx="3.2" ry="1.7" transform="rotate(-30 -5.3 -5.5)" fill="#fff" opacity=".85"/>
  <path d="M-5 10Q1 12 6 8" fill="none" stroke="#e9d8d1" stroke-width="1.2" opacity=".8"/>
  <circle r="13" fill="none" stroke="${INK}" stroke-width="2.2"/>`;

export const heartPath = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';

export function crumbsMarkup(n) {
  const pts = [[140, 470], [196, 486], [228, 466], [170, 492], [250, 484], [118, 486]];
  return pts.slice(0, n).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#c98a4a"/>`).join('');
}

export function treeMarkup(name) {
  return `<ellipse cx="0" cy="6" rx="60" ry="10" fill="#000" opacity=".14"/>
    <rect x="-7" y="-70" width="14" height="74" rx="5" fill="#9a6a45"/>
    <circle cx="0" cy="-92" r="44" fill="#5fb84a"/><circle cx="-24" cy="-76" r="26" fill="#7fcb5e"/><circle cx="26" cy="-80" r="28" fill="#4f9a3a"/>
    <circle cx="-14" cy="-104" r="5" fill="#ff8fa8"/><circle cx="18" cy="-96" r="5" fill="#ff8fa8"/><circle cx="2" cy="-118" r="5" fill="#ff8fa8"/>
    <rect x="22" y="-24" width="70" height="26" rx="6" fill="#fff" stroke="#c98a5a" stroke-width="3"/><rect x="54" y="2" width="5" height="16" fill="#c98a5a"/>
    <text x="57" y="-6" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="600" fill="${INK}">${escapeXml(name)}</text>`;
}

export function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export const acornMarkup = `<g fill="#b5763f"><ellipse cx="10" cy="15.2" rx="5.2" ry="4.4"/><ellipse cx="4.2" cy="9.6" rx="2.1" ry="2.5" transform="rotate(-18 4.2 9.6)"/><ellipse cx="8" cy="6.2" rx="2.1" ry="2.6"/><ellipse cx="12" cy="6.2" rx="2.1" ry="2.6"/><ellipse cx="15.8" cy="9.6" rx="2.1" ry="2.5" transform="rotate(18 15.8 9.6)"/></g><ellipse cx="8.4" cy="13.6" rx="1.6" ry="1" fill="#fff" opacity=".35"/>`;
// la moneta del gioco: un'impronta di zampa di cagnolino ("zampette")
export const pawMarkup = acornMarkup;

// Un bigliettino appeso in bacheca (coordinate della stanza).
export function noteMarkup(x, y, color, unread, i = 0) {
  const r = (i % 2 ? 6 : -5);
  return `<g transform="translate(${x} ${y}) rotate(${r})"><g class="${unread ? 'notenew' : ''}">
    <rect x="-17" y="-14" width="34" height="30" rx="2" fill="${unread ? '#fff6a8' : '#fffbe0'}"/>
    <path d="M-11 -4 h22 M-11 2 h22 M-11 8 h14" stroke="#c9b26a" stroke-width="1.6"/>
    <circle cx="0" cy="-12" r="4" fill="${color}"/></g></g>`;
}

export const suitcaseMarkup = `<ellipse cx="0" cy="4" rx="30" ry="5" fill="#000" opacity=".14"/>
  <rect x="-26" y="-34" width="52" height="38" rx="6" fill="#c98a4a"/><rect x="-26" y="-34" width="52" height="38" rx="6" fill="none" stroke="#8a5a3c" stroke-width="3"/>
  <path d="M-10 -34 v-8 h20 v8" stroke="#8a5a3c" stroke-width="4" fill="none"/>
  <rect x="-20" y="-24" width="16" height="10" rx="2" fill="#fff6a8"/><path d="M-26 -16 h52" stroke="#8a5a3c" stroke-width="2"/>`;

// Occhi e bocca di tutte le espressioni (usati anche dalle proposte di nuovi disegni, design/).
export { eyes as eyesMarkup, mouth as mouthMarkup };
