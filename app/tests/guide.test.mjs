// Novità: carte gentili, una alla volta, ognuna una volta sola per ciascuno.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import { FEATURES } from '../js/features/index.js';
import guide, * as G from '../js/features/guide.js';
import * as SH from '../js/features/shop.js';
import { QUIET } from '../server/core.js';

const at = (h, d = 15, mo = 0) => new Date(2026, mo, d, h).getTime();
const seen = guide.actions.seen;
function egg(t = at(9)) {
  const s = S.newGame(t, 5);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  s.tz = 'Europe/Rome';
  return s;
}
function hatched(t = at(9)) {
  const s = egg(t);
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
// Una vetrina senza leggendario, per non mescolare le carte "del momento" con quelle di base.
function plainWeek(s, from) {
  for (let d = 0; d < 400; d++) {
    const t = from + d * S.DAY;
    if (!SH.showcase(s, t).items.some(x => x.rarity === R.LEGENDARY)) return t;
  }
  throw new Error('nessuna settimana senza leggendario');
}

test('il modulo si registra, e "visto" è un\'azione silenziosa', () => {
  assert.ok(FEATURES.includes(guide));
  assert.ok(QUIET.has('guide.seen'));
  assert.ok(G.CATALOG.length >= 15);
  assert.equal(new Set(G.CATALOG.map(f => f.id)).size, G.CATALOG.length, 'id unici');
  for (const f of G.CATALOG) { assert.ok(f.label && f.desc && f.open, f.id); assert.ok(f.desc.length < 90, `${f.id}: una riga`); }
});

test('nessuna carta per l\'uovo o se manca il giocatore', () => {
  const s = egg();
  assert.equal(G.pickCard(s, at(10), 'a'), null);
  const h = hatched();
  assert.equal(G.pickCard(h, at(10), 'zz'), null);
});

test('appena nato: la prima carta è dargli da mangiare', () => {
  const s2 = hatched(at(9, 5, 0));
  const tt = at(9, 5, 0) + 10 * S.MIN;
  const c = G.pickCard(s2, tt, 'a');
  if (SH.showcase(s2, tt).items.some(x => x.rarity === R.LEGENDARY)) assert.match(c.id, /^shop\.leg\./);
  else assert.equal(c.id, 'feed');
  assert.equal(G.candidates(s2, tt, 'a').filter(x => !x.id.startsWith('shop.')).map(x => x.id)[0], 'feed');
});

test('visto si tiene per ciascuno, e una carta non torna più', () => {
  const t0 = at(9, 5);
  const s = hatched(t0);
  const t = t0 + 10 * S.MIN;
  const ids = G.candidates(s, t, 'a').map(c => c.id);
  assert.ok(seen(s, t, { id: ids[0], card: true }, 'a').ok);
  assert.ok(G.hasSeen(s, 'a', ids[0]));
  assert.ok(!G.hasSeen(s, 'b', ids[0]), 'l\'altra persona non l\'ha vista');
  assert.equal(G.pickCard(s, t + S.HOUR, 'b').id, ids[0]);
  // dopo la pausa, la carta successiva, mai la stessa
  const next = G.pickCard(s, t + G.GAP + 1, 'a');
  assert.ok(next && next.id !== ids[0]);
});

test('al massimo una carta ogni GAP: niente insistenza', () => {
  const t0 = at(9, 5);
  const s = hatched(t0);
  const t = t0 + 10 * S.MIN;
  const c = G.pickCard(s, t, 'a');
  seen(s, t, { id: c.id, card: true }, 'a');
  assert.equal(G.pickCard(s, t + 1, 'a'), null);
  assert.equal(G.pickCard(s, t + G.GAP - 1, 'a'), null);
  assert.ok(G.pickCard(s, t + G.GAP, 'a'));
  // aperto da "Tutte le funzioni" (senza card): segna visto ma non fa partire la pausa
  const s2 = hatched(t0);
  seen(s2, t, { id: 'feed' }, 'a');
  const c2 = G.pickCard(s2, t + 3 * S.HOUR, 'a');
  assert.ok(c2 && c2.id !== 'feed');
});

test('ordine e condizioni: le carte arrivano quando servono e spariscono se la funzione è già usata', () => {
  const t0 = at(9, 5);
  const s = hatched(t0);
  const base = (t) => G.candidates(s, t, 'a').map(c => c.id).filter(id => !id.includes('.'));
  assert.ok(!base(t0 + S.HOUR).includes('walk'), 'la passeggiata non subito');
  s.pet.counts.feed = 1;
  assert.ok(!base(t0 + S.HOUR).includes('feed'), 'ha già mangiato');
  const day3 = t0 + 3 * S.DAY;
  const ids = base(day3);
  assert.ok(ids.includes('walk'));
  assert.ok(ids.indexOf('home') < ids.indexOf('walk'), 'nell\'ordine del catalogo');
  s.walk = { walks: 2 };
  assert.ok(!base(day3).includes('walk'), 'è già uscito');
  // carte da fare in due: non con una persona sola
  const solo = hatched(t0);
  delete solo.players.b;
  assert.ok(!G.candidates(solo, t0 + 8 * S.DAY, 'a').some(c => c.id === 'duo' || c.id === 'sfilata' || c.id === 'notes'));
  // fuori casa: niente carte
  s.pet.away = { kind: 'walk', until: day3 + S.HOUR };
  assert.equal(G.pickCard(s, day3, 'a'), null);
});

test('livello di legame: carta dopo la festa, prima delle funzioni base', () => {
  const t0 = at(9, 5);
  const s = hatched(t0);
  s.bond = { lv: { a: { max: 2, cur: 2, at: {}, ack: 1, nick: null, nickAt: 0 } } };
  const t = plainWeek(s, t0 + S.HOUR);
  assert.ok(!G.candidates(s, t, 'a').some(c => c.id.startsWith('bond.')), 'non prima della festa del modulo');
  s.bond.lv.a.ack = 2;
  const c = G.pickCard(s, t, 'a');
  assert.equal(c.id, 'bond.2');
  assert.equal(c.open, 'lui');
  assert.ok(!G.candidates(s, t, 'b').some(x => x.id.startsWith('bond.')), 'il livello è di ciascuno');
  seen(s, t, { id: 'bond.2', card: true }, 'a');
  assert.ok(!G.candidates(s, t, 'a').some(x => x.id === 'bond.2' && !G.hasSeen(s, 'a', x.id)));
});

test('vetrina con un leggendario: una carta per quella settimana', () => {
  const t0 = at(9, 5);
  const s = hatched(t0);
  let t = null;
  for (let d = 0; d < 400 && !t; d++) {
    const x = t0 + d * S.DAY;
    if (SH.showcase(s, x).items.some(i => i.rarity === R.LEGENDARY)) t = x;
  }
  assert.ok(t, 'prima o poi capita');
  const wk = SH.weekOf(s, t);
  const c = G.pickCard(s, t, 'a');
  assert.equal(c.id, `shop.leg.${wk}`);
  assert.equal(c.open, 'shop');
  assert.ok(G.validId(c.id));
  seen(s, t, { id: c.id, card: true }, 'a');
  assert.ok(!(G.pickCard(s, t + G.GAP, 'a') || { id: '' }).id.startsWith('shop.leg'));
});

test('l\'azione valida gli id e non cresce all\'infinito', () => {
  const t = at(9, 5);
  const s = hatched(t);
  assert.equal(seen(s, t, { id: 'boh' }, 'a').ok, false);
  assert.equal(seen(s, t, { id: '<script>' }, 'a').ok, false);
  assert.equal(seen(s, t, { id: 'feed' }, 'nessuno').ok, false);
  assert.equal(seen(s, t, {}, 'a').ok, false);
  assert.ok(seen(s, t, { ids: ['feed', 'bath', 'nope'] }, 'a').ok);
  assert.deepEqual(Object.keys(G.seenBy(s, 'a')).sort(), ['bath', 'feed']);
  for (let i = 0; i < G.MAX_SEEN + 30; i++) G.markSeen(s, t + i, 'a', `shop.leg.${2000 + i}-W01`);
  assert.equal(Object.keys(G.seenBy(s, 'a')).length, G.MAX_SEEN);
  assert.equal(G.lastCardAt(s, 'a'), 0, 'senza card non parte la pausa');
});
