// Volt, il piccolo mecha da battaglia (tappa 18): elmetto bianco a piastre con la cresta a V e la gemma in fronte,
// visiera scura e lucida dove gli occhi sono due LED azzurri (cambiano con l'umore), sensori-orecchie con le antenne,
// spallacci, il nucleo a cuore sul petto, stivaloni e due propulsori sulla schiena che si accendono quando è felice.
// Giù di morale: antenne che cadono, spalle basse, luci fioche. Arrabbiato: LED e visiera rossi, sbuffi dai sensori.
import { LINE, LW, LW2, f, mix, light, dark, soft, vgrad, shape, gloss, shade, grow, lerp } from './kit.js';
import { mx, star4 } from './classiche-corpo.js';

const HEAD = 'M60 37 C83 37 97 49 97 66 C97 82 85 92 60 92 C35 92 23 82 23 66 C23 49 37 37 60 37Z';
const HEAD_SHADE = 'M97 66 C97 82 85 92 60 92 C76 88 88 79 91.5 63 C92.5 56 91.5 50 88.5 45.5 C94 51 97 58 97 66Z';
const VISOR = 'M30.5 60 C30.5 54 41 50.5 60 50.5 C79 50.5 89.5 54 89.5 60 L89 71 C88.5 75.5 80 78 60 78 C40 78 31.5 75.5 31 71Z';
const VISOR_GLOSS = 'M35 58 C36 55 42 53.2 50 52.8 L44.5 62 C40 62 36.5 61.8 35 61Z';
const BROW = 'M53 52 L54.5 44.5 C56 43 64 43 65.5 44.5 L67 52Z';
const FIN = 'M57 48.5 C50 42 42 33 33.5 21.5 C40.5 27 49 34.5 57.5 42Z';
const SEAM = 'M27 52 C31 46 37 42 44 40 M60 37 L60 43';
const VENTS = 'M26.5 78.5 L30.5 80.5 M27.5 82.5 L31.5 84.5';
const TORSO = 'M38 89 C46 87 74 87 82 89 C85 90 86.5 93 85.5 96 L82 104 L38 104 L34.5 96 C33.5 93 35 90 38 89Z';
const WAIST = 'M39.5 102 L80.5 102 L78.5 107.5 L41.5 107.5Z';
const BOOT = 'M34.5 101 C34.5 99 36 98 38 98 L52 98 C54 98 55.5 99 55.5 101 L57 107 C57.5 109.5 56 111 53.5 111 L35.5 111 C33 111 31.5 109.5 32 107Z';
const SOLE = 'M32.4 106.3 L56.8 106.3 L57 107 C57.5 109.5 56 111 53.5 111 L35.5 111 C33 111 31.5 109.5 32 107Z';
const PAULDRON = 'M16 94 C15 87.5 20 83.5 27 83.5 C34 83.5 38 86.5 38 91.5 C38 95 35.5 97.3 31.5 97.8 L20.5 99 C17.8 99 16.3 97 16 94Z';
const PAULDRON_TRIM = 'M17 95.5 C23 94.6 30 94 37.6 92.6';
const BRACER = 'M18.5 97 L31 96.5 L29.5 105 L20 105.5Z';
const BOOSTER = 'M14 74 C14 71.5 16 70 18.5 70 L21.5 70 C24 70 26 71.5 26 74 L26 90 L14 90Z';
const NOZZLE = 'M14.5 90 L25.5 90 L27.5 95.5 L12.5 95.5Z';
const JET = 'M13.5 95.5 C15 103 17.5 108 20 111 C22.5 108 25 103 26.5 95.5Z';
const ANTENNA = 'M22.5 59 C21.5 54 19.5 50 16.5 46';
const HEART = 'M0 4.2 C-6.6 -0.4 -4.8 -6.4 0 -2.9 C4.8 -6.4 6.6 -0.4 0 4.2Z';

const pt = (cx, a, rx, ry) => `${f(cx + rx * Math.cos(a * Math.PI / 180))} ${f(66 + ry * Math.sin(a * Math.PI / 180))}`;
// un LED a capsula tagliato da una "palpebra" dritta: aR = angolo del punto a destra, aL = a sinistra (0 = destra, 90 = giù)
function lidded(cx, aR, aL, rx = 5.6, ry = 7.6) {
  const span = ((aL - aR) % 360 + 360) % 360;
  return `M${pt(cx, aR, rx, ry)} A${rx} ${ry} 0 ${span > 180 ? 1 : 0} 1 ${pt(cx, aL, rx, ry)}Z`;
}

export default {
  id: 'volt',
  head: { top: 37 },  // il cappello si appoggia sull'elmetto: la cresta a V spunta ai lati
  noTuft: true,       // niente ciuffo: ha la cresta
  draw({ c, expr, droop: d, puff, g }) {
    const armor = soft('volt-armor', c.b1, { hi: '#ffffff', lo: mix(c.b1, '#8e9ab8', .55) });
    const metal = soft('volt-metal', c.b2, { hi: light(c.b2, .3), lo: dark(c.b2, .3) });
    const visor = vgrad('volt-visor', mix(c.bl, '#6a7cae', .45), dark(c.bl, .35));
    const blade = vgrad('volt-fin', '#ffffff', mix(c.spot, '#ffffff', .25));
    const glowC = `<radialGradient id="cr-volt-glow"><stop offset="0" stop-color="${c.spot}" stop-opacity=".85"/><stop offset=".45" stop-color="${c.spot}" stop-opacity=".3"/><stop offset="1" stop-color="${c.spot}" stop-opacity="0"/></radialGradient>`;
    const glowR = `<radialGradient id="cr-volt-glowred"><stop offset="0" stop-color="#ff4d5e" stop-opacity=".85"/><stop offset=".45" stop-color="#ff4d5e" stop-opacity=".3"/><stop offset="1" stop-color="#ff4d5e" stop-opacity="0"/></radialGradient>`;
    const glowP = `<radialGradient id="cr-volt-glowpink"><stop offset="0" stop-color="#ff6fa8" stop-opacity=".85"/><stop offset=".45" stop-color="#ff6fa8" stop-opacity=".3"/><stop offset="1" stop-color="#ff6fa8" stop-opacity="0"/></radialGradient>`;
    const defs = armor.def + metal.def + visor.def + blade.def + glowC + glowR + glowP;

    const angry = expr === 'angry', sleep = expr === 'sleep';
    // quanto sono accese le luci: piene se felice, fioche se giù, quasi spente se dorme
    const lit = sleep ? .2 : puff ? 1 : 1 - d * .55;
    const hue = angry ? '#ff4d5e' : expr === 'sick' ? mix(c.spot, '#9be37a', .55) : c.spot;
    const led = mix(c.b2, hue, .25 + lit * .75), glowU = angry ? 'url(#cr-volt-glowred)' : 'url(#cr-volt-glow)';
    const halo = (x, y, r, op = 1, u = glowU) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${u}" opacity="${f(op * lit)}"/>`;

    // ---- dietro: propulsori sulla schiena (con il getto se felice) e antenne ----
    const jet = puff ? `<g class="flame"><path d="${JET}" fill="${glowU}"/><path d="M16.5 95.5 C17.5 100 18.8 103 20 105 C21.2 103 22.5 100 23.5 95.5Z" fill="${light(c.spot, .55)}"/></g>` : '';
    const boost = (s) => {
      const r = (puff ? 46 : lerp(30, 16, d)) * -s, px = s < 0 ? 22 : 98;
      const inner = shape(s < 0 ? BOOSTER : mx(BOOSTER), metal.url) + `<path d="${s < 0 ? 'M17 76 L23 76 M17 80 L23 80' : mx('M17 76 L23 76 M17 80 L23 80')}" stroke="${dark(c.b2, .4)}" stroke-width="1.4" stroke-linecap="round"/>`
        + shape(s < 0 ? NOZZLE : mx(NOZZLE), dark(c.b2, .25), { w: LW2 }) + `<path d="${s < 0 ? 'M13.6 95.5 L26.4 95.5' : mx('M13.6 95.5 L26.4 95.5')}" stroke="${led}" stroke-width="1.6" stroke-linecap="round" opacity="${f(.4 + lit * .6)}"/>`
        + (s < 0 ? jet : jet.replace(/d="([^"]+)"/g, (m, p) => `d="${mx(p)}"`));
      return grow(px, 78, +(g * .86).toFixed(2), `<g transform="rotate(${f(r)} ${px} 78)">${inner}</g>`);
    };
    const ant = (s) => {
      const r = (puff ? 6 : lerp(0, -38, d)) * -s, px = s < 0 ? 22 : 98, tip = s < 0 ? [16.5, 46] : [103.5, 46];
      const path = s < 0 ? ANTENNA : mx(ANTENNA);
      return grow(px, 60, g, `<g transform="rotate(${f(r)} ${px} 60)"><path d="${path}" stroke="${LINE}" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="${path}" stroke="${c.b2}" stroke-width="2" fill="none" stroke-linecap="round"/>`
        + halo(tip[0], tip[1], 6) + `<circle class="${puff ? 'twinkle' : ''}" cx="${tip[0]}" cy="${tip[1]}" r="2.7" fill="${led}" stroke="${LINE}" stroke-width="1.5"/></g>`);
    };
    const back = boost(-1) + boost(1) + ant(-1) + ant(1);

    // ---- corpo: busto con il nucleo a cuore, poi l'elmetto con la visiera e la cresta ----
    const core = halo(60, 97, 10, 1.1) + `<circle cx="60" cy="97" r="6" fill="${metal.url}" stroke="${LINE}" stroke-width="${LW2}"/>`
      + `<path class="${puff ? 'twinkle' : ''}" transform="translate(60 97.6)" d="${HEART}" fill="${led}" stroke="${dark(c.b2, .2)}" stroke-width=".8"/>`;
    const torso = shape(TORSO, armor.url) + shape(WAIST, metal.url, { w: LW2 })
      + `<path d="M43 92 L49 95.5 M77 92 L71 95.5" stroke="${mix(c.b1, c.b2, .45)}" stroke-width="1.3" stroke-linecap="round"/>` + core;
    const fin = grow(60, 47, g, shape(FIN, blade.url, { w: 2 }) + shape(mx(FIN), blade.url, { w: 2 })
      + `<path d="M55.5 44.5 C49 38.5 43 31.5 37.5 25 M64.5 44.5 C71 38.5 77 31.5 82.5 25" stroke="${c.spot}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="${f(.35 + lit * .5)}"/>`);
    const brow = shape(BROW, metal.url, { w: LW2 }) + halo(60, 47.5, 6, .9)
      + `<path d="M60 44.6 L62.6 47.6 L60 50.6 L57.4 47.6Z" fill="${led}" stroke="${LINE}" stroke-width="1"/>`;
    const tint = angry ? `<path d="${VISOR}" fill="#ff3348" opacity=".28"/>` : '';
    const body = torso + shape(HEAD, armor.url) + shade(HEAD_SHADE, '#3d4a66', .14) + gloss('M30.5 54 C32 46.5 39 41.5 47.5 40.3 C41.5 43.5 36.5 48 34.5 54 C33.6 56.6 30.6 56.6 30.5 54Z', .7)
      + `<path d="${SEAM} ${mx(SEAM)}" stroke="${mix(c.b1, c.b2, .4)}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
      + shape(VISOR, visor.url) + tint + gloss(VISOR_GLOSS, .22)
      + `<path d="M36 75.2 C44 77.2 76 77.2 84 75.2" stroke="${led}" stroke-width="1" fill="none" opacity="${f(.15 + lit * .3)}"/>`
      + fin + brow;

    // ---- davanti: i sensori-orecchie e le prese d'aria sulle guance ----
    const ear = (x) => `<circle cx="${x}" cy="65" r="7.6" fill="${metal.url}" stroke="${LINE}" stroke-width="${LW}"/>` + halo(x, 65, 7.5, .8)
      + `<circle cx="${x}" cy="65" r="3.2" fill="${led}" stroke="${dark(c.b2, .35)}" stroke-width="1.2"/>`;
    const front = ear(22) + ear(98) + `<path d="${VENTS} ${mx(VENTS)}" stroke="${mix(c.b1, c.b2, .5)}" stroke-width="1.6" stroke-linecap="round"/>`;

    // ---- gli occhi: due LED nella visiera, uno per ogni umore ----
    const L = angry ? '#ff5a68' : hue, Lhi = light(L, .6);
    const glowE = (x, y = 66, u = angry ? 'url(#cr-volt-glowred)' : 'url(#cr-volt-glow)', op = 1) => halo(x, y, 11.5, op, u);
    const capsule = (x) => glowE(x) + `<rect x="${x - 5.4}" y="58.4" width="10.8" height="15.2" rx="5.4" fill="${mix(c.bl, L, .25 + lit * .75)}"/>`
      + `<rect x="${x - 2.6}" y="61" width="5.2" height="10" rx="2.6" fill="${Lhi}" opacity="${f(.35 + lit * .5)}"/><circle cx="${x + 1.6}" cy="61.8" r="1.6" fill="#fff" opacity="${f(.4 + lit * .5)}"/>`;
    const stroke = (dd, col = L, w = 3.4) => `<path d="${dd}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const lid = (x, aR, aL, col = L) => glowE(x, 68, undefined, .85) + `<path d="${lidded(x, aR, aL)}" fill="${mix(c.bl, col, .25 + lit * .75)}"/>`
      + `<path d="${lidded(x, aR, aL, 2.8, 4.6)}" fill="${light(col, .6)}" opacity="${f(.3 + lit * .4)}"/>`;
    let eyes;
    switch (expr) {
      case 'sleep': // LED spenti: due lineette fioche
        eyes = stroke('M39.5 67 Q45 70 50.5 67 M69.5 67 Q75 70 80.5 67', mix(c.bl, c.spot, .4), 2.6); break;
      case 'happy':
        eyes = glowE(45, 65) + glowE(75, 65) + stroke('M39 68.5 Q45 58.5 51 68.5 M69 68.5 Q75 58.5 81 68.5') + stroke('M41.5 66.5 Q45 61.5 48.5 66.5 M71.5 66.5 Q75 61.5 78.5 66.5', '#ffffff', 1.2);
        break;
      case 'love': {
        const h = (x) => glowE(x, 66, 'url(#cr-volt-glowpink)', 1.1) + `<path transform="translate(${x} 66.5) scale(1.45)" d="${HEART}" fill="#ff6fa8"/><path transform="translate(${x} 66.5) scale(.7)" d="${HEART}" fill="#ffd0e2"/>`;
        eyes = h(45) + h(75); break;
      }
      case 'yuck':
        eyes = glowE(45) + glowE(75) + stroke('M40 61 L50 66 L40 71 M80 61 L70 66 L80 71'); break;
      case 'tired': case 'sick':
        eyes = lid(45, -4, 184) + lid(75, -4, 184); break;
      case 'sulk':
        eyes = lid(45, 8, 182) + lid(75, -2, 172); break;
      case 'sad':
        eyes = lid(45, -58, 196) + lid(75, -16, 238); break;
      case 'angry':
        eyes = lid(45, 30, 222) + lid(75, -42, 150); break;
      default: // neutral, hungry, eat e tutto il resto
        eyes = capsule(45) + capsule(75);
    }
    const cheeks = `<g fill="#ff8fa8" opacity="${sleep ? .45 : .85}"><rect x="31" y="78.6" width="7" height="2.6" rx="1.3"/><rect x="82" y="78.6" width="7" height="2.6" rx="1.3"/></g>`;

    // ---- arti: stivaloni e braccia con gli spallacci (su se felice, giù se triste) ----
    const boot = (s) => {
      const m = (p) => s < 0 ? p : mx(p);
      return `<g class="pet-paw pet-paw-${s < 0 ? 'l' : 'r'}">${shape(m(BOOT), armor.url)}<path d="${m(SOLE)}" fill="${metal.url}"/>`
        + `<path d="${m('M32.3 106.3 L56.8 106.3')}" stroke="${LINE}" stroke-width="${LW2}"/>`
        + `<path d="${m('M41.5 101.6 L48.5 101.6')}" stroke="${led}" stroke-width="2.2" stroke-linecap="round"/></g>`;
    };
    const boots = boot(-1) + boot(1);
    const arm = (s) => {
      const r = (puff ? 16 : lerp(0, -5, d)) * -s, px = s < 0 ? 28 : 92, sag = d * 2.5;
      const m = (p) => (s < 0 ? p : mx(p));
      const inner = shape(m(BRACER), armor.url, { w: LW2 + .2 }) + `<circle cx="${s < 0 ? 24.6 : 95.4}" cy="106" r="4.6" fill="${metal.url}" stroke="${LINE}" stroke-width="${LW2 + .2}"/>`
        + shape(m(PAULDRON), armor.url) + `<path d="${m(PAULDRON_TRIM)}" stroke="${c.b2}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
        + `<path d="${m('M21 89.2 L27 88.4')}" stroke="${led}" stroke-width="2.2" stroke-linecap="round"/>`;
      return grow(px, 88, Math.max(g, .8), `<g transform="translate(0 ${f(sag)}) rotate(${f(r)} ${px} 88)">${inner}</g>`);
    };
    const limbs = boots + arm(-1) + arm(1);

    // felice: scintille azzurre; arrabbiato: sbuffi di vapore dai sensori
    let aura = '';
    if (puff) aura = `<g class="twinkle" fill="${light(c.spot, .3)}"><path d="${star4(8, 28, 4.5)} ${star4(110, 24, 3.6)} ${star4(104, 56, 2.6)}"/></g>`;
    if (angry) aura = `<g class="smoke" fill="#cdd5e4" opacity=".85"><circle cx="13" cy="52" r="4.6"/><circle cx="8" cy="42" r="3.4"/><circle cx="107" cy="52" r="4.6"/><circle cx="112" cy="42" r="3.4"/></g>`;

    return { defs, aura, back, body, front, eyes, cheeks, limbs, shape: `${HEAD} ${TORSO}`, shadowRx: 38 };
  },
};
