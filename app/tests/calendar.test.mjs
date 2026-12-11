// Il calendario di coppia: date validate, ricorrenze (anche il 29 febbraio), conto alla rovescia,
// festa una volta all'anno, carta momento una volta sola, regalino di zampette, vecchie date di s.dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import cal, * as CAL from '../js/features/calendar.js';
import * as CL from '../js/features/collection.js';
import { QUIET } from '../server/core.js';

const A = cal.actions;
// mezzogiorno a Roma (11:00 UTC in inverno, 10:00 d'estate: sempre lo stesso giorno)
const at = (y, mo, d, h = 11) => Date.UTC(y, mo - 1, d, h);
function nest(t = at(2026, 1, 10)) {
  const s = S.newGame(t, 5);
  s.tz = 'Europe/Rome';
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Carmela');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}

test('il modulo si registra; le azioni non sono "quiet" e non danno esperienza', () => {
  assert.ok(FEATURES.includes(cal));
  assert.ok(!QUIET.has('calendar.add'));
  assert.deepEqual(cal.noXp, ['add', 'edit', 'remove']);
  for (const k of CAL.KIND_IDS) assert.ok(CL.MOMENTS.some(m => m.key === CAL.KINDS[k].moment), `${k}: manca la carta momento`);
});

test('validazione: tipo, giorno, titolo senza HTML, unicità, tetto alle date', () => {
  const t = at(2026, 1, 10), s = nest(t);
  assert.equal(A.add(s, t, { kind: 'boh', date: '2026-03-03' }, 'a').ok, false);
  assert.equal(A.add(s, t, { kind: 'altro', date: '2026-02-30', title: 'x' }, 'a').ok, false, 'giorno che non esiste');
  assert.equal(A.add(s, t, { kind: 'altro', m: 13, d: 1, title: 'x' }, 'a').ok, false);
  assert.equal(A.add(s, t, { kind: 'altro', date: '2026-03-03' }, 'a').ok, false, 'serve un titolo');
  assert.equal(A.add(s, t, { kind: 'viaggio', date: '2025-03-03', title: 'Roma', yearly: false }, 'a').ok, false, 'una volta sola, ma già passata');
  assert.equal(A.add(s, t, { kind: 'viaggio', m: 5, d: 3, title: 'Roma', yearly: false }, 'a').ok, false, 'una volta sola senza anno');
  assert.equal(A.add(s, t, { kind: 'compleanno', date: '1990-05-05', pid: 'zz' }, 'a').ok, false, 'di chi?');
  assert.equal(A.add(s, t, { kind: 'altro', date: '2026-03-03', title: 'x' }, 'intruso').ok, false);
  const r = A.add(s, t, { kind: 'altro', date: '2026-03-03', title: '<b onclick="x">Il primo</b>   <script>bacio', icon: 'nope' }, 'a');
  assert.ok(r.ok);
  const e = CAL.entries(s).find(x => x.id === r.id);
  assert.equal(e.title, 'Il primo bacio');
  assert.doesNotMatch(e.title, /[<>]/);
  assert.equal(e.icon, 'stella', 'icona sconosciuta → quella del tipo');
  const long = A.add(s, t, { kind: 'altro', date: '2026-03-04', title: 'x'.repeat(200) }, 'a');
  assert.equal(CAL.entries(s).find(x => x.id === long.id).title.length, CAL.TITLE_MAX);
  assert.ok(A.add(s, t, { kind: 'anniversario', date: '2019-06-01' }, 'a').ok);
  assert.equal(A.add(s, t, { kind: 'anniversario', date: '2019-06-02' }, 'b').ok, false, 'un anniversario solo');
  assert.ok(A.add(s, t, { kind: 'compleanno', date: '1994-08-08', pid: 'b' }, 'a').ok, 'il compleanno lo può segnare anche l\'altra persona');
  assert.equal(A.add(s, t, { kind: 'compleanno', date: '1994-08-09', pid: 'b' }, 'b').ok, false);
  while (CAL.count(s) < CAL.MAX_DATES) assert.ok(A.add(s, t, { kind: 'altro', date: '2026-04-01', title: `d${CAL.count(s)}` }, 'b').ok);
  assert.equal(A.add(s, t, { kind: 'altro', date: '2026-04-01', title: 'troppe' }, 'b').ok, false, 'al massimo 40');
});

test('modificare e togliere: lo può fare chiunque; il vecchio s.dates resta allineato', () => {
  const t = at(2026, 1, 10), s = nest(t);
  const r = A.add(s, t, { kind: 'anniversario', date: '2020-06-01' }, 'a');
  assert.equal(s.dates.anniversary, '06-01');
  assert.ok(A.edit(s, t, { id: r.id, date: '2020-07-14', yearly: true, keepYear: true }, 'b').ok);
  const e = CAL.entries(s).find(x => x.id === r.id);
  assert.deepEqual([e.m, e.d, e.y, e.by], [7, 14, 2020, 'b']);
  assert.equal(s.dates.anniversary, '07-14');
  assert.ok(A.remove(s, t, { id: r.id }, 'b').ok);
  assert.equal(s.dates.anniversary, null);
  assert.equal(A.remove(s, t, { id: r.id }, 'a').ok, false);
  // e al contrario: dal vecchio modulo delle Opzioni al calendario
  S.setDates(s, t, 'a', { anniversary: '09-09', birthday: '03-21' });
  const ids = CAL.entries(s).map(x => x.id).sort();
  assert.deepEqual(ids, ['anniversario', 'compleanno.a']);
  assert.equal(CAL.titleOf(s, CAL.entries(s).find(x => x.id === 'compleanno.a')), 'Il compleanno di Ale');
  CAL.sync(s);
  S.setDates(s, t, 'a', { birthday: null });
  assert.deepEqual(CAL.entries(s).map(x => x.id), ['anniversario']);
});

test('ricorrenza ogni anno, anche il 29 febbraio (negli anni normali si festeggia il 28)', () => {
  const e = { yearly: true, m: 2, d: 29, y: null };
  assert.deepEqual(CAL.occurrence(e, 2028), { y: 2028, m: 2, d: 29 });
  assert.deepEqual(CAL.occurrence(e, 2027), { y: 2027, m: 2, d: 28 });
  const one = { yearly: false, m: 5, d: 2, y: 2027 };
  assert.equal(CAL.occurrence(one, 2026), null);
  assert.deepEqual(CAL.occurrence(one, 2027), { y: 2027, m: 5, d: 2 });
  assert.equal(CAL.occurrence({ yearly: true, m: 1, d: 1, y: 2030 }, 2029), null, 'prima del suo anno non c\'è');
  assert.deepEqual(CAL.nextOccurrence(e, { y: 2026, m: 3, d: 1 }), { y: 2027, m: 2, d: 28 });
  // 29 febbraio senza anno si può segnare; con un anno non bisestile no
  const t = at(2026, 1, 10), s = nest(t);
  assert.ok(A.add(s, t, { kind: 'altro', m: 2, d: 29, title: 'Bisestile' }, 'a').ok);
  assert.equal(A.add(s, t, { kind: 'altro', date: '2027-02-29', title: 'No' }, 'a').ok, false);
  assert.ok(A.add(s, t, { kind: 'altro', date: '2026-02-29'.replace('2026', '2028'), title: 'Sì' }, 'a').ok);
  // si festeggia il 28 febbraio 2026
  assert.equal(CAL.todayList(s, at(2026, 2, 28)).filter(x => x.title === 'Bisestile').length, 1);
  assert.equal(CAL.todayList(s, at(2026, 3, 1)).length, 0);
});

test('conto alla rovescia: la prossima data, in ordine, con gli anni', () => {
  const t = at(2026, 1, 10), s = nest(t);
  A.add(s, t, { kind: 'conosciuti', date: '2018-01-20', keepYear: true }, 'a');
  A.add(s, t, { kind: 'compleanno', date: '1995-01-11', pid: 'a', keepYear: false }, 'b');
  A.add(s, t, { kind: 'viaggio', date: '2026-01-15', title: 'Lisbona', yearly: false }, 'a');
  const up = CAL.upcoming(s, t);
  assert.deepEqual(up.map(x => [x.e.kind, x.days]), [['compleanno', 1], ['viaggio', 5], ['conosciuti', 10]]);
  assert.equal(up[2].years, 8);
  assert.equal(up[0].years, null, 'senza anno non si contano');
  assert.equal(CAL.nextDate(s, t).e.kind, 'compleanno');
  assert.equal(CAL.fmtUntil(0), 'oggi');
  assert.equal(CAL.fmtUntil(1), 'domani');
  assert.equal(CAL.fmtUntil(12), 'tra 12 giorni');
  // dopo il viaggio: il viaggio passa tra le date passate
  const later = at(2026, 1, 16);
  assert.ok(!CAL.upcoming(s, later).some(x => x.e.kind === 'viaggio'));
  assert.equal(CAL.past(s, later).length, 1);
  // il compleanno, passato, torna l'anno dopo
  assert.equal(CAL.upcoming(s, later).find(x => x.e.kind === 'compleanno').o.y, 2027);
  // il fuso della coppia decide "oggi": alle 23:30 UTC del 10 a Roma è già l'11
  assert.equal(CAL.todayList(s, Date.UTC(2026, 0, 10, 23, 30)).length, 1);
  assert.equal(CAL.todayList(s, Date.UTC(2026, 0, 10, 22, 30)).length, 0);
});

test('il giorno giusto: festa una volta all\'anno, regalino, riga nel diario con i nomi, carta momento una volta sola', () => {
  const t0 = at(2026, 1, 10), s = nest(t0);
  A.add(s, t0, { kind: 'conosciuti', date: '2020-03-05', keepYear: true }, 'a');
  // il giorno prima: promemoria nel diario (una volta) e avviso alla prima apertura (una volta per persona)
  const eve = at(2026, 3, 4);
  CAL.celebrateNow(s, eve); // (il server lo fa nel tick, ogni minuto, e a ogni azione)
  assert.equal(s.log.filter(l => /^Domani nel calendario: il giorno in cui vi siete conosciuti/.test(l.text)).length, 1);
  assert.match(cal.onVisit(s, eve, 'a'), /^Domani: Il giorno in cui vi siete conosciuti\. Gnocco/);
  assert.equal(cal.onVisit(s, eve + S.HOUR, 'a'), null);
  assert.ok(cal.onVisit(s, eve, 'b'));
  CAL.celebrateNow(s, eve + 2 * S.HOUR, true);
  assert.equal(s.log.filter(l => /^Domani nel calendario/.test(l.text)).length, 1, 'il promemoria non si ripete');
  // il giorno: festa
  const day = at(2026, 3, 5, 8);
  const coins = s.coins;
  CAL.celebrateNow(s, day);
  assert.equal(s.coins, coins + CAL.GIFT, 'il regalino');
  const note = s.log.find(l => l.kind === 'party' && /vi siete conosciuti, 6 anni fa/.test(l.text));
  assert.ok(note, 'la riga del diario');
  assert.match(note.text, /Gnocco ha appeso i festoni/);
  assert.match(note.text, /Ale e Carmela/);
  assert.match(note.text, /10 zampette/);
  assert.ok(s.firsts['cal.conosciuti']);
  const R = CAL.peek(s).recent.at(-1);
  assert.match(R.line, /Ale e Carmela/);
  assert.equal(R.line, CAL.sweetLine(s, CAL.entries(s)[0], { y: 2026, m: 3, d: 5 }), 'la frase è la stessa sui due telefoni');
  // la carta momento, a tutti e due, una volta sola
  CL.grantMoments(s, day);
  for (const pid of ['a', 'b']) assert.equal(CL.countIn(s, pid, 'momento:conosciuti'), 1);
  // lo stesso giorno, altre visite e altri tick: niente di nuovo
  const c1 = s.coins, l1 = s.log.length;
  CAL.celebrateNow(s, day + 3 * S.HOUR);
  assert.deepEqual(S.visit(s, day + 3 * S.HOUR, 'b').special, []);
  CAL.celebrateNow(s, day + 4 * S.HOUR, true);
  assert.equal(s.coins, c1 + 5, 'solo il bonus della visita');
  assert.equal(s.log.filter((l, i) => i >= l1 && l.kind === 'party').length, 0);
  assert.equal(S.specialDay(s, day).length, 1, 'oggi è un giorno speciale (cappellino)');
  assert.equal(S.specialDay(s, day + S.DAY).length, 0);
  // togliere e rimettere la stessa data non rifà la festa
  A.remove(s, day, { id: 'conosciuti' }, 'b');
  A.add(s, day, { kind: 'conosciuti', date: '2020-03-05' }, 'b');
  assert.equal(s.coins, c1 + 5);
  // l'anno dopo: di nuovo festa e regalino, ma la carta resta una
  const next = at(2027, 3, 5);
  const c2 = s.coins;
  CAL.celebrateNow(s, next);
  assert.equal(s.coins - c2 >= CAL.GIFT, true);
  assert.ok(s.log.some(l => l.at >= at(2027, 3, 5, 0) && l.kind === 'party' && /conosciuti/.test(l.text)));
  CL.grantMoments(s, next);
  assert.equal(CL.countIn(s, 'a', 'momento:conosciuti'), 1);
});

test('una data per oggi, appena segnata: si festeggia subito', () => {
  const t = at(2026, 1, 10), s = nest(t);
  const c = s.coins;
  const r = A.add(s, t, { kind: 'compleanno', date: '1996-01-10', pid: 'b', keepYear: true }, 'a');
  assert.ok(r.ok && r.party, 'la festa è nel risultato');
  assert.match(r.say, /Carmela/);
  assert.equal(s.coins, c + CAL.GIFT);
  assert.ok(s.log.some(l => /Oggi è il compleanno di Carmela: 30 anni!/.test(l.text)));
  assert.ok(s.firsts.compleanno);
  assert.deepEqual(S.specialDay(s, t).map(x => x.kind), ['birthday']);
});

test('date libere e viaggi: il regalino ha un tetto all\'anno (aggiungere date non è una miniera)', () => {
  let t = at(2026, 1, 10);
  const s = nest(t);
  const c0 = s.coins;
  for (let i = 0; i < CAL.CUSTOM_GIFTS + 5; i++) {
    const day = new Date(t).toISOString().slice(0, 10);
    assert.ok(A.add(s, t, { kind: 'altro', date: day, title: `Festa ${i}` }, 'a').ok);
    A.remove(s, t, { id: CAL.entries(s).at(-1).id }, 'a');
    t += S.DAY;
  }
  assert.equal(s.coins - c0, CAL.CUSTOM_GIFTS * CAL.GIFT);
  assert.ok(s.firsts['cal.altro']);
});

test('le vecchie date (s.dates) si festeggiano come prima e la festa già fatta non si ripete', () => {
  const t = at(2026, 1, 10), s = nest(t);
  s.dates = { anniversary: '01-20', birthdays: { a: '01-20' } };
  s.celebrated = { '2026:birthday:a': at(2026, 1, 20, 7) }; // il compleanno l'aveva già festeggiato la versione di prima
  const c = s.coins;
  const v = S.visit(s, at(2026, 1, 20), 'a');
  assert.deepEqual(v.special, [{ kind: 'anniversary' }]);
  assert.equal(s.coins, c + 5 + CAL.GIFT);
  assert.ok(s.firsts.anniversario);
});

test('a mezzanotte, con il telefono aperto: la festa arriva dal tick', () => {
  const t = Date.UTC(2026, 0, 10, 21, 30), s = nest(t); // 22:30 a Roma
  A.add(s, t, { kind: 'anniversario', date: '2021-01-11' }, 'a');
  assert.equal(CAL.peek(s).recent.length, 0);
  S.advance(s, t + 2 * S.HOUR); // 00:30 dell'11
  assert.equal(CAL.peek(s).recent.length, 1);
  assert.ok(s.log.some(l => /^Buon 5° anniversario, Ale e Carmela!/.test(l.text)));
});
