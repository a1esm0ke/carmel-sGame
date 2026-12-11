// Fase 21 (pulizia): salvataggi rimandati delle raffiche, sveglia unica del Durable Object,
// righe del diario delle sessioni in coppia attribuite a tutti e due.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import gym, { KINDS, logWho } from '../js/features/gym.js';
import tug, { COUNTDOWN, RATE } from '../js/features/tug.js';
import { Room, SAVE_DELAY, saveDeadline, alarmTime, alarmDue, Coalescer } from '../server/core.js';
import { NestDO } from '../server/worker.js';

const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();
// "Mentre eri via" (js/app.js) mostra le righe che non hanno il proprio id in "by".
const awayFor = (s, pid, since = 0) => s.log.filter(e => e.at > since && e.by !== pid);

function hatched(seed = 7, t = at(10)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  fresh(s);
  return s;
}
function fresh(s) { Object.assign(s.pet, { energy: 90, mood: 50, full: 90, clean: 90, asleep: false, sick: false }); }

// ---------- salvataggi e sveglia: le regole pure ----------
test('saveDeadline: la raffica non rimanda il salvataggio, vince il più vicino', () => {
  assert.equal(saveDeadline(null, 1000), 1000 + SAVE_DELAY);
  assert.equal(saveDeadline(undefined, 1000, 500), 1500);
  // già in programma tra poco: resta quello, anche se continuano ad arrivare tirate
  assert.equal(saveDeadline(4000, 2000, 3000), 4000);
  assert.equal(saveDeadline(4000, 3900, 3000), 4000);
  // in programma tardi (es. 5 s) e arriva un'azione normale (800 ms): si anticipa
  assert.equal(saveDeadline(9000, 1000, 800), 1800);
});

test('alarmTime e alarmDue: una sola sveglia per avvisi e salvataggio', () => {
  assert.equal(alarmTime(null, null), null);
  assert.equal(alarmTime(50_000, null), 50_000);
  assert.equal(alarmTime(null, 3_000), 3_000);
  assert.equal(alarmTime(50_000, 3_000), 3_000, 'vince la prima');
  assert.equal(alarmTime(2_000, 3_000), 2_000);
  // suona per il salvataggio: gli avvisi aspettano
  assert.deepEqual(alarmDue(60_000, 3_000, 3_000), { alerts: false, save: true });
  // suona per gli avvisi (che salvano anche)
  assert.deepEqual(alarmDue(60_000, null, 60_000), { alerts: true, save: false });
  // sveglia vecchia di un salvataggio già fatto: niente da fare, solo riarmare
  assert.deepEqual(alarmDue(60_000, null, 3_000), { alerts: false, save: false });
  // oggetto ripartito senza sapere degli avvisi: si ricontrolla
  assert.equal(alarmDue(null, null, 1).alerts, true);
});

test('Coalescer: un errore nell\'invio non esce dal timer', () => {
  const err = console.error;
  console.error = () => {};
  try {
    const c = new Coalescer(() => { throw new Error('rotto'); }, 0);
    assert.doesNotThrow(() => c.push({ type: 'x' }));
  } finally { console.error = err; }
});

// ---------- il Durable Object ----------
function fakeCtx() {
  const store = new Map();
  const log = { puts: 0, alarms: [] };
  const pending = [];
  const ctx = {
    storage: {
      get: async k => store.get(k),
      put: async (k, v) => { log.puts++; store.set(k, structuredClone(v)); },
      setAlarm: async (t) => { log.alarms.push(t); store.set('alarm', t); },
      getAlarm: async () => store.get('alarm') ?? null,
    },
    blockConcurrencyWhile: async fn => fn(),
    waitUntil: (p) => { pending.push(p); },
  };
  return { ctx, store, log, settle: () => Promise.all(pending.splice(0)) };
}
async function nestWithPet() {
  const { room, creds } = await Room.create('ZXCVBN', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const t = room.now();
  const s = S.newGame(t, 7, { tz: 'Europe/Rome' });
  S.addPlayer(s, t, creds.pid, 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, creds.pid); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', creds.pid);
  fresh(s);
  s.pet.lightsOff = false;
  room.data.state = s;
  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await new Promise(r => setTimeout(r, 0)); // il costruttore carica dallo storage (vuoto)
  nest.room = room;
  const act = async (type, args = {}) => {
    const r = await nest.fetch(new Request('https://nest/act', {
      method: 'POST', body: JSON.stringify({ type, args }),
      headers: { 'Content-Type': 'application/json', 'X-Nido-Pid': creds.pid, 'X-Nido-Token': creds.token },
    }));
    return r.json();
  };
  return { nest, room, creds, act, ...f };
}

test('Worker: le tirate della corda si salvano una volta sola, poco dopo, e la sveglia degli avvisi resta', async () => {
  const { nest, room, act, log, store, settle } = await nestWithPet();
  const r0 = await act('tug.start', {});
  assert.equal(r0.result.ok, true, r0.result.say);
  await settle(); // azione normale: avvisi + salvataggio + sveglia degli avvisi
  const alertAt = nest.alertAt;
  assert.ok(alertAt > Date.now() + 30e3, 'sveglia degli avvisi puntata');
  assert.equal(store.get('alarm'), alertAt);

  room.data.devOffset += COUNTDOWN + 200; // via!
  log.puts = 0; log.alarms = [];
  const before = Date.now();
  for (let i = 0; i < 6; i++) await act('tug.pull', { n: 2 });
  await settle();
  assert.equal(log.puts, 0, 'nessun salvataggio per ogni tirata');
  assert.equal(log.alarms.length, 1, 'la sveglia si sposta una volta sola per la raffica');
  assert.ok(nest.saveAt >= before + SAVE_DELAY && nest.saveAt <= Date.now() + SAVE_DELAY);
  assert.equal(store.get('alarm'), nest.saveAt, 'la prima delle due');

  // suona la sveglia del salvataggio (facciamo finta che siano passati i 3 secondi)
  nest.saveAt = Date.now() - 1;
  await nest.alarm();
  assert.equal(log.puts, 1, 'salvato');
  assert.equal(nest.saveAt, null);
  assert.equal(store.get('alarm'), alertAt, 'riarmata per gli avvisi');
  assert.ok(store.get('data').state.tug, 'nello storage c\'è la corda');
});

test('Worker: una sveglia vecchia di un salvataggio già fatto non rifà gli avvisi e torna su quelli', async () => {
  const { nest, act, log, store, settle } = await nestWithPet();
  await act('tug.start', {});
  await settle();
  const alertAt = nest.alertAt;
  let ran = 0;
  const orig = nest.runAlerts.bind(nest);
  nest.runAlerts = (...a) => { ran++; return orig(...a); };
  log.puts = 0;
  await nest.alarm(); // saveAt è già null: niente da salvare
  assert.equal(ran, 0);
  assert.equal(log.puts, 0);
  assert.equal(store.get('alarm'), alertAt);
});

test('Worker: un errore dentro un\'azione risponde 500 e programma il salvataggio', async () => {
  const { nest, room, act } = await nestWithPet();
  room.act = () => { throw new TypeError('rotto'); };
  const err = console.error;
  console.error = () => {};
  let r;
  try { r = await act('play'); } finally { console.error = err; }
  assert.equal(r.error, 'Errore del server.');
  assert.ok(nest.saveAt > Date.now());
});

// ---------- diario: sessioni in coppia ----------
test('logWho: da solo firma chi gioca, in due nessuno (con la lista di chi c\'era)', () => {
  assert.deepEqual(logWho(['a']), ['a', undefined]);
  assert.deepEqual(logWho(['a', 'b']), [undefined, { pids: ['a', 'b'] }]);
});

test('palestra in coppia: la riga del diario è di tutti e due, "Mentre eri via" la mostra a ciascuno una volta', () => {
  const A = gym.actions;
  const s = hatched();
  const t = at(15);
  S.advance(s, t);
  A.start(s, t, { kind: 'corda', coop: true }, 'a');
  A.join(s, t + 2000, {}, 'b');
  const go = s.gym.live.startedAt, dur = KINDS.corda.dur;
  const since = t;
  A.session(s, go + dur, { kind: 'corda', score: 300, duration: dur }, 'a');
  const rb = A.session(s, go + dur + 500, { kind: 'corda', score: 200, duration: dur }, 'b');
  assert.equal(rb.finished, true);
  const lines = s.log.filter(e => e.at > since && e.text.includes('punti di squadra'));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].by, undefined);
  assert.deepEqual(lines[0].pids, ['a', 'b']);
  for (const pid of ['a', 'b']) {
    assert.equal(awayFor(s, pid, since).filter(e => e.text.includes('punti di squadra')).length, 1, `la vede ${pid}`);
  }
  // le righe di livello e cintura della stessa sessione seguono la stessa regola
  for (const e of s.log.filter(x => x.at === lines[0].at && x.kind === 'play')) assert.equal(e.by, undefined);
  assert.ok(JSON.parse(JSON.stringify(s.log)).length, 'resta JSON');
});

test('palestra da solo: la riga resta di chi si è allenato', () => {
  const A = gym.actions;
  const s = hatched();
  const t = at(10, 5);
  S.advance(s, t); s.pet.lastCareAt = t;
  A.start(s, t, { kind: 'boxe' }, 'b');
  const t1 = t + 3000 + KINDS.boxe.dur;
  S.advance(s, t1); fresh(s);
  const r = A.session(s, t1, { kind: 'boxe', score: Math.round(KINDS.boxe.good * KINDS.boxe.dur / 1000), duration: KINDS.boxe.dur }, 'b');
  assert.equal(r.finished, true);
  const line = s.log.filter(e => e.text.includes('si è allenato')).pop();
  assert.equal(line.by, 'b');
  assert.equal(line.pids, undefined);
  assert.equal(awayFor(s, 'b').includes(line), false);
  assert.equal(awayFor(s, 'a').includes(line), true);
});

test('corda in due: la riga è di tutti e due; da solo resta di chi ha giocato', () => {
  const A = tug.actions;
  const play = (s, t0, who) => {
    for (let k = 1; k < 200; k++) {
      const t = t0 + k * 250;
      S.advance(s, t);
      for (const id of who) { const r = A.pull(s, t, { n: RATE / 4 }, id); if (r.finished || r.ended) return; }
    }
  };
  // in due
  let s = hatched(13);
  let t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, { coop: true }, 'a');
  assert.equal(A.join(s, t + 500, {}, 'b').ok, true);
  play(s, t + 500 + COUNTDOWN, ['a', 'b']);
  let line = s.log.filter(e => e.text.includes('tira la corda')).pop();
  assert.ok(line, 'la sfida è finita');
  assert.equal(line.by, undefined);
  assert.deepEqual(line.pids.slice().sort(), ['a', 'b']);
  for (const pid of ['a', 'b']) assert.equal(awayFor(s, pid).filter(e => e.text.includes('tira la corda')).length, 1);
  // da solo
  s = hatched(13);
  t = at(10, 1);
  S.advance(s, t);
  A.start(s, t, {}, 'b');
  play(s, t + COUNTDOWN, ['b']);
  line = s.log.filter(e => e.text.includes('tira la corda')).pop();
  assert.ok(line);
  assert.equal(line.by, 'b');
  assert.equal(line.pids, undefined);
});
