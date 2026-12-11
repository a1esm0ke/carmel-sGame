// Modulo "garden": l'orto sul davanzale. Regole pure (server e telefoni).
// Tre vasi (un quarto si compra): si pianta un seme, si annaffia, cresce piano (ore vere, non minuti),
// e alla fine si raccoglie. Le piante da frutto riempiono la dispensa, i fiori finiscono nell'Erbario.
// La bustina misteriosa può dare un fiore raro; il Fiore d'arcobaleno (leggendario) esce solo se l'avete
// annaffiato in due almeno due giorni mentre cresceva. Quando il cucciolo è dalla nonna, l'orto aspetta.
// Stato in s.garden (creato pigramente).
import * as S from '../sim.js';
import * as R from '../rarity.js';

const { HOUR, DAY } = S;

// hours = ore di crescita (con l'acqua) per arrivare a maturazione.
export const SEEDS = {
  fragole:   { id: 'fragole',   label: 'Fragole',            kind: 'fruit',  hours: 36, price: 4,  yield: { fragole: 3 }, color: '#ff3d5a' },
  zucca:     { id: 'zucca',     label: 'Zucca',              kind: 'fruit',  hours: 60, price: 6,  yield: { verdure: 3 },   color: '#ff9a3d' },
  melo:      { id: 'melo',      label: 'Melo nano',          kind: 'fruit',  hours: 84, price: 8,  yield: { mela: 5 },    color: '#ff5a5a' },
  margherita:{ id: 'margherita',label: 'Margherita',         kind: 'flower', hours: 24, price: 3,  flower: 'margherita' },
  girasole:  { id: 'girasole',  label: 'Girasole',           kind: 'flower', hours: 48, price: 5,  flower: 'girasole' },
  tulipano:  { id: 'tulipano',  label: 'Tulipano',           kind: 'flower', hours: 48, price: 5,  flower: 'tulipano', months: [1, 2, 3, 4] },
  misteriosa:{ id: 'misteriosa',label: 'Bustina misteriosa', kind: 'flower', hours: 60, price: 10, mystery: true },
};

// I fiori dell'Erbario, dal più comune al leggendario.
export const FLOWERS = {
  margherita: { id: 'margherita', label: 'Margherita',        rarity: R.COMMON,    color: '#ffffff', core: '#ffc23d', coins: 2 },
  girasole:   { id: 'girasole',   label: 'Girasole',          rarity: R.COMMON,    color: '#ffc23d', core: '#8a5a3c', coins: 3 },
  tulipano:   { id: 'tulipano',   label: 'Tulipano',          rarity: R.UNCOMMON,  color: '#ff5a8a', core: '#ff5a8a', coins: 3 },
  viola:      { id: 'viola',      label: 'Viola del pensiero',rarity: R.UNCOMMON,  color: '#8a5cf6', core: '#ffe08a', coins: 4 },
  lavanda:    { id: 'lavanda',    label: 'Lavanda',           rarity: R.RARE,      color: '#b48ae6', core: '#b48ae6', coins: 6 },
  rosa:       { id: 'rosa',       label: 'Rosa rossa',        rarity: R.RARE,      color: '#e2304a', core: '#b8203a', coins: 6 },
  luna:       { id: 'luna',       label: 'Fiore di luna',     rarity: R.VERY_RARE, color: '#cfe0ff', core: '#fff6a8', coins: 12, night: true },
  arcobaleno: { id: 'arcobaleno', label: 'Fiore d\'arcobaleno',rarity: R.LEGENDARY, color: '#ff8fb0', core: '#ffc23d', coins: 30 },
};
// Cosa esce dalla bustina misteriosa (pesi per rarità, poi un fiore a caso di quella rarità).
export const MYSTERY = { [R.COMMON]: 40, [R.UNCOMMON]: 32, [R.RARE]: 19, [R.VERY_RARE]: 8.5, [R.LEGENDARY]: 0.5 };

export const RULES = {
  pots: 3, maxPots: 4, potPrice: 40,
  dryHours: 30,            // un vaso annaffiato resta umido per circa 30 ore
  wiltHours: 72,           // dopo 3 giorni a secco la piantina appassisce
  togetherBoost: 1.25,     // nei giorni in cui annaffiate in due cresce un po' più in fretta
  legendTogetherDays: 2,   // giorni "in due" durante la crescita per sperare nel Fiore d'arcobaleno
  bloomMood: 0.6,          // umore all'ora per ogni fiore sbocciato nei vasi (al massimo 3)
  maxSeeds: 12,            // semi in tasca per tipo
};

const no = (say, anim = 'neutral') => S.res(false, say, anim);

export function ensure(s) {
  if (!s.garden || typeof s.garden !== 'object') s.garden = { pots: [], seeds: { ...STARTER }, book: {}, wday: {}, potsN: RULES.pots };
  const g = s.garden;
  g.seeds = g.seeds || {};
  g.book = g.book || {};
  g.wday = g.wday || {};
  g.potsN = Math.min(RULES.maxPots, Math.max(RULES.pots, g.potsN || RULES.pots));
  g.pots = Array.isArray(g.pots) ? g.pots : [];
  while (g.pots.length < g.potsN) g.pots.push(null);
  return g;
}
// I primi semi sono un regalo: una margherita e delle fragole, per cominciare subito.
export const STARTER = { margherita: 1, fragole: 1 };
export const gardenOf = (s) => (s && s.garden) || { pots: Array(RULES.pots).fill(null), seeds: { ...STARTER }, book: {}, wday: {}, potsN: RULES.pots };

// A che punto è un vaso: 'empty' | 'seed' | 'sprout' | 'growing' | 'ready' | 'wilted'.
export function stageOf(pot) {
  if (!pot) return 'empty';
  if (pot.wilted) return 'wilted';
  if (pot.ready) return 'ready';
  const f = pot.grow / SEEDS[pot.seed].hours;
  return f < 0.2 ? 'seed' : f < 0.6 ? 'sprout' : 'growing';
}
export const progressOf = (pot) => (pot && SEEDS[pot.seed] ? Math.min(1, pot.grow / SEEDS[pot.seed].hours) : 0);
export const thirsty = (pot) => !!pot && !pot.ready && !pot.wilted && pot.water <= 25;
// Le ore che mancano (con l'acqua): per il "pronto tra circa…".
export const hoursLeft = (pot) => (pot && !pot.ready ? Math.max(0, SEEDS[pot.seed].hours - pot.grow) : 0);

// I semi che si possono comprare in questo mese (1..12).
export function seedsOnSale(s, t) {
  const m = +S.dateKey(t, s && s.tz).slice(5, 7); // il mese della coppia, come negozio e armadio (il server gira in UTC)
  return Object.values(SEEDS).filter(d => !d.months || d.months.includes(m));
}

// Annaffiato in due "oggi"?
export function togetherToday(s, t) {
  const g = gardenOf(s), day = S.dateKey(t, s.tz);
  const ids = Object.keys(s.players || {});
  return ids.length === 2 && ids.every(id => g.wday[id] === day);
}

// ---------- il tempo che passa ----------
function tick(s, t, h) {
  const g = s.garden;
  if (!g || !g.pots) return;
  const boost = togetherToday(s, t) ? RULES.togetherBoost : 1;
  let blooms = 0;
  for (let i = 0; i < g.pots.length; i++) {
    const pot = g.pots[i];
    if (!pot || pot.wilted) continue;
    if (pot.ready) { if (SEEDS[pot.seed].kind === 'flower') blooms++; continue; }
    if (pot.water > 0) {
      pot.water = Math.max(0, pot.water - (100 / RULES.dryHours) * h);
      pot.dry = 0;
      pot.grow += h * boost;
      if (pot.grow >= SEEDS[pot.seed].hours) ripen(s, t, pot);
    } else {
      pot.dry = (pot.dry || 0) + h;
      if (pot.dry >= RULES.wiltHours) {
        pot.wilted = true;
        S.log(s, t, `La piantina di ${SEEDS[pot.seed].label.toLowerCase()} è appassita: nessuno l'ha annaffiata.`, 'garden');
      }
    }
  }
  if (blooms && s.pet) s.pet.mood += RULES.bloomMood * Math.min(3, blooms) * h;
}

// La pianta arriva a maturazione: per i fiori si decide adesso quale fiore è (deterministico, S.rnd).
function ripen(s, t, pot) {
  const d = SEEDS[pot.seed];
  pot.ready = true;
  pot.readyAt = t;
  pot.water = 0;
  if (d.kind !== 'flower') return;
  if (!d.mystery) { pot.out = d.flower; return; }
  let r = R.roll(S.rnd(s), MYSTERY);
  if (r === R.LEGENDARY && (pot.together || []).length < RULES.legendTogetherDays) r = R.VERY_RARE;
  const pool = Object.values(FLOWERS).filter(f => f.rarity === r);
  pot.out = pool[Math.floor(S.rnd(s) * pool.length)].id;
}

// ---------- azioni ----------
const potIndex = (g, args) => {
  const i = args && Number.isInteger(+args.pot) ? +args.pot : -1;
  return i >= 0 && i < g.potsN ? i : -1;
};

function buy(s, t, args, by) {
  const id = args && args.seed;
  const d = SEEDS[id];
  if (!d) return no('Questo seme non c\'è.');
  if (!seedsOnSale(s, t).includes(d)) return no('Questo seme non è di stagione.');
  const g = ensure(s);
  if ((g.seeds[id] || 0) >= RULES.maxSeeds) return no('Ne avete già un sacchetto pieno.');
  if (s.coins < d.price) return no('Non bastano le zampette.');
  s.coins -= d.price;
  g.seeds[id] = (g.seeds[id] || 0) + 1;
  return S.res(true, `Una bustina di semi: ${d.label.toLowerCase()}.`, 'happy', { seed: id, spent: d.price });
}

function buyPot(s, t, args, by) {
  const g = ensure(s);
  if (g.potsN >= RULES.maxPots) return no('Sul davanzale non ci sta un altro vaso.');
  if (s.coins < RULES.potPrice) return no('Non bastano le zampette.');
  s.coins -= RULES.potPrice;
  g.potsN++;
  g.pots.push(null);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha messo un vaso nuovo sul davanzale.`, 'garden', by);
  return S.res(true, 'Un vaso nuovo sul davanzale!', 'happy', { spent: RULES.potPrice });
}

function plant(s, t, args, by) {
  const nr = S.petReady(s);
  if (nr) return nr;
  const g = ensure(s);
  const i = potIndex(g, args);
  if (i < 0) return no('Quel vaso non c\'è.');
  const d = SEEDS[args.seed];
  if (!d) return no('Questo seme non c\'è.');
  if (!(g.seeds[d.id] > 0)) return no('Non avete questo seme: passate dal negozio, reparto Orto.');
  if (g.pots[i] && !g.pots[i].wilted) return no('In questo vaso c\'è già qualcosa.');
  g.seeds[d.id]--;
  g.pots[i] = { seed: d.id, at: t, by: by || null, grow: 0, water: 100, dry: 0, together: [], waterers: by ? [by] : [] };
  markWater(s, t, g.pots[i], by);
  S.care(s, t, by, 1);
  S.count(s.pet, 'plant');
  S.firstTime(s, 'garden.semina', t, `Il primo seme nell'orto: ${d.label.toLowerCase()}`);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha piantato ${d.label.toLowerCase()} e ${s.pet.name} ha guardato tutto.`, 'garden', by);
  return S.res(true, `Piantato! ${s.pet.name} annusa la terra.`, 'happy', { pot: i, seed: d.id });
}

// Segna chi ha annaffiato oggi; se oggi l'hanno fatto tutti e due, il vaso ricorda il giorno "in due".
function markWater(s, t, pot, by) {
  const g = s.garden, day = S.dateKey(t, s.tz);
  if (by) g.wday[by] = day;
  if (togetherToday(s, t)) {
    for (const p of g.pots) if (p && !p.ready && !p.wilted && (p.waterers || []).length && !(p.together || []).includes(day)) {
      p.together = (p.together || []).concat(day).slice(-14);
    }
  }
}

function water(s, t, args, by) {
  const nr = S.petReady(s);
  if (nr) return nr;
  const g = ensure(s);
  const i = potIndex(g, args);
  if (i < 0) return no('Quel vaso non c\'è.');
  const pot = g.pots[i];
  if (!pot) return no('Il vaso è vuoto: prima un seme.');
  if (pot.wilted) return no('È appassita… toglietela e piantate di nuovo.', 'sad');
  if (pot.ready) return no('È già pronta da raccogliere!');
  if (pot.water >= 80) return no('La terra è ancora bagnata. Troppa acqua fa male.');
  const wasTogether = togetherToday(s, t);
  pot.water = 100;
  pot.waterers = Array.from(new Set((pot.waterers || []).concat(by ? [by] : []))).slice(-2);
  markWater(s, t, pot, by);
  const both = !wasTogether && togetherToday(s, t);
  S.care(s, t, by, 1);
  S.habit(s, by, 'garden');
  if (both) S.firstTime(s, 'garden.insieme', t, 'L\'orto annaffiato in due');
  return S.res(true, both ? 'Oggi l\'avete annaffiato in due: cresce più in fretta!' : 'Glu glu: la terra beve.', 'happy', { pot: i, both });
}

function pick(s, t, args, by) {
  const nr = S.petReady(s);
  if (nr) return nr;
  const g = ensure(s);
  const i = potIndex(g, args);
  if (i < 0) return no('Quel vaso non c\'è.');
  const pot = g.pots[i];
  if (!pot) return no('Il vaso è vuoto.');
  const who = S.whoName(s, by) || 'Qualcuno';
  if (pot.wilted) {
    g.pots[i] = null;
    return S.res(true, 'Vaso svuotato. Si riprova!', 'neutral', { pot: i, cleared: true });
  }
  if (!pot.ready) return no('Non è ancora pronta. Pazienza!');
  const d = SEEDS[pot.seed];
  g.pots[i] = null;
  S.care(s, t, by, 2);
  S.count(s.pet, 'harvest');
  if (d.kind === 'fruit') {
    s.pantry = s.pantry || {};
    for (const [food, n] of Object.entries(d.yield)) s.pantry[food] = (s.pantry[food] || 0) + n;
    const what = Object.entries(d.yield).map(([f, n]) => `${n} ${S.goodOf(f).label.toLowerCase()}`).join(', ');
    S.firstTime(s, 'garden.raccolto', t, `Il primo raccolto dell'orto: ${d.label.toLowerCase()}`);
    S.log(s, t, `${who} ha raccolto ${d.label.toLowerCase()} dall'orto: ${what} in dispensa.`, 'garden', by);
    return S.res(true, `Raccolto! ${what} in dispensa.`, 'love', { pot: i, seed: d.id, yield: d.yield });
  }
  const f = FLOWERS[pot.out] || FLOWERS.margherita;
  const e = g.book[f.id];
  const newly = !e;
  if (e) e.n++; else g.book[f.id] = { at: t, by: by || null, n: 1 };
  const coins = S.earn(s, f.coins + (newly ? 2 : 0));
  S.firstTime(s, 'garden.fiore', t, `Il primo fiore dell'Erbario: ${f.label.toLowerCase()}`);
  if (newly && R.rank(f.rarity) >= 3) S.firstTime(s, `garden.${f.id}`, t, `Nell'orto è sbocciato: ${f.label}!`);
  S.log(s, t, `${who} ha colto ${f.label === 'Rosa rossa' ? 'una rosa rossa' : `un fiore: ${f.label.toLowerCase()}`} e l'ha messo nell'Erbario.`, 'garden', by, { flower: f.id });
  s.pet.mood = S.clamp(s.pet.mood + 4);
  return S.res(true, newly ? `Un fiore nuovo per l'Erbario: ${f.label}!` : `${f.label}, che profumo!`, 'love', { pot: i, flower: f.id, newly, coins, rarity: f.rarity });
}

// ---------- notifiche e visite ----------
function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type === 'garden.pick' && r.ok && r.flower && r.newly && R.rank(r.rarity) >= 2) {
    const f = FLOWERS[r.flower];
    return others.map(pid => ({ pid, title: `Nell'orto: ${f.label}!`, body: `${S.whoName(s, ev.by) || 'Qualcuno'} l'ha appena colto. ${R.label(f.rarity)} per l'Erbario.`, tag: 'garden' }));
  }
  return [];
}

function onVisit(s, t, by, prevSeen) {
  const g = s.garden;
  if (!g || !g.pots || s.phase !== 'pet') return null;
  const fresh = g.pots.filter(p => p && p.ready && p.readyAt > (prevSeen || 0));
  if (fresh.length) {
    const d = SEEDS[fresh[0].seed];
    return fresh.length > 1 ? `Nell'orto ci sono ${fresh.length} piante pronte da raccogliere!` : `Nell'orto: ${d.kind === 'flower' ? 'è sbocciato un fiore' : `${d.label.toLowerCase()} pronte da raccogliere`}!`;
  }
  const dry = g.pots.filter(thirsty).length;
  return dry && t - (prevSeen || 0) >= 6 * HOUR ? `L'orto ha sete: ${dry === 1 ? 'un vaso aspetta' : `${dry} vasi aspettano`} un po' d'acqua.` : null;
}

export default {
  id: 'garden',
  actions: { buy, buyPot, plant, water, pick },
  quiet: [],
  tick,
  notify,
  onVisit,
};
