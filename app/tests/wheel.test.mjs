// La ruota della fortuna (js/features/wheel.js): un giro al giorno a testa, deciso dal server, premi piccoli.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import WHM, * as WH from '../js/features/wheel.js';
import { Room, handleRoom, makeCode } from '../server/core.js';

const A = WHM.actions;
const ROME = 'Europe/Rome';
const utc = (y, mo, d, h = 11, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
function hatched(t, tz = ROME, seed = 7) {
  const s = S.newGame(t, seed, { tz });
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
const roundtrip = (s) => JSON.parse(JSON.stringify(s));
// Il primo giorno (da t, a mezzogiorno di Roma) in cui il primo giro di pid esce di quel tipo.
function dayWith(s, t, pid, want) {
  for (let d = 0; d < 2000; d++) {
    const x = t + d * S.DAY;
    if (want(WH.PRIZES[WH.pick(s, S.dateKey(x, s.tz), pid, 0)])) return x;
  }
  throw new Error('nessun giorno');
}

test('il modulo si registra; spicchi su 100, premi piccoli', () => {
  assert.ok(FEATURES.includes(WHM));
  assert.equal(typeof A.spin, 'function');
  assert.equal(WH.TOTAL, 100);
  assert.equal(new Set(WH.PRIZES.map(p => p.id)).size, WH.PRIZES.length);
  const avg = WH.PRIZES.reduce((a, p) => a + (p.kind === 'coins' ? p.n * p.w : 0), 0) / WH.TOTAL;
  assert.ok(avg > 4 && avg < 7, `in media ${avg} zampette a giro`);
  assert.ok(WH.PRIZES.every(p => p.kind !== 'coins' || p.n <= 50), 'il premio più grande è 50');
});

test('un giro al giorno a testa; a mezzanotte (della coppia) si riparte', () => {
  const t0 = utc(2026, 12, 26, 9); // le 10 a Roma
  const s = hatched(t0 - S.HOUR);
  const want = WH.pick(s, S.dateKey(t0, ROME), 'a', 0);
  const r1 = A.spin(s, t0, {}, 'a');
  assert.ok(r1.ok, r1.say);
  assert.equal(r1.i, want, 'lo spicchio è quello deciso da giorno, persona e nido');
  assert.equal(r1.prize, WH.PRIZES[r1.i].id);
  assert.ok(!('coins' in r1), 'won e non coins: le zampette volano a ruota ferma');
  let spins = 1;
  if (r1.again) { assert.ok(A.spin(s, t0 + S.MIN, {}, 'a').ok, 'il giro in più'); spins++; }
  const no = A.spin(s, t0 + 2 * S.MIN, {}, 'a');
  assert.equal(no.ok, false);
  assert.match(no.say, /torna domani/);
  assert.ok(spins <= 2);
  assert.ok(A.spin(s, t0 + 3 * S.MIN, {}, 'b').ok, 'l\'altra persona ha il suo giro');
  assert.equal(A.spin(s, t0, {}, 'zz').ok, false, 'chi non è del nido no');
  assert.equal(A.spin(s, t0, {}, '__proto__').ok, false);
  // 23:59 a Roma: ancora oggi; 00:01: domani
  assert.equal(A.spin(s, utc(2026, 12, 26, 22, 59), {}, 'a').ok, false);
  assert.equal(WH.stateFor(s, utc(2026, 12, 26, 23, 1), 'a').can, true);
  assert.ok(A.spin(s, utc(2026, 12, 26, 23, 1), {}, 'a').ok, 'giorno nuovo, giro nuovo');
  assert.equal(s.wheel.n.a, spins + 1);
  assert.deepEqual(roundtrip(s).wheel, s.wheel);
  assert.ok(s.firsts.ruota, 'il primo giro va nell\'album');
});

test('i premi: zampette, un abbraccio, un biscotto in dispensa, un giro in più (mai due di fila)', () => {
  const t0 = utc(2027, 1, 10, 11);
  const base = hatched(t0 - S.HOUR);
  // zampette
  const tc = dayWith(base, t0, 'a', p => p.kind === 'coins');
  let s = hatched(t0 - S.HOUR);
  let c0 = s.coins;
  let r = A.spin(s, tc, {}, 'a');
  assert.equal(s.coins - c0, WH.PRIZES[r.i].n);
  assert.equal(r.won, WH.PRIZES[r.i].n);
  // l'abbraccio: umore e affetto
  const th = dayWith(base, t0, 'a', p => p.kind === 'hug');
  s = hatched(t0 - S.HOUR);
  s.pet.mood = 50;
  const bond0 = s.pet.bond.a;
  c0 = s.coins;
  r = A.spin(s, th, {}, 'a');
  assert.equal(r.prize, 'abbraccio');
  assert.equal(s.pet.mood, 50 + WH.HUG_MOOD);
  assert.ok(s.pet.bond.a > bond0);
  assert.equal(s.coins, c0);
  // il biscotto in dispensa
  const tf = dayWith(base, t0, 'a', p => p.kind === 'food');
  s = hatched(t0 - S.HOUR);
  const b0 = (s.pantry && s.pantry.biscotto) || 0;
  r = A.spin(s, tf, {}, 'a');
  assert.equal(r.prize, 'biscotto');
  assert.equal(s.pantry.biscotto, b0 + 1);
  // ancora un giro: il secondo giro c'è, e non può dare un altro giro
  const ta = dayWith(base, t0, 'a', p => p.kind === 'again');
  s = hatched(t0 - S.HOUR);
  r = A.spin(s, ta, {}, 'a');
  assert.equal(r.again, true);
  assert.equal(WH.stateFor(s, ta, 'a').k, 1);
  const r2 = A.spin(s, ta + S.MIN, {}, 'a');
  assert.ok(r2.ok && r2.k === 1 && !r2.again);
  assert.equal(A.spin(s, ta + 2 * S.MIN, {}, 'a').ok, false, 'poi basta fino a domani');
});

test('stessa ruota sui due telefoni; quanto esce ogni spicchio è la sua grandezza', () => {
  const s = hatched(utc(2026, 12, 25));
  const n = {};
  let total = 0;
  for (let d = 0; d < 6000; d++) {
    const day = S.dateKey(utc(2026, 12, 25) + d * S.DAY, ROME);
    for (const pid of ['a', 'b']) {
      const i = WH.pick(s, day, pid, 0);
      assert.equal(i, WH.pick(s, day, pid, 0), 'sempre lo stesso');
      n[WH.PRIZES[i].id] = (n[WH.PRIZES[i].id] || 0) + 1;
      total++;
      assert.notEqual(WH.PRIZES[WH.pick(s, day, pid, 1)].kind, 'again', 'il giro in più non dà un altro giro');
    }
  }
  for (const p of WH.PRIZES) {
    const got = (100 * (n[p.id] || 0)) / total;
    assert.ok(Math.abs(got - p.w) < Math.max(1.5, p.w * 0.12), `${p.id}: ${got.toFixed(2)}% invece di ${p.w}%`);
  }
});

test('serve il cucciolo: niente ruota con l\'uovo o quando è dalla nonna', () => {
  const t = utc(2026, 12, 25, 10);
  const egg = S.newGame(t, 3, { tz: ROME });
  S.addPlayer(egg, t, 'a', 'Ale');
  assert.equal(A.spin(egg, t, {}, 'a').ok, false);
  const s = hatched(t);
  s.pet.away = { kind: 'nonna', since: t };
  assert.equal(A.spin(s, t + S.MIN, {}, 'a').ok, false);
  assert.equal(WH.wheelOf(s).day.a, undefined, 'nessun giro segnato');
});

test('dal server: wheel.spin una volta, la risposta porta lo spicchio e le zampette', async () => {
  const { room, creds } = await Room.create(makeCode(), { name: 'Ale', tz: ROME }, false, true); // il nido di prova: già nato
  const c0 = room.state.coins;
  const r = await handleRoom(room, 'act', creds, { type: 'wheel.spin', args: {} }, []);
  assert.equal(r.status, 200);
  const res = r.body.result;
  assert.ok(res.ok, res.say);
  assert.ok(Number.isInteger(res.i) && WH.PRIZES[res.i]);
  assert.equal(room.state.coins - c0, res.won || 0);
  assert.equal(room.state.wheel.day[creds.pid], S.dateKey(room.now(), ROME));
  if (!res.again) {
    const again = await handleRoom(room, 'act', creds, { type: 'wheel.spin', args: {} }, []);
    assert.equal(again.body.result.ok, false);
  }
});
