// Il raccoglitore delle carte: gli aiuti puri dell'interfaccia (filtri, testi, registro).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/features/collection.js';
import * as U from '../js/ui/collection.js';
import * as S from '../js/sim.js';
import * as G from '../js/features/guide.js';

test('filtri: tutte, mancanti, doppioni, per set', () => {
  const list = C.cardList();
  const sp = list.filter(c => c.set === 'specie');
  const have = { [sp[0].id]: 1, [sp[1].id]: 3 };
  assert.equal(U.filterCards(list, 'specie', 'tutte', have).length, sp.length);
  assert.equal(U.filterCards(list, 'specie', 'mancanti', have).length, sp.length - 2);
  assert.deepEqual(U.filterCards(list, 'specie', 'doppioni', have).map(c => c.id), [sp[1].id]);
  assert.equal(U.filterCards(list, 'momenti', 'doppioni', have).length, 0);
  assert.equal(U.filterCards(list, null, 'tutte', {}).length, C.TOTAL());
  for (const s of C.SETS) assert.ok(U.filterCards(list, s.id, 'tutte', {}).length > 0, s.id);
});

test('come si ottiene una carta che manca', () => {
  const m = C.cardById('momento:nascita');
  assert.equal(U.howToGet(m, 100), 'Si guadagna vivendo');
  const p = C.cardById('luogo:parco');
  assert.equal(U.howToGet(p, 0), 'Esce dalle bustine');
  assert.match(U.howToGet(p, 20), /si crea con 20 ✦/);
  const secret = C.cardList().find(c => c.kind === 'specie' && c.secret);
  assert.ok(!/bustine/.test(U.howToGet(secret, 20)), 'la segreta non si svela');
});

test('verdetti di canCraft/canGift: booleano o oggetto', () => {
  assert.deepEqual(U.verdict(true), { ok: true, why: '' });
  assert.deepEqual(U.verdict(false), { ok: false, why: '' });
  assert.deepEqual(U.verdict({ ok: false, why: 'poca polvere' }), { ok: false, why: 'poca polvere' });
  assert.deepEqual(U.verdict({ ok: false, say: 'no' }), { ok: false, why: 'no' });
  assert.equal(U.verdict(null).ok, false);
});

test('regali dal registro e bustine aperte oggi', () => {
  const log = [
    { t: 10, pid: 'a', kind: 'gift', cards: ['luogo:parco'], to: 'b' },
    { t: 20, pid: 'b', kind: 'gift', cards: ['luogo:lago'], to: 'a' },
    { t: 30, pid: 'b', kind: 'open', cards: [] },
    { t: 40, pid: 'b', kind: 'open', cards: [] },
    { t: 50, pid: 'a', kind: 'open', cards: [] },
  ];
  const g = U.giftsFromLog(log, 'b');
  assert.deepEqual(g.byCard, { 'luogo:parco': 'a' });
  assert.equal(g.lastT, 10);
  assert.deepEqual(U.giftsFromLog(null, 'b').byCard, {});
  const day = (t) => (t < 35 ? 'ieri' : 'oggi');
  assert.equal(U.openedOn(log, 'b', day, 'oggi'), 1);
  assert.equal(U.openedOn(log, 'b', day, 'ieri'), 1);
  assert.equal(U.openedOn(log, 'a', day, 'oggi'), 1);
});

test('la guida conosce le carte, e la Novità sparisce dopo la prima bustina', () => {
  assert.ok(G.FEATURE.carte && G.FEATURE.carte.open === 'carte');
  assert.ok(G.validId('carte'));
  const t0 = new Date(2026, 0, 5, 9).getTime();
  const s = S.newGame(t0, 5);
  S.addPlayer(s, t0, 'a', 'Ale');
  S.addPlayer(s, t0, 'b', 'Bea');
  s.tz = 'Europe/Rome';
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t0, 1000, 'a'); S.warmEgg(s, t0, 1000, 'b'); }
  S.hatch(s, t0, 'Gnocco', 'a');
  const has = (t, pid) => G.candidates(s, t, pid).some(c => c.id === 'carte');
  assert.ok(!has(t0 + S.HOUR, 'a'), 'non appena nato');
  assert.ok(has(t0 + S.DAY, 'a'));
  s.collection = { by: { a: { cards: {}, dust: 0, opened: 1 } }, log: [] };
  assert.ok(!has(t0 + S.DAY, 'a'), 'ha già aperto una bustina');
  assert.ok(has(t0 + S.DAY, 'b'), "l'altra persona no");
});
