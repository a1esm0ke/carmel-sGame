// Modulo "walk": la passeggiata nel quartiere e la collezione di tesori. Regole pure (server e telefoni).
// Si sceglie una meta sulla mappa, il cucciolo esce davvero per 20-60 minuti (s.pet.away),
// e al ritorno porta un tesoro, una storia e a volte un amico conosciuto per strada.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as HOME from './home.js';
import * as WARD from './wardrobe.js';
import * as SE from './secret.js';
import * as LV from './levels.js';

export const MIN_ENERGY = 25, MIN_FULL = 20;

// Le mete. min = durata vera. Cambi all'ora mentre è fuori (pioggia a parte).
export const DESTS = [
  { id: 'parco', label: 'Parco', at: 'al parco', min: 30, vibe: 'Erba alta, panchine e scoiattoli curiosi.',
    per: { full: -6, energy: -12, mood: 14, clean: -4 } },
  { id: 'panetteria', label: 'Panetteria', at: 'in panetteria', min: 20, vibe: 'Profumo di pane caldo e briciole per tutti.',
    per: { full: 4, energy: -8, mood: 12, clean: -2 } },
  { id: 'lago', label: 'Lago', at: 'al lago', min: 45, vibe: 'Acqua ferma, papere e sassi piatti da far rimbalzare.',
    per: { full: -6, energy: -10, mood: 14, clean: -6 } },
  { id: 'collina', label: 'Collina', at: 'in collina', min: 60, vibe: 'Una bella salita, vento e il quartiere tutto sotto.',
    per: { full: -9, energy: -18, mood: 16, clean: -5 } },
  { id: 'mercato', label: 'Mercato dei fiori', at: 'al mercato dei fiori', min: 35, vibe: 'Bancarelle colorate, petali e campanelli.',
    per: { full: -5, energy: -9, mood: 13, clean: -3 } },
];
export const DEST = Object.fromEntries(DESTS.map(d => [d.id, d]));

// I tesori. r: c = comune, u = non comune, r = raro, v = rarissimo, l = leggendario (scala in js/rarity.js). at: dove si trovano.
export const TREASURES = [
  { id: 'rametto', label: 'Rametto perfetto', r: 'c', at: ['parco', 'collina'] },
  { id: 'sasso', label: 'Sasso liscio', r: 'c', at: ['lago', 'collina'] },
  { id: 'piuma', label: 'Piuma grigia', r: 'c', at: ['parco', 'lago'] },
  { id: 'pigna', label: 'Pigna', r: 'c', at: ['collina', 'parco'] },
  { id: 'foglia', label: 'Foglia rossa', r: 'c', at: ['parco', 'collina'] },
  { id: 'soffione', label: 'Soffione', r: 'u', at: ['collina', 'parco'] },
  { id: 'ghianda2', label: 'Ghianda doppia', r: 'u', at: ['parco'] },
  { id: 'lumachina', label: 'Conchiglia di lumaca', r: 'u', at: ['parco', 'lago'] },
  { id: 'panino', label: 'Panino tondo', r: 'c', at: ['panetteria'] },
  { id: 'zucchero', label: 'Bustina di zucchero', r: 'c', at: ['panetteria'] },
  { id: 'conchiglia', label: 'Conchiglia del lago', r: 'u', at: ['lago'] },
  { id: 'petalo', label: 'Petalo di rosa', r: 'c', at: ['mercato'] },
  { id: 'nastro', label: 'Nastro colorato', r: 'u', at: ['mercato', 'panetteria'] },
  { id: 'bottone', label: 'Bottone perso', r: 'u', at: ['mercato', 'panetteria'] },
  { id: 'quadrifoglio', label: 'Quadrifoglio', r: 'r', at: ['parco', 'collina'] },
  { id: 'biglia', label: 'Biglia di vetro', r: 'r', at: ['mercato', 'parco'] },
  { id: 'cuoresasso', label: 'Sasso a cuore', r: 'r', at: ['lago'] },
  { id: 'aquilone', label: 'Aquilone caduto', r: 'r', at: ['collina'] },
  { id: 'piumairone', label: 'Piuma d\'airone', r: 'r', at: ['lago'] },
  { id: 'cornetto', label: 'Cornetto intero', r: 'r', at: ['panetteria'] },
  { id: 'girasole', label: 'Girasole', r: 'r', at: ['mercato'] },
  { id: 'cristallo', label: 'Cristallo', r: 'r', at: ['collina'] },
  { id: 'campanello', label: 'Campanellino', r: 'r', at: ['mercato', 'panetteria'] },
  { id: 'chiave', label: 'Chiavetta minuscola', r: 'v', at: ['parco', 'panetteria', 'lago', 'collina', 'mercato'] },
  { id: 'moneta', label: 'Moneta antica', r: 'v', at: ['collina', 'lago'] },
  { id: 'bottiglia', label: 'Messaggio in bottiglia', r: 'v', at: ['lago'] },
  { id: 'corona', label: 'Corona di margherite', r: 'v', at: ['parco', 'mercato'] },
  { id: 'fischietto', label: 'Fischietto di legno', r: 'v', at: ['collina', 'panetteria'] },
  { id: 'stella', label: 'Stella cadente in un barattolo', r: 'l', at: ['collina', 'parco', 'mercato'] },
  { id: 'perla', label: 'Perla del lago', r: 'l', at: ['lago'] },
  { id: 'biscottoro', label: 'Biscotto d\'oro della fortuna', r: 'l', at: ['panetteria'] },
];
// Probabilità di ogni rarità per un tesoro normale (giri al parco del mese a parte). Somma 1.
export const TIER_ODDS = { l: 0.004, v: 0.046, r: 0.13, u: 0.24, c: 0.58 };
// Ritrovamenti rarissimi: un arredo o un accessorio della vetrina, portato a casa da una passeggiata intera.
export const FIND_ODDS = 1 / 250;
// Un'amica leggendaria: tra gli incontri (30% delle passeggiate), una su 60: circa 1 passeggiata su 200.
export const LEGEND_FRIEND_ODDS = 1 / 60;
// L'oggetto del mese: si trova solo al Parco e solo in quel mese (indice 0 = gennaio).
export const MONTHLY = [
  { id: 'mese01', label: 'Guanto spaiato' },
  { id: 'mese02', label: 'Cuoricino di carta' },
  { id: 'mese03', label: 'Primula' },
  { id: 'mese04', label: 'Petali di ciliegio' },
  { id: 'mese05', label: 'Fragolina di bosco' },
  { id: 'mese06', label: 'Ciliegie gemelle' },
  { id: 'mese07', label: 'Occhiali da sole minuscoli' },
  { id: 'mese08', label: 'Fetta d\'anguria' },
  { id: 'mese09', label: 'Matita smarrita' },
  { id: 'mese10', label: 'Castagna' },
  { id: 'mese11', label: 'Fungo con il cappello' },
  { id: 'mese12', label: 'Pallina di Natale' },
].map(x => ({ ...x, r: 'm', at: ['parco'] }));
export const ALL = [...TREASURES, ...MONTHLY];
export const TREASURE = Object.fromEntries(ALL.map(x => [x.id, x]));
export const RARITY = { c: R.label('c'), u: R.label('u'), r: R.label('r'), v: R.label('v'), l: R.label('l'), m: 'Oggetto del mese' };
// La rarità nella scala unica (l'oggetto del mese conta come raro: si trova una volta al mese).
export const rarityOf = (x) => (x && x.r === 'm' ? R.RARE : R.norm(x && x.r));

// Amici conosciuti per strada.
export const FRIENDS = [
  { id: 'pino', name: 'Pino il riccio', at: ['parco', 'collina'] },
  { id: 'olga', name: 'Olga la lumaca', at: ['parco', 'mercato'] },
  { id: 'tito', name: 'Tito il passerotto', at: ['parco', 'panetteria'] },
  { id: 'mirtilla', name: 'Mirtilla la coccinella', at: ['mercato', 'collina'] },
  { id: 'baffo', name: 'Baffo, il gatto del fornaio', at: ['panetteria'] },
  { id: 'ugo', name: 'Ugo il rospo', at: ['lago'] },
  { id: 'lalla', name: 'Lalla la paperella', at: ['lago'] },
  { id: 'ciuffo', name: 'Ciuffo lo scoiattolo', at: ['parco', 'collina'] },
  { id: 'nina', name: 'Nina la talpa', at: ['collina'] },
  { id: 'bruno', name: 'Bruno, il cane del fiorista', at: ['mercato'] },
  { id: 'bianca', name: 'Bianca, la cerva delle stelle', at: ['collina', 'lago', 'parco'], legend: true },
];
// Rarità degli amici e peso negli incontri.
const FRIEND_RARITY = { pino: R.COMMON, olga: R.COMMON, tito: R.COMMON, lalla: R.COMMON, ciuffo: R.COMMON, mirtilla: R.UNCOMMON, ugo: R.UNCOMMON, nina: R.UNCOMMON, baffo: R.RARE, bruno: R.RARE, bianca: R.LEGENDARY };
const FRIEND_WEIGHT = { [R.COMMON]: 6, [R.UNCOMMON]: 3, [R.RARE]: 1 };
export const friendRarity = (id) => FRIEND_RARITY[id] || R.COMMON;
export const FRIEND = Object.fromEntries(FRIENDS.map(x => [x.id, x]));

const STORIES = {
  parco: [
    'Al parco ha inseguito una farfalla fino alla fontana, poi si è fermato a guardarla.',
    'Al parco si è rotolato nell\'erba alta finché non gli girava la testa.',
    'Al parco ha contato le panchine: dice che sono "tantissime".',
    'Al parco ha provato a fare amicizia con un piccione, che però aveva fretta.',
    'Al parco ha sentito suonare una chitarra e ha fatto un balletto.',
  ],
  panetteria: [
    'In panetteria il fornaio gli ha fatto annusare il pane appena sfornato.',
    'In panetteria si è messo in fila come un cliente vero, serissimo.',
    'In panetteria ha trovato una briciola gigante e l\'ha mangiata con gli occhi chiusi.',
    'Davanti alla panetteria ha guardato la vetrina dei dolci per dieci minuti buoni.',
  ],
  lago: [
    'Al lago ha visto un airone e ha provato a stare su una zampa sola.',
    'Al lago ha lanciato un sasso: ha fatto zero rimbalzi, ma un bel tuffo.',
    'Al lago le papere gli hanno insegnato a dondolare camminando.',
    'Al lago si è specchiato nell\'acqua e si è fatto le boccacce.',
  ],
  collina: [
    'In collina è arrivato in cima tutto di corsa, poi si è seduto sbuffando.',
    'In collina il vento gli scompigliava il pelo e lui rideva.',
    'Dalla collina ha cercato casa vostra tra i tetti, e l\'ha trovata.',
    'In collina ha rotolato giù per un pezzo di prato, apposta.',
  ],
  mercato: [
    'Al mercato dei fiori ha annusato ogni vaso, uno per uno.',
    'Al mercato dei fiori una signora gli ha messo un petalo sulla testa.',
    'Al mercato dei fiori si è nascosto tra i girasoli per farvi uno scherzo.',
    'Al mercato dei fiori ha starnutito sulle margherite, poi ha chiesto scusa.',
  ],
};
const RAIN = [
  'Ha piovuto: è saltato in tutte le pozzanghere, nessuna esclusa.',
  'Con la pioggia ha camminato sotto le grondaie, contando le gocce.',
  'Pioveva, e lui ha aperto la bocca per assaggiare le gocce.',
];
const SNOW = [
  'C\'era la neve: ha lasciato impronte dappertutto e ha assaggiato un fiocco.',
  'Con la neve ha provato a fare un pupazzo, è venuto piccolissimo.',
];

const pick = (s, list) => list[Math.floor(S.rnd(s) * list.length) % list.length];
function pickFriend(s, list) {
  const ws = list.map(f => FRIEND_WEIGHT[friendRarity(f.id)] || 1);
  let r = S.rnd(s) * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((r -= ws[i]) < 0) return list[i];
  return list[list.length - 1];
}
// Gli arredi e gli accessori della vetrina che si possono trovare per strada (rarissimi e leggendari, non di stagione).
export function findables() {
  const out = [];
  for (const [id, x] of Object.entries(HOME.ITEMS)) if (x.vetrina && !x.months && R.rank(R.ofItem(x)) >= 3) out.push({ kind: 'casa', id });
  for (const [id, x] of Object.entries(WARD.ITEMS)) if (x.vetrina && !x.months && R.rank(R.ofItem(x)) >= 3) out.push({ kind: 'armadio', id });
  return out;
}
function ownedFind(s, f) {
  if (f.kind === 'casa') return !!(s.home && s.home.owned && s.home.owned[f.id]);
  return !!(s.wardrobe && s.wardrobe.owned && s.wardrobe.owned[f.id]);
}

// Lo stato del modulo, creato pigramente.
export function walkState(s) {
  s.walk = s.walk || { walks: 0, places: {}, treasures: {}, friends: {}, monthly: {}, last: null, seq: 0 };
  return s.walk;
}
export const monthKey = (s, t) => S.dateKey(t, s.tz).slice(0, 7);
export function monthlyFor(s, t) { return MONTHLY[+monthKey(s, t).slice(5, 7) - 1]; }
export function foundCount(s) {
  const tr = (s.walk && s.walk.treasures) || {};
  return { base: TREASURES.filter(x => tr[x.id]).length, monthly: MONTHLY.filter(x => tr[x.id]).length };
}

// Si può uscire? Ritorna un risultato di errore o null.
export function canWalk(s, t) {
  const no = S.petReady(s);
  if (no) return s.pet && s.pet.away && s.pet.away.kind ? S.res(false, 'È già fuori.', 'neutral') : no;
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo.', 'sleep');
  if (p.sick) return S.res(false, 'Sta male: prima curatelo, poi si esce.', 'sick');
  if (S.isNight(t, S.SPECIES[p.species], s.tz)) return S.res(false, 'Fuori è buio: la passeggiata domani!', 'tired');
  if (p.energy < MIN_ENERGY) return S.res(false, 'Sono troppo stanco per uscire…', 'tired');
  if (p.full < MIN_FULL) return S.res(false, 'Ho la pancia vuota! Prima la pappa.', 'hungry');
  return null;
}

function start(s, t, args, by) {
  const d = args && Object.prototype.hasOwnProperty.call(DEST, args.dest) ? DEST[args.dest] : null; // non "__proto__"…
  if (!d) return S.res(false, 'Questa meta non c\'è sulla mappa.', 'neutral');
  const no = canWalk(s, t);
  if (no) return no;
  const p = s.pet;
  p.away = { kind: 'walk', dest: d.id, from: t, until: t + d.min * S.MIN, by: by || null, label: 'A passeggio' };
  p.lightsOff = false;
  S.count(p, 'walk');
  S.habit(s, by, 'walk');
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha portato ${p.name} ${d.at}.`, 'walk', by);
  return S.res(true, 'Evviva, si esce!', 'happy', { dest: d.id, until: p.away.until });
}

function call(s, t, args, by) {
  const p = s.pet;
  if (s.phase !== 'pet' || !p || !p.away || p.away.kind !== 'walk') return S.res(false, 'È già a casa.', 'neutral');
  const last = comeHome(s, t, by, true);
  return S.res(true, last.treasure ? 'Eccomi! Ho un regalo per voi.' : 'Di già? Va bene, torno!', 'happy', { walk: last });
}

// Sceglie il tesoro: prima la rarità, poi uno della meta (meglio se ancora da scoprire).
function rollTreasure(s, t, dest) {
  const w = walkState(s);
  if (dest === 'parco') {
    const m = monthlyFor(s, t), ym = monthKey(s, t);
    const mo = w.monthly[ym] = w.monthly[ym] || { tries: 0, found: false };
    if (!mo.found) {
      // Mai una punizione: la probabilità cresce a ogni giro al parco del mese.
      const chance = Math.min(0.9, 0.3 + 0.2 * mo.tries);
      mo.tries++;
      if (S.rnd(s) < chance) { mo.found = true; return m.id; }
    }
  }
  const x = S.rnd(s), o = TIER_ODDS;
  let tier = x < o.l ? 'l' : x < o.l + o.v ? 'v' : x < o.l + o.v + o.r ? 'r' : x < o.l + o.v + o.r + o.u ? 'u' : 'c';
  let pool = TREASURES.filter(z => z.r === tier && z.at.includes(dest));
  if (!pool.length) { tier = 'c'; pool = TREASURES.filter(z => z.r === 'c' && z.at.includes(dest)); }
  const weights = pool.map(z => (w.treasures[z.id] ? 1 : 3));
  let r = S.rnd(s) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= weights[i]) < 0) return pool[i].id;
  return pool[pool.length - 1].id;
}

// Lo riporta a casa e prepara i regali. early = richiamato prima del tempo.
export function comeHome(s, t, by, early) {
  const p = s.pet, a = p.away, d = DEST[a.dest] || DESTS[0], w = walkState(s);
  const end = Math.min(t, a.until);
  const q = Math.max(0, Math.min(1, (end - a.from) / Math.max(1, a.until - a.from)));
  const wx = S.currentWeather(s, t);
  const wet = !!(wx && (wx.kind === 'rain' || wx.kind === 'storm'));
  const snow = !!(wx && wx.kind === 'snow');
  p.away = null;
  S.care(s, t, a.by || by, early ? 1 : 3);
  if (by && by !== a.by) S.care(s, t, by, 1);
  const firstPlace = !w.places[d.id];
  w.walks++;
  w.places[d.id] = (w.places[d.id] || 0) + 1;
  w.seq = (w.seq || 0) + 1;

  let treasure = null, isNew = false, coins = 0, friend = null, newFriend = false;
  if (q >= 0.5) {
    treasure = rollTreasure(s, t, d.id);
    const tr = w.treasures[treasure];
    isNew = !tr;
    if (tr) tr.count++;
    else w.treasures[treasure] = { count: 1, firstAt: t, by: a.by || null, dest: d.id };
  }
  let find = null;
  if (q >= 0.5 && !early && S.rnd(s) < FIND_ODDS) {
    const left = findables().filter(f => !ownedFind(s, f) && (f.kind !== 'casa' || LV.unlocked(s, 'casa'))); // un arredo solo con la casa aperta (livelli)
    if (left.length) {
      const f = pick(s, left);
      const g = f.kind === 'casa' ? HOME.grant(s, t, f.id, a.by || by, { price: 0, how: 'walk' }) : WARD.grant(s, t, f.id, a.by || by, { price: 0, how: 'walk' });
      if (g.ok) { find = f; S.firstTime(s, 'walk.ritrovamento', t, `Trovato a passeggio: ${(f.kind === 'casa' ? HOME.ITEMS : WARD.ITEMS)[f.id].name}`); }
    }
  }
  if (q >= 0.5 && S.rnd(s) < (early ? 0.2 : 0.45)) coins = S.earn(s, 1 + Math.floor(S.rnd(s) * (early ? 1 : 3)));
  if (q >= 0.3 && S.rnd(s) < (early ? 0.15 : 0.3)) {
    const here = FRIENDS.filter(f => f.at.includes(d.id) && !f.legend);
    const fresh = here.filter(f => !w.friends[f.id]);
    const legend = FRIENDS.find(f => f.legend && f.at.includes(d.id));
    const f = legend && S.rnd(s) < LEGEND_FRIEND_ODDS ? legend : pickFriend(s, fresh.length && S.rnd(s) < 0.7 ? fresh : here);
    newFriend = !w.friends[f.id];
    w.friends[f.id] = w.friends[f.id] || { met: t, times: 0, dest: d.id };
    w.friends[f.id].times++;
    w.friends[f.id].last = t;
    friend = f.id;
  }
  let story = q < 0.3 ? `Ha fatto giusto due passi ${d.at} ed è già di ritorno.` : pick(s, STORIES[d.id]);
  if (q >= 0.3 && wet) story += ' ' + pick(s, RAIN);
  else if (q >= 0.3 && snow) story += ' ' + pick(s, SNOW);
  if (friend) {
    const fn = FRIEND[friend].name;
    story += newFriend ? ` Per strada ha conosciuto ${fn}.` : ` Ha rivisto ${fn}, che ormai lo saluta da lontano.`;
  }

  // I segreti della passeggiata: non sono tesori normali (non stanno nella collezione), solo nei Segreti del Diario.
  let secret = null;
  if (q >= 0.5 && !early) {
    const h = S.hourOf(a.from, s.tz);
    if (d.id === 'collina' && h >= SE.SUNSET.from && h < SE.SUNSET.to && SE.isCarmela(S.whoName(s, a.by))) secret = SE.reveal(s, t, 'tramonto', a.by);
    // i segreti di un giorno solo, al mercato: finché il mercato è chiuso per il nido (livelli) valgono anche al parco
    else if (market(s, d.id) && SE.isWomensDay(s, a.from)) secret = SE.reveal(s, t, 'mimosa', a.by || by);
    else if (market(s, d.id) && SE.isNov25(s, a.from)) secret = SE.reveal(s, t, 'spilla', a.by || by);
    if (secret && secret.again) secret = null;
  }
  const def = treasure && TREASURE[treasure];
  w.last = { id: w.seq, at: t, dest: d.id, by: a.by || null, calledBy: early ? by || null : null, early: !!early,
    q: Math.round(q * 100) / 100, treasure, isNew, coins, friend, newFriend, story, wet, find, secret: secret ? secret.key : null };

  S.firstTime(s, 'walk', t, `La prima passeggiata: ${d.label.toLowerCase()}`);
  if (firstPlace) S.firstTime(s, `walk.${d.id}`, t, `Prima volta ${d.at}`);
  if (def && def.r === 'r') S.firstTime(s, 'walk.raro', t, `Il primo tesoro raro: ${def.label.toLowerCase()}`);
  if (def && def.r === 'v') S.firstTime(s, 'walk.rarissimo', t, `Un tesoro rarissimo: ${def.label.toLowerCase()}`);
  if (def && def.r === 'l') S.firstTime(s, `walk.leggendario.${def.id}`, t, `Un tesoro leggendario: ${def.label.toLowerCase()}`);
  if (friend && newFriend && friendRarity(friend) === R.LEGENDARY) S.firstTime(s, 'walk.amico.leggendario', t, `Un'amica leggendaria: ${FRIEND[friend].name}`);
  if (def && def.r === 'm') S.firstTime(s, 'walk.mese', t, `Il primo oggetto del mese: ${def.label.toLowerCase()}`);
  if (friend && newFriend) S.firstTime(s, 'walk.amico', t, `Il primo amico del quartiere: ${FRIEND[friend].name}`);

  const gift = def ? `, con ${def.r === 'c' || def.r === 'u' ? 'un regalo' : def.r === 'l' ? 'un tesoro leggendario' : 'un tesoro'}: ${def.label.toLowerCase()}` : '';
  const who = early && by ? ` (l'ha richiamato ${S.whoName(s, by) || 'qualcuno'})` : '';
  S.log(s, t, `${p.name} è tornato dalla passeggiata ${d.at}${gift}${coins ? ` e ${coins} ${coins === 1 ? 'zampetta' : 'zampette'}` : ''}${who}.`, 'walk');
  return w.last;
}

// Il mercato dei fiori, per i segreti di un giorno: finché è chiuso per il nido (js/features/levels.js) vale anche il parco.
const market = (s, dest) => dest === 'mercato' || (dest === 'parco' && !LV.unlocked(s, 'mercato'));

// Ogni minuto simulato mentre è fuori.
function away(s, t, h) {
  const p = s.pet, a = p.away, d = DEST[a.dest] || DESTS[0];
  const sp = S.SPECIES[p.species] || {};
  const wx = S.currentWeather(s, t);
  const wet = !!(wx && (wx.kind === 'rain' || wx.kind === 'storm'));
  const k = d.per;
  p.full = S.clamp(p.full + k.full * (k.full < 0 ? sp.hunger || 1 : 1) * h);
  p.energy = S.clamp(p.energy + k.energy * (wet ? 1.2 : 1) * h);
  p.clean = S.clamp(p.clean + (k.clean - (wet ? 14 : 0)) * h);
  p.mood = S.clamp(p.mood + (wet && p.species === 'brace' ? -4 : wet ? k.mood * 0.6 : k.mood) * h);
  if (t >= a.until) comeHome(s, t, a.by, false);
}

export default {
  id: 'walk',
  actions: { start, call },
  quiet: [],
  tick: null,
  away: { walk: away },
  notify(s, ev, others) {
    if (ev.type !== 'walk.start' || !ev.result || !ev.result.ok || !s.pet) return [];
    const d = DEST[ev.result.dest];
    const who = S.whoName(s, ev.by) || 'Qualcuno';
    return others.map(pid => ({ pid, title: `${s.pet.name} è a passeggio`, body: `${who} ha portato ${s.pet.name} ${d ? d.at : 'a fare un giro'}. Torna tra ${d ? d.min : 30} minuti.`, tag: 'walk' }));
  },
};
