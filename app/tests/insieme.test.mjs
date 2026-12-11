// "Giochiamo insieme" (tappa 25): inviti, turni, la torre decisa dal server, il memory col mazzo da S.rnd,
// scadenze (mai bloccati), chi sparisce, premi con il tetto del giorno, niente esperienza a raffica, push dell'invito.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { QUIET as LIFE_QUIET } from '../js/features/life.js';
import ins, * as I from '../js/features/insieme.js';
import * as G from '../js/features/guide.js';
import { Room, QUIET, lightPatch } from '../server/core.js';
import { iconMarkup, biscuitMarkup } from '../js/ui/insieme.js';
import * as A from '../js/art.js';

const ACT = ins.actions;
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
// La phase che lascia il biscotto esattamente sopra x (sul lato in salita, 0..0,5).
const phaseFor = (x) => Math.acos((50 - x) / I.TOWER.amp) / (2 * Math.PI);
function towerGame(s, t = T0 + 1000) {
  const r = ACT.invite(s, t, { kind: 'torre' }, 'a');
  assert.equal(r.ok, true, r.say);
  assert.equal(ACT.join(s, t, { id: r.id }, 'b').ok, true);
  return I.gameOf(s);
}
const dropAt = (s, t, by, x) => { const g = I.gameOf(s); return ACT.drop(s, t, { id: g.id, n: g.tower.length, phase: phaseFor(x) }, by); };

test('registrato: azioni del server, quiet per le mosse, niente esperienza a raffica, guida', () => {
  assert.ok(FEATURES.includes(ins));
  for (const a of ['invite', 'join', 'leave', 'drop', 'flip']) assert.ok(LIFE_QUIET.has(`insieme.${a}`), a);
  assert.ok(QUIET.has('insieme.drop') && QUIET.has('insieme.flip'));
  assert.ok(!QUIET.has('insieme.invite'), 'l\'invito si salva subito e manda la push');
  assert.ok(G.FEATURE.insieme && G.FEATURE.insieme.open === 'insieme' && G.validId('insieme'));
  assert.ok(G.FEATURE.insieme.desc.length < 90);
});

test('la torre: invito, risposta, turni alterni, il server decide quanto resta attaccato', () => {
  const s = nest();
  let t = T0 + 1000;
  const r = ACT.invite(s, t, { kind: 'torre' }, 'a');
  assert.equal(r.mode, 'duo'); assert.equal(r.guest, 'b');
  const g = I.gameOf(s);
  assert.equal(I.statusOf(g, t), 'invito');
  assert.equal(I.inviteFor(s, 'b', t), g);
  assert.equal(I.inviteFor(s, 'a', t), null);
  // prima che l'altro risponda non si gioca
  assert.equal(ACT.drop(s, t, { id: g.id, n: 1, phase: 0.25 }, 'a').ok, false);
  assert.equal(ACT.join(s, t, { id: g.id }, 'a').ok, false, 'chi invita non risponde a se stesso');
  assert.equal(ACT.join(s, t, { id: g.id }, 'b').ok, true);
  assert.equal(g.turn, 'a');
  // fuori turno: no
  t += 2000;
  const wrong = ACT.drop(s, t, { id: g.id, n: 1, phase: 0.25 }, 'b');
  assert.equal(wrong.ok, false); assert.match(wrong.say, /Tocca a Ale/);
  // perfetto al centro: resta tutto
  const p1 = ACT.drop(s, t, { id: g.id, n: 1, phase: 0.25 }, 'a');
  assert.equal(p1.ok, true); assert.equal(p1.perfect, true); assert.equal(p1.bw, I.TOWER.baseW);
  assert.equal(g.turn, 'b');
  // doppio invio della stessa mossa: rifiutato
  assert.equal(ACT.drop(s, t, { id: g.id, n: 1, phase: 0.25 }, 'b').ok, false);
  // spostato di 10: si stacca 10, il resto sta a metà strada
  t += 2000;
  const p2 = dropAt(s, t, 'b', 60);
  assert.equal(p2.ok, true); assert.equal(p2.perfect, false);
  assert.ok(Math.abs(p2.bw - (I.TOWER.baseW - 10)) < 0.05, `larghezza ${p2.bw}`);
  assert.ok(Math.abs(p2.bx - 55) < 0.05);
  assert.equal(g.tower.length, 3);
  assert.equal(g.turn, 'a');
  // la stessa regola che usa il telefono per animare subito
  const o = I.dropOutcome(g.tower[2], 3, 0.4, g.combo);
  const p3 = ACT.drop(s, t + 1000, { id: g.id, n: 3, phase: 0.4 }, 'a');
  assert.equal(p3.bx, o.block ? o.block.x : undefined);
  assert.equal(!!p3.fell, !o.block);
});

test('la torre: phase fuori dai limiti o strana viene rifiutata', () => {
  const s = nest();
  const g = towerGame(s);
  for (const phase of [-0.01, 1, 1.5, NaN, Infinity, '0.3', null, undefined, {}]) {
    assert.equal(ACT.drop(s, T0 + 2000, { id: g.id, n: 1, phase }, 'a').ok, false, String(phase));
  }
  assert.equal(ACT.drop(s, T0 + 2000, { id: g.id, n: 2, phase: 0.25 }, 'a').ok, false, 'altezza sbagliata');
  assert.equal(ACT.drop(s, T0 + 2000, { id: g.id + 1, n: 1, phase: 0.25 }, 'a').ok, false, 'partita sbagliata');
  assert.equal(g.tower.length, 1);
});

test('la torre cade: fine partita, zampette, record, prime volte, umore e legame', () => {
  const s = nest();
  const g = towerGame(s);
  let t = T0 + 2000, who = 'a';
  const coins0 = s.coins, mood0 = s.pet.mood, bondB = s.pet.bond.b, xp0 = s.pet.xp || 0;
  for (let i = 0; i < 9; i++) { t += 1500; assert.equal(dropAt(s, t, who, 50).ok, true); who = who === 'a' ? 'b' : 'a'; }
  assert.equal(I.heightOf(g), 9);
  // lontanissimo: cade
  t += 1500;
  const r = ACT.drop(s, t, { id: g.id, n: 10, phase: 0 }, who);
  assert.equal(r.ok, true); assert.equal(r.fell, true); assert.equal(r.ended, true);
  assert.equal(g.status, 'fine'); assert.equal(g.why, 'caduta');
  assert.equal(r.score, 9); assert.equal(r.duo, true); assert.equal(r.record, true);
  assert.equal(r.coins, I.towerCoins(9, true)); assert.equal(r.coins, 3);
  assert.equal(s.coins, coins0 + 3);
  assert.equal(I.bestOf(s).torre, 9);
  assert.ok(s.firsts['insieme.torre']);
  assert.ok(!s.firsts['insieme.torre10']);
  assert.ok(s.pet.mood > mood0);
  assert.ok(s.pet.bond.b > bondB);
  assert.ok((s.pet.xp || 0) > xp0, 'un po\' di esperienza a fine partita');
  assert.equal(I.playedOf(s).torre, 1);
  assert.equal(I.lastOf(s).score, 9);
  // dopo la fine, niente mosse
  assert.equal(ACT.drop(s, t + 100, { id: g.id, n: 10, phase: 0.25 }, who).ok, false);
  // un record nuovo, migliore: +2 di bonus
  const g2 = towerGame(s, t + 5000);
  t += 6000; who = 'a';
  for (let i = 0; i < 12; i++) { t += 1500; dropAt(s, t, who, 50); who = who === 'a' ? 'b' : 'a'; }
  const r2 = ACT.drop(s, t + 1500, { id: g2.id, n: 13, phase: 0 }, who);
  assert.equal(r2.record, true); assert.equal(r2.prev, 9);
  assert.equal(r2.coins, I.towerCoins(12, true) + 2);
  assert.ok(s.firsts['insieme.torre10'] && s.firsts['insieme.record']);
});

test('il tetto del giorno: 12 zampette in tutto, 4 dagli allenamenti; il giorno dopo si riparte', () => {
  const s = nest();
  let t = T0 + 1000, total = 0;
  for (let k = 0; k < 4; k++) {
    const g = towerGame(s, t);
    let who = 'a';
    for (let i = 0; i < 18; i++) { t += 1000; dropAt(s, t, who, 50); who = who === 'a' ? 'b' : 'a'; }
    const r = ACT.drop(s, t + 1000, { id: g.id, n: g.tower.length, phase: 0 }, who);
    total += r.coins;
    t += 5000;
  }
  assert.equal(total, I.RULES.dayCap);
  assert.deepEqual(I.coinsLeft(s, t), { all: 0, solo: 0 });
  // il giorno dopo
  t += S.DAY;
  assert.equal(I.coinsLeft(s, t).all, I.RULES.dayCap);
  // allenamenti: al massimo soloCap
  let solo = 0;
  for (let k = 0; k < 4; k++) {
    const r0 = ACT.invite(s, t, { kind: 'torre', solo: true }, 'b');
    assert.equal(r0.mode, 'solo');
    const g = I.gameOf(s);
    assert.equal(g.status, 'gioco', 'l\'allenamento parte subito');
    for (let i = 0; i < 20; i++) { t += 1000; dropAt(s, t, 'b', 50); }
    const r = ACT.drop(s, t + 1000, { id: g.id, n: g.tower.length, phase: 0 }, 'b');
    assert.equal(r.duo, false);
    assert.ok(r.coins <= 3);
    solo += r.coins; t += 5000;
  }
  assert.equal(solo, I.RULES.soloCap);
  assert.equal(I.bestOf(s).torreSolo, 20);
  assert.equal(I.bestOf(s).torre, 18, 'gli allenamenti non toccano il record di coppia');
});

test('nel nido c\'è uno solo: allenamento subito, premi più piccoli, niente prima torre "insieme"', () => {
  const s = nest(false);
  const r = ACT.invite(s, T0 + 1000, { kind: 'torre' }, 'a');
  assert.equal(r.ok, true); assert.equal(r.mode, 'solo'); assert.equal(r.guest, null);
  const g = I.gameOf(s);
  let t = T0 + 1000;
  for (let i = 0; i < 10; i++) { t += 1000; dropAt(s, t, 'a', 50); }
  const end = ACT.drop(s, t + 1000, { id: g.id, n: 11, phase: 0 }, 'a');
  assert.equal(end.coins, I.towerCoins(10, false)); assert.equal(end.coins, 2);
  assert.ok(!s.firsts['insieme.torre']);
});

test('l\'invito scade dopo 3 minuti: mai bloccati, e se ne può fare un altro', () => {
  const s = nest();
  const r = ACT.invite(s, T0, { kind: 'memory' }, 'a');
  const g = I.gameOf(s);
  assert.equal(I.statusOf(g, T0 + I.RULES.inviteTtl - 1), 'invito');
  assert.equal(I.statusOf(g, T0 + I.RULES.inviteTtl + 1), 'scaduto', 'il telefono lo vede scaduto anche prima del server');
  assert.equal(I.inviteFor(s, 'b', T0 + I.RULES.inviteTtl + 1), null);
  ins.tick(s, T0 + I.RULES.inviteTtl + 60e3);
  assert.equal(g.status, 'fine'); assert.equal(g.why, 'scaduto');
  assert.equal(ACT.join(s, T0 + 4 * S.MIN, { id: r.id }, 'b').ok, false);
  const r2 = ACT.invite(s, T0 + 5 * S.MIN, { kind: 'torre' }, 'b');
  assert.equal(r2.ok, true); assert.equal(r2.guest, 'a');
});

test('chi sparisce: dopo 40 secondi l\'altro gioca al suo posto, poi può rientrare; ferma da 3 minuti si chiude col premio', () => {
  const s = nest();
  const g = towerGame(s);
  let t = T0 + 2000;
  dropAt(s, t, 'a', 50); dropAt(s, (t += 1000), 'b', 50); dropAt(s, (t += 1000), 'a', 50); // tocca a b, che sparisce
  assert.equal(I.canMove(g, 'a', t + 10e3), false);
  assert.equal(I.canTakeOver(g, 'a', t + I.RULES.turnIdle), true);
  t += I.RULES.turnIdle + 1000;
  const r = dropAt(s, t, 'a', 50);
  assert.equal(r.ok, true);
  assert.ok(g.gone.b, 'b è uscito dai turni');
  assert.equal(g.turn, 'a', 'chi resta continua da solo');
  t += 1000;
  assert.equal(dropAt(s, t, 'a', 50).ok, true);
  assert.equal(dropAt(s, t + 1, 'b', 50).ok, false, 'fuori dai turni non si muove');
  // b torna
  const back = ACT.join(s, t + 2000, { id: g.id }, 'b');
  assert.equal(back.ok, true); assert.equal(back.rejoined, true);
  assert.equal(g.gone.b, undefined);
  t += 3000;
  assert.equal(dropAt(s, t, 'a', 50).ok, true);
  assert.equal(g.turn, 'b');
  // poi più nessuno: dopo 3 minuti la partita finisce da sola, con il premio della torre fatta
  const coins0 = s.coins;
  assert.equal(I.statusOf(g, t + I.RULES.idleTtl + 1), 'scaduto');
  ins.tick(s, t + I.RULES.idleTtl + 30e3);
  assert.equal(g.status, 'fine'); assert.equal(g.why, 'scaduto');
  assert.equal(g.result.score, 6); assert.equal(g.result.duo, true, 'tutti e due hanno giocato');
  assert.equal(s.coins, coins0 + I.towerCoins(6, true));
});

test('dire di no, annullare, uscire: chi resta finisce da solo; se escono tutti la partita si chiude', () => {
  const s = nest();
  let r = ACT.invite(s, T0, { kind: 'torre' }, 'a');
  assert.equal(ACT.leave(s, T0 + 1000, { id: r.id }, 'b').why, 'no');
  assert.equal(I.gameOf(s).status, 'fine');
  r = ACT.invite(s, T0 + 2000, { kind: 'torre' }, 'a');
  assert.equal(ACT.leave(s, T0 + 3000, { id: r.id }, 'a').why, 'annullato');
  const g = towerGame(s, T0 + 4000);
  let t = T0 + 5000;
  dropAt(s, t, 'a', 50); dropAt(s, t + 1000, 'b', 50);
  const l = ACT.leave(s, t + 2000, { id: g.id }, 'a');
  assert.equal(l.ok, true); assert.equal(l.left, true);
  assert.equal(g.turn, 'b');
  assert.equal(dropAt(s, t + 3000, 'b', 50).ok, true);
  const l2 = ACT.leave(s, t + 4000, { id: g.id }, 'b');
  assert.equal(l2.ended, true);
  assert.equal(g.status, 'fine'); assert.equal(g.why, 'chiuso');
  assert.equal(g.result.score, 3); assert.equal(g.result.duo, true);
  // le azioni con id sbagliati non fanno danni
  assert.equal(ACT.leave(s, t, { id: 999 }, 'a').ok, false);
  assert.equal(ACT.join(s, t, {}, 'b').ok, false);
});

test('invitarsi nello stesso momento: il secondo invito accetta il primo', () => {
  const s = nest();
  const r = ACT.invite(s, T0, { kind: 'torre' }, 'a');
  const r2 = ACT.invite(s, T0 + 500, { kind: 'memory' }, 'b');
  assert.equal(r2.ok, true); assert.equal(r2.joined, true); assert.equal(r2.id, r.id);
  assert.equal(I.gameOf(s).status, 'gioco');
  // chi ha già invitato e reinvita: lo stesso invito, nessuna push in più
  const s2 = nest();
  const a1 = ACT.invite(s2, T0, { kind: 'torre' }, 'a');
  const a2 = ACT.invite(s2, T0 + 100, { kind: 'torre' }, 'a');
  assert.equal(a2.again, true); assert.equal(a2.id, a1.id);
  assert.deepEqual(ins.notify(s2, { type: 'insieme.invite', by: 'a', result: a2 }, ['b']), []);
  // durante una partita non si invita
  ACT.join(s2, T0 + 200, { id: a1.id }, 'b');
  const busy = ACT.invite(s2, T0 + 300, { kind: 'memory' }, 'a');
  assert.equal(busy.ok, false); assert.equal(busy.busy, true);
});

test('il memory: 8 coppie da S.rnd, con il musetto del vostro cucciolo; turni alterni; coppie per tutti e due', () => {
  const s = nest(true, 11);
  const r = ACT.invite(s, T0, { kind: 'memory' }, 'a');
  const g = I.gameOf(s);
  assert.equal(g.deck.length, I.CARDS);
  const counts = {};
  for (const c of g.deck) counts[c] = (counts[c] || 0) + 1;
  assert.equal(Object.keys(counts).length, I.PAIRS);
  assert.ok(Object.values(counts).every(n => n === 2));
  assert.ok(g.deck.every(I.validIcon));
  assert.ok(g.deck.includes(`p:${s.pet.species}`));
  for (const k of ['p', 'f', 't']) assert.ok(g.deck.some(c => c.startsWith(`${k}:`)), k);
  // stesso seme, stesso mazzo
  const s2 = nest(true, 11);
  ACT.invite(s2, T0, { kind: 'memory' }, 'a');
  assert.deepEqual(I.gameOf(s2).deck, g.deck);
  const s3 = nest(true, 12);
  ACT.invite(s3, T0, { kind: 'memory' }, 'a');
  assert.notDeepEqual(I.gameOf(s3).deck, g.deck);

  ACT.join(s, T0 + 1000, { id: r.id }, 'b');
  let t = T0 + 2000;
  const flip = (by, i) => ACT.flip(s, (t += 700), { id: g.id, i, k: g.flips }, by);
  // un errore: due carte diverse
  const a0 = 0, b0 = g.deck.findIndex((c, i) => i > 0 && c !== g.deck[0]);
  assert.equal(flip('a', a0).first, true);
  assert.equal(flip('a', a0).ok, false, 'la stessa carta due volte');
  const miss = flip('a', b0);
  assert.equal(miss.match, false); assert.deepEqual(g.shown, [a0, b0]);
  assert.equal(g.turn, 'b'); assert.equal(g.turns, 1);
  assert.equal(ACT.flip(s, t, { id: g.id, i: 3, k: g.flips - 1 }, 'b').ok, false, 'k vecchio: doppio invio');
  assert.equal(ACT.flip(s, t, { id: g.id, i: 99, k: g.flips }, 'b').ok, false);
  // poi tutte le coppie, a turno
  const coins0 = s.coins;
  const pairs = {};
  g.deck.forEach((c, i) => (pairs[c] = pairs[c] || []).push(i));
  let last = null;
  for (const [x, y] of Object.values(pairs)) {
    const by = g.turn;
    flip(by, x);
    last = flip(by, y);
    assert.equal(last.match, true);
    assert.equal(g.found[x], by);
  }
  assert.equal(last.ended, true); assert.equal(last.complete, true);
  assert.equal(I.pairsOf(g), 8); assert.equal(g.turns, 9);
  assert.equal(last.coins, I.memoryCoins(9, 8, true)); assert.equal(last.coins, 6);
  assert.equal(s.coins, coins0 + 6);
  assert.equal(I.bestOf(s).memory, 9);
  assert.ok(s.firsts['insieme.memory'] && s.firsts['insieme.memory10']);
  // le coppie trovate sono di tutti e due
  const by = new Set(Object.values(g.found));
  assert.ok(by.has('a') && by.has('b'));
});

test('il cucciolo deve essere a casa e sveglio per cominciare; la partita non blocca il resto', () => {
  const s = nest();
  s.pet.asleep = true;
  assert.equal(ACT.invite(s, T0, { kind: 'torre' }, 'a').ok, false);
  s.pet.asleep = false;
  s.pet.away = { from: T0, until: T0 + S.DAY };
  assert.equal(ACT.invite(s, T0, { kind: 'torre' }, 'a').ok, false);
  s.pet.away = null;
  assert.equal(ACT.invite(s, T0, { kind: 'nascondino' }, 'a').ok, false);
  assert.equal(ACT.invite(s, T0, { kind: 'torre' }, 'zzz').ok, false);
});

test('dal server: push all\'altro se ha l\'app chiusa, mosse leggere, stato rovinato riparato', () => {
  const s = nest();
  const room = new Room({ code: 'GIOCO1', state: s, secrets: {}, subs: {}, devOffset: T0 - Date.now() });
  const out = room.act('a', 'insieme.invite', { kind: 'torre' });
  assert.equal(out.result.ok, true);
  assert.equal(out.event.type, 'insieme.invite');
  const push = room.eventAlerts(out.event, []).filter(m => m.tag === 'insieme');
  assert.equal(push.length, 1); assert.equal(push[0].pid, 'b');
  assert.match(push[0].body, /Ale ti invita a giocare alla torre di biscotti/);
  assert.equal(room.eventAlerts(out.event, ['b']).filter(m => m.tag === 'insieme').length, 0, 'con l\'app aperta basta l\'avviso in app');
  assert.equal(room.act('b', 'insieme.join', { id: out.result.id }).result.ok, true);
  const mv = room.act('a', 'insieme.drop', { id: out.result.id, n: 1, phase: 0.25 });
  assert.equal(mv.result.ok, true);
  assert.deepEqual(mv.event.args, { id: out.result.id, n: 1, phase: 0.25 });
  const patch = lightPatch(room, mv.event);
  assert.ok(patch && patch.insieme, 'la mossa viaggia leggera');
  const end = room.act('b', 'insieme.drop', { id: out.result.id, n: 2, phase: 0 });
  assert.equal(end.result.ended, true);
  assert.equal(lightPatch(room, end.event), null, 'la fine manda lo stato intero (zampette)');
  // stato rovinato
  for (const junk of [5, 'x', [], { g: { kind: 'torre' } }, { g: { kind: 'memory', order: [], gone: {}, moves: {}, deck: [1] } }]) {
    s.insieme = junk;
    assert.equal(I.gameOf(s), null);
    ins.tick(s, T0 + S.HOUR);
    const r = ACT.invite(s, T0 + S.HOUR, { kind: 'memory' }, 'a');
    assert.equal(r.ok, true, JSON.stringify(junk));
    JSON.parse(JSON.stringify(s));
  }
});

test('interfaccia: tutte le icone del memory hanno un disegno, i biscotti sono SVG puliti', () => {
  for (const id of [...I.FOOD_IDS.map(x => `f:${x}`), ...I.TREASURE_IDS.map(x => `t:${x}`), ...Object.keys(S.SPECIES).map(x => `p:${x}`)]) {
    const m = iconMarkup(id, A);
    assert.ok(m.startsWith('<svg') && !m.includes('M20 6l4 9'), `${id} senza disegno`);
  }
  for (let i = 0; i < 8; i++) {
    const b = biscuitMarkup(i, 100, 200, i * 6, 20);
    assert.ok(!/NaN|undefined/.test(b), b);
  }
});
