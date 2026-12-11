// "Voi due": la domanda del giorno, il regalo a sorpresa e la serie di giorni insieme.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import DUO, {
  QUESTIONS, GIFTS, GIFT, MILESTONES, MILE_COINS, questionFor, currentQuestion, visibleAnswers, similarAnswers,
  commentFor, SAME_COMMENT, COMMENTS, pendingFor, shelfOf, streakOf, countStreak, streakTick, today, personOf, keyWords,
} from '../js/features/duo.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
const A = DUO.actions;

function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = undefined;
  return s;
}
function ready(seed = 5, t = at(10)) {
  const s = hatched(seed, t - S.HOUR);
  S.advance(s, t);
  Object.assign(s.pet, { full: 90, energy: 90, mood: 60, clean: 90, health: 90, asleep: false, sick: false, lightsOff: false });
  return s;
}
// una coccola da sveglio: conta come cura
function care(s, t, by) { S.advance(s, t); Object.assign(s.pet, { asleep: false, lightsOff: false, grudgeUntil: 0 }); const r = S.pet(s, t, by); assert.equal(r.ok, true); }
const answer = (s, t, by, text) => { S.advance(s, t); return A.answer(s, t, { text }, by); };

test('il modulo si registra: azioni, tick e visita', () => {
  assert.ok(FEATURES.includes(DUO));
  assert.ok(S.tickHooks.includes(DUO.tick));
  assert.ok(S.visitHooks.includes(DUO.onVisit));
  assert.deepEqual(Object.keys(A).sort(), ['answer', 'gift', 'open']);
  assert.ok(QUESTIONS.length >= 120);
  assert.equal(new Set(QUESTIONS).size, QUESTIONS.length, 'niente doppioni');
  for (const q of QUESTIONS) assert.ok(q.length < 110 && /[?.!]$/.test(q), q);
  for (const q of QUESTIONS) assert.doesNotMatch(q, /\b(solo\/sola|pronto\/a|\w+o\/a)\b/);
  assert.equal(GIFTS.length, 8);
  for (const g of GIFTS) assert.ok(g.cost >= 3 && g.cost <= 15, g.id);
});

test('la domanda del giorno è deterministica e uguale sui due telefoni', () => {
  const s1 = ready(5), s2 = JSON.parse(JSON.stringify(s1));
  const t = at(12);
  assert.deepEqual(currentQuestion(s1, t), currentQuestion(s2, t));
  assert.equal(currentQuestion(s1, at(8)).idx, currentQuestion(s1, at(23)).idx, 'tutto il giorno la stessa');
  // il seme della simulazione che cambia non cambia la domanda
  const before = currentQuestion(s1, t).idx;
  S.rnd(s1); S.rnd(s1);
  assert.equal(currentQuestion(s1, t).idx, before);
  // giorni diversi, domande (quasi sempre) diverse; nidi diversi, sequenze diverse
  const days = Array.from({ length: 10 }, (_, i) => currentQuestion(s1, at(12, 0, 1 + i, 3)).idx);
  assert.ok(new Set(days).size >= 7);
  const other = hatched(5); other.players = { x: { name: 'Xu', joinedAt: 1 }, y: { name: 'Yo', joinedAt: 2 } }; other.duo = undefined;
  const days2 = Array.from({ length: 10 }, (_, i) => currentQuestion(other, at(12, 0, 1 + i, 3)).idx);
  assert.notDeepEqual(days, days2);
});

test('nessuna domanda si ripete finché la lista non finisce', () => {
  const s = ready(7);
  const seen = [];
  const start = at(12, 0, 1, 1);
  for (let i = 0; i < QUESTIONS.length; i++) {
    const t = start + i * S.DAY;
    S.advance(s, t);
    const q = currentQuestion(s, t);
    seen.push(q.idx);
    assert.equal(A.answer(s, t, { text: 'sì' }, 'a').ok, true);
    assert.equal(A.answer(s, t, { text: 'no' }, 'b').ok, true);
    Object.assign(s.pet, { full: 90, clean: 90, health: 90, mood: 60, energy: 90, sick: false });
  }
  assert.equal(new Set(seen).size, QUESTIONS.length, 'tutte diverse');
  // finita la lista, si ricomincia senza ripetere subito l'ultima
  const t = start + QUESTIONS.length * S.DAY;
  S.advance(s, t);
  assert.notEqual(currentQuestion(s, t).idx, seen[seen.length - 1]);
  assert.equal(s.duo.cycle, 1);
  // i giorni passati finiscono nei ricordi
  assert.ok(s.duo.past.length >= Math.min(QUESTIONS.length - 1, 200) - 1);
});

test('i giorni senza risposte non consumano domande', () => {
  const s = ready(3);
  const q1 = currentQuestion(s, at(12, 0, 16));
  S.advance(s, at(12, 0, 17));
  // nessuno ha risposto il 16: il 17 la lista è intatta
  assert.equal(s.duo.used.length, 0);
  assert.equal(questionFor(s, '2026-01-16').idx, q1.idx);
});

test('la risposta dell\'altro resta nascosta finché non avete risposto entrambi', () => {
  const s = ready(5), t = at(12);
  let v = visibleAnswers(s, 'a', t);
  assert.deepEqual([v.mine, v.theirs, v.theirsAnswered, v.both], [null, null, false, false]);
  const r1 = answer(s, t, 'a', 'Il mare d\'inverno');
  assert.equal(r1.ok, true); assert.equal(r1.both, false);
  v = visibleAnswers(s, 'a', t);
  assert.equal(v.mine, 'Il mare d\'inverno');
  assert.equal(v.theirs, null);
  v = visibleAnswers(s, 'b', t);
  assert.equal(v.mine, null);
  assert.equal(v.theirs, null, 'Bea non vede la risposta di Ale');
  assert.equal(v.theirsAnswered, true, 'ma sa che ha risposto');
  // si può cambiare la propria risposta prima che arrivi l'altra
  const rc = answer(s, t + S.MIN, 'a', 'La montagna');
  assert.equal(rc.ok, true); assert.equal(rc.changed, true);
  assert.equal(visibleAnswers(s, 'b', t).theirs, null);
  const coins = s.coins;
  const r2 = answer(s, t + 2 * S.MIN, 'b', 'Una baita in montagna');
  assert.equal(r2.ok, true); assert.equal(r2.both, true);
  assert.equal(r2.same, true, 'montagna in comune');
  assert.equal(r2.say, SAME_COMMENT);
  assert.equal(s.coins, coins + 5);
  v = visibleAnswers(s, 'b', t);
  assert.equal(v.theirs, 'La montagna');
  assert.equal(visibleAnswers(s, 'a', t).theirs, 'Una baita in montagna');
  assert.ok(s.firsts['duo.domanda']);
  assert.ok(s.firsts['duo.uguale']);
  // dopo entrambe è chiusa
  assert.equal(answer(s, t + 3 * S.MIN, 'a', 'altro').ok, false);
  // il giorno dopo la domanda di ieri non è più "oggi"
  const tomorrow = at(12, 0, 16);
  assert.equal(visibleAnswers(s, 'a', tomorrow).mine, null);
  S.advance(s, tomorrow);
  assert.equal(s.duo.past.length, 1);
  assert.equal(s.duo.past[0].ans.a.text, 'La montagna');
});

test('risposte e regali validati', () => {
  const s = ready(5), t = at(12);
  assert.equal(answer(s, t, 'a', '   ').ok, false);
  assert.equal(answer(s, t, 'zz', 'ciao').ok, false, 'chi non è del nido');
  const long = 'x'.repeat(500);
  assert.equal(answer(s, t, 'a', long).ok, true);
  assert.equal(visibleAnswers(s, 'a', t).mine.length, 200);
  const solo = S.newGame(t, 3); S.addPlayer(solo, t, 'a', 'Ale');
  assert.equal(A.answer(solo, t, { text: 'ciao' }, 'a').ok, false, 'serve l\'altra persona');
});

test('somiglianza: parole in comune, quasi uguali, io/tu', () => {
  const s = ready(5);
  assert.equal(similarAnswers('Pizza margherita!', 'una margherita con le olive', s, 'a', 'b'), true);
  assert.equal(similarAnswers('Le pizze', 'la pizza', s, 'a', 'b'), true, 'radice semplice');
  assert.equal(similarAnswers('Parigi', 'parigii', s, 'a', 'b'), true, 'quasi uguali');
  assert.equal(similarAnswers('Ale', 'ale', s, 'a', 'b'), true);
  assert.equal(similarAnswers('Io', 'Tu', s, 'a', 'b'), true, 'Ale dice io, Bea dice tu: stessa persona');
  assert.equal(similarAnswers('Io', 'Io', s, 'a', 'b'), false, 'ciascuno dice sé stesso');
  assert.equal(similarAnswers('Bea', 'io', s, 'a', 'b'), true);
  assert.equal(similarAnswers('il mare', 'la montagna', s, 'a', 'b'), false);
  assert.equal(similarAnswers('sono molto contento', 'anche io sono molto stanca', s, 'a', 'b'), false, 'parole vuote non contano');
  assert.equal(similarAnswers('', 'ciao', s, 'a', 'b'), false);
  assert.equal(personOf(s, 'sicuramente tu', 'a'), 'b');
  assert.ok(!keyWords('ahahah boh').size);
  // il commento: uguale fisso, altrimenti uno carino e stabile
  assert.equal(commentFor(true, '2026-01-15', 3), SAME_COMMENT);
  const c = commentFor(false, '2026-01-15', 3);
  assert.ok(COMMENTS.includes(c));
  assert.equal(commentFor(false, '2026-01-15', 3), c);
  const s2 = ready(5), t = at(12);
  answer(s2, t, 'a', 'il mare');
  const r = answer(s2, t, 'b', 'la montagna');
  assert.equal(r.same, false);
  assert.ok(COMMENTS.includes(r.say));
  assert.ok(s2.firsts['duo.domanda']);
  assert.ok(!s2.firsts['duo.uguale']);
});

test('avvisi e visita: tocca all\'altro', () => {
  const s = ready(5), t = at(12);
  const r = answer(s, t, 'a', 'Il gelato');
  const msgs = DUO.notify(s, { type: 'duo.answer', by: 'a', result: r }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
  assert.match(msgs[0].body, /Ale ha risposto alla domanda del giorno: tocca a te!/);
  assert.doesNotMatch(msgs[0].body, /gelato/i, 'la risposta non esce negli avvisi');
  assert.match(DUO.onVisit(s, t, 'b'), /Ale ha risposto/);
  assert.equal(DUO.onVisit(s, t, 'a'), null);
  const r2 = answer(s, t, 'b', 'Il gelato');
  assert.match(DUO.notify(s, { type: 'duo.answer', by: 'b', result: r2 }, ['a'])[0].body, /entrambe/);
});

test('regalo: costa ghiande, lo apre solo chi lo riceve', () => {
  const s = ready(5), t = at(12);
  s.coins = 20;
  assert.equal(A.gift(s, t, { kind: 'diamante' }, 'a').ok, false);
  const r = A.gift(s, t, { kind: 'stellina', message: 'Per te, ' + 'x'.repeat(300) }, 'a');
  assert.equal(r.ok, true);
  assert.equal(s.coins, 20 - GIFT.stellina.cost);
  assert.equal(A.gift(s, t, { kind: 'stellina' }, 'a').ok, false, 'non bastano le ghiande');
  assert.equal(s.coins, 5);
  const g = s.duo.gifts[0];
  assert.equal(g.to, 'b'); assert.equal(g.from, 'a'); assert.equal(g.msg.length, 120);
  assert.deepEqual(pendingFor(s, 'b').map(x => x.id), [g.id]);
  assert.equal(pendingFor(s, 'a').length, 0);
  // il giver non può aprirlo
  assert.equal(A.open(s, t, { id: g.id }, 'a').ok, false);
  assert.equal(A.open(s, t, { id: 999 }, 'b').ok, false);
  const o = A.open(s, t + S.MIN, { id: g.id }, 'b');
  assert.equal(o.ok, true); assert.equal(o.from, 'a'); assert.equal(o.kind, 'stellina');
  assert.equal(A.open(s, t + S.MIN, { id: g.id }, 'b').ok, false, 'già scartato');
  assert.equal(shelfOf(s).length, 1);
  assert.ok(s.firsts['duo.regalo']);
  // avviso a chi l'ha fatto
  const msgs = DUO.notify(s, { type: 'duo.open', by: 'b', result: o }, ['a']);
  assert.equal(msgs.length, 1); assert.equal(msgs[0].pid, 'a');
  assert.match(msgs[0].body, /Bea ha aperto il tuo regalo: una stellina cadente/);
  // la sorpresa non si svela nell'avviso del regalo
  s.coins = 100;
  const r2 = A.gift(s, t, { kind: 'fiore' }, 'b');
  const m2 = DUO.notify(s, { type: 'duo.gift', by: 'b', result: r2 }, ['a']);
  assert.doesNotMatch(m2[0].body, /fiore/);
  // al massimo 3 in attesa per chi regala
  A.gift(s, t, { kind: 'fiore' }, 'b'); A.gift(s, t, { kind: 'fiore' }, 'b');
  assert.equal(A.gift(s, t, { kind: 'fiore' }, 'b').ok, false);
  // serve un cucciolo
  const egg = S.newGame(t, 3); S.addPlayer(egg, t, 'a', 'Ale'); S.addPlayer(egg, t, 'b', 'Bea');
  assert.equal(A.gift(egg, t, { kind: 'fiore' }, 'a').ok, false);
});

test('serie: conta i giorni curati da entrambi, riparte piano, tiene il record', () => {
  const s = ready(5, at(9, 0, 1, 2));
  const day = (d, h = 10) => at(h, 0, d, 2);
  const both = (d) => {
    care(s, day(d, 10), 'a');
    care(s, day(d, 11), 'b');
    S.advance(s, day(d, 12));
    Object.assign(s.pet, { full: 90, clean: 90, health: 90, mood: 60, energy: 90, sick: false, poops: [] });
  };
  for (let d = 1; d <= 3; d++) both(d);
  let k = streakOf(s, day(3, 13));
  assert.equal(k.cur, 3); assert.equal(k.best, 3); assert.equal(k.counted, true);
  assert.ok(s.duo.streak.miles[3]);
  assert.ok(s.firsts['duo.serie.3']);
  assert.equal(s.duo.streak.party.m, 3);
  // idempotente: ricontare lo stesso giorno non cambia nulla
  const coins = s.coins;
  countStreak(s, day(3, 14)); countStreak(s, day(3, 15)); S.advance(s, day(3, 20));
  assert.equal(s.duo.streak.cur, 3);
  assert.equal(s.coins, coins);
  // giorno 4: solo Ale
  care(s, day(4, 10), 'a');
  S.advance(s, day(4, 22));
  assert.equal(streakOf(s, day(4, 22)).cur, 3, 'fino a mezzanotte la serie regge');
  S.advance(s, day(5, 9));
  k = streakOf(s, day(5, 9));
  assert.equal(k.cur, 0, 'ricomincia, senza drammi');
  assert.equal(k.best, 3, 'il record resta');
  assert.equal(s.duo.streak.lost.n, 3);
  // la serie che riparte non tocca il cucciolo
  const pet = JSON.stringify(s.pet), c0 = s.coins;
  s.duo.streak.cur = 2; s.duo.streak.seen = '2026-03-04';
  streakTick(s, day(5, 9));
  assert.equal(s.duo.streak.cur, 0);
  assert.equal(JSON.stringify(s.pet), pet, 'il cucciolo non viene punito');
  assert.equal(s.coins, c0);
  both(5); both(6);
  assert.equal(streakOf(s, day(6, 13)).cur, 2);
  assert.equal(s.coins >= coins, true);
  // il traguardo 3 non si ripaga
  const c2 = s.coins;
  both(7);
  assert.equal(streakOf(s, day(7, 13)).cur, 3);
  assert.equal(s.coins, c2, 'traguardo già festeggiato');
});

test('serie: la cura appena prima di mezzanotte conta per quel giorno', () => {
  const s = ready(5, at(9, 0, 10, 3));
  care(s, at(20, 0, 10, 3), 'a');
  care(s, at(23, 59, 10, 3), 'b');
  S.advance(s, at(8, 0, 11, 3));
  assert.equal(s.duo.streak.cur, 1);
  assert.equal(s.duo.streak.last, '2026-04-10');
});

test('serie: i giorni dalla nonna non spezzano la serie', () => {
  const s = ready(5, at(9, 0, 1, 4));
  const day = (d, h = 10) => at(h, 0, d, 4);
  for (const d of [1, 2]) {
    care(s, day(d, 10), 'a');
    care(s, day(d, 11), 'b');
  }
  S.advance(s, day(2, 12));
  assert.equal(s.duo.streak.cur, 2);
  S.vacation(s, day(2, 12), 3, 'a');
  S.advance(s, day(5, 13));
  S.comeBack(s, day(5, 13), 'a');
  care(s, day(5, 14), 'b');
  assert.equal(s.duo.streak.cur, 2, 'non è ripartita da zero');
  care(s, day(5, 14) + S.MIN, 'a');
  S.advance(s, day(5, 15));
  assert.equal(s.duo.streak.cur, 3, 'riprende da dove era');
});

test('traguardi: ghiande, album e una festa per ognuno', () => {
  const s = ready(5);
  // simulazione veloce: 365 giorni di fila
  s.careDay = {};
  const start = new Date(2026, 0, 1);
  let coins = s.coins;
  for (let i = 0; i < 365; i++) {
    const d = new Date(start.getTime() + i * S.DAY + 12 * S.HOUR);
    const key = d.toISOString().slice(0, 10);
    s.careDay.a = key; s.careDay.b = key;
    countStreak(s, d.getTime());
  }
  assert.equal(s.duo.streak.cur, 365);
  for (const m of MILESTONES) {
    assert.ok(s.duo.streak.miles[m], `traguardo ${m}`);
    assert.ok(s.firsts[`duo.serie.${m}`]);
  }
  const total = MILESTONES.reduce((a, m) => a + MILE_COINS[m], 0);
  assert.equal(s.coins, coins + total);
});

test('lo stato del modulo è JSON puro e il server lo usa', async () => {
  const s = ready(5), t = at(12);
  answer(s, t, 'a', 'Il tè');
  answer(s, t, 'b', 'Il tè');
  s.coins = 50;
  const g = A.gift(s, t, { kind: 'te', message: 'Ciao <3' }, 'a');
  A.open(s, t, { id: g.id }, 'b');
  S.advance(s, at(12, 0, 17));
  const copy = JSON.parse(JSON.stringify(s.duo));
  assert.deepEqual(copy, s.duo);
  assert.equal(copy.gifts[0].msg, 'Ciao <3');
  assert.equal(today(s, t), '2026-01-15');
  const { Room } = await import('../server/core.js');
  const { room } = await Room.create('ABCDEF', { name: 'Ale', tz: 'Europe/Rome' });
  const p2 = room.addPlayer('Bea');
  const pid1 = Object.keys(room.state.players).find(id => id !== p2.pid);
  const out = room.act(pid1, 'duo.answer', { text: 'Il mare' });
  assert.equal(out.result.ok, true);
  assert.equal(out.event.type, 'duo.answer');
  const alerts = room.eventAlerts(out.event, []);
  assert.ok(alerts.some(m => m.pid === p2.pid && /tocca a te/.test(m.body)));
});
