// La collezione di carte (tappa 20): bustine del giorno, bonus di coppia, polvere di stelle, creare, regalare, momenti.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { QUIET as LIFE_QUIET } from '../js/features/life.js';
import collection, * as C from '../js/features/collection.js';
import * as R from '../js/rarity.js';

const A = collection.actions;
const T0 = new Date(2026, 4, 4, 9, 0).getTime();

function nest(seed = 7, players = 2) {
  const s = S.newGame(T0, seed);
  S.addPlayer(s, T0, 'a', 'Ale');
  if (players > 1) S.addPlayer(s, T0, 'b', 'Bea');
  return s;
}
function hatched(seed = 7) {
  const s = nest(seed);
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  return s;
}
const card = (id) => C.cardById(id);
const isSecretSp = (id) => { const c = card(id); return c.kind === 'specie' && c.secret; };

test('il modulo è registrato: azioni senza esperienza, ma solo "seen" è quiet per il server', () => {
  assert.ok(FEATURES.includes(collection));
  for (const a of ['open', 'craft', 'gift', 'seen']) assert.ok(LIFE_QUIET.has(`collection.${a}`), a);
  assert.deepEqual(collection.quiet, ['seen']);
  assert.equal(C.TOTAL(), 82);
});

test('bustine deterministiche: stesso seme, stesse carte', () => {
  const s1 = nest(123), s2 = nest(123);
  const r1 = A.open(s1, T0, {}, 'a'), r2 = A.open(s2, T0, {}, 'a');
  assert.ok(r1.ok && r2.ok);
  assert.deepEqual(r1.cards, r2.cards);
  assert.equal(s1.seed, s2.seed);
  const s3 = nest(124);
  const many1 = [], many3 = [];
  for (let i = 0; i < 5; i++) { many1.push(...C.rollPack(s1)); many3.push(...C.rollPack(s3)); }
  assert.notDeepEqual(many1, many3, 'semi diversi, bustine diverse');
});

test('5 carte con gli slot garantiti, mai momenti né la specie segreta non nata, mai doppie nella stessa bustina', () => {
  const s = nest(99);
  const seenTier = {};
  let legend = 0;
  for (let i = 0; i < 3000; i++) {
    const p = C.rollPack(s);
    assert.equal(p.length, 5);
    assert.equal(new Set(p).size, 5, 'niente doppioni nella stessa bustina');
    const ranks = p.map(id => R.rank(card(id).rarity));
    assert.ok(ranks.filter(r => r <= 1).length >= 3, 'tre carte dalla fascia comune/non comune');
    assert.ok(ranks.filter(r => r >= 2).length >= 1, 'almeno una rara');
    assert.deepEqual([...ranks].sort((a, b) => a - b), ranks, 'dalla meno rara alla più rara');
    for (const id of p) {
      const c = card(id);
      assert.ok(c, id);
      assert.notEqual(c.kind, 'momento');
      assert.ok(!c.noPack);
      assert.ok(!isSecretSp(id), 'Stellino non è nato qui');
      seenTier[c.rarity] = (seenTier[c.rarity] || 0) + 1;
      if (c.rarity === R.LEGENDARY) legend++;
    }
  }
  for (const k of R.ORDER) assert.ok(seenTier[k] > 0, `esce anche ${k}`);
  // ~2% delle bustine ha un leggendario: su 3000, tra 30 e 100
  assert.ok(legend > 30 && legend < 100, `leggendari: ${legend}`);
});

test('la specie segreta entra nelle bustine solo dopo che è nata nel nido', () => {
  const s = nest(5);
  assert.ok(!C.bornHere(s, 'stellino'));
  assert.ok(!C.craftable(s, 'sp:stellino:base'));
  assert.ok(C.packPool(s).every(c => !c.secret));
  s.life = { species: { stellino: { n: 0, first: null, seen: T0 } } };
  assert.ok(!C.bornHere(s, 'stellino'), 'visto non vuol dire nato');
  s.life.species.stellino.n = 1;
  assert.ok(C.bornHere(s, 'stellino'));
  let found = 0;
  for (let i = 0; i < 3000; i++) found += C.rollPack(s).filter(isSecretSp).length;
  assert.ok(found > 0, 'ora Stellino può uscire');
  // anche dai nidi di prima: una tomba basta
  const old = nest(5);
  old.graves.push({ name: 'Lumino', species: 'stellino', bornAt: 0, diedAt: 1 });
  assert.ok(C.bornHere(old, 'stellino'));
});

test('bustina del giorno: una al giorno, il giorno dopo torna (e non si accumula)', () => {
  const s = nest(11);
  let L = C.packsLeft(s, T0, 'a');
  assert.equal(L.free, 1);
  assert.equal(L.bonus, 0);
  assert.ok(L.nextAt > T0);
  assert.notEqual(S.dateKey(L.nextAt, s.tz), S.dateKey(T0, s.tz));
  assert.equal(S.dateKey(L.nextAt - S.MIN, s.tz), S.dateKey(T0, s.tz), 'nextAt è la prossima mezzanotte');
  const r = A.open(s, T0, {}, 'a');
  assert.ok(r.ok);
  assert.equal(r.which, 'free');
  assert.equal(r.cards.length, 5);
  assert.equal(r.fresh.length, 5, 'la prima bustina è tutta nuova');
  assert.equal(r.dust, 0);
  assert.deepEqual(r.left, { free: 0, bonus: 0 });
  assert.equal(A.open(s, T0 + S.HOUR, {}, 'a').ok, false, 'per oggi basta');
  assert.equal(C.packsLeft(s, T0 + S.HOUR, 'a').free, 0);
  // l'altro ha la sua
  assert.ok(A.open(s, T0 + S.HOUR, {}, 'b').ok);
  // il giorno dopo
  const t1 = T0 + S.DAY;
  assert.equal(C.packsLeft(s, t1, 'a').free, 1);
  assert.ok(A.open(s, t1, {}, 'a').ok);
  assert.equal(A.open(s, t1, {}, 'a').ok, false);
  // tre giorni senza aprire: sempre e solo una
  const t4 = T0 + 4 * S.DAY;
  assert.deepEqual([C.packsLeft(s, t4, 'a').free, C.packsLeft(s, t4, 'a').bonus], [1, 0]);
  assert.ok(A.open(s, t4, {}, 'a').ok);
  assert.equal(A.open(s, t4, {}, 'a').ok, false);
  assert.equal(C.collectionOf(s, 'a').opened, 3);
  // chi non è del nido no
  assert.equal(A.open(s, t4, {}, 'zz').ok, false);
  assert.equal(A.open(s, t4, {}, undefined).ok, false);
  assert.equal(A.open(s, t4 + S.DAY, 'boh', 'a').ok, false, 'argomenti non validi');
});

test('bustina bonus: solo se oggi vi siete presi cura di lui tutti e due', () => {
  const s = hatched(21);
  const t = T0 + 2 * S.HOUR;
  S.advance(s, t);
  S.care(s, t, 'a', 1);
  assert.ok(A.open(s, t, {}, 'a').ok);
  let L = C.packsLeft(s, t, 'a');
  assert.equal(L.bonus, 0);
  assert.equal(L.bonusWaiting, true, 'manca la cura di Bea');
  const no = A.open(s, t, {}, 'a');
  assert.equal(no.ok, false);
  assert.match(no.say, /tutti e due/);
  S.care(s, t + S.MIN, 'b', 1);
  L = C.packsLeft(s, t + S.MIN, 'a');
  assert.equal(L.bonus, 1);
  assert.equal(L.bonusWaiting, false);
  const r = A.open(s, t + S.MIN, {}, 'a');
  assert.ok(r.ok);
  assert.equal(r.which, 'bonus');
  assert.equal(A.open(s, t + 2 * S.MIN, {}, 'a').ok, false, 'massimo 1 + 1 al giorno');
  // anche Bea ha la sua bustina del giorno e la sua bonus
  assert.ok(A.open(s, t + 2 * S.MIN, {}, 'b').ok);
  assert.equal(A.open(s, t + 2 * S.MIN, {}, 'b').which, 'bonus');
  // la cura di ieri non vale oggi
  const t1 = T0 + S.DAY + S.HOUR;
  S.advance(s, t1);
  Object.assign(s.pet, { full: 80, clean: 80, mood: 70, health: 90, sick: false, poops: [] });
  S.care(s, t1, 'a', 0);
  s.life.day = { key: S.dateKey(T0, s.tz), xp: 0, by: {}, duo: true };
  assert.equal(C.packsLeft(s, t1, 'a').bonus, 0);
  // il bonus di coppia di life.js (s.life.day.duo di oggi) vale come cura in due
  s.life.day = { key: S.dateKey(t1, s.tz), xp: 30, by: { a: 10, b: 20 }, duo: true };
  assert.equal(C.packsLeft(s, t1, 'a').bonus, 1);
  // con un solo giocatore la bonus non c'è
  const solo = nest(3, 1);
  solo.careDay = { a: S.dateKey(T0, solo.tz) };
  assert.equal(C.packsLeft(solo, T0, 'a').bonus, 0);
  assert.ok(A.open(solo, T0, {}, 'a').ok);
  assert.match(A.open(solo, T0, {}, 'a').say, /domani/);
});

test('doppioni → polvere di stelle per rarità (la copia resta)', () => {
  const s = nest(31);
  const b = (s.collection = { by: { a: { cards: {}, dust: 0 } }, log: [] }).by.a;
  for (const c of C.packPool(s)) b.cards[c.id] = 1;
  const r = A.open(s, T0, {}, 'a');
  assert.ok(r.ok);
  assert.deepEqual(r.fresh, []);
  const want = r.cards.reduce((n, id) => n + C.dustValue(card(id).rarity), 0);
  assert.equal(r.dust, want);
  assert.equal(C.collectionOf(s, 'a').dust, want);
  for (const id of r.cards) assert.equal(C.countIn(s, 'a', id), 2);
  assert.equal(C.dustValue('comune'), C.DUST.comune);
  assert.ok(C.dustValue('leggendario') > C.dustValue('rarissimo'));
  assert.ok(C.dustValue('rarissimo') > C.dustValue('epico') && C.dustValue('epico') > C.dustValue('raro'));
  assert.equal(C.dustValue('boh'), C.DUST.comune);
});

test('creare: costa polvere per rarità, solo carte mancanti, mai momenti né la segreta', () => {
  const s = nest(41);
  const id = 'sp:rocco:holo';
  const cost = C.craftCost(card(id).rarity);
  assert.equal(cost, C.dustValue(card(id).rarity) * C.RULES.craftMult);
  assert.equal(A.craft(s, T0, { id }, 'a').ok, false, 'niente polvere');
  assert.equal(C.canCraft(s, 'a', id), false);
  assert.match(C.craftCheck(s, 'a', id).why, /Servono/);
  s.collection = { by: { a: { cards: {}, dust: cost + 7 } }, log: [] };
  assert.ok(C.canCraft(s, 'a', id));
  const r = A.craft(s, T0, { id }, 'a');
  assert.ok(r.ok);
  assert.equal(r.cost, cost);
  assert.equal(C.collectionOf(s, 'a').dust, 7);
  assert.equal(C.countIn(s, 'a', id), 1);
  assert.equal(A.craft(s, T0, { id }, 'a').ok, false, 'ce l\'hai già');
  s.collection.by.a.dust = 1e6;
  assert.equal(A.craft(s, T0, { id: 'momento:nascita' }, 'a').ok, false, 'i momenti no');
  assert.equal(A.craft(s, T0, { id: 'sp:stellino:base' }, 'a').ok, false, 'la segreta non è nata');
  assert.equal(A.craft(s, T0, { id: 'sp:pizza:base' }, 'a').ok, false);
  assert.equal(A.craft(s, T0, { id: 42 }, 'a').ok, false);
  assert.equal(A.craft(s, T0, {}, 'a').ok, false);
  assert.equal(A.craft(s, T0, null, 'a').ok, false);
  assert.equal(A.craft(s, T0, { id: 'luogo:lago' }, 'zz').ok, false);
  assert.ok(A.craft(s, T0, { id: 'luogo:lago' }, 'a').ok);
  assert.equal(s.collection.log.filter(e => e.kind === 'craft').length, 2);
});

test('regalare: una copia all\'altro, con avviso; il momento unico resta tuo', () => {
  const s = nest(51);
  const solo = nest(52, 1);
  solo.collection = { by: { a: { cards: { 'luogo:parco': 2 } } }, log: [] };
  assert.equal(A.gift(solo, T0, { id: 'luogo:parco' }, 'a').ok, false, 'nessuno a cui regalarla');
  s.collection = { by: { a: { cards: { 'luogo:parco': 2, 'luogo:lago': 1, 'momento:nascita': 1 }, dust: 0 } }, log: [] };
  assert.equal(A.gift(s, T0, { id: 'luogo:notte' }, 'a').ok, false, 'non ce l\'hai');
  assert.equal(A.gift(s, T0, { id: 'momento:nascita' }, 'a').ok, false, 'un momento solo non si regala');
  assert.equal(C.canGift(s, 'a', 'momento:nascita'), false);
  assert.equal(A.gift(s, T0, { id: 'boh' }, 'a').ok, false);
  assert.equal(A.gift(s, T0, { id: ['luogo:parco'] }, 'a').ok, false);
  assert.equal(A.gift(s, T0, { id: 'luogo:parco' }, 'zz').ok, false);
  assert.ok(C.canGift(s, 'a', 'luogo:parco'));
  const r = A.gift(s, T0, { id: 'luogo:parco' }, 'a');
  assert.ok(r.ok);
  assert.equal(r.to, 'b');
  assert.equal(r.from, 'a');
  assert.equal(r.fresh, true);
  assert.equal(C.countIn(s, 'a', 'luogo:parco'), 1);
  assert.equal(C.countIn(s, 'b', 'luogo:parco'), 1);
  assert.equal(C.collectionOf(s, 'b').dust, 0, 'il regalo non fa polvere');
  assert.equal(C.collectionOf(s, 'a').gifts, 1);
  // l'unica copia di una carta normale si può regalare
  assert.ok(A.gift(s, T0, { id: 'luogo:lago' }, 'a').ok);
  assert.equal(C.countIn(s, 'a', 'luogo:lago'), 0);
  assert.equal(C.collectionOf(s, 'a').cards['luogo:lago'], undefined);
  // due copie di un momento: una si può regalare
  s.collection.by.a.cards['momento:nascita'] = 2;
  assert.ok(A.gift(s, T0, { id: 'momento:nascita' }, 'a').ok);
  // le novità di Bea, e la notifica push
  const news = C.unseen(s, 'b');
  assert.equal(news.length, 3);
  assert.ok(news.every(e => e.kind === 'gift' && e.to === 'b' && e.pid === 'a'));
  assert.equal(C.unseen(s, 'a').length, 0, 'i miei regali non sono novità per me');
  const ev = { type: 'collection.gift', by: 'a', result: r, at: T0 };
  const push = collection.notify(s, ev, ['b']);
  assert.equal(push.length, 1);
  assert.equal(push[0].pid, 'b');
  assert.match(push[0].body, /Ale/);
  assert.deepEqual(collection.notify(s, ev, []), [], 'se ha l\'app aperta niente push');
  assert.ok(A.seen(s, T0, { n: news[1].n }, 'b').ok);
  assert.equal(C.unseen(s, 'b').length, 1);
  assert.ok(A.seen(s, T0, {}, 'b').ok);
  assert.equal(C.unseen(s, 'b').length, 0);
  assert.equal(A.seen(s, T0, { n: -1 }, 'b').ok, false);
  assert.equal(A.seen(s, T0, { n: 'x' }, 'b').ok, false);
});

test('momenti: a tutti e due, una volta sola (nascita subito, poi le prime volte)', () => {
  const s = hatched(61);
  for (const pid of ['a', 'b']) assert.equal(C.countIn(s, pid, 'momento:nascita'), 1, 'nascita appena nato');
  const first = s.collection.log.filter(e => e.kind === 'momento');
  assert.equal(first.length, 1);
  assert.deepEqual(first[0].pids.sort(), ['a', 'b']);
  assert.equal(C.unseen(s, 'a').length, 1);
  // la prima ricetta: arriva al prossimo minuto simulato
  S.firstTime(s, 'cook.prima', T0 + S.MIN, 'La prima ricetta: test');
  S.advance(s, T0 + 3 * S.MIN);
  for (const pid of ['a', 'b']) assert.equal(C.countIn(s, pid, 'momento:prima-ricetta'), 1);
  // tanto tempo dopo, niente doppioni
  S.advance(s, T0 + 3 * S.HOUR);
  collection.onAction(s, T0 + 3 * S.HOUR);
  for (const pid of ['a', 'b']) {
    assert.equal(C.countIn(s, pid, 'momento:nascita'), 1);
    assert.equal(C.countIn(s, pid, 'momento:prima-ricetta'), 1);
  }
  assert.equal(s.collection.log.filter(e => e.kind === 'momento').length, 2);
  // le bustine non li danno mai
  assert.equal(C.countIn(s, 'a', 'momento:prima-foto'), 0);
});

test('momenti: chi arriva dopo li riceve anche lui (solo lui)', () => {
  const s = S.newGame(T0, 71);
  S.addPlayer(s, T0, 'a', 'Ale');
  s.firsts.foto = { at: T0, text: 'La prima foto insieme' };
  C.grantMoments(s, T0);
  assert.equal(C.countIn(s, 'a', 'momento:prima-foto'), 1);
  S.addPlayer(s, T0 + S.MIN, 'b', 'Bea');
  C.grantMoments(s, T0 + S.MIN);
  assert.equal(C.countIn(s, 'b', 'momento:prima-foto'), 1);
  const log = s.collection.log.filter(e => e.kind === 'momento');
  assert.deepEqual(log.map(e => e.pids), [['a'], ['b']]);
});

test('progressi: carte diverse, per set', () => {
  const s = nest(81);
  let p = C.progress(s, 'a');
  assert.equal(p.have, 0);
  assert.equal(p.total, 82);
  assert.equal(Object.values(p.bySet).reduce((n, x) => n + x.total, 0), 82);
  assert.deepEqual(Object.keys(p.bySet), C.SETS.map(x => x.id));
  assert.equal(p.bySet.momenti.total, C.MOMENTS.length);
  assert.equal(p.bySet.luoghi.total, C.PLACES.length);
  s.collection = { by: { a: { cards: { 'sp:briciola:base': 3, 'sp:briciola:holo': 1, 'luogo:casa': 1, 'momento:nascita': 1, 'luogo:lago': 0 } } } };
  p = C.progress(s, 'a');
  assert.equal(p.have, 4);
  assert.deepEqual(p.bySet.specie, { have: 1, total: Object.keys(S.SPECIES).length });
  assert.equal(p.bySet.holo.have, 1);
  assert.equal(p.bySet.luoghi.have, 1);
  assert.equal(p.bySet.momenti.have, 1);
  assert.equal(C.progress(s, 'b').have, 0);
});

test('salvataggi vecchi: senza s.collection (o rovinata) tutto funziona', () => {
  const s = nest(91);
  delete s.collection;
  const d = C.collectionOf(s, 'a');
  assert.deepEqual({ ...d, cards: { ...d.cards } }, { cards: {}, dust: 0, day: null, free: 0, bonus: 0, opened: 0, gifts: 0, seen: 0 });
  assert.equal(s.collection, undefined, 'leggere non crea niente');
  assert.equal(C.packsLeft(s, T0, 'a').free, 1);
  assert.equal(C.progress(s, 'a').have, 0);
  assert.deepEqual(C.unseen(s, 'a'), []);
  assert.equal(C.canCraft(s, 'a', 'luogo:casa'), false);
  assert.equal(C.canGift(s, 'a', 'luogo:casa'), false);
  assert.ok(A.open(s, T0, {}, 'a').ok);
  assert.equal(C.progress(s, 'a').have, 5);
  // rovinata
  for (const bad of ['x', 7, [], { by: 'x', log: 'y' }, { by: { a: null } }, { by: { a: { cards: 'z', dust: -3, free: 'q' } } }]) {
    const t = nest(92);
    t.collection = bad;
    assert.ok(C.collectionOf(t, 'a'));
    const r = A.open(t, T0, {}, 'a');
    assert.ok(r.ok, JSON.stringify(bad));
    assert.equal(C.collectionOf(t, 'a').dust >= 0, true);
    assert.equal(C.progress(t, 'a').have, 5);
  }
  // un nido vecchio con un cucciolo già nato: la carta "È nato!" arriva al primo minuto
  const old = hatched(93);
  delete old.collection;
  delete old.firsts.nascita;
  S.advance(old, T0 + 2 * S.MIN);
  assert.equal(C.countIn(old, 'a', 'momento:nascita'), 1);
  assert.equal(C.countIn(old, 'b', 'momento:nascita'), 1);
});
