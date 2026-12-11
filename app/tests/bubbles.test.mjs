// Acchiappa le bolle: regole sul server.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import bubbles, { DAILY_COINS, MAX_POPPED } from '../js/features/bubbles.js';

const play = bubbles.actions.play;
const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();

function hatched(seed = 5, t = at(10)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.pet.energy = 70; s.pet.mood = 40; s.pet.asleep = false;
  return s;
}

test('una partita: umore su, un po\' di stanchezza, cura e album', () => {
  const s = hatched();
  const t = at(10, 5);
  S.advance(s, t);
  const mood = s.pet.mood, energy = s.pet.energy;
  const r = play(s, t, { popped: 12 }, 'b');
  assert.equal(r.ok, true);
  assert.equal(r.popped, 12);
  assert.ok(s.pet.mood > mood);
  assert.ok(s.pet.energy < energy && s.pet.energy > energy - 7);
  assert.equal(s.pet.lastCareAt, t);
  assert.ok(s.firsts.bolle);
  assert.equal(r.coins, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test('la sera rilassa di più', () => {
  const a = hatched(), b = hatched();
  S.advance(a, at(10, 5)); S.advance(b, at(20, 5));
  a.pet.mood = 40; b.pet.mood = 40; b.pet.asleep = false; b.pet.lightsOff = false;
  play(a, at(10, 5), { popped: 10 }, 'a');
  const r = play(b, at(20, 5), { popped: 10 }, 'a');
  assert.equal(r.evening, true);
  assert.ok(b.pet.mood - 40 > a.pet.mood - 40);
});

test('numeri strani e ghiande con il tetto al giorno', () => {
  const s = hatched();
  let t = at(10, 5);
  S.advance(s, t);
  assert.equal(play(s, t, { popped: 1e9 }, 'a').popped, MAX_POPPED);
  assert.equal(play(s, t, { popped: -4 }, 'a').popped, 0);
  assert.equal(play(s, t, { popped: 'tante' }, 'a').popped, 0);
  const c0 = s.coins;
  for (let i = 0; i < 10; i++) { t += S.MIN; S.advance(s, t); s.pet.energy = 80; play(s, t, { popped: 40 }, 'a'); }
  assert.ok(s.coins - c0 <= DAILY_COINS - 2, 'il tetto conta anche la prima partita');
  const total = s.bubbles.day.coins;
  assert.equal(total, DAILY_COINS);
});

test('se dorme, niente bolle', () => {
  const s = hatched();
  const t = at(10, 5);
  S.advance(s, t);
  s.pet.asleep = true;
  const mood = s.pet.mood;
  const r = play(s, t, { popped: 10 }, 'a');
  assert.equal(r.ok, false);
  assert.match(r.say, /dorm/);
  assert.equal(s.pet.mood, mood);
  assert.equal(play(S.newGame(t, 2), t, { popped: 3 }, 'a').ok, false);
});
