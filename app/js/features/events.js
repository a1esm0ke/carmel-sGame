// Modulo "events": Feste e missioni. Regole pure (server e telefoni): niente Math.random, niente Date.now.
//
// 1) Il calendario delle feste (date nel fuso della coppia, S.dateKey(t, s.tz)):
//    Capodanno (27 dic – 2 gen), San Valentino (8–14 feb), Carnevale (giovedì grasso – martedì grasso,
//    da Pasqua − 52 a Pasqua − 47), Pasqua (martedì santo – Pasquetta), Ferragosto (12–18 ago),
//    Halloween (25–31 ott), Natale (1–26 dic), e il primo giorno di ogni stagione (equinozi e solstizi
//    veri, calcolati all'ora giusta e poi portati nel fuso della coppia; durano 3 giorni).
//    Ogni festa: decorazioni nella stanza (interfaccia), un'attività a tema, un ricordo da collezione
//    (scala di rarità unica, js/rarity.js) e una voce nell'album (s.firsts['feste.<id>:<anno>']).
// 2) Le missioni della settimana (settimana ISO): 3 missioni scelte da un elenco di ~45, uguali sui due
//    telefoni (settimana + nido). Il progresso si conta leggendo le righe nuove del diario (s.log) dopo
//    l'ultima lettura (cursore { at, n }), nel tick e nelle azioni. Mai punizioni: scadono e basta.
//    Tutte e tre ritirate = la medaglia della settimana (e a volte un adesivo raro).
//
// Stato: s.events = {
//   v, cur: { at, n },                 // fin dove abbiamo letto il diario
//   day,                               // l'ultimo giorno controllato (per le pulizie)
//   week: { id: 'AAAA-Wnn', list: [{ id, p, done, claimed, by?, set?, days? }], medal },
//   act: { '<festa>:<anno>': { days: { pid: giorno }, n: { pid }, eggs: { day, got: [] }, adv: { pid: { doors: { n: t }, day } }, gift: { pid: t } } },
//   keeps: { '<festa>:<anno>': { id, year, name, rarity, at, by } },   // i Ricordi delle feste
//   medals: { 'AAAA-Wnn': { at, ids, sticker } }, stickers: { id: { at, n } }, greet: { pid: chiave } }
//
// Zampette (vedi BALANCE.md, da aggiungere lì): missioni 5 / 8 / 10, medaglia +10 → al massimo 33 a settimana
// (≈ 4,7 al giorno, se si fanno tutte). Feste: attività 2 a testa al giorno (dolcetto 2, scherzetto 0),
// uova di Pasqua 1 l'una (5 al giorno, in due), Avvento 2 a porticina a testa (dal 2027), regalo di Natale 10 a testa,
// ricordo della festa +5 una volta. In media sull'anno le feste valgono ≈ 1,5 zampette al giorno.
// Totale ≈ +6 al giorno per una coppia tipica (su ≈ 51): un extra piccolo.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import { hashStr } from './duo.js';
import { isoWeek, nestSalt } from './shop.js';
import { wardrobeOf } from './wardrobe.js';
import * as LV from './levels.js';

export const COINS = { play: 2, egg: 1, advent: 2, gift: 10, keep: 5, tier: { 1: 5, 2: 8, 3: 10 }, medal: 10 };
export const EGGS = 5;              // uova nascoste al giorno a Pasqua
export const STICKER_ODDS = 0.25;   // una medaglia su 4 porta anche un adesivo
const MAX_MEDALS = 200;

const no = (say, anim = 'neutral') => S.res(false, say, anim);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';
const petName = (s) => (s.pet && s.pet.name) || 'il cucciolo';
const pids = (s) => Object.keys(s.players || {});
const has = Object.prototype.hasOwnProperty;
const u32 = (str) => hashStr(str) / 4294967296;

// ---------- date ----------
const dnum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / S.DAY);
export const keyOf = (n) => new Date(n * S.DAY).toISOString().slice(0, 10);
export const numOf = (key) => { const [y, m, d] = String(key).split('-').map(Number); return dnum(y, m, d); };

// Pasqua (domenica), algoritmo gregoriano anonimo (Meeus/Jones/Butcher). Ritorna 'AAAA-MM-GG'.
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return keyOf(dnum(y, month, day));
}
// Martedì grasso: 47 giorni prima di Pasqua.
export const carnevale = (y) => keyOf(numOf(easter(y)) - 47);

// Equinozi e solstizi (Meeus, cap. 27): k = 0 marzo, 1 giugno, 2 settembre, 3 dicembre. Ritorna ms (UTC).
const SEASON_TERMS = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
  [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
  [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
  [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
  [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];
const SEASON_BASE = [
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.00030],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
];
export function seasonStart(y, k) {
  const Y = (y - 2000) / 1000, c = SEASON_BASE[k];
  const jde0 = c[0] + c[1] * Y + c[2] * Y * Y + c[3] * Y ** 3 + c[4] * Y ** 4;
  const T = (jde0 - 2451545.0) / 36525, rad = Math.PI / 180;
  const W = (35999.373 * T - 2.47) * rad;
  const dl = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W);
  let sum = 0;
  for (const [A, B, C] of SEASON_TERMS) sum += A * Math.cos((B + C * T) * rad);
  const jde = jde0 + 0.00001 * sum / dl;
  return Math.round((jde - 2440587.5) * S.DAY - 69e3); // TT → UTC (ΔT ≈ 69 s)
}
export const seasonDay = (y, k, tz) => S.dateKey(seasonStart(y, k), tz);

// ---------- le feste ----------
const C = R.COMMON, U = R.UNCOMMON, RA = R.RARE;
export const EVENTS = {
  natale: { name: 'Natale', kind: 'xmas', prio: 0, keep: { name: 'Pallina di vetro', rarity: RA },
    desc: 'L\'albero sul davanzale e, il 25 e il 26 dicembre, un regalo per ciascuno sotto l\'albero.',
    greet: 'È arrivato il Natale in casa: c\'è l\'albero sul davanzale!', peakGreet: 'Buon Natale! Sotto l\'albero c\'è un regalo per te.',
    // dal 1° al 24 dicembre, negli anni con le porticine (ADVENT_FROM): vedi textOf
    descAdvent: 'Dal 1° dicembre: il calendario dell\'Avvento, una porticina al giorno a testa, e l\'albero sul davanzale. Il 25 c\'è un regalo per ciascuno.',
    greetAdvent: 'È arrivato il Natale in casa: c\'è il calendario dell\'Avvento!' },
  capodanno: { name: 'Capodanno', kind: 'tap', prio: 1, keep: { name: 'Stella filante', rarity: U }, btn: 'Accendi le stelline',
    desc: 'Una settimana per salutare l\'anno nuovo, con stelline e fuochi alla finestra.',
    say: 'Buon anno! Che luccichio!', log: (w, p) => `${w} ha acceso le stelline con ${p} per l'anno nuovo.`,
    greet: 'Si saluta l\'anno nuovo: stelline e fuochi alla finestra!', peakGreet: 'Buon anno! Il primo giorno dell\'anno, tutti e tre insieme.' },
  pasqua: { name: 'Pasqua', kind: 'hunt', prio: 2, keep: { name: 'Uovo dipinto', rarity: RA },
    desc: 'Ogni giorno ci sono 5 ovetti nascosti nella stanza: toccateli per raccoglierli. Trovateli tutti e cinque!',
    greet: 'È Pasqua: ci sono ovetti nascosti nella stanza!', peakGreet: 'Buona Pasqua! Oggi gli ovetti sono ancora più colorati.' },
  carnevale: { name: 'Carnevale', kind: 'tap', prio: 3, keep: { name: 'Mascherina', rarity: U }, btn: 'Lancia i coriandoli',
    desc: 'Da giovedì grasso a martedì grasso: mascherina, coriandoli e stelle filanti.',
    say: 'Coriandoli! A Carnevale ogni scherzo vale!', log: (w, p) => `${w} ha lanciato i coriandoli con ${p}.`,
    greet: 'È Carnevale! Ha messo la mascherina.', peakGreet: 'Martedì grasso: l\'ultimo giorno di Carnevale!' },
  sanvalentino: { name: 'San Valentino', kind: 'pair', prio: 4, keep: { name: 'Cuore di vetro', rarity: RA }, btn: 'Manda un cuore',
    desc: 'La settimana degli innamorati: mandatevi un cuore, tutti e due. Lui fa da postino.',
    say: 'Un cuore! Lo porto io!', log: (w, p) => `${w} ha mandato un cuore di San Valentino: l'ha portato ${p}.`,
    greet: 'Settimana di San Valentino: mandatevi un cuore, tutti e due.', peakGreet: 'Buon San Valentino a voi due!' },
  halloween: { name: 'Halloween', kind: 'knock', prio: 5, keep: { name: 'Zucchetta', rarity: RA }, btn: 'Dolcetto o scherzetto?',
    desc: 'Si traveste da pipistrello e bussa alla porta: dolcetto o scherzetto? Una volta al giorno a testa.',
    log: (w, p, sweet) => sweet ? `${p} ha bussato con ${w}: dolcetto!` : `${p} ha bussato con ${w}: scherzetto!`,
    greet: 'Settimana di Halloween: ha il costume da pipistrello!', peakGreet: 'È Halloween! Dolcetto o scherzetto?' },
  ferragosto: { name: 'Ferragosto', kind: 'tap', prio: 6, keep: { name: 'Fetta d\'anguria', rarity: U }, btn: 'Taglia l\'anguria',
    desc: 'La settimana di Ferragosto: bandierine, anguria fresca e niente fretta.',
    say: 'Anguria! Fresca fresca!', log: (w, p) => `${w} ha tagliato l'anguria con ${p}.`,
    greet: 'Arriva Ferragosto: anguria per tutti!', peakGreet: 'Buon Ferragosto!' },
  primavera: { name: 'Primavera', kind: 'tap', prio: 7, season: 0, keep: { name: 'Primula', rarity: C }, btn: 'Saluta la primavera',
    desc: 'Il primo giorno di primavera (e i due dopo).', say: 'Fiori! È primavera!', log: (w, p) => `${w} e ${p} hanno salutato la primavera.`,
    greet: 'Oggi comincia la primavera!' },
  estate: { name: 'Estate', kind: 'tap', prio: 7, season: 1, keep: { name: 'Girasole', rarity: C }, btn: 'Saluta l\'estate',
    desc: 'Il primo giorno d\'estate (e i due dopo).', say: 'Che caldo! È estate!', log: (w, p) => `${w} e ${p} hanno salutato l'estate.`,
    greet: 'Oggi comincia l\'estate!' },
  autunno: { name: 'Autunno', kind: 'tap', prio: 7, season: 2, keep: { name: 'Foglia d\'acero', rarity: C }, btn: 'Saluta l\'autunno',
    desc: 'Il primo giorno d\'autunno (e i due dopo).', say: 'Foglie! Scrocchiano!', log: (w, p) => `${w} e ${p} hanno salutato l'autunno.`,
    greet: 'Oggi comincia l\'autunno!' },
  inverno: { name: 'Inverno', kind: 'tap', prio: 7, season: 3, keep: { name: 'Fiocco di neve', rarity: C }, btn: 'Saluta l\'inverno',
    desc: 'Il primo giorno d\'inverno (e i due dopo).', say: 'Brr! È inverno!', log: (w, p) => `${w} e ${p} hanno salutato l'inverno.`,
    greet: 'Oggi comincia l\'inverno!' },
};
export const EVENT_IDS = Object.keys(EVENTS);

// Le feste con "anno" y (Capodanno y = quello che comincia il 1° gennaio di y). Giorni come numeri.
export function occurrences(y, tz) {
  const out = [];
  const add = (id, start, end, peak) => out.push({ id, year: y, key: `${id}:${y}`, start, end, peak });
  add('capodanno', dnum(y - 1, 12, 27), dnum(y, 1, 2), dnum(y, 1, 1));
  add('sanvalentino', dnum(y, 2, 8), dnum(y, 2, 14), dnum(y, 2, 14));
  const e = numOf(easter(y));
  add('carnevale', e - 52, e - 47, e - 47);
  add('pasqua', e - 5, e + 1, e);
  add('ferragosto', dnum(y, 8, 12), dnum(y, 8, 18), dnum(y, 8, 15));
  add('halloween', dnum(y, 10, 25), dnum(y, 10, 31), dnum(y, 10, 31));
  add('natale', dnum(y, 12, 1), dnum(y, 12, 26), dnum(y, 12, 25));
  for (const id of ['primavera', 'estate', 'autunno', 'inverno']) {
    const d = numOf(seasonDay(y, EVENTS[id].season, tz));
    add(id, d, d + 2, d);
  }
  return out;
}
const decorate = (o, n) => ({ ...o, def: EVENTS[o.id], today: keyOf(n), from: keyOf(o.start), to: keyOf(o.end), peakDay: keyOf(o.peak), isPeak: n === o.peak, dayN: n - o.start + 1, days: o.end - o.start + 1 });

// Le feste di adesso (la più importante per prima).
export function activeAt(dayKey, tz) {
  const n = numOf(dayKey), y = +dayKey.slice(0, 4);
  return [...occurrences(y, tz), ...occurrences(y + 1, tz)]
    .filter(o => o.start <= n && n <= o.end)
    .sort((a, b) => EVENTS[a.id].prio - EVENTS[b.id].prio)
    .map(o => decorate(o, n));
}
export const activeEvents = (s, t) => activeAt(S.dateKey(t, s && s.tz), s && s.tz);
export const activeEvent = (s, t, id) => activeEvents(s, t).find(o => o.id === id) || null;
// Le prossime feste (non ancora cominciate).
export function upcoming(s, t, count = 3) {
  const day = S.dateKey(t, s && s.tz), n = numOf(day), y = +day.slice(0, 4);
  return [...occurrences(y, s && s.tz), ...occurrences(y + 1, s && s.tz)]
    .filter(o => o.start > n).sort((a, b) => a.start - b.start).slice(0, count).map(o => decorate(o, n));
}

// Il ricordo di una festa: di solito quello della festa; una volta su 25 d'oro, una su 200 di stelle.
export function keepFor(s, id, year) {
  const d = EVENTS[id];
  const x = u32(`${id}:${year}|${nestSalt(s)}|ricordo`);
  if (x < 1 / 200) return { name: `${d.keep.name} di stelle`, rarity: R.LEGENDARY, variant: 'stelle' };
  if (x < 1 / 25) return { name: `${d.keep.name} d'oro`, rarity: R.VERY_RARE, variant: 'oro' };
  return { name: d.keep.name, rarity: d.keep.rarity, variant: null };
}

// ---------- adesivi (con le medaglie) ----------
export const STICKERS = [
  { id: 'cuoricino', name: 'Cuoricino', rarity: R.COMMON },
  { id: 'stellina', name: 'Stellina', rarity: R.COMMON },
  { id: 'nuvoletta', name: 'Nuvoletta', rarity: R.COMMON },
  { id: 'fragolina', name: 'Fragolina', rarity: R.COMMON },
  { id: 'arcobaleno', name: 'Arcobaleno', rarity: R.UNCOMMON },
  { id: 'tazza', name: 'Tazza fumante', rarity: R.UNCOMMON },
  { id: 'gattino', name: 'Gattino col fiocco', rarity: R.UNCOMMON },
  { id: 'luna', name: 'Luna dormigliona', rarity: R.RARE },
  { id: 'mongolfiera', name: 'Mongolfiera', rarity: R.RARE },
  { id: 'unicorno', name: 'Unicorno', rarity: R.VERY_RARE },
  { id: 'cometa', name: 'Cometa', rarity: R.VERY_RARE },
  { id: 'zampetta', name: 'Zampetta d\'oro', rarity: R.LEGENDARY },
];
export const STICKER = Object.fromEntries(STICKERS.map(x => [x.id, x]));
const STICKER_WEIGHTS = { [R.COMMON]: 40, [R.UNCOMMON]: 35, [R.RARE]: 18, [R.VERY_RARE]: 6, [R.LEGENDARY]: 1 };
// L'adesivo della medaglia di quella settimana (o null): deciso da settimana e nido.
export function stickerFor(s, week) {
  const salt = nestSalt(s);
  if (u32(`${week}|${salt}|adesivo`) >= STICKER_ODDS) return null;
  const rar = R.roll(u32(`${week}|${salt}|rarita`), STICKER_WEIGHTS);
  const list = STICKERS.filter(x => x.rarity === rar);
  return list[hashStr(`${week}|${salt}|quale`) % list.length].id;
}

// ---------- le missioni ----------
const txt = (e, str) => typeof e.text === 'string' && e.text.includes(str);
const isK = (e, k) => e && e.kind === k;
const cnt = (s, k) => (s.pet && s.pet.counts && s.pet.counts[k]) || 0;
const age = (s) => (s.pet ? (s.t - s.pet.bornAt) / S.DAY : 0);
const owned = (s) => Object.keys(wardrobeOf(s).owned || {}).length;
const wearing = (s) => Object.values(wardrobeOf(s).wearing || {}).some(Boolean);
const bothNamed = (s, e) => { const n = Object.values(s.players || {}).map(p => p.name); return n.length >= 2 && n.every(x => txt(e, x)); };
const M = {
  feed: (e) => isK(e, 'food') && !!e.food,
  dish: (e) => isK(e, 'food') && !!e.dish,
  bath: (e) => isK(e, 'bath'),
  ball: (e) => isK(e, 'play') && (txt(e, 'giocato a palla') || txt(e, 'lanciato la palla')),
  nanna: (e) => isK(e, 'sleep') && !!e.by && txt(e, 'messo a nanna'),
  poop: (e) => isK(e, 'poop') && !!e.by && txt(e, 'ha pulito'),
  bubbles: (e) => isK(e, 'play') && txt(e, 'bolle di sapone'),
  hide: (e) => isK(e, 'play') && (txt(e, 'nascondino') || txt(e, 'ha nascosto un biscotto')),
  xylo: (e) => isK(e, 'play') && (txt(e, 'xilofono') || txt(e, 'Fra Martino')),
  photo: (e) => isK(e, 'photo'),
  note: (e) => isK(e, 'note'),
  wear: (e) => isK(e, 'wardrobe') && !!e.by && txt(e, ' ha messo a '),
  walk: (e) => isK(e, 'walk') && !!e.by && txt(e, 'ha portato'),
  answer: (e) => isK(e, 'duo') && txt(e, 'ha risposto alla domanda del giorno'),
  gym: (e) => isK(e, 'play') && txt(e, 'si è allenato'),
  tug: (e) => isK(e, 'play') && txt(e, 'tira la corda'),
  trucco: (e) => isK(e, 'beauty') && txt(e, 'ha truccato'),
  home: (e) => isK(e, 'home') && !!e.by,
};
const dayOf = (s, e) => S.dateKey(e.at, s.tz);
// tier: 1 facile, 2 media, 3 insieme (servono tutti e due). g = gruppo (mai due dello stesso gruppo in una settimana).
// f = la funzione che serve (js/features/levels.js): una missione su una funzione ancora chiusa per il nido non si propone.
// kind: count (quante volte) | distinct (quante cose diverse) | each (n a testa) | days (giorni in cui l'avete fatto tutti e due).
export const MISSIONS = [
  { id: 'feed6', tier: 1, g: 'feed', n: 6, text: 'Dategli da mangiare 6 volte', m: M.feed },
  { id: 'bath2', tier: 1, g: 'bath', n: 2, text: 'Fategli 2 bagnetti', m: M.bath },
  { id: 'ball3', tier: 1, g: 'ball', n: 3, text: 'Giocate a palla 3 volte', m: M.ball },
  { id: 'nanna3', tier: 1, g: 'nanna', n: 3, text: 'Mettetelo a nanna 3 sere', m: M.nanna },
  { id: 'poop3', tier: 1, g: 'poop', n: 3, text: 'Pulite 3 cacche', m: M.poop },
  { id: 'bubbles2', f: 'bolle', tier: 1, g: 'bubbles', n: 2, text: 'Fategli le bolle di sapone 2 volte', m: M.bubbles },
  { id: 'hide2', f: 'nascondino', tier: 1, g: 'hide', n: 2, text: 'Giocate a nascondino 2 volte', m: M.hide },
  { id: 'xylo2', f: 'xilofono', tier: 1, g: 'xylo', n: 2, text: 'Suonategli lo xilofono 2 volte', m: M.xylo },
  { id: 'photo1', f: 'foto', tier: 1, g: 'photo', n: 1, text: 'Scattategli una foto ricordo', m: M.photo },
  { id: 'note1', tier: 1, g: 'note', n: 1, text: 'Appendete un bigliettino in bacheca', m: M.note, ok: (s) => pids(s).length >= 2 },
  { id: 'wear2', tier: 1, g: 'wear', n: 2, text: 'Cambiategli accessorio 2 volte', m: M.wear, ok: (s) => owned(s) >= 1 },
  { id: 'walk2', f: 'parco', tier: 1, g: 'walk', n: 2, text: 'Portatelo a passeggio 2 volte', m: M.walk, ok: (s) => age(s) >= 1 },
  { id: 'cook2', f: 'cucina', tier: 1, g: 'cook', n: 2, text: 'Preparategli 2 piatti in cucina', m: M.dish, ok: (s) => age(s) >= 2 || cnt(s, 'cook') > 0 },
  { id: 'answer2', f: 'domanda', tier: 1, g: 'answer', n: 2, text: 'Rispondete a 2 domande del giorno', m: M.answer, ok: (s) => pids(s).length >= 2 },

  { id: 'cook3d', f: 'cucina', tier: 2, g: 'cook', n: 3, kind: 'distinct', text: 'Cucinate 3 ricette diverse', m: (e) => M.dish(e) && e.dish !== 'pasticcio' && e.dish, ok: (s) => age(s) >= 2 || cnt(s, 'cook') > 0 },
  { id: 'walk4', f: 'parco', tier: 2, g: 'walk', n: 4, text: 'Portatelo a passeggio 4 volte', m: M.walk, ok: (s) => age(s) >= 1 },
  { id: 'feed12', tier: 2, g: 'feed', n: 12, text: 'Dategli da mangiare 12 volte', m: M.feed },
  { id: 'photoAcc', f: 'foto', tier: 2, g: 'photo', n: 1, text: 'Fategli una foto con un accessorio', m: (e, s) => M.photo(e) && wearing(s), ok: (s) => owned(s) >= 1 },
  { id: 'photo3', f: 'foto', tier: 2, g: 'photo', n: 3, text: 'Scattate 3 foto ricordo', m: M.photo },
  { id: 'gym5', f: 'palestra', tier: 2, g: 'gym', n: 5, text: 'Allenatevi 5 volte', m: M.gym, ok: (s) => age(s) >= 3 || cnt(s, 'gym') > 0 },
  { id: 'tug3', f: 'corda', tier: 2, g: 'tug', n: 3, text: 'Giocate 3 volte a tira la corda', m: M.tug },
  { id: 'tugWin', f: 'corda', tier: 2, g: 'tug', n: 1, text: 'Battetelo a tira la corda', m: (e, s) => M.tug(e) && !!s.pet && txt(e, `contro ${s.pet.name}.`) },
  { id: 'xyloFM', f: 'xilofono', tier: 2, g: 'xylo', n: 1, text: 'Suonate Fra Martino allo xilofono', m: (e) => isK(e, 'play') && txt(e, 'Fra Martino') },
  { id: 'bubbles20', f: 'bolle', tier: 2, g: 'bubbles', n: 1, text: 'Fategli scoppiare 20 bolle in una volta', m: (e) => M.bubbles(e) && +((/scoppiate (\d+)/.exec(e.text) || [])[1] || 0) >= 20 },
  { id: 'hide4', f: 'nascondino', tier: 2, g: 'hide', n: 4, text: 'Giocate a nascondino 4 volte', m: M.hide },
  { id: 'nanna5', tier: 2, g: 'nanna', n: 5, text: 'Mettetelo a nanna 5 sere', m: M.nanna },
  { id: 'trucco2', f: 'trucco', tier: 2, g: 'trucco', n: 2, text: 'Truccatelo 2 volte allo specchio', m: M.trucco, ok: (s) => cnt(s, 'trucco') > 0 },
  { id: 'care5', tier: 2, g: 'care', n: 5, kind: 'distinct', text: 'Prendetevi cura di lui 5 giorni diversi', m: (e, s) => !!e.by && ['food', 'bath', 'play', 'sleep', 'poop', 'walk'].includes(e.kind) && dayOf(s, e) },
  { id: 'home2', f: 'casa', tier: 2, g: 'home', n: 2, text: 'Fate 2 ritocchi alla casa', m: M.home, ok: (s) => age(s) >= 1 },
  { id: 'bath4', tier: 2, g: 'bath', n: 4, text: 'Fategli 4 bagnetti', m: M.bath },

  { id: 'answerBoth3', f: 'domanda', tier: 3, g: 'answer', n: 3, kind: 'days', both: true, text: 'Rispondete entrambi a 3 domande del giorno', m: (e, s) => M.answer(e) && dayOf(s, e) },
  { id: 'answerSame', f: 'domanda', tier: 3, g: 'answer', n: 1, both: true, text: 'Rispondete uguale alla domanda del giorno', m: (e) => isK(e, 'duo') && txt(e, 'avete risposto uguale') },
  { id: 'tugDuo', f: 'corda', tier: 3, g: 'tug', n: 1, both: true, text: 'Fate una sfida a tira la corda in due', m: (e, s) => M.tug(e) && bothNamed(s, e) },
  { id: 'gymDuo', f: 'palestra', tier: 3, g: 'gym', n: 2, both: true, text: 'Allenatevi in coppia 2 volte', m: (e) => isK(e, 'play') && txt(e, 'punti di squadra'), ok: (s) => age(s) >= 3 || cnt(s, 'gym') > 0 },
  { id: 'cookDuo', f: 'cucina', tier: 3, g: 'cook', n: 1, both: true, text: 'Cucinate a quattro mani', m: (e) => M.dish(e) && txt(e, 'a quattro mani'), ok: (s) => age(s) >= 2 || cnt(s, 'cook') > 0 },
  { id: 'walkEach', f: 'parco', tier: 3, g: 'walk', n: 1, kind: 'each', both: true, text: 'Portatelo a passeggio tutti e due, una volta a testa', m: M.walk, ok: (s) => age(s) >= 1 },
  { id: 'feedEach', tier: 3, g: 'feed', n: 3, kind: 'each', both: true, text: 'Dategli da mangiare 3 volte a testa', m: M.feed },
  { id: 'photoEach', f: 'foto', tier: 3, g: 'photo', n: 1, kind: 'each', both: true, text: 'Una foto ricordo a testa', m: M.photo },
  { id: 'noteEach', tier: 3, g: 'note', n: 1, kind: 'each', both: true, text: 'Lasciatevi un bigliettino a testa', m: M.note },
  { id: 'nannaEach', tier: 3, g: 'nanna', n: 1, kind: 'each', both: true, text: 'Mettetelo a nanna una sera a testa', m: M.nanna },
  { id: 'bathEach', tier: 3, g: 'bath', n: 1, kind: 'each', both: true, text: 'Fategli un bagnetto a testa', m: M.bath },
  { id: 'together3', tier: 3, g: 'together', n: 3, both: true, text: 'Siate qui tutti e due insieme 3 volte', m: (e) => isK(e, 'together') },
  { id: 'toss1', tier: 3, g: 'ball', n: 1, both: true, text: 'Lanciatevi la palla da un telefono all\'altro', m: (e) => isK(e, 'play') && txt(e, 'fino al telefono') },
  { id: 'giftSurprise', f: 'domanda', tier: 3, g: 'gift', n: 1, both: true, text: 'Fatevi un regalo a sorpresa', m: (e) => isK(e, 'duo') && txt(e, 'regalo a sorpresa') },
  { id: 'sfilataVote', f: 'sfilate', tier: 3, g: 'trucco', n: 1, both: true, text: 'Fate una sfilata e votatela con i cuori', m: (e) => isK(e, 'beauty') && txt(e, 'alla sfilata di'), ok: (s) => cnt(s, 'trucco') > 0 || cnt(s, 'sfilata') > 0 },
];
export const MISSION = Object.fromEntries(MISSIONS.map(x => [x.id, x]));
// Livelli: in un nido di prima, le missioni di questa settimana (scelte prima degli sblocchi) restano fattibili.
LV.usedHooks.push((s) => {
  const w = s && s.events && s.events.week;
  return w && Array.isArray(w.list) ? w.list.filter(m => m && !m.claimed && MISSION[m.id] && MISSION[m.id].f).map(m => MISSION[m.id].f) : [];
});
const kindOf = (d) => d.kind || 'count';

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
// Le 3 missioni di quella settimana (id), uguali ovunque: settimana ISO + nido. Una facile, una media,
// e una "insieme" se siete in due (altrimenti un'altra media). Mai due dello stesso gruppo.
export function missionsFor(s, week) {
  const r = rng(hashStr(`${week}|${nestSalt(s)}|missioni`));
  const two = pids(s).length >= 2;
  const out = [], groups = new Set();
  for (const tier of [1, 2, two ? 3 : 2]) {
    const list = MISSIONS.filter(d => d.tier === tier && !groups.has(d.g) && !out.includes(d.id) && (!d.both || two) && (!d.f || LV.unlocked(s, d.f)) && (!d.ok || safeOk(d, s)));
    if (!list.length) continue;
    const d = list[Math.floor(r() * list.length) % list.length];
    out.push(d.id); groups.add(d.g);
  }
  return out;
}
function safeOk(d, s) { try { return !!d.ok(s); } catch { return false; } }

// ---------- stato ----------
function cursorAtEnd(s) {
  const L = Array.isArray(s.log) ? s.log : [];
  if (!L.length) return { at: 0, n: 0 };
  const last = L[L.length - 1].at;
  let n = 0;
  for (let k = L.length - 1; k >= 0 && L[k].at === last; k--) n++;
  return { at: last, n };
}
export function ensure(s) {
  let E = s.events;
  if (!E || typeof E !== 'object') E = s.events = { v: 1, cur: cursorAtEnd(s), day: null, week: null, act: {}, keeps: {}, medals: {}, stickers: {}, greet: {} };
  for (const k of ['act', 'keeps', 'medals', 'stickers', 'greet']) if (!E[k] || typeof E[k] !== 'object') E[k] = {};
  if (!E.cur || typeof E.cur.at !== 'number') E.cur = cursorAtEnd(s);
  return E;
}
export const eventsOf = (s) => (s && s.events) || { act: {}, keeps: {}, medals: {}, stickers: {}, greet: {}, week: null };

function newWeek(s, id, t) {
  return { id, from: t, list: missionsFor(s, id).map(mid => ({ id: mid, p: 0, done: 0, claimed: 0 })), medal: 0 };
}
function rollTo(s, E, week, t) {
  if (E.week && E.week.id >= week) return;
  E.week = newWeek(s, week, t);
}

function apply(s, m, e) {
  const d = MISSION[m.id];
  if (!d || m.done) return;
  let v;
  try { v = d.m(e, s); } catch { v = null; }
  if (!v) return;
  const k = kindOf(d), ids = pids(s);
  if (k === 'count') m.p++;
  else if (k === 'distinct') {
    m.set = Array.isArray(m.set) ? m.set : [];
    const key = String(v).slice(0, 40);
    if (!m.set.includes(key)) m.set.push(key);
    m.p = m.set.length;
  } else if (k === 'each') {
    if (!e.by || !s.players[e.by]) return;
    m.by = m.by || {};
    m.by[e.by] = Math.min(d.n, (m.by[e.by] || 0) + 1);
    m.p = ids.length >= 2 ? Math.min(...ids.map(id => m.by[id] || 0)) : 0;
  } else if (k === 'days') {
    if (!e.by || !s.players[e.by]) return;
    m.days = m.days || {};
    const l = m.days[String(v)] = m.days[String(v)] || [];
    if (!l.includes(e.by)) l.push(e.by);
    m.p = ids.length >= 2 ? Object.values(m.days).filter(x => ids.every(id => x.includes(id))).length : 0;
  }
  if (m.p >= d.n) { m.p = d.n; m.done = e.at; }
}

// Legge le righe nuove del diario e fa avanzare le missioni; cambia settimana se serve. Ritorna s.events.
export function scan(s, t) {
  const E = ensure(s);
  const L = Array.isArray(s.log) ? s.log : [];
  const c = E.cur;
  let i = L.length;
  while (i > 0 && L[i - 1].at > c.at) i--;
  let j = i, same = 0;
  while (j > 0 && L[j - 1].at === c.at) { j--; same++; }
  const startIdx = j + Math.min(c.n, same);
  if (startIdx < L.length) {
    for (let k = startIdx; k < L.length; k++) {
      const e = L[k];
      if (!e || typeof e.at !== 'number') continue;
      const wk = isoWeek(S.dateKey(e.at, s.tz));
      rollTo(s, E, wk, e.at);
      if (E.week.id !== wk) continue; // una riga vecchia, di una settimana già chiusa
      for (const m of E.week.list) apply(s, m, e);
    }
    E.cur = cursorAtEnd(s);
  }
  const day = S.dateKey(t, s.tz);
  if (E.day !== day) {
    E.day = day;
    rollTo(s, E, isoWeek(day), t);
    // pulizie: le attività delle feste finite non servono più
    const live = new Set(activeAt(day, s.tz).map(o => o.key));
    for (const k of Object.keys(E.act)) if (!live.has(k)) delete E.act[k];
    for (const pid of Object.keys(E.greet)) if (!live.has(String(E.greet[pid]).replace(/:peak$/, ''))) delete E.greet[pid];
  } else if (!E.week) rollTo(s, E, isoWeek(day), t);
  return E;
}

// La settimana di adesso, come la vede l'interfaccia (senza toccare lo stato se possibile).
export function weekView(s, t) {
  const E = eventsOf(s), week = isoWeek(S.dateKey(t, s.tz));
  const w = E.week && E.week.id === week ? E.week : { id: week, list: missionsFor(s, week).map(id => ({ id, p: 0, done: 0, claimed: 0 })), medal: 0 };
  return {
    id: w.id, medal: w.medal,
    list: w.list.filter(m => MISSION[m.id]).map(m => {
      const d = MISSION[m.id];
      return { ...m, text: d.text, n: d.n, tier: d.tier, both: !!d.both, kind: kindOf(d), coins: COINS.tier[d.tier] };
    }),
  };
}

function occAct(E, occ) {
  const a = E.act[occ.key] = E.act[occ.key] || {};
  a.days = a.days || {}; a.n = a.n || {};
  return a;
}
function grantKeep(s, t, occ, by) {
  const E = ensure(s);
  if (E.keeps[occ.key]) return null;
  const k = keepFor(s, occ.id, occ.year);
  const keep = { id: occ.id, year: occ.year, name: k.name, rarity: k.rarity, at: t, by: by || null };
  E.keeps[occ.key] = keep;
  S.earn(s, COINS.keep);
  S.firstTime(s, `feste.${occ.key}`, t, `${occ.def.name} ${occ.year}: ${k.name.toLowerCase()} nei Ricordi delle feste`);
  S.log(s, t, `Nei Ricordi delle feste è arrivato un ricordo nuovo: ${k.name.toLowerCase()} (${occ.def.name} ${occ.year}).`, 'feste', by);
  return keep;
}
const findOcc = (s, t, id) => (typeof id === 'string' && has.call(EVENTS, id) ? activeEvent(s, t, id) : null);
const isPlayer = (s, by) => !!(by && s.players && s.players[by]);

// Gli ovetti di Pasqua di oggi: 5 posti scelti tra 10 nascondigli, uguali sui due telefoni.
export const EGG_SPOTS = [[64, 218], [172, 218], [30, 444], [92, 486], [150, 508], [232, 492], [286, 512], [362, 478], [184, 540], [334, 540]];
export const EGG_COLORS = ['#ff8fa8', '#ffc23d', '#8fd3ff', '#b48ae6', '#8fd16a'];
export function eggsToday(s, t) {
  const occ = activeEvent(s, t, 'pasqua');
  if (!occ) return [];
  const day = occ.today, salt = nestSalt(s);
  const idx = EGG_SPOTS.map((_, i) => i).sort((a, b) => hashStr(`${day}|${salt}|${a}`) - hashStr(`${day}|${salt}|${b}`)).slice(0, EGGS);
  const a = eventsOf(s).act[occ.key];
  const got = a && a.eggs && a.eggs.day === day ? a.eggs.got : [];
  return idx.map((spot, i) => ({ i, x: EGG_SPOTS[spot][0], y: EGG_SPOTS[spot][1], color: EGG_COLORS[(i + hashStr(day)) % EGG_COLORS.length], got: got.includes(i) }));
}

// Natale: l'albero sul davanzale; dal 1° al 24 dicembre il calendario dell'Avvento (porticine 1..24, ognuno ne apre una al
// giorno, la prima ancora chiusa); il 25 e il 26 il regalo sotto l'albero (uno a testa). Ogni festa si vede solo nei suoi
// giorni: le porticine solo fino alla vigilia, e solo dal 2027 (Nido arriva il 25 dicembre 2026, quando sarebbero già finite).
export const ADVENT_FROM = 2027;
export const adventOn = (year) => +year >= ADVENT_FROM;
// I testi di una festa (desc, greet): a Natale, dal 1° al 24 dicembre degli anni con le porticine, quelli "Advent".
export function textOf(o, key) {
  const d = o && o.def;
  if (!d) return '';
  const adv = o.id === 'natale' && adventOn(o.year) && +String(o.today || '').slice(8, 10) <= 24;
  return (adv && d[`${key}Advent`]) || d[key] || '';
}
export const ADVENT_GIFTS = [
  'un biscotto a forma di stella', 'una cioccolata calda', 'un calzino a righe', 'un pupazzo di neve piccolissimo',
  'un pan di zenzero', 'un campanellino', 'una tazza di latte e miele', 'un fiocco rosso', 'una pigna dorata',
  'un mandarino profumato', 'un pezzetto di torrone', 'una stellina di carta', 'un bastoncino di zucchero',
  'una fetta di panettone', 'una canzoncina di Natale', 'una palla di neve', 'un angioletto di carta', 'un rametto di vischio',
  'un abbraccio caldo', 'una lucina', 'una cartolina dal Polo Nord', 'una stella cometa di carta', 'un berrettino di lana', 'un pigiama coi renne',
];
// Le porticine di oggi per un giocatore, o null fuori dal 1°-24 dicembre (e prima del 2027).
export function adventOf(s, t, pid) {
  const occ = activeEvent(s, t, 'natale');
  if (!occ || !adventOn(occ.year)) return null;
  const dom = +occ.today.slice(8, 10);
  if (dom > 24) return null; // il 25 e il 26 c'è il regalo (giftOf), non le porticine
  const a = eventsOf(s).act[occ.key] || {};
  const mine = (a.adv && a.adv[pid]) || { doors: {}, day: null };
  let next = null;
  for (let d = 1; d <= dom; d++) if (!mine.doors[d]) { next = d; break; }
  return { occ, dom, doors: mine.doors, openedToday: mine.day === occ.today, next };
}
export const adventGift = (year, door, pid) => ADVENT_GIFTS[hashStr(`${year}|${door}|${pid}`) % ADVENT_GIFTS.length];
export function giftOf(s, t, pid) {
  const occ = activeEvent(s, t, 'natale');
  if (!occ) return null;
  const dom = +occ.today.slice(8, 10);
  const a = eventsOf(s).act[occ.key] || {};
  return { occ, dom, giftDay: dom >= 25, giftOpen: !!(a.gift && a.gift[pid]) };
}
// Dolcetto o scherzetto: deciso dal giorno e da chi bussa.
export const isSweet = (s, day, pid) => hashStr(`${day}|${pid}|${nestSalt(s)}|dolcetto`) % 10 < 6;

// Lo stato dell'attività di oggi per un giocatore (per l'interfaccia).
export function todayFor(s, t, occ, pid) {
  const a = eventsOf(s).act[occ.key] || {};
  return { done: !!(a.days && a.days[pid] === occ.today), n: (a.n && a.n[pid]) || 0, partners: pids(s).filter(id => a.n && a.n[id] > 0) };
}

// ---------- azioni ----------
const actions = {
  // { ev }: l'attività della festa (una volta al giorno a testa).
  play(s, t, args, by) {
    const occ = findOcc(s, t, args && args.ev);
    if (!occ) return no('Questa festa adesso non c\'è.');
    const def = occ.def;
    if (!['tap', 'pair', 'knock'].includes(def.kind)) return no('');
    if (!isPlayer(s, by)) return no('');
    const bad = S.petReady(s);
    if (bad) return bad;
    if (s.pet.asleep) return no('Zzz… sta dormendo: festeggiate quando si sveglia.', 'sleep');
    scan(s, t);
    const E = ensure(s), a = occAct(E, occ);
    if (a.days[by] === occ.today) return no('Oggi l\'avete già fatto: ci vediamo domani!');
    a.days[by] = occ.today;
    a.n[by] = (a.n[by] || 0) + 1;
    S.care(s, t, by, 2);
    let coins = 0, say = def.say, anim = 'love', sweet = null;
    if (def.kind === 'knock') {
      sweet = isSweet(s, occ.today, by);
      if (sweet) { coins += S.earn(s, COINS.play); say = 'Dolcetto! Una caramella per lui.'; anim = 'love'; }
      else { say = 'Scherzetto! Un fantasmino gli ha fatto il solletico.'; anim = 'happy'; }
    } else coins += S.earn(s, COINS.play);
    s.pet.mood = S.clamp(s.pet.mood + 6);
    S.log(s, t, def.log(who(s, by), petName(s), sweet), 'feste', by);
    let keep = null;
    const all = pids(s);
    if (def.kind !== 'pair' || all.every(id => a.n[id] > 0)) keep = grantKeep(s, t, occ, by);
    if (keep) coins += COINS.keep;
    return S.res(true, say, anim, { ev: occ.id, coins, sweet, keep, waiting: def.kind === 'pair' && !keep && !E.keeps[occ.key] });
  },
  // { i }: un ovetto di Pasqua trovato (condiviso: chi lo trova per primo).
  egg(s, t, args, by) {
    const occ = activeEvent(s, t, 'pasqua');
    if (!occ) return no('Non è Pasqua.');
    if (!isPlayer(s, by)) return no('');
    const bad = S.petReady(s);
    if (bad) return bad;
    const i = Math.floor(+(args && args.i));
    if (!(i >= 0 && i < EGGS)) return no('');
    scan(s, t);
    const E = ensure(s), a = occAct(E, occ);
    if (!a.eggs || a.eggs.day !== occ.today) a.eggs = { day: occ.today, got: [] };
    if (a.eggs.got.includes(i)) return no('Questo ovetto l\'avete già trovato.');
    a.eggs.got.push(i);
    a.n[by] = (a.n[by] || 0) + 1;
    let coins = S.earn(s, COINS.egg);
    const found = a.eggs.got.length, all = found >= EGGS;
    if (all) S.log(s, t, `${who(s, by)} ha trovato l'ultimo ovetto di Pasqua: tutti e cinque!`, 'feste', by);
    const keep = all ? grantKeep(s, t, occ, by) : null;
    if (keep) coins += COINS.keep;
    if (s.pet && !s.pet.asleep) s.pet.mood = S.clamp(s.pet.mood + 2);
    return S.res(true, all ? 'Tutti e cinque! Che caccia!' : `Un ovetto! ${found} su ${EGGS}.`, all ? 'love' : 'happy', { i, found, total: EGGS, coins, keep });
  },
  // L'Avvento: apre la prima porticina ancora chiusa (una al giorno a testa), dal 1° al 24 dicembre, dal 2027.
  advent(s, t, args, by) {
    if (!isPlayer(s, by)) return no('');
    const v = adventOf(s, t, by);
    if (!v) return no('Il calendario dell\'Avvento c\'è dal 1° al 24 dicembre.');
    if (v.openedToday) return no('La porticina di oggi l\'hai già aperta: a domani!');
    if (!v.next) return no('Le porticine sono tutte aperte.');
    scan(s, t);
    const E = ensure(s), a = occAct(E, v.occ);
    a.adv = a.adv || {};
    const mine = a.adv[by] = a.adv[by] || { doors: {}, day: null };
    mine.doors[v.next] = t;
    mine.day = v.occ.today;
    a.n[by] = (a.n[by] || 0) + 1;
    const gift = adventGift(v.occ.year, v.next, by);
    const coins = S.earn(s, COINS.advent);
    if (s.pet && !s.pet.away && !s.pet.asleep) s.pet.mood = S.clamp(s.pet.mood + 2);
    S.log(s, t, `${who(s, by)} ha aperto la porticina ${v.next} dell'Avvento: ${gift}.`, 'feste', by);
    S.firstTime(s, `feste.avvento.${v.occ.year}`, t, `La prima porticina dell'Avvento ${v.occ.year}`);
    return S.res(true, `Porticina ${v.next}: ${gift}!`, 'love', { door: v.next, gift, coins });
  },
  // Il 25 e il 26 dicembre: il regalo sotto l'albero, uno a testa.
  gift(s, t, args, by) {
    if (!isPlayer(s, by)) return no('');
    const v = giftOf(s, t, by);
    if (!v || !v.giftDay) return no('Il regalo sotto l\'albero si apre a Natale.');
    if (v.giftOpen) return no('Il tuo regalo l\'hai già aperto.');
    scan(s, t);
    const E = ensure(s), a = occAct(E, v.occ);
    a.gift = a.gift || {};
    a.gift[by] = t;
    let coins = S.earn(s, COINS.gift);
    const keep = grantKeep(s, t, v.occ, by);
    if (keep) coins += COINS.keep;
    if (s.pet && !s.pet.away) s.pet.mood = S.clamp(s.pet.mood + 10);
    S.log(s, t, `${who(s, by)} ha aperto il regalo sotto l'albero.`, 'feste', by);
    return S.res(true, 'Buon Natale! Che bel regalo!', 'love', { coins, keep });
  },
  // { id }: ritira il premio di una missione completata (una volta sola). Tutte e tre = la medaglia.
  claim(s, t, args, by) {
    if (!isPlayer(s, by)) return no('');
    const E = scan(s, t);
    const w = E.week;
    const m = w && w.list.find(x => x.id === (args && args.id));
    if (!m) return no('Questa missione non c\'è più.');
    if (!m.done) return no('Non è ancora completata.');
    if (m.claimed) return no('Premio già ritirato.');
    const d = MISSION[m.id];
    m.claimed = t; m.claimedBy = by;
    let coins = S.earn(s, COINS.tier[d.tier]);
    S.log(s, t, `Missione completata: ${d.text.charAt(0).toLowerCase() + d.text.slice(1)}.`, 'missioni', by);
    S.firstTime(s, 'missioni', t, 'La prima missione della settimana');
    let medal = null;
    if (!w.medal && w.list.length && w.list.every(x => x.claimed)) {
      w.medal = t;
      coins += S.earn(s, COINS.medal);
      const sticker = stickerFor(s, w.id);
      medal = { at: t, ids: w.list.map(x => x.id), sticker };
      E.medals[w.id] = medal;
      const keys = Object.keys(E.medals).sort();
      for (const k of keys.slice(0, Math.max(0, keys.length - MAX_MEDALS))) delete E.medals[k];
      if (sticker) {
        const st = E.stickers[sticker] = E.stickers[sticker] || { at: t, n: 0 };
        st.n++;
      }
      S.log(s, t, `Tutte e tre le missioni della settimana: medaglia${sticker ? ` e un adesivo, ${STICKER[sticker].name.toLowerCase()}` : ''}!`, 'missioni', by);
      S.firstTime(s, 'missioni.medaglia', t, 'La prima medaglia della settimana');
    }
    return S.res(true, medal ? 'Medaglia della settimana!' : 'Missione completata!', 'love', { id: m.id, coins, medal, text: d.text });
  },
};

function tick(s, t) { scan(s, t); }

function onVisit(s, t, by) {
  scan(s, t);
  const E = ensure(s), occ = activeEvents(s, t)[0];
  if (!occ || !isPlayer(s, by)) return null;
  const want = occ.isPeak && occ.def.peakGreet ? `${occ.key}:peak` : occ.key;
  const got = E.greet[by];
  if (got === want || (want === occ.key && got === `${occ.key}:peak`)) return null;
  E.greet[by] = want;
  return want.endsWith(':peak') ? occ.def.peakGreet : textOf(occ, 'greet');
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok || !others.length) return [];
  const w = who(s, ev.by);
  if (ev.type === 'events.claim') {
    const body = r.medal ? `${w} ha completato l'ultima missione: medaglia della settimana!` : `${w} ha completato: ${r.text}. +${r.coins} zampette`;
    return others.map(pid => ({ pid, title: r.medal ? 'Medaglia della settimana!' : 'Missione completata!', body, tag: 'events' }));
  }
  if (ev.type === 'events.play' && r.ev === 'sanvalentino') {
    return others.map(pid => ({ pid, title: 'Un cuore per te', body: r.keep ? `${w} ti ha mandato un cuore. Ora siete in due: c'è un ricordo nuovo!` : `${w} ti ha mandato un cuore di San Valentino. Mandagliene uno anche tu!`, tag: 'events' }));
  }
  if (ev.type === 'events.gift') {
    return others.map(pid => ({ pid, title: 'Sotto l\'albero', body: `${w} ha aperto il suo regalo di Natale. Il tuo ti aspetta!`, tag: 'events' }));
  }
  return [];
}

export default {
  id: 'events',
  actions,
  quiet: [],
  tick,
  onVisit,
  notify,
};
