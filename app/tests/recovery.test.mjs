// La chiave di recupero: rientrare nel proprio posto da un telefono nuovo (core e Worker).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, handleRoom, makeCode, makeRecoveryKey, RECOVER_LIMIT } from '../server/core.js';
import worker, { NestDO } from '../server/worker.js';

async function nest() {
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Marco', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Giulia', color: '#e23d78' }, []);
  return { room, a, b: { pid: j.body.pid, token: j.body.token, rkey: j.body.rkey } };
}

test('le chiavi: tre gruppi da quattro, alfabeto senza caratteri che si confondono', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const k = makeRecoveryKey();
    assert.match(k, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    seen.add(k);
  }
  assert.equal(seen.size, 200);
});

test('chi crea e chi entra riceve la sua chiave; sul server resta solo l\'impronta', async () => {
  const { room, a, b } = await nest();
  assert.ok(a.rkey && b.rkey && a.rkey !== b.rkey);
  const data = JSON.stringify(room.data);
  for (const k of [a.rkey, b.rkey]) {
    assert.ok(!data.includes(k) && !data.includes(k.replace(/-/g, '')), 'la chiave in chiaro non si salva');
  }
  assert.match(room.data.recovery[a.pid], /^[0-9a-f]{64}$/);
  const v = await handleRoom(room, 'view', a, {}, []);
  assert.ok(!JSON.stringify(v.body).includes(room.data.recovery[a.pid]), 'l\'impronta non va ai telefoni');
  assert.ok(!('recovery' in v.body.state));
});

test('rientrare con la chiave: stesso posto, accesso nuovo, il telefono vecchio è fuori', async () => {
  const { room, a, b } = await nest();
  room.data.subs[b.pid] = [{ endpoint: 'https://push.example/x', keys: { p256dh: 'x', auth: 'y' } }];
  const r = await handleRoom(room, 'recover', {}, { key: b.rkey.toLowerCase().replace(/-/g, ' ') }, []);
  assert.equal(r.status, 200);
  assert.equal(r.body.pid, b.pid);
  assert.equal(r.body.code, room.data.code);
  assert.notEqual(r.body.token, b.token);
  assert.equal(r.kick, b.pid, 'i collegamenti vecchi vanno chiusi');
  assert.ok(r.body.state.players[b.pid], 'arriva anche lo stato');
  assert.equal(room.state.players[b.pid].name, 'Giulia');
  assert.equal((await handleRoom(room, 'view', b, {}, [])).status, 403, 'il vecchio accesso non vale più');
  assert.equal((await handleRoom(room, 'view', { pid: b.pid, token: r.body.token }, {}, [])).status, 200);
  assert.equal((await handleRoom(room, 'view', a, {}, [])).status, 200, 'l\'altra persona non se ne accorge');
  assert.equal(room.data.subs[b.pid], undefined, 'le notifiche le riattiva il telefono nuovo');
  // la stessa chiave continua a valere
  assert.equal((await handleRoom(room, 'recover', {}, { key: b.rkey }, [])).status, 200);
});

test('troppi tentativi sbagliati: il nido si chiude per 15 minuti', async () => {
  const { room, a } = await nest();
  for (let i = 0; i < RECOVER_LIMIT.tries; i++) {
    const r = await handleRoom(room, 'recover', {}, { key: 'AAAA-BBBB-CCCC' }, []);
    assert.equal(r.status, 403);
    assert.equal(r.save, true, 'i tentativi si contano anche dopo un riavvio');
  }
  const blocked = await handleRoom(room, 'recover', {}, { key: a.rkey }, []);
  assert.equal(blocked.status, 429, 'anche la chiave giusta aspetta');
  assert.match(blocked.body.error, /Riprova tra 1[45] minuti/);
  // passati 15 minuti si può riprovare
  room.data.recoverFails = room.data.recoverFails.map(x => x - RECOVER_LIMIT.windowMs - 1);
  const ok = await handleRoom(room, 'recover', {}, { key: a.rkey }, []);
  assert.equal(ok.status, 200);
  assert.deepEqual(room.data.recoverFails, []);
  assert.equal((await handleRoom(room, 'recover', {}, {}, [])).status, 403, 'senza chiave non si entra');
});

test('nidi di prima: la chiave nasce la prima volta che si apre Opzioni; rigenera cambia chiave', async () => {
  const { room, a } = await nest();
  delete room.data.recovery; // un nido creato prima della chiave
  assert.equal((await handleRoom(room, 'recovery', { pid: a.pid, token: 'no' }, {}, [])).status, 403);
  const first = await handleRoom(room, 'recovery', a, {}, []);
  assert.equal(first.status, 200);
  assert.match(first.body.key, /^\w{4}-\w{4}-\w{4}$/);
  assert.equal(first.save, true);
  const again = await handleRoom(room, 'recovery', a, {}, []);
  assert.deepEqual(again.body, { ok: true, exists: true }, 'la chiave non si può rileggere dal server');
  const fresh = await handleRoom(room, 'recovery', a, { regenerate: true }, []);
  assert.notEqual(fresh.body.key, first.body.key);
  assert.equal((await handleRoom(room, 'recover', {}, { key: first.body.key }, [])).status, 403, 'la vecchia non vale più');
  assert.equal((await handleRoom(room, 'recover', {}, { key: fresh.body.key }, [])).status, 200);
});

// ---------- attraverso il Worker ----------
function fakeEnv() {
  const objects = new Map();
  const env = {
    NIDO_DEV: '1',
    ASSETS: { fetch: async () => new Response('asset') },
    NEST: {
      idFromName: (name) => name,
      get(id) {
        if (!objects.has(id)) {
          const store = new Map();
          const ctx = {
            storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async (at) => { store.set('alarm', at); } },
            blockConcurrencyWhile: async fn => fn(),
            waitUntil: () => {},
          };
          objects.set(id, new NestDO(ctx, env));
        }
        const obj = objects.get(id);
        return { fetch: (url, init) => obj.fetch(url instanceof Request ? url : new Request(url, init)) };
      },
    },
  };
  return env;
}
const post = (env, path, body, auth) => worker.fetch(new Request('https://x' + path, {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', ...(auth ? { 'X-Nido-Pid': auth.pid, 'X-Nido-Token': auth.token } : {}) },
}), env);

test('Worker: rientro con la chiave, e il telefono vecchio riceve "kicked"', async () => {
  const env = fakeEnv();
  const a = await (await post(env, '/api/nests', { name: 'Ale', tz: 'Europe/Rome' })).json();
  assert.match(a.rkey, /^\w{4}-\w{4}-\w{4}$/);
  const ev = await worker.fetch(new Request(`https://x/api/nests/${a.code}/events?pid=${a.pid}&token=${a.token}`), env);
  const reader = ev.body.getReader();
  await reader.read(); // il saluto

  const wrong = await post(env, `/api/nests/${a.code}/recover`, { key: 'ZZZZ-ZZZZ-ZZZZ' });
  assert.equal(wrong.status, 403);
  const r = await post(env, `/api/nests/${a.code}/recover`, { key: a.rkey });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.pid, a.pid);
  let got = '';
  for (let i = 0; i < 6 && !got.includes('kicked'); i++) {
    const x = await reader.read();
    if (x.done) break;
    got += new TextDecoder().decode(x.value);
  }
  assert.match(got, /"kicked":true/);
  assert.equal((await post(env, `/api/nests/${a.code}/act`, { type: 'warm', args: { ms: 1000 } }, a)).status, 403);
  assert.equal((await post(env, `/api/nests/${a.code}/act`, { type: 'warm', args: { ms: 1000 } }, j)).status, 200);
  // la chiave nuova da Opzioni
  const k = await (await post(env, `/api/nests/${a.code}/recovery`, { regenerate: true }, j)).json();
  assert.match(k.key, /^\w{4}-\w{4}-\w{4}$/);
});
