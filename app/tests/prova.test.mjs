// Il nido di prova: con il codice giusto nasce un nido a parte con tutto aperto (server/core.js, provaWanted e makeProva).
// Il codice vero non sta nei file: qui si usa un codice finto con la sua impronta.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as LV from '../js/features/levels.js';
import { Room, handleRoom, makeCode, provaWanted, PROVA, PROVA_PUSH, sha256hex } from '../server/core.js';
import { b64u } from '../server/push.js';

const FINTO = 'TEST-9999';
async function conFinto(fn) {
  const vero = PROVA.hash;
  PROVA.hash = await sha256hex('nido-prova:TEST9999');
  try { return await fn(); } finally { PROVA.hash = vero; }
}

test('codice di prova: nessuno, giusto (anche minuscolo e con spazi), sbagliato', () => conFinto(async () => {
  assert.equal(await provaWanted({ name: 'Ale' }), null);
  assert.equal(await provaWanted({ prova: '' }), null);
  assert.equal(await provaWanted({ prova: FINTO }), true);
  assert.equal(await provaWanted({ prova: ' test 9999 ' }), true);
  assert.equal(await provaWanted({ prova: 'TEST-9998' }), false);
  assert.equal(await provaWanted({ prova: { toString: () => FINTO } }), null, 'solo testo');
  assert.equal(await provaWanted(null), null);
}));

test('nido di prova: il cucciolo è già nato, tutto aperto senza feste, 5000 zampette, strumenti di prova', async () => {
  const { room, creds } = await Room.create(makeCode(), { name: 'Ale', color: '#3d7bff', tz: 'Europe/Rome' }, false, true);
  room.upgrade();
  const s = room.state;
  assert.equal(s.phase, 'pet');
  assert.equal(s.pet.name, 'Provino');
  assert.ok(s.coins >= 5000);
  for (const e of LV.UNLOCKS) assert.equal(LV.lockOf(s, e.id), null, e.id);
  assert.deepEqual(LV.openList(s).filter(x => x.at > s.levels.since), [], 'niente feste di sblocco');
  const v = room.view([]);
  assert.equal(v.prova, true);
  assert.equal(v.dev, true);
  // si gioca subito a tutto: blackjack e burraco contro di lui
  const sit = await handleRoom(room, 'act', creds, { type: 'blackjack.sit', args: {} }, []);
  assert.equal(sit.body.result.ok, true, sit.body.result.msg);
  // gli strumenti di prova: il tempo passa, e "da capo" resta un nido di prova
  assert.equal((await handleRoom(room, 'dev', creds, { jumpHours: 6 }, [])).status, 200);
  assert.equal((await handleRoom(room, 'dev', creds, { reset: true }, [])).status, 200);
  assert.equal(room.state.phase, 'pet');
  for (const e of LV.UNLOCKS) assert.equal(LV.lockOf(room.state, e.id), null, `dopo "da capo": ${e.id}`);
});

test('un nido normale resta normale: niente prova, niente strumenti, livelli dalla base', async () => {
  const { room } = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' });
  room.upgrade();
  const v = room.view([]);
  assert.equal(v.prova, false);
  assert.equal(v.dev, false);
  assert.equal(room.state.phase, 'egg');
  assert.ok(LV.UNLOCKS.some(e => LV.lockOf(room.state, e.id)), 'qualcosa è ancora chiuso');
});

// Un abbonamento valido (chiave P-256 vera, servizio push vero). Non parte niente in rete: fetch è finto.
async function validSub() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return { endpoint: `https://web.push.apple.com/prova-${b64u.enc(crypto.getRandomValues(new Uint8Array(9)))}`, keys: { p256dh: b64u.enc(raw), auth: b64u.enc(crypto.getRandomValues(new Uint8Array(16))) } };
}
const msg = (pid) => [{ pid, title: 'Ha fame', body: 'Provino ha fame.', tag: 'fame' }];

test('nido di prova: niente notifiche (resterebbero dopo "Torna al nido vero"); il nido vero le manda', async () => {
  const sub = await validSub();
  const calls = [];
  const fetch = async (url) => { calls.push(url); return { status: 201 }; };

  const { room, creds } = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' }, false, true);
  const push = await handleRoom(room, 'push', creds, { subscription: sub }, []);
  assert.equal(push.status, 400, 'non 403/404: il telefono li prenderebbe per "nido perso"');
  assert.equal(push.body.error, PROVA_PUSH);
  assert.deepEqual(room.data.subs, {}, 'l\'abbonamento non resta nel nido di prova');
  const tp = await handleRoom(room, 'test-push', creds, {}, []);
  assert.equal(tp.status, 400);
  assert.equal(tp.body.error, PROVA_PUSH);
  // anche un abbonamento salvato prima di questa regola non riceve niente
  room.data.subs[creds.pid] = [{ endpoint: sub.endpoint, keys: sub.keys, at: Date.now() }];
  assert.equal(await room.deliver(msg(creds.pid), { fetch }), 0);
  assert.deepEqual(calls, []);

  const vero = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' });
  assert.equal((await handleRoom(vero.room, 'push', vero.creds, { subscription: sub }, [])).status, 200);
  assert.equal(vero.room.data.subs[vero.creds.pid].length, 1);
  assert.equal(await vero.room.deliver(msg(vero.creds.pid), { fetch }), 1);
  assert.deepEqual(calls, [sub.endpoint]);
});

test('nido di prova: da soli l\'uovo si schiude, e "Fallo crescere" mostra tutte le età fino alla proposta', async () => {
  const { room, creds } = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' }, false, true);
  const grow = async () => (await handleRoom(room, 'dev', creds, { grow: true }, [])).body.say;
  assert.match(await grow(), /cucciolo/);
  assert.match(await grow(), /adolescente/);
  assert.match(await grow(), /adulto/);
  assert.ok(room.state.pet.form);
  assert.match(await grow(), /uscire/);
  assert.equal((await handleRoom(room, 'act', creds, { type: 'life.answer', args: { yes: true } }, [])).body.result.ok, true);
  assert.match(await grow(), /fuori/);
  await handleRoom(room, 'dev', creds, { jumpHours: 5 }, []);
  assert.match(await grow(), /conosciuto/);
  assert.match(await grow(), /sposare/);
  assert.equal((await handleRoom(room, 'act', creds, { type: 'life.bless', args: { yes: true } }, [])).body.result.step, 'wedding');
  assert.equal(room.state.phase, 'egg');
  for (let i = 0; i < 12; i++) await handleRoom(room, 'act', creds, { type: 'warm', args: { ms: 3000 } }, []);
  assert.equal(room.state.egg.ready, true, 'il secondo uovo si schiude anche da soli');
  // nel nido vero no: servono tutti e due, e niente salti d'età
  const vero = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' }, true);
  for (let i = 0; i < 12; i++) await handleRoom(vero.room, 'act', vero.creds, { type: 'warm', args: { ms: 3000 } }, []);
  assert.equal(vero.room.state.egg.ready, false);
  assert.equal((await handleRoom(vero.room, 'dev', vero.creds, { grow: true }, [])).status, 400);
});
