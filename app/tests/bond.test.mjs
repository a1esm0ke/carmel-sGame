// Modulo "bond": livelli di legame e generazioni.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import bond, { LEVELS, RULES, levelFor, levelOf, nickOf, sync, offerEligible, cleanNick, eldersOf } from '../js/features/bond.js';
import { trickState, unlocked as trickUnlocked } from '../js/features/tricks.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
const A = bond.actions;

function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
// Un adulto di 61 giorni, ben voluto da tutti e due, che ha imparato "Seduto".
function elderReady(seed = 5) {
  const s = hatched(seed);
  const t = s.pet.bornAt + 61 * S.DAY;
  Object.assign(s.pet, { form: 'coccolone', lastCareAt: t, lonely: 0, flags: {} });
  s.pet.bond = { a: 90, b: 85 };
  s.pet.tricks = { list: { seduto: { p: 100, best: 100, last: t, win: [], day: null, gain: 0, by: { a: 30 }, ok: 20, tries: 40, learnedAt: t - S.DAY, rusty: false } }, coinDay: null, coins: 0 };
  s.pet.eaten = { [S.SPECIES[s.pet.species].likes[1]]: 9 };
  s.t = t;
  return { s, t };
}

test('livelli: soglie 50, 80, 100 con isteresi', () => {
  assert.equal(levelFor(49.9, 0), 0);
  assert.equal(levelFor(50, 0), 1);
  assert.equal(levelFor(45, 1), 1, 'appena sotto la soglia resta');
  assert.equal(levelFor(41.9, 1), 0, 'sotto soglia meno isteresi scende');
  assert.equal(levelFor(45, 0), 0, 'non si sale con l\'isteresi');
  assert.equal(levelFor(100, 0), 3);
  assert.equal(levelFor(93, 3), 3);
  assert.equal(levelFor(91, 3), 2);
});

test('livelli: si sbloccano una volta, restano anche se il legame cala, finiscono nell\'album', () => {
  const s = hatched();
  const t = at(10);
  s.pet.bond.a = 81;
  const ups = sync(s, t);
  assert.deepEqual(ups.map(u => u.n), [1, 2]);
  assert.ok(s.firsts['bond.lv1.a'] && s.firsts['bond.lv2.a']);
  assert.match(s.log.find(e => /segue Ale ovunque/.test(e.text)).text, /Gnocco ora segue Ale ovunque/);
  assert.deepEqual(sync(s, t + S.MIN), [], 'niente doppioni');
  s.pet.bond.a = 77;
  sync(s, t + 2 * S.MIN);
  assert.equal(levelOf(s, 'a').cur, 2, 'isteresi');
  s.pet.bond.a = 30;
  sync(s, t + 3 * S.MIN);
  const L = levelOf(s, 'a');
  assert.equal(L.max, 2, 'lo sblocco resta');
  assert.equal(L.cur, 0);
  assert.equal(L.dropped, true);
  assert.equal(levelOf(s, 'b').max, 0);
});

test('livelli: il tick li vede salire con le cure, il telefono li festeggia una volta (seen)', () => {
  const s = hatched();
  s.pet.bond.a = 49;
  S.play(s, at(10), 'a');
  S.advance(s, at(10, 2));
  assert.equal(levelOf(s, 'a').max, 1);
  assert.equal(A.seen(s, at(10, 3), { n: 1 }, 'a').ok, true);
  assert.equal(A.seen(s, at(10, 3), { n: 1 }, 'a').ok, false, 'già festeggiato');
  assert.equal(A.seen(s, at(10, 3), { n: 2 }, 'a').ok, false, 'non ancora sbloccato');
  const msgs = bond.notify(s, { type: 'bond.seen', by: 'a', result: { ok: true, n: 1 } }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
  assert.equal(msgs[0].body, 'Gnocco ora segue Ale ovunque.');
});

test('regalo del mattino: solo dal livello 80, una volta al giorno, non prima delle 6, deterministico', () => {
  const s = hatched();
  assert.equal(bond.onVisit(s, at(8, 0, 16), 'a', 0), null, 'senza livello niente');
  s.pet.bond.a = 85;
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(bond.onVisit(s, at(4, 0, 17), 'a', 0), null, 'di notte no');
  const c0 = s.coins, p0 = JSON.stringify(s.pantry);
  const txt = bond.onVisit(s, at(7, 30, 17), 'a', 0);
  assert.equal(typeof txt, 'string');
  assert.ok(s.coins > c0 || JSON.stringify(s.pantry) !== p0, 'qualcosa è arrivato');
  assert.ok(s.log.some(e => e.kind === 'gift' && e.by === 'a'));
  assert.equal(bond.onVisit(s, at(9, 0, 17), 'a', 0), null, 'una volta al giorno');
  assert.equal(bond.onVisit(s, at(15, 0, 17), 'b', 0), null, 'Bea non ha il livello');
  assert.equal(typeof bond.onVisit(s, at(14, 0, 18), 'a', 0), 'string', 'il giorno dopo, anche di pomeriggio');
  // stessa partita, stesso regalo
  bond.onVisit(copy, at(4, 0, 17), 'a', 0);
  assert.equal(bond.onVisit(copy, at(7, 30, 17), 'a', 0), txt);
});

test('regalo del mattino: passa da S.visit come testo per il toast', () => {
  const s = hatched();
  s.pet.bond.b = 90;
  const v = S.visit(s, at(8, 0, 16), 'b');
  assert.equal(v.extras.length, 1);
});

test('nomignolo: solo per sé, solo a 100, al massimo 16 caratteri, resta se il legame cala', () => {
  const s = hatched();
  const t = at(10);
  s.pet.bond.a = 99;
  assert.equal(A.nickname(s, t, { name: 'Pulcino' }, 'a').ok, false);
  s.pet.bond.a = 100;
  assert.equal(A.nickname(s, t, { name: 'Pulcino', pid: 'b' }, 'a').ok, false, 'non per l\'altro');
  const r = A.nickname(s, t, { name: '  <Biscottino dolcissimo di casa>  ' }, 'a');
  assert.ok(r.ok);
  assert.equal(nickOf(s, 'a'), 'Biscottino dolci');
  assert.ok(nickOf(s, 'a').length <= 16);
  assert.ok(s.firsts['bond.nick.a']);
  assert.equal(nickOf(s, 'b'), null);
  assert.equal(A.nickname(s, t, { name: 'Orsetto' }, 'b').ok, false, 'Bea non è a 100');
  s.pet.bond.a = 40;
  sync(s, t + S.MIN);
  assert.equal(nickOf(s, 'a'), 'Biscottino dolci', 'resta');
  assert.ok(A.nickname(s, t + 2 * S.MIN, { name: '' }, 'a').ok, 'si può togliere');
  assert.equal(nickOf(s, 'a'), null);
  assert.equal(cleanNick('a\u0001b'), 'ab');
});

test('uovo nel giardino: condizioni', () => {
  const { s, t } = elderReady();
  assert.equal(offerEligible(s, t), true);
  s.pet.form = null; assert.equal(offerEligible(s, t), false, 'deve essere adulto'); s.pet.form = 'coccolone';
  s.pet.bond.b = 59; assert.equal(offerEligible(s, t), false, 'tutti e due sopra 60'); s.pet.bond.b = 85;
  assert.equal(offerEligible(s, s.pet.bornAt + 50 * S.DAY), false, 'almeno 60 giorni');
  s.bond = { lv: {}, gift: {}, elders: [], offer: null, lastOfferAt: t - 10 * S.DAY, nextOfferAt: 0 };
  assert.equal(offerEligible(s, t), false, 'non due proposte in 30 giorni');
});

function runDays(s, t0, days) {
  // Lo teniamo felice e curato mentre passano i giorni; si guarda solo l'uovo.
  for (let d = 0; d < days; d++) {
    for (let h = 0; h < 24; h += 2) {
      const t = t0 + d * S.DAY + h * S.HOUR;
      s.pet.lastCareAt = t; s.pet.lonely = 0; s.pet.flags = {}; s.pet.sick = false; s.pet.health = 100; s.pet.energy = 90; s.pet.full = 90;
      s.pet.asleep = false; s.pet.lightsOff = false; s.pet.bond.a = 90; s.pet.bond.b = 90;
      S.advance(s, t);
      if (s.bond && s.bond.offer) return s.bond.offer;
    }
  }
  return null;
}

test('uovo nel giardino: arriva un giorno, con poca probabilità, sempre uguale per la stessa partita', (tc) => {
  // dalla tappa 14 è spento (il nuovo uovo arriva dal matrimonio): qui lo si riaccende per provarlo
  RULES.offerOff = false;
  tc.after(() => { RULES.offerOff = true; });
  const a = elderReady(12), b = elderReady(12);
  const oa = runDays(a.s, a.t, 120), ob = runDays(b.s, b.t, 120);
  assert.ok(oa, 'prima o poi lo trova');
  assert.equal(oa.at, ob.at, 'deterministico');
  assert.ok(oa.at - a.t > S.DAY, 'non subito: è raro');
  const h = S.hourOf(oa.at);
  assert.ok(h >= 9 && h < 20, 'di giorno');
  assert.ok(a.s.log.some(e => /trovato un uovo nel giardino/.test(e.text)));
});

test('uovo nel giardino: "non ancora" lo fa sparire per 30 giorni', (tc) => {
  // dalla tappa 14 è spento (il nuovo uovo arriva dal matrimonio): qui lo si riaccende per provarlo
  RULES.offerOff = false;
  tc.after(() => { RULES.offerOff = true; });
  const { s, t } = elderReady(11);
  const o = runDays(s, t, 120);
  assert.ok(o);
  assert.ok(A.decline(s, o.at + S.MIN, {}, 'b').ok);
  assert.equal(s.bond.offer, null);
  assert.equal(s.phase, 'pet');
  const again = runDays(s, o.at + S.HOUR, 29);
  assert.equal(again, null, 'per 30 giorni niente');
  assert.equal(offerEligible(s, o.at + 31 * S.DAY), true);
});

test('uovo nel giardino: servono due sì, poi il nonno e un uovo che eredita', () => {
  const { s, t } = elderReady(7);
  s.bond = { lv: {}, gift: {}, elders: [], offer: { at: t, yes: {} }, family: null, nextOfferAt: 0, lastOfferAt: 0, offerDay: null };
  const fav = S.SPECIES[s.pet.species].likes[1];
  const sp = s.pet.species;
  const r1 = A.accept(s, t + S.MIN, {}, 'a');
  assert.ok(r1.ok);
  assert.equal(r1.step, 'waiting');
  assert.deepEqual(r1.yes, ['a']);
  assert.equal(s.phase, 'pet', 'ancora niente');
  assert.equal(A.accept(s, t + S.MIN, {}, 'a').ok, false, 'lo stesso sì non conta due volte');
  const n1 = bond.notify(s, { type: 'bond.accept', by: 'a', result: r1 }, ['b']);
  assert.match(n1[0].body, /Manca solo il tuo/);
  const r2 = A.accept(s, t + 2 * S.MIN, {}, 'b');
  assert.ok(r2.ok);
  assert.equal(r2.step, 'done');
  assert.equal(s.phase, 'egg');
  assert.equal(s.pet, null);
  const el = eldersOf(s);
  assert.equal(el.length, 1);
  assert.equal(el[0].name, 'Gnocco');
  assert.equal(el[0].species, sp);
  assert.equal(el[0].form, 'coccolone');
  assert.deepEqual(el[0].tricks, ['seduto']);
  assert.equal(el[0].fav, fav);
  assert.ok(el[0].traits.mark && el[0].traits.tint);
  const inh = s.egg.inherit;
  assert.equal(inh.from, 'Gnocco');
  assert.equal(inh.gen, 2);
  assert.equal(inh.trick, 'seduto');
  if (inh.species) assert.equal(s.egg.species, sp);
  assert.ok(s.firsts['bond.nonno']);
  assert.equal(s.bond.offer, null);
  assert.equal(offerEligible(s, t + 10 * S.DAY), false);

  // nasce il piccolo: segno di famiglia, il trucco a metà strada, il cibo preferito già noto
  const th = t + S.HOUR;
  for (let i = 0; i < 20; i++) { S.warmEgg(s, th, 1000, 'a'); S.warmEgg(s, th, 1000, 'b'); }
  S.hatch(s, th, 'Gnocchetto', 'b');
  const p = s.pet;
  assert.deepEqual({ from: p.family.from, gen: p.family.gen, mark: p.family.mark }, { from: 'Gnocco', gen: 2, mark: el[0].traits.mark });
  assert.equal(trickState(s, 'seduto').p, RULES.trickCarry);
  assert.equal(trickState(s, 'seduto').learnedAt, null);
  assert.equal(trickUnlocked(s, 'seduto'), true);
  if (S.SPECIES[p.species].likes.includes(fav)) assert.equal(p.known[fav], 'like');
  assert.ok(s.log.some(e => e.text === 'È nato Gnocchetto, figlio di Gnocco.'));
  assert.equal(s.firsts['bond.gen2'].text, 'La seconda generazione');
  // il nonno non ha bisogni: col tempo resta com'è
  S.advance(s, th + 3 * S.DAY);
  assert.deepEqual(eldersOf(s)[0], el[0]);
  assert.equal(levelOf(s, 'a').cur, 0, 'il legame col piccolo riparte');
});

test('la specie si eredita più spesso che no', () => {
  let same = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { s, t } = elderReady(seed * 13);
    s.bond = { offer: { at: t, yes: { a: t } } };
    const sp = s.pet.species;
    A.accept(s, t, {}, 'b');
    if (s.egg.species === sp) same++;
  }
  assert.ok(same >= 40, `stessa specie: ${same}/60`);
});

test('stato serializzabile in JSON', () => {
  const { s, t } = elderReady(3);
  s.pet.bond.a = 100;
  sync(s, t);
  A.nickname(s, t, { name: 'Stellina' }, 'a');
  bond.onVisit(s, t + S.HOUR, 'a', 0);
  s.bond.offer = { at: t, yes: {} };
  A.accept(s, t, {}, 'a'); A.accept(s, t, {}, 'b');
  const back = JSON.parse(JSON.stringify(s));
  assert.deepEqual(back.bond, s.bond);
  assert.deepEqual(back.egg, s.egg);
});
