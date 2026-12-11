// Robustezza: i nidi vecchi (nati alle prime tappe) e i moduli che sbagliano non devono bloccare il nido.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import * as GD from '../js/features/garden.js';
import { Room, handleRoom } from '../server/core.js';
import { slimState } from '../js/archive.js';

// I campi che c'erano già nelle prime tappe: tutto il resto lo devono creare i moduli, pigramente.
const BASE_TOP = ['v', 'seed', 't', 'tz', 'phase', 'egg', 'pet', 'players', 'coins', 'pantry', 'market', 'visits', 'togetherAt', 'log', 'firsts', 'graves'];
const BASE_PET = ['species', 'name', 'bornAt', 'full', 'clean', 'energy', 'mood', 'health', 'asleep', 'sleptOnFloor', 'lightsOff', 'sick', 'grave',
  'poops', 'crumbs', 'nextPoopAt', 'lastCareAt', 'lonely', 'flags', 'recent', 'eaten', 'known', 'plays', 'pokes', 'grudgeUntil', 'bond', 'aff', 'counts', 'form', 'away', 'sleptAt'];

function oldNest(t0, species) {
  const s = S.newGame(t0, 4242, { tz: 'Europe/Rome' });
  S.addPlayer(s, t0, 'aaa', 'Ale', '#3d7bff');
  S.addPlayer(s, t0, 'bbb', 'Bea', '#e23d78');
  for (let i = 0; i < 30; i++) { S.warmEgg(s, t0, 3000, 'aaa'); S.warmEgg(s, t0, 3000, 'bbb'); }
  if (species) s.egg.species = species;
  S.hatch(s, t0 + 60e3, 'Gnocco', 'aaa');
  for (const k of Object.keys(s)) if (!BASE_TOP.includes(k)) delete s[k];
  for (const k of Object.keys(s.pet)) if (!BASE_PET.includes(k)) delete s.pet[k];
  for (const k of ['farina', 'uova', 'zucchero', 'burro', 'verdure']) delete s.pantry[k];
  return s;
}

test('un nido vecchio regge salti di tempo e tutte le azioni, anche con argomenti strani', async () => {
  const t0 = Date.UTC(2026, 10, 20, 8);
  for (const sp of [null, 'stellino', 'volt']) {
    const s = oldNest(t0, sp);
    const room = new Room({ code: 'ABCDEF', state: s, secrets: { aaa: 'ta', bbb: 'tb' }, subs: {}, devOffset: 0, dev: true });
    let now = s.t + 1000;
    room.now = () => now;
    const A = { pid: 'aaa', token: 'ta' }, B = { pid: 'bbb', token: 'tb' };
    const types = ['feed', 'bath', 'play', 'pet', 'lights', 'poop', 'medicine', 'buy', 'note', 'toss', 'dates', 'vacation', 'comeBack'];
    for (const f of FEATURES) for (const n of Object.keys(f.actions || {})) types.push(`${f.id}.${n}`);
    const junk = [{}, { id: 'x', key: null, food: 'mela', i: -1, n: 1e9 }, { id: [], kind: {}, dest: 'parco', name: '<b>', text: 'ciao' }];
    for (const hours of [1, 9, 30]) {
      now += hours * S.HOUR;
      assert.equal((await handleRoom(room, 'view', A, {}, [])).status, 200);
      assert.ok(room.visit('aaa'));
      room.alerts([]);
      for (const type of types) {
        for (const args of junk) {
          const r = await handleRoom(room, 'act', type.length % 2 ? A : B, { type, args }, ['aaa']);
          assert.ok(r.status < 500, `${type} ${JSON.stringify(args)}: ${r.status}`);
        }
      }
    }
    // il telefono avanza da solo lo stato snello che riceve
    const slim = JSON.parse(JSON.stringify(slimState(s, now)));
    S.advance(slim, now + 2 * S.HOUR);
    // due settimane senza nessuno: se ne va, e un uovo nuovo riparte
    now += 14 * S.DAY;
    assert.equal((await handleRoom(room, 'view', A, {}, [])).status, 200);
    assert.equal(s.phase, 'dead');
    assert.equal((await handleRoom(room, 'act', A, { type: 'newEgg', args: {} }, [])).body.result.ok, true);
    JSON.parse(JSON.stringify(s));
  }
});

test('un modulo che lancia un errore nel tick non blocca il nido', () => {
  const t0 = Date.UTC(2026, 10, 20, 8);
  const s = oldNest(t0);
  const broken = () => { throw new Error('modulo rotto'); };
  const err = console.error;
  console.error = () => {};
  S.tickHooks.push(broken);
  S.adultGates.push(broken);
  try {
    const to = s.t + 3 * S.HOUR;
    S.advance(s, to);
    assert.equal(s.t, to);
    assert.equal(s.phase, 'pet');
  } finally {
    S.tickHooks.splice(S.tickHooks.indexOf(broken), 1);
    S.adultGates.splice(S.adultGates.indexOf(broken), 1);
    console.error = err;
  }
});

test('un\'uscita con un modulo rotto finisce comunque all\'ora prevista', () => {
  const t0 = Date.UTC(2026, 10, 20, 8);
  const s = oldNest(t0);
  S.awayHandlers.rotta = () => { throw new Error('uscita rotta'); };
  const err = console.error;
  console.error = () => {};
  try {
    s.pet.away = { kind: 'rotta', from: s.t, until: s.t + S.HOUR, label: 'Fuori' };
    S.advance(s, s.t + 2 * S.HOUR);
    assert.equal(s.pet.away, null);
  } finally {
    delete S.awayHandlers.rotta;
    console.error = err;
  }
});

test('i semi di stagione seguono il mese della coppia, non quello del server (UTC)', () => {
  // 31 dicembre, 23:30 UTC: a Roma è già il primo gennaio, mese dei tulipani
  const t = Date.UTC(2026, 11, 31, 23, 30);
  const rome = GD.seedsOnSale({ tz: 'Europe/Rome' }, t).map(d => d.id);
  assert.ok(rome.includes('tulipano'));
  const utc = GD.seedsOnSale({ tz: 'UTC' }, t).map(d => d.id);
  assert.ok(!utc.includes('tulipano'));
});

test('Worker: se il controllo degli avvisi fallisce, il nido si salva e la sveglia resta puntata', async () => {
  const { NestDO } = await import('../server/worker.js');
  const { room } = await Room.create('QWERTY', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const store = new Map();
  const ctx = {
    storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async (at) => { store.set('alarm', at); } },
    blockConcurrencyWhile: async fn => fn(),
    waitUntil: () => {},
  };
  const nest = new NestDO(ctx, { NIDO_DEV: '1' });
  nest.room = room;
  room.alerts = () => { throw new Error('avvisi rotti'); };
  const err = console.error;
  console.error = () => {};
  try { await nest.alarm(); } finally { console.error = err; }
  assert.ok(store.get('data'));
  assert.ok(store.get('alarm') > Date.now());
});

test('un nido salvato senza fuso orario riprende quello di Roma, non l\'UTC del server', () => {
  const t0 = Date.UTC(2026, 10, 20, 8);
  const s = oldNest(t0);
  s.tz = null;
  const room = new Room({ code: 'ABCDEF', state: s, secrets: {}, subs: {} });
  assert.equal(room.state.tz, 'Europe/Rome');
});
