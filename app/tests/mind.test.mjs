// Modulo "mind": il carattere che si forma piano.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import mind, {
  AXES, IDS, BIAS, RULES, FX, FX_MAX_MOOD, baseFor, startFor, mindOf, peek, signals, scores, driftFor,
  regularBed, reportLine, makeReport, counters, traits, dominant, pendingStrong, power,
} from '../js/features/mind.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();

function hatched(seed = 5, t = at(0, 30), species) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  if (species) s.egg.species = species;
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = undefined;
  return s;
}
// Un giorno intero, con qualcuno che passa ogni tanto; fn(s, t, p) fa le cose della giornata.
function liveDay(s, t0, fn) {
  const p = s.pet;
  for (let hr = 1; hr <= 24; hr += 3) {
    const t = t0 + hr * S.HOUR;
    S.advance(s, t);
    Object.assign(s.pet, { full: 80, clean: 80, health: 90, sick: false, poops: [], energy: Math.max(s.pet.energy, 50) });
    S.care(s, t, 'a', 0);
    if (fn) fn(s, t, p);
  }
  return t0 + 24 * S.HOUR;
}
const bump = (p, k, n) => { p.counts[k] = (p.counts[k] || 0) + n; };

test('si registra: tick, nascita, azione e avvisi', () => {
  assert.ok(FEATURES.includes(mind));
  assert.ok(S.tickHooks.includes(mind.tick));
  assert.ok(S.hatchHooks.includes(mind.onHatch));
  assert.equal(typeof mind.actions.seen, 'function');
  assert.equal(AXES.length, 5);
  for (const a of AXES) assert.ok(a.pos && a.neg && a.posAdj && a.negAdj);
});

test('indole della specie: si parte da lì', () => {
  for (const sp of Object.keys(S.SPECIES)) {
    const s = hatched(3, at(0, 30), sp);
    if (s.pet.species !== sp) continue; // la specie segreta può uscire da sola
    assert.deepEqual(s.pet.mind.v, baseFor(sp, null), sp);
    for (const k of IDS) assert.ok(Math.abs(s.pet.mind.v[k]) <= 40, 'un\'indole, non un destino');
  }
  assert.equal(BIAS.briciola.gola > 0, true, 'Briciola è goloso');
  assert.equal(BIAS.nuvola.coraggio < 0, true, 'Nuvola è sensibile');
  assert.equal(BIAS.muschio.gioco < 0, true, 'Muschio è tranquillo');
  // un cucciolo nato prima del modulo: indole più la forma da adulto
  const s = hatched(4);
  delete s.pet.mind;
  s.pet.form = 'sportivo';
  const m = mindOf(s, s.t);
  assert.equal(m.v.gioco, baseFor(s.pet.species, null).gioco + 15);
});

test('deriva dai segnali: giocare tanto lo rende giocherellone, poco tranquillo', () => {
  const s = hatched(5);
  const g0 = s.pet.mind.v.gioco;
  let t = liveDay(s, at(0, 0), (s2, tt, p) => bump(p, 'play', 2));
  S.advance(s, t + 2 * S.MIN);
  const g1 = s.pet.mind.v.gioco;
  assert.ok(g1 > g0, `sale: ${g0} → ${g1}`);
  assert.ok(g1 - g0 <= RULES.cap + 1e-9, 'col tetto');
  // giornate senza giochi: piano piano più tranquillo
  for (let d = 0; d < 4; d++) { t = liveDay(s, t); }
  S.advance(s, t + 2 * S.MIN);
  assert.ok(s.pet.mind.v.gioco < g1, 'scende');
  assert.equal(s.pet.mind.last.day.length, 10);
});

test('segnali: posti nuovi e ricette → curioso; temporale da solo → timido; carezze → coccolone', () => {
  const a = { games: 0, gym: 0, feed: 0, cook: 0, pet: 0, trick: 0, walks: 0, places: {}, friends: 0, recipes: 0, firsts: 0, eaten: {}, tog: 0 };
  const b = { ...a, walks: 2, places: { parco: 1, lago: 1 }, recipes: 2, friends: 1, pet: 20, feed: 6, eaten: { mela: 1, latte: 2, fragole: 1 } };
  const g = signals(a, b, { home: 20, alone: 0, stormAlone: 0, stormWith: 0, sleep: 9, nightWake: 0, bed: 22 });
  assert.equal(g.newPlaces, 2);
  assert.equal(g.variety, 3);
  const sc = scores(g);
  assert.ok(sc.curiosita > 0.5);
  assert.ok(sc.coraggio > 0.3);
  assert.ok(sc.coccole > 0.5);
  assert.ok(sc.gola > 0);
  const scared = scores(signals(a, a, { home: 20, alone: 8, stormAlone: 3, stormWith: 0, sleep: 9, nightWake: 2, bed: null }));
  assert.ok(scared.coraggio < -0.5, 'temporale da solo e risvegli di notte');
  assert.ok(scared.coccole < -0.5, 'tante ore da solo');
  assert.ok(scared.gioco < 0);
  const picky = scores(signals(a, { ...a, feed: 1 }, { home: 20 }, { refusals: 2 }));
  assert.ok(picky.gola < -0.5, 'rifiuta i piatti');
  const routine = scores(signals(a, a, { home: 20 }, { routine: true }));
  assert.ok(routine.curiosita < -0.3);
  assert.equal(regularBed([21.5, 22, 21.8, 22.2]), true);
  assert.equal(regularBed([21, 23.5, 22, 20]), false);
  assert.equal(regularBed([23.5, 0.2, 23.8, 0.1]), true, 'a cavallo della mezzanotte');
  assert.equal(regularBed([22, 22]), false, 'servono un po\' di sere');
});

test('tetto giornaliero e limiti: mai più di CAP al giorno, mai oltre ±100', () => {
  const huge = { games: 999, gym: 999, trick: 999, feeds: 999, cooks: 999, pets: 999, walks: 99, newPlaces: 9, newFriends: 9, recipes: 9, firsts: 99, variety: 5, together: 1, repeatDest: false, alone: 0, stormAlone: 0, stormWith: 9, nightWake: 0, sleep: 8, home: 24, refusals: 0, routine: false };
  const none = { ...huge, games: 0, gym: 0, trick: 0, feeds: 0, cooks: 0, pets: 0, walks: 0, newPlaces: 0, newFriends: 0, recipes: 0, firsts: 0, variety: 0, together: 0, stormWith: 0, alone: 24, stormAlone: 9, nightWake: 9, sleep: 20, refusals: 9, routine: true, repeatDest: true };
  for (const g of [huge, none]) {
    for (const v of [{ coraggio: 0, gioco: 0, gola: 0, coccole: 0, curiosita: 0 }, { coraggio: 100, gioco: -100, gola: 100, coccole: -100, curiosita: 100 }]) {
      const dv = driftFor(v, baseFor('briciola'), g);
      for (const k of IDS) assert.ok(Math.abs(dv[k]) <= RULES.cap, `${k}: ${dv[k]}`);
    }
  }
  // giornata fuori casa (dalla nonna): non conta
  const dv = driftFor({ coraggio: 50, gioco: 0, gola: 0, coccole: 0, curiosita: 0 }, baseFor('muschio'), { ...none, home: 1 });
  for (const k of IDS) assert.equal(dv[k], 0);
  // settimane di segnali tutti uguali: i tratti restano tra -100 e 100
  const s = hatched(8);
  let t = at(0, 0);
  for (let d = 0; d < 45; d++) t = liveDay(s, t, (s2, tt, p) => { bump(p, 'play', 5); bump(p, 'pet', 6); });
  S.advance(s, t + S.MIN);
  for (const k of IDS) assert.ok(Math.abs(s.pet.mind.v[k]) <= 100);
  assert.ok(s.pet.mind.v.gioco >= 60, `giocherellone forte dopo settimane: ${s.pet.mind.v.gioco}`);
});

test('tratto forte: album, diario, festa sul telefono e avviso all\'altro (una volta)', () => {
  const s = hatched(9);
  let t = at(0, 0);
  for (let d = 0; d < 40 && !s.pet.mind.strong['coccole+']; d++) t = liveDay(s, t, (s2, tt, p) => bump(p, 'pet', 8));
  const m = s.pet.mind;
  assert.ok(m.strong['coccole+'], 'diventato coccolone');
  assert.ok(Object.keys(s.firsts).some(k => k.startsWith('mind.coccole+')), 'voce nell\'album');
  assert.ok(s.log.some(e => e.kind === 'mind' && /coccolone/.test(e.text)));
  assert.ok(pendingStrong(s).includes('coccole+'));
  assert.equal(mind.actions.seen(s, t, { key: 'gola+' }, 'a').ok, false, 'non ancora');
  assert.equal(mind.actions.seen(s, t, { key: '<b>' }, 'a').ok, false);
  const r = mind.actions.seen(s, t, { key: 'coccole+' }, 'a');
  assert.ok(r.ok);
  assert.equal(r.adj, 'coccolone');
  assert.equal(mind.actions.seen(s, t, { key: 'coccole+' }, 'b').ok, false, 'una volta sola');
  assert.ok(!pendingStrong(s).includes('coccole+'));
  const n = mind.notify(s, { type: 'mind.seen', by: 'a', result: r }, ['b']);
  assert.equal(n.length, 1);
  assert.equal(n[0].pid, 'b');
  assert.match(n[0].body, /coccolone/);
  assert.deepEqual(mind.notify(s, { type: 'mind.seen', by: 'a', result: { ok: false } }, ['b']), []);
  const firsts = Object.keys(s.firsts).length;
  for (let d = 0; d < 3; d++) t = liveDay(s, t, (s2, tt, p) => bump(p, 'pet', 8));
  assert.equal(Object.keys(s.firsts).filter(k => k.startsWith('mind.coccole+')).length, 1);
  assert.ok(Object.keys(s.firsts).length >= firsts);
  const tr = traits(s).find(x => x.id === 'coccole');
  assert.equal(tr.strong, true);
  assert.equal(dominant(s).id, 'coccole');
});

test('eredità: il piccolo parte in parte dal carattere del genitore', () => {
  const s = hatched(12);
  const parentV = { coraggio: 90, gioco: -70, gola: 40, coccole: 80, curiosita: -50 };
  s.pet.mind.v = { ...parentV };
  // il giorno dopo la fotografia del carattere è aggiornata
  const t = liveDay(s, at(0, 0));
  S.advance(s, t + S.MIN);
  const snapV = { ...s.pet.mind.v };
  assert.equal(s.mind.lastPet.name, 'Gnocco');
  assert.deepEqual(s.mind.lastPet.v, snapV);
  // il nonno: arriva un uovo che eredita (forma di js/features/bond.js)
  S.layEgg(s, t + S.HOUR);
  s.egg.species = 'muschio';
  s.egg.inherit = { from: 'Gnocco', gen: 2, species: null, traits: { mark: 'cuore', tint: '#fff' }, trick: null, fav: null };
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t + S.HOUR, 1000, 'a'); S.warmEgg(s, t + S.HOUR, 1000, 'b'); }
  S.hatch(s, t + S.HOUR, 'Polpetta', 'a');
  const kid = s.pet.mind;
  assert.equal(kid.from.name, 'Gnocco');
  assert.deepEqual(kid.v, startFor(s.pet.species, snapV));
  const b = baseFor(s.pet.species);
  for (const k of IDS) {
    const want = Math.round((b[k] * (1 - RULES.inherit) + snapV[k] * RULES.inherit) * 10) / 10;
    assert.equal(kid.v[k], want, k);
  }
  assert.ok(kid.v.coraggio > b.coraggio, 'un po\' del coraggio del papà');
  // senza eredità (dopo un alberello in giardino): solo l'indole
  S.layEgg(s, t + 2 * S.HOUR);
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t + 2 * S.HOUR, 1000, 'a'); S.warmEgg(s, t + 2 * S.HOUR, 1000, 'b'); }
  S.hatch(s, t + 2 * S.HOUR, 'Fagiolo', 'a');
  assert.deepEqual(s.pet.mind.v, baseFor(s.pet.species));
  assert.equal(s.pet.mind.from, undefined);
});

function monthRun(seed) {
  const s = hatched(seed, at(0, 30, 18, 0));
  let t = at(0, 0, 18, 0);
  for (let d = 0; d < 15; d++) t = liveDay(s, t, (s2, tt, p) => { bump(p, 'play', 3); if (tt % (6 * S.HOUR) === 0) bump(p, 'pet', 2); });
  S.advance(s, t + S.MIN);
  return s;
}

test('pagella del mese: arriva una volta, uguale per stati uguali', () => {
  const s1 = monthRun(21), s2 = monthRun(21);
  const r1 = s1.pet.mind.reports, r2 = s2.pet.mind.reports;
  assert.equal(r1.length, 1, 'una pagella per gennaio');
  assert.deepEqual(r1, r2, 'deterministica');
  const rep = r1[0];
  assert.equal(rep.month, '2026-01');
  assert.ok(rep.dv.gioco > 0, 'più giocherellone');
  assert.equal(rep.top, 'gioco');
  assert.match(rep.line, /Gnocco/);
  assert.match(rep.line, /giocherellone/);
  assert.ok(s1.log.some(e => e.kind === 'mind' && /pagella/.test(e.text)));
  assert.ok(s1.firsts['mind.pagella']);
  assert.equal(s1.pet.mind.month, '2026-02');
  // la frase dipende solo dai dati
  const dv = { coraggio: 8, gioco: 1, gola: 0, coccole: -2, curiosita: 0 };
  assert.deepEqual(reportLine('Gnocco', '2026-03', dv, { thunder: 2 }), reportLine('Gnocco', '2026-03', dv, { thunder: 2 }));
  assert.match(reportLine('Gnocco', '2026-03', dv, { thunder: 2 }).line, /coraggioso/);
  assert.equal(reportLine('Gnocco', '2026-03', { coraggio: 1, gioco: -1, gola: 0, coccole: 0, curiosita: 2 }).key, 'same');
  // ogni frase dice davvero il tratto cambiato
  for (const a of AXES) for (const sign of [1, -1]) for (let i = 0; i < 40; i++) {
    const r = reportLine(`Nome${i}`, '2026-05', { coraggio: 0, gioco: 0, gola: 0, coccole: 0, curiosita: 0, [a.id]: 9 * sign }, { thunder: i % 2, newPlaces: i % 3, recipes: i % 2, scared: i % 2 });
    assert.ok(r.line.includes(sign > 0 ? a.posAdj : a.negAdj), r.line);
  }
  const mr = makeReport('Gnocco', '2026-03', { ...dv }, { coraggio: 0, gioco: 0, gola: 0, coccole: 0, curiosita: 0 }, {}, 123);
  assert.equal(mr.dv.coraggio, 8);
  // nato a fine mese: niente pagella per pochi giorni
  const s3 = hatched(22, at(0, 30, 29, 0));
  let t = at(0, 0, 29, 0);
  for (let d = 0; d < 4; d++) t = liveDay(s3, t);
  S.advance(s3, t + S.MIN);
  assert.equal(s3.pet.mind.reports.length, 0);
  assert.equal(s3.pet.mind.month, '2026-02');
});

function fedTwin(gola, extra = {}) {
  const s = hatched(30, at(9));
  const t = at(10);
  S.advance(s, t);
  Object.assign(s.pet, { full: 40, mood: 50, energy: 70, asleep: false, lightsOff: false, recent: [] });
  s.pet.mind.v = { coraggio: 0, gioco: 0, gola, coccole: 0, curiosita: 0, ...extra };
  return { s, t };
}

test('effetti: piccoli bonus, limitati, mai penalità', () => {
  const food = 'latte';
  const base = fedTwin(0), gol = fedTwin(90), picky = fedTwin(-90);
  for (const x of [base, gol, picky]) { x.s.pantry[food] = 5; S.feed(x.s, x.t, food, 'a'); S.advance(x.s, x.t + 2 * S.MIN); }
  const d = gol.s.pet.mood - base.s.pet.mood;
  assert.ok(d > 0, 'goloso: un po\' più contento del pasto');
  assert.ok(d <= FX.food + 1e-9);
  assert.ok(picky.s.pet.mood >= base.s.pet.mood - 1e-9, 'schizzinoso: mai meno contento');
  // tutti i poli, uno alla volta: mai sotto il neutrale
  for (const k of IDS) for (const sign of [1, -1]) {
    const n = fedTwin(0), x = fedTwin(0, { [k]: 95 * sign });
    for (const y of [n, x]) {
      y.s.pantry[food] = 5;
      S.feed(y.s, y.t, food, 'a'); S.pet(y.s, y.t + 1000, 'a'); S.play(y.s, y.t + 2000, 'a');
      S.advance(y.s, y.t + 3 * S.HOUR);
    }
    for (const st of ['mood', 'energy', 'full', 'health']) assert.ok(x.s.pet[st] >= n.s.pet[st] - 1e-9, `${k}${sign > 0 ? '+' : '-'} ${st}`);
    assert.ok(x.s.pet.mood - n.s.pet.mood <= 3 * FX_MAX_MOOD + 1, 'piccolo');
  }
  // giocherellone: la partita stanca meno
  const p0 = fedTwin(0), p1 = fedTwin(0, { gioco: 100 });
  for (const y of [p0, p1]) { S.play(y.s, y.t, 'a'); S.advance(y.s, y.t + S.MIN); }
  const de = p1.s.pet.energy - p0.s.pet.energy;
  assert.ok(de > 0 && de <= FX.play + 1e-9, `energia: ${de}`);
  assert.equal(power(14, 1), 0);
  assert.equal(power(100, 1), 1);
  assert.equal(power(-100, -1), 1);
  assert.equal(power(100, -1), 0);
  for (const v of Object.values(FX)) assert.ok(v > 0 && v <= FX_MAX_MOOD);
});

test('stato serializzabile in JSON, e solo lettura senza creare niente', () => {
  const s = monthRun(40);
  const json = JSON.parse(JSON.stringify(s));
  assert.deepEqual(json.pet.mind, s.pet.mind);
  assert.deepEqual(json.mind, s.mind);
  const c = counters(s);
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
  const e = S.newGame(at(9), 3);
  assert.equal(peek(e), null);
  assert.deepEqual(traits(e), []);
  assert.equal(dominant(e), null);
  assert.deepEqual(pendingStrong(e), []);
  assert.equal(mind.actions.seen(e, at(9), { key: 'gioco+' }, 'a').ok, false);
});
