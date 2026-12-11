// La passeggiata nel quartiere e la collezione di tesori.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as D from '../js/duty.js';
import { FEATURES } from '../js/features/index.js';
import W, { DESTS, DEST, TREASURES, MONTHLY, TREASURE, monthlyFor, foundCount } from '../js/features/walk.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();

function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = undefined;
  return s;
}
function ready(seed, t = at(10)) {
  const s = hatched(seed, t - S.HOUR);
  S.advance(s, t);
  Object.assign(s.pet, { full: 80, energy: 80, mood: 60, clean: 80, asleep: false, sick: false, lightsOff: false });
  return s;
}
const go = (s, t, dest, by = 'a') => { S.advance(s, t); return W.actions.start(s, t, { dest }, by); };

test('il modulo si registra: azioni e uscita', () => {
  assert.ok(FEATURES.includes(W));
  assert.equal(typeof S.awayHandlers.walk, 'function');
  assert.equal(DESTS.length, 5);
  for (const d of DESTS) assert.ok(d.min >= 20 && d.min <= 60);
  assert.ok(TREASURES.length >= 24);
  assert.equal(MONTHLY.length, 12);
  for (const d of DESTS) for (const r of ['c']) assert.ok(TREASURES.some(x => x.r === r && x.at.includes(d.id)), d.id);
});

test('si esce solo a casa, sveglio, sano, con energia e pancia', () => {
  const t = at(10);
  let s = ready(1); assert.equal(go(s, t, 'luna').ok, false, 'meta inesistente');
  s = ready(1); s.pet.asleep = true; assert.equal(go(s, t, 'parco').ok, false);
  s = ready(1); s.pet.sick = true; assert.equal(go(s, t, 'parco').ok, false);
  s = ready(1); s.pet.energy = 20; assert.equal(go(s, t, 'parco').ok, false);
  s = ready(1); s.pet.full = 15; assert.equal(go(s, t, 'parco').ok, false);
  s = ready(1); S.vacation(s, t, 2, 'a'); assert.equal(go(s, t, 'parco').ok, false, 'dalla nonna');
  s = ready(1, at(23)); assert.equal(go(s, at(23), 'parco').ok, false, 'di notte');
  s = ready(1);
  const r = go(s, t, 'lago');
  assert.equal(r.ok, true);
  assert.equal(s.pet.away.kind, 'walk');
  assert.equal(s.pet.away.dest, 'lago');
  assert.equal(s.pet.away.until, t + DEST.lago.min * S.MIN);
  assert.equal(s.pet.away.by, 'a');
  assert.equal(s.pet.away.label, 'A passeggio');
  assert.match(s.log[s.log.length - 1].text, /Ale ha portato Gnocco al lago/);
  assert.equal(go(s, t + S.MIN, 'parco').ok, false, 'è già fuori');
});

test('mentre è fuori nessun avviso, poi torna da solo con un tesoro', () => {
  const s = ready(3), t = at(10);
  assert.ok(go(s, t, 'collina').ok);
  const e0 = s.pet.energy, f0 = s.pet.full, m0 = s.pet.mood;
  S.advance(s, t + 30 * S.MIN);
  assert.ok(s.pet.away);
  assert.deepEqual(D.needsAt(s, t + 30 * S.MIN), []);
  assert.ok(s.pet.energy < e0 && s.pet.full < f0 && s.pet.mood > m0);
  S.advance(s, t + 61 * S.MIN);
  assert.equal(s.pet.away, null);
  const last = s.walk.last;
  assert.ok(last.treasure && TREASURE[last.treasure]);
  assert.equal(s.walk.treasures[last.treasure].count, 1);
  assert.equal(s.walk.treasures[last.treasure].by, 'a');
  assert.ok(typeof last.story === 'string' && last.story.length > 10);
  assert.equal(s.walk.walks, 1);
  assert.ok(s.firsts.walk && s.firsts['walk.collina']);
  assert.equal(s.pet.lastCareAt, t + 60 * S.MIN);
  assert.match(s.log[s.log.length - 1].text, /tornato dalla passeggiata/);
  assert.ok(s.pet.energy >= 0 && s.pet.energy <= 100);
});

test('la pioggia lo sporca di più', () => {
  const dry = ready(4), wet = ready(4), t = at(10);
  wet.weather = { kind: 'rain', at: t };
  go(dry, t, 'parco'); go(wet, t, 'parco');
  S.advance(dry, t + 20 * S.MIN); S.advance(wet, t + 20 * S.MIN);
  assert.ok(wet.pet.clean < dry.pet.clean - 2);
});

test('richiamato presto: niente tesoro sotto metà del tempo, meno regali', () => {
  const s = ready(6), t = at(10);
  go(s, t, 'parco');
  S.advance(s, t + 5 * S.MIN);
  assert.equal(W.actions.call(s, t + 5 * S.MIN, {}, 'b').ok, true);
  assert.equal(s.pet.away, null);
  assert.equal(s.walk.last.treasure, null);
  assert.equal(s.walk.last.coins, 0);
  assert.equal(s.walk.last.early, true);
  assert.equal(s.walk.last.calledBy, 'b');
  assert.equal(W.actions.call(s, t + 6 * S.MIN, {}, 'b').ok, false, 'già a casa');

  const s2 = ready(6);
  go(s2, t, 'parco');
  S.advance(s2, t + 20 * S.MIN);
  W.actions.call(s2, t + 20 * S.MIN, {}, 'b');
  assert.ok(s2.walk.last.treasure, 'oltre metà strada il tesoro c\'è');
});

test('deterministica: stesso seme, stessi tesori, storie e amici', () => {
  const run = () => {
    const s = ready(9);
    const out = [];
    let t = at(10);
    for (let i = 0; i < 8; i++) {
      Object.assign(s.pet, { full: 80, energy: 80 });
      const d = DESTS[i % 5];
      go(s, t, d.id);
      t += (d.min + 5) * S.MIN;
      S.advance(s, t);
      out.push(s.walk.last);
    }
    return JSON.stringify(out) + JSON.stringify(s.walk) + s.coins;
  };
  assert.equal(run(), run());
});

test('l\'oggetto del mese si trova solo al parco e solo in quel mese, e prima o poi arriva', () => {
  const s = ready(11, at(10, 0, 10, 10)); // novembre
  const m = monthlyFor(s, at(10, 0, 10, 10));
  assert.equal(m.id, 'mese11');
  let t = at(10, 0, 10, 10);
  for (let i = 0; i < 6 && !s.walk?.treasures?.mese11; i++) {
    Object.assign(s.pet, { full: 80, energy: 80 });
    go(s, t, 'parco');
    t += 35 * S.MIN; S.advance(s, t);
  }
  assert.ok(s.walk.treasures.mese11, 'trovato a novembre');
  for (const x of MONTHLY) if (x.id !== 'mese11') assert.equal(s.walk.treasures[x.id], undefined);
  assert.ok(s.firsts['walk.mese']);
  // A novembre altrove non c'è, e gli altri mesi non compaiono mai.
  const o = ready(12, at(10, 0, 10, 10));
  let t2 = at(10, 0, 10, 10);
  for (let i = 0; i < 20; i++) {
    Object.assign(o.pet, { full: 80, energy: 80 });
    go(o, t2, DESTS[1 + (i % 4)].id);
    t2 += 70 * S.MIN; S.advance(o, t2);
    if (S.isNight(t2, S.SPECIES[o.pet.species])) { t2 += 12 * S.HOUR; S.advance(o, t2); }
  }
  for (const x of MONTHLY) assert.equal(o.walk.treasures[x.id], undefined);
  assert.equal(foundCount(o).monthly, 0);
  assert.ok(foundCount(o).base > 3);
});

test('notifica l\'altro alla partenza, e lo stato resta JSON', () => {
  const s = ready(13), t = at(10);
  const r = go(s, t, 'mercato');
  const msgs = W.notify(s, { type: 'walk.start', by: 'a', result: r }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
  assert.match(msgs[0].body, /Ale ha portato Gnocco al mercato dei fiori/);
  assert.deepEqual(W.notify(s, { type: 'walk.call', by: 'a', result: { ok: true } }, ['b']), []);
  S.advance(s, t + 40 * S.MIN);
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy.walk, s.walk);
  assert.deepEqual(copy.pet, s.pet);
});
