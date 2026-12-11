// Insegnagli i trucchi: ci vuole tempo, non è scontato.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import tricks, { TRICKS, RULES, trickState, unlocked, trainerOf, attemptsLeft, chanceOf } from '../js/features/tricks.js';

const at = (h, m = 0, d = 1, mo = 1) => new Date(2026, mo, d, h, m).getTime();
const TRY = tricks.actions.try;

function hatched(seed = 7) {
  const s = S.newGame(at(9), seed);
  S.addPlayer(s, at(9), 'a', 'Ale');
  S.addPlayer(s, at(9), 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, at(9), 1000, 'a'); S.warmEgg(s, at(9), 1000, 'b'); }
  S.hatch(s, at(9), 'Gnocco', 'a');
  return s;
}
// Lo teniamo in forma: qui conta solo l'allenamento.
function wellAt(s, t) {
  S.advance(s, t);
  const p = s.pet;
  Object.assign(p, { full: 80, clean: 90, energy: 80, mood: 65, health: 100, asleep: false, sick: false, lightsOff: false, poops: [], grudgeUntil: 0 });
  p.lastCareAt = t;
}
function attempt(s, t, id, by = 'a') {
  wellAt(s, t);
  const g = TRICKS.find(x => x.id === id).gesture;
  return TRY(s, t, { trick: id, gesture: g }, by);
}
// Una sessione: tutte le prove utili finché non si stanca.
function session(s, t, id, by = 'a') {
  let n = 0;
  for (let i = 0; i < 20; i++) {
    const r = attempt(s, t + i * 20e3, id, by);
    if (!r.ok) break;
    n++;
  }
  return n;
}

test('si stanca dopo poche prove dello stesso trucco, poi gli torna la voglia', () => {
  const s = hatched();
  const n = session(s, at(10), 'seduto');
  assert.equal(n, RULES.perWindow);
  const r = attempt(s, at(10, 10), 'seduto');
  assert.equal(r.ok, false);
  assert.match(r.say, /stanco di questo trucco/);
  assert.equal(attemptsLeft(s, 'seduto', at(10, 10)).left, 0);
  assert.equal(session(s, at(13, 5), 'seduto'), RULES.perWindow, 'dopo tre ore riprende');
});

test('ci vogliono settimane di pratica regolare: due sessioni al giorno', () => {
  const s = hatched(11);
  let day = 0;
  while (!trickState(s, 'seduto').learnedAt && day < 80) {
    session(s, at(9, 0, 1 + day), 'seduto', 'a');
    session(s, at(19, 0, 1 + day), 'seduto', 'b');
    day++;
  }
  assert.ok(day >= 14 && day <= 24, `Seduto imparato in ${day} giorni`);
  assert.ok(s.firsts.trucco_seduto);
  assert.match(s.firsts.trucco_seduto.text, /Il primo trucco: Seduto!/);
});

test('anche allenandosi ogni tre ore non si fa prima di due settimane', () => {
  const s = hatched(3);
  let day = 0;
  while (!trickState(s, 'seduto').learnedAt && day < 80) {
    for (const h of [8, 11, 14, 17, 20]) session(s, at(h, 0, 1 + day), 'seduto');
    day++;
  }
  assert.ok(day >= 14, `con l'impegno massimo: ${day} giorni`);
});

test('i trucchi più avanti richiedono più tempo', () => {
  const daysFor = (id) => {
    const s = hatched(5);
    // sblocchiamo tutto per misurare solo questo trucco
    for (const x of TRICKS) { const tr = (s.pet.tricks ??= { list: {} }).list[x.id] = { p: 0, best: 50, last: 0, win: [], day: null, gain: 0, by: {}, ok: 0, tries: 0, learnedAt: null, rusty: false }; void tr; }
    let day = 0;
    while (!trickState(s, id).learnedAt && day < 120) { session(s, at(9, 0, 1 + day), id); session(s, at(19, 0, 1 + day), id); day++; }
    return day;
  };
  const first = daysFor('seduto'), last = daysFor('morto');
  assert.ok(last > first * 1.5, `Seduto ${first} giorni, Fai il morto ${last} giorni`);
  assert.ok(last >= 26, `Fai il morto ${last} giorni`);
});

test('i trucchi si sbloccano in ordine, al 40% del precedente', () => {
  const s = hatched();
  assert.ok(unlocked(s, 'seduto'));
  assert.equal(unlocked(s, 'zampa'), false);
  const r = attempt(s, at(10), 'zampa');
  assert.equal(r.ok, false);
  assert.match(r.say, /Seduto/);
  let day = 0;
  while (trickState(s, 'seduto').best < 40) { session(s, at(9, 0, 1 + day), 'seduto'); session(s, at(19, 0, 1 + day), 'seduto'); day++; }
  assert.ok(day >= 5, `40% in ${day} giorni`);
  assert.ok(unlocked(s, 'zampa'));
  assert.equal(unlocked(s, 'giravolta'), false);
  assert.ok(attempt(s, at(12, 0, 1 + day), 'zampa').ok);
  assert.ok(s.log.some(e => /trucco nuovo: Zampa/.test(e.text)));
});

test('il gesto sbagliato non conta e non stanca', () => {
  const s = hatched();
  wellAt(s, at(10));
  const r = TRY(s, at(10), { trick: 'seduto', gesture: 'circle' }, 'a');
  assert.equal(r.ok, false);
  assert.equal(r.wrongGesture, true);
  assert.equal(attemptsLeft(s, 'seduto', at(10)).left, RULES.perWindow);
  assert.equal(TRY(s, at(10), { trick: 'volare', gesture: 'down' }, 'a').ok, false);
  assert.equal(TRY(s, at(10), { trick: { x: 1 }, gesture: null }, 'a').ok, false);
});

test('rifiuta quando dorme, è malato o è dalla nonna', () => {
  const s = hatched();
  wellAt(s, at(10));
  s.pet.asleep = true;
  assert.match(TRY(s, at(10), { trick: 'seduto', gesture: 'down' }, 'a').say, /dormendo/);
  s.pet.asleep = false; s.pet.sick = true;
  assert.equal(TRY(s, at(10), { trick: 'seduto', gesture: 'down' }, 'a').ok, false);
  s.pet.sick = false; s.pet.energy = 10;
  assert.equal(TRY(s, at(10), { trick: 'seduto', gesture: 'down' }, 'a').ok, false);
  s.pet.energy = 80;
  S.vacation(s, at(10), 2, 'a');
  assert.match(TRY(s, at(11), { trick: 'seduto', gesture: 'down' }, 'a').say, /nonna/);
  assert.equal(trickState(s, 'seduto').tries, 0);
});

test('senza ripasso per giorni se ne dimentica: un trucco imparato si arrugginisce', () => {
  const s = hatched(13);
  let day = 0;
  while (!trickState(s, 'seduto').learnedAt) { session(s, at(9, 0, 1 + day), 'seduto'); session(s, at(19, 0, 1 + day), 'seduto'); day++; }
  const t0 = at(20, 0, 1 + day);
  wellAt(s, t0);
  assert.equal(trickState(s, 'seduto').p, 100);
  wellAt(s, t0 + 3 * S.DAY);
  assert.equal(trickState(s, 'seduto').p, 100, 'pochi giorni senza ripasso non pesano');
  for (let d = 5; d <= 16; d++) wellAt(s, t0 + d * S.DAY);
  const tr = trickState(s, 'seduto');
  assert.ok(tr.p < 80, `dopo 16 giorni: ${tr.p}`);
  assert.equal(tr.rusty, true);
  assert.ok(tr.learnedAt, 'resta tra i trucchi imparati');
  assert.ok(s.log.some(e => /arrugginito/.test(e.text)));
  // il ripasso: qualche giorno di pratica e torna come nuovo
  let d = 0;
  while (trickState(s, 'seduto').rusty && d < 20) { const base = t0 + (17 + d) * S.DAY; session(s, base, 'seduto'); session(s, base + 10 * S.HOUR, 'seduto'); d++; }
  assert.equal(trickState(s, 'seduto').rusty, false);
  assert.ok(d >= 2, `ripasso in ${d} giorni`);
});

test('anche un trucco a metà si dimentica, piano', () => {
  const s = hatched();
  for (let d = 0; d < 4; d++) session(s, at(9, 0, 1 + d), 'seduto');
  const p0 = trickState(s, 'seduto').p;
  for (let d = 4; d < 12; d++) wellAt(s, at(9, 0, 1 + d));
  const p1 = trickState(s, 'seduto').p;
  assert.ok(p1 < p0 && p1 > 0, `${p0} → ${p1}`);
});

test('obbedisce meglio a chi lo ha allenato di più, e il Diario lo sa', () => {
  const s = hatched(21);
  for (let d = 0; d < 6; d++) { session(s, at(9, 0, 1 + d), 'seduto', 'a'); if (d % 3 === 0) session(s, at(19, 0, 1 + d), 'seduto', 'b'); }
  assert.equal(trainerOf(s), 'a');
  s.pet.bond.a = s.pet.bond.b = 40;
  assert.ok(chanceOf(s, 'seduto', 'a') > chanceOf(s, 'seduto', 'b') + 0.1);
  {
    // e su tanti tentativi si vede
    let okA = 0, okB = 0;
    for (let i = 0; i < 400; i++) {
      const c = JSON.parse(JSON.stringify(s));
      wellAt(c, at(10, 0, 7)); c.pet.bond.a = c.pet.bond.b = 40; c.seed = 1 + (i * 2654435761) % 2147483646;
      if (TRY(c, at(10, 0, 7), { trick: 'seduto', gesture: 'down' }, 'a').success) okA++;
      c.seed = 1 + (i * 2654435761) % 2147483646; c.pet.tricks.list.seduto.win = [];
      if (TRY(c, at(10, 1, 7), { trick: 'seduto', gesture: 'down' }, 'b').success) okB++;
    }
    assert.ok(okA > okB, `Ale ${okA}, Bea ${okB}`);
  }
});

test('ricompense piccole: umore, legame, poche ghiande al giorno, album', () => {
  const s = hatched(2);
  const c0 = s.coins;
  for (const h of [8, 11, 14, 17, 20]) session(s, at(h), 'seduto');
  assert.ok(s.coins - c0 <= RULES.coinsPerDay, `ghiande: ${s.coins - c0}`);
  assert.ok(s.firsts.trucchi, 'nell\'album la prima volta che obbedisce');
  assert.ok(s.pet.bond.a > 30);
});

test('lo stato resta serializzabile e i risultati sono deterministici', () => {
  const run = () => { const s = hatched(9); for (let d = 0; d < 3; d++) session(s, at(9, 0, 1 + d), 'seduto'); return s; };
  const a = run(), b = run();
  assert.deepEqual(JSON.parse(JSON.stringify(a.pet.tricks)), a.pet.tricks);
  assert.equal(JSON.stringify(a.pet.tricks), JSON.stringify(b.pet.tricks));
  const r = attempt(a, at(9, 0, 5), 'seduto');
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

test('avvisa l\'altro solo quando impara un trucco', () => {
  const s = hatched();
  assert.deepEqual(tricks.notify(s, { type: 'tricks.try', by: 'a', result: { ok: true, newly: false, trick: 'seduto' } }, ['b']), []);
  const n = tricks.notify(s, { type: 'tricks.try', by: 'a', result: { ok: true, newly: true, trick: 'seduto' } }, ['b']);
  assert.equal(n.length, 1);
  assert.equal(n[0].pid, 'b');
  assert.match(n[0].body, /Seduto/);
});

test('i gesti si riconoscono: giù, tocco, cerchio, due cerchi, saluto', async () => {
  const { classify } = await import('../js/ui/tricks.js');
  const line = (x0, y0, x1, y1, n = 12) => Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, t: i * 20 }));
  const loop = (turns) => Array.from({ length: Math.round(40 * turns) + 1 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return { x: 195 + 70 * Math.cos(a), y: 380 + 70 * Math.sin(a), t: i * 15 }; });
  assert.equal(classify(line(195, 300, 198, 420)), 'down');
  assert.equal(classify([{ x: 200, y: 450, t: 0 }, { x: 202, y: 451, t: 120 }]), 'tap');
  assert.equal(classify([{ x: 200, y: 400, t: 0 }, { x: 203, y: 401, t: 900 }]), 'hold');
  assert.equal(classify(loop(1.05)), 'circle');
  assert.equal(classify(loop(2.05)), 'circle2');
  const wave = [...line(120, 300, 270, 305), ...line(270, 305, 120, 300), ...line(120, 300, 270, 302)].map((p, i) => ({ ...p, t: i * 15 }));
  assert.equal(classify(wave), 'wave');
  assert.equal(classify(line(100, 300, 300, 300)), 'none', 'una riga orizzontale sola non è un saluto');
});
