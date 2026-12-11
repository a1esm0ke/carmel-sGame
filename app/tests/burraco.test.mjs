// Il burraco (tappa 30): voi due e il cucciolo in tre (o tu contro lui). Le regole italiane (tris e scale, matte, burraco
// pulito e sporco, pozzetto, chiusura), la variante in tre, il cucciolo che gioca più forte crescendo (deterministico,
// giocato dal server dentro l'azione che gli passa il turno), premi con il tetto, record di coppia, inviti e "tocca a te".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { QUIET as LIFE_QUIET, xpFor } from '../js/features/life.js';
import bu, * as BU from '../js/features/burraco.js';
import * as LV from '../js/features/levels.js';
import * as G from '../js/features/guide.js';
import { Room, QUIET, lightPatch } from '../server/core.js';
import { ICON } from '../js/ui/burraco.js';

const ACT = bu.actions;
const PET = BU.PET;
const T0 = Date.UTC(2026, 10, 20, 17); // le 18 a Roma
// age: giorni del cucciolo; lv: il suo livello; adult: ha già la forma da grande
function nest({ two = true, seed = 5, age = 6, lv = 6, adult = false, t = T0 } = {}) {
  const s = S.newGame(t - age * S.DAY, seed);
  s.tz = 'Europe/Rome';
  S.addPlayer(s, t, 'a', 'Ale');
  if (two) S.addPlayer(s, t, 'b', 'Sam');
  for (let i = 0; i < 40; i++) { S.warmEgg(s, t, 1000, 'a'); if (two) S.warmEgg(s, t, 1000, 'b'); }
  s.egg.ready = true;
  S.hatch(s, t, 'Gnocco', 'a');
  s.pet.bornAt = t - age * S.DAY; s.pet.xp = xpFor(lv);
  if (adult) s.pet.form = 'x';
  s.pet.energy = 90; s.pet.full = 90; s.pet.mood = 50; s.pet.asleep = false;
  return s;
}
// La carta: valore r (1 = asso, 2 = pinella, 11-13 figure), seme su (0 cuori, 1 quadri, 2 fiori, 3 picche), mazzo d.
const C = (r, su = 0, d = 0) => d * 52 + su * 13 + (r - 1);
const JK = (k = 0) => 104 + k;
// Apparecchia la partita a mano: chi ha cosa; il resto va nei pozzetti (se non detti) e nel tallone; stock = le prossime
// carte da pescare (la prima esce per prima); stockSize: quante carte lasciare nel tallone (le altre in mano a `dump`).
function arrange(s, { hands = {}, melds = {}, pots = {}, pile = [], stock = [], stockSize, dump = PET, turn = 'a', phase = 'gioca' } = {}) {
  const g = BU.gameOf(s);
  const used = new Set();
  const take = (list) => { for (const c of list) { assert.ok(BU.validCard(c) && !used.has(c), `carta ${c}`); used.add(c); } return list.slice(); };
  const free = () => { const r = []; for (let c = 0; c < BU.CARDS; c++) if (!used.has(c)) r.push(c); return r; };
  for (const seat of g.order) {
    g.hands[seat] = take(hands[seat] || []);
    g.melds[seat] = (melds[seat] || []).map(cs => { const m = BU.meldOf(take(cs)); assert.ok(m, `combinazione ${cs}`); return m; });
    g.took[seat] = []; g.disc[seat] = [];
  }
  g.pile = take(pile);
  const top = take(stock);
  for (const seat of g.order) {
    if (pots[seat] === null) g.pots[seat] = null;
    else g.pots[seat] = take(Array.isArray(pots[seat]) ? pots[seat] : free().slice(0, 11));
  }
  let rest = free();
  if (stockSize !== undefined) {
    const keep = Math.max(0, stockSize - top.length);
    g.hands[dump].push(...take(rest.slice(keep)));
    rest = rest.slice(0, keep);
  }
  g.stock = [...rest, ...top.slice().reverse()];
  g.turn = g.order.indexOf(turn); g.phase = phase; g.pick = null; g.turns = 0;
  assert.ok(BU.gameOf(s), 'tutte le 108 carte, una volta sola');
  return g;
}
const game = (s) => BU.gameOf(s);
function dueGame(s, t = T0 + 1000) {
  const r = ACT.invite(s, t, { mode: 'due' }, 'a');
  assert.equal(r.ok, true, r.say);
  return game(s);
}
// Un giocatore "discreto" per le partite simulate: prende gli scarti se gli servono, cala le combinazioni naturali,
// usa le matte quando restano poche carte, scarta la carta meno legata alle altre.
const usable = (c, hand, melds) => melds.some(m => BU.attachTo(m, [c])) || BU.meldCandidates(hand.concat(c)).some(cs => cs.includes(c));
function botTurn(s, t, pid) {
  let g = game(s);
  const h0 = g.hands[pid], m0 = g.melds[pid], top = g.pile[g.pile.length - 1];
  const useful = g.pile.filter(c => BU.isWild(c) || usable(c, h0, m0)).length;
  const from = g.pile.length && (useful >= 2 || (usable(top, h0, m0) && g.pile.length <= 3)) ? 'pile' : 'stock';
  let r = ACT.draw(s, t, { id: g.id, mv: g.mv, from }, pid);
  assert.equal(r.ok, true, r.say);
  for (let k = 0; k < 60; k++) {
    g = game(s);
    const hand = g.hands[pid], few = hand.length <= 5;
    let did = false;
    const cands = BU.meldCandidates(hand).filter(cs => few || BU.meldOf(cs).w === 0).sort((x, y) => BU.meldOf(x).w - BU.meldOf(y).w || y.length - x.length);
    for (const cs of cands) if (BU.checkMeld(g, pid, cs).meld) { r = ACT.meld(s, t, { id: g.id, mv: g.mv, cards: cs }, pid); assert.equal(r.ok, true, r.say); did = true; break; }
    if (did) continue;
    outer: for (const [i, m] of g.melds[pid].entries()) for (const c of hand) {
      if (BU.isWild(c) && !few && m.c.length !== 6) continue;
      if (BU.checkAttach(g, pid, [c], i).meld) { r = ACT.attach(s, t, { id: g.id, mv: g.mv, cards: [c], to: i }, pid); assert.equal(r.ok, true, r.say); did = true; break outer; }
    }
    if (!did) break;
  }
  g = game(s);
  const hand = g.hands[pid];
  const keep = (c) => (BU.isWild(c) ? 99 : hand.filter(x => x !== c && !BU.isWild(x) && (BU.rankOf(x) === BU.rankOf(c) || (BU.suitOf(x) === BU.suitOf(c) && Math.abs(BU.rankOf(x) - BU.rankOf(c)) <= 2))).length * 10 - BU.pointsOf(c) / 10);
  const legal = hand.filter(c => !BU.checkDiscard(g, pid, c)).sort((a, b) => keep(a) - keep(b) || a - b);
  assert.ok(legal.length, 'c\'è sempre uno scarto possibile');
  r = ACT.discard(s, t, { id: g.id, mv: g.mv, card: legal[0] }, pid);
  assert.equal(r.ok, true, r.say);
  return r;
}
// Gioca la partita fino alla fine (i turni del cucciolo li gioca il server da solo).
function playOut(s, t = T0 + 2000) {
  let g = game(s), turns = 0;
  while (g.status === 'gioco') {
    const seat = g.order[g.turn];
    assert.notEqual(seat, PET, 'il turno di lui non resta mai in sospeso');
    botTurn(s, t += 20e3, seat);
    g = game(s);
    assert.ok(g, 'la partita resta valida (108 carte, una volta sola)');
    assert.ok(++turns < 200);
  }
  return g;
}

test('registrato: azioni del server, mosse leggere, niente esperienza a raffica, guida, livelli, interfaccia', () => {
  assert.ok(FEATURES.includes(bu));
  for (const a of ['invite', 'join', 'leave', 'draw', 'meld', 'attach', 'discard']) assert.ok(LIFE_QUIET.has(`burraco.${a}`), a);
  for (const a of ['draw', 'meld', 'attach']) assert.ok(QUIET.has(`burraco.${a}`), a);
  assert.ok(!QUIET.has('burraco.discard'), 'lo scarto passa il turno: si salva subito e può mandare "tocca a te"');
  assert.ok(!QUIET.has('burraco.invite'));
  assert.ok(G.FEATURE.burraco && G.FEATURE.burraco.open === 'burraco' && G.FEATURE.burraco.lock === 'burraco' && G.validId('burraco'));
  assert.equal(LV.UNLOCK.burraco.level, 5);
  for (const a of ['invite', 'join', 'draw', 'meld', 'attach', 'discard']) assert.equal(LV.featureOf(`burraco.${a}`, {}), 'burraco');
  assert.equal(LV.featureOf('burraco.leave', {}), null, 'lasciare una partita non si chiude mai');
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(read('js/ui/index.js'), /import burraco from '\.\/burraco\.js'/);
  assert.match(read('js/ui/index.js'), /blackjack, burraco, levels, tutorial\]/);
  for (const f of ['js/features/burraco.js', 'js/ui/burraco.js']) assert.match(read('index.html'), new RegExp(`<link rel="modulepreload" href="${f.replace(/\./g, '\\.')}">`));
  assert.ok(ICON.startsWith('<svg') && !/NaN|undefined/.test(ICON));
});

test('le carte: 108 (due mazzi e 4 jolly), le matte, i valori, i nomi', () => {
  assert.equal(BU.CARDS, 108);
  assert.deepEqual([BU.rankOf(C(1, 3)), BU.suitOf(C(1, 3))], [1, 3]);
  assert.equal(BU.rankOf(C(13, 2, 1)), 13);
  assert.ok(BU.isJoker(JK(3)) && BU.isWild(JK(0)) && BU.isWild(C(2, 1)) && !BU.isWild(C(3)));
  assert.deepEqual([JK(), C(2), C(1), C(13), C(8), C(7), C(3)].map(BU.pointsOf), [30, 20, 15, 10, 10, 5, 5]);
  const all = Array.from({ length: 108 }, (_, i) => i).reduce((a, c) => a + BU.pointsOf(c), 0);
  assert.equal(all, 4 * 30 + 8 * 20 + 8 * 15 + 48 * 10 + 40 * 5);
  assert.equal(BU.cardName(C(1, 3)), 'l\'asso di picche');
  assert.equal(BU.cardName(C(8, 1)), 'l\'8 di quadri');
  assert.equal(BU.cardName(C(12, 2)), 'la donna di fiori');
  assert.equal(BU.cardName(JK()), 'il jolly');
  assert.equal(BU.shortName(C(10, 0)), '10♥');
});

test('tris: tre o più carte dello stesso valore, al massimo una matta; mai tris di pinelle', () => {
  assert.ok(BU.asSet([C(7), C(7, 1), C(7, 3)]));
  assert.equal(BU.asSet([C(7), C(7, 1), JK()]).w, 1);
  assert.equal(BU.asSet([C(7), C(7, 1), C(2, 2)]).w, 1, 'la pinella fa da matta');
  assert.equal(BU.asSet([C(7), C(7, 1), C(7, 2), C(7, 3), C(7, 0, 1), C(7, 1, 1), C(7, 2, 1), C(7, 3, 1), JK()]).c.length, 9);
  assert.equal(BU.asSet([C(7), JK(), C(2, 2)]), null, 'due matte');
  assert.equal(BU.asSet([C(7), C(7, 1), JK(), JK(1)]), null);
  assert.equal(BU.asSet([C(7), C(8), C(7, 2)]), null);
  assert.equal(BU.asSet([C(2), C(2, 1), C(2, 2)]), null, 'i 2 sono matte');
  assert.equal(BU.asSet([C(7), C(7, 1)]), null, 'almeno tre');
});

test('scale: stesso seme, di fila, l\'asso sotto o sopra (non in mezzo), una matta al posto giusto', () => {
  const r = BU.asRun([C(5), C(3), C(4)]);
  assert.deepEqual([r.lo, r.c, r.w], [3, [C(3), C(4), C(5)], 0]);
  assert.equal(BU.asRun([C(1), C(2), C(3)]).w, 0, 'il 2 del seme al suo posto non è una matta');
  assert.equal(BU.asRun([C(12), C(13), C(1)]).lo, 12, 'l\'asso sopra il re');
  assert.equal(BU.asRun([C(13), C(1), C(3)]), null, 'niente giro: K-A-3');
  assert.deepEqual(BU.asRun([C(13), C(1), C(2)]).c, [C(2), C(13), C(1)], 'K-A-2 non gira: il 2 fa da matta per la donna (Q-K-A)');
  assert.equal(BU.asRun([C(3), C(4), C(5, 1)]), null, 'semi diversi');
  // la matta riempie il buco
  const gap = BU.asRun([C(4), JK(), C(6)]);
  assert.deepEqual([gap.c, gap.w], [[C(4), JK(), C(6)], 1]);
  assert.deepEqual(BU.asRun([C(4), C(2, 3), C(6)]).c, [C(4), C(2, 3), C(6)], 'una pinella di un altro seme come matta');
  // senza buchi la matta va sopra; se sopra non c'è posto (l'asso alto), sotto
  assert.deepEqual(BU.asRun([C(5), C(6), C(7), JK()]).c, [C(5), C(6), C(7), JK()]);
  assert.deepEqual(BU.asRun([C(5), C(6), C(7), JK()], true).c, [JK(), C(5), C(6), C(7)]);
  assert.deepEqual(BU.asRun([C(12), C(13), C(1), JK()]).c, [JK(), C(12), C(13), C(1)]);
  assert.equal(BU.asRun([C(4), JK(), C(7)]), null, 'due buchi');
  assert.equal(BU.asRun([C(4), JK(), C(2, 1), C(5)]), null, 'due matte');
  // dall'asso all'asso: 14 carte, non di più
  const full = [C(1), ...Array.from({ length: 12 }, (_, i) => C(i + 2)), C(1, 0, 1)];
  assert.equal(BU.asRun(full).c.length, 14);
  assert.equal(BU.asRun([...full, JK()]), null);
  assert.equal(BU.meldOf([C(9), C(9, 1), C(9, 2)]).k, 's');
  assert.equal(BU.meldOf([C(9), C(10), C(11)]).k, 'r');
});

test('attaccare: si allunga la combinazione; la matta sostituita si sposta in fondo; burraco pulito e sporco', () => {
  const run = BU.asRun([C(5), C(6), JK()]); // 5 6 J(7)
  assert.deepEqual(run.c, [C(5), C(6), JK()]);
  const moved = BU.attachTo(run, [C(7)]);
  assert.deepEqual(moved.c, [C(5), C(6), C(7), JK()], 'il 7 vero al suo posto, il jolly in cima');
  assert.deepEqual(BU.attachTo(BU.asRun([C(5), C(6), C(7)]), [C(4)]).c, [C(4), C(5), C(6), C(7)]);
  assert.equal(BU.attachTo(BU.asRun([C(5), C(6), C(7)]), [C(9)]), null, 'non attacca: manca l\'8');
  assert.equal(BU.attachTo(run, [C(2, 2)]), null, 'una matta sola');
  assert.equal(BU.attachTo(BU.asSet([C(7), C(7, 1), C(7, 2)]), [C(8)]), null);
  assert.equal(BU.attachTo(BU.asSet([C(7), C(7, 1), C(7, 2)]), [JK()]).w, 1);
  const clean = BU.asRun([C(3), C(4), C(5), C(6), C(7), C(8), C(9)]);
  const dirty = BU.asRun([C(3), C(4), C(5), JK(), C(7), C(8), C(9)]);
  assert.ok(BU.isBurraco(clean) && BU.isBurraco(dirty));
  assert.equal(BU.meldPoints(clean), 5 * 5 + 2 * 10 + 200);
  assert.equal(BU.meldPoints(dirty), 4 * 5 + 30 + 2 * 10 + 100);
  assert.equal(BU.meldName(clean), 'un burraco pulito');
  assert.equal(BU.meldName(BU.asSet([C(1), C(1, 1), C(1, 2)])), 'un tris di assi');
  // le combinazioni candidate del cucciolo sono tutte valide
  const hand = [C(3), C(4), C(5), C(7), C(7, 1), C(7, 2), C(9, 3), C(10, 3), JK(), C(2, 1), C(13, 1)];
  const cands = BU.meldCandidates(hand);
  assert.ok(cands.length >= 4);
  for (const cs of cands) assert.ok(BU.meldOf(cs) && cs.every(c => hand.includes(c)) && new Set(cs).size === cs.length, cs.join(','));
});

test('in due: si danno 11 carte a testa, un pozzetto da 11 a testa, uno scarto; i turni di lui li gioca il server', () => {
  const s = nest({ two: false });
  const r = ACT.invite(s, T0, { mode: 'due' }, 'a');
  assert.equal(r.ok, true); assert.equal(r.started, true);
  const g = game(s);
  assert.deepEqual(g.order, ['a', PET]);
  assert.equal(g.status, 'gioco');
  assert.equal(g.pots.a.length, 11); assert.equal(g.pots[PET].length, 11);
  assert.equal(g.order[g.turn], 'a', 'tocca a me (se cominciava lui, ha già giocato)');
  assert.equal(g.phase, 'pesca');
  const petTurns = g.log.filter(e => e.s === PET && e.k === 'disc').length;
  assert.equal(g.hands.a.length, 11);
  assert.equal(g.stock.length + g.pile.length + g.hands[PET].length + g.melds[PET].reduce((a, m) => a + m.c.length, 0), 108 - 11 - 22, 'le carte ci sono tutte');
  assert.ok(g.stock.length >= 108 - 22 - 22 - 1 - 1, 'al più una carta pescata da lui');
  assert.ok(petTurns <= 1);
  assert.equal(g.lvl, 1, 'sei giorni: gioca da cucciolo');
  // il primo di mano cambia a ogni partita
  const firsts = new Set();
  for (let k = 0; k < 4; k++) {
    const z = nest({ two: false, seed: 11 });
    z.burraco = { seq: k };
    ACT.invite(z, T0, { mode: 'due' }, 'a');
    firsts.add(game(z).log.find(e => e.k === 'start').s);
  }
  assert.deepEqual([...firsts].sort(), ['a', PET]);
});

test('le regole delle mosse: pesca una volta, cala e attacca, il pozzetto al volo, lo scarto passa il turno', () => {
  const s = nest({ two: false });
  let g = dueGame(s);
  arrange(s, { hands: { a: [C(3), C(4), C(5), C(6), C(7, 1), C(7, 2), C(7, 3), C(9, 3), C(13, 1)] }, phase: 'pesca', stock: [C(11, 2)] });
  const t = T0 + 5000;
  assert.match(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(4), C(5)] }, 'a').say, /non si cala/);
  let r = ACT.draw(s, t, { id: g.id, mv: g.mv, from: 'stock' }, 'a');
  assert.equal(r.ok, true); assert.deepEqual(r.cards, [C(11, 2)]);
  assert.equal(ACT.draw(s, t, { id: g.id, mv: g.mv, from: 'stock' }, 'a').ok, false, 'una volta sola');
  assert.equal(ACT.meld(s, t, { id: g.id, mv: g.mv - 1, cards: [C(3), C(4), C(5)] }, 'a').stale, true, 'mossa vecchia (doppio invio)');
  assert.match(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(4)] }, 'a').say, /almeno tre/);
  assert.match(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(9, 3), C(13, 1)] }, 'a').say, /né un tris né una scala/);
  assert.match(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(4), C(10, 2)] }, 'a').say, /Quali carte/, 'carte non sue');
  r = ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(4), C(5)] }, 'a');
  assert.equal(r.ok, true);
  r = ACT.attach(s, t, { id: g.id, mv: g.mv, cards: [C(6)], to: 0 }, 'a');
  assert.equal(r.ok, true);
  assert.deepEqual(g.melds.a[0].c, [C(3), C(4), C(5), C(6)]);
  assert.match(ACT.attach(s, t, { id: g.id, mv: g.mv, cards: [C(9, 3)], to: 0 }, 'a').say, /non si attaccano/);
  assert.equal(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(7, 1), C(7, 2), C(7, 3)] }, 'a').ok, true);
  assert.equal(ACT.discard(s, t, { id: g.id, mv: g.mv, card: C(9, 3) }, 'zzz').ok, false);
  r = ACT.discard(s, t, { id: g.id, mv: g.mv, card: C(9, 3) }, 'a');
  assert.equal(r.ok, true);
  g = game(s);
  assert.equal(g.order[g.turn], 'a', 'lui ha già giocato il suo turno: tocca di nuovo a me');
  assert.ok(g.log.some(e => e.s === PET && e.k === 'disc'), 'e si vede cosa ha fatto (per il racconto)');
  assert.equal(ACT.discard(s, t, { id: g.id, mv: g.mv, card: C(13, 1) }, 'a').ok, false, 'prima si pesca');
  // il pozzetto al volo: calate tutte le carte, si prende e si continua
  arrange(s, { hands: { a: [C(3), C(4), C(5)] }, phase: 'gioca' });
  r = ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(3), C(4), C(5)] }, 'a');
  assert.equal(r.ok, true); assert.equal(r.pot, true);
  assert.equal(g.hands.a.length, 11); assert.equal(g.pots.a, null);
  assert.equal(g.order[g.turn], 'a');
  assert.ok(g.log.some(e => e.k === 'pot' && e.how === 'volo'));
});

test('il pozzetto dopo lo scarto; con il pozzetto preso e senza burraco si tengono due carte; non si chiude senza burraco', () => {
  const s = nest({ two: false });
  const g = dueGame(s);
  const t = T0 + 5000;
  arrange(s, { hands: { a: [C(5, 2)] }, phase: 'gioca' });
  let r = ACT.discard(s, t, { id: g.id, mv: g.mv, card: C(5, 2) }, 'a');
  assert.equal(r.ok, true); assert.equal(r.pot, true);
  assert.ok(g.log.some(e => e.k === 'pot' && e.how === 'scarto' && e.s === 'a'));
  // pozzetto preso, nessun burraco
  arrange(s, { hands: { a: [C(3), C(4), C(5), C(9, 3)] }, pots: { a: null }, phase: 'gioca' });
  r = ACT.meld(s, t, { id: game(s).id, mv: game(s).mv, cards: [C(3), C(4), C(5)] }, 'a');
  assert.equal(r.ok, false);
  assert.match(r.say, /serve un burraco/);
  arrange(s, { hands: { a: [C(3), C(4), C(5), C(9, 3), C(13, 1)] }, pots: { a: null }, phase: 'gioca' });
  assert.equal(ACT.meld(s, t, { id: g.id, mv: game(s).mv, cards: [C(3), C(4), C(5)] }, 'a').ok, true, 'restano due carte: va bene');
  arrange(s, { hands: { a: [C(3)] }, pots: { a: null }, phase: 'gioca' });
  assert.match(ACT.discard(s, t, { id: g.id, mv: game(s).mv, card: C(3) }, 'a').say, /almeno un burraco/);
  // la sola carta appena presa dagli scarti non si rimette giù
  arrange(s, { hands: { a: [C(3), C(9)] }, pile: [C(12, 2)], phase: 'pesca' });
  assert.equal(ACT.draw(s, t, { id: g.id, mv: game(s).mv, from: 'pile' }, 'a').ok, true);
  assert.match(ACT.discard(s, t, { id: g.id, mv: game(s).mv, card: C(12, 2) }, 'a').say, /appena preso/);
  assert.equal(ACT.discard(s, t, { id: g.id, mv: game(s).mv, card: C(9) }, 'a').ok, true);
});

test('chiudere: pozzetto preso, un burraco e l\'ultimo scarto (+100); i punti, i premi, i record, le prime volte', () => {
  const s = nest({ two: false });
  const g = dueGame(s);
  const t = T0 + 5000;
  const coins0 = s.coins, mood0 = s.pet.mood;
  arrange(s, {
    hands: { a: [C(11, 3), C(12, 3), C(13, 3), C(5, 2)], [PET]: [C(9, 1), JK()] },
    melds: { a: [[C(3), C(4), C(5), C(6), C(7), C(8), C(9)]], [PET]: [[C(4, 1), C(4, 2), C(4, 3)]] },
    pots: { a: null }, phase: 'gioca',
  });
  assert.equal(ACT.meld(s, t, { id: g.id, mv: g.mv, cards: [C(11, 3), C(12, 3), C(13, 3)] }, 'a').ok, true, 'resta una carta: c\'è il burraco');
  const r = ACT.discard(s, t, { id: g.id, mv: g.mv, card: C(5, 2) }, 'a');
  assert.equal(r.ok, true); assert.equal(r.ended, true);
  assert.equal(g.status, 'fine'); assert.equal(g.why, 'chiusura'); assert.equal(g.closer, 'a');
  const a = r.scores.a, p = r.scores[PET];
  assert.deepEqual([a.melds, a.bonus, a.close, a.hand, a.pot], [5 * 5 + 2 * 10 + 30, 200, 100, 0, 0]);
  assert.equal(a.total, 75 + 200 + 100);
  assert.deepEqual([p.melds, p.hand, p.pot], [15, 10 + 30, -100]);
  assert.equal(p.total, 15 - 40 - 100);
  assert.deepEqual(r.winners, ['a']);
  assert.equal(r.paws.a, BU.RULES.winPaws);
  assert.equal(s.coins, coins0 + BU.RULES.winPaws);
  assert.equal(r.coins, BU.RULES.winPaws);
  assert.deepEqual(BU.bestOf(s).mano, { v: a.total, pid: 'a', at: t });
  assert.equal(BU.winsOf(s).a, 1);
  assert.equal(BU.playedOf(s).due, 1);
  assert.ok(s.pet.mood > mood0, 'gli ha fatto bene giocare con te');
  for (const k of ['burraco', 'burraco.pulito', 'burraco.battuto']) assert.ok(s.firsts[k], k);
  assert.ok(s.log.some(l => /burraco/.test(l.text)));
  assert.equal(ACT.draw(s, t, { id: g.id, mv: g.mv, from: 'stock' }, 'a').ok, false, 'dopo la fine niente mosse');
});

test('il tallone finito chiude la mano; una mano lunghissima si conta lo stesso (mai senza fine)', () => {
  const s = nest({ two: false });
  let g = dueGame(s);
  arrange(s, { hands: { a: [C(3), C(9, 2)] }, stockSize: 1, phase: 'pesca' });
  assert.equal(ACT.draw(s, T0 + 3000, { id: g.id, mv: g.mv, from: 'stock' }, 'a').ok, true);
  const r = ACT.discard(s, T0 + 3000, { id: g.id, mv: g.mv, card: C(9, 2) }, 'a');
  assert.equal(r.ended, true); assert.equal(r.why, 'tallone');
  assert.equal(r.scores.a.close, 0);
  assert.equal(r.scores.a.pot, -100);
  // la rete di sicurezza dei turni
  const z = nest({ two: false, seed: 9 });
  g = dueGame(z);
  arrange(z, { hands: { a: [C(3), C(9, 2)] }, phase: 'gioca' });
  g.turns = BU.RULES.maxTurns - 1;
  const l = ACT.discard(z, T0 + 3000, { id: g.id, mv: g.mv, card: C(9, 2) }, 'a');
  assert.equal(l.why, 'lunga');
  assert.equal(l.paws.a, BU.RULES.paws, 'una mano finita così vale come le altre');
});

test('in tre: invito all\'altro telefono (con la push), voi due e lui, ognuno per sé; "tocca a te" con misura', () => {
  const s = nest();
  const room = new Room({ code: 'BURRA1', state: s, secrets: {}, subs: {}, devOffset: T0 - Date.now() });
  const inv = room.act('a', 'burraco.invite', { mode: 'tre' });
  assert.equal(inv.result.ok, true); assert.equal(inv.result.guest, 'b');
  assert.equal(game(room.state).status, 'invito');
  assert.equal(BU.inviteFor(room.state, 'b', room.now()).id, inv.result.id);
  const push = room.eventAlerts(inv.event, []).filter(m => m.tag === 'burraco');
  assert.equal(push.length, 1); assert.equal(push[0].pid, 'b');
  assert.match(push[0].body, /Ale ti invita a burraco: voi due e Gnocco/);
  assert.equal(room.eventAlerts(inv.event, ['b']).filter(m => m.tag === 'burraco').length, 0, 'con l\'app aperta basta l\'avviso in app');
  assert.equal(room.act('a', 'burraco.join', { id: inv.result.id }).result.ok, false, 'chi invita non risponde a se stesso');
  const j = room.act('b', 'burraco.join', { id: inv.result.id });
  assert.equal(j.result.ok, true); assert.equal(j.result.started, true);
  const g = game(room.state);
  assert.deepEqual(g.order, ['a', PET, 'b']);
  assert.equal(g.stock.length + g.pile.length + Object.values(g.hands).reduce((a, h) => a + h.length, 0) + Object.values(g.melds).flat().reduce((a, m) => a + m.c.length, 0), 108 - 33);
  // si gioca: le mosse viaggiano leggere, lo scarto no (e manda "tocca a te" a chi ha l'app chiusa)
  let seat = g.order[g.turn];
  const other = seat === 'a' ? 'b' : 'a';
  const d = room.act(seat, 'burraco.draw', { id: g.id, mv: g.mv, from: 'stock' });
  assert.equal(d.result.ok, true);
  assert.ok(lightPatch(room, d.event).burraco);
  const card = game(room.state).hands[seat].find(c => !BU.checkDiscard(game(room.state), seat, c));
  const disc = room.act(seat, 'burraco.discard', { id: g.id, mv: game(room.state).mv, card });
  assert.equal(disc.result.ok, true);
  assert.equal(lightPatch(room, disc.event), null);
  if (seat === 'a') assert.equal(game(room.state).order[game(room.state).turn], 'b', 'dopo Ale gioca lui, poi tocca a Sam');
  assert.equal(disc.result.ping, other);
  const ping = room.eventAlerts(disc.event, []).filter(m => m.tag === 'burraco' && m.pid === other);
  assert.equal(ping.length, 1);
  assert.match(ping[0].title, /Tocca a te/);
  // con misura: a ciascuno al massimo una push ogni 15 minuti
  const turn = () => {
    const gg = game(room.state), who = gg.order[gg.turn];
    room.act(who, 'burraco.draw', { id: gg.id, mv: gg.mv, from: 'stock' });
    const c = game(room.state).hands[who].find(x => !BU.checkDiscard(game(room.state), who, x));
    return room.act(who, 'burraco.discard', { id: gg.id, mv: game(room.state).mv, card: c }).result;
  };
  const pinged = { a: 0, b: 0 };
  pinged[other] = 1;
  for (let k = 0; k < 4; k++) { const p = turn().ping; if (p) pinged[p] += 1; }
  assert.deepEqual(pinged, { a: 1, b: 1 }, 'una sola volta a testa, in pochi minuti');
  room.data.devOffset += BU.RULES.pingGap + S.MIN; // un quarto d'ora dopo
  assert.ok(turn().ping, 'passato il quarto d\'ora, di nuovo "tocca a te"');
  // solo da soli nel nido: in tre no, in due sì
  const solo = nest({ two: false });
  assert.match(ACT.invite(solo, T0, { mode: 'tre' }, 'a').say, /serve anche l'altra persona/);
  assert.equal(ACT.invite(solo, T0, { mode: 'due' }, 'a').ok, true);
});

test('dire di no, annullare, invitarsi insieme, chiudere a metà; inviti e partite scadute; una partita alla volta', () => {
  const s = nest();
  let r = ACT.invite(s, T0, { mode: 'tre' }, 'a');
  assert.equal(ACT.leave(s, T0 + 1000, { id: r.id }, 'b').why, 'no');
  r = ACT.invite(s, T0 + 2000, { mode: 'tre' }, 'a');
  assert.equal(ACT.invite(s, T0 + 2500, { mode: 'tre' }, 'a').again, true);
  const both = ACT.invite(s, T0 + 3000, { mode: 'tre' }, 'b');
  assert.equal(both.ok, true); assert.equal(both.joined, true, 'invitarsi nello stesso momento: si gioca');
  assert.equal(ACT.invite(s, T0 + 3500, { mode: 'due' }, 'a').busy, true, 'una partita alla volta');
  const g = game(s);
  const coins = s.coins;
  const q = ACT.leave(s, T0 + 4000, { id: g.id }, 'b');
  assert.equal(q.ended, true); assert.equal(q.why, 'chiusa');
  assert.deepEqual(q.paws, {}, 'chiusa a metà: niente premi né record');
  assert.equal(s.coins, coins);
  assert.equal(BU.bestOf(s).coppia, null);
  // l'invito scade dopo 5 minuti; una partita ferma da 3 giorni si chiude da sola
  r = ACT.invite(s, T0 + 5000, { mode: 'tre' }, 'a');
  bu.tick(s, T0 + 5000 + BU.RULES.inviteTtl + 1000);
  assert.equal(game(s).why, 'scaduto');
  assert.match(ACT.join(s, T0 + 6000 + BU.RULES.inviteTtl, { id: r.id }, 'b').say, /scaduto/);
  ACT.invite(s, T0 + S.HOUR, { mode: 'due' }, 'b');
  bu.tick(s, T0 + S.HOUR + BU.RULES.idleTtl + 1000);
  assert.equal(game(s).why, 'ferma');
  // il cucciolo deve essere a casa e sveglio per cominciare (la partita già cominciata invece continua)
  s.pet.asleep = true;
  assert.equal(ACT.invite(s, T0 + 5 * S.DAY, { mode: 'due' }, 'a').ok, false);
});

test('il cucciolo gioca più forte crescendo: neonato, cucciolo, adolescente, adulto (dall\'età, fissata all\'inizio)', () => {
  const lvlOf = (o) => { const s = nest(o); ACT.invite(s, T0, { mode: 'due' }, 'a'); return game(s).lvl; };
  assert.equal(lvlOf({ age: 1, lv: 2 }), 0);
  assert.equal(lvlOf({ age: 6, lv: 6 }), 1);
  assert.equal(lvlOf({ age: 20, lv: 9 }), 2);
  assert.equal(lvlOf({ age: 20, lv: 5 }), 1, 'adolescente: servono anche i livelli');
  assert.equal(lvlOf({ age: 60, lv: 16, adult: true }), 3);
  // la forza resta quella dell'inizio anche se cresce durante la partita
  const s = nest({ age: 2.99, lv: 3 });
  ACT.invite(s, T0, { mode: 'due' }, 'a');
  assert.equal(game(s).lvl, 0);
  botTurn(s, T0 + 2 * S.HOUR, 'a');
  assert.equal(game(s).lvl, 0);
  // e si vede: contro lo stesso giocatore (80 partite a testa, sempre le stesse), crescendo vince di più e di più
  const wins = {}, diff = {};
  for (const [name, o] of [['neonato', { age: 1, lv: 2 }], ['cucciolo', { age: 6, lv: 6 }], ['adolescente', { age: 20, lv: 9 }], ['adulto', { age: 60, lv: 16, adult: true }]]) {
    wins[name] = 0; diff[name] = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const z = nest({ ...o, two: false, seed: seed * 13 + 7 });
      ACT.invite(z, T0, { mode: 'due' }, 'a');
      const end = playOut(z);
      if (end.result.winners.includes(PET)) wins[name]++;
      diff[name] += end.result.scores[PET].total - end.result.scores.a.total;
    }
  }
  const msg = JSON.stringify({ wins, diff });
  assert.ok(wins.neonato < wins.cucciolo && wins.cucciolo < wins.adolescente, msg);
  assert.ok(wins.adulto > wins.cucciolo + 10, msg);
  assert.ok(wins.neonato <= 8, `da neonato vince di rado: ${msg}`);
  assert.ok(diff.neonato < diff.cucciolo && diff.cucciolo < diff.adolescente && diff.cucciolo < diff.adulto, msg);
});

test('partite intere, in due e in tre, a ogni età: finiscono sempre, regole rispettate, tutto deterministico', () => {
  for (const mode of ['due', 'tre']) {
    for (const o of [{ age: 1, lv: 2 }, { age: 6, lv: 6 }, { age: 20, lv: 9 }, { age: 60, lv: 16, adult: true }]) {
      for (let seed = 1; seed <= 6; seed++) {
        const s = nest({ ...o, seed: seed * 31 });
        const r = ACT.invite(s, T0, { mode }, 'a');
        if (mode === 'tre') ACT.join(s, T0, { id: r.id }, 'b');
        const g = playOut(s);
        assert.equal(g.status, 'fine');
        assert.ok(['chiusura', 'tallone', 'lunga'].includes(g.why), g.why);
        const sc = g.result.scores;
        assert.equal(Object.keys(sc).length, mode === 'tre' ? 3 : 2);
        for (const seat of g.order) assert.equal(sc[seat].total, BU.scoreOf(g, seat).total);
        if (g.why === 'chiusura') assert.ok(BU.hasBurraco(g, g.closer) && g.hands[g.closer].length === 0 && g.pots[g.closer] === null);
        JSON.parse(JSON.stringify(s.burraco));
      }
    }
  }
  // stesso seme, stesse mosse: stessa partita, carta per carta
  const play = () => { const s = nest({ seed: 77 }); const r = ACT.invite(s, T0, { mode: 'tre' }, 'a'); ACT.join(s, T0, { id: r.id }, 'b'); playOut(s); return JSON.stringify(s.burraco); };
  assert.equal(play(), play());
});

test('premi con il tetto del giorno (8 a testa), record di coppia in tre, vittorie, il cucciolo contento le prime 3 partite', () => {
  const s = nest();
  let t = T0;
  const paws = { a: 0, b: 0 };
  let couple = null;
  for (let k = 0; k < 3; k++) {
    const r = ACT.invite(s, t += 60e3, { mode: 'tre' }, 'a');
    ACT.join(s, t, { id: r.id }, 'b');
    const g = playOut(s, t);
    t = g.endedAt + 1000;
    const res = g.result;
    for (const p of ['a', 'b']) {
      const want = res.winners.includes(p) ? BU.RULES.winPaws : BU.RULES.paws;
      assert.equal(res.paws[p], Math.min(want, BU.RULES.dayPaws - paws[p]), `partita ${k}, ${p}`);
      paws[p] += res.paws[p];
    }
    const sum = res.scores.a.total + res.scores.b.total;
    if (couple === null || sum > couple) { assert.equal(res.record, 'coppia'); couple = sum; }
    assert.equal(BU.bestOf(s).coppia.v, couple);
  }
  assert.equal(paws.a, BU.RULES.dayPaws); assert.equal(paws.b, BU.RULES.dayPaws);
  assert.equal(BU.pawsLeft(s, t, 'a'), 0);
  assert.equal(BU.pawsLeft(s, t + S.DAY, 'a'), BU.RULES.dayPaws);
  assert.equal(BU.playedOf(s).tre, 3);
  assert.equal(Object.values(BU.winsOf(s)).reduce((a, n) => a + n, 0) >= 3, true);
  assert.equal(s.burraco.day.games, BU.RULES.careGames);
  assert.ok(s.firsts['burraco.tre']);
});

test('stato rovinato riparato; livelli: il burraco si apre al 5 dopo una mano a blackjack; le parole', () => {
  const s = nest();
  for (const junk of [5, 'x', [], { g: { mode: 'tre', status: 'gioco' } }, { g: { id: 1, mode: 'due', status: 'gioco', order: ['a', PET], at: 1, lastAt: 1, startAt: 1, hands: { a: [1, 1] } } }, { best: 3, wins: [], played: 'x' }]) {
    s.burraco = junk;
    assert.equal(BU.gameOf(s), null);
    bu.tick(s, T0 + S.HOUR);
    const r = ACT.invite(s, T0 + S.HOUR, { mode: 'due' }, 'a');
    assert.equal(r.ok, true, JSON.stringify(junk));
    JSON.parse(JSON.stringify(s));
    s.burraco = null;
  }
  const lk = LV.lockOf({ ...nest(), levels: { v: 1, since: T0, open: {} }, life: { nest: xpFor(5) } }, 'burraco');
  assert.equal(lk.say, 'Il burraco si apre dopo una mano a blackjack. Manca: una mano a blackjack.');
  const src = fs.readFileSync(new URL('../js/features/burraco.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/ui/burraco.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /carmela/i);
  assert.doesNotMatch(src, /\b(bravo|brava|bravi|bravissim[oaie]|alzat[oa])\b/i, 'i giocatori con parole neutre');
});

// ---------- revisione delle carte (dicembre 2026): regressioni ----------
const escTest = (x) => String(x).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

test('invito: il modo è solo "tre" o "due" (niente "__proto__", "constructor"… presi da Object)', () => {
  for (const mode of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'x', 1, null, undefined]) {
    const s = nest();
    const r = ACT.invite(s, T0 + 1000, { mode }, 'a');
    assert.equal(r.ok, false, String(mode));
    assert.ok(!s.burraco || !s.burraco.g, `nessuna partita finta nello stato (${String(mode)})`);
  }
  assert.equal(ACT.invite(nest(), T0 + 1000, { mode: 'due' }, 'a').ok, true);
});

test('interfaccia: didascalie e titolo della fine con i nomi scritti una volta (& e apostrofo); il "no" visibile nella fine', async () => {
  const UI = await import('../js/ui/burraco.js');
  const s = nest();
  s.players.a.name = 'Ale & Sam'; s.pet.name = 'Pa\'';
  const fake = { s, me: { pid: 'b' }, esc: escTest, player: (pid) => s.players[pid] || { name: '?' }, now: () => T0 + 5000 };
  assert.equal(UI.captionOf(fake, { k: 'disc', s: 'a', c: C(7) }, null), 'Ale & Sam scarta il 7 di cuori');
  assert.equal(UI.captionOf(fake, { k: 'draw', s: PET, f: 'stock' }, null), 'Pa\' pesca dal tallone');
  assert.equal(UI.captionOf(fake, { k: 'end', s: PET, why: 'chiusura' }, null), 'Pa\' chiude!');
  const g = dueGame(s);
  assert.equal(ACT.leave(s, T0 + 2000, { id: g.id }, 'a').ok, true);
  g.result = { ...g.result, why: 'tallone', winners: ['a'] };
  assert.equal(UI.endTitle(fake, g), 'Ha vinto Ale & Sam!');
  let html = UI.endView(fake, g);
  assert.ok(html.includes('Ha vinto Ale &amp; Sam!') && !html.includes('&amp;amp;'), 'una volta sola');
  g.result = { ...g.result, winners: [PET] };
  html = UI.endView(fake, g);
  assert.ok(html.includes('Ha vinto Pa&#39;!') && !html.includes('&amp;#39;'));
  // "Un'altra mano" rifiutata: nella schermata della fine il fumetto non si vede, il perché sì
  UI.showError(fake, 'Zzz… sta dormendo: la partita quando si sveglia.');
  assert.ok(UI.endView(fake, g).includes('Zzz… sta dormendo: la partita quando si sveglia.'));
});
