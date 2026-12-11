// Piccolo xilofono: regole.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import xylo, { TUNE, hasMelody, cleanNotes, DAILY_COINS, MAX_BATCH } from '../js/features/xylo.js';

const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();
function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
const play = (s, t, args, by = 'a') => { S.advance(s, t); s.pet.asleep = false; return xylo.actions.play(s, t, args, by); };

test('riconosce Fra Martino dentro una sequenza qualsiasi', () => {
  assert.deepEqual(TUNE, [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4]);
  assert.ok(hasMelody(TUNE));
  assert.ok(hasMelody([7, 7, 5, ...TUNE, 1]));
  assert.ok(!hasMelody(TUNE.slice(0, -1)));
  assert.ok(!hasMelody([...TUNE.slice(0, 6), 5, ...TUNE.slice(7)]));
  assert.ok(!hasMelody('ciao'));
  assert.ok(!hasMelody(null));
});

test('le note per l\'altro telefono vengono ripulite e limitate', () => {
  const many = Array.from({ length: 40 }, (_, i) => [i % 8, i * 100]);
  assert.equal(cleanNotes(many).length, MAX_BATCH);
  assert.deepEqual(cleanNotes([[3, 12.4], [9, 0], ['x', 1], [-1, 0], [2, -50], [7, 1e9], 5]), [[3, 12], [2, 0], [7, 8000], [5, 0]]);
  const s = hatched();
  const before = JSON.stringify(s);
  const r = xylo.actions.notes(s, at(10), { notes: [[0, 0], [4, 250]] }, 'a');
  assert.ok(r.ok);
  assert.deepEqual(r.notes, [[0, 0], [4, 250]]);
  assert.equal(JSON.stringify(s), before, 'le note non cambiano lo stato');
  assert.equal(xylo.actions.notes(s, at(10), { notes: 'boh' }, 'a').ok, false);
  assert.ok(xylo.quiet.includes('notes'));
  // 16 note stanno negli argomenti dell'evento (il server li tronca sopra i 600 caratteri)
  assert.ok(JSON.stringify({ notes: cleanNotes(Array.from({ length: 16 }, (_, i) => [7, 7999 - i])) }).length < 600);
});

test('una suonata alza l\'umore e conta come cura', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.mood = 40;
  const r = play(s, at(10), { count: 20, seq: [0, 1, 2, 3] });
  assert.ok(r.ok);
  assert.equal(r.melody, false);
  assert.equal(r.coins, 1);
  assert.ok(s.pet.mood > 45);
  assert.equal(s.pet.lastCareAt, at(10));
  assert.ok(s.firsts.xilofono);
  assert.ok(!s.firsts.framartino);
});

test('Fra Martino vale solo se la sequenza lo contiene davvero', () => {
  const s = hatched();
  const fake = play(s, at(10), { count: 14, melody: true, seq: [0, 0, 0] });
  assert.equal(fake.melody, false);
  assert.ok(!s.firsts.framartino);
  const r = play(s, at(10, 5), { count: 14, melody: true, seq: TUNE });
  assert.equal(r.melody, true);
  assert.equal(r.coins, 2);
  assert.equal(s.firsts.framartino.text, 'Il primo ballo su Fra Martino');
});

test('poche note: niente premio; ghiande con un tetto al giorno', () => {
  const s = hatched();
  const c0 = s.coins;
  const r = play(s, at(10), { count: 2 });
  assert.ok(r.ok);
  assert.equal(r.coins, 0);
  assert.equal(s.coins, c0);
  let got = 0;
  for (let i = 0; i < 8; i++) got += play(s, at(10, 10 + i), { count: 30, seq: TUNE }).coins;
  assert.equal(got, DAILY_COINS);
});

test('rifiuta se dorme o se è dalla nonna', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.asleep = true;
  assert.equal(xylo.actions.play(s, at(10), { count: 20 }, 'a').ok, false);
  s.pet.asleep = false;
  assert.ok(S.vacation(s, at(10), 3, 'a').ok);
  assert.equal(xylo.actions.play(s, at(10), { count: 20 }, 'a').ok, false);
});
