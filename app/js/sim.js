// Simulazione di Nido. Funzioni pure sullo stato: niente DOM, niente timer, niente rete.
// Tutto si calcola dagli orari, così il cucciolo "vive" anche ad app chiusa.
// Gira identica sul server (che decide) e sui telefoni (che la mostrano tra un aggiornamento e l'altro).

export const MIN = 60e3, HOUR = 36e5, DAY = 864e5;

export const SPECIES = {
  briciola: {
    id: 'briciola', label: 'Briciola', weight: 28, rarity: 'comune',
    colors: { b1: '#ffc062', b2: '#e0832f', bl: '#fff2d2', spot: '#f59a3c' },
    likes: ['biscotto', 'fragole'], hates: ['zuppa'],
    hunger: 1.25, sleepy: 1, bath: 0, wake: 7,
    blurb: 'Goloso e chiacchierone. Ha sempre fame, ma perdona subito.',
  },
  muschio: {
    id: 'muschio', label: 'Muschio', weight: 28, rarity: 'comune',
    colors: { b1: '#8fd16a', b2: '#4f9a3a', bl: '#eaf8d9', spot: '#5fb84a' },
    likes: ['mela', 'zuppa'], hates: ['biscotto'],
    hunger: 0.9, sleepy: 1, bath: 1, wake: 6.5,
    blurb: 'Tranquillo. Adora l\'acqua e le cose sane.',
  },
  nuvola: {
    id: 'nuvola', label: 'Nuvola', weight: 28, rarity: 'comune',
    colors: { b1: '#c6d2ff', b2: '#8794e0', bl: '#f3f5ff', spot: '#9aa8f0' },
    likes: ['latte', 'fragole'], hates: ['mela'],
    hunger: 1, sleepy: 1.3, bath: -1, wake: 8.5,
    blurb: 'Dormiglione e sensibile. Si gonfia quando è felice, pioviggina quando è triste.',
  },
  brace: {
    id: 'brace', label: 'Brace', weight: 10, rarity: 'non comune',
    colors: { b1: '#ff7a5c', b2: '#c63d2f', bl: '#ffe0c8', spot: '#ff6a3d' },
    likes: ['zuppa', 'biscotto'], hates: ['latte'],
    hunger: 1.1, sleepy: 0.9, bath: -2, wake: 7,
    blurb: 'Testardo e affettuoso. Odia il bagno e la pioggia, d\'inverno scalda la stanza, se si arrabbia fuma.',
  },
  perla: {
    id: 'perla', label: 'Perla', weight: 5, rarity: 'raro',
    colors: { b1: '#fbe6ef', b2: '#d7a3c1', bl: '#ffffff', spot: '#f0b8d0' },
    likes: ['fragole', 'latte'], hates: ['zuppa'],
    hunger: 0.9, sleepy: 1.1, bath: 1, wake: 7.5, sickAt: 45,
    blurb: 'Rara e delicata. Si ammala più facilmente, ma è dolcissima.',
  },
  tartufo: {
    id: 'tartufo', label: 'Zeus', weight: 22, rarity: 'comune',
    colors: { b1: '#dc8f45', b2: '#5b3a2c', bl: '#fff6ea', spot: '#c77a35' },
    likes: ['biscotto', 'zuppa'], hates: ['fragole'],
    hunger: 1.2, sleepy: 0.9, bath: -1, wake: 6.5,
    blurb: 'Un cucciolo di beagle con un nome da re degli dei e un naso che è un tartufo. Fiuta tutto e scodinzola per niente.',
  },
  pigiamino: {
    id: 'pigiamino', label: 'Pigiamino', weight: 22, rarity: 'comune',
    colors: { b1: '#9d84d6', b2: '#6c52a8', bl: '#dccdf5', spot: '#b99cf0' },
    likes: ['latte', 'biscotto'], hates: ['mela'],
    hunger: 0.9, sleepy: 1.25, bath: 0, wake: 8.5,
    blurb: 'Morbido come un cuscino, sempre col cappuccio. Si addormenta ovunque, meglio se in braccio.',
  },
  dino: {
    id: 'dino', label: 'Dino', weight: 10, rarity: 'non comune',
    colors: { b1: '#8fc77c', b2: '#5d9a52', bl: '#f6eec8', spot: '#6fb060' },
    likes: ['zuppa', 'mela'], hates: ['latte'],
    hunger: 1.3, sleepy: 1, bath: 1, wake: 6.5,
    blurb: 'Un piccolo tirannosauro. Fa la voce grossa e i passi pesanti, ma si commuove per un fiore.',
  },
  lillo: {
    id: 'lillo', label: 'Lillo', weight: 5, rarity: 'raro',
    colors: { b1: '#cbbcf0', b2: '#9d89d8', bl: '#c4f2dc', spot: '#8fe0bd' },
    likes: ['fragole', 'mela'], hates: ['zuppa'],
    hunger: 0.9, sleepy: 1.05, bath: 1, wake: 7.5,
    blurb: 'Un draghetto delle fate, color lilla e menta. Non sputa fuoco: sbuffa profumo di menta.',
  },
  tic: {
    id: 'tic', label: 'Tic', weight: 3, rarity: 'epico',
    colors: { b1: '#d6bf9c', b2: '#8c7154', bl: '#fdf6e6', spot: '#c9a05e' },
    likes: ['latte', 'biscotto'], hates: ['fragole'],
    hunger: 0.8, sleepy: 0.9, bath: -1, wake: 7,
    blurb: 'Un vecchio orologio da taschino che ha preso vita. Puntualissimo: allo scoccare dell\'ora suona.',
  },
  lupetto: {
    id: 'lupetto', label: 'Lupetto', weight: 10, rarity: 'non comune',
    colors: { b1: '#9aa3b5', b2: '#4f5870', bl: '#eef0f6', spot: '#f2b84b' },
    likes: ['zuppa', 'biscotto'], hates: ['fragole'],
    hunger: 1.15, sleepy: 0.85, bath: 0, wake: 6,
    blurb: 'Un cucciolo di lupo grigio. Fiero e coraggioso, ma la notte ulula alla luna e vuole la coperta.',
  },
  pinna: {
    id: 'pinna', label: 'Pinna', weight: 5, rarity: 'raro',
    colors: { b1: '#6fa8dc', b2: '#3a6e9e', bl: '#eef7ff', spot: '#ff8fa8' },
    likes: ['zuppa', 'latte'], hates: ['biscotto'],
    hunger: 1.25, sleepy: 0.9, bath: 2, wake: 7,
    blurb: 'Uno squaletto che ha lasciato il mare per voi. Sorride con tutti i dentini e adora il bagno.',
  },
  volt: {
    id: 'volt', label: 'Volt', weight: 3, rarity: 'epico',
    colors: { b1: '#e8edf5', b2: '#3d4a66', bl: '#2b3550', spot: '#3ff0ff' },
    likes: ['latte', 'mela'], hates: ['zuppa'],
    hunger: 0.85, sleepy: 0.8, bath: -2, wake: 6.5,
    blurb: 'Un piccolo mecha da battaglia, tutto piastre e luci. Fa il duro, ma il suo nucleo batte a forma di cuore.',
  },
  bongo: {
    id: 'bongo', label: 'Bongo', weight: 10, rarity: 'non comune',
    colors: { b1: '#a8714a', b2: '#6b4228', bl: '#f6d9b8', spot: '#ffd34d' },
    likes: ['fragole', 'mela'], hates: ['zuppa'],
    hunger: 1.15, sleepy: 0.95, bath: 0, wake: 6.5,
    blurb: 'Una scimmietta che non sta mai ferma. Si appende alle tende, ride per tutto e ruba la frutta dal piatto.',
  },
  zigzag: {
    id: 'zigzag', label: 'Solid', weight: 3, rarity: 'epico',
    colors: { b1: '#3fbf8f', b2: '#1f6e58', bl: '#e9fbe9', spot: '#ffcf3d' },
    likes: ['latte', 'mela'], hates: ['biscotto'],
    hunger: 0.8, sleepy: 1.2, bath: 1, wake: 8,
    blurb: 'Un serpentello di giada con la corona di squame d\'oro. Sibila piano, si arrotola sui cuscini e ipnotizza con lo sguardo.',
  },
  rocco: {
    id: 'rocco', label: 'Rocco', weight: 1, rarity: 'rarissimo',
    colors: { b1: '#5fa35a', b2: '#2f6b3a', bl: '#f3ecc4', spot: '#ffd34d' },
    likes: ['zuppa', 'latte'], hates: ['fragole'],
    hunger: 1.3, sleepy: 1.1, bath: 2, wake: 7.5,
    blurb: 'Un coccodrillino antico come i fiumi, con la coroncina d\'oro. Sorride con cento dentini, ma è il più tenero di tutti.',
  },
  stellino: {
    id: 'stellino', label: 'Stellino', weight: 0, secret: true, rarity: 'rarissimo',
    colors: { b1: '#4a4fb0', b2: '#2a2d70', bl: '#d4d8ff', spot: '#ffd34d' },
    likes: ['latte', 'mela'], hates: ['biscotto'],
    hunger: 1, sleepy: 0.8, bath: 0, wake: 9,
    blurb: 'La specie segreta. Nasce solo da un uovo covato di notte da tutti e due. Al buio brilla.',
  },
};

// Forme adulte: decise da come l'avete cresciuto.
export const FORMS = {
  sportivo: { label: 'Sportivo', text: 'Ha giocato tanto: è diventato sportivo, con la sua fascia.' },
  goloso: { label: 'Buongustaio', text: 'Ha mangiato bene: è diventato un buongustaio.' },
  coccolone: { label: 'Coccolone', text: 'Di coccole ne ha avute tante: è diventato un coccolone.' },
  elegante: { label: 'Elegante', text: 'Sempre pulito e profumato: è diventato elegante, con il papillon.' },
};

const POSTCARDS = [
  'Dal mare: ha litigato con un granchio. Ha vinto il granchio.',
  'Dalla montagna: la nonna gli ha fatto la polenta, ne ha mangiati tre piatti.',
  'Dal lago: ha dato da mangiare alle papere, poi le papere hanno inseguito lui.',
  'Dalla campagna: ha rincorso una gallina per tutto il pomeriggio.',
  'Dal bosco: ha trovato una ghianda grande come la sua testa.',
  'Dalla città: ha visto un tram e l\'ha salutato per dieci minuti.',
  'Dalla cucina della nonna: ha imparato a fare il pane, più o meno.',
  'Dal paese: tutti gli hanno chiesto di voi due.',
  'Dalla spiaggia: si è addormentato sotto l\'ombrellone.',
  'Dal giardino: ha annaffiato i fiori, e un po\' anche la nonna.',
  'Dalla stazione: voleva salire su tutti i treni.',
  'Dal salotto della nonna: ha guardato le vostre foto e ha sorriso.',
];
// Sogni rari: ogni tanto, al posto del solito, un sogno speciale (vedi BALANCE.md).
export const RARE_DREAMS = [
  'di cavalcare una balena fatta di nuvole',
  'una biblioteca dove i libri facevano le fusa',
  'di prendere il tè con la luna, che inzuppava i biscotti nelle stelle',
  'un treno di marzapane che andava fino al mare',
  'di essere il re di un castello di cuscini',
  'un giardino dove le margherite cantavano in coro',
];
export const VERY_RARE_DREAM = 'voi due da piccoli, che giocavate con lui in un prato d\'oro, e nessuno doveva mai tornare a casa';
export const DREAM_ODDS = { rare: 1 / 12, veryRare: 1 / 150 };
const DREAM_FALLBACK =['di volare sopra i tetti', 'una nuvola fatta di panna', 'di nuotare in una tazza di cioccolata', 'un prato pieno di palline'];

export const FOODS = {
  mela:     { id: 'mela',     label: 'Mela',     the: 'la mela',     dream: 'una montagna di mele',        fill: 20, mood: 2, health: 1 },
  biscotto: { id: 'biscotto', label: 'Biscotto', the: 'i biscotti',  dream: 'una pioggia di biscotti',     fill: 12, mood: 6, health: -1, crumbs: 2 },
  zuppa:    { id: 'zuppa',    label: 'Zuppa',    the: 'la zuppa',    dream: 'una pentola di zuppa grande come una casa', fill: 34, mood: 1, health: 2 },
  fragole:  { id: 'fragole',  label: 'Fragole',  the: 'le fragole',  dream: 'un campo di fragole',         fill: 15, mood: 5, health: 1 },
  latte:    { id: 'latte',    label: 'Latte',    the: 'il latte',    dream: 'un lago di latte',            fill: 16, mood: 3, health: 0 },
};
export const PRICES = { mela: 3, biscotto: 2, zuppa: 5, fragole: 4, latte: 3 };
// Gli ingredienti crudi: si comprano al mercatino e si cucinano (non si mangiano così).
// Biscotti e zuppa non si comprano più: si preparano in cucina (js/features/cook.js, BASICS).
export const INGREDIENTS = {
  farina:   { id: 'farina',   label: 'Farina',   the: 'la farina',   price: 2 },
  uova:     { id: 'uova',     label: 'Uova',     the: 'le uova',     price: 2 },
  zucchero: { id: 'zucchero', label: 'Zucchero', the: 'lo zucchero', price: 1 },
  burro:    { id: 'burro',    label: 'Burro',    the: 'il burro',    price: 2 },
  verdure:  { id: 'verdure',  label: 'Verdure',  the: 'le verdure',  price: 2 },
};
// Cosa si vende al mercatino: la frutta e il latte (si mangiano anche così) e gli ingredienti.
export const MARKET = ['mela', 'fragole', 'latte', 'farina', 'uova', 'zucchero', 'burro', 'verdure'];
export const goodOf = (id) => FOODS[id] || INGREDIENTS[id] || null;
export const priceOf = (id) => (INGREDIENTS[id] ? INGREDIENTS[id].price : PRICES[id]);
export const COLORS = ['#3d7bff', '#e23d78', '#2fa36b', '#8a5cf6', '#f08a24'];
export const MAX_PLAYERS = 2;

const STATS = ['full', 'clean', 'energy', 'mood', 'health'];
const clamp = v => Math.max(0, Math.min(100, v));
export { clamp };
// I moduli (js/features) si agganciano qui: tick(s, t, h) chiamato ogni minuto simulato, cucciolo a casa.
export const tickHooks = [];
// Uscite dei moduli (es. la passeggiata): p.away = { kind, from, until, label, ... }. Il modulo gestisce il tempo fuori.
export const awayHandlers = {};
// hatchHooks: (s, t, by) dopo ogni nascita (s.egg è già null, s.pet è il nuovo cucciolo; l'uovo era in s.lastEgg).
export const hatchHooks = [];
// visitHooks: (s, t, by, prevSeen) alla prima connessione di un giocatore; ritornano un testo da mostrare o null.
export const visitHooks = [];
// adultGates: (s, t) → true se il cucciolo può diventare adulto adesso (tutti devono dire sì; js/features/life.js).
export const adultGates = [];
// stageNames: (s, t) → il nome dell'età ("Neonato", "Adolescente"…) o null per quello di base.
export const stageNames = [];
// actionHooks: (s, t, type, result, by) dopo ogni azione riuscita dal server (esperienza, statistiche…).
export const actionHooks = [];
// actionGuards: (s, t, type, args, by) prima di ogni azione, solo sul server: un risultato (ok: false) la rifiuta
// gentilmente senza chiamarla (es. una funzione non ancora aperta, js/features/levels.js); null la lascia passare.
export const actionGuards = [];
export { rollSpecies };

// Gli errori dei moduli durante il tick: si segnalano una volta ogni tanto, senza fermare la simulazione.
let hookErrAt = 0;
function hookError(err) {
  const n = Date.now();
  if (n - hookErrAt > 60e3) { hookErrAt = n; console.error('nido: errore in un modulo durante il tick', err); }
}

export function rnd(s) {
  s.seed = (s.seed * 16807) % 2147483647;
  return (s.seed - 1) / 2147483646;
}

// ---------- ora locale della coppia (il server gira in UTC) ----------

const fmtCache = new Map(), offCache = new Map();
function tzOffsetMin(ms, tz) {
  if (!tz) return -new Date(ms).getTimezoneOffset();
  // a quarti d'ora: alcuni fusi cambiano ora a metà di un'ora UTC (Terranova alle 5:30 UTC, Lord Howe di mezz'ora)
  const key = tz + ':' + Math.floor(ms / (15 * MIN));
  let v = offCache.get(key);
  if (v !== undefined) return v;
  try {
    let f = fmtCache.get(tz);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      fmtCache.set(tz, f);
    }
    const parts = f.formatToParts(new Date(ms));
    const g = (type) => +parts.find(p => p.type === type).value;
    const asUTC = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
    v = Math.round((asUTC - Math.floor(ms / MIN) * MIN) / MIN);
  } catch {
    v = -new Date(ms).getTimezoneOffset();
  }
  if (offCache.size > 2000) offCache.clear();
  offCache.set(key, v);
  return v;
}
const localDate = (ms, tz) => new Date(ms + tzOffsetMin(ms, tz) * MIN);

export function hourOf(ms, tz) {
  const d = localDate(ms, tz);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}
export function dateKey(ms, tz) {
  return localDate(ms, tz).toISOString().slice(0, 10);
}
export function isNight(ms, sp, tz) {
  const h = hourOf(ms, tz);
  return h >= 21.5 || h < (sp ? sp.wake : 7);
}

// ---------- registro ----------

export function log(s, at, text, kind = 'info', by, extra) {
  s.log.push(Object.assign({ at, text, kind }, by ? { by } : {}, extra || {}));
  if (s.log.length > 200) s.log.splice(0, s.log.length - 200);
}
function first(s, key, at, text) {
  if (s.firsts[key]) return;
  s.firsts[key] = { at, text };
}
export const whoName = (s, by) => (s.players && s.players[by] ? s.players[by].name : null);
const playerIds = (s) => Object.keys(s.players || {});

function rollSpecies(s) {
  const list = Object.values(SPECIES).filter(sp => sp.weight > 0);
  const total = list.reduce((a, b) => a + b.weight, 0);
  let r = rnd(s) * total;
  for (const sp of list) { if ((r -= sp.weight) < 0) return sp.id; }
  return list[0].id;
}

// ---------- partita e giocatori ----------

export function newGame(now, seed, opts = {}) {
  const s = {
    v: 2,
    seed: seed ?? Math.floor(Math.random() * 2147483645) + 1,
    t: now, tz: opts.tz || null,
    phase: 'egg', egg: null, pet: null,
    players: {}, coins: 15,
    pantry: { mela: 3, biscotto: 2, zuppa: 2, fragole: 1, latte: 3, farina: 1, uova: 1, zucchero: 1, burro: 1, verdure: 2 },
    market: null, visits: {}, togetherAt: 0,
    log: [], firsts: {}, graves: [],
  };
  layEgg(s, now);
  return s;
}

export function cleanName(name) {
  return String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);
}

export function addPlayer(s, t, id, name, color) {
  if (s.players[id] || playerIds(s).length >= MAX_PLAYERS) return false;
  const nm = cleanName(name) || (playerIds(s).length ? 'Secondo genitore' : 'Primo genitore');
  const used = Object.values(s.players).map(p => p.color);
  const col = COLORS.includes(color) && !used.includes(color) ? color : COLORS.find(c => !used.includes(c));
  s.players[id] = { name: nm, color: col, joinedAt: t, lastSeen: t };
  if (s.pet) s.pet.bond[id] = s.pet.bond[id] ?? 30;
  log(s, t, playerIds(s).length === 1 ? `${nm} ha preparato il nido.` : `Nel nido arriva anche ${nm}.`, 'player', id);
  return true;
}

// Prima apertura del giorno: qualche zampetta di benvenuto.
export function visit(s, t, by) {
  const p = s.players[by];
  if (!p) return null;
  const prevSeen = p.lastSeen;
  p.lastSeen = t;
  const day = dateKey(t, s.tz);
  let bonus = 0;
  if (s.visits[by] !== day) { s.visits[by] = day; bonus = 5; s.coins += bonus; }
  const special = celebrate(s, t);
  const extras = [];
  for (const f of visitHooks) { try { const x = f(s, t, by, prevSeen); if (x) extras.push(x); } catch { /* un modulo non blocca la visita */ } }
  return { prevSeen, bonus, special, extras };
}

// ---------- date speciali: anniversario e compleanni ----------
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
// Il calendario di coppia (js/features/calendar.js) si aggancia qui: se un gancio risponde con una lista (anche vuota)
// vale la sua, altrimenti restano anniversario e compleanni di s.dates.
//   specialDayHooks: (s, t) → [{ kind, pid?, id, title }] le date di oggi (pura)
//   celebrateHooks:  (s, t) → [{ kind: 'anniversary' | 'birthday', pid? }] le feste appena fatte (la festa la fa il gancio)
export const specialDayHooks = [];
export const celebrateHooks = [];
export function specialDay(s, t) {
  for (const f of specialDayHooks) { try { const x = f(s, t); if (Array.isArray(x)) return x; } catch { /* si torna alle date di base */ } }
  const md = dateKey(t, s.tz).slice(5), d = s.dates || {}, out = [];
  if (d.anniversary === md) out.push({ kind: 'anniversary' });
  for (const [pid, b] of Object.entries(d.birthdays || {})) if (b === md && s.players[pid]) out.push({ kind: 'birthday', pid });
  return out;
}
function celebrate(s, t) {
  for (const f of celebrateHooks) { try { const x = f(s, t); if (Array.isArray(x)) return x; } catch { /* si torna alle date di base */ } }
  const list = specialDay(s, t), year = dateKey(t, s.tz).slice(0, 4);
  s.celebrated = s.celebrated || {};
  for (const sd of list) {
    const key = `${year}:${sd.kind}:${sd.pid || ''}`;
    if (s.celebrated[key]) continue;
    s.celebrated[key] = t;
    s.coins += 10;
    if (s.pet && !s.pet.away) s.pet.mood = clamp(s.pet.mood + 10);
    const name = s.pet ? s.pet.name : 'Il nido';
    log(s, t, sd.kind === 'anniversary' ? `Oggi è il vostro anniversario! ${name} ha messo il cappellino della festa.` : `Oggi è il compleanno di ${whoName(s, sd.pid)}! ${name} è emozionatissimo.`, 'party');
    first(s, sd.kind === 'anniversary' ? 'anniversario' : 'compleanno', t, sd.kind === 'anniversary' ? 'Il primo anniversario festeggiato' : `Il primo compleanno: ${whoName(s, sd.pid)}`);
  }
  return list;
}
export function setDates(s, t, by, d = {}) {
  s.dates = s.dates || { anniversary: null, birthdays: {} };
  const ok = (v) => (MD.test(String(v || '')) ? String(v) : null);
  if ('anniversary' in d) s.dates.anniversary = ok(d.anniversary);
  if ('birthday' in d) s.dates.birthdays[by] = ok(d.birthday);
  return { ok: true, say: 'Date salvate.', anim: 'neutral' };
}

// ---------- meteo vero (il server lo scarica, qui si usa) ----------
export function weatherKind(code) {
  const c = +code;
  if (c === 0 || c === 1) return 'clear';
  if (c === 2 || c === 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c >= 95) return 'storm';
  if (c >= 51) return 'rain';
  return 'cloudy';
}
export function currentWeather(s, t) {
  return s.weather && t - s.weather.at < 3 * HOUR ? s.weather : null;
}

export function layEgg(s, now) {
  s.phase = 'egg';
  s.pet = null;
  s.egg = { species: rollSpecies(s), warmth: 0, warmBy: {}, ready: false, laidAt: now };
  log(s, now, 'È arrivato un uovo. Scaldatelo tutti e due.', 'egg');
}

// ---------- avanzamento nel tempo ----------

export function advance(s, now) {
  if (now <= s.t) return s;
  if (s.phase === 'egg') {
    if (!s.egg.ready) s.egg.warmth = Math.max(0, s.egg.warmth - 8 * (now - s.t) / HOUR);
  } else if (s.phase === 'pet') {
    let t = s.t;
    while (t < now && s.phase === 'pet') {
      const dt = Math.min(MIN, now - t);
      t += dt;
      tick(s, t, dt / HOUR);
    }
  }
  s.t = now;
  return s;
}

function tick(s, t, h) {
  const p = s.pet, sp = SPECIES[p.species];
  if (p.away) {
    if (p.away.kind) {
      const f = awayHandlers[p.away.kind];
      // un modulo rotto non deve tenere il cucciolo fuori per sempre (né fermare il nido)
      if (f) { try { f(s, t, h); } catch (err) { hookError(err); if (p.away && t >= p.away.until) p.away = null; } } else if (t >= p.away.until) p.away = null;
      return;
    }
    if (t >= p.away.until) backHome(s, t);
    return;
  }
  const night = isNight(t, sp, s.tz);
  const w = currentWeather(s, t);
  if (!p.form && t - p.bornAt >= 35 * DAY && adultGates.every(g => { try { return g(s, t); } catch (err) { hookError(err); return false; } })) becomeAdult(s, t);
  if (w && w.kind === 'snow' && !s.firsts.neve) {
    log(s, t, `Nevica! ${p.name} non aveva mai visto la neve.`, 'weather');
    first(s, 'neve', t, 'La prima neve');
  }

  if (p.asleep) {
    p.full -= 2.2 * sp.hunger * h;
    p.energy += (p.lightsOff ? 14 : 8) / sp.sleepy * h;
    p.clean -= 0.4 * h;
    if (!night && p.energy >= (p.lightsOff ? 100 : 60)) wakeUp(s, t);
  } else {
    p.lonely = (p.lonely || 0) + h;
    p.full -= 6 * sp.hunger * h;
    p.energy -= 4.2 * sp.sleepy * (night ? 1.4 : 1) * h;
    p.clean -= 1.2 * h;
    if (p.energy <= 5) {
      p.asleep = true; p.sleptOnFloor = true; p.sleptAt = t;
      log(s, t, `${p.name} si è addormentato sul pavimento, stanchissimo.`, 'sleep');
    } else if (p.lightsOff && (night || p.energy < 40)) {
      p.asleep = true; p.sleptOnFloor = false; p.sleptAt = t;
      log(s, t, `${p.name} si è addormentato al buio.`, 'sleep');
    }
  }

  if (p.nextPoopAt && t >= p.nextPoopAt && !p.asleep) {
    if (p.poops.length < 5) p.poops.push({ x: 0.12 + 0.6 * rnd(s), at: t });
    p.nextPoopAt = null;
    p.clean -= 8;
    log(s, t, `${p.name} ha fatto la cacca.`, 'poop');
    first(s, 'cacca', t, 'La prima cacca');
  }
  p.clean -= 1 * p.poops.length * h;

  let dm = -1.5;
  if (p.full < 25) dm -= 4;
  if (p.clean < 30) dm -= 3;
  if (p.energy < 20 && !p.asleep) dm -= 3;
  if (p.lightsOff && !p.asleep) dm -= 3;
  dm -= 1.2 * p.poops.length;
  if (p.sick) dm -= 2;
  if (w && (w.kind === 'rain' || w.kind === 'storm')) {
    if (p.species === 'muschio') dm += 3;
    if (p.species === 'brace') dm -= 2;
    if (!p.asleep) p.clean -= 0.5 * h; // zampe infangate
  }
  if (w && w.kind === 'storm' && !p.asleep) dm -= 1;
  if (w && w.kind === 'snow') dm += 1;
  if (p.asleep) dm *= 0.3;
  p.mood += dm * h;

  let dh = 0;
  if (p.full < 10) dh -= 3;
  if (p.clean < 15) dh -= 1.5;
  for (const pp of p.poops) if (t - pp.at > 3 * HOUR) dh -= 0.8;
  if (p.sick) dh -= 1.2;
  if (!p.sick && dh === 0 && p.full > 40 && p.clean > 40) dh += 1.5;
  p.health += dh * h;

  // Ogni modulo per conto suo: se uno lancia un errore, gli altri e il tempo vanno avanti (altrimenti il nido resta bloccato).
  for (const f of tickHooks) { try { f(s, t, h); } catch (err) { hookError(err); } }
  for (const k of STATS) p[k] = clamp(p[k]);
  // il legame con chi non passa si affievolisce, piano
  for (const id in p.bond) p.bond[id] = Math.max(5, p.bond[id] - 4 * h / 24);

  if (!p.sick && p.health < (sp.sickAt || 35)) {
    p.sick = true;
    log(s, t, `${p.name} non sta bene: serve una medicina.`, 'sick');
    first(s, 'malattia', t, 'La prima malattia');
  }

  // Scala dell'abbandono: conta dall'ultima cura di uno dei due.
  const since = t - p.lastCareAt;
  const f = p.flags;
  if (since >= 6 * DAY) { die(s, t); return; }
  if (since >= 4 * DAY) {
    p.health = Math.min(p.health, 20); p.sick = true;
    if (!f.grave) { f.grave = 1; log(s, t, `${p.name} è grave. Ha bisogno di voi.`, 'grave'); }
  } else if (since >= 2 * DAY) {
    if (!f.sick2) { f.sick2 = 1; p.sick = true; log(s, t, `${p.name} si è ammalato: nessuno passa da due giorni.`, 'sick'); }
  }
  if (since >= DAY) {
    p.clean = Math.min(p.clean, 35); p.mood = Math.min(p.mood, 35);
    if (!f.day) { f.day = 1; log(s, t, `${p.name} è giù: è solo da un giorno.`, 'sad'); }
  }
  if ((p.lonely || 0) >= 4 && !p.asleep) {
    p.mood = Math.min(p.mood, 55);
    if (!f.sulk) { f.sulk = 1; log(s, t, `${p.name} fa il broncio: nessuno lo guarda da ore.`, 'sad'); first(s, 'broncio', t, 'Il primo broncio'); }
  }
}

function wakeUp(s, t, text) {
  const p = s.pet;
  p.asleep = false;
  log(s, t, text || `${p.name} si è svegliato.`, 'sleep');
  if (p.sleptAt && t - p.sleptAt >= 3 * HOUR) dream(s, t);
  p.sleptAt = null;
}

// I sogni ripescano dalla giornata: chi ha giocato con lui, cosa ha mangiato di buono.
function dream(s, t) {
  const p = s.pet, since = (p.sleptAt || t) - 18 * HOUR;
  const bits = [];
  for (const e of s.log) {
    if (e.at < since || e.at > t) continue;
    const who = e.by && whoName(s, e.by);
    if (e.kind === 'play' && who) bits.push(`la palla di ${who}`);
    else if (e.kind === 'food' && e.food && FOODS[e.food] && SPECIES[p.species].likes.includes(e.food)) bits.push(FOODS[e.food].dream);
    else if (e.kind === 'bath') bits.push('una vasca piena di bolle');
    else if (e.kind === 'together') bits.push('voi due sul divano, tutti e tre insieme');
    else if (e.kind === 'note' && who) bits.push(`un bigliettino di ${who}`);
  }
  const w = currentWeather(s, t);
  if (w && w.kind === 'rain') bits.push('una pozzanghera grandissima');
  if (w && w.kind === 'snow') bits.push('un pupazzo di neve');
  const uniq = [...new Set(bits)];
  let pick;
  if (!uniq.length) pick = [DREAM_FALLBACK[Math.floor(rnd(s) * DREAM_FALLBACK.length)]];
  else {
    const a = uniq[Math.floor(rnd(s) * uniq.length)];
    const rest = uniq.filter(x => x !== a);
    pick = [a];
    if (rest.length && rnd(s) < 0.6) pick.push(rest[Math.floor(rnd(s) * rest.length)]);
  }
  let text = pick.join(' e '), rarity = null;
  const x = rnd(s);
  if (x < DREAM_ODDS.veryRare) { text = VERY_RARE_DREAM; rarity = 'rarissimo'; }
  else if (x < DREAM_ODDS.veryRare + DREAM_ODDS.rare) { text = RARE_DREAMS[Math.floor(rnd(s) * RARE_DREAMS.length)]; rarity = 'raro'; }
  s.dreams = s.dreams || [];
  s.dreams.push(rarity ? { at: t, text, rarity } : { at: t, text });
  if (s.dreams.length > 40) s.dreams.shift();
  p.lastDream = rarity ? { at: t, text, rarity } : { at: t, text };
  log(s, t, `${p.name} ha sognato ${text}.`, 'dream');
  first(s, 'sogno', t, `Il primo sogno: ${text}`);
  if (rarity === 'raro') first(s, 'sogno.raro', t, `Un sogno raro: ${text}`);
  if (rarity === 'rarissimo') first(s, 'sogno.rarissimo', t, `Il sogno più raro di tutti: ${text}`);
}

export function becomeAdult(s, t) {
  const p = s.pet, c = p.counts || {};
  const score = { sportivo: (c.play || 0), goloso: (c.feed || 0) / 1.5, coccolone: (c.pet || 0) / 4, elegante: (c.bath || 0) / 0.6 };
  const form = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  p.form = form;
  log(s, t, `${p.name} è diventato adulto. ${FORMS[form].text}`, 'birth');
  first(s, 'adulto', t, `È diventato adulto: ${FORMS[form].label.toLowerCase()}`);
}
function count(p, k) { p.counts = p.counts || {}; p.counts[k] = (p.counts[k] || 0) + 1; }

// ---------- la pensione dalla nonna ----------
export function vacation(s, t, days, by) {
  advance(s, t);
  const p = s.pet;
  if (s.phase !== 'pet') return res(false, 'Non c\'è nessuno da portare.', 'neutral');
  if (p.away) return res(false, p.away.kind ? 'È fuori: aspetta che torni.' : 'È già dalla nonna.', 'neutral');
  if (p.sick) return res(false, 'Prima curatelo: la nonna non vuole cuccioli malati.', 'sick');
  const d = Math.max(1, Math.min(14, Math.round(+days) || 1));
  p.away = { from: t, until: t + d * DAY, by: by || null };
  p.asleep = false; p.lightsOff = false; p.sleptAt = null; p.poops = []; p.crumbs = 0;
  log(s, t, `${whoName(s, by) || 'Qualcuno'} ha portato ${p.name} dalla nonna per ${d} ${d === 1 ? 'giorno' : 'giorni'}.`, 'away', by);
  return res(true, `Ciao! Ci vediamo tra ${d} ${d === 1 ? 'giorno' : 'giorni'}.`, 'happy');
}

export function comeBack(s, t, by) {
  advance(s, t);
  const p = s.pet;
  if (!p || !p.away) return res(false, 'È già a casa.', 'neutral');
  if (p.away.kind) return res(false, 'Non è dalla nonna: è fuori, torna presto.', 'neutral');
  backHome(s, t, by);
  return res(true, 'Sono tornato! Ho le cartoline per voi.', 'love');
}

function backHome(s, t, by) {
  const p = s.pet;
  const from = p.away.from;
  const days = Math.max(0.2, (Math.min(t, p.away.until) - from) / DAY);
  const n = Math.max(1, Math.min(4, Math.round(days / 2) + 1));
  s.postcards = s.postcards || [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    let txt = POSTCARDS[Math.floor(rnd(s) * POSTCARDS.length)];
    if (used.has(txt)) txt = POSTCARDS.find(x => !used.has(x));
    used.add(txt);
    s.postcards.push({ at: t, text: txt });
  }
  const cards = s.postcards.slice(-n).map(c => c.text);
  s.postcards = s.postcards.slice(-30);
  const gift = Math.min(20, Math.round(days * 2));
  // per i telefoni: il bentornato con le cartoline, anche quando torna da solo (js/app.js, nonnaBack). from = quale viaggio
  s.lastNonna = { from, at: t, cards, gift };
  s.coins += gift;
  p.away = null;
  p.full = Math.max(p.full, 80); p.clean = Math.max(p.clean, 85); p.mood = Math.max(p.mood, 85);
  p.energy = Math.max(p.energy, 70); p.health = Math.max(p.health, 90);
  p.lastCareAt = t; p.lonely = 0; p.flags = {};
  const who = by && whoName(s, by);
  log(s, t, `${p.name} è tornato dalla nonna${who ? ` (l'ha riportato a casa ${who})` : ''}: ${n} ${n === 1 ? 'cartolina' : 'cartoline'}${gift ? ` e ${gift} zampette` : ''}.`, 'away', by);
  first(s, 'nonna', t, 'La prima vacanza dalla nonna');
}

// ---------- bigliettini ----------
export function leaveNote(s, t, text, by) {
  const txt = String(text || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 140);
  if (!txt) return res(false, 'Scrivi qualcosa.', 'neutral');
  s.notes = s.notes || [];
  s.noteSeq = (s.noteSeq || 0) + 1;
  s.notes.push({ id: s.noteSeq, by: by || null, text: txt, at: t, read: false });
  s.notes = s.notes.slice(-20);
  log(s, t, `${whoName(s, by) || 'Qualcuno'} ha appeso un bigliettino in bacheca.`, 'note', by);
  first(s, 'bigliettino', t, 'Il primo bigliettino');
  return res(true, 'Bigliettino appeso.', 'happy', { id: s.noteSeq });
}

export function readNote(s, t, id, by) {
  const n = (s.notes || []).find(x => x.id === +id);
  if (!n || n.by === by) return res(false, '', 'neutral');
  if (!n.read) { n.read = true; n.readAt = t; }
  return res(true, '', 'neutral');
}

// Staccare un bigliettino: chi l'ha scritto, o chi l'ha ricevuto (che così l'ha anche letto).
export function removeNote(s, t, id, by) {
  const i = (s.notes || []).findIndex(x => x.id === +id);
  if (i < 0) return res(false, 'Questo bigliettino non c\'è più.', 'neutral');
  if (by && s.players && !s.players[by]) return res(false, '', 'neutral');
  s.notes.splice(i, 1);
  return res(true, 'Bigliettino staccato.', 'neutral');
}

// La palla che vola sul telefono dell'altro.
export function toss(s, t, by) {
  const r = play(s, t, by);
  if (!r.ok) return r;
  const other = playerIds(s).find(i => i !== by);
  log(s, t, `${whoName(s, by) || 'Qualcuno'} ha lanciato la palla fino al telefono di ${whoName(s, other) || 'qualcuno'}.`, 'play', by);
  first(s, 'lancio', t, 'La prima palla volata da un telefono all\'altro');
  return { ...r, say: 'Vola!' };
}

function die(s, t) {
  const p = s.pet;
  s.phase = 'dead';
  s.graves.push({ name: p.name, species: p.species, bornAt: p.bornAt, diedAt: t });
  log(s, t, `${p.name} se n'è andato. Nel giardino è spuntato un alberello con il suo nome.`, 'grave');
}

// ---------- lettura dello stato ----------

export function ageDays(s, now) {
  return s.pet ? (now - s.pet.bornAt) / DAY : 0;
}

export function stageOf(s, now) {
  if (s.phase === 'egg') return 'Uovo';
  for (const f of stageNames) { try { const x = f(s, now); if (x) return x; } catch { /* nome di base */ } }
  const d = ageDays(s, now);
  return d < 7 ? 'Cucciolo' : d < 35 ? 'Ragazzino' : 'Adulto';
}

export function sizeOf(s, now) {
  return 0.62 + 0.38 * Math.min(1, ageDays(s, now) / 42);
}

// Chi preferisce in questo periodo: chi ha il legame più forte, se la differenza si sente.
export function favorite(s) {
  const p = s.pet;
  if (!p) return null;
  const e = Object.entries(p.bond).sort((a, b) => b[1] - a[1]);
  return e.length === 2 && e[0][1] - e[1][1] >= 10 ? e[0][0] : null;
}

// Chi fa più spesso una cosa (dare da mangiare, mettere a nanna): ne nasce un'abitudine.
export function habitOf(s, kind) {
  const p = s.pet;
  if (!p || !p.aff) return null;
  const e = Object.entries(p.aff).map(([id, a]) => [id, a[kind] || 0]).sort((a, b) => b[1] - a[1]);
  if (!e.length || e[0][1] < 3) return null;
  if (e.length > 1 && e[0][1] <= e[1][1]) return null;
  return e[0][0];
}

export function describe(s, now) {
  const p = s.pet;
  if (!p) return { needs: [], expr: 'neutral' };
  if (p.away) return { needs: [[p.away.kind ? 'out' : 'nonna', p.away.label || 'Dalla nonna']], expr: 'happy', away: true };
  const sulking = (p.lonely || 0) >= 4 && !p.asleep;
  const needs = [];
  if (p.grave || p.flags.grave) needs.push(['grave', 'È grave']);
  else if (p.sick) needs.push(['sick', 'Sta male']);
  if (p.full < 35) needs.push(['full', 'Ha fame']);
  if (p.clean < 35) needs.push(['clean', 'È sporco']);
  if (!p.asleep && p.energy < 25) needs.push(['energy', 'Ha sonno']);
  if (p.poops.length) needs.push(['poop', p.poops.length > 1 ? `${p.poops.length} cacche` : 'Cacca']);
  if (sulking) needs.push(['sulk', 'Broncio']);
  if (p.grudgeUntil > now) needs.push(['grudge', 'Offeso']);

  let expr = 'neutral';
  if (p.asleep) expr = 'sleep';
  else if (p.sick) expr = 'sick';
  else if (p.grudgeUntil > now) expr = 'angry';
  else if (sulking) expr = 'sulk';
  else if (p.mood < 25) expr = 'sad';
  else if (p.full < 25) expr = 'hungry';
  else if (p.energy < 20) expr = 'tired';
  else if (p.mood > 70) expr = 'happy';
  return { needs, expr, sulking };
}

// ---------- azioni ----------
// Ogni azione riceve "by", l'id di chi la fa (può mancare nei test a un giocatore).

function care(s, t, by, bond = 2) {
  const p = s.pet;
  p.lastCareAt = t; p.lonely = 0; p.flags = {}; p.grave = false;
  if (by && p.bond[by] !== undefined) p.bond[by] = Math.min(100, p.bond[by] + bond);
  // il giorno (della coppia) in cui ciascuno si è preso cura di lui l'ultima volta
  if (by) { s.careDay = s.careDay || {}; s.careDay[by] = dateKey(t, s.tz); }
}
function habit(s, by, kind) {
  if (!by) return;
  const p = s.pet;
  p.aff = p.aff || {};
  p.aff[by] = p.aff[by] || {};
  p.aff[by][kind] = (p.aff[by][kind] || 0) + 1;
}
function earn(s, n) { s.coins += n; return n; }
const res = (ok, say, anim, extra) => Object.assign({ ok, say, anim }, extra);

// ---------- per i moduli (js/features) ----------
export { first as firstTime, care, habit, earn, count, res };
// Il cucciolo è a casa e sveglio abbastanza da fare qualcosa con voi?
export function petReady(s) {
  if (s.phase !== 'pet') return res(false, 'Il cucciolo non c\'è ancora.', 'neutral');
  if (s.pet.away) return res(false, 'È dalla nonna.', 'neutral');
  return null;
}

export function warmEgg(s, t, ms, by) {
  advance(s, t);
  if (s.phase !== 'egg') return { ready: false };
  const e = s.egg;
  e.warmBy = e.warmBy || {};
  const add = Math.max(0, ms) / 250;
  if (by) e.warmBy[by] = (e.warmBy[by] || 0) + add;
  if (by && isNight(t, null, s.tz)) { e.nightBy = e.nightBy || {}; e.nightBy[by] = (e.nightBy[by] || 0) + add; }
  let w = Math.min(100, e.warmth + add);
  // Si schiude solo se l'avete scaldato tutti e due (almeno un quinto a testa).
  const ids = playerIds(s);
  if (ids.length && by && !s.solo) { // s.solo: il nido di prova, dove si è da soli (server/core.js, makeProva)
    const both = ids.length === MAX_PLAYERS && ids.every(id => (e.warmBy[id] || 0) >= 20);
    if (!both) w = Math.min(w, 80);
  }
  e.warmth = w;
  const was = e.ready;
  if (w >= 100) e.ready = true;
  return { ready: e.ready, justReady: !was && e.ready, waiting: w >= 80 && !e.ready };
}

export function hatch(s, t, name, by) {
  advance(s, t);
  if (s.phase !== 'egg' || !(s.egg.ready || s.egg.warmth >= 100)) return null;
  // Covato di notte da tutti e due: una volta su cinque esce la specie segreta.
  const nb = s.egg.nightBy || {}, ids = playerIds(s);
  const nightBoth = ids.length === MAX_PLAYERS && ids.every(id => (nb[id] || 0) >= 20);
  const species = nightBoth && rnd(s) < 0.2 ? 'stellino' : s.egg.species, sp = SPECIES[species];
  const bond = {};
  for (const id of playerIds(s)) bond[id] = 30;
  s.pet = {
    species, name: cleanName(name) || sp.label, bornAt: t,
    full: 70, clean: 100, energy: 80, mood: 80, health: 100,
    asleep: false, sleptOnFloor: false, lightsOff: false, sick: false, grave: false,
    poops: [], crumbs: 0, nextPoopAt: null, lastCareAt: t, lonely: 0, flags: {},
    recent: [], eaten: {}, known: {}, plays: [], pokes: [], grudgeUntil: 0,
    bond, aff: {}, counts: {}, form: null, away: null, sleptAt: null,
  };
  s.lastEgg = s.egg;
  s.egg = null;
  s.phase = 'pet';
  const who = whoName(s, by);
  log(s, t, `${s.pet.name} è nato. Specie: ${sp.label}.${who ? ` Il nome l'ha scelto ${who}.` : ''}`, 'birth', by);
  first(s, 'nascita', t, `È nato ${s.pet.name}`);
  if (sp.secret) first(s, 'segreta', t, `Specie segreta: ${sp.label}!`);
  for (const f of hatchHooks) f(s, t, by);
  return s.pet;
}

export function newEgg(s, t) {
  advance(s, t);
  if (s.phase !== 'dead') return false;
  layEgg(s, t);
  return true;
}

export function feed(s, t, foodId, by) {
  advance(s, t);
  const p = s.pet, f = FOODS[foodId], sp = SPECIES[p.species];
  const who = whoName(s, by);
  if (p.asleep) return res(false, 'Zzz… sta dormendo.', 'sleep');
  if (s.pantry && !(s.pantry[foodId] > 0)) return res(false, foodId === 'biscotto' || foodId === 'zuppa' ? 'Finito! Si prepara in cucina.' : 'Finito! Passate dal mercatino.', 'neutral');
  if (p.full >= 92) return res(false, 'È pieno, non ce la fa più.', 'refuse');
  const likes = sp.likes.includes(foodId), hates = sp.hates.includes(foodId);
  if (hates && p.full >= 20) {
    p.mood = clamp(p.mood - 2);
    p.known[foodId] = 'hate';
    log(s, t, `${p.name} ha rifiutato ${f.label.toLowerCase()}${who ? ` da ${who}` : ''}: proprio no.`, 'food', by);
    return res(false, `${f.label}? Proprio no.`, 'yuck');
  }
  const r = p.recent;
  const streak = r.length >= 3 && r.slice(-3).every(x => x === foodId);
  const fav = by && habitOf(s, 'feed') === by;
  let fill = f.fill, mood = f.mood;
  if (likes) mood += 6;
  if (hates) mood -= 8;
  if (streak) { fill *= 0.5; mood -= 6; }
  if (fav) fill *= 1.15;
  p.full = clamp(p.full + fill);
  p.mood = clamp(p.mood + mood);
  p.health = clamp(p.health + f.health);
  p.crumbs = Math.min(6, p.crumbs + (f.crumbs || 0));
  if (s.pantry) s.pantry[foodId]--;
  r.push(foodId); if (r.length > 5) r.shift();
  p.eaten[foodId] = (p.eaten[foodId] || 0) + 1;
  if (likes) p.known[foodId] = 'like';
  if (!p.nextPoopAt) p.nextPoopAt = t + (3 + 2 * rnd(s)) * HOUR;
  care(s, t, by, likes ? 4 : 2);
  habit(s, by, 'feed');
  count(p, 'feed');
  const coins = earn(s, 1);
  first(s, 'pasto', t, `Il primo pasto: ${f.label.toLowerCase()}`);
  if (likes) first(s, 'preferito', t, `Ha scoperto che adora ${f.the}`);
  log(s, t, who ? `${who} gli ha dato: ${f.label.toLowerCase()}.` : `${p.name} ha mangiato: ${f.label.toLowerCase()}.`, 'food', by, { food: foodId });
  if (hates) return res(true, 'Lo mangia, ma con una smorfia.', 'yuck', { coins });
  if (streak) return res(true, 'Ancora? Inizia a stufarsi.', 'eat', { coins });
  if (likes) return res(true, `Adora ${f.the}!`, 'love', { coins });
  if (fav) return res(true, 'Da te mangia più volentieri.', 'happy', { coins });
  return res(true, 'Gnam!', 'eat', { coins });
}

export function scrub(s, t, amount) {
  advance(s, t);
  const p = s.pet;
  if (p.asleep) return false;
  p.clean = clamp(p.clean + amount);
  return true;
}

export function finishBath(s, t, scrubbed, by) {
  advance(s, t);
  const p = s.pet, sp = SPECIES[p.species];
  const who = whoName(s, by);
  if (p.asleep) return res(false, 'Sta dormendo, meglio dopo.', 'sleep');
  if (scrubbed < 5) return res(false, 'Non l\'hai nemmeno insaponato.', 'neutral');
  p.crumbs = 0;
  p.mood = clamp(p.mood + 4 + sp.bath * 8);
  care(s, t, by, sp.bath > 0 ? 4 : 2);
  count(p, 'bath');
  const coins = earn(s, 2);
  first(s, 'bagno', t, 'Il primo bagno');
  log(s, t, who ? `${who} gli ha fatto il bagno.` : `${p.name} ha fatto il bagno.`, 'bath', by);
  if (sp.bath > 0) return res(true, 'Che bello l\'acqua! Ne vuole ancora.', 'love', { coins });
  if (sp.bath < -1) return res(true, 'Sfrigola e sbuffa vapore: odia l\'acqua. Ma è pulito.', 'angry', { coins });
  if (sp.bath < 0) return res(true, 'Si scrolla tutto, un po\' offeso. Ma è pulito.', 'sulk', { coins });
  return res(true, 'Profuma di pulito!', 'happy', { coins });
}

export function canPlay(s, t) {
  advance(s, t);
  const p = s.pet;
  if (p.asleep) return res(false, 'Zzz… sta dormendo.', 'sleep');
  if (p.sick) return res(false, 'Non sta bene, non ha voglia di giocare.', 'sick');
  if (p.energy < 15) return res(false, 'È troppo stanco per correre.', 'tired');
  return res(true, '', 'happy');
}

export function play(s, t, by) {
  const c = canPlay(s, t);
  if (!c.ok) return c;
  const p = s.pet;
  p.plays = p.plays.filter(x => t - x < HOUR);
  const n = p.plays.length;
  p.plays.push(t);
  p.mood = clamp(p.mood + 12 / (1 + n * 0.35));
  p.energy = clamp(p.energy - 5);
  p.full = clamp(p.full - 3);
  care(s, t, by, n < 3 ? 3 : 1);
  count(p, 'play');
  const coins = n < 5 ? earn(s, 1) : 0;
  first(s, 'gioco', t, 'La prima partita a palla');
  const who = whoName(s, by);
  if (n === 0) log(s, t, who ? `${who} ha giocato a palla con ${p.name}.` : `${p.name} ha giocato a palla.`, 'play', by);
  if (n >= 8) return res(true, 'Ancora? È un po\' stanco…', 'tired', { coins });
  return res(true, n < 2 ? 'Presa!' : 'Ancora, ancora!', 'happy', { coins });
}

export function pet(s, t, by) {
  advance(s, t);
  const p = s.pet;
  if (p.asleep) { p.mood = clamp(p.mood + 0.5); return res(true, 'Sorride nel sonno.', 'sleep'); }
  if (p.grudgeUntil > t) return res(false, 'Ti ignora: è ancora offeso.', 'angry');
  p.pokes = p.pokes.filter(x => t - x < 15e3);
  p.pokes.push(t);
  if (p.pokes.length > 7) {
    p.grudgeUntil = t + 10 * MIN;
    p.pokes = [];
    p.mood = clamp(p.mood - 6);
    if (by && p.bond[by] !== undefined) p.bond[by] = Math.max(5, p.bond[by] - 3);
    const who = whoName(s, by);
    log(s, t, `${p.name} si è offeso${who ? ` con ${who}` : ''}: troppe coccole tutte insieme.`, 'sad', by);
    first(s, 'offeso', t, 'La prima volta che si è offeso');
    return res(false, 'Basta! Ti gira le spalle.', 'angry');
  }
  p.mood = clamp(p.mood + 3);
  care(s, t, by, 0.5);
  count(p, 'pet');
  return res(true, '', 'love');
}

export function toggleLights(s, t, by) {
  advance(s, t);
  const p = s.pet, sp = SPECIES[p.species];
  const night = isNight(t, sp, s.tz);
  const who = whoName(s, by);
  care(s, t, by, 1);
  if (!p.lightsOff) {
    p.lightsOff = true;
    const tucker = by && habitOf(s, 'sleep') === by;
    if (!p.asleep && (night || p.energy < (tucker ? 95 : 85))) {
      p.asleep = true; p.sleptOnFloor = false; p.sleptAt = t;
      habit(s, by, 'sleep');
      const coins = earn(s, 1);
      log(s, t, who ? `${who} l'ha messo a nanna.` : `${p.name} è andato a nanna.`, 'sleep', by);
      first(s, 'nanna', t, 'La prima nanna in cuccia');
      return res(true, tucker ? 'Con te si addormenta subito…' : 'Buonanotte…', 'sleep', { coins });
    }
    return res(true, p.asleep ? 'Dorme più tranquillo al buio.' : 'Non ha sonno, ma ci prova.', p.asleep ? 'sleep' : 'neutral');
  }
  p.lightsOff = false;
  if (!p.asleep) return res(true, '', 'neutral');
  if (p.energy >= 60) {
    wakeUp(s, t);
    return res(true, p.lastDream && p.lastDream.at === t ? `Ho sognato ${p.lastDream.text}!` : 'Buongiorno!', 'happy');
  }
  if (night) {
    p.asleep = false; p.sleptAt = null;
    p.mood = clamp(p.mood - 10);
    if (by && p.bond[by] !== undefined) p.bond[by] = Math.max(5, p.bond[by] - 4);
    log(s, t, who ? `${who} ha svegliato ${p.name} nel cuore della notte.` : `Qualcuno ha svegliato ${p.name} nel cuore della notte.`, 'sad', by);
    return res(true, 'L\'hai svegliato! È di pessimo umore.', 'angry');
  }
  return res(true, 'Dorme ancora un po\'.', 'sleep');
}

export function cleanPoop(s, t, i, by) {
  advance(s, t);
  const p = s.pet;
  if (!p.poops[i]) return res(false, '', 'neutral');
  p.poops.splice(i, 1);
  p.clean = clamp(p.clean + 4);
  p.mood = clamp(p.mood + 2);
  care(s, t, by, 1);
  const coins = earn(s, 2);
  const who = whoName(s, by);
  if (who) log(s, t, `${who} ha pulito la cacca.`, 'poop', by);
  return res(true, 'Pulito!', 'happy', { coins });
}

export function medicine(s, t, by) {
  advance(s, t);
  const p = s.pet;
  if (!p.sick) return res(false, 'Non serve, sta bene.', 'neutral');
  p.sick = false; p.grave = false;
  p.health = Math.max(45, clamp(p.health + 25));
  p.mood = clamp(p.mood - 5);
  care(s, t, by, 3);
  const who = whoName(s, by);
  log(s, t, who ? `${who} gli ha dato la medicina.` : `${p.name} ha preso la medicina.`, 'sick', by);
  return res(true, 'Che amara! Ma si sente già meglio.', 'yuck');
}

// Quando avete l'app aperta tutti e due nello stesso momento: le scintille.
export function together(s, t) {
  advance(s, t);
  if (s.phase !== 'pet' || t - (s.togetherAt || 0) < HOUR) return null;
  s.togetherAt = t;
  const p = s.pet;
  p.mood = clamp(p.mood + 10);
  for (const id in p.bond) p.bond[id] = Math.min(100, p.bond[id] + 3);
  if (!p.asleep) p.lonely = 0;
  log(s, t, `Eravate qui tutti e due: ${p.name} era felicissimo.`, 'together');
  first(s, 'insieme', t, 'La prima volta tutti e tre insieme');
  return res(true, 'Siete qui tutti e due!', 'love');
}

// ---------- dispensa e mercatino ----------

export function ensureMarket(s, t) {
  const day = dateKey(t, s.tz);
  if (s.market && s.market.day === day) return s.market;
  // Tutto il mercatino ogni giorno (servono tanti ingredienti per cucinare), con due offerte che cambiano.
  const ids = [...MARKET];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const deals = new Set(ids.slice(0, 2));
  s.market = {
    day,
    items: MARKET.map((id) => ({
      food: id,
      price: deals.has(id) ? Math.max(1, priceOf(id) - 1) : priceOf(id),
      stock: 3 + Math.floor(rnd(s) * 3),
      deal: deals.has(id),
    })),
  };
  return s.market;
}

export function buy(s, t, foodId, by) {
  advance(s, t);
  const m = ensureMarket(s, t);
  const it = m.items.find(x => x.food === foodId);
  if (!it) return res(false, 'Oggi al mercatino non c\'è.', 'neutral');
  if (it.stock <= 0) return res(false, 'Esaurito per oggi.', 'neutral');
  if (s.coins < it.price) return res(false, 'Non bastano le zampette.', 'neutral');
  s.coins -= it.price;
  it.stock--;
  s.pantry[foodId] = (s.pantry[foodId] || 0) + 1;
  const who = whoName(s, by);
  log(s, t, `${who || 'Qualcuno'} ha comprato al mercatino: ${goodOf(foodId).label.toLowerCase()}.`, 'shop', by);
  return res(true, '', 'neutral');
}
