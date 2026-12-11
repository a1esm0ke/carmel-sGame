// Modulo "yard": il cortile (tappa 22). Regole pure, uguali sul server e sui telefoni.
// Un secondo posto accanto alla stanza: prato, staccionata, cielo vero (ora, meteo e stagione della coppia).
// Il posto è condiviso: s.yard.place = 'casa' | 'yard', e tutti e due i telefoni vedono lo stesso.
// In cortile: l'altalena (in due va più in alto), la piscinetta (d'inverno è ghiacciata, a metà stagione coperta),
// la sabbiera (a volte un piccolo tesoro, con la scala di js/rarity.js) e gli animaletti che passano.
// Chi passa lo decide l'orologio: fasce di SLOT minuti, ora del giorno, stagione e meteo, e il "sale" del nido.
// Niente Math.random: le scoperte usano S.rnd(s), le visite un hash (uguale ovunque, senza toccare lo stato).
// Stato (creato pigramente): s.yard = { place, at, by, visits, swing: { pushes, t0, session, duo }, met, found, day }.
// L'arredamento del cortile è nel modulo home (s.home.out): vedi js/features/home.js.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as H from './home.js';
import { hashStr } from './duo.js';
import { nestSalt } from './shop.js';
import * as SN from './seasons.js';

// ---------- l'altalena ----------
// Ogni spinta aggiunge ampiezza (gradi) che poi si spegne piano. Se l'altro ha spinto da poco: spinta in due, più forte.
export const SWING = {
  period: 2400,      // ms di un'oscillazione intera
  tau: 4500,         // quanto in fretta si ferma (ms)
  base: 9, duoBase: 15,
  max: 26, duoMax: 40,
  duoWindow: 3500,   // due spinte di persone diverse entro questo tempo = in due
  gap: 600,          // una spinta a testa ogni tanto (non a raffica)
  session: 9000,     // dopo così tanto senza spinte si scende
  keep: 20000,
  coinsPerDay: 3,
};
// ---------- la piscinetta e la sabbiera ----------
export const POOL = { coinsPerDay: 2, carePerDay: 3 };
export const DIG = { findChance: 0.3, findsPerDay: 2, carePerDay: 2 };
// I tesori della sabbiera (r: c, u, r, v, l come la passeggiata). Si trovano solo scavando qui.
export const SAND = [
  { id: 'sassolino', label: 'Sassolino colorato', r: 'c' },
  { id: 'formina', label: 'Formina a stella', r: 'c' },
  { id: 'tappo', label: 'Tappo a corona', r: 'c' },
  { id: 'paletta', label: 'Paletta rossa', r: 'c' },
  { id: 'biglia_az', label: 'Biglia azzurra', r: 'u' },
  { id: 'osso', label: 'Ossicino di gomma', r: 'u' },
  { id: 'spirale', label: 'Conchiglia a spirale', r: 'u' },
  { id: 'dino_plastica', label: 'Dinosauro di plastica', r: 'r' },
  { id: 'anello', label: 'Anello di caramella', r: 'r' },
  { id: 'argento', label: 'Moneta d\'argento', r: 'r' },
  { id: 'chiave_vecchia', label: 'Chiave arrugginita', r: 'v' },
  { id: 'mappa', label: 'Mappa del tesoro', r: 'v' },
  { id: 'scrigno', label: 'Scrigno minuscolo', r: 'l' },
];
export const SAND_BY = Object.fromEntries(SAND.map(x => [x.id, x]));
export const sandRarity = (x) => R.norm(x && x.r);
// Probabilità della rarità di un ritrovamento (pesi per R.roll).
export const SAND_ODDS = { [R.COMMON]: 60, [R.UNCOMMON]: 26, [R.RARE]: 10.5, [R.VERY_RARE]: 3, [R.LEGENDARY]: 0.5 };
const SAND_COINS = { 2: 2, 3: 4, 4: 8 };

// ---------- gli animaletti che passano ----------
export const SLOT = 8 * S.MIN;
export const MAX_VISITORS = 3;
// p(e, x) = probabilità di passare in una fascia (0 = mai in queste condizioni). zone = dove si mette.
export const VISITORS = {
  farfalla: { name: 'Farfalla', un: 'una farfalla', zone: 'air', p: (e) => (e.day && !e.wet && !e.snow && (e.season === 'spring' || e.season === 'summer') ? 0.55 : 0) },
  scoiattolo: { name: 'Scoiattolo', un: 'uno scoiattolo', zone: 'fence', p: (e) => (e.day && !e.wet && e.season !== 'winter' ? (e.season === 'autumn' ? 0.45 : 0.25) : 0) },
  passerotto: { name: 'Passerotto', un: 'un passerotto', zone: 'fence', p: (e, x) => (e.day && !e.storm && !e.snow && e.season !== 'winter' ? 0.3 + (x.birdhouse ? 0.25 : 0) : 0) },
  pettirosso: { name: 'Pettirosso', un: 'un pettirosso', zone: 'fence', p: (e, x) => (e.day && !e.storm && e.season === 'winter' ? 0.42 + (x.birdhouse ? 0.25 : 0) : 0) },
  riccio: { name: 'Riccio', un: 'un riccio', zone: 'ground', p: (e) => (e.night && !e.storm && e.season !== 'winter' ? 0.5 : 0) },
  gufo: { name: 'Gufetto', un: 'un gufetto', zone: 'tree', p: (e) => (e.night && (e.season === 'autumn' || e.season === 'winter') ? 0.45 : 0) },
  lucciole: { name: 'Lucciole', un: 'le lucciole', zone: 'air', p: (e) => (e.night && !e.wet && e.season === 'summer' ? 0.7 : 0) },
  ranocchio: { name: 'Ranocchio', un: 'un ranocchio', zone: 'pool', p: (e) => (e.wet && !e.night && e.season !== 'winter' ? 0.6 : 0) },
};
export const VISITOR_IDS = Object.keys(VISITORS);
const SPOTS = {
  air: [[96, 290], [160, 262], [228, 300], [300, 276], [130, 318]],
  fence: [[78, 346], [134, 346], [212, 346], [268, 346], [352, 346]],
  ground: [[68, 474], [214, 478], [356, 472]],
  tree: [[112, 188], [62, 160]],
  pool: [[244, 478], [340, 480]],
};

const clamp = (v) => Math.max(0, Math.min(100, v));
const no = (say, anim = 'neutral', extra) => S.res(false, say, anim, extra);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';
const pick = (list, t) => list[Math.abs(Math.floor(t / 997)) % list.length];
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

// ---------- lo stato ----------
export function yardOf(s) {
  const y = s.yard = obj(s.yard);
  if (y.place !== 'yard') y.place = 'casa';
  const sw = obj(y.swing);
  sw.pushes = Array.isArray(sw.pushes) ? sw.pushes : [];
  y.swing = sw;
  y.met = obj(y.met);
  y.found = obj(y.found);
  y.day = obj(y.day);
  return y;
}
// Dove si vede il cucciolo adesso. Senza cucciolo (uovo, giardino dei ricordi) si sta in casa.
export const placeOf = (s) => (s && s.phase === 'pet' && s.pet && s.yard && s.yard.place === 'yard' ? 'yard' : 'casa');
export const inYard = (s) => placeOf(s) === 'yard';
// I contatori del giorno (fuso della coppia).
function today(s, t) {
  const y = yardOf(s), key = S.dateKey(t, s.tz);
  if (y.day.key !== key) y.day = { key, swing: 0, pool: 0, poolCare: 0, dig: 0, finds: 0, greet: [], coins: 0 };
  y.day.greet = Array.isArray(y.day.greet) ? y.day.greet : [];
  return y.day;
}

// L'ora, la stagione e il meteo del cortile (come la finestra della stanza).
// opt.fake: anche il tempo finto delle stagioni quando non c'è una città (per gli animaletti di passaggio);
// la piscinetta segue solo il tempo vero, come prima.
export function envAt(s, t, opt = {}) {
  const tz = s && s.tz;
  const h = S.hourOf(t, tz), m = +S.dateKey(t, tz).slice(5, 7);
  const season = m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
  // il tempo vero se c'è una città; con opt.fake, altrimenti quello finto ma credibile delle stagioni (uguale su telefoni e server)
  const w = s ? (opt.fake ? SN.weatherAt(s, t) : S.currentWeather(s, t)) : null;
  const wk = w ? w.kind : null;
  return {
    h, m, season, wk, temp: w && Number.isFinite(w.temp) ? w.temp : null,
    day: h >= 6.5 && h < 20, night: h >= 21 || h < 5.5,
    wet: wk === 'rain' || wk === 'storm', storm: wk === 'storm', snow: wk === 'snow',
  };
}

// La piscinetta: 'open' (si fa il bagno), 'covered' (coperta col telo: troppo freddo) o 'frozen' (ghiacciata).
export function poolState(s, t) {
  const e = envAt(s, t);
  if (e.snow || (e.temp !== null && e.temp <= 1)) return 'frozen';
  if (e.season === 'winter') return e.temp !== null && e.temp >= 6 ? 'covered' : 'frozen';
  if (e.storm) return 'covered';
  if (e.temp !== null) return e.temp >= 21 ? 'open' : 'covered';
  return e.m >= 5 && e.m <= 9 ? 'open' : 'covered';
}

// Chi passa in cortile adesso: sempre lo stesso per lo stesso nido e la stessa fascia di tempo.
export function visitorsAt(s, t) {
  const e = envAt(s, t, { fake: true }), slot = Math.floor(t / SLOT), salt = nestSalt(s);
  const x = { birdhouse: H.outOf(s).items.some(i => i.id === 'casetta_uccelli') };
  const out = [];
  for (const kind of VISITOR_IDS) {
    const p = VISITORS[kind].p(e, x);
    if (!(p > 0)) continue;
    const r = hashStr(`${salt}|${kind}|${slot}`) / 4294967296;
    if (r >= p) continue;
    const spots = SPOTS[VISITORS[kind].zone];
    const k = hashStr(`${slot}|${kind}|spot|${salt}`);
    const [sx, sy] = spots[k % spots.length];
    out.push({ kind, x: sx, y: sy, slot, r, seed: k % 1000, flip: (k >> 10) % 2 === 1 });
  }
  // al massimo tre alla volta, e mai due nello stesso posto
  out.sort((a, b) => a.r - b.r);
  const kept = [];
  for (const v of out) {
    if (kept.length >= MAX_VISITORS) break;
    if (kept.some(o => Math.abs(o.x - v.x) < 30 && Math.abs(o.y - v.y) < 30)) continue;
    kept.push(v);
  }
  return kept;
}
export function visitorHere(s, t, kind) {
  // un po' di tolleranza a cavallo tra due fasce (gli orologi dei telefoni non sono perfetti)
  return [t, t - 40e3, t + 20e3].some(x => visitorsAt(s, x).some(v => v.kind === kind));
}

// ---------- l'altalena: quanto va in alto ----------
export function swingOf(s) { return (s && s.yard && s.yard.swing && Array.isArray(s.yard.swing.pushes)) ? s.yard.swing : { pushes: [], t0: 0 }; }
// L'ampiezza (gradi) adesso: le spinte si sommano, poi si spegne piano.
export function swingAmp(s, t) {
  const sw = swingOf(s);
  let amp = 0, last = 0;
  for (const p of sw.pushes) {
    if (p.at > t) break;
    if (last) amp *= Math.exp(-(p.at - last) / SWING.tau);
    amp = Math.min(p.duo ? SWING.duoMax : SWING.max, amp + (p.duo ? SWING.duoBase : SWING.base));
    last = p.at;
  }
  return last ? amp * Math.exp(-(t - last) / SWING.tau) : 0;
}
export function swingActive(s, t) {
  if (!inYard(s)) return false;
  const sw = swingOf(s), last = sw.pushes[sw.pushes.length - 1];
  return !!last && t - last.at < SWING.session && t >= last.at - 5000;
}
// L'angolo (gradi) dell'altalena: uguale sui due telefoni, che hanno lo stesso orologio del server.
export function swingAngle(s, t) {
  const amp = swingAmp(s, t);
  if (amp < 0.3) return 0;
  return amp * Math.sin(2 * Math.PI * (t - (swingOf(s).t0 || 0)) / SWING.period);
}

// ---------- azioni ----------
// Si può fare qualcosa in cortile?
function ready(s, t) {
  const r = S.petReady(s);
  if (r) return s.pet && s.pet.away && s.pet.away.kind ? no('È fuori: aspettate che torni.') : r;
  const p = s.pet;
  if (!inYard(s)) return no('Prima uscite in cortile.');
  if (p.asleep) return no('Zzz… sta dormendo.', 'sleep');
  if (p.sick) return no('Non sta bene: oggi niente giochi in cortile.', 'sick');
  if (p.energy < 10) return no('È stanchissimo: meglio riposare un po\'.', 'tired');
  return null;
}
const recent = (list, t, ms) => (Array.isArray(list) ? list : []).filter(x => t - x < ms && x <= t);

const OUT_LINES = ['Che bello, fuori!', 'Aria fresca!', 'Evviva, il cortile!', 'Andiamo a giocare fuori!'];
const IN_LINES = ['Casa dolce casa.', 'Si rientra!', 'Torniamo dentro.'];
const SWING_LINES = ['Wiii!', 'Più in alto!', 'Ah ah ah!', 'Che bello volare!', 'Ancora, ancora!'];
const DUO_LINES = ['In due! Volo fino al cielo!', 'Wiiiii! Tutti e due!', 'Così in alto non ero mai andato!'];
const DIG_LINES = ['Scava scava…', 'Solo sabbia. Riproviamo!', 'Una buca bellissima!', 'Sabbia dappertutto!'];

function go(s, t, a, by) {
  const to = a && a.to === 'yard' ? 'yard' : a && a.to === 'casa' ? 'casa' : null;
  if (!to) return no('Dove andiamo?');
  if (s.phase !== 'pet' || !s.pet) return no('Il cucciolo non c\'è ancora.');
  const p = s.pet;
  if (p.away) return no(p.away.kind ? 'È fuori: aspettate che torni.' : 'È dalla nonna.');
  const y = yardOf(s);
  if (y.place === to) return S.res(true, '', 'neutral', { place: to, same: true });
  if (to === 'yard' && p.asleep) return no('Zzz… sta dormendo: lo portate fuori quando si sveglia.', 'sleep');
  y.place = to; y.at = t; y.by = by || null;
  if (to === 'casa') {
    y.swing.pushes = [];
    return S.res(true, pick(IN_LINES, t), 'happy', { place: to });
  }
  y.visits = (y.visits || 0) + 1;
  p.lightsOff = false;
  const d = today(s, t);
  if (!d.out) {
    d.out = 1;
    p.mood = clamp(p.mood + 4);
    S.care(s, t, by, 0.5);
    S.log(s, t, `${who(s, by)} ha portato ${p.name} in cortile.`, 'yard', by);
  }
  S.count(p, 'yard');
  S.firstTime(s, 'cortile', t, 'La prima volta in cortile');
  return S.res(true, pick(OUT_LINES, t), 'happy', { place: to });
}

function push(s, t, a, by) {
  const r = ready(s, t);
  if (r) return r;
  const y = yardOf(s), sw = y.swing, p = s.pet;
  sw.pushes = sw.pushes.filter(x => x && t - x.at < SWING.keep && x.at <= t);
  const mine = sw.pushes.filter(x => x.by === by);
  if (mine.length && t - mine[mine.length - 1].at < SWING.gap) return no('', 'neutral', { tooFast: true });
  const last = sw.pushes[sw.pushes.length - 1];
  const fresh = !last || t - last.at > SWING.session;
  if (fresh) { sw.t0 = t; sw.session = (sw.session || 0) + 1; sw.duo = false; }
  const duo = sw.pushes.some(x => x.by !== by && t - x.at <= SWING.duoWindow);
  sw.pushes.push({ by: by || null, at: t, duo });
  if (sw.pushes.length > 12) sw.pushes.splice(0, sw.pushes.length - 12);
  p.mood = clamp(p.mood + (duo ? 1.5 : 0.8));
  p.energy = clamp(p.energy - 0.25);
  let coins = 0, ended = false;
  if (fresh) {
    ended = true;
    S.care(s, t, by, 1);
    S.count(p, 'swing');
    const d = today(s, t);
    if (d.swing < SWING.coinsPerDay) { d.swing++; coins = S.earn(s, 1); }
    S.firstTime(s, 'altalena', t, 'La prima volta sull\'altalena');
  }
  if (duo && !sw.duo) {
    sw.duo = true; ended = true;
    p.mood = clamp(p.mood + 6);
    S.care(s, t, by, 1);
    const other = sw.pushes.find(x => x.by && x.by !== by && t - x.at <= SWING.duoWindow);
    S.log(s, t, `${who(s, by)} e ${other ? who(s, other.by) : 'l\'altro'} hanno spinto insieme l'altalena di ${p.name}: altissimo!`, 'yard', by);
    S.firstTime(s, 'altalena.duo', t, 'In due sull\'altalena: più in alto che mai');
  }
  // ended: lo stato intero va anche all'altro telefono (le spinte normali viaggiano leggere)
  return S.res(true, duo ? pick(DUO_LINES, t) : pick(SWING_LINES, t), duo ? 'love' : 'happy', { amp: Math.round(swingAmp(s, t)), duo, coins, ended: ended || undefined });
}

function splash(s, t, a, by) {
  const r = ready(s, t);
  if (r) return r;
  const st = poolState(s, t), p = s.pet, sp = S.SPECIES[p.species] || {};
  if (st === 'covered') return no('La piscinetta è coperta: fa troppo freddo per il bagno.', 'neutral', { pool: st });
  const y = yardOf(s), d = today(s, t);
  y.pool = recent(y.pool, t, S.HOUR);
  const k = 1 / (1 + y.pool.length * 0.5);
  y.pool.push(t);
  let coins = 0;
  const reward = () => {
    if (d.poolCare < POOL.carePerDay) { d.poolCare++; S.care(s, t, by, 1); }
    if (d.pool < POOL.coinsPerDay) { d.pool++; coins = S.earn(s, 1); }
  };
  if (st === 'frozen') {
    p.mood = clamp(p.mood + 6 * k);
    p.energy = clamp(p.energy - 2);
    reward();
    S.count(p, 'splash');
    S.firstTime(s, 'cortile.ghiaccio', t, 'La prima scivolata sulla piscinetta ghiacciata');
    return S.res(true, pick(['Wiii, si scivola!', 'Pattino sul ghiaccio!', 'Brr, che freddo… ma che ridere!'], t), 'happy', { pool: st, coins });
  }
  if ((sp.bath || 0) < -1) { // chi odia l'acqua ci mette solo una zampa
    p.mood = clamp(p.mood + 1);
    return S.res(true, 'Mette dentro solo la punta di una zampa… e scappa fuori!', 'sulk', { pool: st, shy: true });
  }
  const float = H.outOf(s).items.some(i => i.id === 'ciambella');
  p.clean = clamp(p.clean + 8);
  p.mood = clamp(p.mood + ((sp.bath || 0) > 0 ? 12 : 8) * k + (float ? 2 : 0));
  p.energy = clamp(p.energy - 4);
  reward();
  S.count(p, 'splash');
  if (!s.firsts['cortile.piscina']) S.log(s, t, `${p.name} ha fatto il primo tuffo nella piscinetta!`, 'yard', by);
  S.firstTime(s, 'cortile.piscina', t, 'Il primo tuffo nella piscinetta');
  const say = float ? pick(['Con la ciambella a paperella!', 'Galleggio come una paperella!'], t)
    : (sp.bath || 0) > 0 ? pick(['Splash! L\'acqua è la mia passione!', 'Che meraviglia, l\'acqua!'], t)
      : pick(['Splash!', 'Che fresco!', 'Schizzi dappertutto!'], t);
  return S.res(true, say, (sp.bath || 0) > 0 ? 'love' : 'happy', { pool: st, float, coins });
}

function rollSand(s, y) {
  const tier = R.roll(S.rnd(s), SAND_ODDS);
  let list = SAND.filter(x => sandRarity(x) === tier);
  if (!list.length) list = SAND.filter(x => sandRarity(x) === R.COMMON);
  const w = list.map(x => (y.found[x.id] ? 1 : 3));
  let r = S.rnd(s) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((r -= w[i]) < 0) return list[i];
  return list[list.length - 1];
}
function dig(s, t, a, by) {
  const r = ready(s, t);
  if (r) return r;
  const y = yardOf(s), d = today(s, t), p = s.pet;
  y.digs = recent(y.digs, t, S.HOUR);
  const k = 1 / (1 + y.digs.length * 0.4);
  y.digs.push(t);
  d.dig++;
  p.clean = clamp(p.clean - 3);
  p.mood = clamp(p.mood + 6 * k);
  p.energy = clamp(p.energy - 3);
  if (d.dig <= DIG.carePerDay) S.care(s, t, by, 1);
  S.count(p, 'dig');
  S.firstTime(s, 'cortile.sabbiera', t, 'La prima buca nella sabbiera');
  let find = null, isNew = false, rarity = null, coins = 0;
  if (d.finds < DIG.findsPerDay && S.rnd(s) < DIG.findChance) {
    const x = rollSand(s, y);
    d.finds++;
    find = x.id; rarity = sandRarity(x);
    const f = y.found[x.id];
    isNew = !f;
    if (f) { f.n++; f.last = t; } else y.found[x.id] = { n: 1, at: t, by: by || null };
    const rk = R.rank(rarity);
    if (SAND_COINS[rk]) coins = S.earn(s, SAND_COINS[rk]);
    S.log(s, t, `${p.name} ha scavato nella sabbiera e ha trovato: ${x.label.toLowerCase()}${rk >= 2 ? ` (${R.label(rarity).toLowerCase()})` : ''}.`, 'yard', by);
    if (isNew && rk >= 3) S.firstTime(s, `sabbiera.${x.id}`, t, `Trovato nella sabbiera: ${x.label}`);
  }
  const fx = find && SAND_BY[find];
  return S.res(true, fx ? `Guardate cosa ho trovato: ${fx.label.toLowerCase()}!` : pick(DIG_LINES, t), fx ? 'love' : 'happy', { find, isNew, rarity, coins });
}

const GREET = {
  farfalla: ['Ciao farfallina!', 'Che colori!'], scoiattolo: ['Ciao scoiattolo! Hai una ghianda?', 'Che codona!'],
  passerotto: ['Cip cip!', 'Ciao passerotto!'], pettirosso: ['Ciao pettirosso! Hai freddo?', 'Che pancino rosso!'],
  riccio: ['Ciao riccio! Non pungermi, eh.', 'Shh, il riccio va a passeggio.'], gufo: ['Uh uh! Ciao gufetto!', 'Che occhioni!'],
  lucciole: ['Le lucciole! Sembrano stelline.', 'Ne prendo una… no, la lascio volare.'], ranocchio: ['Cra cra!', 'Un ranocchio in piscina!'],
};
function greet(s, t, a, by) {
  const kind = a && a.kind;
  if (typeof kind !== 'string' || !VISITORS[kind]) return no('Chi?');
  if (s.phase !== 'pet' || !s.pet || s.pet.away) return no('Il cucciolo non c\'è.');
  if (!inYard(s)) return no('Prima uscite in cortile.');
  if (!visitorHere(s, t, kind)) return no('È già andato via!', 'neutral', { gone: true });
  const y = yardOf(s), d = today(s, t), p = s.pet, v = VISITORS[kind];
  const m = y.met[kind] = obj(y.met[kind]);
  const isNew = !m.n;
  m.n = (m.n || 0) + 1; m.last = t;
  if (isNew) { m.at = t; m.by = by || null; }
  let coins = 0;
  if (!d.greet.includes(kind)) {
    d.greet.push(kind);
    if (!p.asleep) { p.mood = clamp(p.mood + 3); S.care(s, t, by, 0.5); }
    if (d.greet.length <= 3) coins = S.earn(s, 1);
  }
  if (isNew) {
    S.firstTime(s, `cortile.${kind}`, t, `In cortile è passato ${v.un}`);
    S.log(s, t, `In cortile è passato ${v.un}: ${p.name} l'ha salutato.`, 'yard', by);
  }
  return S.res(true, p.asleep ? '' : pick(GREET[kind] || ['Ciao!'], t), p.asleep ? 'sleep' : 'happy', { kind, isNew, coins });
}

// Di notte rientra a dormire, a meno che in cortile ci sia una cuccia. Dalla nonna si parte da casa.
function settle(s, t) {
  const y = s.yard, p = s.pet;
  if (!y || y.place !== 'yard' || s.phase !== 'pet' || !p) return;
  const nonna = p.away && !p.away.kind;
  if (!nonna && !(p.asleep && !H.outBed(s))) return;
  y.place = 'casa'; y.at = t; y.by = null;
  if (y.swing) y.swing.pushes = [];
  if (!nonna) S.log(s, t, `${p.name} aveva sonno ed è rientrato in casa a dormire.`, 'sleep');
}

export default {
  id: 'yard',
  actions: { go, push, splash, dig, greet },
  quiet: ['push'],
  tick(s, t) { settle(s, t); },
  onAction(s, t, type) { if (type === 'lights' || type === 'vacation') settle(s, t); },
  onHatch(s) { if (s.yard) { s.yard.place = 'casa'; if (s.yard.swing) s.yard.swing.pushes = []; } },
  notify(s, ev, others) {
    const r = ev.result || {};
    if (ev.type !== 'yard.dig' || !r.ok || !r.find || R.rank(r.rarity) < 3) return [];
    const x = SAND_BY[r.find];
    return others.map(pid => ({ pid, title: 'Un tesoro nella sabbiera', body: `${(s.pet && s.pet.name) || 'Il cucciolo'} ha trovato ${x.label.toLowerCase()} (${R.label(r.rarity).toLowerCase()})!`, tag: 'yard' }));
  },
};
