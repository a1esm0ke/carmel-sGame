// Modulo "cook": "Cuciniamo insieme". Regole pure (server e telefoni).
// Si mescolano due o tre ingredienti della dispensa: se la combinazione è una ricetta
// nasce un piatto (e si scopre nel ricettario), altrimenti un Pasticcio, che si mangia lo stesso.
// Il cucciolo lo mangia subito, con le stesse condizioni del pasto normale.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as SE from './secret.js';

// fav: specie per cui è il piatto del cuore. Effetti: fill, mood, health, energy.
export const RECIPES = [
  { id: 'frullato', label: 'Frullato di fragole', a: 'un frullato di fragole', ing: ['fragole', 'latte'], fill: 26, mood: 9, health: 2, energy: 3, fav: ['perla'], hint: 'Qualcosa di fresco con il latte…' },
  { id: 'inzuppati', label: 'Biscotti inzuppati', a: 'dei biscotti inzuppati', ing: ['biscotto', 'latte'], fill: 24, mood: 10, health: 0, energy: 2, fav: ['briciola'], hint: 'La colazione dei campioni, da tuffare…' },
  { id: 'macedonia', label: 'Macedonia', a: 'una macedonia', ing: ['mela', 'fragole'], fill: 30, mood: 7, health: 4, energy: 2, fav: ['lillo', 'bongo'], hint: 'Tutta frutta, tagliata a pezzetti…' },
  { id: 'crumble', label: 'Crumble di mele', a: 'un crumble di mele', ing: ['mela', 'biscotto'], fill: 28, mood: 9, health: 1, energy: 1, fav: ['tartufo'], hint: 'Frutta sotto, briciole croccanti sopra…' },
  { id: 'vellutata', label: 'Vellutata di mele', a: 'una vellutata di mele', ing: ['zuppa', 'mela'], fill: 44, mood: 5, health: 4, energy: 3, fav: ['muschio'], hint: 'Una zuppa con un tocco di frutta…' },
  { id: 'frappe', label: 'Frappè di mela', a: 'un frappè di mela', ing: ['mela', 'latte'], fill: 30, mood: 7, health: 2, energy: 3, fav: ['stellino', 'zigzag'], hint: 'Si beve con la cannuccia, ed è verde…' },
  { id: 'crostini', label: 'Zuppa coi crostini', a: 'una zuppa coi crostini', ing: ['zuppa', 'biscotto'], fill: 40, mood: 7, health: 2, energy: 2, fav: ['brace'], hint: 'Calda, con qualcosa che scrocchia dentro…' },
  { id: 'biscofragola', label: 'Biscotti alla fragola', a: 'dei biscotti alla fragola', ing: ['biscotto', 'fragole'], fill: 24, mood: 11, health: 0, energy: 1, fav: ['lupetto'], hint: 'Croccanti, con un cuore rosso…' },
  { id: 'pappa', label: 'Pappa al latte', a: 'una pappa al latte', ing: ['zuppa', 'latte'], fill: 42, mood: 5, health: 3, energy: 4, fav: ['pigiamino'], hint: 'Calda e bianca, come quella della nonna…' },
  { id: 'torta', label: 'Torta di mele', a: 'una torta di mele', ing: ['mela', 'biscotto', 'latte'], fill: 40, mood: 13, health: 1, energy: 3, fav: ['tic'], hint: 'Tre ingredienti, una fetta da festa…' },
  { id: 'crostata', label: 'Crostata di fragole', a: 'una crostata di fragole', ing: ['fragole', 'biscotto', 'latte'], fill: 38, mood: 13, health: 1, energy: 2, fav: ['nuvola'], hint: 'Una base friabile, la crema e qualcosa di rosso…' },
  { id: 'arcobaleno', label: 'Frullato arcobaleno', a: 'un frullato arcobaleno', ing: ['mela', 'fragole', 'latte'], fill: 40, mood: 11, health: 4, energy: 4, fav: ['volt'], hint: 'Tutti i colori della frutta, in un bicchiere…' },
  { id: 'minestrone', label: 'Minestrone coi crostini', a: 'un minestrone coi crostini', ing: ['zuppa', 'mela', 'biscotto'], fill: 54, mood: 7, health: 4, energy: 3, fav: ['dino', 'rocco'], hint: 'Il piatto più sostanzioso, con tre cose dentro…' },
  { id: 'merenda', label: 'Merenda della nonna', a: 'la merenda della nonna', ing: ['mela', 'fragole', 'biscotto'], fill: 40, mood: 12, health: 2, energy: 2, fav: ['pinna'], hint: 'Frutta e qualcosa di croccante, come ai vecchi tempi…' },
];
// Rarità della scoperta: due ingredienti facili = comune, con la zuppa = non comune, tre ingredienti = raro o rarissimo.
const RECIPE_RARITY = {
  frullato: R.COMMON, inzuppati: R.COMMON, macedonia: R.COMMON, crumble: R.COMMON, frappe: R.COMMON, biscofragola: R.COMMON,
  vellutata: R.UNCOMMON, crostini: R.UNCOMMON, pappa: R.UNCOMMON,
  torta: R.RARE, crostata: R.RARE, arcobaleno: R.RARE,
  minestrone: R.VERY_RARE, merenda: R.VERY_RARE,
  caramello: R.VERY_RARE,
  mou: R.LEGENDARY,
};
export const rarityOf = (id) => RECIPE_RARITY[id] || R.COMMON;
// Le ricette base: con gli ingredienti crudi del mercatino si prepara una teglia o una pentola intera,
// che va in dispensa a porzioni. Il voto della preparazione (0-100, dal minigioco dei fornelli) cambia le porzioni.
export const BASICS = {
  biscotti: { id: 'biscotti', label: 'Biscotti', ing: { farina: 1, uova: 1, zucchero: 1, burro: 1 }, out: 'biscotto', n: 4 },
  zuppa:    { id: 'zuppa',    label: 'Zuppa di verdure', ing: { verdure: 2, latte: 1 }, out: 'zuppa', n: 3 },
};
// Il voto in stelle: 0 = bruciacchiato, 3 = perfetto.
export function starsOf(score) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  return score >= 85 ? 3 : score >= 60 ? 2 : score >= 30 ? 1 : 0;
}
export const STAR_WORDS = ["Un po' bruciacchiato", 'Si può fare', 'Buono!', 'Perfetto!'];
export function canBake(s, id) {
  const b = Object.prototype.hasOwnProperty.call(BASICS, id) ? BASICS[id] : null; // non "__proto__", "constructor"…
  if (!b) return S.res(false, "Questa ricetta non c'è.", 'neutral');
  if (s.phase !== 'pet') return S.res(false, "Il cucciolo non c'è ancora.", 'neutral');
  const pantry = s.pantry || {};
  const miss = Object.entries(b.ing).find(([x, n]) => !((pantry[x] || 0) >= n));
  if (miss) return S.res(false, `Manca ${S.goodOf(miss[0]).the}! Passate dal mercatino.`, 'neutral');
  return null;
}
// La ricetta segreta: non compare nel ricettario finché non la fate (vedi js/features/secret.js).
export const SECRET_RECIPES = [
  { id: 'caramello', label: 'Caramello', a: 'un cucchiaio di caramello', ing: ['zucchero', 'burro'], fill: 8, mood: 12, health: -1, energy: 3, fav: [], secret: true },
  { id: 'mou', label: 'Caramelle mou', a: 'delle caramelle mou', ing: ['zucchero', 'burro', 'latte'], fill: 14, mood: 16, health: -1, energy: 4, fav: [], secret: true, needs: 'caramello' },
];
export const PASTICCIO = { id: 'pasticcio', label: 'Pasticcio', a: 'un pasticcio', fill: 0, mood: 4, health: 0, energy: 0, fav: [] };
export const RULES = {
  togetherWindow: 10 * S.MIN,   // tutti e due ai fornelli entro dieci minuti
  togetherCooldown: S.HOUR,     // il bonus "a quattro mani" al massimo una volta ogni ora
  discoverCoins: 3,
  favCoins: 3,
  togetherCoins: 2,
  togetherMood: 8,
  // zampette in più alla scoperta di una ricetta difficile
  rareBonus: { [R.RARE]: 2, [R.VERY_RARE]: 4 },
};

const byId = Object.fromEntries([...RECIPES, ...SECRET_RECIPES, PASTICCIO].map(r => [r.id, r]));
export const recipeById = (id) => byId[id] || null;
const keyOf = (ings) => [...ings].sort().join('+');
const byKey = Object.fromEntries([...RECIPES, ...SECRET_RECIPES].map(r => [keyOf(r.ing), r]));

// Che piatto viene fuori da questi ingredienti (in qualsiasi ordine)? Ritorna sempre qualcosa: al massimo un Pasticcio.
// Una ricetta segreta con `needs` (le mou) viene solo dopo aver scoperto l'altra (il caramello).
export function match(ings, s) {
  const r = byKey[keyOf(ings)];
  if (r && r.needs && s && !SE.foundOf(s)[r.needs]) return PASTICCIO;
  return r || PASTICCIO;
}
// Il piatto preferito di una specie.
export function favoriteOf(species) {
  return RECIPES.find(r => r.fav.includes(species)) || null;
}
export function book(s) {
  return (s.cook && s.cook.book) || {};
}
export function discovered(s) {
  const b = book(s);
  return RECIPES.filter(r => b[r.id]).length;
}
function ensure(s) {
  s.cook = s.cook || { book: {}, last: {}, togetherAt: 0, recent: [] };
  s.cook.basics = s.cook.basics || {};
  s.cook.book = s.cook.book || {};
  s.cook.last = s.cook.last || {};
  s.cook.recent = s.cook.recent || [];
  return s.cook;
}

// Controllo senza toccare lo stato (anche per l'interfaccia): ritorna un risultato di errore o null.
export function check(s, ings) {
  const nr = S.petReady(s);
  if (nr) return nr;
  if (!Array.isArray(ings) || ings.length < 2 || ings.length > 3) return S.res(false, 'Servono due o tre ingredienti.', 'neutral');
  if (ings.some(x => typeof x !== 'string' || !S.goodOf(x))) return S.res(false, 'Questo ingrediente non c\'è.', 'neutral');
  if (new Set(ings).size !== ings.length) return S.res(false, 'Ingredienti tutti diversi, per favore.', 'neutral');
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo.', 'sleep');
  const pantry = s.pantry || {};
  const miss = ings.find(x => !(pantry[x] > 0));
  if (miss) return S.res(false, `Manca ${S.goodOf(miss).the}! Passate dal mercatino.`, 'neutral');
  if (p.full >= 92) return S.res(false, 'È pieno, non ce la fa più.', 'refuse');
  return null;
}

function make(s, t, args, by) {
  const ings = args && args.ingredients;
  const bad = check(s, ings);
  if (bad) return bad;
  const p = s.pet, sp = S.SPECIES[p.species], c = ensure(s);
  const who = S.whoName(s, by);
  const dish = match(ings, s);
  const isPast = dish === PASTICCIO;
  const fav = dish.fav.includes(p.species);
  const likesN = ings.filter(x => sp.likes.includes(x)).length;
  const hatesN = ings.filter(x => sp.hates.includes(x)).length;

  // Gli effetti: quelli del piatto, o per il pasticcio un po' di tutto (sazia comunque).
  let fill = isPast ? Math.round(ings.reduce((a, x) => a + (S.FOODS[x] ? S.FOODS[x].fill : 6), 0) * 0.7) : dish.fill;
  let mood = dish.mood + likesN * 2 - hatesN * 3;
  let health = isPast ? 0 : dish.health, energy = dish.energy;
  if (fav) mood += 12;
  const again = c.recent.length >= 2 && c.recent.slice(-2).every(x => x === dish.id) && !isPast;
  if (again) { fill *= 0.6; mood -= 6; }
  const handy = by && S.habitOf(s, 'feed') === by;
  if (handy) fill *= 1.15;
  const stars = starsOf(args && args.score);
  if (stars !== null) { mood += [-4, 0, 3, 6][stars]; if (stars === 0) fill *= 0.85; }

  // Tutti e due ai fornelli a poca distanza: "a quattro mani".
  let together = false;
  if (by) {
    const other = Object.entries(c.last).find(([pid, at]) => pid !== by && t - at <= RULES.togetherWindow && at > (c.togetherAt || 0));
    if (other && t - (c.togetherAt || 0) >= RULES.togetherCooldown) { together = true; c.togetherAt = t; mood += RULES.togetherMood; }
    c.last[by] = t;
  }

  // Si consuma un ingrediente per tipo e lo mangia subito.
  for (const x of ings) s.pantry[x]--;
  p.full = S.clamp(p.full + fill);
  p.mood = S.clamp(p.mood + mood);
  p.health = S.clamp(p.health + health);
  p.energy = S.clamp(p.energy + energy);
  if (ings.includes('biscotto')) p.crumbs = Math.min(6, (p.crumbs || 0) + 1);
  for (const x of ings) if (S.FOODS[x]) p.eaten[x] = (p.eaten[x] || 0) + 1;
  c.recent.push(dish.id); if (c.recent.length > 5) c.recent.shift();
  if (!p.nextPoopAt) p.nextPoopAt = t + (3 + 2 * S.rnd(s)) * S.HOUR;
  S.care(s, t, by, fav ? 6 : 3);
  S.habit(s, by, 'feed');
  S.count(p, 'feed');
  S.count(p, 'cook');

  // Il ricettario.
  const entry = c.book[dish.id];
  const newly = !entry && !isPast;
  if (entry) { entry.times++; entry.lastAt = t; }
  else c.book[dish.id] = { at: t, by: by || null, times: 1, lastAt: t };
  let coins = 1;
  if (newly) {
    coins += RULES.discoverCoins + (RULES.rareBonus[rarityOf(dish.id)] || 0);
    if (R.rank(rarityOf(dish.id)) >= 3) S.firstTime(s, 'cook.rarissima', t, `Una ricetta rarissima: ${dish.label}`);
    S.firstTime(s, 'cook.prima', t, `La prima ricetta: ${dish.label}`);
    if (fav) { coins += RULES.favCoins; S.firstTime(s, 'cook.preferito', t, `Il piatto preferito di ${p.name}: ${dish.label.toLowerCase()}`); }
  }
  if (isPast && !entry) S.firstTime(s, 'cook.pasticcio', t, 'Il primo pasticcio in cucina');
  if (together) { coins += RULES.togetherCoins; S.firstTime(s, 'cook.insieme', t, 'Cucinato a quattro mani!'); }
  const secret = dish.secret ? SE.reveal(s, t, dish.id, by) : null;
  if (stars === 3) { coins += 1; S.firstTime(s, 'cook.perfetto', t, `Il primo piatto perfetto: ${dish.label.toLowerCase()}`); }
  S.earn(s, coins);

  log(s, t, `${who || 'Qualcuno'} ha cucinato ${dish.a} per ${p.name}${together ? ', a quattro mani' : ''}.`, by, dish.id, ings);

  const extra = { coins, dish: dish.id, ingredients: [...ings], newly, fav, together, pasticcio: isPast, stars, secret };
  if (isPast) return S.res(true, hatesN ? 'Un pasticcio… lo mangia ridendo, con una smorfia.' : 'Un pasticcio! Lo mangia ridendo.', 'happy', extra);
  if (fav) return S.res(true, `Il suo piatto preferito! ${dish.label}!`, 'love', extra);
  if (again) return S.res(true, `Ancora ${dish.label.toLowerCase()}? Buono, ma un po' meno.`, 'eat', extra);
  if (together) return S.res(true, 'Cucinato a quattro mani: è ancora più buono!', 'love', extra);
  if (hatesN) return S.res(true, 'Lo mangia, ma qualcosa non lo convince.', 'yuck', extra);
  if (likesN) return S.res(true, `${dish.label}, che bontà!`, 'love', extra);
  return S.res(true, `Gnam, ${dish.label.toLowerCase()}!`, 'eat', extra);
}
// Una teglia di biscotti o una pentola di zuppa: va in dispensa a porzioni.
function bake(s, t, args, by) {
  const id = args && args.recipe;
  const bad = canBake(s, id);
  if (bad) return bad;
  const b = BASICS[id], c = ensure(s);
  const stars = starsOf(args.score);
  for (const [x, n] of Object.entries(b.ing)) s.pantry[x] -= n;
  const n = Math.max(1, b.n + (stars === 3 ? 1 : stars === 0 ? -1 : 0));
  s.pantry[b.out] = (s.pantry[b.out] || 0) + n;
  let together = false;
  if (by) {
    const other = Object.entries(c.last).find(([pid, at]) => pid !== by && t - at <= RULES.togetherWindow && at > (c.togetherAt || 0));
    if (other && t - (c.togetherAt || 0) >= RULES.togetherCooldown) { together = true; c.togetherAt = t; }
    c.last[by] = t;
  }
  const e = c.basics[id] || (c.basics[id] = { times: 0, best: 0, at: t, by: by || null });
  e.times++;
  e.best = Math.max(e.best, stars || 0);
  let coins = 1 + (stars === 3 ? 2 : 0) + (together ? RULES.togetherCoins : 0);
  S.earn(s, coins);
  if (s.pet) S.count(s.pet, 'cook');
  S.firstTime(s, `cook.base.${id}`, t, `La prima volta ai fornelli: ${b.label.toLowerCase()}`);
  if (stars === 3) S.firstTime(s, 'cook.perfetto', t, `Il primo piatto perfetto: ${b.label.toLowerCase()}`);
  const who = S.whoName(s, by) || 'Qualcuno';
  const what = `${n} ${n === 1 ? S.FOODS[b.out].label.toLowerCase() : (b.out === 'biscotto' ? 'biscotti' : 'porzioni di zuppa')}`;
  S.log(s, t, `${who} ha preparato ${b.label.toLowerCase()}${together ? ' a quattro mani' : ''}: ${what} in dispensa.`, 'food', by, { basic: id });
  return S.res(true, `${stars !== null ? STAR_WORDS[stars] + ' ' : ''}${what} in dispensa.`, 'happy', { recipe: id, n, out: b.out, stars, coins, together });
}

// Ai nidi nati prima della cucina vera: una volta sola, gli ingredienti per cominciare.
function onVisit(s, t) {
  if (s.phase !== 'pet') return null;
  const c = ensure(s);
  if (c.kit) return null;
  c.kit = true;
  s.pantry = s.pantry || {};
  if ('farina' in s.pantry) return null;
  Object.assign(s.pantry, { farina: 1, uova: 1, zucchero: 1, burro: 1, verdure: 2 });
  return 'Novità in cucina: ora al mercatino ci sono gli ingredienti, e biscotti e zuppa si preparano ai fornelli. In dispensa trovate quelli per cominciare!';
}

function log(s, t, text, by, dish, ings) {
  S.log(s, t, text, 'food', by, { dish, ingredients: [...ings] });
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'cook.make' || !r.ok || !r.newly || !s.pet) return [];
  const d = byId[r.dish];
  if (!d) return [];
  const who = S.whoName(s, ev.by) || 'Qualcuno';
  const ings = d.ing.map(x => S.FOODS[x].label.toLowerCase()).join(' + ');
  const body = r.fav ? `${who} ha scoperto il piatto preferito di ${s.pet.name}: ${d.label.toLowerCase()} (${ings}).` : `${who} ha scoperto ${d.label.toLowerCase()}: ${ings}.`;
  return others.map(pid => ({ pid, title: 'Nuova ricetta nel ricettario!', body, tag: 'cook' }));
}

export default {
  id: 'cook',
  actions: { make, bake },
  quiet: [],
  tick: null,
  notify,
  onVisit,
};
