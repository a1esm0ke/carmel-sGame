// Prova il Worker di Cloudflare in Node, con un finto ambiente (storage in memoria).
// Non sostituisce una prova vera su Cloudflare, ma controlla instradamento e logica.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { NestDO } from '../server/worker.js';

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

test('crea, entra, agisce e riceve gli eventi attraverso il Worker', async () => {
  const env = fakeEnv();
  const a = await (await post(env, '/api/nests', { name: 'Ale', tz: 'Europe/Rome' })).json();
  assert.match(a.code, /^[A-Z2-9]{6}$/);
  const b = await (await post(env, `/api/nests/${a.code.toLowerCase()}/join`, { name: 'Bea' })).json();
  assert.ok(b.token);
  assert.equal(Object.keys(b.state.players).length, 2);

  const third = await post(env, `/api/nests/${a.code}/join`, { name: 'Terzo' });
  assert.equal(third.status, 409);

  const ev = await worker.fetch(new Request(`https://x/api/nests/${a.code}/events?pid=${b.pid}&token=${b.token}`), env);
  assert.equal(ev.headers.get('Content-Type'), 'text/event-stream');
  const reader = ev.body.getReader();
  const first = new TextDecoder().decode((await reader.read()).value);
  assert.match(first, /"type":"hello"/);

  const r = await (await post(env, `/api/nests/${a.code}/act`, { type: 'warm', args: { ms: 3000 } }, a)).json();
  assert.ok(Math.abs(r.state.egg.warmth - 12) < 0.05, `calore ${r.state.egg.warmth}`); // l'uovo si raffredda un pelo nel frattempo
  // altri messaggi (presenza, avvisi) possono arrivare prima: si legge finché arriva quello giusto
  let pushed = '';
  for (let i = 0; i < 6 && !/"type":"warm"/.test(pushed); i++) pushed = new TextDecoder().decode((await reader.read()).value);
  assert.match(pushed, /"type":"warm"/);
  reader.cancel();

  const bad = await post(env, `/api/nests/${a.code}/act`, { type: 'warm' }, { pid: a.pid, token: 'x' });
  assert.equal(bad.status, 403);
  const none = await worker.fetch(new Request('https://x/api/nests/ZZZZZZ'), env);
  assert.equal(none.status, 404);
  const page = await worker.fetch(new Request('https://x/index.html'), env);
  assert.equal(await page.text(), 'asset');
});
