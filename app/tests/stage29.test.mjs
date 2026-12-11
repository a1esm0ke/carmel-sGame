// Tappa 29 (i piccoli problemi rimasti dal giro di sistema): azioni una volta sola con la rete ballerina, lo stato una
// volta sola a chi agisce, il controllo leggero "pulse", i nidi abbandonati, il limite dei nidi nuovi, il service worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import {
  Room, handleRoom, liveFor, abandoned, ABANDON, RID_MS, RID_KEEP, validRid, GATE, gateCheck, newBook, gateDay,
} from '../server/core.js';
import { NestDO, GateDO } from '../server/worker.js';
import { appFiles, stamp, apply, ROOT } from '../tools/stamp.mjs';

const RID = 'rid0000000000001';
const act = (room, creds, type, args, extra = {}) =>
  handleRoom(room, 'act', { pid: creds.pid, token: creds.token }, { type, args, ...extra }, []);

// ---------- azioni una volta sola ----------
test('lo stesso rid non rifà l\'azione: un bigliettino, una compera, anche se la risposta si era persa', async () => {
  const { room, creds } = await Room.create('RIDRID', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const s = room.state;
  const first = await act(room, creds, 'note', { text: 'ciao' }, { rid: RID });
  assert.equal(first.status, 200);
  assert.equal(first.body.event.type, 'note', 'l\'evento torna anche a chi ha agito');
  assert.ok(first.event, 'e va alla diretta degli altri');
  const again = await act(room, creds, 'note', { text: 'ciao' }, { rid: RID });
  assert.equal(again.status, 200);
  assert.equal(again.body.again, true);
  assert.equal(again.event, undefined, 'una ripetizione non si rimanda all\'altro telefono');
  assert.deepEqual(again.body.result, first.body.result, 'il risultato di allora');
  assert.equal(again.body.event.type, 'note');
  assert.equal(s.notes.length, 1, 'un bigliettino solo');
  // un rid nuovo è un'azione nuova; un rid non valido si ignora (l'azione si fa, come prima)
  await act(room, creds, 'note', { text: 'ciao' }, { rid: 'rid0000000000002' });
  await act(room, creds, 'note', { text: 'ciao' }, { rid: 'x' });
  assert.equal(s.notes.length, 3);
  // la compera al mercatino: le zampette scendono una volta sola
  s.coins = 500;
  const item = S.ensureMarket(s, room.now()).items.find(x => x.stock > 1);
  const before = s.coins;
  const b1 = await act(room, creds, 'buy', { food: item.food }, { rid: 'buy0000000000001' });
  assert.equal(b1.body.result.ok, true);
  await act(room, creds, 'buy', { food: item.food }, { rid: 'buy0000000000001' });
  assert.equal(s.coins, before - item.price, 'pagata una volta');
  // i rid restano nel nido, fuori dallo stato che va ai telefoni
  assert.ok(room.data.rids[creds.pid].length >= 1);
  assert.equal(JSON.stringify(first.body.state).includes(RID), false);
});

test('i rid scadono dopo RID_MS e se ne tengono al massimo RID_KEEP a testa', async () => {
  const { room, creds } = await Room.create('RIDKEP', { name: 'Ale', tz: 'Europe/Rome' }, true);
  await act(room, creds, 'note', { text: 'uno' }, { rid: RID });
  assert.ok(room.ridOf(creds.pid, RID));
  assert.equal(room.ridOf(creds.pid, RID, Date.now() + RID_MS + 1), undefined, 'dopo RID_MS si può rifare');
  for (let i = 0; i < RID_KEEP + 5; i++) await act(room, creds, 'note', { text: `n${i}` }, { rid: `many${String(i).padStart(10, '0')}` });
  assert.equal(room.data.rids[creds.pid].length, RID_KEEP);
  assert.equal(validRid('abc'), false);
  assert.equal(validRid('a'.repeat(41)), false);
  assert.equal(validRid('ok_rid-12345'), true);
  assert.equal(validRid({}), false);
});

test('entrare con lo stesso rid ritrova il posto già preso (prima: "nido al completo" e l\'altro restava fuori)', async () => {
  const { room } = await Room.create('JOINRI', { name: 'Ale', tz: 'Europe/Rome' }, true);
  const j1 = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#e8457a', rid: RID }, []);
  assert.equal(j1.status, 200);
  assert.ok(j1.event, 'la prima volta l\'altro telefono lo sa');
  const j2 = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#e8457a', rid: RID }, []);
  assert.equal(j2.status, 200, 'non "al completo"');
  assert.equal(j2.body.pid, j1.body.pid);
  assert.equal(j2.body.token, j1.body.token);
  assert.ok(j2.body.rkey && j2.body.rkey !== j1.body.rkey, 'una chiave di recupero nuova (quella di prima non l\'ha vista nessuno)');
  assert.equal(j2.event, undefined, 'niente secondo "ora fa parte del nido"');
  assert.equal(Object.keys(room.state.players).length, 2);
  const j3 = await handleRoom(room, 'join', {}, { name: 'Ciro', color: '#5fb84a', rid: 'other00000000001' }, []);
  assert.equal(j3.status, 409, 'un terzo vero resta fuori');
  assert.equal(JSON.stringify(j1.body.state).includes(RID), false, 'i rid non vanno nello stato');
});

// ---------- lo stato una volta sola a chi agisce ----------
test('liveFor: a chi ha agito la diretta non rimanda la sua azione; il resto sì', () => {
  const view = { state: { t: 1 }, serverNow: 1, presence: [] };
  const A = { type: 'note', by: 'a' }, B = { type: 'feed', by: 'b' }, P = { type: 'presence' };
  const only = liveFor(view, [{ ev: A, sid: 'sidA00000001' }]);
  assert.equal(only('sidA00000001'), null, 'niente di nuovo per chi ha agito');
  assert.match(only('sidB00000001'), /"note"/);
  assert.match(only(null), /"note"/);
  const mix = liveFor(view, [{ ev: A, sid: 'sidA00000001' }, { ev: B, sid: null }, { ev: P, sid: null }]);
  const forA = JSON.parse(mix('sidA00000001').slice(6));
  assert.deepEqual((forA.events || [forA.event]).map(e => e.type), ['feed', 'presence'], 'gli eventi degli altri sì, il suo no');
  const forB = JSON.parse(mix('sidB00000001').slice(6));
  assert.deepEqual(forB.events.map(e => e.type), ['note', 'feed', 'presence']);
});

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
async function twoPhones(code) {
  const { room, creds: a } = await Room.create(code, { name: 'Ale', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#e8457a' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await new Promise(r => setTimeout(r, 0));
  nest.room = room;
  return { nest, room, a, b, ...f };
}
// Legge una diretta in sottofondo: i pezzi arrivati finiscono in out.
function tap(res) {
  const out = [];
  const reader = res.body.getReader();
  (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; out.push(new TextDecoder().decode(value)); } } catch { /* chiusa */ } })();
  return out;
}
const live = (nest, c, sid) => nest.fetch(new Request(`https://nest/events?pid=${c.pid}&token=${c.token}&sid=${sid}`));
const post = (nest, c, op, body) => nest.fetch(new Request(`https://nest/${op}`, {
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-Nido-Pid': c.pid, 'X-Nido-Token': c.token },
}));
const pause = (ms) => new Promise(r => setTimeout(r, ms));

test('Worker: chi agisce ha stato ed evento nella risposta, la sua diretta non li riceve di nuovo; l\'altro sì', async () => {
  const { nest, a, b, settle } = await twoPhones('LIVEAB');
  const outA = tap(await live(nest, a, 'sidAle000001'));
  const outB = tap(await live(nest, b, 'sidBea000001'));
  await settle();
  await pause(400); // i saluti d'apertura
  const nA = outA.length, nB = outB.length;
  const r = await post(nest, a, 'act', { type: 'note', args: { text: 'ciao' }, rid: 'note000000000001', sid: 'sidAle000001' });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.event.type, 'note');
  assert.ok(j.state && typeof j.rev === 'number');
  await settle();
  await pause(400);
  assert.equal(outA.length, nA, 'la diretta di chi ha agito non riceve il suo stesso stato (~35 KB in meno)');
  assert.ok(outB.slice(nB).join('').includes('"note"'), 'l\'altro telefono riceve la novità');
  for (const c of [...nest.clients]) nest.drop(c);
  await settle();
});

test('pulse: chi c\'è e rev, senza stato; rev sale a ogni novità; senza chiave niente', async () => {
  const { nest, a, b, settle } = await twoPhones('PULSEE');
  const p0 = await (await nest.fetch(new Request(`https://nest/pulse?pid=${a.pid}&token=${a.token}`))).json();
  assert.deepEqual(p0.presence, []);
  assert.equal(p0.state, undefined, 'niente stato: il controllo è leggerissimo');
  await post(nest, b, 'act', { type: 'note', args: { text: 'ehi' } });
  await settle();
  const p1 = await (await nest.fetch(new Request(`https://nest/pulse?pid=${a.pid}&token=${a.token}`))).json();
  assert.ok(p1.rev > p0.rev, 'è cambiato qualcosa');
  const bad = await nest.fetch(new Request(`https://nest/pulse?pid=${a.pid}&token=sbagliata`));
  assert.equal(bad.status, 403);
  tap(await live(nest, b, 'sidBea000002'));
  await settle();
  const p2 = await (await nest.fetch(new Request(`https://nest/pulse?pid=${a.pid}&token=${a.token}`))).json();
  assert.deepEqual(p2.presence, [b.pid], 'chi ha la diretta aperta');
  for (const c of [...nest.clients]) nest.drop(c);
  await settle();
});

// ---------- nidi abbandonati ----------
test('nidi abbandonati: dopo una settimana (uovo) o un mese (cucciolo) senza nessuno, niente più sveglie', async () => {
  const st = (phase, seenAgo) => ({ phase, players: { a: { lastSeen: 1e12 - seenAgo, joinedAt: 0 } } });
  assert.equal(abandoned(st('egg', 6 * S.DAY), 1e12), false);
  assert.equal(abandoned(st('egg', ABANDON.egg + S.HOUR), 1e12), true);
  assert.equal(abandoned(st('pet', 20 * S.DAY), 1e12), false);
  assert.equal(abandoned(st('pet', ABANDON.pet + S.HOUR), 1e12), true);
  assert.equal(abandoned(st('dead', ABANDON.egg + S.HOUR), 1e12), true);
  assert.equal(abandoned({ phase: 'egg', players: {} }, 1e12), false);

  const { room } = await Room.create('ABBAND', { name: 'Ale', tz: 'Europe/Rome' }, true);
  assert.notEqual(room.alerts([]).nextReal, null, 'un nido nuovo si sveglia');
  room.data.devOffset = ABANDON.egg + S.DAY;
  assert.equal(room.alerts([]).nextReal, null, 'abbandonato: nessuna sveglia');
  assert.notEqual(room.alerts(['qualcuno']).nextReal, null, 'con qualcuno collegato sì');

  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await pause(0);
  nest.room = room;
  await nest.runAlerts();
  assert.equal(nest.alertAt, null);
  assert.equal(f.log.alarms.length, 0, 'nessuna sveglia in programma: il Durable Object non costa più niente');
  // qualcuno lo riapre: la visita aggiorna lastSeen e le sveglie ripartono
  room.visit(Object.keys(room.state.players)[0]);
  await nest.runAlerts();
  assert.ok(Number.isFinite(nest.alertAt));
  assert.equal(f.log.alarms.length, 1);
});

// ---------- nidi nuovi: il limite ----------
test('nidi nuovi: al massimo GATE.perIp dalla stessa rete e GATE.total in tutto, ogni giorno', async () => {
  const book = newBook('2026-12-04');
  for (let i = 0; i < GATE.perIp; i++) assert.equal(gateCheck(book, 'rete1').ok, true);
  const no = gateCheck(book, 'rete1');
  assert.equal(no.ok, false);
  assert.match(no.error, /riprova domani/);
  assert.equal(gateCheck(book, 'rete2').ok, true, 'un\'altra rete sì');
  const full = newBook('2026-12-04');
  for (let i = 0; i < GATE.total; i++) gateCheck(full, `r${i}`);
  assert.equal(gateCheck(full, 'nuova').ok, false, 'il tetto del giorno vale per tutti');
  assert.equal(gateDay(Date.UTC(2026, 11, 4, 23, 59)), '2026-12-04');

  // il portinaio vero (GateDO): conta per rete, salva solo un'impronta con il sale del giorno, mai l'indirizzo
  const f = fakeCtx();
  const gate = new GateDO(f.ctx);
  const ask = (ip) => gate.fetch(new Request('https://gate/check', { method: 'POST', body: JSON.stringify({ ip }) }));
  for (let i = 0; i < GATE.perIp; i++) assert.equal((await ask('203.0.113.7')).status, 200);
  const r = await ask('203.0.113.7');
  assert.equal(r.status, 429);
  assert.match((await r.json()).error, /riprova domani/);
  assert.equal((await ask('198.51.100.2')).status, 200);
  assert.equal(JSON.stringify(f.store.get('book')).includes('203.0.113.7'), false, 'l\'indirizzo non si salva');
});

// ---------- service worker: l'app dalla copia salvata, aggiornata tutta insieme ----------
test('stamp: l\'elenco del service worker ha tutti i moduli che l\'app importa, e la versione segue il contenuto', () => {
  const files = appFiles();
  assert.ok(files.includes('index.html') && files.includes('css/style.css') && files.includes('manifest.webmanifest'));
  assert.equal(files.some(f => f.endsWith('.md')), false, 'le note .md restano fuori');
  // tutti i .js sotto js/
  const all = [];
  const walk = (d) => { for (const n of readdirSync(join(ROOT, d))) { const p = `${d}/${n}`; if (statSync(join(ROOT, p)).isDirectory()) walk(p); else if (n.endsWith('.js')) all.push(p); } };
  walk('js');
  for (const f of all) assert.ok(files.includes(f), `manca ${f}`);
  // e il grafo degli import a partire da js/app.js
  const seen = new Set();
  const visit = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    // senza le righe di commento (es. "// import beagle from './beagle.js'" in un esempio)
    const src = readFileSync(join(ROOT, f), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      const rel = m[1] || m[2] || m[3];
      const parts = f.split('/').slice(0, -1);
      for (const p of rel.split('/')) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); }
      visit(parts.join('/'));
    }
  };
  visit('js/app.js');
  for (const f of seen) assert.ok(files.includes(f), `l'app importa ${f}, ma non è nell'elenco`);
  const st = stamp();
  assert.equal(st.files[0], './');
  assert.equal(st.files.includes('index.html'), false, 'la pagina come "./" (su Cloudflare index.html rimanda lì)');
  assert.deepEqual(stamp(), st, 'stessi file, stessa versione');
  assert.match(st.cache, /^nido-[0-9a-f]{12}$/);
  const swText = '// prima\n// <stamp> vecchio\nconst CACHE = \'x\';\n// </stamp>\n// dopo\n';
  const out = apply(swText, { cache: 'nido-abc', files: ['./', 'js/app.js'] });
  assert.match(out, /const CACHE = 'nido-abc';/);
  assert.match(out, /^\/\/ prima/);
  assert.match(out, /\/\/ dopo\n$/);
  assert.throws(() => apply('niente segni', st));
});

test('sw.js: i segni per stamp, la copia salvata sul sito vero e la rete prima sul PC', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /\/\/ <stamp>[\s\S]*const CACHE = '[^']+';[\s\S]*const FILES = \[[\s\S]*\/\/ <\/stamp>/);
  assert.match(sw, /const DEV = \['localhost', '127\.0\.0\.1'/);
  assert.match(sw, /fromCache/);
  assert.match(sw, /cache: 'reload'/, 'la versione nuova si scarica dalla rete, non dalla cache http');
  const toml = readFileSync(join(ROOT, 'wrangler.toml'), 'utf8');
  assert.match(toml, /\[build\]\s*\ncommand = "node tools\/stamp\.mjs"/, 'prima di ogni pubblicazione si aggiorna l\'elenco');
  assert.match(toml, /class_name = "GateDO"/);
  assert.match(toml, /new_sqlite_classes = \["GateDO"\]/);
});
