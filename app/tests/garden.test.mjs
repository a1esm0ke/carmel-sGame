// L'orto sul davanzale: semi, acqua, crescita, raccolto, Erbario e fiori rari.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import garden, * as GD from '../js/features/garden.js';
import * as R from '../js/rarity.js';

const A = garden.actions;
const T0 = new Date(2026, 4, 4, 9, 0).getTime();

function hatched(seed = 7) {
  const s = S.newGame(T0, seed);
  S.addPlayer(s, T0, 'a', 'Ale');
  S.addPlayer(s, T0, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  return s;
}
// Avanza a passi di 6 ore, tenendo il cucciolo in salute (così non muore e non va in crisi).
function pass(s, from, hours, each) {
  let t = from;
  for (let k = 0; k < hours; k += 6) {
    t += 6 * S.HOUR;
    S.advance(s, t);
    Object.assign(s.pet, { full: 80, clean: 80, mood: 70, health: 90, sick: false, poops: [] });
    S.care(s, t, 'a', 0);
    if (each) each(t);
  }
  return t;
}

test('i semi di partenza e il negozio: prezzo, stagione, sacchetto pieno', () => {
  const s = hatched();
  s.coins = 100;
  const t = T0 + S.HOUR;
  assert.deepEqual(GD.gardenOf(s).seeds, GD.STARTER);
  assert.equal(A.buy(s, t, { seed: 'pizza' }, 'a').ok, false);
  const r = A.buy(s, t, { seed: 'zucca' }, 'a');
  assert.ok(r.ok);
  assert.equal(s.coins, 100 - GD.SEEDS.zucca.price);
  assert.equal(s.garden.seeds.zucca, 1);
  assert.equal(s.garden.seeds.margherita, 1, 'i semi regalati restano');
  // il tulipano solo in primavera (febbraio-aprile): a maggio no
  assert.equal(A.buy(s, t, { seed: 'tulipano' }, 'a').ok, false);
  s.coins = 1;
  assert.equal(A.buy(s, t, { seed: 'melo' }, 'a').ok, false);
  s.coins = 999;
  for (let i = 0; i < 20; i++) A.buy(s, t, { seed: 'margherita' }, 'a');
  assert.equal(s.garden.seeds.margherita, GD.RULES.maxSeeds);
});

test('piantare: serve il seme, un vaso libero e valido', () => {
  const s = hatched();
  const t = T0 + S.HOUR;
  S.advance(s, t);
  assert.equal(A.plant(s, t, { pot: 9, seed: 'fragole' }, 'a').ok, false);
  assert.equal(A.plant(s, t, { pot: 0, seed: 'melo' }, 'a').ok, false, 'niente semi di melo in tasca');
  assert.ok(A.plant(s, t, { pot: 0, seed: 'fragole' }, 'a').ok);
  assert.equal(s.garden.seeds.fragole, 0);
  assert.equal(A.plant(s, t, { pot: 0, seed: 'margherita' }, 'a').ok, false, 'vaso occupato');
  assert.equal(GD.stageOf(s.garden.pots[0]), 'seed');
  assert.equal(s.garden.pots.length, GD.RULES.pots);
});

test('cresce solo con l\'acqua, e annaffiando ogni giorno arriva al raccolto in dispensa', () => {
  const s = hatched();
  let t = T0 + S.HOUR;
  S.advance(s, t);
  A.plant(s, t, { pot: 1, seed: 'fragole' }, 'a');
  const before = s.pantry.fragole || 0;
  assert.equal(A.water(s, t, { pot: 1 }, 'a').ok, false, 'appena annaffiato: troppa acqua');
  t = pass(s, t, 72, (x) => { const p = s.garden.pots[1]; if (p && !p.ready && p.water < 80) A.water(s, x, { pot: 1 }, 'a'); });
  const pot = s.garden.pots[1];
  assert.equal(GD.stageOf(pot), 'ready');
  assert.equal(A.water(s, t, { pot: 1 }, 'a').ok, false);
  const r = A.pick(s, t, { pot: 1 }, 'b');
  assert.ok(r.ok, r.say);
  assert.equal(s.pantry.fragole, before + GD.SEEDS.fragole.yield.fragole);
  assert.equal(s.garden.pots[1], null);
  assert.ok(s.firsts['garden.raccolto']);
});

test('senza acqua si ferma e dopo tre giorni appassisce; si svuota e si riparte', () => {
  const s = hatched();
  let t = T0 + S.HOUR;
  S.advance(s, t);
  A.plant(s, t, { pot: 2, seed: 'margherita' }, 'a');
  // margherita: 24 ore di crescita, ma l'acqua basta circa 30 ore → sboccia anche senza annaffiare di nuovo.
  // Con la fragola (36 ore) invece la terra si secca prima.
  s.garden.seeds.fragole = 1;
  A.plant(s, t, { pot: 0, seed: 'fragole' }, 'a');
  t = pass(s, t, 36);
  const fr = s.garden.pots[0];
  assert.ok(!fr.ready && fr.water === 0, 'secca prima di maturare');
  const g1 = fr.grow;
  t = pass(s, t, 12);
  assert.equal(s.garden.pots[0].grow, g1, 'a secco non cresce');
  assert.ok(GD.thirsty(s.garden.pots[0]));
  t = pass(s, t, 72);
  assert.equal(GD.stageOf(s.garden.pots[0]), 'wilted');
  assert.equal(A.water(s, t, { pot: 0 }, 'a').ok, false);
  const r = A.pick(s, t, { pot: 0 }, 'a');
  assert.ok(r.ok && r.cleared);
  assert.equal(s.garden.pots[0], null);
  // la margherita intanto è sbocciata e resta lì, e non appassisce più
  assert.equal(GD.stageOf(s.garden.pots[2]), 'ready');
});

test('i fiori vanno nell\'Erbario con le zampette; un fiore sbocciato tiene di buonumore', () => {
  const s = hatched();
  let t = T0 + S.HOUR;
  S.advance(s, t);
  A.plant(s, t, { pot: 0, seed: 'margherita' }, 'a');
  t = pass(s, t, 30);
  assert.equal(s.garden.pots[0].out, 'margherita');
  // umore: con il fiore sbocciato scende più piano
  const c1 = JSON.parse(JSON.stringify(s)), c2 = JSON.parse(JSON.stringify(s));
  c2.garden.pots[0] = null;
  c1.pet.mood = c2.pet.mood = 60;
  S.advance(c1, t + 2 * S.HOUR); S.advance(c2, t + 2 * S.HOUR);
  assert.ok(c1.pet.mood > c2.pet.mood, `${c1.pet.mood} > ${c2.pet.mood}`);
  const coins = s.coins;
  const r = A.pick(s, t, { pot: 0 }, 'a');
  assert.ok(r.ok && r.newly && r.flower === 'margherita');
  assert.equal(s.coins, coins + GD.FLOWERS.margherita.coins + 2);
  assert.equal(s.garden.book.margherita.n, 1);
});

test('in due: il giorno si segna, cresce più in fretta', () => {
  const s = hatched();
  let t = T0 + S.HOUR;
  S.advance(s, t);
  A.plant(s, t, { pot: 0, seed: 'fragole' }, 'a');
  assert.equal(GD.togetherToday(s, t), false);
  s.garden.pots[0].water = 50;
  const r = A.water(s, t, { pot: 0 }, 'b');
  assert.ok(r.ok && r.both);
  assert.equal(GD.togetherToday(s, t), true);
  assert.deepEqual(s.garden.pots[0].together, [S.dateKey(t, s.tz)]);
  const solo = hatched();
  S.advance(solo, t);
  A.plant(solo, t, { pot: 0, seed: 'fragole' }, 'a');
  S.advance(s, t + 6 * S.HOUR); S.advance(solo, t + 6 * S.HOUR);
  assert.ok(s.garden.pots[0].grow > solo.garden.pots[0].grow);
});

test('bustina misteriosa: tutte le rarità possibili, il leggendario solo con i giorni in due', () => {
  const seen = {};
  let legendSolo = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const s = hatched(seed);
    let t = T0 + S.HOUR;
    S.advance(s, t);
    s.garden = null;
    GD.ensure(s).seeds.misteriosa = 1;
    A.plant(s, t, { pot: 0, seed: 'misteriosa' }, 'a');
    const pot = s.garden.pots[0];
    if (seed % 2) pot.together = ['2026-05-04', '2026-05-05'];
    pot.grow = GD.SEEDS.misteriosa.hours - 0.5;
    S.advance(s, t + S.HOUR);
    assert.ok(pot.ready && GD.FLOWERS[pot.out], `seed ${seed}`);
    const r = GD.FLOWERS[pot.out].rarity;
    seen[r] = (seen[r] || 0) + 1;
    if (r === R.LEGENDARY && !(seed % 2)) legendSolo++;
  }
  for (const r of [R.COMMON, R.UNCOMMON, R.RARE, R.VERY_RARE]) assert.ok(seen[r] > 0, r);
  assert.equal(legendSolo, 0);
  assert.ok((seen[R.COMMON] || 0) > (seen[R.VERY_RARE] || 0));
});

test('il quarto vaso, la nonna ferma l\'orto, le visite avvisano', () => {
  const s = hatched();
  let t = T0 + S.HOUR;
  S.advance(s, t);
  s.coins = 10;
  assert.equal(A.buyPot(s, t, {}, 'a').ok, false);
  s.coins = 100;
  assert.ok(A.buyPot(s, t, {}, 'a').ok);
  assert.equal(s.garden.pots.length, 4);
  assert.equal(A.buyPot(s, t, {}, 'a').ok, false, 'al massimo quattro');
  A.plant(s, t, { pot: 3, seed: 'margherita' }, 'a');
  const g = s.garden.pots[3].grow;
  S.vacation(s, t, 2, 'a');
  S.advance(s, t + DAYS(1));
  assert.equal(s.garden.pots[3].grow, g, 'dalla nonna l\'orto aspetta');
  assert.equal(A.water(s, t + DAYS(1), { pot: 3 }, 'a').ok, false);
  S.comeBack(s, t + DAYS(1), 'a');
  const t2 = pass(s, t + DAYS(1), 30);
  const msg = garden.onVisit(s, t2, 'b', t);
  assert.match(msg, /sbocciato|pronte/);
});
const DAYS = (n) => n * S.DAY;
