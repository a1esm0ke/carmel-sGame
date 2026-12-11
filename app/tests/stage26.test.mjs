// Tappa 26 (giro di sistema): diretta che si chiude e riapre spesso (Cloudflare), "visto l'ultima volta",
// sveglia del Durable Object, controlli sugli ingressi.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import { Room } from '../server/core.js';
import { NestDO } from '../server/worker.js';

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
async function doWithRoom() {
  const { room, creds } = await Room.create('QWERTY', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await new Promise(r => setTimeout(r, 0)); // il costruttore carica dallo storage (vuoto)
  nest.room = room;
  return { nest, room, creds, ...f };
}
const events = (nest, creds) => nest.fetch(new Request(`https://nest/events?pid=${creds.pid}&token=${creds.token}`));

// ---------- "visto l'ultima volta" ----------
// La diretta ora si chiude quando l'app è nascosta o ferma e si riapre al primo tocco. lastSeen era l'ora dell'ultima
// apertura della diretta: dopo mezz'ora di gioco e un attimo di pausa, la riapertura sembrava un ritorno dopo mezz'ora
// ("Mentre eri via" con cose già viste, "Ciao!" del cucciolo, e all'altro "ha aperto Nido").
test('lastSeen: chi chiude la diretta è visto fino a lì, la riapertura subito dopo non è un ritorno', async () => {
  const { room, creds } = await Room.create('ASDFGH', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const a = creds.pid;
  room.visit(a);                         // apre la diretta
  room.data.devOffset += 30 * S.MIN;     // mezz'ora di gioco
  room.seen(a);                          // la diretta si chiude
  room.data.devOffset += 3 * S.MIN;
  const hello = room.visit(a);           // la riapre
  assert.ok(hello.at - hello.prevSeen <= 3 * S.MIN + 1000, `assenza vista: ${(hello.at - hello.prevSeen) / S.MIN} minuti`);
  // e un ritorno vero resta un ritorno
  room.seen(a);
  room.data.devOffset += 5 * S.HOUR;
  const back = room.visit(a);
  assert.ok(back.at - back.prevSeen >= 5 * S.HOUR - 1000);
  // un pid che non c'è non rompe niente
  assert.doesNotThrow(() => room.seen('nessuno'));
});

test('Worker: quando l\'ultimo telefono si stacca, lastSeen si salva e il ping si ferma (il nido può dormire)', async () => {
  const { nest, room, creds, store, settle } = await doWithRoom();
  const res = await events(nest, creds);
  assert.equal(res.status, 200);
  await settle();
  assert.equal(nest.clients.size, 1);
  assert.ok(nest.ping, 'ping attivo con un telefono collegato');
  room.data.devOffset += 20 * S.MIN;
  const [client] = nest.clients;
  nest.drop(client);
  await settle();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(nest.ping, null, 'nessun setInterval rimasto: il Durable Object può andare in letargo');
  const saved = store.get('data');
  assert.ok(saved, 'salvato');
  assert.ok(Math.abs(saved.state.players[creds.pid].lastSeen - room.now()) < 2000, 'lastSeen = adesso, anche nello storage');
});

test('Worker: una diretta più vecchia di LIVE_MAX_MS si chiude con "reconnect" (rete di sicurezza per i telefoni sospesi)', async () => {
  const { LIVE_MAX_MS } = await import('../server/core.js');
  const { nest, creds, settle } = await doWithRoom();
  const res = await events(nest, creds);
  const reader = res.body.getReader();
  await settle();
  const [client] = nest.clients;
  nest.pingTick(client.since + LIVE_MAX_MS - 1000); // non ancora: solo il ping
  assert.equal(nest.clients.size, 1);
  nest.pingTick(client.since + LIVE_MAX_MS);
  assert.equal(nest.clients.size, 0, 'staccato');
  assert.equal(nest.ping, null, 'ping fermo');
  let text = '';
  for (let i = 0; i < 10; i++) {
    const { value, done } = await reader.read();
    if (done) break;
    text += new TextDecoder().decode(value);
  }
  assert.match(text, /"reconnect":true/, 'il telefono in uso sa che deve riaprirla');
  await settle();
});

test('Worker: "kicked" passa dalla stessa chiusura (presenza, lastSeen, ping)', async () => {
  const { nest, creds, settle } = await doWithRoom();
  const res = await events(nest, creds);
  const reader = res.body.getReader();
  await settle();
  nest.kick(creds.pid);
  assert.equal(nest.clients.size, 0);
  assert.equal(nest.ping, null);
  let text = '';
  for (let i = 0; i < 10; i++) {
    const { value, done } = await reader.read();
    if (done) break;
    text += new TextDecoder().decode(value);
  }
  assert.match(text, /"kicked":true/);
  await settle();
});

// ---------- ingressi ----------
test('turni fissi: un pid che non è un giocatore (anche "__proto__") non rompe gli avvisi', async () => {
  const D = await import('../js/duty.js');
  const { handleRoom } = await import('../server/core.js');
  const { room, creds } = await Room.create('ZXCASD', { name: 'Ale', tz: 'Europe/Rome' }, true);
  for (const bad of ['__proto__', 'constructor', 'toString', 'nessuno', 42, { x: 1 }]) {
    const r = await handleRoom(room, 'act', creds, { type: 'schedule', args: { schedule: { day: bad, night: bad } } }, []);
    assert.equal(r.status, 200);
    assert.equal(room.state.duty.schedule.day, null, `day: ${String(bad)}`);
    assert.equal(D.onDuty(room.state, room.now()), creds.pid);
    assert.doesNotThrow(() => room.alerts([]));
  }
  // un salvataggio già rovinato (prima della correzione) si legge lo stesso
  room.state.duty = { schedule: { day: '__proto__', night: 'constructor' }, override: { pid: 'toString', until: room.now() + S.HOUR }, holder: 'valueOf' };
  assert.equal(D.onDuty(room.state, room.now()), creds.pid);
  assert.doesNotThrow(() => room.alerts([]));
});

test('Worker: corpi strani o enormi non arrivano al nido (413) e non fanno 500', async () => {
  const worker = (await import('../server/worker.js')).default;
  const objects = new Map();
  const env = {
    NIDO_DEV: '1', ASSETS: { fetch: async () => new Response('asset') },
    NEST: {
      idFromName: (name) => name,
      get(id) {
        if (!objects.has(id)) objects.set(id, new NestDO(fakeCtx().ctx, env));
        const obj = objects.get(id);
        return { fetch: (url, init) => obj.fetch(url instanceof Request ? url : new Request(url, init)) };
      },
    },
  };
  const post = (path, raw, auth) => worker.fetch(new Request('https://x' + path, {
    method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', ...(auth ? { 'X-Nido-Pid': auth.pid, 'X-Nido-Token': auth.token } : {}) },
  }), env);
  // "null" come corpo: si crea il nido lo stesso (nome di base), niente eccezioni
  const r0 = await post('/api/nests', 'null');
  assert.equal(r0.status, 200);
  const a = await r0.json();
  assert.ok(a.token);
  for (const raw of ['[1,2]', '"ciao"', '5', '{"type":', 'null']) {
    const r = await post(`/api/nests/${a.code}/act`, raw, a);
    assert.ok(r.status < 500, `${raw}: ${r.status}`);
  }
  const big = JSON.stringify({ type: 'note', args: { text: 'x'.repeat(200 * 1024) } });
  const r1 = await post(`/api/nests/${a.code}/act`, big, a);
  assert.equal(r1.status, 413);
  const r2 = await post('/api/nests', big);
  assert.equal(r2.status, 413);
  // una richiesta normale passa ancora
  const r3 = await post(`/api/nests/${a.code}/act`, JSON.stringify({ type: 'warm', args: { ms: 1000 } }), a);
  assert.equal(r3.status, 200);
});

test('azioni e archivi: i nomi di Object.prototype non sono azioni ("constructor" rimandava lo stato intero)', async () => {
  const { handleRoom } = await import('../server/core.js');
  const { room, creds } = await Room.create('POIUYT', { name: 'Ale', tz: 'Europe/Rome' }, true);
  for (const type of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', '__defineGetter__']) {
    const r = await handleRoom(room, 'act', creds, { type, args: {} }, []);
    assert.equal(r.status, 400, type);
    assert.equal(r.event, undefined, `${type}: nessun evento`);
  }
  for (const key of ['__proto__', 'constructor', 'toString']) {
    const r = await handleRoom(room, 'archive', creds, { key }, []);
    assert.equal(r.status, 404, key);
  }
});

// ---------- avvio ----------
test('index.html: ogni modulepreload punta a un file che esiste ed è davvero importato dall\'app', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('..', import.meta.url));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => path.join(root, m[1]));
  assert.ok(pre.length >= 10);
  // il grafo degli import a partire da js/app.js
  const seen = new Set(), todo = [path.join(root, 'js/app.js')];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*import\s+(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/g)) todo.push(path.resolve(path.dirname(f), m[1]));
  }
  for (const f of pre) {
    assert.ok(fs.existsSync(f), `manca ${f}`);
    assert.ok(seen.has(f), `${path.relative(root, f)} non è più importato da js/app.js: toglilo da index.html`);
  }
});

// ---------- fusi orari ----------
test('ora locale: i cambi d\'ora a metà di un\'ora UTC (Terranova, Lord Howe) non sbagliano di 30 minuti', () => {
  // Terranova: 8 marzo 2026 alle 2:00 (UTC−3:30) si passa alle 3:00 (UTC−2:30), cioè alle 5:30 UTC.
  const tz = 'America/St_Johns';
  const at = (h, m) => Date.UTC(2026, 2, 8, h, m);
  assert.equal(S.hourOf(at(5, 0), tz), 1.5);          // prima: si riempie la cache di quell'ora UTC
  assert.equal(S.hourOf(at(5, 31), tz), 3 + 1 / 60);  // dopo il cambio: 3:01, non 2:01
  assert.equal(S.dateKey(at(5, 31), tz), '2026-03-08');
  // Lord Howe: 5 aprile 2026 alle 2:00 (UTC+11) si torna all'1:30 (UTC+10:30), cioè alle 15:00 UTC del 4 aprile;
  // e il 4 ottobre 2026 alle 2:00 (UTC+10:30) si va alle 2:30 (UTC+11), cioè alle 15:30 UTC del 3 ottobre.
  const lh = 'Australia/Lord_Howe';
  const u = (mo, d, h, m) => Date.UTC(2026, mo, d, h, m);
  assert.equal(S.hourOf(u(9, 3, 15, 0), lh), 1.5);         // 1:30 (UTC+10:30)
  assert.equal(S.hourOf(u(9, 3, 15, 45), lh), 2 + 45 / 60); // 2:45 (UTC+11), dopo il salto delle 15:30 UTC
});
