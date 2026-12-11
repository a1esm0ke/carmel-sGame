// I segreti: carezze, canzone allo xilofono, caramelle mou, tramonto in collina, stelle, spilla viola.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import secret, * as SE from '../js/features/secret.js';
import xylo from '../js/features/xylo.js';
import cook, { RECIPES } from '../js/features/cook.js';
import walk from '../js/features/walk.js';

const FOUND = secret.actions.found;
const at = (mo, d, h = 10, m = 0) => new Date(2027, mo - 1, d, h, m).getTime();

function nest(t = at(3, 1), nameA = 'Carmela') {
  const s = S.newGame(t, 5);
  S.addPlayer(s, t, 'a', nameA);
  S.addPlayer(s, t, 'b', 'Marco');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  Object.assign(s.pet, { full: 80, energy: 90, mood: 70, health: 95, asleep: false });
  return s;
}

test('bigliettini: il segreto vale solo se il bigliettino c\'è davvero, premio una volta sola', () => {
  const t = at(3, 2);
  const s = nest();
  S.advance(s, t);
  assert.equal(FOUND(s, t, { key: 'girlpower' }, 'b').ok, false);
  S.leaveNote(s, t, 'Viva il femminismo, sempre!', 'b');
  assert.equal(SE.noteSecret('Viva il femminismo, sempre!'), 'girlpower');
  const coins = s.coins;
  assert.ok(FOUND(s, t, { key: 'girlpower' }, 'b').first);
  assert.equal(s.coins, coins + SE.SECRETS.girlpower.coins);
  assert.ok(FOUND(s, t, { key: 'girlpower' }, 'b').again);
  assert.equal(s.coins, coins + SE.SECRETS.girlpower.coins);
  S.leaveNote(s, t, 'Ciao Carmela, ti amo', 'b');
  assert.equal(SE.noteSecret('Ciao Carmela, ti amo'), 'caramella');
  assert.ok(FOUND(s, t, { key: 'caramella' }, 'b').first);
  assert.equal(SE.noteSecret('compra il latte'), null);
  // le carezze non sono più un segreto, e i segreti dei moduli non si segnano da fuori
  assert.equal(FOUND(s, t, { key: 'carmela' }, 'a').ok, false);
  assert.equal(FOUND(s, t, { key: 'mou' }, 'a').ok, false);
  assert.ok(SE.isCarmela('carmen') && SE.isCarmela(' Carmelina') && !SE.isCarmela('Marco'));
});

test('8 marzo: la mimosa solo quel giorno, e il saluto all\'apertura', () => {
  const s = nest(at(3, 7));
  S.advance(s, at(3, 7, 12));
  assert.equal(FOUND(s, at(3, 7, 12), { key: 'mimosa' }, 'b').ok, false);
  assert.equal(secret.onVisit(s, at(3, 7, 12), 'a'), null);
  S.advance(s, at(3, 8, 9));
  Object.assign(s.pet, { sick: false, health: 95 });
  assert.ok(FOUND(s, at(3, 8, 9), { key: 'mimosa' }, 'b').first);
  assert.match(secret.onVisit(s, at(3, 8, 9), 'b'), /Carmela/);
});

test('la canzone di Carmela allo xilofono: do la re mi mi la la', () => {
  const t = at(3, 1, 11);
  const s = nest();
  S.advance(s, t);
  assert.equal(xylo.actions.play(s, t, { count: 7, seq: [0, 5, 1, 2, 2, 5, 4] }, 'b').secret, null);
  const r = xylo.actions.play(s, t, { count: 9, seq: [3, 3, ...SE.CARMELA_TUNE] }, 'b');
  assert.ok(r.ok && r.secret && r.secret.first);
  assert.ok(SE.foundOf(s).melodia);
});

test('caramelle mou: la ricetta segreta, fuori dal ricettario', () => {
  const t = at(3, 1, 11);
  const s = nest();
  S.advance(s, t);
  s.pet.full = 40;
  s.pantry = { zucchero: 3, burro: 3, latte: 3 };
  assert.ok(!RECIPES.some(r => r.id === 'mou'));
  // senza il caramello le mou non vengono: un pasticcio
  assert.equal(cook.actions.make(s, t, { ingredients: ['latte', 'burro', 'zucchero'], score: 70 }, 'a').dish, 'pasticcio');
  s.pet.full = 40;
  const c0 = cook.actions.make(s, t, { ingredients: ['burro', 'zucchero'], score: 70 }, 'a');
  assert.equal(c0.dish, 'caramello');
  assert.ok(SE.foundOf(s).caramello);
  s.pet.full = 40;
  const r = cook.actions.make(s, t, { ingredients: ['latte', 'burro', 'zucchero'], score: 70 }, 'a');
  assert.ok(r.ok, r.say);
  assert.equal(r.dish, 'mou');
  assert.ok(r.secret && r.secret.first);
  assert.equal(s.cook.book.mou.times, 1);
  // gli ingredienti crudi a caso fanno un pasticcio, non un errore
  s.pantry = { farina: 1, uova: 1 };
  s.pet.full = 40;
  assert.equal(cook.actions.make(s, t + S.MIN, { ingredients: ['farina', 'uova'] }, 'a').dish, 'pasticcio');
});

function walkHome(s, from, dest, by) {
  S.advance(s, from);
  Object.assign(s.pet, { full: 80, energy: 90, clean: 90, health: 95, mood: 70, sick: false, poops: [], asleep: false, lightsOff: false, grave: false, flags: {} });
  const r = walk.actions.start(s, from, { dest }, by);
  assert.ok(r.ok, r.say);
  S.advance(s, from + 2 * S.HOUR);
  return s.walk.last;
}

test('tramonto in collina: solo lei, solo tra le 19 e le 20', () => {
  const s = nest(at(5, 1, 9));
  assert.equal(walkHome(s, at(5, 1, 17), 'collina', 'a').secret, null, 'non al tramonto');
  assert.equal(walkHome(s, at(5, 1, 19, 20), 'collina', 'b').secret, null, 'non lei');
  assert.equal(walkHome(s, at(5, 2, 19, 10), 'collina', 'a').secret, 'tramonto');
  assert.ok(SE.foundOf(s).tramonto);
});

test('mercato: l\'8 marzo le mimose, il 25 novembre la spilla rossa', () => {
  const s = nest(at(3, 6, 9));
  assert.equal(walkHome(s, at(3, 7, 11), 'mercato', 'b').secret, null);
  assert.equal(walkHome(s, at(3, 8, 11), 'mercato', 'b').secret, 'mimosa');
  const s2 = nest(at(11, 23, 9));
  assert.equal(walkHome(s2, at(11, 24, 11), 'mercato', 'b').secret, null);
  assert.equal(walkHome(s2, at(11, 25, 11), 'mercato', 'b').secret, 'spilla');
});

test('stelle: solo di notte', () => {
  const s = nest(at(4, 1, 9));
  S.advance(s, at(4, 1, 15));
  assert.equal(FOUND(s, at(4, 1, 15), { key: 'stelle' }, 'b').ok, false);
  S.advance(s, at(4, 1, 22));
  s.pet.asleep = false;
  assert.ok(FOUND(s, at(4, 1, 22), { key: 'stelle' }, 'b').first);
});

test('un cucciolo chiamato Carmela: un nome da regina', () => {
  const t = at(5, 1);
  const s = S.newGame(t, 9);
  S.addPlayer(s, t, 'a', 'Ale'); S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Carmela', 'a');
  assert.ok(s.firsts['secret.regina']);
});

test('i segreti con una data si vedono nel Diario solo nel loro giorno (finché non trovati)', () => {
  const s = nest(at(3, 1));
  assert.deepEqual(Object.keys(SE.DATED).sort(), ['mimosa', 'spilla']);
  assert.equal(SE.shownOn(s, at(3, 8), 'mimosa'), true);
  assert.equal(SE.shownOn(s, at(3, 9), 'mimosa'), false);
  assert.equal(SE.shownOn(s, at(11, 25), 'spilla'), true);
  assert.equal(SE.shownOn(s, at(11, 24), 'spilla'), false);
  for (const k of Object.keys(SE.SECRETS).filter(k => !(k in SE.DATED))) assert.equal(SE.shownOn(s, at(6, 1), k), true, k);
  assert.equal(SE.shownOn(s, at(6, 1), '__proto__'), true, 'una chiave strana non rompe niente');
});
