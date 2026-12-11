// Tappa 4: i dettagli.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as D from '../js/duty.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();

function couple(seed = 5) {
  const s = S.newGame(at(9), seed);
  S.addPlayer(s, at(9), 'a', 'Ale');
  S.addPlayer(s, at(9), 'b', 'Bea');
  return s;
}
function hatched(seed = 5, t = at(9)) {
  const s = couple(seed);
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}

test('la specie segreta esce solo da un uovo covato di notte da tutti e due', () => {
  let secretAtNight = 0, secretByDay = 0;
  for (let seed = 1; seed < 200; seed++) {
    if (hatched(seed * 31, at(23)).pet.species === 'stellino') secretAtNight++;
    if (hatched(seed * 31, at(11)).pet.species === 'stellino') secretByDay++;
  }
  assert.equal(secretByDay, 0);
  assert.ok(secretAtNight > 15 && secretAtNight < 70, `notte: ${secretAtNight}/199`);
});

test('dopo cinque settimane diventa adulto, nella forma che gli avete dato', () => {
  const s = hatched();
  for (let i = 0; i < 30; i++) S.play(s, at(10) + i * S.HOUR * 2, 'a');
  s.pet.lastCareAt = at(10, 0, 18, 1); // niente abbandono nella prova
  s.pet.lonely = 0;
  const later = s.pet.bornAt + 35 * S.DAY + S.HOUR;
  s.pet.lastCareAt = later - S.HOUR;
  s.t = later - S.HOUR;
  S.advance(s, later);
  assert.equal(s.pet.form, 'sportivo');
  assert.ok(s.firsts.adulto);
});

test('dalla nonna non si sporca, non ha fame e torna con le cartoline', () => {
  const s = hatched();
  S.advance(s, at(10));
  s.pet.full = 50;
  assert.ok(S.vacation(s, at(10), 3, 'a').ok);
  assert.equal(S.describe(s, at(11)).away, true);
  S.advance(s, at(10) + 2 * S.DAY);
  assert.equal(s.phase, 'pet');
  assert.equal(s.pet.full, 50, 'il tempo dalla nonna non pesa');
  assert.deepEqual(D.needsAt(s, at(10) + 2 * S.DAY), [], 'nessun avviso');
  const coins = s.coins;
  S.advance(s, at(10) + 3 * S.DAY + S.MIN);
  assert.equal(s.pet.away, null);
  assert.ok(s.postcards.length >= 2);
  assert.ok(s.coins > coins);
  assert.ok(s.pet.full >= 79, `sazietà ${s.pet.full}`);
});

test('si può andare a riprenderlo prima', () => {
  const s = hatched();
  S.vacation(s, at(10), 7, 'a');
  const r = S.comeBack(s, at(10) + S.DAY, 'b');
  assert.ok(r.ok);
  assert.equal(s.pet.away, null);
  assert.ok(s.postcards.length >= 1 && s.postcards.length <= 2);
});

test('dopo una notte di sonno racconta un sogno della giornata', () => {
  const s = hatched();
  s.pet.full = 20;
  S.feed(s, at(19), S.SPECIES[s.pet.species].likes[0], 'b');
  S.play(s, at(20), 'a');
  S.advance(s, at(22, 30));
  if (!s.pet.asleep) S.toggleLights(s, at(22, 30), 'a');
  S.advance(s, at(12, 0, 16));
  assert.equal(s.pet.asleep, false);
  assert.ok(s.pet.lastDream, 'ha sognato');
  assert.match(s.pet.lastDream.text, /palla di Ale|montagna|pioggia|pentola|campo|lago/);
});

test('anniversario e compleanni: festa una volta sola, con le ghiande', () => {
  const s = hatched();
  S.setDates(s, at(9), 'a', { anniversary: '01-20', birthday: '01-20' });
  S.setDates(s, at(9), 'b', { birthday: '13-40' });
  assert.equal(s.dates.birthdays.b, null, 'data non valida');
  const coins = s.coins;
  const v = S.visit(s, at(10, 0, 20), 'a');
  assert.equal(v.special.length, 2);
  assert.equal(s.coins, coins + 5 + 20);
  S.visit(s, at(11, 0, 20), 'b');
  assert.equal(s.coins, coins + 5 + 20 + 5, 'la festa non si ripete');
});

test('la pioggia piace a Muschio e sporca le zampe', () => {
  const s = hatched();
  s.pet.species = 'muschio';
  s.weather = { kind: 'rain', temp: 9, at: at(10) };
  const c0 = s.pet.clean;
  S.advance(s, at(12));
  assert.ok(s.pet.clean < c0 - 2.5);
  assert.equal(S.weatherKind(61), 'rain');
  assert.equal(S.weatherKind(73), 'snow');
  assert.equal(S.weatherKind(0), 'clear');
});

test('bigliettini: si appendono, si leggono, chi scrive non li "legge"', () => {
  const s = hatched();
  const r = S.leaveNote(s, at(10), '  Ti amo, ricordati la zuppa <3  ', 'a');
  assert.ok(r.ok);
  assert.equal(s.notes[0].text, 'Ti amo, ricordati la zuppa <3');
  assert.equal(S.readNote(s, at(11), r.id, 'a').ok, false);
  assert.ok(S.readNote(s, at(11), r.id, 'b').ok);
  assert.equal(s.notes[0].read, true);
  assert.equal(S.leaveNote(s, at(10), '   ', 'a').ok, false);
});

test('la palla lanciata all\'altro conta come gioco', () => {
  const s = hatched();
  const r = S.toss(s, at(10), 'a');
  assert.ok(r.ok);
  assert.ok(s.firsts.lancio);
  assert.match(s.log.at(-1).text, /telefono di Bea/);
});

test('i bigliettini si staccano', () => {
  const s = hatched();
  const r = S.leaveNote(s, at(10), 'Ciao', 'a');
  assert.equal(S.removeNote(s, at(11), r.id, 'b').ok, true);
  assert.equal(s.notes.length, 0);
  assert.equal(S.removeNote(s, at(11), r.id, 'a').ok, false);
});
