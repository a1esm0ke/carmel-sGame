// Revisione di sicurezza e robustezza (dicembre 2026): i segreti restano sul server, ogni operazione vuole pid e token,
// i rid valgono solo per chi li manda, l'interfaccia mostra nomi e testi ostili come testo, il service worker non salva il
// nido vivo. I test P1–P5 riproducono i bachi trovati dalla revisione (patch in design/review-sicurezza.md, applicate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, normalize, relative, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import { Room, handleRoom, RID_MS } from '../server/core.js';
import worker, { NestDO, GateDO } from '../server/worker.js';
import { b64u } from '../server/push.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// ---------- aiuti ----------
function fakeCtx() {
  const store = new Map();
  const pending = [];
  const ctx = {
    storage: {
      get: async k => store.get(k),
      put: async (k, v) => { store.set(k, structuredClone(v)); },
      setAlarm: async (t) => { store.set('alarm', t); },
      getAlarm: async () => store.get('alarm') ?? null,
    },
    blockConcurrencyWhile: async fn => fn(),
    waitUntil: (p) => { pending.push(p); },
  };
  return { ctx, store, settle: () => Promise.all(pending.splice(0)) };
}
// Un finto namespace di Durable Object: un oggetto per nome, come env.NEST / env.GATE su Cloudflare.
function namespace(Cls, env) {
  const objs = new Map();
  return {
    objs,
    idFromName: (n) => n,
    get(id) {
      if (!objs.has(id)) { const f = fakeCtx(); objs.set(id, { obj: new Cls(f.ctx, env), store: f.store }); }
      const o = objs.get(id).obj;
      return { fetch: (input, init) => o.fetch(input instanceof Request ? input : new Request(input, init)) };
    },
  };
}
// Legge una diretta in sottofondo.
function tap(res) {
  const out = [];
  const reader = res.body.getReader();
  (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; out.push(new TextDecoder().decode(value)); } } catch { /* chiusa */ } })();
  return out;
}
const pause = (ms) => new Promise(r => setTimeout(r, ms));
// Un abbonamento alle notifiche valido (chiave P-256 vera) di un servizio push vero.
async function validSub(tag) {
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return { endpoint: `https://web.push.apple.com/${tag}-${b64u.enc(crypto.getRandomValues(new Uint8Array(9)))}`, keys: { p256dh: b64u.enc(raw), auth: b64u.enc(crypto.getRandomValues(new Uint8Array(16))) } };
}
async function twoPlayers(code) {
  const { room, creds: a } = await Room.create(code, { name: 'Ale', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#e23d78', rid: 'joinrid000000001' }, []);
  return { room, a: { pid: a.pid, token: a.token, rkey: a.rkey }, b: { pid: j.body.pid, token: j.body.token, rkey: j.body.rkey } };
}
// Un cucciolo appena nato, sveglio e in forma, alle 10 del mattino (ora di Roma).
async function petNest(code) {
  const { room, a, b } = await twoPlayers(code);
  for (let i = 0; i < 40; i++) { room.act(a.pid, 'warm', { ms: 3000 }); room.act(b.pid, 'warm', { ms: 3000 }); }
  room.act(a.pid, 'hatch', { name: 'Gnocco' });
  const h = S.hourOf(room.now(), room.state.tz);
  room.data.devOffset += ((10 - h + 24) % 24) * S.HOUR + S.MIN;
  S.advance(room.state, room.now());
  return { room, a, b };
}
const fit = (room) => {
  Object.assign(room.state.pet, { asleep: false, lightsOff: false, sick: false, grave: false, away: null, full: 60, energy: 90, mood: 80, health: 100 });
  room.state.coins = 500;
  return room;
};
const nanIn = (v, p = 's', acc = []) => {
  if (typeof v === 'number' && !Number.isFinite(v)) acc.push(p);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) nanIn(v[k], `${p}.${k}`, acc);
  return acc;
};

// ---------- i segreti restano sul server ----------
test('segreti: token dell\'altro, chiavi di recupero, chiave VAPID privata, abbonamenti e rid non escono mai', async () => {
  const { room, a, b } = await twoPlayers('SEGRET');
  assert.equal((await handleRoom(room, 'push', a, { subscription: await validSub('ale') }, [])).status, 200);
  assert.equal((await handleRoom(room, 'push', b, { subscription: await validSub('bea') }, [])).status, 200);
  const SECRET_KEYS = ['secrets', 'subs', 'vapid', 'recovery', 'recoverFails', 'rids', 'joins'];
  const never = () => [
    room.data.vapid.privateJwk.d,
    ...Object.values(room.data.recovery),
    ...Object.values(room.data.subs).flat().flatMap(x => [x.endpoint, x.keys.p256dh, x.keys.auth]),
    'joinrid000000001', 'ridAle0000000001', 'ridBea0000000001', 'sidAle0000000001', 'sidBea0000000001',
  ];
  const check = (who, other, label, body) => {
    const txt = typeof body === 'string' ? body : JSON.stringify(body);
    assert.ok(!txt.includes(other.token), `${label}: il token dell'altro`);
    assert.ok(!txt.includes(other.rkey), `${label}: la chiave di recupero dell'altro`);
    for (const x of never()) assert.ok(!txt.includes(x), `${label}: ${String(x).slice(0, 12)}…`);
    const st = typeof body === 'object' && body && body.state;
    if (st) for (const k of SECRET_KEYS) assert.equal(st[k], undefined, `${label}: state.${k}`);
  };
  const calls = [
    ['view', {}], ['archive', { key: 'log' }], ['recovery', {}],
    ['act', { type: 'note', args: { text: 'ciao' }, rid: 'ridAle0000000001', sid: 'sidAle0000000001' }],
    ['act', { type: 'warm', args: { ms: 500 } }], ['unpush', { endpoint: 'https://web.push.apple.com/nessuno' }],
  ];
  for (const [who, other, name] of [[a, b, 'Ale'], [b, a, 'Bea']]) {
    for (const [op, body] of calls) {
      const r = await handleRoom(room, op, { pid: who.pid, token: who.token }, name === 'Bea' && body.rid ? { ...body, rid: 'ridBea0000000001', sid: 'sidBea0000000001' } : body, [a.pid, b.pid]);
      assert.equal(r.status, 200, `${name} ${op}`);
      check(who, other, `${name} ${op}`, r.body);
      if (r.event) check(who, other, `${name} ${op} (evento)`, r.event);
    }
  }
  // la ripetizione dell'ingresso (stesso rid) dà a chi la fa il suo posto, e niente dell'altro
  const again = await handleRoom(room, 'join', {}, { name: 'Bea', rid: 'joinrid000000001' }, []);
  assert.equal(again.body.pid, b.pid);
  assert.ok(!JSON.stringify(again.body).includes(a.token));

  // la diretta (Worker finto, due telefoni): niente segreti nei messaggi di nessuno
  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await pause(0);
  nest.room = room;
  const live = (c, sid) => nest.fetch(new Request(`https://nest/events?pid=${c.pid}&token=${c.token}&sid=${sid}`));
  const outA = tap(await live(a, 'sidAle0000000001'));
  const outB = tap(await live(b, 'sidBea0000000001'));
  await f.settle();
  const post = (c, op, body) => nest.fetch(new Request(`https://nest/${op}`, { method: 'POST', body: JSON.stringify(body), headers: { 'X-Nido-Pid': c.pid, 'X-Nido-Token': c.token } }));
  await post(a, 'act', { type: 'note', args: { text: 'dalla diretta' }, rid: 'ridAle0000000002', sid: 'sidAle0000000001' });
  await post(b, 'act', { type: 'warm', args: { ms: 300 }, sid: 'sidBea0000000001' });
  await f.settle();
  await pause(400);
  const pulse = await (await nest.fetch(new Request(`https://nest/pulse?pid=${a.pid}&token=${a.token}`))).json();
  assert.deepEqual(Object.keys(pulse).sort(), ['presence', 'rev'], 'il controllo leggero: solo chi c\'è e rev');
  const sseA = outA.join(''), sseB = outB.join('');
  assert.ok(sseA.length > 100 && sseB.length > 100, 'le dirette hanno ricevuto qualcosa');
  check(a, b, 'diretta di Ale', sseA);
  check(b, a, 'diretta di Bea', sseB);
  for (const txt of [sseA, sseB]) assert.ok(!txt.includes(a.token) && !txt.includes(b.token), 'nessun token nella diretta');
  for (const c of [...nest.clients]) nest.drop(c);
  await f.settle();
});

// ---------- ogni operazione vuole pid e token giusti ----------
test('accessi: senza il token giusto ogni operazione risponde 403 (anche con pid "__proto__" o "constructor")', async () => {
  const { room, a, b } = await twoPlayers('ACCESS');
  const bad = [
    {}, { pid: a.pid }, { pid: a.pid, token: 'sbagliato' }, { pid: a.pid, token: b.token }, { pid: b.pid, token: a.token },
    { pid: '__proto__', token: '[object Object]' }, { pid: 'constructor', token: String(Object) }, { pid: 'toString', token: '' },
  ];
  const ops = [['view', {}], ['archive', { key: 'log' }], ['recovery', { regenerate: true }], ['act', { type: 'note', args: { text: 'x' } }],
    ['place', { query: '' }], ['push', { subscription: {} }], ['unpush', { endpoint: 'x' }], ['test-push', {}], ['dev', { jumpHours: 1 }]];
  const notes = (room.state.notes || []).length;
  for (const auth of bad) {
    for (const [op, body] of ops) {
      const r = await handleRoom(room, op, auth, body, []);
      assert.equal(r.status, 403, `${op} con ${JSON.stringify(auth)}`);
    }
  }
  assert.equal((room.state.notes || []).length, notes, 'nessun bigliettino è passato');
  assert.equal((await handleRoom(room, 'boh', a, {}, [])).status, 404, 'operazione sconosciuta, anche con il token giusto');
  // sul Worker: anche il controllo leggero e la diretta
  const f = fakeCtx();
  const nest = new NestDO(f.ctx, { NIDO_DEV: '1' });
  await pause(0);
  nest.room = room;
  for (const op of ['pulse', 'events']) {
    for (const q of [`pid=${a.pid}&token=sbagliato`, `pid=${a.pid}`, `pid=__proto__&token=x`, '']) {
      const r = await nest.fetch(new Request(`https://nest/${op}?${q}`));
      assert.equal(r.status, 403, `${op}?${q}`);
    }
  }
  assert.equal(nest.clients.size, 0, 'nessuna diretta aperta senza token');
});

// ---------- rid: valgono solo per chi li manda, e scadono ----------
test('rid: lo stesso rid di un altro giocatore non ripete la sua azione; l\'ingresso ripetuto scade dopo RID_MS', async () => {
  const { room, a, b } = await twoPlayers('RIDRID');
  const r1 = await handleRoom(room, 'act', a, { type: 'note', args: { text: 'di Ale' }, rid: 'stesso0000000001' }, []);
  const r2 = await handleRoom(room, 'act', b, { type: 'note', args: { text: 'di Bea' }, rid: 'stesso0000000001' }, []);
  assert.equal(r1.body.again, undefined);
  assert.equal(r2.body.again, undefined, 'per Bea è un\'azione nuova');
  assert.deepEqual(room.state.notes.map(n => n.text), ['di Ale', 'di Bea']);
  // l'ingresso con il rid di prima: dopo RID_MS non ridà più il posto (e il nido è pieno)
  assert.equal(room.joinOf('joinrid000000001'), b.pid);
  assert.equal(room.joinOf('joinrid000000001', Date.now() + RID_MS + 1000), null);
  assert.equal(room.joinOf('nessuno000000001'), null);
});

// ---------- service worker ----------
test('service worker: il nido vivo (/api/) e le altre origini non passano mai dalla cache', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /if \(req\.method !== 'GET'\) return;/);
  assert.match(sw, /if \(url\.origin !== location\.origin \|\| url\.pathname\.startsWith\('\/api\/'\)\) return;/);
  // sul sito vero si risponde solo con la copia della versione in uso o con la rete, senza salvare altro
  const fromCache = sw.slice(sw.indexOf('async function fromCache'), sw.indexOf('async function fromNetwork'));
  assert.ok(fromCache.length > 50 && !/\.put\(/.test(fromCache), 'fromCache non salva risposte');
});

// ---------- i bachi nei file non toccati da questa revisione (patch in design/review-sicurezza.md) ----------
test('P1 Worker: POST /api/nests/<codice>/create da fuori non crea nidi (aggirava il limite dei nidi nuovi)', async () => {
  const env = { NIDO_DEV: '0', ASSETS: { fetch: async () => new Response('') } };
  env.NEST = namespace(NestDO, env);
  env.GATE = namespace(GateDO, env);
  const req = (path) => new Request(`https://nido.example${path}`, { method: 'POST', body: JSON.stringify({ name: 'X', tz: 'Europe/Rome' }), headers: { 'CF-Connecting-IP': '203.0.113.9' } });
  const r = await worker.fetch(req('/api/nests/QWERTY/create?code=QWERTY'), env);
  assert.equal(r.status, 404);
  assert.equal(env.NEST.objs.has('QWERTY') && !!env.NEST.objs.get('QWERTY').store.get('data'), false, 'nessun nido salvato');
  // la via giusta funziona ancora
  assert.equal((await worker.fetch(req('/api/nests'), env)).status, 200);
});

test('P2 notifiche: un abbonamento con chiavi rotte non ferma quelle degli altri e si toglie', async () => {
  const { room, a, b } = await twoPlayers('PUSHPU');
  const badPoint = new Uint8Array(65).fill(0xff); badPoint[0] = 4; // 65 byte, ma fuori dalla curva P-256
  assert.equal((await handleRoom(room, 'push', a, { subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/rotto', keys: { p256dh: b64u.enc(badPoint), auth: b64u.enc(new Uint8Array(16)) } } }, [])).status, 200);
  assert.equal((await handleRoom(room, 'push', b, { subscription: await validSub('bea') }, [])).status, 200);
  const real = globalThis.fetch;
  let sent = 0;
  globalThis.fetch = async () => { sent++; return new Response('', { status: 201 }); };
  try {
    const n = await room.deliver([{ pid: a.pid, title: 't', body: 'b', tag: 'x' }, { pid: b.pid, title: 't', body: 'b', tag: 'x' }]);
    assert.equal(n, 1, 'quella di Bea parte');
    assert.equal(sent, 1);
    assert.equal((room.data.subs[a.pid] || []).length, 0, 'l\'abbonamento rotto è tolto');
  } finally { globalThis.fetch = real; }
});

test('P3 argomenti "__proto__", "constructor", "toString"…: rifiutati, niente 500 e niente NaN nello stato', async () => {
  const { room: base, a } = await petNest('PROTOS');
  const errLog = console.error;
  console.error = () => {};
  try {
    for (const [type, key] of [['tricks.try', 'trick'], ['cook.bake', 'recipe'], ['walk.start', 'dest'], ['duo.gift', 'kind'], ['gym.start', 'kind']]) {
      for (const v of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
        const room = fit(new Room(structuredClone(base.data)));
        const r = await handleRoom(room, 'act', a, { type, args: { [key]: v, message: 'x' } }, []);
        assert.equal(r.status, 200, `${type} ${v}`);
        assert.equal(r.body.result.ok, false, `${type} ${v}: rifiutata`);
        assert.deepEqual(nanIn(room.state), [], `${type} ${v}: niente NaN`);
      }
    }
  } finally { console.error = errLog; }
});

test('P4 .assetsignore: le note .md (con l\'elenco dei segreti) non diventano file pubblici', () => {
  const rules = readFileSync(join(ROOT, '.assetsignore'), 'utf8').split('\n').map(x => x.trim());
  assert.ok(rules.includes('*.md'), 'manca *.md');
});

test('P5 node.mjs: si servono solo i file dell\'app, anche con "Server/…" o "server%5C…" su Windows', async () => {
  // la funzione files() vera, letta dal sorgente (importare node.mjs avvierebbe il server); readFile finto: non legge niente
  const src = readFileSync(join(ROOT, 'server', 'node.mjs'), 'utf8');
  const start = src.indexOf('async function files(');
  let i = src.indexOf('{', start), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  const body = src.slice(start, i + 1);
  const consts = (src.match(/^const (PRIVATE|PUBLIC_FILES)[^\n]*$/m) || [''])[0];
  const tried = [];
  const files = new Function('root', 'join', 'normalize', 'relative', 'sep', 'extname', 'readFile', 'types', `${consts}\nreturn ${body};`)(
    ROOT, join, normalize, relative, sep, extname, async (f) => { tried.push(f); return Buffer.from(''); }, {});
  for (const p of ['/Server/core.js', '/SERVER/push.js', '/server%5Ccore.js', '/Tests/stage29.test.mjs', '/tools%5Cstamp.mjs', '/Server/data/nests.json', '/server%5Cdata%5Cnests.json']) {
    tried.length = 0;
    await files({}, { writeHead: () => ({ end() {} }), end() {} }, new URL(p, 'http://x'));
    const top = tried.map(f => relative(ROOT, f).split(/[\\/]/)[0].toLowerCase());
    assert.ok(!top.some(t => ['server', 'tests', 'tools'].includes(t)), `${p} arriva a ${tried[0]}`);
  }
  for (const p of ['/', '/js/app.js', '/sw.js', '/icons/icon-192.png', '/manifest.webmanifest', '/css/style.css']) {
    tried.length = 0;
    await files({}, { writeHead: () => ({ end() {} }), end() {} }, new URL(p, 'http://x'));
    assert.equal(tried.length, 1, `${p} si serve`);
  }
});

// ---------- interfaccia: testi ostili (per ultimo: mette un DOM finto in globalThis) ----------
test('interfaccia: nomi, bigliettini, risposte, didascalie e titoli ostili escono come testo (diario, stanza, tessere)', async () => {
  const el = () => new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'style' || k === 'dataset' || k === 'classList') return new Proxy({}, { get: () => () => {}, set: () => true });
      if (k === 'querySelectorAll') return () => [];
      if (k === 'querySelector' || k === 'getElementById' || k === 'closest') return () => null;
      if (k === 'then') return undefined;
      if (k === 'hidden') return true;
      return el();
    },
    apply() { return el(); },
    set() { return true; },
  });
  globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => el(), createElementNS: () => el(), addEventListener() {}, body: el(), hidden: false };
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.requestAnimationFrame = () => 0;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const A = await import('../js/art.js');
  const D = await import('../js/duty.js');
  const HM = await import('../js/features/home.js');
  const YD = await import('../js/features/yard.js');
  const R = await import('../js/rarity.js');
  const { fullOf } = await import('../js/archive.js');
  const { UI_MODULES } = await import('../js/ui/index.js');

  const { room, a, b } = await petNest('OSTILE');
  const X = (tag) => `<img src=x onerror=alert('${tag}')>"'&`;
  fit(room);
  for (const [who, type, args] of [[a, 'note', { text: X('nota') }], [b, 'duo.answer', { text: X('risposta') }], [a, 'duo.answer', { text: X('risposta') }],
    [a, 'duo.gift', { kind: 'cioccolatino', message: X('messaggio') }], [a, 'photos.take', { expr: 'happy', x: 200, y: 470, caption: X('didascalia') }],
    [b, 'calendar.add', { kind: 'altro', title: X('titolo'), m: 3, d: 4 }]]) {
    await handleRoom(room, 'act', who, { type, args }, []);
  }
  const s = JSON.parse(JSON.stringify(room.view([]).state));
  // e quello che oggi il server pulisce (i nomi): l'interfaccia non deve contarci
  s.players[a.pid].name = X('nome');
  s.players[b.pid].name = X('nome');
  s.pet.name = X('cucciolo');
  s.place = { name: X('citta'), region: X('regione'), lat: 1, lon: 1 };
  for (const e of s.log) e.text = X('diario');
  for (const v of Object.values(s.firsts || {})) v.text = X('primavolta');
  const t = room.now();
  const ui = {
    s, me: { code: 'OSTILE', pid: a.pid, token: a.token }, presence: [a.pid, b.pid], petAge: 'cucciolo', now: () => t,
    act: async () => null, request: async () => ({}), archive: async (k) => fullOf(s, k) || [], archiveNow: (k) => fullOf(s, k) || [], archiveCount: (k) => (fullOf(s, k) || []).length,
    say() {}, setAnim() {}, react() {}, hearts() {}, sparkle() {}, star() {}, fxAdd() {}, coinFx() {}, splash() {}, sfx: new Proxy({}, { get: () => () => {} }), beep() {},
    toast() {}, toastBy() {}, player: (pid) => s.players[pid] || { name: '?', color: '#999' }, partnerId: () => b.pid,
    svgPoint: () => ({ x: 0, y: 0 }), screenPoint: () => ({ x: 0, y: 0 }), petScale: () => 1, petBase: () => 470, petBox: () => ({ x0: 0, x1: 1, y0: 0, y1: 1 }),
    view: { x: 195, tx: 195 }, G: new Proxy({}, { get: () => el() }), walkTo() {}, wake() {}, setHint() {}, setMode() {}, openSheet() {}, closeSheet() {},
    esc: A.escapeXml, A, S, D, HM, R, FLOOR: 470, rand: (x, y) => (x + y) / 2, clampN: (v, x, y) => Math.max(x, Math.min(y, v)), store: { get: () => null, set() {}, del() {} },
    openFood() {}, openNotes() {}, startFeed() {}, callName: (pid) => (s.players[pid] || {}).name, greetName: (pid) => (s.players[pid] || {}).name,
    roomKey: '', redrawRoom() {}, place: 'casa', inYard: () => false, YD, capture() {}, release() {},
  };
  const raw = [], escaped = new Set();
  const look = (where, html) => {
    if (typeof html !== 'string') return;
    if (/<img src=x onerror/.test(html)) raw.push(where);
    for (const m of html.matchAll(/&lt;img src=x onerror=alert\(&#39;([a-z]+)&#39;\)&gt;/g)) escaped.add(m[1]);
  };
  const errLog = console.error;
  console.error = () => {};
  try {
    for (const m of UI_MODULES) {
      for (const hook of ['diary', 'drawItems']) if (typeof m[hook] === 'function') { try { look(`${m.id}.${hook}`, m[hook](ui)); } catch { /* serve il DOM vero */ } }
      if (typeof m.diaryTiles === 'function') { try { for (const x of m.diaryTiles(ui) || []) look(`${m.id}.diaryTiles`, `${x.label}|${x.count}|${x.empty}`); } catch { /* idem */ } }
      for (const [k, pg] of Object.entries(m.diaryPages || {})) { try { look(`${m.id}.${k}`, pg.html(ui)); } catch { /* idem */ } }
    }
  } finally { console.error = errLog; }
  assert.deepEqual(raw, [], 'HTML crudo nell\'interfaccia');
  for (const tag of ['nome', 'cucciolo']) assert.ok(escaped.has(tag), `il controllo ha visto davvero i testi ostili (${tag})`);
});
