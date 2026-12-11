// Tira la corda: regole sul server.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import tug, { MARK, COUNTDOWN, DURATION, WAIT, RATE, BURST, DAILY_COINS, ropeAt } from '../js/features/tug.js';
import { Room, handleRoom, makeCode } from '../server/core.js';

const A = tug.actions;
const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();

function hatched(seed = 5, t = at(10)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.pet.energy = 70; s.pet.mood = 50; s.pet.full = 80; s.pet.asleep = false; s.pet.sick = false;
  return s;
}
// Tira ogni 250 ms al ritmo dato (tirate al secondo) finché la sfida non finisce.
function play(s, t0, who, rate) {
  let r;
  for (let k = 1; k < 200; k++) {
    const t = t0 + k * 250;
    S.advance(s, t);
    for (const id of who) {
      r = A.pull(s, t, { n: rate / 4 }, id);
      if (r.finished || r.ended) return { r, t };
    }
  }
  return { r, t: null };
}

test('si parte, si tira e la sfida si chiude con un vincitore', () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  const r = A.start(s, t, {}, 'a');
  assert.equal(r.ok, true);
  assert.equal(s.tug.active, true);
  assert.equal(s.tug.startedAt, t + COUNTDOWN);
  assert.equal(s.tug.until, t + COUNTDOWN + DURATION);
  assert.equal(A.start(s, t + 100, {}, 'b').ok, false, 'una sfida alla volta');
  // prima del via le tirate non contano
  assert.equal(A.pull(s, t + 1000, { n: 5 }, 'a').taken, 0);
  const mood = s.pet.mood, energy = s.pet.energy, coins = s.coins;
  const { r: end } = play(s, t + COUNTDOWN, ['a'], RATE);
  assert.ok(end.finished || end.ended);
  assert.equal(s.tug.active, false);
  assert.ok(['us', 'pet'].includes(s.tug.last.winner));
  assert.ok(s.pet.mood > mood, 'il cucciolo si diverte comunque');
  assert.ok(s.pet.energy < energy, 'si stanca');
  assert.ok(s.coins > coins);
  assert.ok(s.firsts.tug);
  assert.equal(s.pet.lastCareAt, end.match.at);
});

test('allo scadere si chiude da sola, anche col tick, e il cucciolo può vincere', () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, {}, 'a');
  S.advance(s, s.tug.until + 2 * S.MIN); // nessuno tira: si chiude nel tick
  assert.equal(s.tug.active, false);
  assert.equal(s.tug.last.winner, 'pet');
  assert.match(s.tug.last.say, /fier/);
  const late = A.pull(s, s.t + 10, { n: 3 }, 'a');
  assert.equal(late.ended, true);
  assert.equal(late.match.id, s.tug.last.id);
});

test('la corda si muove in modo deterministico, qualunque sia il ritmo dei pacchetti', () => {
  const s1 = hatched(9), s2 = hatched(9);
  const t = at(10, 1);
  for (const s of [s1, s2]) { S.advance(s, t); A.start(s, t, {}, 'a'); }
  const go = t + COUNTDOWN;
  for (let k = 1; k <= 8; k++) A.pull(s1, go + k * 250, { n: 2 }, 'a');
  for (let k = 1; k <= 4; k++) A.pull(s2, go + k * 500, { n: 4 }, 'a');
  assert.ok(Math.abs(s1.tug.rope - s2.tug.rope) < 0.05, `${s1.tug.rope} vs ${s2.tug.rope}`);
  // la previsione dei telefoni coincide col server
  const pred = ropeAt(s1.tug, go + 3000);
  A.pull(s1, go + 3000, { n: 0 }, 'a');
  assert.ok(Math.abs(pred - s1.tug.rope) < 0.01);
});

test('le tirate sono limitate al secondo: niente trucchi', () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, {}, 'a');
  const go = t + COUNTDOWN;
  const r = A.pull(s, go + 250, { n: 1000 }, 'a');
  assert.ok(r.taken <= RATE * 0.25 + 1e-9, `prese ${r.taken}`);
  const r2 = A.pull(s, go + 2500, { n: 1000 }, 'a');
  assert.ok(r2.taken > RATE * 0.25 && r2.taken <= RATE * BURST + 1e-9, 'si accumula al massimo un secondo e mezzo');
  assert.equal(A.pull(s, go + 2501, { n: -50 }, 'a').taken, 0);
  assert.equal(A.pull(s, go + 2502, { n: 'tanto' }, 'a').taken, 0);
  assert.equal(A.pull(s, go + 2503, { n: 3 }, 'b').ok, false, 'chi non è alla corda non tira');
  // anche barando, il nodo non supera il limite e la sfida finisce
  assert.ok(s.tug.rope <= MARK + 10);
});

test('in due il cucciolo è più forte: da soli non basta, insieme sì', () => {
  let alone = 0, both = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const two of [false, true]) {
      const s = hatched(seed * 13);
      const t = at(10, 1);
      S.advance(s, t);
      const r = A.start(s, t, { coop: true }, 'a');
      assert.equal(s.tug.phase, 'wait', r.say);
      assert.equal(A.pull(s, t + 100, { n: 3 }, 'a').taken, 0, 'si aspetta l\'altro');
      assert.equal(A.join(s, t + 500, {}, 'b').ok, true);
      assert.equal(s.tug.phase, 'go');
      play(s, t + 500 + COUNTDOWN, two ? ['a', 'b'] : ['a'], RATE);
      if (s.tug.last.winner === 'us') { if (two) both++; else alone++; }
      if (two && s.tug.last.winner === 'us') assert.ok(s.firsts.tugDuo);
      assert.deepEqual(s.tug.last.players.sort(), ['a', 'b']);
    }
  }
  assert.equal(alone, 0, 'da soli in due non si vince');
  assert.ok(both >= 25, `in due: ${both}/30`);
});

test('in due: se l\'altro non arriva la sfida si annulla, chi l\'ha aperta può rinunciare', () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, { coop: true }, 'a');
  assert.equal(A.cancel(s, t + 10, {}, 'b').ok, false, 'solo chi l\'ha aperta');
  S.advance(s, t + WAIT + S.MIN);
  assert.equal(s.tug.active, false);
  assert.equal(s.tug.last.cancelled, true);
  const coins = s.coins;
  A.start(s, s.t, { coop: true }, 'a');
  assert.equal(A.cancel(s, s.t + 10, {}, 'a').ok, true);
  assert.equal(s.coins, coins, 'annullare non dà ghiande');
  // anche "start" dell'altro durante l'attesa vale come entrare
  A.start(s, s.t + 20, { coop: true }, 'a');
  assert.equal(A.start(s, s.t + 30, {}, 'b').ok, true);
  assert.equal(s.tug.phase, 'go');
});

test('le ghiande hanno un tetto al giorno', () => {
  const s = hatched();
  let t = at(10, 1);
  const c0 = s.coins;
  for (let i = 0; i < 12; i++) {
    S.advance(s, t);
    s.pet.energy = 90; s.pet.asleep = false;
    A.start(s, t, {}, 'a');
    play(s, t + COUNTDOWN, ['a'], RATE);
    t += 2 * S.MIN;
  }
  assert.equal(s.coins - c0, DAILY_COINS);
  t = at(10, 1, 16);
  S.advance(s, t);
  s.pet.energy = 90; s.pet.asleep = false; s.pet.lastCareAt = t;
  A.start(s, t, {}, 'a');
  play(s, t + COUNTDOWN, ['a'], RATE);
  assert.ok(s.coins - c0 > DAILY_COINS, 'il giorno dopo si ricomincia');
});

test('non si gioca se dorme, se sta male o se è stanco', () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  s.pet.asleep = true;
  assert.match(A.start(s, t, {}, 'a').say, /dorm/);
  s.pet.asleep = false; s.pet.sick = true;
  assert.match(A.start(s, t, {}, 'a').say, /non sta bene/i);
  s.pet.sick = false; s.pet.energy = 10;
  assert.match(A.start(s, t, {}, 'a').say, /stanco/);
  assert.ok(!s.tug || !s.tug.active);
  const egg = S.newGame(t, 3);
  assert.equal(A.start(egg, t, {}, 'a').ok, false);
});

test('lo stato resta JSON e passa dal server', async () => {
  const s = hatched();
  const t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, { coop: true }, 'a');
  A.join(s, t + 100, {}, 'b');
  A.pull(s, t + 100 + COUNTDOWN + 300, { n: 3 }, 'a');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);

  const { room, creds } = await Room.create(makeCode(), { name: 'Marco', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Giulia' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  const r0 = await handleRoom(room, 'act', creds, { type: 'tug.start', args: {} }, []);
  assert.equal(r0.body.result.ok, false, 'niente cucciolo, niente corda');
  const h = hatched();
  h.players = room.state.players;
  for (const id in h.pet.bond) delete h.pet.bond[id];
  for (const id in h.players) h.pet.bond[id] = 20;
  h.t = room.now();
  h.pet.lastCareAt = h.t; h.pet.bornAt = h.t;
  room.data.state = h;
  const r1 = await handleRoom(room, 'act', creds, { type: 'tug.start', args: { coop: true } }, []);
  assert.equal(r1.body.result.ok, true, r1.body.result.say);
  const r2 = await handleRoom(room, 'act', b, { type: 'tug.join', args: {} }, []);
  assert.equal(r2.body.result.ok, true);
  const r3 = await handleRoom(room, 'act', b, { type: 'tug.pull', args: { n: 2 } }, []);
  assert.equal(r3.quiet, true);
  assert.equal(r3.event.type, 'tug.pull');
});
