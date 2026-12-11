// Il ciclo della vita: esperienza, livelli, età, uscite da solo, incontro, matrimonio e nuovo uovo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import life, * as LF from '../js/features/life.js';

const T0 = new Date(2027, 0, 4, 9, 0).getTime();

function hatched(seed = 3) {
  const s = S.newGame(T0, seed);
  S.addPlayer(s, T0, 'a', 'Ale');
  S.addPlayer(s, T0, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  return s;
}
// Tiene il cucciolo in forma mentre il tempo passa (a passi di 3 ore).
function live(s, from, hours, each) {
  let t = from;
  for (let k = 0; k < hours; k += 3) {
    t += 3 * S.HOUR;
    S.advance(s, t);
    if (s.phase !== 'pet') break;
    Object.assign(s.pet, { full: 80, clean: 80, mood: 75, health: 95, energy: 80, sick: false, poops: [], lonely: 0, flags: {} });
    S.care(s, t, 'a', 0);
    if (each) each(t);
  }
  return t;
}

test('la curva dei livelli: infinita, lenta, e i traguardi nei tempi giusti', () => {
  assert.equal(LF.levelOf(0), 1);
  assert.equal(LF.levelOf(LF.xpFor(5)), 5);
  assert.equal(LF.levelOf(LF.xpFor(5) - 1), 4);
  assert.equal(LF.levelOf(LF.xpFor(200)), 200);
  // con una giornata piena (~140 di esperienza) il livello 10 arriva in circa tre settimane, il 20 in circa tre mesi
  const day = 140;
  assert.ok(LF.xpFor(10) / day > 15 && LF.xpFor(10) / day < 30);
  assert.ok(LF.xpFor(20) / day > 70 && LF.xpFor(20) / day < 110);
  assert.ok(LF.xpFor(50) / day > 450);
});

test('esperienza: in due vale di più, con un tetto al giorno, e le azioni a raffica non contano', () => {
  const s = hatched();
  const t = T0 + S.HOUR;
  S.advance(s, t);
  life.onAction(s, t, 'feed', { ok: true }, 'a');
  assert.equal(s.pet.xp, LF.XP.feed);
  life.onAction(s, t, 'feed', { ok: true }, 'b');
  // l'altro aveva già fatto qualcosa: ×1.2, più il bonus di coppia della giornata
  assert.equal(Math.round(s.pet.xp * 10) / 10, Math.round((LF.XP.feed * 2.2 + LF.RULES.duoBonus) * 10) / 10);
  const before = s.pet.xp;
  life.onAction(s, t, 'tug.pull', { ok: true }, 'a');
  life.onAction(s, t, 'feed', { ok: false }, 'a');
  assert.equal(s.pet.xp, before);
  for (let i = 0; i < 500; i++) life.onAction(s, t, 'bath', { ok: true }, 'a');
  assert.ok(s.life.day.xp <= LF.RULES.dayHard + 1e-9);
  const capped = s.pet.xp;
  life.onAction(s, t, 'bath', { ok: true }, 'a');
  assert.equal(s.pet.xp, capped, 'oltre il tetto non si guadagna');
  // il giorno dopo si ricomincia
  life.onAction(s, t + S.DAY, 'bath', { ok: true }, 'a');
  assert.ok(s.pet.xp > capped);
  assert.ok(s.life.nest >= s.pet.xp);
});

test('salire di livello dà zampette e resta nel registro', () => {
  const s = hatched();
  const t = T0 + S.HOUR;
  S.advance(s, t);
  const coins = s.coins;
  LF.gain(s, t, LF.xpFor(5), 'a', true);
  assert.equal(LF.levelOf(s.pet.xp), 5);
  assert.ok(s.coins > coins);
  assert.ok(s.firsts['life.lv5']);
});

test('le età: neonato, cucciolo, adolescente (tempo e livello), adulto solo con il livello 15', () => {
  const s = hatched();
  assert.equal(S.stageOf(s, T0 + S.HOUR), 'Neonato');
  let t = live(s, T0, 4 * 24);
  assert.equal(S.stageOf(s, t), 'Cucciolo');
  t = live(s, t, 12 * 24);
  assert.equal(S.stageOf(s, t), 'Cucciolo', 'a 16 giorni ma con poco livello resta cucciolo');
  LF.gain(s, t, LF.xpFor(8), 'a', true);
  assert.equal(S.stageOf(s, t), 'Adolescente');
  t = live(s, t, 30 * 24);
  assert.ok(!s.pet.form, 'a 46 giorni ma sotto il livello 15 non diventa adulto');
  LF.gain(s, t, LF.xpFor(15), 'a', true);
  t = live(s, t, 6);
  assert.ok(s.pet.form, 'ora sì');
  assert.equal(S.stageOf(s, t), 'Adulto');
  assert.ok(s.pet.adultAt);
});

function adult(seed = 3) {
  const s = hatched(seed);
  s.pet.form = 'coccolone';
  s.pet.adultAt = T0;
  s.pet.xp = LF.xpFor(22);
  s.pet.bornAt = T0 - 60 * S.DAY;
  return s;
}

test('la sera chiede di uscire; se dite sì esce da solo e torna con una storia', () => {
  const s = adult();
  let asked = null;
  live(s, T0, 20 * 24, (t) => { if (!asked && s.life.ask) asked = t; });
  assert.ok(asked, 'in venti giorni almeno una volta');
  const h = S.hourOf(asked, s.tz);
  assert.ok(h >= LF.RULES.askFrom && h < LF.RULES.askTo);
  // una richiesta nuova, a mano
  const t = live(s, s.t, 6);
  s.life.ask = { at: t, until: t + S.HOUR };
  const r = life.actions.answer(s, t, { yes: true }, 'b');
  assert.ok(r.ok && s.pet.away && s.pet.away.kind === 'solo');
  const outs = s.life.outings;
  S.advance(s, t + 5 * S.HOUR);
  assert.equal(s.pet.away, null);
  assert.equal(s.life.outings, outs + 1);
  assert.ok(s.life.lastOut && s.life.lastOut.story);
  // e il no
  s.life.ask = { at: t, until: t + 9 * S.HOUR };
  assert.equal(life.actions.answer(s, t + 5 * S.HOUR, { yes: false }, 'a').yes, false);
  assert.equal(s.life.ask, null);
});

test('incontro, visite, domanda, due sì: matrimonio, casa nuova e un uovo da accudire', () => {
  const s = adult(11);
  let t = live(s, T0, 25 * 24);
  // tante uscite finché conosce qualcuno
  for (let i = 0; i < 40 && !s.life.partner; i++) {
    t = live(s, t, 24);
    Object.assign(s.pet, { full: 80, energy: 80, sick: false, asleep: false });
    s.life.ask = { at: t, until: t + S.HOUR };
    life.actions.answer(s, t, { yes: true }, 'a');
    t += 5 * S.HOUR;
    S.advance(s, t);
  }
  assert.ok(s.life.partner, 'prima o poi conosce qualcuno');
  const partner = s.life.partner.name;
  assert.ok(s.life.species[s.life.partner.species], 'la specie del partner è stata vista');
  // il partner viene a trovarlo; dopo due settimane e abbastanza visite arriva la domanda
  t = live(s, t, 40 * 24, () => { if (s.life.proposal) {} });
  assert.ok(s.life.proposal, 'la domanda');
  const name = s.pet.name, sp = s.pet.species;
  assert.equal(life.actions.bless(s, t, { yes: true }, 'a').step, 'waiting');
  const r = life.actions.bless(s, t, { yes: true }, 'b');
  assert.equal(r.step, 'wedding');
  assert.equal(s.phase, 'egg');
  assert.equal(s.life.homes.length, 1);
  assert.equal(s.life.homes[0].name, name);
  assert.equal(s.life.homes[0].partner.name, partner);
  assert.ok(s.egg.inherit && s.egg.inherit.gen === 2);
  assert.ok(s.life.wedding);
  assert.ok(s.firsts['life.matrimonio']);
  // il piccolo nasce, la specie si sblocca, e gli sposi ogni tanto passano
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Piccolo', 'a');
  assert.equal(s.pet.family.gen, 2);
  assert.ok(s.life.species[s.pet.species].n >= 1);
  assert.equal(s.life.partner, null);
  let visited = false;
  live(s, t, 60 * 24, () => { if (s.life.homeVisit) visited = true; });
  assert.ok(visited, 'in due mesi passano almeno una volta');
  assert.ok(sp);
});

test('"non ancora": la domanda torna dopo una settimana', () => {
  const s = adult(5);
  const t = T0 + S.HOUR;
  S.advance(s, t);
  s.life.partner = { name: 'Lilla', species: 'perla', met: t - 20 * S.DAY, visits: 9, dates: 0, tint: 0 };
  s.life.proposal = { at: t, yes: {} };
  const r = life.actions.bless(s, t, { yes: false }, 'a');
  assert.equal(r.step, 'later');
  assert.equal(s.life.proposal, null);
  assert.ok(s.life.nextProposal >= t + 7 * S.DAY - 1);
});

test('la sera: se alle 18 ha fame non perde la serata, può chiedere di uscire dopo che ha mangiato', () => {
  let asked = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const t0 = Date.UTC(2027, 4, 10, 15, 30); // 17:30 a Roma
    const s = S.newGame(t0, seed, { tz: 'Europe/Rome' });
    S.addPlayer(s, t0, 'a', 'Ale'); S.addPlayer(s, t0, 'b', 'Bea');
    for (let i = 0; i < 20; i++) { S.warmEgg(s, t0, 1000, 'a'); S.warmEgg(s, t0, 1000, 'b'); }
    S.hatch(s, t0, 'Gnocco', 'a');
    Object.assign(s.pet, { form: 'sportivo', full: 10, energy: 90 });
    S.advance(s, t0 + 1.5 * S.HOUR); // le 19:00
    assert.ok(!(s.life && s.life.ask), 'con la fame non chiede');
    s.pet.full = 90;
    S.advance(s, t0 + 2 * S.HOUR);
    if (s.life.ask) asked++;
  }
  assert.ok(asked >= 3 && asked <= 18, `${asked} su 30 (circa il 30%)`);
});
