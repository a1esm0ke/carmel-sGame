// L'archivio: lo stato che viaggia è leggero, le raccolte pesanti arrivano a richiesta, e la simulazione
// sul telefono (S.advance) dà gli stessi risultati con lo stato leggero e con quello intero.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import { slimState, revOf, ARCHIVE_KEYS, LOG_INLINE } from '../js/archive.js';
import { handleRoom, Coalescer, sseMessage, lightPatch } from '../server/core.js';
import { buildBigState } from '../tools/bigstate.mjs';
import worker, { NestDO } from '../server/worker.js';

const big = buildBigState({ days: 45, seed: 5 });

test('un nido di settimane: lo stato che viaggia pesa molto meno, quello vero non si tocca', async () => {
  const { room } = await big;
  const before = JSON.stringify(room.state);
  const slim = slimState(room.state, room.now());
  assert.equal(JSON.stringify(room.state), before, 'slimState non modifica lo stato');
  const full = JSON.stringify(room.state).length, light = JSON.stringify(slim).length;
  assert.ok(light < full * 0.5, `leggero ${light} contro ${full}`);
  for (const k of ['log', 'photos', 'past']) assert.ok(slim.archived[k], `${k} archiviato`);
  assert.equal(slim.archived.past.n, room.state.duo.past.length);
  assert.equal(slim.duo.past.length, 0);
  assert.equal(slim.photos.list.length, 0);
  assert.ok(slim.log.length >= LOG_INLINE && slim.log.length < room.state.log.length);
  assert.deepEqual(slim.log, room.state.log.slice(-slim.log.length), 'del diario restano le righe più recenti');
  // restano tutti i regali da scartare
  const pending = room.state.duo.gifts.filter(g => !g.opened).length;
  assert.equal(slim.duo.gifts.filter(g => !g.opened).length, pending);
  // le risposte del server sono leggere
  const v = room.view([]);
  assert.ok(v.state.archived);
});

test('l\'archivio si chiede con il proprio accesso e combacia con il segnaposto', async () => {
  const { room, a } = await big;
  const v = room.view([]);
  for (const key of Object.keys(v.state.archived)) {
    const r = await handleRoom(room, 'archive', a, { key }, []);
    assert.equal(r.status, 200);
    assert.equal(r.body.rev, v.state.archived[key].rev, key);
    assert.equal(r.body.n, r.body.data.length);
    assert.equal(r.body.rev, revOf(r.body.data));
  }
  assert.equal((await handleRoom(room, 'archive', { pid: a.pid, token: 'x' }, { key: 'photos' }, [])).status, 403);
  assert.equal((await handleRoom(room, 'archive', a, { key: 'segreti' }, [])).status, 404);
  assert.deepEqual(ARCHIVE_KEYS.sort(), ['gifts', 'log', 'past', 'photos']);
});

test('una foto nuova cambia il rev; senza cambiamenti il rev resta', async () => {
  const { room, a } = await big;
  const r1 = room.view([]).state.archived.photos.rev;
  assert.equal(room.view([]).state.archived.photos.rev, r1);
  const ph = room.state.photos.list.at(-1);
  await handleRoom(room, 'act', a, { type: 'photos.caption', args: { id: ph.id, caption: 'Didascalia nuova' } }, []);
  assert.notEqual(room.view([]).state.archived.photos.rev, r1);
});

test('la simulazione sul telefono non dipende dall\'archivio', async () => {
  const { room } = await big;
  const t0 = room.now();
  for (const [hours, at] of [[30, 0], [12, 6 * S.HOUR], [48, 13 * S.HOUR]]) {
    const full = structuredClone(room.state);
    S.advance(full, t0 + at);
    const slim = JSON.parse(JSON.stringify(slimState(full, t0 + at)));
    const t1 = t0 + at + hours * S.HOUR;
    S.advance(full, t1);
    S.advance(slim, t1);
    const strip = (s) => {
      const c = structuredClone(s);
      delete c.archived; delete c.log; delete c.photos;
      if (c.duo) { delete c.duo.past; delete c.duo.gifts; }
      return c;
    };
    assert.deepEqual(strip(slim), strip(full), `stesso stato dopo ${hours} ore`);
    assert.deepEqual(slim.log, full.log.slice(-slim.log.length), 'stesse righe nuove nel diario');
    assert.deepEqual(slim.duo.past, full.duo.past.slice(full.duo.past.length - slim.duo.past.length), 'stessi ricordi nuovi');
  }
});

test('del diario resta tutto quello che leggono i tick: ultime 24 ore e dopo il trucco', () => {
  const t = Date.UTC(2026, 5, 1, 12);
  const s = { log: [], beauty: { look: { at: t - 3 * S.DAY } } };
  for (let i = 0; i < 400; i++) s.log.push({ at: t - 4 * S.DAY + i * 15 * S.MIN, text: 'x', kind: 'info' });
  const slim = slimState(s, t);
  assert.ok(slim.log[0].at <= t - 3 * S.DAY + 15 * S.MIN && slim.log.length > LOG_INLINE);
  s.beauty.look = null;
  assert.equal(slimState(s, t).log.length, Math.max(LOG_INLINE, s.log.filter(e => e.at >= t - S.DAY).length));
  const small = { log: s.log.slice(-10) };
  assert.equal(slimState(small, t).archived, undefined, 'niente segnaposto se è già tutto lì');
});

test('i moduli con raccolte archiviate non usano la patch leggera', () => {
  const room = { state: { duo: { past: [] } } };
  assert.equal(lightPatch(room, { type: 'duo.answer', result: {} }), null);
});

test('le dirette in raffica partono insieme, al massimo ogni 250 ms', async () => {
  const sent = [];
  const c = new Coalescer(ev => sent.push(ev.map(e => e.type)), 60);
  c.push({ type: 'a' });
  c.push({ type: 'b' }); c.push({ type: 'c' }); c.push(null); c.push({ type: 'd' });
  assert.deepEqual(sent, [['a']], 'il primo parte subito');
  await new Promise(r => setTimeout(r, 90));
  assert.deepEqual(sent, [['a'], ['b', 'c', 'd']]);
  const msg = sseMessage({ state: {} }, [{ type: 'b' }, { type: 'c' }]);
  const j = JSON.parse(msg.slice(6));
  assert.equal(j.event.type, 'c', 'event = l\'ultimo, per l\'app vecchia');
  assert.deepEqual(j.events.map(e => e.type), ['b', 'c']);
  assert.ok(!('events' in JSON.parse(sseMessage({}, [{ type: 'x' }]).slice(6))));
});

test('Worker: l\'archivio con GET ?key= e una raffica che arriva come un messaggio solo', async () => {
  const objects = new Map();
  const env = {
    NIDO_DEV: '1', ASSETS: { fetch: async () => new Response('asset') },
    NEST: {
      idFromName: (n) => n,
      get(id) {
        if (!objects.has(id)) {
          const store = new Map();
          objects.set(id, new NestDO({ storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {} }, blockConcurrencyWhile: async fn => fn(), waitUntil: () => {} }, env));
        }
        const obj = objects.get(id);
        return { fetch: (url, init) => obj.fetch(url instanceof Request ? url : new Request(url, init)) };
      },
    },
  };
  const hdr = (c) => ({ 'Content-Type': 'application/json', 'X-Nido-Pid': c.pid, 'X-Nido-Token': c.token });
  const a = await (await worker.fetch(new Request('https://x/api/nests', { method: 'POST', body: JSON.stringify({ name: 'Ale' }) }), env)).json();
  const arch = await worker.fetch(new Request(`https://x/api/nests/${a.code}/archive?key=log`, { headers: hdr(a) }), env);
  assert.equal(arch.status, 200);
  const aj = await arch.json();
  assert.equal(aj.key, 'log');
  assert.ok(Array.isArray(aj.data));
  assert.equal((await worker.fetch(new Request(`https://x/api/nests/${a.code}/archive?key=log`), env)).status, 403);

  const ev = await worker.fetch(new Request(`https://x/api/nests/${a.code}/events?pid=${a.pid}&token=${a.token}`), env);
  const reader = ev.body.getReader();
  await reader.read(); // il saluto, subito
  for (let i = 0; i < 4; i++) {
    await worker.fetch(new Request(`https://x/api/nests/${a.code}/act`, { method: 'POST', body: JSON.stringify({ type: 'warm', args: { ms: 500 } }), headers: hdr(a) }), env);
  }
  let text = '';
  while (!/"type":"warm"/.test(text)) text += new TextDecoder().decode((await reader.read()).value);
  const msgs = text.split('\n\n').filter(x => x.startsWith('data: ')).map(x => JSON.parse(x.slice(6)));
  const warm = msgs.find(m => m.event && m.event.type === 'warm');
  assert.equal(warm.events.filter(e => e.type === 'warm').length, 4, 'quattro eventi in un messaggio');
  reader.cancel();
});
