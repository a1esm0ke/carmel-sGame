// Modulo "beauty": trucco e sfilate. Regole pure, uguali sul server e sui telefoni.
// Stato in s.beauty (creato pigramente):
//   { owned: { id: { by, at } }, look: { at, by, v: { kind: id }, m: [[id, x, y]] } | null, washed,
//     shows: [sfilata], next, day, coins, today }
// Il trucco (look) si disegna nelle coordinate del cucciolo (0..120, vedi js/ui/beauty.js).
// Va via col bagno (lo vede il tick: una voce 'bath' nel diario più nuova del trucco) o da solo dopo due giorni.
// Una sfilata salva abito (dall'armadio, solo lettura) e trucco; l'altra persona la vota con 1-5 cuori, una volta sola.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as W from './wardrobe.js';
import { weekIndex, nestSalt } from './shop.js';

// ---------- il catalogo del trucco ----------
// kind: dove va. Quelli "a zona" (fard, ombretto, labbra, eyeliner, smalto) sono uno per tipo;
// quelli "da posare" (adesivi, neo, brillantini) si mettono toccando o trascinando sul viso.
export const KINDS = {
  blush:   { label: 'Fard', zone: true },
  shadow:  { label: 'Ombretto', zone: true },
  liner:   { label: 'Eyeliner', zone: true },
  lips:    { label: 'Labbra', zone: true },
  nails:   { label: 'Smalto', zone: true },
  sticker: { label: 'Adesivi', zone: false, max: 8 },
  mark:    { label: 'Neo', zone: false, max: 1 },
  glitter: { label: 'Brillantini', zone: false, max: 24 },
};
export const ZONE_KINDS = Object.keys(KINDS).filter(k => KINDS[k].zone);
export const MAX_MARKS = 34;
// Dove si possono posare adesivi e brillantini: sul corpo, nelle coordinate del cucciolo.
export const AREA = { x0: 20, x1: 100, y0: 42, y1: 104 };

// tone: il colore per la "coerenza" della sfilata. season: di stagione. starter: c'è già, gratis.
// months: in vendita solo in quei mesi. legend: solo nelle "settimane di stelle" (una su sei).
export const PRODUCTS = {
  pesca:      { kind: 'blush', name: 'Fard pesca', price: 0, starter: true, color: '#ffa98a', tone: 'rosa' },
  fragola:    { kind: 'blush', name: 'Fard fragola', price: 10, color: '#ff6f91', tone: 'rosa' },
  lampone:    { kind: 'blush', name: 'Fard a cuoricino', price: 22, color: '#e23d78', tone: 'rosa', heart: true },
  lilla:      { kind: 'shadow', name: 'Ombretto lilla', price: 10, color: '#b48ae6', tone: 'viola' },
  cielo:      { kind: 'shadow', name: 'Ombretto cielo', price: 14, color: '#8fd0ff', tone: 'blu' },
  oro:        { kind: 'shadow', name: 'Ombretto dorato', price: 34, color: '#ffc23d', tone: 'oro', shine: true },
  arcobaleno: { kind: 'shadow', name: 'Ombretto arcobaleno', price: 70, color: '#ff8fa8', tone: null, rainbow: true },
  brina:      { kind: 'shadow', name: 'Ombretto brina', price: 55, rarity: R.RARE, months: [12, 1], season: 'winter', color: '#d6f0ff', tone: 'blu', frost: true },
  codina:     { kind: 'liner', name: 'Eyeliner a codina', price: 14, color: '#2b1838', tone: null },
  viola:      { kind: 'liner', name: 'Eyeliner glitter viola', price: 50, color: '#8a5cf6', tone: 'viola', shine: true },
  ciliegia:   { kind: 'lips', name: 'Rossetto ciliegia', price: 12, color: '#e23d3d', tone: 'rosso' },
  prugna:     { kind: 'lips', name: 'Rossetto prugna', price: 18, color: '#9a3d82', tone: 'viola' },
  gloss:      { kind: 'lips', name: 'Lucidalabbra', price: 26, color: '#ff8fa8', tone: 'rosa', gloss: true },
  valentino:  { kind: 'lips', name: 'Rossetto San Valentino', price: 52, rarity: R.RARE, months: [2], season: 'winter', color: '#ff4d7a', tone: 'rosso', gloss: true, hearts: true },
  perla:      { kind: 'lips', name: 'Gloss di perla', price: 130, rarity: R.VERY_RARE, color: '#ffe3ef', tone: 'rosa', gloss: true, pearl: true },
  corallo:    { kind: 'nails', name: 'Smalto corallo', price: 8, color: '#ff7a5c', tone: 'rosso' },
  menta:      { kind: 'nails', name: 'Smalto menta', price: 8, color: '#7fdcb6', tone: 'verde' },
  pois:       { kind: 'nails', name: 'Smalto a pois', price: 20, color: '#ff8fa8', tone: 'rosa', dots: true },
  stelline:   { kind: 'sticker', name: 'Adesivi a stellina', price: 9, color: '#ffc23d', tone: 'oro', shape: 'star' },
  cuoricini:  { kind: 'sticker', name: 'Adesivi a cuore', price: 9, color: '#ff4d7a', tone: 'rosa', shape: 'heart' },
  zucca:      { kind: 'sticker', name: 'Adesivi zucchetta', price: 48, rarity: R.RARE, months: [10], season: 'autumn', color: '#ff9a3d', tone: 'oro', shape: 'pumpkin' },
  neo:        { kind: 'mark', name: 'Neo di bellezza', price: 6, color: '#5a3a4a', tone: null },
  lentiggini: { kind: 'glitter', name: 'Lentiggini glitter', price: 28, color: '#ffc23d', tone: 'oro' },
  polvere:    { kind: 'glitter', name: 'Polvere di stelle', price: 300, rarity: R.LEGENDARY, legend: true, color: '#fff3b0', tone: 'oro', stars: true },
};
export const MUSIC = {
  pop:      { label: 'Pop frizzante' },
  disco:    { label: 'Disco con le lucine' },
  jazz:     { label: 'Jazz da salotto' },
  carillon: { label: 'Carillon dolce' },
};
// I colori degli accessori dell'armadio, per la coerenza (solo lettura: l'armadio è del modulo wardrobe).
const WTONE = {
  lana: 'rosa', berretto: 'blu', fiori: 'rosa', paglia: 'oro', fiocco: 'rosa', cuffie: 'viola', cuoco: null, corona: 'oro',
  natale: 'rosso', cilindro: null, sciarpa: 'rosso', bandana: 'blu', papillon: 'viola', conchiglie: null, campanello: 'oro',
  cuori: 'rosa', sole: null, tondi: null, mascherina: null, monocolo: 'oro', cuore: 'rosa', cerchietto: 'rosa', mago: 'viola',
  stelle: 'oro', salvagente: 'oro', lattea: 'blu', stellati: 'oro',
};

export const SHOW = {
  maxShows: 30,          // le sfilate salvate
  perDay: 6,             // sfilate al giorno
  minEnergy: 15,
  dailyCoins: 6,         // zampette al giorno da trucco e sfilate (vedi BALANCE.md: come i minigiochi)
  showCoins: 2,          // a ogni sfilata
  photoWindow: 30 * S.MIN,
};
export const LOOK_TTL = 2 * S.DAY;
export const LEGEND_EVERY = 6;   // la Polvere di stelle si trova una settimana su sei (mai la stessa della vetrina)
export const MAX_HEARTS = 5, MAX_BONUS = 3;

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export const isProduct = (id) => has(PRODUCTS, id);
export const rarityOf = (id) => (isProduct(id) ? R.ofItem(PRODUCTS[id]) : R.COMMON);
const no = (say, anim = 'neutral') => S.res(false, say, anim);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';
const petName = (s) => (s.pet && s.pet.name) || 'il cucciolo';
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

const EMPTY = Object.freeze({ owned: {}, look: null, shows: [] });
// Per leggere senza toccare lo stato.
export function beautyOf(s) { return (s && s.beauty && s.beauty.owned && Array.isArray(s.beauty.shows)) ? s.beauty : EMPTY; }
function ensure(s) {
  const b = s.beauty;
  if (!b || typeof b !== 'object' || !b.owned || typeof b.owned !== 'object' || !Array.isArray(b.shows)) {
    s.beauty = { owned: {}, look: null, washed: null, shows: [], next: 1, day: null, coins: 0, today: 0 };
  }
  return s.beauty;
}
function daily(s, t) {
  const b = ensure(s), day = S.dateKey(t, s.tz);
  if (b.day !== day) { b.day = day; b.coins = 0; b.today = 0; }
  return b;
}
function earnCapped(s, t, n) {
  const b = daily(s, t);
  const c = S.earn(s, Math.max(0, Math.min(n, SHOW.dailyCoins - b.coins)));
  b.coins += c;
  return c;
}

export const owns = (s, id) => isProduct(id) && (!!PRODUCTS[id].starter || !!beautyOf(s).owned[id]);

// ---------- in vendita adesso? ----------
export function legendWeek(s, t) {
  const n = weekIndex(S.dateKey(t, s.tz)) + (nestSalt(s) % 1000);
  return ((n % LEGEND_EVERY) + LEGEND_EVERY) % LEGEND_EVERY === 3;
}
export function inShop(s, t, id) {
  if (!isProduct(id)) return false;
  const d = PRODUCTS[id];
  if (d.starter) return false;
  if (d.months) return d.months.includes(+S.dateKey(t, s.tz).slice(5, 7));
  if (d.legend) return legendWeek(s, t);
  return true;
}
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export function shopNote(id) {
  const d = PRODUCTS[id];
  if (!d) return '';
  if (d.months) return `Torna a ${MESI[d.months[0] - 1]}`;
  if (d.legend) return 'Torna in una settimana di stelle';
  return '';
}
// Il catalogo per il negozio (reparto Trucco): in ordine di rarità e prezzo.
export function catalog(s, t) {
  return Object.keys(PRODUCTS).filter(id => !PRODUCTS[id].starter)
    .sort((a, b) => R.rank(rarityOf(a)) - R.rank(rarityOf(b)) || PRODUCTS[a].price - PRODUCTS[b].price)
    .map(id => ({ id, ...PRODUCTS[id], rarity: rarityOf(id), owned: owns(s, id), available: inShop(s, t, id), note: shopNote(id) }));
}

function buy(s, t, a, by) {
  const id = a && a.id;
  if (!isProduct(id)) return no('Nel beauty case questo non c\'è.');
  const d = PRODUCTS[id];
  if (owns(s, id)) return no('Ce l\'avete già nel beauty case.');
  if (!inShop(s, t, id)) return no(`${d.name}: ${shopNote(id).toLowerCase() || 'non si trova'}.`);
  if (s.coins < d.price) return no(`Servono ${d.price} zampette: ne avete ${s.coins}.`);
  const b = ensure(s);
  s.coins -= d.price;
  b.owned[id] = { by, at: t };
  const rarity = rarityOf(id);
  S.log(s, t, `${who(s, by)} ha comprato ${d.name.toLowerCase()} per il beauty case.`, 'beauty', by);
  S.firstTime(s, 'trucco.comprato', t, `Il primo trucco nel beauty case: ${d.name.toLowerCase()}`);
  if (rarity === R.LEGENDARY) S.firstTime(s, `leggendario.trucco.${id}`, t, `Trucco leggendario: ${d.name}`);
  return S.res(true, '', 'happy', { id, rarity, price: d.price });
}

// ---------- il trucco ----------
// Pulisce un trucco arrivato dal telefono: solo prodotti vostri, posizioni nell'area, quantità limitate.
// Ritorna { v, m } oppure null se non c'è niente.
export function cleanLook(s, look) {
  if (!look || typeof look !== 'object') return null;
  const v = {}, m = [];
  const src = look.v && typeof look.v === 'object' ? look.v : {};
  for (const k of ZONE_KINDS) {
    const id = src[k];
    if (isProduct(id) && PRODUCTS[id].kind === k && owns(s, id)) v[k] = id;
  }
  const per = {};
  for (const e of Array.isArray(look.m) ? look.m.slice(0, 80) : []) {
    if (!Array.isArray(e) || m.length >= MAX_MARKS) continue;
    const [id, x, y] = e;
    if (!isProduct(id) || KINDS[PRODUCTS[id].kind].zone || !owns(s, id)) continue;
    const kind = PRODUCTS[id].kind;
    if ((per[kind] || 0) >= KINDS[kind].max) continue;
    const nx = Number(x), ny = Number(y);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) continue;
    per[kind] = (per[kind] || 0) + 1;
    m.push([id, Math.round(lim(nx, AREA.x0, AREA.x1)), Math.round(lim(ny, AREA.y0, AREA.y1))]);
  }
  if (!Object.keys(v).length && !m.length) return null;
  return { v, m };
}
export const lookSize = (look) => (look ? Object.keys(look.v || {}).length + new Set((look.m || []).map(e => e[0])).size : 0);
export const lookIds = (look) => (look ? [...new Set([...Object.values(look.v || {}), ...(look.m || []).map(e => e[0])])].filter(isProduct) : []);
export const currentLook = (s) => { const l = beautyOf(s).look; return l && (l.v || l.m) ? l : null; };

function apply(s, t, a, by) {
  const e = S.petReady(s);
  if (e) return e;
  const p = s.pet;
  if (p.asleep) return no('Zzz… sta dormendo: lo truccate quando si sveglia.', 'sleep');
  const b = daily(s, t);
  const look = cleanLook(s, a && a.look);
  if (!look) return clear(s, t, a, by);
  const before = b.look ? JSON.stringify({ v: b.look.v, m: b.look.m }) : '';
  b.look = { at: t, by: by || null, v: look.v, m: look.m };
  b.washed = null;
  if (before === JSON.stringify(look)) return S.res(true, '', 'happy', { look: b.look, same: true });
  b.recent = (b.recent || []).filter(x => t - x < S.HOUR);
  const n = b.recent.length;
  b.recent.push(t);
  p.mood = S.clamp(p.mood + 6 / (1 + n * 0.6));
  S.care(s, t, by, n < 2 ? 2 : 0.5);
  S.count(p, 'trucco');
  const names = lookIds(look).slice(0, 3).map(id => PRODUCTS[id].name.toLowerCase());
  if (n === 0) S.log(s, t, `${who(s, by)} ha truccato ${p.name}: ${names.join(', ')}${lookIds(look).length > 3 ? '…' : ''}.`, 'beauty', by);
  S.firstTime(s, 'trucco', t, `Il primo trucco di ${p.name}`);
  if (lookIds(look).includes('polvere')) S.firstTime(s, 'trucco.polvere', t, `${p.name} coperto di polvere di stelle`);
  return S.res(true, n === 0 ? 'Mi guardo allo specchio… sono bellissimo!' : '', n === 0 ? 'love' : 'happy', { look: b.look });
}
function clear(s, t, a, by) {
  const e = S.petReady(s);
  if (e) return e;
  const b = ensure(s);
  if (!b.look) return S.res(true, '', 'neutral', { look: null });
  b.look = null;
  b.washed = { at: t, why: 'clear', by: by || null };
  S.log(s, t, `${who(s, by)} ha struccato ${petName(s)}.`, 'beauty', by);
  return S.res(true, 'Pulito pulito!', 'happy', { look: null });
}
// Via il trucco (bagno o tempo): niente log del giocatore.
function wash(s, at, why) {
  const b = s.beauty;
  b.look = null;
  b.washed = { at, why };
  S.log(s, at, why === 'bath' ? `Col bagno è andato via il trucco di ${petName(s)}.` : `Il trucco di ${petName(s)} è sbiadito.`, 'beauty');
}
function tick(s, t) {
  const b = s.beauty;
  if (!b || !b.look) return;
  const L = Array.isArray(s.log) ? s.log : [];
  for (let i = L.length - 1; i >= 0 && L[i].at > b.look.at; i--) {
    if (L[i].kind === 'bath') { wash(s, L[i].at, 'bath'); return; }
  }
  if (t - b.look.at >= LOOK_TTL) wash(s, t, 'time');
}

// ---------- le sfilate ----------
export function seasonOf(s, t) { return W.seasonOf(s, t); }
const SEASON_OF = (id) => {
  const d = W.ITEMS[id];
  if (!d) return null;
  if (d.season) return [d.season];
  if (d.warm) return ['winter', 'autumn'];
  if (d.sun) return ['summer', 'spring'];
  return null;
};
// L'abito: per ogni posto un accessorio vostro (dell'armadio) o niente. Senza abito: quello che ha addosso.
export function cleanOutfit(s, o) {
  const w = W.wardrobeOf(s);
  const src = o && typeof o === 'object' ? o : w.wearing;
  const out = {};
  for (const { id: slot } of W.SLOTS) {
    const id = src[slot];
    out[slot] = W.isItem(id) && W.ITEMS[id].slot === slot && w.owned[id] ? id : null;
  }
  return out;
}
// Coerenza di stile: colori intonati, cose di stagione, un look completo. Al massimo MAX_BONUS.
export function coherence(outfit, look, season) {
  const tones = {};
  const add = (tone) => { if (tone) tones[tone] = (tones[tone] || 0) + 1; };
  const items = Object.values(outfit || {}).filter(id => W.isItem(id));
  for (const id of items) add(WTONE[id] || null);
  for (const id of lookIds(look)) add(PRODUCTS[id].tone);
  const top = Math.max(0, ...Object.values(tones));
  const tags = [];
  let bonus = 0;
  if (top >= 3) { bonus += 2; tags.push('tinta'); } else if (top >= 2) bonus += 1;
  const seasonal = [...items.map(SEASON_OF), ...lookIds(look).map(id => (PRODUCTS[id].season ? [PRODUCTS[id].season] : null))].filter(Boolean);
  if (seasonal.length && seasonal.every(list => list.includes(season))) { bonus += 1; tags.push('stagione'); }
  if (items.length === W.SLOTS.length && lookSize(look) >= 3) { bonus += 1; tags.push('completo'); }
  const tone = top >= 2 ? Object.keys(tones).sort((a, b) => tones[b] - tones[a] || (a < b ? -1 : 1))[0] : null;
  return { bonus: Math.min(MAX_BONUS, bonus), tags, tone };
}
export const AWARDS = {
  stella:   'Stella della passerella',
  applausi: 'Applausi a scena aperta',
  tinta:    'Tutto in tinta',
  stagione: 'Moda di stagione',
  polvere:  'Polvere di stelle',
  coraggio: 'Coraggio da vendere',
  debutto:  'Debutto in passerella',
};
// Punteggio: la media dei cuori più il bonus di stile (deterministico: niente caso).
export function scoreOf(show) {
  const vs = Object.values((show && show.votes) || {}).filter(n => Number.isInteger(n));
  if (!vs.length) return null;
  const avg = vs.reduce((a, b) => a + b, 0) / vs.length;
  return Math.round(avg + (show.bonus || 0));
}
export function awardsOf(show) {
  const sc = scoreOf(show);
  if (sc === null) return [];
  const vs = Object.values(show.votes);
  const out = [];
  if (show.first) out.push('debutto');
  if (sc >= 7) out.push('stella');
  if (vs.some(n => n === MAX_HEARTS)) out.push('applausi');
  for (const tag of show.tags || []) if (tag === 'tinta' || tag === 'stagione') out.push(tag);
  if (lookIds(show.look).includes('polvere')) out.push('polvere');
  if (sc <= 3) out.push('coraggio');
  return out;
}
export const showsOf = (s) => beautyOf(s).shows;
export const findShow = (s, id) => { const n = +id; return Number.isInteger(n) && n > 0 ? showsOf(s).find(x => x.id === n) || null : null; };
// Le sfilate che pid può ancora votare (dell'altra persona, senza il suo voto).
export const toVote = (s, pid) => showsOf(s).filter(x => x.by !== pid && !(x.votes && has(x.votes, pid)) && !!(s.players && s.players[pid]));

function show(s, t, a, by) {
  const e = S.petReady(s);
  if (e) return e;
  const p = s.pet;
  if (p.asleep) return no('Zzz… sta dormendo: niente passerella.', 'sleep');
  if (p.sick) return no('Non si sente bene: la sfilata può aspettare.', 'sick');
  if (p.energy < SHOW.minEnergy) return no('È troppo stanco per sfilare. Prima una nanna!', 'tired');
  const b = daily(s, t);
  if (b.today >= SHOW.perDay) return no(`Per oggi basta passerella: ${SHOW.perDay} sfilate sono tante! Domani di nuovo.`, 'tired');
  const music = a && has(MUSIC, a.music) ? a.music : 'pop';
  const outfit = cleanOutfit(s, a && a.outfit);
  const cur = currentLook(s);
  const look = cur ? { v: { ...cur.v }, m: (cur.m || []).map(x => x.slice()) } : null;
  const c = coherence(outfit, look, seasonOf(s, t));
  const first = !showsOf(s).length && !s.firsts.sfilata;
  const sh = {
    id: b.next || 1, at: t, by: by || null, name: String(p.name || '').slice(0, 40), species: p.species, form: p.form || null,
    outfit, look, music, bonus: c.bonus, tags: c.tags, tone: c.tone, first, votes: {}, score: null, awards: [], coins: 0,
  };
  b.next = sh.id + 1;
  b.shows.push(sh);
  while (b.shows.length > SHOW.maxShows) b.shows.shift();
  b.today++;
  const n = b.today - 1;
  p.mood = S.clamp(p.mood + 8 / (1 + n * 0.5));
  p.energy = S.clamp(p.energy - 4);
  S.care(s, t, by, n < 2 ? 3 : 1);
  S.count(p, 'sfilata');
  sh.coins = earnCapped(s, t, SHOW.showCoins);
  S.log(s, t, `${p.name} ha sfilato in passerella per ${who(s, by)}, sulle note di ${MUSIC[music].label.toLowerCase()}.`, 'beauty', by);
  S.firstTime(s, 'sfilata', t, `La prima sfilata di ${p.name}`);
  return S.res(true, 'Luci, musica… si va in passerella!', 'love', { show: sh, coins: sh.coins });
}

function vote(s, t, a, by) {
  const sh = findShow(s, a && a.id);
  if (!sh) return no('Questa sfilata non c\'è più.');
  if (!by || !(s.players && s.players[by])) return no('Chi vota?');
  if (sh.by === by) return no('La tua sfilata la vota l\'altra persona!');
  sh.votes = sh.votes || {};
  if (has(sh.votes, by)) return no('Hai già votato questa sfilata.');
  const hearts = Math.round(Number(a.hearts));
  if (!Number.isInteger(hearts) || hearts < 1 || hearts > MAX_HEARTS) return no('Da 1 a 5 cuori.');
  sh.votes[by] = hearts;
  sh.votedAt = t;
  sh.score = scoreOf(sh);
  sh.awards = awardsOf(sh);
  const coins = earnCapped(s, t, sh.score >= 7 ? 3 : sh.score >= 5 ? 2 : 1);
  sh.coins = (sh.coins || 0) + coins;
  const name = sh.name || petName(s);
  const p = s.phase === 'pet' && s.pet && !s.pet.away ? s.pet : null;
  if (p && hearts >= 3) p.mood = S.clamp(p.mood + (hearts >= 4 ? 6 : 3));
  if (p) S.care(s, t, by, 2);
  S.log(s, t, `${who(s, by)} ha dato ${hearts} ${hearts === 1 ? 'cuore' : 'cuori'} alla sfilata di ${name}${sh.awards.includes('stella') ? ': Stella della passerella!' : '.'}`, 'beauty', by);
  if (sh.awards.includes('stella')) S.firstTime(s, 'sfilata.stella', t, `${name}, Stella della passerella`);
  if (hearts === MAX_HEARTS) S.firstTime(s, 'sfilata.cinque', t, `Cinque cuori in passerella per ${name}`);
  if (sh.tags.includes('tinta')) S.firstTime(s, 'sfilata.tinta', t, `Una sfilata tutta in tinta`);
  return S.res(true, hearts >= 4 ? 'Grazie grazie! Faccio un inchino.' : '', hearts >= 4 ? 'love' : 'happy',
    { id: sh.id, hearts, score: sh.score, awards: sh.awards, coins, show: sh });
}

// ---------- per le foto (modulo photos) ----------
// Il trucco del momento; con show: l'abito e il trucco di una sfilata appena fatta (e la passerella).
export function photoBits(s, t, showId) {
  const sh = showId !== undefined && showId !== null ? findShow(s, showId) : null;
  if (sh && t - sh.at >= 0 && t - sh.at <= SHOW.photoWindow) {
    return { wear: { ...sh.outfit }, look: sh.look ? { v: { ...sh.look.v }, m: sh.look.m.map(x => x.slice()) } : null, runway: true };
  }
  const l = currentLook(s);
  return { look: l ? { v: { ...l.v }, m: (l.m || []).map(x => x.slice()) } : null };
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok) return [];
  const name = petName(s);
  if (ev.type === 'beauty.show') {
    return others.map(pid => ({ pid, title: 'Sfilata!', body: `${name} ha sfilato per ${who(s, ev.by)}: tocca a te votare`, tag: 'beauty' }));
  }
  if (ev.type === 'beauty.vote') {
    return others.map(pid => ({ pid, title: 'Il voto della sfilata', body: `${who(s, ev.by)} ha dato ${r.hearts} cuori a ${name}${(r.awards || []).includes('stella') ? ': Stella della passerella!' : ''}`, tag: 'beauty' }));
  }
  return [];
}
function onVisit(s, t, by) {
  const n = toVote(s, by).length;
  return n ? (n === 1 ? 'C\'è una sfilata da votare nel Diario!' : `Ci sono ${n} sfilate da votare nel Diario!`) : null;
}
function onHatch(s) { if (s.beauty) s.beauty.look = null; }

export default {
  id: 'beauty',
  actions: {
    // { id } compra un prodotto per il beauty case
    buy,
    // { look: { v: { blush, shadow, liner, lips, nails }, m: [[id, x, y]] } } trucca il cucciolo (vuoto = strucca)
    apply,
    // strucca
    clear,
    // { outfit: { testa, collo, viso }, music } una sfilata con il trucco del momento
    show,
    // { id, hearts: 1..5 } il voto dell'altra persona, una volta sola
    vote,
  },
  quiet: [],
  tick,
  notify,
  onVisit,
  onHatch,
};
