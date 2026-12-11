// Cuciniamo insieme: ricette, pasticci, ricettario e cucina a quattro mani.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import cook, { RECIPES, PASTICCIO, RULES, match, favoriteOf, discovered } from '../js/features/cook.js';

const at = (h, m = 0, d = 1, mo = 1) => new Date(2026, mo, d, h, m).getTime();
const MAKE = cook.actions.make;

function hatched(species, seed = 7) {
  const s = S.newGame(at(9), seed);
  S.addPlayer(s, at(9), 'a', 'Ale');
  S.addPlayer(s, at(9), 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, at(9), 1000, 'a'); S.warmEgg(s, at(9), 1000, 'b'); }
  S.hatch(s, at(9), 'Gnocco', 'a');
  if (species) s.pet.species = species;
  return s;
}
function hungry(s, t) {
  S.advance(s, t);
  Object.assign(s.pet, { full: 30, mood: 50, energy: 70, health: 90, asleep: false, lightsOff: false, sick: false });
  s.pantry = { mela: 5, biscotto: 5, zuppa: 5, fragole: 5, latte: 5 };
}
const cookAt = (s, t, ings, by = 'a') => { S.advance(s, t); return MAKE(s, t, { ingredients: ings }, by); };

test('le ricette: tra 12 e 16, ingredienti validi e diversi, combinazioni uniche', () => {
  assert.ok(RECIPES.length >= 12 && RECIPES.length <= 16);
  const keys = new Set();
  for (const r of RECIPES) {
    assert.ok(r.ing.length >= 2 && r.ing.length <= 3, r.id);
    assert.equal(new Set(r.ing).size, r.ing.length, r.id);
    for (const x of r.ing) assert.ok(S.FOODS[x], `${r.id}: ${x}`);
    const k = [...r.ing].sort().join('+');
    assert.ok(!keys.has(k), `doppione ${k}`);
    keys.add(k);
    assert.ok(r.hint && r.label && r.a);
  }
  for (const sp of Object.keys(S.SPECIES)) assert.ok(favoriteOf(sp), `manca il preferito di ${sp}`);
});

test('la ricetta si riconosce in qualsiasi ordine; il resto è un pasticcio', () => {
  assert.equal(match(['fragole', 'latte']).id, 'frullato');
  assert.equal(match(['latte', 'fragole']).id, 'frullato');
  assert.equal(match(['latte', 'mela', 'biscotto']).id, 'torta');
  assert.equal(match(['biscotto', 'latte', 'mela']).id, 'torta');
  assert.equal(match(['zuppa', 'fragole']), PASTICCIO);
});

test('controlli: dispensa, ingredienti validi, sonno e pancia piena (senza consumare nulla)', () => {
  const s = hatched('muschio');
  hungry(s, at(10));
  const before = JSON.stringify(s.pantry);
  assert.equal(cookAt(s, at(10), ['mela']).ok, false);
  assert.equal(cookAt(s, at(10), ['mela', 'mela']).ok, false);
  assert.equal(cookAt(s, at(10), ['mela', 'latte', 'zuppa', 'fragole']).ok, false);
  assert.equal(cookAt(s, at(10), ['mela', 'pizza']).ok, false);
  assert.equal(MAKE(s, at(10), {}, 'a').ok, false);
  s.pantry.latte = 0;
  const r1 = cookAt(s, at(10), ['mela', 'latte']);
  assert.equal(r1.ok, false); assert.match(r1.say, /mercatino/);
  s.pantry.latte = 5;
  s.pet.asleep = true;
  assert.equal(cookAt(s, at(10), ['mela', 'latte']).ok, false);
  s.pet.asleep = false; s.pet.full = 95;
  const r2 = cookAt(s, at(10), ['mela', 'latte']);
  assert.equal(r2.ok, false); assert.equal(r2.anim, 'refuse');
  assert.equal(JSON.stringify({ ...s.pantry, latte: 5 }), JSON.stringify({ ...JSON.parse(before), latte: 5 }));
  assert.equal(s.pantry.mela, 5, 'niente consumato');
  assert.ok(!s.cook || !Object.keys(s.cook.book).length);
});

test('cucinare consuma un ingrediente per tipo, sfama, conta come pasto e scrive nel diario', () => {
  const s = hatched('briciola');
  hungry(s, at(10));
  s.pet.nextPoopAt = null;
  const coins = s.coins, full = s.pet.full;
  const r = cookAt(s, at(10), ['latte', 'fragole']);
  assert.equal(r.ok, true);
  assert.equal(r.dish, 'frullato');
  assert.equal(s.pantry.latte, 4); assert.equal(s.pantry.fragole, 4); assert.equal(s.pantry.mela, 5);
  assert.ok(s.pet.full > full);
  assert.ok(s.pet.nextPoopAt > at(10));
  assert.equal(s.pet.aff.a.feed, 1);
  assert.equal(s.coins, coins + r.coins);
  assert.ok(s.log.some(e => e.text === 'Ale ha cucinato un frullato di fragole per Gnocco.'));
});

test('la scoperta: ghiande e album una volta sola, poi si conta', () => {
  const s = hatched('briciola');
  hungry(s, at(10));
  const r1 = cookAt(s, at(10), ['fragole', 'latte']);
  assert.equal(r1.newly, true);
  assert.equal(r1.coins, 1 + RULES.discoverCoins);
  assert.equal(s.firsts['cook.prima'].text, 'La prima ricetta: Frullato di fragole');
  assert.deepEqual(Object.keys(s.cook.book), ['frullato']);
  assert.equal(s.cook.book.frullato.by, 'a');
  hungry(s, at(12));
  const r2 = cookAt(s, at(12), ['latte', 'fragole'], 'b');
  assert.equal(r2.newly, false);
  assert.equal(r2.coins, 1);
  assert.equal(s.cook.book.frullato.times, 2);
  assert.equal(s.cook.book.frullato.by, 'a', 'resta di chi l\'ha scoperta');
  assert.equal(discovered(s), 1);
});

test('il pasticcio si mangia lo stesso, con una risata, e non entra nel ricettario', () => {
  const s = hatched('muschio');
  hungry(s, at(10));
  const coins = s.coins, full = s.pet.full;
  const r = cookAt(s, at(10), ['zuppa', 'fragole']);
  assert.equal(r.ok, true);
  assert.equal(r.pasticcio, true); assert.equal(r.newly, false);
  assert.match(r.say, /pasticcio/i);
  assert.ok(s.pet.full > full);
  assert.equal(s.coins, coins + 1);
  assert.equal(discovered(s), 0);
  assert.ok(s.firsts['cook.pasticcio']);
});

test('il piatto preferito della specie: grande amore e voce nell\'album', () => {
  const s = hatched('perla');
  hungry(s, at(10));
  const mood = s.pet.mood;
  const r = cookAt(s, at(10), ['fragole', 'latte']);
  assert.equal(r.fav, true); assert.equal(r.anim, 'love');
  assert.equal(r.coins, 1 + RULES.discoverCoins + RULES.favCoins);
  assert.ok(s.pet.mood - mood >= 20);
  assert.match(s.firsts['cook.preferito'].text, /Il piatto preferito di Gnocco/);
  const s2 = hatched('brace');
  hungry(s2, at(10));
  assert.equal(cookAt(s2, at(10), ['fragole', 'latte']).fav, false);
  assert.ok(!s2.firsts['cook.preferito']);
});

test('cucinato a quattro mani: entro dieci minuti, una volta ogni tanto', () => {
  const s = hatched('briciola');
  hungry(s, at(10));
  const r1 = cookAt(s, at(10), ['mela', 'fragole'], 'a');
  assert.equal(r1.together, false);
  hungry(s, at(10, 6));
  const r2 = cookAt(s, at(10, 6), ['mela', 'fragole'], 'b');
  assert.equal(r2.together, true);
  assert.equal(r2.coins, 1 + RULES.togetherCoins);
  assert.equal(s.firsts['cook.insieme'].text, 'Cucinato a quattro mani!');
  hungry(s, at(10, 8));
  assert.equal(cookAt(s, at(10, 8), ['mela', 'biscotto'], 'a').together, false, 'non subito di nuovo');
  // Lo stesso giocatore due volte non vale.
  const s2 = hatched('briciola');
  hungry(s2, at(10));
  cookAt(s2, at(10), ['mela', 'fragole'], 'a');
  hungry(s2, at(10, 3));
  assert.equal(cookAt(s2, at(10, 3), ['mela', 'latte'], 'a').together, false);
  // Troppo tempo dopo non vale.
  hungry(s2, at(10, 30));
  assert.equal(cookAt(s2, at(10, 30), ['mela', 'latte'], 'b').together, false);
});

test('avvisa l\'altro solo quando si scopre una ricetta', () => {
  const s = hatched('briciola');
  hungry(s, at(10));
  const r = cookAt(s, at(10), ['biscotto', 'latte']);
  const msgs = cook.notify(s, { type: 'cook.make', by: 'a', result: r }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
  assert.match(msgs[0].body, /Ale/);
  hungry(s, at(11));
  const r2 = cookAt(s, at(11), ['biscotto', 'latte']);
  assert.equal(cook.notify(s, { type: 'cook.make', by: 'a', result: r2 }, ['b']).length, 0);
});

test('lo stato resta serializzabile', () => {
  const s = hatched('nuvola');
  hungry(s, at(10));
  const r = cookAt(s, at(10), ['fragole', 'biscotto', 'latte']);
  assert.equal(r.dish, 'crostata');
  const back = JSON.parse(JSON.stringify(s));
  assert.deepEqual(back.cook, s.cook);
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

// ---------- la cucina vera: ingredienti crudi, ricette base e voto ----------
import { BASICS, starsOf } from '../js/features/cook.js';
const BAKE = cook.actions.bake;

test('ricette base: consumano gli ingredienti e riempiono la dispensa a porzioni, secondo il voto', () => {
  const s = hatched('muschio');
  S.advance(s, at(10));
  s.pantry = { farina: 3, uova: 3, zucchero: 3, burro: 3, verdure: 2, latte: 1, biscotto: 0, zuppa: 0 };
  const r = BAKE(s, at(10), { recipe: 'biscotti', score: 95 }, 'a');
  assert.ok(r.ok, r.say);
  assert.equal(r.stars, 3);
  assert.equal(s.pantry.biscotto, BASICS.biscotti.n + 1);
  assert.equal(s.pantry.farina, 2);
  const r2 = BAKE(s, at(10, 5), { recipe: 'biscotti', score: 10 }, 'a');
  assert.equal(r2.stars, 0);
  assert.equal(s.pantry.biscotto, BASICS.biscotti.n * 2);
  const z = BAKE(s, at(11), { recipe: 'zuppa', score: 70 }, 'a');
  assert.ok(z.ok);
  assert.equal(s.pantry.zuppa, BASICS.zuppa.n);
  assert.equal(BAKE(s, at(11), { recipe: 'zuppa', score: 70 }, 'a').ok, false, 'verdure finite');
  assert.equal(BAKE(s, at(11), { recipe: 'pizza' }, 'a').ok, false);
  assert.ok(s.firsts['cook.perfetto']);
});

test('il voto delle stelle e i piatti speciali con il voto', () => {
  assert.equal(starsOf(undefined), null);
  assert.deepEqual([0, 29, 30, 59, 60, 84, 85, 100].map(starsOf), [0, 0, 1, 1, 2, 2, 3, 3]);
  const s = hatched('muschio');
  hungry(s, at(10));
  const r = MAKE(s, at(10), { ingredients: ['fragole', 'latte'], score: 100 }, 'a');
  assert.ok(r.ok && r.stars === 3);
  const s2 = hatched('muschio');
  hungry(s2, at(10));
  const r2 = MAKE(s2, at(10), { ingredients: ['fragole', 'latte'], score: 5 }, 'a');
  assert.ok(s.pet.mood > s2.pet.mood);
  assert.ok(r.coins > r2.coins);
});

test('il mercatino vende ingredienti, non biscotti e zuppa; i vecchi nidi ricevono gli ingredienti una volta', () => {
  const s = hatched();
  const m = S.ensureMarket(s, at(10));
  assert.deepEqual(m.items.map(x => x.food), S.MARKET);
  assert.ok(S.buy(s, at(10), 'farina', 'a').ok);
  delete s.pantry.farina;
  const msg = cook.onVisit(s, at(10));
  assert.match(msg, /cucina/);
  assert.equal(s.pantry.farina, 1);
  assert.equal(cook.onVisit(s, at(11)), null, 'una volta sola');
});
