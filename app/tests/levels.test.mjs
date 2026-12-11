// Si parte dalle basi e si cresce (tappa 27): le funzioni si aprono con il livello del nido (js/features/levels.js).
// Tabella, cose propedeutiche, il server che rifiuta gentilmente, i nidi che c'erano già (niente si richiude),
// la storia, le missioni, la guida e le passeggiate che non restano mai bloccate da uno sblocco.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import * as LV from '../js/features/levels.js';
import { levelOf, xpFor } from '../js/features/life.js';
import story, * as ST from '../js/features/story.js';
import * as EV from '../js/features/events.js';
import * as G from '../js/features/guide.js';
import * as SH from '../js/features/shop.js';
import * as SE from '../js/features/secret.js';
import { Room, handleRoom, makeCode } from '../server/core.js';
import { slimState } from '../js/archive.js';
// l'interfaccia dei livelli si carica come nell'app: prima il registro (js/ui/levels.js e js/ui/index.js si importano a vicenda)
import { UI_MODULES } from '../js/ui/index.js';
import * as LVU from '../js/ui/levels.js';

// mezzogiorno a Roma, un martedì
const at = (y, mo, d, h = 11) => Date.UTC(y, mo - 1, d, h);
const T0 = at(2026, 3, 3);
// before(s): prima della nascita (es. gli sblocchi, che il server crea con il nido)
function nest(t = T0, two = true, before = null) {
  const s = S.newGame(t, 7, { tz: 'Europe/Rome' });
  S.addPlayer(s, t, 'a', 'Ale');
  if (two) S.addPlayer(s, t, 'b', 'Sam');
  if (before) before(s);
  for (let i = 0; i < 40; i++) { S.warmEgg(s, t, 1000, 'a'); if (two) S.warmEgg(s, t, 1000, 'b'); }
  s.egg.ready = true;
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
// gli sblocchi accesi come fa il server per un nido nuovo (alla creazione), al livello del nido voluto
function leveled(lv = 1, t = T0, two = true) {
  const s = nest(t, two, (x) => { x.life = { nest: xpFor(lv), homes: [], species: {}, outings: 0 }; LV.ensure(x, t); });
  s.pet.xp = xpFor(lv);
  return s;
}
// una stanza del server con il tempo fermo (di giorno), gli sblocchi accesi come fanno node.mjs e worker.js
async function room(t = T0) {
  const { room: r, creds: a } = await Room.create(makeCode(), { name: 'Ale', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  let now = t;
  r.now = () => now;
  r.data.state.t = Math.min(r.data.state.t, t);
  r.upgrade(); // come node.mjs e worker.js quando nasce un nido
  const j = await handleRoom(r, 'join', {}, { name: 'Sam', color: '#e23d78' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  for (let i = 0; i < 30; i++) { await handleRoom(r, 'act', a, { type: 'warm', args: { ms: 3000 } }, []); await handleRoom(r, 'act', b, { type: 'warm', args: { ms: 3000 } }, []); }
  assert.equal((await handleRoom(r, 'act', a, { type: 'hatch', args: { name: 'Gnocco' } }, [])).body.result.ok, true);
  return { r, a, b, jump: (ms) => { now += ms; }, get now() { return now; } };
}
const act = (x, who, type, args = {}) => handleRoom(x.r, 'act', who, { type, args }, []).then(o => o.body.result);

// ---------- la tabella ----------
test('una sola tabella: livelli in ordine, id unici, testi in italiano, la base al livello 1', () => {
  const ids = LV.UNLOCKS.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length, 'id unici');
  for (let i = 1; i < LV.UNLOCKS.length; i++) assert.ok(LV.UNLOCKS[i].level >= LV.UNLOCKS[i - 1].level, 'in ordine di livello');
  for (const e of LV.UNLOCKS) {
    assert.ok(e.title && e.the && e.hint, e.id);
    assert.ok(e.hint.length < 90, `${e.id}: una riga`);
    assert.ok(!/carmela/i.test(`${e.title} ${e.the} ${e.hint}`));
  }
  const base = LV.UNLOCKS.filter(e => e.level === 1).map(e => e.id);
  for (const id of ['cibo', 'bagno', 'nanna', 'coccole', 'palla', 'bacheca', 'armadio', 'negozio', 'calendario', 'meteo']) assert.ok(base.includes(id), id);
  const lv = Object.fromEntries(LV.UNLOCKS.map(e => [e.id, e.level]));
  assert.deepEqual([lv.cucina, lv.parco, lv.carte, lv.panetteria, lv.storia, lv.orto, lv.casa, lv.foto], [2, 2, 3, 3, 4, 4, 4, 4]);
  assert.deepEqual([lv.cortile, lv.insieme, lv.xilofono, lv.corda, lv.lago, lv.palestra, lv.mercato, lv.trucchi], [5, 5, 5, 5, 5, 6, 6, 6]);
  assert.deepEqual([lv.trucco, lv.collina, lv.vetrina, lv.sfilate], [7, 8, 8, 9]);
  // poche cose propedeutiche, e chiare
  assert.deepEqual(LV.UNLOCKS.filter(e => e.needs).map(e => e.id), ['lago', 'burraco', 'collina', 'sfilate']);
  assert.deepEqual([lv.blackjack, lv.burraco], [3, 5], 'le carte (tappa 30): il blackjack al 3, il burraco al 5 dopo una mano a blackjack');
  assert.ok(FEATURES.some(f => f.id === 'levels'));
  assert.equal(FEATURES[FEATURES.length - 1].id, 'levels', 'dopo life: vede già l\'esperienza dell\'azione');
});

test('ogni azione legata a una funzione esiste davvero (e le azioni per tornare indietro non si chiudono mai)', () => {
  const real = new Set();
  for (const f of FEATURES) for (const n of Object.keys(f.actions || {})) real.add(`${f.id}.${n}`);
  const s = leveled(1);
  for (const type of real) {
    const id = LV.featureOf(type, { dest: 'parco', to: 'yard', id: 'pouf' });
    if (id) assert.ok(LV.UNLOCK[id], `${type} → ${id}`);
  }
  for (const [type, args] of [['walk.call', {}], ['yard.go', { to: 'casa' }], ['insieme.leave', {}], ['tug.cancel', {}], ['gym.cancel', {}],
    ['duo.open', { id: 1 }], ['beauty.clear', {}], ['collection.seen', {}], ['guide.seen', { id: 'feed' }], ['life.call', {}], ['events.claim', {}],
    ['feed', { food: 'mela' }], ['bath', {}], ['note', { text: 'ciao' }], ['vacation', { days: 2 }], ['comeBack', {}], ['dates', {}]]) {
    assert.equal(LV.guard(s, T0, type, args), null, type);
  }
});

test('senza s.levels (i nidi di prova dei test vecchi) è tutto aperto, come prima', () => {
  const s = nest();
  assert.equal(LV.active(s), false);
  for (const e of LV.UNLOCKS) assert.ok(LV.unlocked(s, e.id), e.id);
  assert.equal(LV.guard(s, T0, 'shop.buy', { key: 'x' }), null);
  assert.equal(LV.guard(s, T0, 'walk.start', { dest: 'collina' }), null);
  assert.deepEqual(LV.nextUnlocks(s), []);
});

test('un nido nuovo parte dalla base: le prossime tre cose in arrivo, il livello del nido apre il resto', () => {
  const s = leveled(1);
  assert.equal(LV.nestLevel(s), 1);
  assert.deepEqual(Object.keys(s.levels.open), []);
  assert.deepEqual([...LV.soonIds(s)], ['cucina', 'parco', 'domanda']);
  const lk = LV.lockOf(s, 'palestra');
  assert.equal(lk.level, 6);
  assert.equal(lk.say, 'La palestra si apre al livello 6 del nido.');
  assert.equal(LV.lockOf(s, 'carte').say, 'Le carte si aprono al livello 3 del nido.');
  // il livello sale (somma dell'esperienza di tutti i cuccioli): si apre quello che il livello permette
  s.life.nest = xpFor(4);
  const fresh = LV.sync(s, T0 + S.HOUR);
  assert.deepEqual(fresh, ['cucina', 'parco', 'domanda', 'carte', 'bolle', 'nascondino', 'panetteria', 'blackjack', 'storia', 'orto', 'casa', 'foto']);
  for (const id of fresh) assert.equal(s.levels.open[id], T0 + S.HOUR);
  assert.ok(LV.unlocked(s, 'storia'));
  assert.ok(!LV.unlocked(s, 'cortile'));
  assert.deepEqual(LV.sync(s, T0 + 2 * S.HOUR), [], 'una volta sola');
});

test('cose propedeutiche: il lago dopo tre passeggiate, la collina dopo il lago, le sfilate con un trucco e un accessorio', () => {
  const s = leveled(9);
  s.levels.open = {}; // niente usato: contano solo livello e cose propedeutiche
  assert.equal(LV.lockOf(s, 'lago').say, 'Il lago si apre dopo tre passeggiate. Manca: 3 passeggiate.');
  s.walk = { walks: 2, places: { parco: 2 }, treasures: {}, friends: {}, monthly: {} };
  assert.deepEqual(LV.lockOf(s, 'lago').missing, ['una passeggiata']);
  assert.equal(LV.lockOf(s, 'lago').short, 'Manca una passeggiata');
  s.walk.walks = 1;
  assert.equal(LV.lockOf(s, 'lago').need, 'Mancano 2 passeggiate');
  s.walk.walks = 2;
  s.walk.walks = 3;
  assert.equal(LV.lockOf(s, 'lago'), null);
  assert.deepEqual(LV.lockOf(s, 'collina').missing, ['una passeggiata al lago']);
  s.walk.places.lago = 1;
  assert.equal(LV.lockOf(s, 'collina'), null);
  assert.deepEqual(LV.lockOf(s, 'sfilate').missing, ['un trucco allo specchio', 'un accessorio nell\'armadio']);
  s.firsts.trucco = { at: T0, text: 'Il primo trucco' };
  s.wardrobe = { owned: { fiocco: { by: 'a', at: T0 } }, wearing: { testa: null, collo: null, viso: null } };
  assert.equal(LV.lockOf(s, 'sfilate'), null);
  // con il livello basso, la frase dice tutte e due le cose
  const low = leveled(3);
  assert.equal(LV.lockOf(low, 'lago').say, 'Il lago si apre al livello 5 del nido, dopo tre passeggiate. Manca: 3 passeggiate.');
  assert.equal(LV.lockOf(low, 'sfilate').level, 9);
});

test('il server rifiuta gentilmente le azioni di una funzione chiusa, poi le lascia passare (e tutti e due i telefoni sono d\'accordo)', async () => {
  const x = await room();
  const s = x.r.state;
  assert.ok(LV.active(s), 'Room.upgrade crea gli sblocchi');
  assert.equal(s.levels.old, undefined, 'un nido nuovo');
  let r = await act(x, x.a, 'walk.start', { dest: 'parco' });
  assert.equal(r.ok, false);
  assert.equal(r.say, 'La passeggiata al parco si apre al livello 2 del nido.');
  assert.deepEqual(r.locked, { id: 'parco', level: 2, missing: [] });
  assert.equal(s.pet.away, null, 'il cucciolo non è uscito');
  r = await act(x, x.b, 'yard.go', { to: 'yard' });
  assert.equal(r.ok, false);
  assert.match(r.say, /livello 5 del nido/);
  assert.equal((await act(x, x.a, 'shop.buy', { key: 'x' })).locked.id, 'vetrina');
  assert.equal((await act(x, x.a, 'home.buy', { id: 'pouf' })).locked.id, 'casa');
  // le cure di base passano e danno esperienza: il livello 2 arriva con le cure del primo giorno
  for (let i = 0; i < 6 && levelOf(s.life.nest) < 2; i++) {
    await act(x, x.a, 'play'); await act(x, x.b, 'play');
    await act(x, x.a, 'bath', { amount: 100, scrubbed: 100 });
    x.jump(10 * S.MIN);
  }
  assert.ok(levelOf(s.life.nest) >= 2, `livello ${levelOf(s.life.nest)}`);
  assert.ok(s.levels.open.parco > 0, 'segnato dal server appena dopo l\'azione');
  r = await act(x, x.a, 'walk.start', { dest: 'parco' });
  assert.equal(r.ok, true, r.say);
  // il telefono vede la stessa cosa (stato leggero, avanzato da solo)
  const phone = JSON.parse(JSON.stringify(slimState(s, x.now)));
  S.advance(phone, x.now + 5 * S.MIN);
  assert.ok(LV.unlocked(phone, 'parco'));
  assert.ok(!LV.unlocked(phone, 'panetteria') || levelOf(phone.life.nest) >= 3);
  assert.deepEqual(Object.keys(phone.levels.open).sort(), Object.keys(s.levels.open).sort());
});

test('niente si richiude: un cucciolo nuovo (dopo il matrimonio) riparte da zero, il nido no', () => {
  const s = leveled(6);
  LV.sync(s, T0);
  assert.ok(LV.unlocked(s, 'palestra'));
  S.layEgg(s, T0 + S.HOUR); // gli sposi lasciano un uovo: il cucciolo nuovo avrà 0 punti
  for (let i = 0; i < 40; i++) { S.warmEgg(s, T0 + S.HOUR, 1000, 'a'); S.warmEgg(s, T0 + S.HOUR, 1000, 'b'); }
  s.egg.ready = true;
  S.hatch(s, T0 + 2 * S.HOUR, 'Briciola', 'a');
  assert.equal(levelOf(s.pet.xp), 1);
  assert.equal(LV.nestLevel(s), 6, 'il livello del nido non si azzera');
  assert.ok(LV.unlocked(s, 'palestra'));
  // anche se (per assurdo) il livello calasse, quello che si è aperto resta aperto
  s.life.nest = 0;
  assert.ok(LV.unlocked(s, 'palestra'));
  assert.ok(LV.unlocked(s, 'cucina'));
  assert.equal(LV.guard(s, T0, 'gym.start', { kind: 'boxe' }), null);
  assert.ok(LV.guard(s, T0, 'beauty.apply', {}), 'il trucco (liv. 7) invece è ancora chiuso');
});

// ---------- i nidi che c'erano già ----------
test('un nido di prima: alla prima lettura del server resta aperto tutto ciò che ha già usato, più ciò che il livello apre', () => {
  const t = T0 + 4 * S.DAY;
  const s = nest();
  s.life = { nest: xpFor(3) + 10, homes: [], species: {}, outings: 0 };
  // ha già usato: la passeggiata al lago e in collina, il cortile, le carte, l'orto, la vetrina, il trucco (ma non la palestra)
  s.walk = { walks: 2, places: { lago: 1, collina: 1 }, treasures: {}, friends: {}, monthly: {}, seq: 2 };
  s.yard = { place: 'casa', visits: 3 };
  s.collection = { seq: 1, by: { a: { cards: {}, dust: 0, opened: 2 } }, log: [] };
  s.garden = { pots: [{ seed: 'margherita', grow: 1 }, null, null], seeds: {}, book: {}, wday: {}, potsN: 3 };
  s.firsts['negozio.vetrina'] = { at: T0, text: 'vetrina' };
  s.firsts.trucco = { at: T0, text: 'trucco' };
  s.pet.counts.tug = 2;
  // le missioni di questa settimana erano già state scelte: una sulle sfilate (mai fatte, liv. 9) resta fattibile
  s.events = { v: 1, cur: { at: 0, n: 0 }, day: null, act: {}, keeps: {}, medals: {}, stickers: {}, greet: {},
    week: { id: '2026-W10', list: [{ id: 'feed6', p: 0, done: 0, claimed: 0 }, { id: 'sfilataVote', p: 0, done: 0, claimed: 0 }], medal: 0 } };
  // la prima lettura: il server crea s.levels (Room.upgrade)
  const r = new Room({ code: 'VECCHI', state: s, secrets: {}, subs: {}, devOffset: t - Date.now() });
  r.upgrade();
  const L = s.levels;
  assert.equal(L.old, true);
  const open = Object.keys(L.open).sort();
  for (const id of ['lago', 'collina', 'cortile', 'carte', 'orto', 'vetrina', 'trucco', 'corda']) assert.ok(open.includes(id), `usato: ${id}`);
  for (const id of ['cucina', 'parco', 'domanda', 'bolle', 'nascondino', 'panetteria']) assert.ok(open.includes(id), `livello 3: ${id}`);
  assert.ok(open.includes('sfilate'), 'la missione della settimana già scelta non resta bloccata');
  for (const id of ['palestra', 'insieme', 'storia', 'mercato']) assert.ok(!open.includes(id), `mai usato e sopra il livello: ${id}`);
  // niente festa per quello che c'era già: tutto aperto all'ora della lettura (since)
  for (const id of open) assert.equal(L.open[id], L.since);
  // il server accetta subito le azioni di quello che usavano
  assert.equal(LV.guard(s, t, 'walk.start', { dest: 'collina' }), null);
  assert.equal(LV.guard(s, t, 'yard.go', { to: 'yard' }), null);
  assert.equal(LV.guard(s, t, 'collection.open', {}), null);
  assert.ok(LV.guard(s, t, 'gym.start', { kind: 'boxe' }));
  // una seconda lettura non cambia niente
  const before = JSON.stringify(s.levels);
  r.upgrade();
  assert.equal(JSON.stringify(s.levels), before);
});

test('Cloudflare: un nido salvato prima della tappa 27 si aggiorna alla prima lettura del Durable Object; uno nuovo nasce con gli sblocchi', async () => {
  const { NestDO } = await import('../server/worker.js');
  const s = nest();
  s.walk = { walks: 4, places: { parco: 3, lago: 1 }, treasures: {}, friends: {}, monthly: {}, seq: 4 };
  const store = new Map([['data', { code: 'VECCHI', state: s, secrets: {}, subs: {}, devOffset: 0 }]]);
  const ctx = { storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, getAlarm: async () => null },
    blockConcurrencyWhile: async fn => fn(), waitUntil: () => {} };
  const nestDO = new NestDO(ctx, { NIDO_DEV: '1' });
  await new Promise(r => setTimeout(r, 0));
  assert.ok(nestDO.room && LV.active(nestDO.room.state));
  assert.ok(nestDO.room.state.levels.open.lago, 'il lago era già usato');
  assert.ok(nestDO.room.state.levels.old);
  // un nido nuovo, creato dal Worker
  const store2 = new Map();
  const ctx2 = { ...ctx, storage: { ...ctx.storage, get: async k => store2.get(k), put: async (k, v) => { store2.set(k, structuredClone(v)); } } };
  const fresh = new NestDO(ctx2, { NIDO_DEV: '1' });
  const res = await fresh.fetch(new Request('https://nest/create?code=NUOVO1', { method: 'POST', body: JSON.stringify({ name: 'Ale', tz: 'Europe/Rome' }) }));
  assert.equal(res.status, 200);
  const saved = store2.get('data');
  assert.ok(saved.state.levels && saved.state.levels.open, 'salvato con gli sblocchi');
  assert.deepEqual(Object.keys(saved.state.levels.open), []);
});

// ---------- la storia ----------
test('la storia comincia quando si apre (livello 4): prima niente s.story e i passi non contano', () => {
  const s = leveled(2);
  story.tick(s, T0, 1 / 60);
  assert.equal(s.story, undefined);
  story.onAction(s, T0, 'pet', { ok: true, anim: 'love' }, 'a');
  assert.equal(s.story, undefined);
  assert.equal(ST.current(s, T0), null);
  const t = T0 + 2 * S.DAY;
  s.life.nest = xpFor(4);
  LV.sync(s, t);
  story.tick(s, t, 1 / 60);
  assert.equal(s.story.day, S.dateKey(t, s.tz), 'la storia parte il giorno dello sblocco');
  assert.equal(ST.current(s, t).n, 1);
  // il capitolo 2 si apre una settimana dopo lo sblocco (e dopo il primo finito)
  assert.equal(ST.chapterState(s, t, 2).unlockDay, S.dateKey(t + 7 * S.DAY, s.tz));
});

test('nessun passo della storia resta bloccato da uno sblocco: finché la funzione è chiusa vale un\'alternativa di base', () => {
  const BASE = new Set(['pet', 'feed', 'play', 'toss', 'bath', 'lights', 'note']);
  for (const ch of ST.CHAPTERS) {
    for (const d of ch.steps) {
      if (!d.feature) continue;
      assert.ok(LV.UNLOCK[d.feature], `${ch.n}.${d.id}: ${d.feature}`);
      assert.ok(d.alt && d.alt.label && d.alt.hint && typeof d.alt.match === 'function', `${ch.n}.${d.id}: serve un'alternativa`);
      // l'alternativa si fa con una funzione di base
      const s = leveled(1);
      if (d.alt.label.includes('lucciole')) { s.pet.asleep = true; s.pet.sleptAt = T0; }
      const ok = [...BASE].some(type => !!d.alt.match({ s, t: T0, type, r: { anim: 'love' }, by: 'a', others: ['b'], solo: false }));
      assert.ok(ok, `${ch.n}.${d.id}: alternativa di base`);
    }
  }
  // le funzioni non di base dei passi senza alternativa: solo quelle del livello 1
  const s1 = leveled(1);
  for (const ch of ST.CHAPTERS) for (const d of ch.steps) if (!d.feature) assert.ok(['coccole', 'pappa', 'palla', 'bagno', 'lancio', 'buonanotte', 'nanna'].includes(d.id), `${ch.n}.${d.id}`);
  assert.ok(s1);
});

test('capitolo 2 con i trucchi ancora chiusi: "Una carezza per il Custode"; appena si aprono, torna il trucco', () => {
  const t = T0;
  const s = leveled(4, t);
  LV.sync(s, t);
  story.tick(s, t, 1 / 60);
  for (const [type, r, by] of [['pet', { anim: 'love' }, 'a'], ['feed', {}, 'b'], ['play', {}, 'a']]) story.onAction(s, t, type, { ok: true, ...r }, by);
  assert.ok(s.story.done[1]);
  const t2 = t + 8 * S.DAY;
  story.tick(s, t2, 1 / 60);
  assert.equal(ST.chapterState(s, t2, 2).locked, false, 'capitolo 2 aperto (il premio del primo aspetta)');
  let step = ST.chapterState(s, t2, 2).steps.find(x => x.id === 'trucco');
  assert.equal(step.alt, true);
  assert.equal(step.label, 'Una carezza per il Custode');
  // con i trucchi chiusi la carezza vale; il trucco non si può neanche provare (il server lo rifiuta)
  assert.ok(LV.guard(s, t2, 'tricks.try', { id: 'seduto' }));
  story.onAction(s, t2, 'pet', { ok: true, anim: 'love' }, 'b');
  assert.ok(s.story.steps[2].trucco, 'passo fatto con l\'alternativa');
  // un altro nido: i trucchi si aprono prima del passo, e allora serve il trucco vero
  const o = leveled(4, t);
  LV.sync(o, t);
  story.tick(o, t, 1 / 60);
  for (const [type, r, by] of [['pet', { anim: 'love' }, 'a'], ['feed', {}, 'b'], ['play', {}, 'a']]) story.onAction(o, t, type, { ok: true, ...r }, by);
  story.tick(o, t2, 1 / 60);
  o.life.nest = xpFor(6);
  LV.sync(o, t2);
  step = ST.chapterState(o, t2, 2).steps.find(x => x.id === 'trucco');
  assert.equal(step.alt, false);
  assert.equal(step.label, 'Un trucco per il Custode');
  story.onAction(o, t2, 'pet', { ok: true, anim: 'love' }, 'b');
  assert.ok(!(o.story.steps[2] && o.story.steps[2].trucco), 'ora la carezza non basta');
  story.onAction(o, t2, 'tricks.try', { ok: true }, 'b');
  assert.ok(o.story.steps[2].trucco);
});

test('con un gioco normale le funzioni dei capitoli sono già aperte quando il capitolo arriva', () => {
  // coppia tipica (BALANCE.md): 90-120 punti al giorno; il capitolo n arriva dopo 7·(n−1) giorni dallo sblocco della storia
  for (const perDay of [90, 120]) {
    const storyDay = Math.ceil(xpFor(LV.UNLOCK.storia.level) / perDay);
    const late = [];
    for (const ch of ST.CHAPTERS) {
      const lv = levelOf(perDay * (storyDay + 7 * (ch.n - 1)));
      for (const d of ch.steps) if (d.feature && LV.UNLOCK[d.feature].level > lv) late.push(`${ch.n}.${d.id}`);
    }
    assert.deepEqual(late, [], `${perDay} punti al giorno: le alternative non servono`);
  }
});

// ---------- missioni, guida, passeggiate ----------
test('missioni della settimana: mai una missione su una funzione chiusa', () => {
  const s = leveled(1);
  const weeks = [];
  for (let w = 1; w <= 52; w++) weeks.push(`2026-W${String(w).padStart(2, '0')}`);
  for (const wk of weeks) {
    for (const id of EV.missionsFor(s, wk)) {
      const d = EV.MISSION[id];
      assert.ok(!d.f || LV.unlocked(s, d.f), `${wk}: ${id} (${d.f})`);
    }
    assert.equal(EV.missionsFor(s, wk).length, 3, 'sempre tre missioni');
  }
  // senza sblocchi (i nidi di prova vecchi) le missioni sono quelle di sempre
  const old = nest();
  const seen = new Set();
  for (const wk of weeks) for (const id of EV.missionsFor(old, wk)) seen.add(EV.MISSION[id].f || '');
  assert.ok(seen.size > 3, 'senza s.levels si propongono anche le altre');
  // tutte le missioni con una funzione hanno il campo f (quelle di base no)
  for (const d of EV.MISSIONS) if (d.f) assert.ok(LV.UNLOCK[d.f], d.id);
});

test('guida: nessuna carta Novità su una funzione chiusa (arriva dopo lo sblocco), niente vetrina leggendaria prima del tempo', () => {
  const t = T0 + 8 * S.DAY;
  const s = leveled(1, T0);
  s.pet.bornAt = T0 - 20 * S.DAY; // grande abbastanza per tutte le carte
  const ids = G.candidates(s, t, 'a').map(c => c.id);
  for (const id of ids) {
    const f = G.FEATURE[id];
    if (f && f.lock) assert.ok(LV.unlocked(s, f.lock), `${id} su ${f.lock}`);
  }
  assert.ok(!ids.some(id => id.startsWith('shop.leg.')));
  const shop = G.candidates(s, t, 'a').find(c => c.id === 'shop');
  if (shop) assert.ok(!/vetrina/.test(shop.text), 'senza vetrina la carta del negozio non la nomina');
  // al livello giusto le carte arrivano
  s.life.nest = xpFor(9);
  LV.sync(s, t);
  const after = G.candidates(s, t, 'a').map(c => c.id);
  assert.ok(after.includes('gym') || s.pet.counts.gym, 'la palestra, ora aperta');
  for (const c of G.CATALOG) if (c.lock) assert.ok(LV.UNLOCK[c.lock], `${c.id}: ${c.lock}`);
  // una settimana con un pezzo leggendario in vetrina: la carta arriva solo con la vetrina aperta
  let leg = null;
  for (let w = 0; w < 30 && !leg; w++) { const tw = t + w * 7 * S.DAY; if (SH.showcase(s, tw).items.some(x => x.rarity === 'leggendario')) leg = tw; }
  if (leg) {
    const closed = leveled(1, T0);
    closed.pet.bornAt = T0 - 20 * S.DAY;
    assert.ok(G.candidates(s, leg, 'a').some(c => c.id.startsWith('shop.leg.')));
    assert.ok(!G.candidates(closed, leg, 'a').some(c => c.id.startsWith('shop.leg.')));
  }
});

test('passeggiate: il segreto dell\'8 marzo al mercato vale anche al parco finché il mercato è chiuso', () => {
  const t = Date.UTC(2027, 2, 8, 9); // 8 marzo, le 10 a Roma
  const s = leveled(2, t);
  LV.sync(s, t);
  assert.ok(SE.isWomensDay(s, t));
  assert.ok(!LV.unlocked(s, 'mercato'));
  s.pet.full = 90; s.pet.energy = 90;
  const walk = FEATURES.find(f => f.id === 'walk');
  const r = walk.actions.start(s, t, { dest: 'parco' }, 'a');
  assert.equal(r.ok, true, r.say);
  S.advance(s, t + 40 * S.MIN);
  assert.equal(s.pet.away, null);
  assert.ok(s.secret && s.secret.found && s.secret.found.mimosa, 'la mimosa, al parco');
});

test('le parole: livello del nido, verbi giusti, mai "Carmela"', () => {
  const s = leveled(1);
  for (const e of LV.UNLOCKS) {
    const lk = LV.lockOf(s, e.id);
    if (e.level === 1) { assert.equal(lk, null); continue; }
    assert.match(lk.say, /livello \d del nido/);
    assert.match(lk.say, e.pl ? /si aprono/ : /si apre /);
    assert.ok(!/carmela/i.test(lk.say));
  }
});

// ---------- l'interfaccia (js/ui/levels.js), con un DOM finto di poche righe ----------
// Il documento: gli ascoltatori di click (catturati) e il corpo del foglio; il resto non serve a queste prove.
function fakeDom() {
  const listeners = [];
  const sheetBody = { querySelector: () => ({ addEventListener() {} }), contains: () => false };
  globalThis.document = {
    head: { appendChild() {} },
    createElement: () => ({ style: {}, dataset: {}, setAttribute() {}, appendChild() {}, addEventListener() {} }),
    addEventListener: (type, fn) => listeners.push({ type, fn }),
    getElementById: (id) => (id === 'sheetBody' ? sheetBody : null),
    querySelector: () => null,
  };
  const click = (target) => {
    const ev = { target, stopped: false, stopPropagation() { this.stopped = true; }, preventDefault() {} };
    for (const l of listeners) if (l.type === 'click') l.fn(ev);
    return ev;
  };
  return { click };
}
function fakeUi(s) {
  const sheets = [];
  return {
    s, me: { pid: 'a', code: 'PROVA1' }, sheets, sfx: { tap() {} }, S, now: () => T0,
    esc: (x) => String(x).replace(/[<>&"]/g, ''),
    openSheet(html, kind) { sheets.push({ html, kind }); }, closeSheet() {},
    store: { get: () => null, set() {} },
  };
}
// un pulsante della stanza con il lucchetto "in arrivo" (classe lv-soon, data-lv-id)
const lockedButton = (id) => { const b = { dataset: { lvId: id } }; b.closest = (sel) => (sel.includes('.lv-soon[data-lv-id]') ? b : null); return b; };

test('festa: «Ce l\'avete fatta!» quando la apre una cosa propedeutica, anche con l\'altra dello stesso livello ancora chiusa', () => {
  assert.ok(UI_MODULES.some(m => m.id === 'levels'));
  const s = leveled(5);
  LV.sync(s, T0);
  for (const id of ['cortile', 'insieme', 'xilofono', 'corda']) assert.equal(s.levels.open[id], T0, id);
  assert.ok(!LV.unlocked(s, 'lago') && !LV.unlocked(s, 'burraco'));
  // le tre passeggiate arrivano dopo il livello 5, il burraco è ancora chiuso (manca una mano a blackjack)
  s.walk = { walks: 3, places: { parco: 3 }, treasures: {}, friends: {}, monthly: {} };
  assert.deepEqual(LV.sync(s, T0 + S.HOUR), ['lago']);
  assert.equal(LVU.partyTag(s, LV.UNLOCK.lago), 'Ce l\'avete fatta!', 'prima: "Livello 5 del nido" (contava anche il burraco chiuso)');
  // poi la mano a blackjack: anche il burraco
  s.blackjack = { v: 1, seq: 1, g: null, stats: { rounds: 1, hands: 1, bank: 0, wins: {}, bj: {} } };
  assert.deepEqual(LV.sync(s, T0 + 2 * S.HOUR), ['burraco']);
  assert.equal(LVU.partyTag(s, LV.UNLOCK.burraco), 'Ce l\'avete fatta!');
  // aperte insieme al livello (le cose propedeutiche c'erano già): è la festa del livello
  const t = leveled(4);
  t.walk = { walks: 3, places: { parco: 3 }, treasures: {}, friends: {}, monthly: {} };
  t.life.nest = xpFor(5);
  assert.ok(LV.sync(t, T0).includes('lago'));
  assert.equal(LVU.partyTag(t, LV.UNLOCK.cortile), 'Livello 5 del nido');
  assert.equal(LVU.partyTag(t, LV.UNLOCK.lago), 'Livello 5 del nido');
  // il livello c'era da un pezzo (lago aperto al livello 7): ce l'avete fatta
  const u = leveled(7);
  LV.sync(u, T0);
  u.walk = { walks: 3, places: { parco: 3 }, treasures: {}, friends: {}, monthly: {} };
  assert.deepEqual(LV.sync(u, T0 + S.HOUR), ['lago']);
  assert.equal(LVU.partyTag(u, LV.UNLOCK.lago), 'Ce l\'avete fatta!');
  assert.equal(LVU.partyTag(u, LV.UNLOCK.palestra), 'Livello 7 del nido');
});

test('foglio del lucchetto: «E poi: si aprono…» al plurale per le sfilate, «si apre» per il lago', () => {
  fakeDom();
  const ui = fakeUi(leveled(1));
  LVU.lockSheet(ui, 'sfilate');
  LVU.lockSheet(ui, 'lago');
  const [sf, lg] = ui.sheets.map(x => x.html);
  assert.match(sf, /E poi: si aprono dopo il primo trucco allo specchio e con un accessorio nell'armadio\./);
  assert.match(lg, /E poi: si apre dopo tre passeggiate\./);
  assert.ok(ui.sheets.every(x => x.kind === 'lv-lock'));
});

test('un lucchetto vecchio su un pulsante (lo stato l\'ha appena aperto) non fa girare a vuoto: il tocco va al pulsante', () => {
  const dom = fakeDom();
  const s = leveled(4);
  LV.sync(s, T0);
  assert.ok(LV.unlocked(s, 'casa') && !LV.unlocked(s, 'cortile'));
  const ui = fakeUi(s);
  const levelsUi = UI_MODULES.find(m => m.id === 'levels');
  levelsUi.install(ui);
  // Casa ha ancora il lucchetto di mezzo secondo fa: openUnlocked('casa') -> ui.guideOpen('home') -> clic sullo stesso
  // pulsante (js/ui/guide.js, openFeature). Qui il clic si rifà davvero, come nell'app.
  const casa = lockedButton('casa');
  let depth = 0;
  ui.guideOpen = () => { depth++; if (depth < 25) dom.click(casa); };
  const ev = dom.click(casa);
  assert.equal(depth, 0, `il foglio del lucchetto ha riaperto la funzione ${depth} volte`);
  assert.equal(ev.stopped, false, 'il tocco va al pulsante');
  assert.equal(ui.sheets.length, 0, 'niente foglio del lucchetto per una funzione aperta');
  // una funzione chiusa davvero: il foglio del lucchetto, e il tocco si ferma lì
  const cortile = lockedButton('cortile');
  const ev2 = dom.click(cortile);
  assert.equal(ev2.stopped, true);
  assert.equal(ui.sheets.length, 1);
  assert.equal(ui.sheets[0].kind, 'lv-lock');
  assert.match(ui.sheets[0].html, /Il cortile/);
});
