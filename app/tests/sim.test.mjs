import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';

const T0 = new Date(2026, 10, 23, 9, 0).getTime();

function born(seed = 42) {
  const s = S.newGame(T0, seed);
  let hatched = false;
  while (!hatched) hatched = S.warmEgg(s, T0, 5000).ready;
  S.hatch(s, T0, 'Pallino');
  return s;
}

test('l\'uovo si scalda e si raffredda', () => {
  const s = S.newGame(T0, 7);
  S.warmEgg(s, T0, 10_000);
  assert.equal(s.egg.warmth, 40);
  S.advance(s, T0 + S.HOUR);
  assert.equal(s.egg.warmth, 32);
});

test('le specie escono tutte, a caso', () => {
  const seen = new Set();
  for (let i = 1; i < 400; i++) seen.add(S.newGame(T0, i * 7919).egg.species);
  assert.deepEqual([...seen].sort(), ['bongo', 'brace', 'briciola', 'dino', 'lillo', 'lupetto', 'muschio', 'nuvola', 'perla', 'pigiamino', 'pinna', 'rocco', 'tartufo', 'tic', 'volt', 'zigzag'], 'la segreta non esce mai dal sorteggio');
});

test('la fame cresce con il tempo, anche ad app chiusa', () => {
  const s = born();
  const before = s.pet.full;
  S.advance(s, T0 + 4 * S.HOUR);
  assert.ok(s.pet.full < before - 15, `fame ${s.pet.full}`);
});

test('dopo aver mangiato arriva la cacca, poi si pulisce', () => {
  const s = born();
  s.pet.full = 30;
  const r = S.feed(s, T0, 'fragole');
  assert.ok(r.ok);
  S.advance(s, T0 + 6 * S.HOUR);
  assert.equal(s.pet.poops.length, 1);
  S.cleanPoop(s, T0 + 6 * S.HOUR, 0);
  assert.equal(s.pet.poops.length, 0);
});

test('rifiuta il cibo che odia se non è affamato', () => {
  const s = born();
  const hated = S.SPECIES[s.pet.species].hates[0];
  s.pet.full = 50;
  const r = S.feed(s, T0, hated);
  assert.equal(r.ok, false);
  assert.equal(s.pet.known[hated], 'hate');
});

test('troppe coccole insieme lo offendono', () => {
  const s = born();
  let r;
  for (let i = 0; i < 8; i++) r = S.pet(s, T0 + i * 1000);
  assert.equal(r.anim, 'angry');
  assert.equal(S.pet(s, T0 + 60_000).ok, false);
  assert.equal(S.pet(s, T0 + 11 * S.MIN).ok, true);
});

test('di notte, a luce spenta, dorme fino al mattino', () => {
  const s = born();
  const night = new Date(2026, 10, 23, 23, 0).getTime();
  S.advance(s, night);
  if (!s.pet.asleep) S.toggleLights(s, night);
  assert.ok(s.pet.asleep);
  S.advance(s, new Date(2026, 10, 24, 3, 0).getTime());
  assert.ok(s.pet.asleep, 'alle 3 dorme ancora');
  S.advance(s, new Date(2026, 10, 24, 11, 0).getTime());
  assert.equal(s.pet.asleep, false, 'alle 11 è sveglio');
});

test('la scala dell\'abbandono: broncio, malattia, morte dopo 6 giorni', () => {
  const s = born();
  S.advance(s, T0 + 7 * S.HOUR);
  assert.ok(S.describe(s, s.t).sulking);
  S.advance(s, T0 + 2 * S.DAY + S.HOUR);
  assert.ok(s.pet.sick);
  S.advance(s, T0 + 5 * S.DAY);
  assert.equal(s.phase, 'pet', 'a 5 giorni è ancora vivo');
  S.advance(s, T0 + 6 * S.DAY + S.MIN);
  assert.equal(s.phase, 'dead');
  assert.equal(s.graves[0].name, 'Pallino');
  assert.ok(S.newEgg(s, s.t));
  assert.equal(s.phase, 'egg');
});

test('una cura qualsiasi azzera il conto dell\'abbandono', () => {
  const s = born();
  S.advance(s, T0 + 5 * S.DAY);
  S.pet(s, T0 + 5 * S.DAY);
  S.advance(s, T0 + 9 * S.DAY);
  assert.equal(s.phase, 'pet');
});

test('la medicina guarisce', () => {
  const s = born();
  s.pet.sick = true; s.pet.health = 20;
  const r = S.medicine(s, T0);
  assert.ok(r.ok);
  assert.equal(s.pet.sick, false);
  assert.ok(s.pet.health >= 45);
});

test('lo stato resta serializzabile', () => {
  const s = born();
  S.advance(s, T0 + S.DAY);
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy, s);
});

// ---------- due giocatori ----------

function couple(seed = 9) {
  const s = S.newGame(T0, seed, { tz: 'Europe/Rome' });
  S.addPlayer(s, T0, 'a', 'Marco', '#3d7bff');
  S.addPlayer(s, T0, 'b', 'Giulia', '#3d7bff');
  return s;
}

test('al massimo due giocatori, colori diversi', () => {
  const s = couple();
  assert.equal(S.addPlayer(s, T0, 'c', 'Terzo'), false);
  assert.notEqual(s.players.a.color, s.players.b.color);
});

test('l\'uovo si schiude solo se l\'avete scaldato tutti e due', () => {
  const s = couple();
  for (let i = 0; i < 30; i++) S.warmEgg(s, T0, 1000, 'a');
  assert.equal(s.egg.warmth, 80);
  assert.equal(s.egg.ready, false);
  assert.equal(S.hatch(s, T0, 'X', 'a'), null);
  let r;
  for (let i = 0; i < 10; i++) r = S.warmEgg(s, T0, 1000, 'b');
  assert.equal(r.ready, true);
  S.hatch(s, T0, 'Gnocco', 'b');
  assert.equal(s.pet.name, 'Gnocco');
  assert.deepEqual(Object.keys(s.pet.bond).sort(), ['a', 'b']);
});

function couplePet() {
  const s = couple();
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  return s;
}

test('la dispensa si consuma e il mercatino la riempie', () => {
  const s = couplePet();
  s.pet.full = 10;
  const food = Object.keys(s.pantry).find(k => !S.SPECIES[s.pet.species].hates.includes(k));
  const before = s.pantry[food];
  S.feed(s, T0, food, 'a');
  assert.equal(s.pantry[food], before - 1);
  s.pantry[food] = 0;
  s.pet.full = 10;
  assert.equal(S.feed(s, T0 + 1000, food, 'a').ok, false);
  const m = S.ensureMarket(s, T0);
  assert.equal(m.items.length, S.MARKET.length);
  assert.ok(!m.items.some(x => x.food === 'biscotto' || x.food === 'zuppa'), 'biscotti e zuppa si cucinano');
  const it = m.items[0];
  const coins = s.coins;
  assert.ok(S.buy(s, T0, it.food, 'b').ok);
  assert.equal(s.coins, coins - it.price);
  assert.equal(s.pantry[it.food] >= 1, true);
});

test('il mercatino cambia ogni giorno', () => {
  const s = couplePet();
  const d1 = S.ensureMarket(s, T0).day;
  const d2 = S.ensureMarket(s, T0 + S.DAY).day;
  assert.notEqual(d1, d2);
});

test('il legame cresce con chi si prende cura e cala piano con chi manca', () => {
  const s = couplePet();
  for (let i = 0; i < 5; i++) S.play(s, T0 + i * S.MIN, 'a');
  assert.ok(s.pet.bond.a > s.pet.bond.b);
  S.advance(s, T0 + 2 * S.DAY);
  assert.ok(s.pet.bond.b < 30);
});

test('chi gli dà da mangiare più spesso diventa la sua abitudine', () => {
  const s = couplePet();
  for (let i = 0; i < 3; i++) { s.pet.full = 20; S.feed(s, T0 + i * S.HOUR, 'latte', 'b'); s.pantry.latte = 5; }
  assert.equal(S.habitOf(s, 'feed'), 'b');
});

test('le scintille: una volta all\'ora quando ci siete tutti e due', () => {
  const s = couplePet();
  assert.ok(S.together(s, T0 + S.HOUR + 1));
  assert.equal(S.together(s, T0 + S.HOUR + 2), null);
  assert.ok(s.firsts.insieme);
});

test('l\'ora è quella della coppia, anche se il server è in UTC', () => {
  const winterNoonRome = Date.UTC(2026, 0, 15, 11, 0);
  assert.equal(S.hourOf(winterNoonRome, 'Europe/Rome'), 12);
  const summerNoonRome = Date.UTC(2026, 6, 15, 10, 0);
  assert.equal(S.hourOf(summerNoonRome, 'Europe/Rome'), 12);
  assert.equal(S.dateKey(Date.UTC(2026, 6, 15, 22, 30), 'Europe/Rome'), '2026-07-16');
});

test('la visita del giorno regala ghiande una volta sola', () => {
  const s = couplePet();
  const c = s.coins;
  assert.equal(S.visit(s, T0, 'a').bonus, 5);
  assert.equal(S.visit(s, T0 + S.HOUR, 'a').bonus, 0);
  assert.equal(s.coins, c + 5);
});

test('la nonna: torna da solo con le sue cartoline, e lo stato dice ai telefoni quale viaggio era', () => {
  const t0 = Date.UTC(2026, 11, 11, 10);
  const s = S.newGame(t0, 7, { tz: 'Europe/Rome' });
  S.addPlayer(s, t0, 'a', 'Ale'); S.addPlayer(s, t0, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t0, 1000, 'a'); S.warmEgg(s, t0, 1000, 'b'); }
  S.hatch(s, t0, 'Gnocco', 'a');
  assert.ok(S.vacation(s, t0, 2, 'a').ok);
  S.advance(s, t0 + 47 * S.HOUR);
  assert.ok(s.pet.away, 'dopo 47 ore è ancora là');
  const c0 = s.coins;
  S.advance(s, t0 + 49 * S.HOUR);
  assert.equal(s.pet.away, null, 'dopo 2 giorni è a casa');
  assert.equal(s.lastNonna.from, t0);
  assert.equal(s.lastNonna.cards.length, 2);
  assert.deepEqual(s.lastNonna.cards, s.postcards.slice(-2).map(c => c.text));
  assert.equal(s.coins - c0, 4);
  // ripreso subito: una cartolina, e niente "0 zampette" nel diario
  const t1 = t0 + 50 * S.HOUR;
  assert.ok(S.vacation(s, t1, 3, 'b').ok);
  assert.ok(S.comeBack(s, t1 + S.HOUR, 'a').ok);
  assert.equal(s.lastNonna.from, t1);
  assert.doesNotMatch(s.log.filter(e => /tornato dalla nonna/.test(e.text)).pop().text, / 0 zampette/);
  // malato: la nonna non lo prende e lo dice
  s.pet.sick = true;
  const no = S.vacation(s, t1 + 2 * S.HOUR, 2, 'a');
  assert.equal(no.ok, false);
  assert.match(no.say, /curatelo/);
});
