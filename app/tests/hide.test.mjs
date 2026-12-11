// Nascondino: regole.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import hide, { DAILY_COINS } from '../js/features/hide.js';

const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();
function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
const result = (s, t, args, by = 'a') => { S.advance(s, t); s.pet.asleep = false; return hide.actions.result(s, t, args, by); };

test('nascondino: alza l\'umore, conta come cura, va nell\'album', () => {
  const s = hatched();
  const t = at(10);
  S.advance(s, t);
  s.pet.mood = 40;
  const bond = s.pet.bond.a;
  const r = result(s, t, { mode: 'seek', found: true, tries: 1 });
  assert.ok(r.ok);
  assert.equal(r.mode, 'seek');
  assert.equal(r.coins, 2);
  assert.ok(s.pet.mood > 45);
  assert.equal(s.pet.lastCareAt, t);
  assert.ok(s.pet.bond.a > bond);
  assert.equal(s.firsts.nascondino.text, 'Il primo nascondino');
  assert.match(s.log.at(-1).text, /nascondino/);
});

test('il biscotto trovato sazia un po\'', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.full = 50;
  const r = result(s, at(10), { mode: 'treat', found: true, tries: 3 });
  assert.ok(r.ok);
  assert.equal(r.coins, 1);
  assert.ok(s.pet.full >= 53);
});

test('le ghiande del nascondino hanno un tetto al giorno', () => {
  const s = hatched();
  const c0 = s.coins;
  let got = 0;
  for (let i = 0; i < 10; i++) got += result(s, at(10, i * 3), { mode: 'seek', found: true, tries: 1 }).coins;
  assert.equal(got, DAILY_COINS);
  assert.equal(s.coins, c0 + DAILY_COINS);
  assert.equal(result(s, at(11), { mode: 'seek', found: true, tries: 1 }).coins, 0);
  // il giorno dopo si ricomincia
  assert.equal(result(s, at(10, 0, 16), { mode: 'seek', found: true, tries: 1 }).coins, 2);
});

test('l\'umore sale sempre meno se si gioca di fila', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.mood = 20;
  const m0 = s.pet.mood;
  result(s, at(10), { mode: 'seek', tries: 2 });
  const d1 = s.pet.mood - m0;
  for (let i = 1; i < 5; i++) result(s, at(10, i), { mode: 'seek', tries: 2 });
  const m4 = s.pet.mood;
  result(s, at(10, 6), { mode: 'seek', tries: 2 });
  assert.ok(s.pet.mood - m4 < d1);
});

test('rifiuta se dorme, se è dalla nonna, se non è ancora nato, o se il modo è strano', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.asleep = true;
  assert.equal(hide.actions.result(s, at(10), { mode: 'seek' }, 'a').ok, false);
  s.pet.asleep = false;
  assert.equal(hide.actions.result(s, at(10), { mode: 'boh' }, 'a').ok, false);
  assert.ok(!s.firsts.nascondino);
  assert.ok(S.vacation(s, at(10), 3, 'a').ok);
  assert.equal(hide.actions.result(s, at(10), { mode: 'seek' }, 'a').ok, false);
  const egg = S.newGame(at(9), 3);
  S.addPlayer(egg, at(9), 'a', 'Ale');
  assert.equal(hide.actions.result(egg, at(9), { mode: 'seek' }, 'a').ok, false);
});

test('i tentativi vengono ripuliti; non trovato = niente ghiande', () => {
  const s = hatched();
  const r = result(s, at(10), { mode: 'seek', found: false, tries: 999 });
  assert.ok(r.ok);
  assert.equal(r.tries, 12);
  assert.equal(r.found, false);
  assert.equal(r.coins, 0);
  assert.equal(result(s, at(10, 1), { mode: 'treat', tries: 'x' }).tries, 1);
});
