// Il blackjack (tappa 30): lui fa il banco. Regole classiche (il banco sta su ogni 17, blackjack 3:2, carta, stai,
// raddoppia, dividi), alla europea (la seconda carta del banco arriva alla fine; con il suo blackjack si perde solo la
// puntata iniziale), fiches finte del tavolo (niente zampette: né puntate, né perse, né vinte), due telefoni allo stesso tavolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { QUIET as LIFE_QUIET, xpFor } from '../js/features/life.js';
import bj, * as BJ from '../js/features/blackjack.js';
import * as LV from '../js/features/levels.js';
import * as G from '../js/features/guide.js';
import { Room, QUIET, lightPatch } from '../server/core.js';
import * as D from '../js/ui/deck.js';

const ACT = bj.actions;
const T0 = Date.UTC(2026, 10, 20, 10); // le 11 a Roma
function nest(two = true, seed = 5, t = T0) {
  const s = S.newGame(t, seed);
  s.tz = 'Europe/Rome';
  S.addPlayer(s, t, 'a', 'Ale');
  if (two) S.addPlayer(s, t, 'b', 'Sam');
  for (let i = 0; i < 40; i++) { S.warmEgg(s, t, 1000, 'a'); if (two) S.warmEgg(s, t, 1000, 'b'); }
  s.egg.ready = true;
  S.hatch(s, t, 'Gnocco', 'a');
  s.pet.energy = 90; s.pet.full = 90; s.pet.mood = 50;
  return s;
}
// La carta: valore r (1 = asso, 11-13 figure), seme su (0 cuori, 1 quadri, 2 fiori, 3 picche), mazzo d.
const C = (r, su = 0, d = 0) => d * 52 + su * 13 + (r - 1);
// Il sabot truccato: le prossime carte, nell'ordine in cui escono (sotto, abbastanza re da non rimescolare).
function rig(s, draws) {
  const g = BJ.tableOf(s);
  g.shoe = [...Array(60).fill(C(13, 3, 3)), ...draws.slice().reverse()];
}
const table = (s) => BJ.tableOf(s);
function sit(s, t, ...pids) { for (const p of pids) assert.equal(ACT.sit(s, t, {}, p).ok, true); return table(s); }
const mv = (s, t, kind, pid) => { const g = table(s), i = BJ.activeHand(g, pid); return ACT[kind](s, t, { id: g.id, h: i, n: g.hands[pid][i].c.length }, pid); };

test('registrato: azioni del server, mosse quiet, niente esperienza a raffica, guida e livelli', () => {
  assert.ok(FEATURES.includes(bj));
  for (const a of ['sit', 'leave', 'bet', 'deal', 'hit', 'stand', 'double', 'split', 'hurry']) assert.ok(LIFE_QUIET.has(`blackjack.${a}`), a);
  for (const a of ['bet', 'hit', 'stand', 'double', 'split', 'deal', 'hurry']) assert.ok(QUIET.has(`blackjack.${a}`), a);
  assert.ok(!QUIET.has('blackjack.sit') && !QUIET.has('blackjack.leave'), 'sedersi e alzarsi si salvano subito');
  assert.ok(G.FEATURE.blackjack && G.FEATURE.blackjack.open === 'blackjack' && G.FEATURE.blackjack.lock === 'blackjack' && G.validId('blackjack'));
  assert.equal(LV.UNLOCK.blackjack.level, 3);
  for (const a of ['sit', 'bet', 'deal', 'hit', 'stand', 'double', 'split', 'hurry']) assert.equal(LV.featureOf(`blackjack.${a}`, {}), 'blackjack');
  assert.equal(LV.featureOf('blackjack.leave', {}), null, 'alzarsi dal tavolo non si chiude mai');
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(read('js/ui/index.js'), /import blackjack from '\.\/blackjack\.js'/);
  for (const f of ['js/features/blackjack.js', 'js/ui/blackjack.js', 'js/ui/deck.js']) assert.match(read('index.html'), new RegExp(`<link rel="modulepreload" href="${f.replace(/\./g, '\\.')}">`));
});

test('il valore delle mani: assi morbidi, blackjack, 3:2 arrotondato in su, il banco sta su ogni 17', () => {
  assert.deepEqual(BJ.handValue([C(1), C(6)]), { total: 17, soft: true });
  assert.deepEqual(BJ.handValue([C(1), C(6), C(10)]), { total: 17, soft: false });
  assert.deepEqual(BJ.handValue([C(1), C(1), C(9)]), { total: 21, soft: true });
  assert.equal(BJ.handValue([C(13), C(12), C(2)]).total, 22);
  assert.ok(BJ.isNatural([C(1), C(12)]) && BJ.isNatural([C(10), C(1, 3)]));
  assert.ok(!BJ.isNatural([C(10), C(5), C(6)]));
  assert.equal(BJ.payOf('bj', 10), 25); assert.equal(BJ.payOf('bj', 30), 75); assert.equal(BJ.payOf('bj', 50), 125);
  assert.equal(BJ.payOf('win', 20), 40); assert.equal(BJ.payOf('push', 20), 20); assert.equal(BJ.payOf('lose', 20), 0);
  assert.equal(BJ.dealerHits([C(1), C(6)]), false, 'sta anche sul 17 morbido');
  assert.equal(BJ.dealerHits([C(10), C(6)]), true);
  assert.equal(BJ.dealerHits([C(10), C(7)]), false);
});

test('il sabot: quattro mazzi mescolati con S.rnd (deterministico), si rimescola sotto le 52 carte', () => {
  const a = nest(), b = nest();
  const ga = sit(a, T0, 'a'), gb = sit(b, T0, 'a');
  assert.equal(ga.shoe.length, 208);
  assert.equal(new Set(ga.shoe).size, 208);
  assert.deepEqual(ga.shoe, gb.shoe, 'stesso seme, stesso sabot');
  ga.shoe = ga.shoe.slice(0, 40);
  assert.equal(ACT.bet(a, T0 + 1000, { id: ga.id, amount: 10 }, 'a').ok, true);
  assert.ok(ga.shoe.length > 190, 'rimescolato prima di dare');
  assert.equal(ga.shuffles, 2);
});

test('da soli: punti, carte, stai; il banco tira fino a 17 e sballa; le fiches salgono, le zampette no', () => {
  const s = nest(false);
  let t = T0 + 1000;
  const g = sit(s, t, 'a');
  assert.equal(BJ.chipsLeft(s, t, 'a'), 100);
  rig(s, [C(10), C(6, 2), C(12), C(9, 1), C(8, 3)]);
  const coins0 = s.coins;
  const r = ACT.bet(s, t, { id: g.id, amount: 20 }, 'a');
  assert.equal(r.ok, true); assert.equal(r.dealt, true);
  assert.equal(g.status, 'play');
  assert.deepEqual(g.hands.a[0].c, [C(10), C(12)]);
  assert.deepEqual(g.dealer, [C(6, 2)], 'una carta sola: la seconda arriva alla fine');
  assert.equal(BJ.chipsLeft(s, t, 'a'), 80);
  t += 2000;
  const end = mv(s, t, 'stand', 'a');
  assert.equal(end.ok, true); assert.equal(end.ended, true);
  assert.deepEqual(g.dealer, [C(6, 2), C(9, 1), C(8, 3)]);
  assert.equal(end.dealerValue, 23);
  assert.deepEqual(end.out.a, { net: 20, pay: 40, staked: 20, res: ['win'] });
  assert.equal(BJ.chipsLeft(s, t, 'a'), 120);
  assert.equal(s.coins, coins0, 'il blackjack non dà zampette: le fiches sono finte');
  assert.equal(end.coins, undefined);
  assert.equal(g.status, 'done');
  assert.equal(s.blackjack.best, undefined, 'niente record di fiches');
  assert.ok(s.firsts.blackjack, 'la prima mano nell\'album');
  assert.equal(BJ.handsPlayed(s), 1);
});

test('il banco sta sul 17 morbido; il blackjack paga 3:2 e il banco non tira se non serve', () => {
  const s = nest(false);
  const g = sit(s, T0, 'a');
  rig(s, [C(10), C(1, 2), C(8), C(6, 1)]);
  ACT.bet(s, T0, { id: g.id, amount: 10 }, 'a');
  const r = mv(s, T0 + 1000, 'stand', 'a');
  assert.deepEqual(g.dealer, [C(1, 2), C(6, 1)], 'asso + 6: sta');
  assert.deepEqual(r.out.a.res, ['win']);
  // blackjack servito: la mano finisce subito, il banco gira la sua carta e basta
  rig(s, [C(1), C(9, 2), C(13), C(7, 1)]);
  const before = BJ.chipsLeft(s, T0, 'a');
  const b = ACT.bet(s, T0 + 2000, { id: g.id, amount: 30 }, 'a');
  assert.equal(b.ok, true); assert.equal(b.ended, true, 'nessuna mossa da fare');
  assert.deepEqual(g.dealer, [C(9, 2), C(7, 1)], '16, ma non tira: c\'era solo un blackjack');
  assert.deepEqual(b.out.a.res, ['bj']);
  assert.equal(b.out.a.pay, 75);
  assert.equal(BJ.chipsLeft(s, T0, 'a'), before - 30 + 75);
  assert.equal(b.out.a.paws, undefined);
  assert.ok(s.firsts['blackjack.bj']);
});

test('alla europea: con il blackjack del banco si perde solo la puntata iniziale (raddoppio e divisione tornano)', () => {
  const s = nest(false);
  const g = sit(s, T0, 'a');
  rig(s, [C(5), C(1, 2), C(6), C(13), C(12, 1)]);
  ACT.bet(s, T0, { id: g.id, amount: 20 }, 'a');
  const d = mv(s, T0 + 500, 'double', 'a');
  assert.equal(d.ok, true); assert.equal(d.ended, true);
  assert.equal(g.hands.a[0].bet, 40);
  assert.equal(g.dealerBj, true);
  assert.equal(d.out.a.net, -20, 'perde 20, non 40');
  assert.equal(BJ.chipsLeft(s, T0, 'a'), 80);
  // divisione e blackjack del banco: la seconda mano torna indietro
  rig(s, [C(8), C(10, 2), C(8, 1), C(3), C(9, 3), C(1, 1)]);
  ACT.bet(s, T0 + 1000, { id: g.id, amount: 10 }, 'a');
  assert.equal(mv(s, T0 + 1500, 'split', 'a').ok, true);
  assert.equal(mv(s, T0 + 1600, 'stand', 'a').ok, true);
  const e = mv(s, T0 + 1700, 'stand', 'a');
  assert.equal(e.ended, true);
  assert.deepEqual(e.out.a.res, ['lose', 'back']);
  assert.equal(e.out.a.net, -10);
});

test('raddoppia e dividi: una carta sola, servono le fiches, una divisione sola, assi con una carta a testa', () => {
  const s = nest(false);
  const g = sit(s, T0, 'a');
  // divisione degli 8: la prima mano fa 21 con una carta (si ferma da sola), la seconda sta su 18
  rig(s, [C(8), C(10, 2), C(8, 1), C(3), C(13, 1), C(13, 2), C(7, 3)]);
  ACT.bet(s, T0, { id: g.id, amount: 10 }, 'a');
  assert.ok(BJ.canSplit(s, T0, g, 'a'));
  const sp = mv(s, T0 + 100, 'split', 'a');
  assert.equal(sp.ok, true);
  assert.equal(g.hands.a.length, 2);
  assert.deepEqual(g.hands.a.map(h => h.c), [[C(8), C(3)], [C(8, 1), C(13, 1)]]);
  assert.equal(BJ.chipsLeft(s, T0, 'a'), 80);
  assert.ok(!BJ.canSplit(s, T0, g, 'a'), 'una volta sola');
  assert.equal(mv(s, T0 + 200, 'hit', 'a').ok, true); // 8 + 3 + K = 21: ferma da sola
  assert.equal(BJ.activeHand(g, 'a'), 1);
  const end = mv(s, T0 + 300, 'stand', 'a');
  assert.deepEqual(end.out.a.res, ['win', 'win'], 'il banco fa 17');
  assert.equal(end.out.a.net, 20);
  // gli assi divisi: una carta a testa e basta; 21 dopo la divisione non è blackjack
  rig(s, [C(1), C(9, 2), C(1, 1), C(13), C(5), C(8, 1)]);
  ACT.bet(s, T0 + 1000, { id: g.id, amount: 10 }, 'a');
  const a = mv(s, T0 + 1100, 'split', 'a');
  assert.equal(a.ended, true, 'gli assi divisi sono subito finiti');
  assert.deepEqual(g.dealer, [C(9, 2), C(8, 1)]);
  assert.deepEqual(a.out.a.res, ['win', 'lose'], 'asso + K dopo la divisione: 21 che paga 1:1; asso + 5 = 16 perde contro 17');
  assert.equal(a.out.a.net, 0);
  // raddoppio: una carta e la mano è finita; non con tre carte; non senza fiches
  rig(s, [C(5), C(9, 2), C(4), C(2), C(10, 1), C(8, 3)]);
  ACT.bet(s, T0 + 2000, { id: g.id, amount: 10 }, 'a');
  assert.ok(BJ.canDouble(s, T0, g, 'a'));
  assert.equal(mv(s, T0 + 2100, 'hit', 'a').ok, true);
  assert.ok(!BJ.canDouble(s, T0, g, 'a'));
  const no = ACT.double(s, T0 + 2200, { id: g.id, h: 0, n: 3 }, 'a');
  assert.equal(no.ok, false);
  assert.match(no.say, /prime due carte/);
  assert.equal(ACT.split(s, T0 + 2200, { id: g.id, h: 0, n: 3 }, 'a').ok, false);
});

test('i doppi invii e le mosse sbagliate non contano', () => {
  const s = nest(false);
  const g = sit(s, T0, 'a');
  rig(s, [C(2), C(9, 2), C(3), C(4), C(5), C(10, 3)]);
  ACT.bet(s, T0, { id: g.id, amount: 10 }, 'a');
  assert.equal(ACT.bet(s, T0, { id: g.id, amount: 10 }, 'a').ok, false, 'già in gioco');
  assert.equal(ACT.hit(s, T0, { id: g.id, h: 0, n: 2 }, 'a').ok, true);
  const again = ACT.hit(s, T0, { id: g.id, h: 0, n: 2 }, 'a');
  assert.equal(again.ok, false, 'lo stesso tocco arrivato due volte');
  assert.equal(g.hands.a[0].c.length, 3);
  assert.equal(ACT.stand(s, T0, { id: g.id + 1, h: 0, n: 3 }, 'a').ok, false, 'tavolo sbagliato');
  assert.equal(ACT.stand(s, T0, { id: g.id, h: 1, n: 3 }, 'a').ok, false, 'mano sbagliata');
  assert.equal(ACT.hit(s, T0, { id: g.id, h: 0, n: 3 }, 'zzz').ok, false, 'chi non è del nido');
  for (const amount of [0, 5, 15, 110, -10, 1.5, '20', null]) assert.equal(ACT.bet(nest(false), T0, { id: 1, amount }, 'a').ok, false, String(amount));
});

test('in due allo stesso tavolo: si danno le carte quando tutti hanno puntato, si gioca insieme, il banco aspetta tutti', () => {
  const s = nest();
  let t = T0 + 1000;
  const g = sit(s, t, 'a', 'b');
  assert.deepEqual(g.seats, ['a', 'b']);
  rig(s, [C(10), C(9), C(6, 2), C(7), C(10, 1), C(5, 3), C(1, 3)]);
  assert.equal(ACT.bet(s, t, { id: g.id, amount: 10 }, 'a').dealt, undefined);
  assert.equal(g.status, 'bet');
  assert.equal(BJ.canDeal(g, 'a', t + 5000), false, 'prima si aspetta l\'altro');
  assert.equal(ACT.deal(s, t + 5000, { id: g.id }, 'a').ok, false);
  const rb = ACT.bet(s, t + 6000, { id: g.id, amount: 20 }, 'b');
  assert.equal(rb.dealt, true);
  assert.deepEqual(g.inRound, ['a', 'b']);
  assert.deepEqual(g.hands.a[0].c, [C(10), C(7)]);
  assert.deepEqual(g.hands.b[0].c, [C(9), C(10, 1)]);
  // A sta: il banco aspetta B
  t += 8000;
  const sa = mv(s, t, 'stand', 'a');
  assert.equal(sa.ended, undefined);
  assert.equal(g.status, 'play');
  assert.equal(g.dealer.length, 1);
  assert.ok(!BJ.canHurry(g, 'a', t + 10e3), 'non ancora');
  assert.ok(BJ.canHurry(g, 'a', t + BJ.RULES.playIdle));
  assert.equal(ACT.hurry(s, t + 10e3, { id: g.id }, 'a').ok, false);
  // B sta anche lui (19): il banco gioca adesso
  const sb = mv(s, t + 12e3, 'stand', 'b');
  assert.equal(sb.ended, true);
  assert.deepEqual(g.dealer, [C(6, 2), C(5, 3), C(1, 3), C(13, 3, 3)], '6 + 5 + asso = 12: tira ancora, e con il re sballa');
  assert.equal(sb.dealerValue, 22);
  assert.equal(g.status, 'done');
  assert.deepEqual([sb.out.a.res, sb.out.b.res], [['win'], ['win']]);
  assert.equal(sb.out.b.net, 20);
  assert.ok(s.firsts['blackjack.duo']);
});

test('in due: dare le carte senza l\'altro dopo 20 secondi; far giocare il banco se l\'altro è fermo; chi arriva tardi aspetta', () => {
  const s = nest();
  let t = T0 + 1000;
  const g = sit(s, t, 'a', 'b');
  ACT.bet(s, t, { id: g.id, amount: 10 }, 'a');
  t += BJ.RULES.betWait;
  assert.ok(BJ.canDeal(g, 'a', t));
  assert.equal(ACT.deal(s, t, { id: g.id }, 'b').ok, false, 'chi non ha puntato non dà le carte');
  const r = ACT.deal(s, t, { id: g.id }, 'a');
  assert.equal(r.ok, true);
  assert.deepEqual(g.inRound, ['a'], 'B resta seduto e aspetta la prossima');
  assert.equal(ACT.bet(s, t, { id: g.id, amount: 10 }, 'b').ok, false, 'a metà mano non si punta');
  if (g.status === 'play') mv(s, t + 1000, 'stand', 'a');
  // prossima mano, tutti e due: B resta fermo a metà
  ACT.bet(s, t + 2000, { id: g.id, amount: 10 }, 'a');
  ACT.bet(s, t + 2000, { id: g.id, amount: 10 }, 'b');
  if (g.status === 'play') {
    if (!BJ.playerDone(g, 'a')) mv(s, t + 3000, 'stand', 'a');
    if (g.status === 'play') {
      const h = ACT.hurry(s, t + 3000 + BJ.RULES.playIdle, { id: g.id }, 'a');
      assert.equal(h.ok, true); assert.equal(h.ended, true); assert.equal(h.hurried, true);
      assert.equal(g.status, 'done');
    }
  }
});

test('fiches finte: 100 a chi si siede; finite, il banco ne ridà 100 ogni volta; restano finché il tavolo è aperto', () => {
  const s = nest(false);
  const g = sit(s, T0, 'a');
  assert.equal(BJ.chipsLeft(s, T0, 'a'), 100);
  assert.equal(g.chips.a, 100, 'le fiches stanno sul tavolo');
  // finite: si gioca lo stesso, il banco ne ridà 100 (ogni volta, non una al giorno)
  let t = T0;
  for (let k = 0; k < 4; k++) {
    t += 1000;
    g.chips.a = k % 2 ? 0 : 5;
    assert.equal(BJ.refillDue(s, t, 'a'), true);
    assert.equal(BJ.canBetUpTo(s, t, 'a'), 100);
    const r = ACT.bet(s, t, { id: g.id, amount: 10 }, 'a');
    assert.equal(r.ok, true, r.say); assert.equal(r.refill, true);
    assert.match(r.say, /altre 100 fiches/);
    if (g.status === 'play') mv(s, t + 100, 'stand', 'a');
    assert.equal(g.status, 'done');
  }
  // non si punta più di quel che si ha
  g.chips.a = 30;
  assert.equal(BJ.canBetUpTo(s, t + 2000, 'a'), 30);
  assert.equal(ACT.bet(s, t + 2000, { id: g.id, amount: 50 }, 'a').ok, false);
  // in due: chi si alza e torna mentre il tavolo è aperto ritrova le sue fiches (anche la puntata fatta)
  const s2 = nest(), g2 = sit(s2, T0, 'a', 'b');
  g2.chips.a = 70;
  assert.equal(ACT.bet(s2, T0 + 100, { id: g2.id, amount: 20 }, 'a').ok, true);
  assert.equal(BJ.chipsLeft(s2, T0 + 100, 'a'), 50);
  assert.equal(ACT.leave(s2, T0 + 200, { id: g2.id }, 'a').ok, true);
  assert.equal(ACT.sit(s2, T0 + 300, {}, 'a').ok, true);
  assert.equal(BJ.chipsLeft(s2, T0 + 300, 'a'), 70);
  // il tavolo che si chiude si porta via le fiches: a quello nuovo si riparte da 100
  ACT.leave(s2, T0 + 400, { id: g2.id }, 'a');
  ACT.leave(s2, T0 + 400, { id: g2.id }, 'b');
  assert.equal(BJ.tableOf(s2), null);
  const g3 = sit(s2, T0 + 500, 'a');
  assert.ok(g3.id > g2.id);
  assert.equal(BJ.chipsLeft(s2, T0 + 500, 'a'), 100);
  // i conti del giorno di una versione di prova (fiches, regalo, zampette, record) spariscono da soli
  s2.blackjack.day = { key: S.dateKey(T0 + 600, s2.tz), chips: { a: 5 }, gift: { a: 1 }, paws: { a: 6 }, care: 0, logged: 0 };
  s2.blackjack.best = { a: 300 };
  assert.equal(ACT.bet(s2, T0 + 600, { id: g3.id, amount: 10 }, 'a').ok, true);
  if (g3.status === 'play') mv(s2, T0 + 700, 'stand', 'a');
  assert.equal(g3.status, 'done');
  assert.deepEqual(Object.keys(s2.blackjack.day).sort(), ['care', 'key', 'logged']);
  assert.equal(s2.blackjack.best, undefined);
});

test('niente zampette: si gioca quanto si vuole (le fiches finite tornano) e nessuna mano ne dà; un po\' di bene a lui', () => {
  const s = nest();
  let t = T0 + 1000;
  const g = sit(s, t, 'a', 'b');
  for (let k = 0; k < 30; k++) {
    t += 4000;
    const amount = (p) => Math.min(50, BJ.canBetUpTo(s, t, p));
    assert.equal(ACT.bet(s, t, { id: g.id, amount: amount('a') }, 'a').ok, true);
    const last = ACT.bet(s, t, { id: g.id, amount: amount('b') }, 'b');
    assert.equal(last.ok, true, last.say);
    let end = last.ended ? last : null;
    for (let guard = 0; guard < 12 && g.status === 'play'; guard++) {
      for (const p of ['a', 'b']) {
        const i = BJ.activeHand(g, p);
        if (i < 0) continue;
        const r = mv(s, t, BJ.handValue(g.hands[p][i].c).total < 15 ? 'hit' : 'stand', p);
        assert.equal(r.ok, true, r.say);
        if (r.ended) end = r;
      }
    }
    assert.equal(g.status, 'done');
    assert.ok(end, 'la mano finita ha il suo esito');
    assert.equal(end.coins, undefined, 'nessuna zampetta');
    for (const p of ['a', 'b']) assert.equal(g.out[p].paws, undefined);
  }
  // le prime mani del giorno fanno bene a lui (umore, legame), non all'infinito
  assert.ok(s.blackjack.day.care <= BJ.RULES.careRounds);
  assert.ok(s.pet.counts.blackjack > 0);
});

test('mai bloccati: la mano ferma si chiude da sola, le puntate ferme tornano, chi non c\'è si alza e il tavolo vuoto si chiude', () => {
  const s = nest();
  let t = T0 + 1000;
  const g = sit(s, t, 'a', 'b');
  ACT.bet(s, t, { id: g.id, amount: 10 }, 'a');
  ACT.bet(s, t, { id: g.id, amount: 10 }, 'b');
  if (g.status === 'play') {
    bj.tick(s, t + BJ.RULES.autoPlay + 1000);
    assert.equal(g.status, 'done', 'il banco ha giocato da solo');
  }
  // una puntata che aspetta per sempre torna indietro
  ACT.bet(s, t + 200e3, { id: g.id, amount: 20 }, 'a');
  const before = BJ.chipsLeft(s, t + 200e3, 'a');
  bj.tick(s, t + 200e3 + BJ.RULES.autoPlay + 1000);
  assert.equal(BJ.chipsLeft(s, t + 400e3, 'a'), before + 20);
  // dieci minuti senza fare niente: ci si alza; il tavolo vuoto si chiude
  bj.tick(s, t + 200e3 + BJ.RULES.tableIdle + 60e3);
  assert.equal(BJ.tableOf(s), null);
  assert.equal(s.blackjack.g.status, 'closed');
  // e si può riaprire
  assert.equal(ACT.sit(s, t + 900e3, {}, 'b').ok, true);
  assert.ok(BJ.tableOf(s).id > g.id);
});

test('alzarsi: le mani aperte restano come sono, chi resta continua; il cucciolo deve essere a casa e sveglio', () => {
  const s = nest();
  const g = sit(s, T0, 'a', 'b');
  rig(s, [C(10), C(9), C(6, 2), C(7), C(10, 1), C(10, 3)]);
  ACT.bet(s, T0, { id: g.id, amount: 10 }, 'a');
  ACT.bet(s, T0, { id: g.id, amount: 10 }, 'b');
  mv(s, T0 + 100, 'stand', 'b');
  const l = ACT.leave(s, T0 + 200, { id: g.id }, 'a');
  assert.equal(l.ok, true); assert.equal(l.ended, true, 'era l\'ultima mano aperta: il banco gioca');
  assert.deepEqual(g.seats, ['b']);
  assert.deepEqual(l.out.a.res.length, 1);
  // a dormire o fuori: niente tavolo nuovo
  const z = nest(false);
  z.pet.asleep = true;
  assert.equal(ACT.sit(z, T0, {}, 'a').ok, false);
  z.pet.asleep = false; z.pet.away = { kind: 'walk', until: T0 + S.HOUR };
  assert.match(ACT.sit(z, T0, {}, 'a').say, /uscito/);
});

test('dal server: le mosse viaggiano leggere, quando gioca il banco va lo stato intero; stato rovinato riparato', () => {
  const s = nest(false);
  const room = new Room({ code: 'BANCO1', state: s, secrets: {}, subs: {}, devOffset: T0 - Date.now() });
  const r1 = room.act('a', 'blackjack.sit', {});
  assert.equal(r1.result.ok, true);
  const g = BJ.tableOf(room.state);
  rig(room.state, [C(2), C(9, 2), C(3), C(4), C(10, 1), C(10, 2)]);
  const b = room.act('a', 'blackjack.bet', { id: g.id, amount: 10 });
  assert.equal(b.result.ok, true);
  const p = lightPatch(room, b.event);
  assert.ok(p && p.blackjack, 'la puntata e le carte viaggiano leggere');
  const h = room.act('a', 'blackjack.hit', { id: g.id, h: 0, n: 2 });
  assert.ok(lightPatch(room, h.event));
  const end = room.act('a', 'blackjack.stand', { id: g.id, h: 0, n: 3 });
  assert.equal(end.result.ended, true);
  assert.equal(lightPatch(room, end.event), null, 'umore e legame: lo stato intero');
  // esperienza: le mosse no (noXp), la mano finita un pochino (le prime del giorno)
  assert.ok((room.state.pet.xp || 0) > 0);
  // stato rovinato
  for (const junk of [5, 'x', [], { g: { status: 'play' } }, { g: { id: 1, status: 'bet', seats: 'a' } }, { day: 7, stats: 3, best: [] }]) {
    s.blackjack = junk;
    assert.equal(BJ.tableOf(s), null);
    bj.tick(s, T0 + S.HOUR);
    const r = ACT.sit(s, T0 + S.HOUR, {}, 'a');
    assert.equal(r.ok, true, JSON.stringify(junk));
    JSON.parse(JSON.stringify(s));
  }
});

test('livelli: il blackjack si apre al 3; il burraco al 5, dopo una mano a blackjack', () => {
  const lv = (n) => {
    const s = S.newGame(T0, 7, { tz: 'Europe/Rome' });
    S.addPlayer(s, T0, 'a', 'Ale'); S.addPlayer(s, T0, 'b', 'Sam');
    s.life = { nest: xpFor(n), homes: [], species: {}, outings: 0 };
    LV.ensure(s, T0);
    for (let i = 0; i < 40; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
    s.egg.ready = true;
    S.hatch(s, T0, 'Gnocco', 'a');
    s.pet.xp = xpFor(n);
    return s;
  };
  const s2 = lv(2);
  const lk = LV.guard(s2, T0, 'blackjack.sit', {});
  assert.equal(lk.ok, false);
  assert.equal(lk.say, 'Il blackjack si apre al livello 3 del nido.');
  assert.equal(LV.guard(s2, T0, 'blackjack.leave', {}), null);
  const s5 = lv(5);
  LV.sync(s5, T0);
  assert.equal(LV.guard(s5, T0, 'blackjack.sit', {}), null);
  assert.deepEqual(LV.lockOf(s5, 'burraco').missing, ['una mano a blackjack']);
  assert.match(LV.lockOf(s5, 'burraco').say, /Il burraco si apre dopo una mano a blackjack/);
  assert.ok(LV.guard(s5, T0, 'burraco.invite', { mode: 'due' }));
  assert.ok(LV.soonIds(s5).has('burraco'), 'si vede "in arrivo" con quello che manca');
  assert.equal(LV.lockOf(s5, 'burraco').need, 'Manca una mano a blackjack');
  assert.ok(!LV.soonIds(s2).has('blackjack'), 'al livello 2 le prossime sono altre: niente schermo pieno di lucchetti');
  // la carta Novità arriva dopo lo sblocco (e non al livello 2)
  s5.pet.bornAt = T0 - 6 * S.DAY; s2.pet.bornAt = T0 - 6 * S.DAY;
  assert.ok(G.candidates(s5, T0 + S.HOUR, 'a').some(c => c.id === 'blackjack'));
  assert.ok(!G.candidates(s2, T0 + S.HOUR, 'a').some(c => c.id === 'blackjack'));
  // una mano a blackjack: il burraco si apre (e resta aperto)
  const g = sit(s5, T0, 'a');
  ACT.bet(s5, T0, { id: g.id, amount: 10 }, 'a');
  if (table(s5).status === 'play') mv(s5, T0 + 100, 'stand', 'a');
  LV.sync(s5, T0 + 200);
  assert.ok(LV.unlocked(s5, 'burraco'));
  assert.ok(s5.levels.open.burraco);
  // i nidi di prima: chi aveva già giocato a blackjack lo ritrova aperto
  assert.ok(LV.used(s5, 'blackjack'));
});

test('le parole: italiano, il cucciolo al maschile, mai "Carmela"; le carte disegnate sono SVG puliti', () => {
  const src = fs.readFileSync(new URL('../js/features/blackjack.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/ui/blackjack.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /carmela/i);
  assert.doesNotMatch(src, /\b(alzato|alzata|bravo|brava|bravi)\b/i, 'i giocatori con parole neutre');
  const seen = new Set();
  for (let su = 0; su < 4; su++) for (let r = 1; r <= 13; r++) {
    const m = D.face(r, su);
    assert.ok(m.startsWith('<svg') && !/NaN|undefined/.test(m), `${r}/${su}`);
    seen.add(m);
  }
  assert.equal(seen.size, 52, 'ogni carta è diversa');
  for (const m of [D.joker(), D.back(), D.pip(0), D.pip(3)]) assert.ok(m.startsWith('<svg') && !/NaN|undefined/.test(m));
});

// ---------- revisione delle carte (dicembre 2026): regressioni ----------
const escTest = (x) => String(x).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

test('chi resta solo al tavolo (l\'altro si alza da fermo dopo la mia puntata) può dare le carte subito', () => {
  const s = nest();
  let t = T0;
  const g = sit(s, t, 'a', 'b');
  t += 9.5 * S.MIN;
  assert.equal(ACT.bet(s, t, { id: g.id, amount: 50 }, 'a').ok, true);
  t += 31e3;
  S.advance(s, t); // il tick alza chi è fermo da 10 minuti (e non dà le carte: gira anche sui telefoni)
  const g2 = table(s);
  assert.deepEqual([g2.status, g2.seats, g2.bets], ['bet', ['a'], { a: 50 }]);
  assert.equal(BJ.canDeal(g2, 'a', t), true, 'prima: nessun pulsante e "deal" rifiutato fino a 3 minuti');
  const r = ACT.deal(s, t, { id: g2.id }, 'a');
  assert.equal(r.ok, true, r.say);
  assert.equal(r.dealt, true);
  assert.equal(table(s).hands.a[0].bet, 50);
  // senza puntata, o con l'altro seduto che non ha ancora puntato, si aspetta come prima
  const s2 = nest();
  const g3 = sit(s2, T0, 'a', 'b');
  ACT.bet(s2, T0, { id: g3.id, amount: 10 }, 'a');
  assert.equal(BJ.canDeal(table(s2), 'a', T0 + 5e3), false);
  assert.equal(BJ.canDeal(table(s2), 'b', T0 + 60e3), false);
  assert.equal(BJ.canDeal(table(s2), 'a', T0 + BJ.RULES.betWait), true);
});

test('interfaccia: un tavolo nuovo nella stessa sessione riparte da capo (racconto del banco, esito); nomi scritti una volta', async () => {
  const UI = await import('../js/ui/blackjack.js');
  const m = UI.memory();
  UI.adoptTable({ id: 7, round: 5 });
  m.told = 5; m.toldRound = 5; m.seen.add('d:5:0:3');
  assert.equal(UI.adoptTable({ id: 7, round: 5 }), false, 'stesso tavolo: si ricorda cosa ha già raccontato');
  assert.equal(m.told, 5);
  assert.equal(UI.adoptTable({ id: 8, round: 1 }), true, 'tavolo nuovo: le mani ripartono da 1');
  assert.deepEqual([m.told, m.toldRound, m.seen.size, m.reveal], [0, -1, 0, null]);
  // "Ti siedi con …": il nome va nel fumetto senza escape (lo fa il fumetto): prima diventava "Ale &amp; Sam"
  const s = nest();
  s.players.b.name = 'Ale & Sam\'s';
  assert.equal(ACT.sit(s, T0, {}, 'b').ok, true);
  const fake = {
    s, me: { pid: 'a' }, now: () => T0, esc: escTest, player: (pid) => s.players[pid] || { name: '?' }, lockGate: () => false,
    act: async (type, args) => ACT[type.split('.')[1]](s, T0, args, 'a'), say() {}, sfx: { tap() {}, pop() {}, no() {} },
  };
  UI.default.games[0].start(fake);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(m.say && m.say.text, 'Ciao! Ti siedi con Ale & Sam\'s.');
});
