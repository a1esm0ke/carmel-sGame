// Review dei livelli e della sincronizzazione (4 dicembre 2026). Due telefoni giocano per settimane attraverso il server
// (Room + handleRoom, con rid e sid come js/app.js) con i livelli accesi come in un nido vero (Room.upgrade). Ogni messaggio
// passa da JSON come in rete: lo stato intero (risposta o diretta) o la patch leggera delle azioni "quiet" (lightPatch).
// La copia del telefono, avanzata con S.advance fino allo stesso istante del server, deve essere identica; niente si richiude,
// il server rifiuta esattamente quello che lockOf dice chiuso, ogni festa di sblocco una volta per telefono. Più il blackjack
// e il burraco lasciati a metà. La versione lunga (60-90 giorni, 8 nidi, fusi diversi, nidi "di prima") è nella scratchpad
// della review: rv-longrun.mjs.
// I test R1-R5 riproducono i bachi trovati nei file che questa review non poteva toccare (patch di design/review-livelli.md,
// applicate il 4 dicembre 2026): sul codice di prima falliscono.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/sim.js';
import * as LV from '../js/features/levels.js';
import { xpFor } from '../js/features/life.js';
import * as BJ from '../js/features/blackjack.js';
import * as BU from '../js/features/burraco.js';
import * as WK from '../js/features/walk.js';
import * as BT from '../js/features/beauty.js';
import * as WD from '../js/features/wardrobe.js';
import { Room, handleRoom, makeCode, lightPatch } from '../server/core.js';

const { MIN, HOUR, DAY } = S;
function lcg(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646; }
const strip = (st) => { const c = JSON.parse(JSON.stringify(st)); delete c.log; delete c.archived; delete c.photos; delete c.duo; return c; };
function finite(o, path, out) {
  if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(path); return out; }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) finite(v, `${path}.${k}`, out);
  return out;
}

// Un nido vero: creato, aggiornato come fanno node.mjs e worker.js, due giocatori, l'uovo schiuso. Il tempo lo decide la prova.
async function realNest(tz = 'Europe/Rome') {
  const { room, creds: A } = await Room.create(makeCode(), { name: 'Ale', color: '#3d7bff', tz }, true);
  room.upgrade();
  room.state.seed = 777; room.state.egg.species = 'briciola'; // sempre lo stesso cucciolo e la stessa fortuna
  const j = await handleRoom(room, 'join', {}, { name: 'Sam', color: '#e23d78' }, []);
  const B = { pid: j.body.pid, token: j.body.token };
  let T = room.now();
  const setNow = (t) => { T = Math.max(T, t); room.data.devOffset = T - Date.now(); };
  const now = () => { T = Math.max(T, room.now()); return T; };
  for (let i = 0; i < 30; i++) for (const w of [A, B]) await handleRoom(room, 'act', w, { type: 'warm', args: { ms: 3000 } }, []);
  assert.equal((await handleRoom(room, 'act', A, { type: 'hatch', args: { name: 'Gnocco' } }, [])).body.result.ok, true);
  return { room, A, B, setNow, now };
}
// Il telefono: come applyServer in js/app.js (stato intero se non è più vecchio dell'ultimo, patch sommata).
function phone() {
  return {
    s: null, stateT: 0,
    full(msg) { const j = JSON.parse(JSON.stringify(msg)); const t = j.state.t || 0; if (this.s && t < this.stateT) return; this.stateT = t; this.s = j.state; },
    patch(msg, at) { const j = JSON.parse(JSON.stringify(msg)); if (!this.s || j.serverNow < this.stateT) return; S.advance(this.s, at); Object.assign(this.s, j.patch); },
  };
}
// La festa degli sblocchi di js/ui/levels.js (ackOf + checkParty) senza DOM: gli id da festeggiare adesso su quel telefono.
function partyCheck(ph, pid, mem, nowMs) {
  const s = ph.s;
  if (!s || !LV.active(s) || s.phase !== 'pet' || !s.pet) return [];
  const since = +s.levels.since || 0;
  if (!mem.ack || mem.ack.since !== since) mem.ack = { since, base: Math.max(since, s.players[pid].joinedAt || 0, nowMs - 3 * DAY), ids: [] };
  const fresh = LV.openList(s).filter(x => x.at > since && x.at > mem.ack.base && !mem.ack.ids.includes(x.id)).map(x => x.id);
  mem.ack.ids.push(...fresh);
  return fresh;
}

test('due telefoni per tre settimane attraverso il server, con i livelli: stesso stato, niente si richiude, il server rifiuta solo quello che lockOf dice chiuso', async () => {
  const r = lcg(20261204);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const N = await realNest();
  const { room, A, B } = N;
  const both = [A, B];
  const phones = { [A.pid]: phone(), [B.pid]: phone() };
  for (const w of both) phones[w.pid].full(room.view([A.pid, B.pid]));
  const mem = { [A.pid]: {}, [B.pid]: {} }, parties = { [A.pid]: [], [B.pid]: [] };
  const open0 = {}, was = new Set();
  let refused = 0, checks = 0, patches = 0;
  const problems = [];
  const levelsOk = (where) => {
    const s = room.state;
    for (const [id, at] of Object.entries(open0)) if (s.levels.open[id] !== at) problems.push(`${where}: ${id} chiuso o spostato`);
    for (const [id, at] of Object.entries(s.levels.open)) if (!(id in open0)) open0[id] = at;
    for (const e of LV.UNLOCKS) { const u = LV.unlocked(s, e.id); if (was.has(e.id) && !u) problems.push(`${where}: ${e.id} si è richiuso`); if (u) was.add(e.id); }
    if (!(s.coins >= 0)) problems.push(`${where}: zampette ${s.coins}`);
    for (const [k, v] of Object.entries(s.pantry)) if (!(v >= 0)) problems.push(`${where}: dispensa ${k} ${v}`);
  };
  async function act(x, type, args = {}) {
    S.advance(room.state, N.now());
    const predicted = LV.guard(room.state, N.now(), type, args);
    const res = await handleRoom(room, 'act', x, { type, args, rid: `rv${Math.floor(r() * 1e12)}`, sid: `sid${x.pid}` }, both.map(y => y.pid));
    assert.equal(res.status, 200, `${type}: ${res.body && res.body.error}`);
    const result = res.body.result;
    if (!!predicted !== !!(result && result.locked)) problems.push(`${type}: lockOf ${!!predicted}, server ${JSON.stringify(result.locked)}`);
    if (result.locked) { refused++; assert.equal(result.ok, false); assert.match(result.say, /si apr/); }
    phones[x.pid].full(res.body);
    const other = both.find(y => y !== x);
    const light = res.event && lightPatch(room, res.event);
    if (light) {
      room.bump();
      phones[other.pid].patch({ patch: light, serverNow: room.now(), rev: room.rev, event: res.event }, room.now());
      for (const k of Object.keys(light)) assert.deepEqual(phones[other.pid].s[k], JSON.parse(JSON.stringify(room.state[k] === undefined ? null : room.state[k])), `patch ${type}: ${k}`);
      patches++;
    } else if (res.event) {
      room.bump();
      phones[other.pid].full(room.view(both.map(y => y.pid)));
    }
    levelsOk(type);
    return result;
  }
  // il telefono e il server allo stesso istante, dalla copia che viaggia (stato intero passato da JSON)
  function check(later, tag) {
    const view = room.view(both.map(y => y.pid));
    const ph = JSON.parse(JSON.stringify(view.state));
    S.advance(room.state, later);
    S.advance(ph, later);
    assert.deepEqual(strip(ph), strip(room.state), `telefono e server diversi (${tag})`);
    assert.deepEqual(finite(room.state, 's', []), [], `NaN (${tag})`);
    checks++;
    N.setNow(later);
    for (const w of both) phones[w.pid].full(room.view(both.map(y => y.pid)));
    levelsOk(tag);
  }
  const nextLocal = (h) => { let t = N.now() + 10 * MIN; for (let i = 0; i < 160; i++) { const x = S.hourOf(t, 'Europe/Rome'); if (x >= h && x < h + 1 / 6) return t; t += 10 * MIN; } return t; };
  const U = (id) => LV.unlocked(room.state, id);
  const want = (id, p) => (U(id) ? r() < p : r() < 0.08); // le chiuse si provano ogni tanto: il server deve dire di no
  for (let d = 0; d < 21; d++) {
    for (const h of [8.5, 12.5, 17.5, 21.6]) {
      N.setNow(nextLocal(h));
      for (const w of both) room.visit(w.pid);
      const s = room.state;
      if (s.phase !== 'pet') continue;
      for (const x of both) {
        const p = room.state.pet;
        if (p.away) break;
        if (p.lightsOff && !S.isNight(N.now(), S.SPECIES[p.species], 'Europe/Rome')) await act(x, 'lights');
        if (p.sick) await act(x, 'medicine');
        while (room.state.pet.poops.length) if (!(await act(x, 'poop', { i: 0 })).ok) break;
        if (room.state.pet.full < 70) { if (!(room.state.pantry.mela > 0) && room.state.coins >= 3) await act(x, 'buy', { food: 'mela' }); if (room.state.pantry.mela > 0) await act(x, 'feed', { food: 'mela' }); }
        if (!room.state.pet.asleep) { if (room.state.pet.clean < 60) await act(x, 'bath', { amount: 100, scrubbed: 120 }); await act(x, pick(['play', 'pet'])); }
        if (h > 21 || room.state.pet.asleep || room.state.pet.away) continue;
        const o = both.find(y => y !== x);
        if (want('domanda', 0.5)) { await act(x, 'duo.answer', { text: 'Il mare' }); await act(o, 'duo.answer', { text: 'La montagna' }); }
        if (want('carte', 0.5)) await act(x, 'collection.open', {});
        if (want('bolle', 0.3)) await act(x, 'bubbles.play', { popped: 8 });
        if (want('nascondino', 0.3)) await act(x, 'hide.result', { mode: 'treat', tries: 3, found: true });
        if (want('storia', 0.4)) for (let n = 1; n <= 3; n++) { await act(pick(both), 'story.read', { n }); await act(pick(both), 'story.claim', { n }); }
        if (want('cortile', 0.3)) { await act(x, 'yard.go', { to: 'yard' }); await act(o, 'yard.push', {}); await act(x, 'yard.go', { to: 'casa' }); }
        if (want('trucchi', 0.3)) await act(x, 'tricks.try', { trick: 'seduto', gesture: 'down' });
        if (want('trucco', 0.3)) {
          const id = Object.keys(BT.PRODUCTS).find(k => BT.KINDS[BT.PRODUCTS[k].kind].zone && BT.PRODUCTS[k].price <= room.state.coins && BT.inShop(room.state, N.now(), k));
          if (id && !BT.owns(room.state, id)) await act(x, 'beauty.buy', { id });
          const own = Object.keys(BT.PRODUCTS).find(k => BT.KINDS[BT.PRODUCTS[k].kind].zone && BT.owns(room.state, k));
          if (own) await act(x, 'beauty.apply', { look: { v: { [BT.PRODUCTS[own].kind]: own }, m: [] } });
        }
        if (!Object.keys((room.state.wardrobe && room.state.wardrobe.owned) || {}).length) { const id = Object.keys(WD.ITEMS).find(k => !WD.ITEMS[k].vetrina && !WD.ITEMS[k].gift && WD.ITEMS[k].price <= room.state.coins && WD.inShop(room.state, N.now(), k)); if (id) await act(x, 'wardrobe.buy', { id }); }
        if (want('sfilate', 0.3)) { const q = await act(x, 'beauty.show', { music: 'pop' }); if (q.ok && q.show) await act(o, 'beauty.vote', { id: q.show.id, hearts: 4 }); }
        if (want('blackjack', 0.3)) {
          for (const y of both) await act(y, 'blackjack.sit', {});
          const g = BJ.tableOf(room.state);
          if (g) {
            for (const y of both) await act(y, 'blackjack.bet', { id: g.id, amount: 10 });
            for (let k = 0; k < 12 && BJ.tableOf(room.state) && BJ.tableOf(room.state).status === 'play'; k++) {
              for (const y of both) { const gg = BJ.tableOf(room.state); const i = BJ.activeHand(gg, y.pid); if (i < 0) continue; const hh = gg.hands[y.pid][i]; await act(y, BJ.handValue(hh.c).total < 17 ? 'blackjack.hit' : 'blackjack.stand', { id: gg.id, h: i, n: hh.c.length }); }
            }
          }
        }
        if (want('parco', 0.6)) {
          const open = ['parco', 'panetteria', 'lago', 'mercato', 'collina'].filter(U);
          const dest = r() < 0.15 ? pick(['lago', 'collina', 'mercato']) : pick(open.length ? open : ['parco']);
          const q = await act(x, 'walk.start', { dest });
          if (q.ok) { N.setNow(N.now() + WK.DEST[dest].min * MIN + 2 * MIN); for (const w of both) phones[w.pid].full(room.view(both.map(y => y.pid))); }
        }
      }
      if (h > 21 && !room.state.pet.lightsOff && !room.state.pet.away) await act(A, 'lights');
      for (const w of both) parties[w.pid].push(...partyCheck(phones[w.pid], w.pid, mem[w.pid], N.now()));
      for (const w of both) room.seen(w.pid);
      if (r() < 0.4) check(N.now() + Math.floor(r() * (r() < 0.8 ? 3 * HOUR : 2 * DAY)), `giorno ${d}`);
    }
  }
  assert.deepEqual(problems, []);
  const lv = LV.nestLevel(room.state);
  assert.ok(lv >= 6, `livello del nido ${lv}`);
  assert.ok(refused > 0 && checks > 20 && patches > 0, `${refused} rifiuti, ${checks} controlli, ${patches} patch`);
  // ogni sblocco festeggiato una volta sola su ciascun telefono, e tutti quelli dopo l'ingresso
  const opened = LV.openList(room.state).filter(x => x.at > room.state.levels.since).map(x => x.id).sort();
  for (const w of both) assert.deepEqual([...parties[w.pid]].sort(), opened, 'feste del telefono');
});

test('blackjack lasciato a metà mano: dopo 3 minuti il banco la chiude, dopo 10 il tavolo si chiude; il telefono fa lo stesso (e al livello 5 si apre il burraco)', async () => {
  const N = await realNest();
  const { room, A, B } = N;
  room.state.life.nest = xpFor(5); // il livello del nido arriva qui, non è quello che si prova
  S.advance(room.state, N.now());
  LV.sync(room.state, N.now());
  assert.ok(LV.unlocked(room.state, 'blackjack') && !LV.unlocked(room.state, 'burraco'));
  room.state.pet.asleep = false; room.state.pet.lightsOff = false; // il banco sveglio
  room.state.seed = 4242; // il sabot di sempre: le prime carte non sono due blackjack
  for (const w of [A, B]) assert.equal((await handleRoom(room, 'act', w, { type: 'blackjack.sit', args: {} }, [])).body.result.ok, true);
  const g = BJ.tableOf(room.state);
  for (const w of [A, B]) await handleRoom(room, 'act', w, { type: 'blackjack.bet', args: { id: g.id, amount: 20 } }, []);
  assert.equal(BJ.tableOf(room.state).status, 'play', 'le carte sono date, nessuno ha ancora giocato');
  // tutti e due chiudono l'app a metà mano: la copia che hanno è lo stato di adesso
  const ph = JSON.parse(JSON.stringify(room.view([]).state));
  const t1 = N.now() + 3 * MIN + 30e3;
  S.advance(room.state, t1); S.advance(ph, t1);
  assert.equal(room.state.blackjack.g.status, 'done', 'il banco ha chiuso la mano');
  assert.deepEqual(strip(ph), strip(room.state));
  assert.equal(BJ.statsOf(room.state).hands, 2);
  assert.ok(LV.unlocked(room.state, 'burraco') && room.state.levels.open.burraco, 'la mano chiusa dal banco conta: si apre il burraco');
  assert.ok(ph.levels.open.burraco, 'anche sul telefono');
  const t2 = t1 + 8 * MIN;
  S.advance(room.state, t2); S.advance(ph, t2);
  assert.equal(room.state.blackjack.g.status, 'closed', 'il tavolo vuoto si chiude');
  assert.deepEqual(strip(ph), strip(room.state));
});

test('burraco lasciato fermo: l\'invito in tre scade in 5 minuti, una partita ferma si chiude dopo 3 giorni; il telefono fa lo stesso', async () => {
  const N = await realNest();
  const { room, A } = N;
  room.state.life.nest = xpFor(5);
  room.state.blackjack = { v: 1, seq: 0, g: null, stats: { rounds: 1, hands: 1, bank: 0, wins: {}, bj: {} } };
  S.advance(room.state, N.now());
  LV.sync(room.state, N.now());
  assert.ok(LV.unlocked(room.state, 'burraco'));
  const inv = (await handleRoom(room, 'act', A, { type: 'burraco.invite', args: { mode: 'tre' } }, [])).body.result;
  assert.equal(inv.ok, true);
  let ph = JSON.parse(JSON.stringify(room.view([]).state));
  let t = N.now() + 6 * MIN;
  S.advance(room.state, t); S.advance(ph, t);
  assert.equal(BU.gameOf(room.state).why, 'scaduto');
  assert.deepEqual(strip(ph), strip(room.state));
  N.setNow(t);
  // tu contro lui: un turno e poi niente per tre giorni
  const r2 = (await handleRoom(room, 'act', A, { type: 'burraco.invite', args: { mode: 'due' } }, [])).body.result;
  assert.equal(r2.ok, true);
  const g = BU.gameOf(room.state);
  assert.equal(g.status, 'gioco');
  ph = JSON.parse(JSON.stringify(room.view([]).state));
  t = g.lastAt + BU.RULES.idleTtl + HOUR;
  S.advance(room.state, t); S.advance(ph, t);
  assert.equal(BU.gameOf(room.state).status, 'fine');
  assert.equal(BU.gameOf(room.state).why, 'ferma');
  assert.deepEqual(strip(ph), strip(room.state));
});

// ---------- i bachi nei file di altri (patch in design/review-livelli.md) ----------
const appJs = () => readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = (src, from, to) => { const i = src.indexOf(from); const j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, `app.js: non trovo ${from}`); return src.slice(i, j); };

test('R1 il rev nella risposta di un\'azione è già quello della diretta: il primo "pulse" non rifà il GET dello stato intero', async () => {
  const { NestDO } = await import('../server/worker.js');
  const store = new Map();
  const ctx = { storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, getAlarm: async () => null },
    blockConcurrencyWhile: async fn => fn(), waitUntil: () => {} };
  const DO = new NestDO(ctx, { NIDO_DEV: '1' });
  const call = async (path, body, who) => {
    const headers = { 'Content-Type': 'application/json' };
    if (who) { headers['x-nido-pid'] = who.pid; headers['x-nido-token'] = who.token; }
    return (await DO.fetch(new Request(`https://nest/${path}`, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }))).json();
  };
  const a = await call('create?code=REVTST', { name: 'Ale', tz: 'Europe/Rome' });
  const A = { pid: a.pid, token: a.token };
  const res = await call('act', { type: 'note', args: { text: 'ciao' }, rid: 'rid00000001', sid: 'sidAAAAAAAA' }, A);
  assert.equal((await call('pulse', null, A)).rev, res.rev, 'la novità è la propria azione');
  await call('join', { name: 'Sam', rid: 'joinrid00001' });
  assert.notEqual((await call('pulse', null, A)).rev, res.rev, 'quella dell\'altro si vede ancora');
});

test('R2 una risposta 200 con il corpo tagliato vale come rete persa: si riprova con lo stesso rid, una compera sola', async () => {
  const src = appJs();
  const code = [cut(src, 'async function api(', '\nconst newId'), cut(src, 'const newId', '\n// La risposta di un'), cut(src, 'const UNSURE_MS', '\nfunction forget')].join('\n');
  const { room, creds: A } = await Room.create(makeCode(), { name: 'Ale', tz: 'Europe/Rome' }, true);
  let calls = 0;
  const fetch = async (path, opts) => {
    const out = await handleRoom(room, path.split('/').pop(), { pid: opts.headers['X-Nido-Pid'], token: opts.headers['X-Nido-Token'] }, JSON.parse(opts.body), []);
    if (++calls === 1) return { ok: true, status: 200, json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')) };
    return { ok: out.status < 300, status: out.status, json: async () => JSON.parse(JSON.stringify(out.body)) };
  };
  const env = { fetch, me: { code: room.data.code, pid: A.pid, token: A.token }, applyServer() {}, coinFx() {}, onEvent() {}, say() {}, sfx: { no() {} } };
  const { act } = new Function(...Object.keys(env), `${code}\nreturn { act };`)(...Object.values(env));
  const apples = room.state.pantry.mela;
  const r1 = await act('buy', { food: 'mela' });
  if (!r1) await act('buy', { food: 'mela' }); // niente risultato e niente messaggio: si tocca di nuovo
  assert.equal(room.state.pantry.mela - apples, 1, 'due compere per una');
  assert.ok(r1 && r1.ok, 'il risultato arriva dal secondo tentativo');
});

test('R3 service worker nuovo: si ricarica prima di aprire la diretta, e anche dopo la prima installazione', () => {
  const src = appJs();
  const a = src.indexOf("document.addEventListener('visibilitychange', () => {\n  if (document.hidden) {");
  const listeners = cut(src, "document.addEventListener('visibilitychange', () => {\n  if (document.hidden) {", '\n});') + '\n});\n'
    + cut(src, "if ('serviceWorker' in navigator && location.protocol !== 'file:') {", '\n}\n') + '\n}\n';
  assert.ok(a >= 0);
  const world = (controller) => {
    const calls = [];
    const doc = new EventTarget(); doc.hidden = false;
    const sw = new EventTarget(); sw.controller = controller; sw.register = () => Promise.resolve();
    const env = { document: doc, navigator: { serviceWorker: sw }, location: { protocol: 'https:', reload: () => calls.push('reload') },
      openEvents: () => calls.push('openEvents'), refreshNow: () => calls.push('refreshNow'), closeEvents() {}, applyAudio() {}, scheduleFrame() {},
      cancelAnimationFrame() {}, clearTimeout() {}, performance: { now: () => 0 }, loop: { raf: 0, timer: 0 }, me: { code: 'ABCDEF' }, es: null };
    new Function(...Object.keys(env), `let hiddenAt = 0, lastFrame = 0, lastTouch = 0, swUpdated = false;\n${listeners}`)(...Object.values(env));
    const back = () => { calls.length = 0; doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange')); calls.length = 0; doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange')); return calls.slice(); };
    return { sw, back };
  };
  const w = world({});
  w.sw.dispatchEvent(new Event('controllerchange'));
  assert.deepEqual(w.back(), ['reload'], 'prima la pagina nuova, poi diretta e stato');
  const f = world(null);
  f.sw.controller = {}; f.sw.dispatchEvent(new Event('controllerchange')); // la prima installazione: niente
  assert.ok(!f.back().includes('reload'));
  f.sw.dispatchEvent(new Event('controllerchange')); // una versione nuova nella stessa sessione
  assert.ok(f.back().includes('reload'));
});

test('R4 un segreto ritrovato (le stelle della M, la mimosa) non dà altra esperienza', async () => {
  const { room, A } = await realNest();
  let t = room.now();
  while (S.hourOf(t, 'Europe/Rome') < 22 || S.hourOf(t, 'Europe/Rome') >= 22.5) t += 10 * MIN;
  room.data.devOffset = t - Date.now();
  const found = () => handleRoom(room, 'act', A, { type: 'secret.found', args: { key: 'stelle' } }, []).then(o => o.body.result);
  assert.equal((await found()).first, true);
  const xp = room.state.pet.xp;
  const again = await found();
  assert.equal(again.again, true);
  assert.equal(room.state.pet.xp, xp, 'ritrovato: niente esperienza');
});

test('R5 gli avvisi che compaiono da soli nella stanza (carte-momento, storia, calendario) aspettano il mini tutorial', () => {
  // il contratto della tappa 28 (js/features/README.md): "Un avviso che compare da solo nella stanza chiede prima ui.tutorialBusy()"
  const body = (file, head) => {
    const src = readFileSync(new URL(`../js/ui/${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const i = src.indexOf(head);
    assert.ok(i >= 0, `${file}: ${head}`);
    return src.slice(i, src.indexOf('\n}\n', i));
  };
  // le Novità, le feste degli sblocchi e gli inviti alle carte lo fanno già
  for (const file of ['guide.js', 'levels.js', 'blackjack.js', 'burraco.js']) assert.match(readFileSync(new URL(`../js/ui/${file}`, import.meta.url), 'utf8'), /ui\.tutorialBusy\(/, file);
  assert.match(body('collection.js', 'function freeForPop('), /ui\.tutorialBusy\(\)/, 'le carte-momento');
  assert.match(body('story.js', 'function freeForPop('), /ui\.tutorialBusy\(\)/, 'gli avvisi della storia');
  assert.match(body('calendar.js', 'function idle('), /ui\.tutorialBusy\(\)/, 'le note e le feste del calendario');
});
