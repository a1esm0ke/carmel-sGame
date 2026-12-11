// Feste e missioni: calendario (Pasqua, Carnevale, stagioni), attività, ricordi e missioni della settimana.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { isoWeek } from '../js/features/shop.js';
import EVM, * as EV from '../js/features/events.js';
import * as R from '../js/rarity.js';

const A = EVM.actions;
const ROME = 'Europe/Rome';
const utc = (y, mo, d, h = 11, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);

function hatched(t, tz = ROME, seed = 7) {
  const s = S.newGame(t, seed, { tz });
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.pantry = { mela: 50, biscotto: 50, zuppa: 50, fragole: 50, latte: 50 };
  return s;
}
const okFood = (s) => Object.keys(S.FOODS).find(f => !S.SPECIES[s.pet.species].hates.includes(f));
function feed(s, t, by) {
  S.advance(s, t);
  Object.assign(s.pet, { full: 10, asleep: false, lightsOff: false });
  const r = S.feed(s, t, okFood(s), by);
  assert.equal(r.ok, true, r.say);
}
const roundtrip = (s) => JSON.parse(JSON.stringify(s));

test('il modulo si registra', () => {
  assert.ok(FEATURES.includes(EVM));
  assert.ok(S.tickHooks.includes(EVM.tick));
  assert.ok(S.visitHooks.includes(EVM.onVisit));
  for (const k of ['play', 'egg', 'advent', 'gift', 'claim']) assert.equal(typeof A[k], 'function');
});

test('Pasqua e Carnevale (martedì grasso) per diversi anni', () => {
  const easter = { 2019: '2019-04-21', 2024: '2024-03-31', 2025: '2025-04-20', 2026: '2026-04-05', 2027: '2027-03-28', 2028: '2028-04-16', 2029: '2029-04-01', 2030: '2030-04-21', 2038: '2038-04-25', 2285: '2285-03-22' };
  for (const [y, d] of Object.entries(easter)) assert.equal(EV.easter(+y), d, `Pasqua ${y}`);
  assert.equal(EV.carnevale(2026), '2026-02-17');
  assert.equal(EV.carnevale(2027), '2027-02-09');
  assert.equal(EV.carnevale(2028), '2028-02-29', 'anno bisestile');
  assert.equal(EV.carnevale(2025), '2025-03-04');
});

test('equinozi e solstizi, nel fuso giusto', () => {
  const near = (ms, iso, min = 20) => assert.ok(Math.abs(ms - Date.parse(iso)) < min * S.MIN, `${new Date(ms).toISOString()} ≈ ${iso}`);
  near(EV.seasonStart(2026, 0), '2026-03-20T14:46Z');
  near(EV.seasonStart(2026, 1), '2026-06-21T08:24Z');
  near(EV.seasonStart(2026, 2), '2026-09-23T00:05Z');
  near(EV.seasonStart(2026, 3), '2026-12-21T20:50Z');
  near(EV.seasonStart(2027, 0), '2027-03-20T20:25Z');
  // l'autunno 2026 comincia il 23 in Italia ma il 22 in California; l'inverno il 22 a Tokyo
  assert.equal(EV.seasonDay(2026, 2, ROME), '2026-09-23');
  assert.equal(EV.seasonDay(2026, 2, 'America/Los_Angeles'), '2026-09-22');
  assert.equal(EV.seasonDay(2026, 3, 'Asia/Tokyo'), '2026-12-22');
  assert.ok(EV.activeAt('2026-09-22', 'America/Los_Angeles').some(o => o.id === 'autunno'));
  assert.ok(!EV.activeAt('2026-09-22', ROME).some(o => o.id === 'autunno'));
  const pri = EV.activeAt('2026-03-22', ROME).find(o => o.id === 'primavera');
  assert.ok(pri && pri.from === '2026-03-20' && pri.to === '2026-03-22');
});

test('le finestre delle feste', () => {
  const ids = (d) => EV.activeAt(d, ROME).map(o => o.key);
  assert.deepEqual(ids('2026-11-30'), []);
  assert.deepEqual(ids('2026-12-01'), ['natale:2026']);
  assert.deepEqual(ids('2026-12-21'), ['natale:2026', 'inverno:2026'], 'Natale prima della stagione');
  assert.deepEqual(ids('2026-12-26'), ['natale:2026']);
  assert.deepEqual(ids('2026-12-27'), ['capodanno:2027'], 'Capodanno porta l\'anno nuovo');
  assert.deepEqual(ids('2027-01-02'), ['capodanno:2027']);
  assert.deepEqual(ids('2027-01-03'), []);
  assert.deepEqual(ids('2026-02-12'), ['carnevale:2026', 'sanvalentino:2026'], 'giovedì grasso 2026');
  assert.deepEqual(ids('2026-02-18'), [], 'mercoledì delle ceneri');
  const sv = EV.activeAt('2026-02-14', ROME).find(o => o.id === 'sanvalentino');
  assert.ok(sv.isPeak && sv.dayN === 7 && sv.days === 7);
  assert.deepEqual(ids('2026-03-30'), []);
  assert.deepEqual(ids('2026-03-31'), ['pasqua:2026']);
  assert.ok(EV.activeAt('2026-04-05', ROME)[0].isPeak);
  assert.deepEqual(ids('2026-04-06'), ['pasqua:2026'], 'Pasquetta');
  assert.deepEqual(ids('2026-04-07'), []);
  assert.deepEqual(ids('2026-08-15'), ['ferragosto:2026']);
  assert.deepEqual(ids('2026-10-31'), ['halloween:2026']);
  assert.deepEqual(ids('2026-11-01'), []);
  const up = EV.upcoming({ tz: ROME }, utc(2026, 11, 26), 2).map(o => o.key);
  assert.deepEqual(up, ['natale:2026', 'inverno:2026']);
});

test('fuso orario: la mezzanotte di Natale arriva prima a Roma che a New York', () => {
  const t = utc(2026, 12, 24, 23, 30); // 00:30 del 25 a Roma, 18:30 del 24 a New York
  const rome = hatched(t - S.DAY, ROME), ny = hatched(t - S.DAY, 'America/New_York');
  assert.equal(EV.giftOf(rome, t, 'a').giftDay, true);
  assert.equal(EV.giftOf(ny, t, 'a').giftDay, false);
  assert.ok(A.gift(rome, t, {}, 'a').ok);
  assert.equal(A.gift(ny, t, {}, 'a').ok, false);
  // Capodanno: il 1° gennaio è già cominciato a Roma, a New York è ancora il 31
  const ny2 = utc(2027, 1, 1, 1);
  assert.equal(EV.activeEvents({ tz: ROME }, ny2)[0].isPeak, true);
  assert.equal(EV.activeEvents({ tz: 'America/New_York' }, ny2)[0].isPeak, false);
});

test('Natale 2026 (Nido arriva il 25): l\'albero, il saluto e il regalo sotto l\'albero, niente porticine', () => {
  assert.equal(EV.ADVENT_FROM, 2027);
  const t0 = utc(2026, 12, 3, 9);
  const s = hatched(t0 - S.HOUR);
  const occ = EV.activeEvents(s, t0).find(o => o.id === 'natale');
  assert.ok(occ, 'a dicembre è Natale');
  assert.doesNotMatch(EV.textOf(occ, 'desc'), /Avvento|porticin/);
  assert.doesNotMatch(EV.textOf(occ, 'greet'), /Avvento/);
  assert.equal(EV.adventOf(s, t0, 'a'), null, 'nel 2026 le porticine non si vedono');
  const c1 = s.coins;
  assert.equal(A.advent(s, t0, {}, 'a').ok, false);
  assert.equal(s.coins, c1);
  assert.match(EVM.onVisit(s, t0, 'a', t0 - S.DAY), /albero/);
  assert.equal(EV.giftOf(s, t0, 'a').giftDay, false);
  // il regalo di Natale: una volta a testa, e il ricordo della festa una volta sola
  const x = utc(2026, 12, 25, 10);
  assert.equal(A.gift(s, x - S.DAY, {}, 'a').ok, false, 'non prima del 25');
  const c0 = s.coins;
  const g1 = A.gift(s, x, {}, 'a');
  assert.ok(g1.ok && g1.keep && g1.keep.year === 2026);
  assert.equal(s.coins, c0 + EV.COINS.gift + EV.COINS.keep);
  assert.equal(A.gift(s, x, {}, 'a').ok, false);
  const g2 = A.gift(s, x, {}, 'b');
  assert.ok(g2.ok && !g2.keep);
  assert.ok(A.gift(hatched(x), utc(2026, 12, 26, 20), {}, 'a').ok, 'anche il 26');
  assert.equal(A.gift(hatched(x), utc(2026, 12, 27, 10), {}, 'a').ok, false, 'il 27 Natale è finito');
  assert.ok(s.events.keeps['natale:2026']);
  assert.ok(s.firsts['feste.natale:2026'], 'nell\'album');
  assert.doesNotThrow(() => roundtrip(s));
});

test('calendario dell\'Avvento: dal 2027, e solo dal 1° al 24 dicembre; una porticina al giorno a testa', () => {
  const t0 = utc(2027, 12, 3, 9);
  const s = hatched(t0 - S.HOUR);
  const c0 = s.coins;
  const occ = EV.activeEvents(s, t0).find(o => o.id === 'natale');
  assert.match(EV.textOf(occ, 'desc'), /Avvento/);
  assert.match(EVM.onVisit(s, t0, 'a', t0 - S.DAY), /Avvento/);
  const r1 = A.advent(s, t0, {}, 'a');
  assert.ok(r1.ok, r1.say);
  assert.equal(r1.door, 1, 'la prima porticina ancora chiusa');
  assert.ok(EV.ADVENT_GIFTS.includes(r1.gift));
  assert.equal(A.advent(s, t0 + S.HOUR, {}, 'a').ok, false, 'già aperta oggi');
  assert.equal(A.advent(s, t0 + 2 * S.HOUR, {}, 'b').door, 1, 'l\'altra persona ha la sua');
  assert.equal(A.advent(s, t0, {}, 'zz').ok, false, 'chi non è del nido no');
  assert.equal(s.coins, c0 + 2 * EV.COINS.advent);
  const r2 = A.advent(s, t0 + S.DAY, {}, 'a');
  assert.equal(r2.door, 2);
  const v = EV.adventOf(s, t0 + S.DAY, 'a');
  assert.ok(v.openedToday && v.doors[1] && v.doors[2] && v.next === 3);
  assert.equal(EV.adventOf(s, utc(2027, 11, 28), 'a'), null, 'a novembre no');
  // la vigilia sì; il 25 e il 26 solo l'albero e il regalo
  assert.ok(EV.adventOf(s, utc(2027, 12, 24, 10), 'a'));
  const x25 = utc(2027, 12, 25, 10);
  assert.equal(EV.adventOf(s, x25, 'a'), null);
  assert.equal(A.advent(s, x25, {}, 'a').ok, false);
  const xmas = EV.activeEvents(s, x25).find(o => o.id === 'natale');
  assert.doesNotMatch(EV.textOf(xmas, 'desc'), /Avvento/);
  assert.ok(A.gift(s, x25, {}, 'a').ok);
  assert.doesNotThrow(() => roundtrip(s));
});

test('attività della festa: una volta al giorno a testa; San Valentino vuole tutti e due', () => {
  const t = utc(2026, 2, 10, 10);
  const s = hatched(t - S.HOUR);
  S.advance(s, t);
  s.pet.asleep = false;
  const r = A.play(s, t, { ev: 'sanvalentino' }, 'a');
  assert.ok(r.ok && r.waiting && !r.keep);
  assert.equal(A.play(s, t + S.HOUR, { ev: 'sanvalentino' }, 'a').ok, false, 'già fatto oggi');
  assert.equal(A.play(s, t, { ev: 'halloween' }, 'a').ok, false, 'non è Halloween');
  assert.equal(A.play(s, t, { ev: 'toString' }, 'a').ok, false);
  const r2 = A.play(s, t + S.HOUR, { ev: 'sanvalentino' }, 'b');
  assert.ok(r2.ok && r2.keep && R.ORDER.includes(r2.keep.rarity));
  assert.ok(A.play(s, t + S.DAY, { ev: 'sanvalentino' }, 'a').ok, 'il giorno dopo sì');
  assert.equal(Object.keys(s.events.keeps).length, 1);
  const msgs = EVM.notify(s, { type: 'events.play', by: 'a', result: r }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
});

test('dolcetto o scherzetto è deciso e uguale ovunque', () => {
  const t = utc(2026, 10, 31, 17);
  const s = hatched(t - S.HOUR);
  S.advance(s, t);
  s.pet.asleep = false;
  const want = EV.isSweet(s, '2026-10-31', 'a');
  const c0 = s.coins;
  const r = A.play(s, t, { ev: 'halloween' }, 'a');
  assert.ok(r.ok);
  assert.equal(r.sweet, want);
  assert.equal(s.coins, c0 + (want ? EV.COINS.play : 0) + EV.COINS.keep);
});

test('Pasqua: ovetti nascosti, ognuno una volta, tutti e cinque danno il ricordo', () => {
  const t = utc(2026, 4, 5, 10);
  const s = hatched(t - S.HOUR);
  S.advance(s, t);
  const eggs = EV.eggsToday(s, t);
  assert.equal(eggs.length, EV.EGGS);
  assert.deepEqual(eggs, EV.eggsToday(roundtrip(s), t), 'uguali sui due telefoni');
  assert.equal(new Set(eggs.map(e => `${e.x},${e.y}`)).size, EV.EGGS);
  assert.ok(A.egg(s, t, { i: 0 }, 'a').ok);
  assert.equal(A.egg(s, t, { i: 0 }, 'b').ok, false, 'già trovato');
  assert.equal(A.egg(s, t, { i: 9 }, 'b').ok, false);
  for (const i of [1, 2, 3]) assert.ok(A.egg(s, t, { i }, i % 2 ? 'b' : 'a').ok);
  const last = A.egg(s, t, { i: 4 }, 'b');
  assert.ok(last.ok && last.found === 5 && last.keep);
  assert.ok(EV.eggsToday(s, t).every(e => e.got));
  // il giorno dopo ce ne sono altri, ma il ricordo resta uno
  const t2 = t + S.DAY;
  assert.ok(EV.eggsToday(s, t2).every(e => !e.got));
  for (let i = 0; i < 5; i++) assert.ok(A.egg(s, t2, { i }, 'a').ok);
  assert.equal(Object.keys(s.events.keeps).length, 1);
  assert.equal(A.egg(s, utc(2026, 4, 20), { i: 0 }, 'a').ok, false, 'Pasqua è finita');
});

test('missioni: 3 per settimana, uguali ovunque, mai due dello stesso gruppo', () => {
  const t = utc(2026, 11, 24);
  const s = hatched(t - 10 * S.DAY);
  S.advance(s, t);
  const w = '2026-W48';
  const ids = EV.missionsFor(s, w);
  assert.equal(ids.length, 3);
  assert.deepEqual(ids, EV.missionsFor(roundtrip(s), w));
  assert.equal(new Set(ids.map(id => EV.MISSION[id].g)).size, 3);
  assert.deepEqual(ids.map(id => EV.MISSION[id].tier), [1, 2, 3]);
  assert.ok(EV.MISSION[ids[2]].both, 'una da fare in due');
  const seen = new Set();
  for (let k = 1; k <= 30; k++) seen.add(EV.missionsFor(s, `2027-W${String(k).padStart(2, '0')}`).join());
  assert.ok(seen.size > 20, 'cambiano di settimana in settimana');
  // da soli: niente missioni "in due"
  const solo = roundtrip(s);
  delete solo.players.b;
  for (let k = 1; k <= 20; k++) assert.ok(EV.missionsFor(solo, `2027-W${String(k).padStart(2, '0')}`).every(id => !EV.MISSION[id].both));
  assert.ok(EV.MISSIONS.length >= 40);
  assert.equal(new Set(EV.MISSIONS.map(m => m.id)).size, EV.MISSIONS.length);
});

function withMissions(s, t, list) {
  const E = EV.scan(s, t);
  E.week.list = list.map(id => ({ id, p: 0, done: 0, claimed: 0 }));
  return E;
}

test('il progresso si conta dal diario, anche per chi lo fa e nei giorni', () => {
  const t = utc(2026, 11, 24, 9);
  const s = hatched(t - 3 * S.DAY);
  feed(s, t - S.HOUR, 'a'); // prima del modulo: non conta
  delete s.events;
  const E = withMissions(s, t, ['feed6', 'feedEach', 'answerBoth3']);
  assert.equal(E.week.id, isoWeek(S.dateKey(t, ROME)));
  for (let i = 0; i < 4; i++) feed(s, t + i * 10 * S.MIN, 'a');
  // due righe con lo stesso orario: il cursore le conta tutte e due
  feed(s, t + S.HOUR, 'b');
  feed(s, t + S.HOUR, 'b');
  S.advance(s, t + S.HOUR + 2 * S.MIN); // il tick legge il diario
  const [m1, m2, m3] = s.events.week.list;
  assert.equal(m1.p, 6);
  assert.ok(m1.done, 'completata');
  assert.deepEqual(m2.by, { a: 3, b: 2 });
  assert.equal(m2.p, 2);
  assert.ok(!m2.done);
  // una lettura in più non conta due volte
  EV.scan(s, t + 2 * S.HOUR);
  EV.scan(roundtrip(s), t + 2 * S.HOUR);
  assert.equal(s.events.week.list[0].p, 6);
  assert.equal(s.events.week.list[1].p, 2);
  // domanda del giorno: conta solo il giorno in cui avete risposto tutti e due
  const ans = (at, by) => S.log(s, at, `${S.whoName(s, by)} ha risposto alla domanda del giorno.`, 'duo', by);
  ans(t + 3 * S.HOUR, 'a'); ans(t + 3 * S.HOUR, 'b');
  ans(t + S.DAY, 'a');
  ans(t + 2 * S.DAY, 'a'); ans(t + 2 * S.DAY + S.HOUR, 'b');
  EV.scan(s, t + 2 * S.DAY + 2 * S.HOUR);
  assert.equal(m3.p, 2);
  feed(s, t + 3 * S.DAY, 'b');
  EV.scan(s, t + 3 * S.DAY + S.MIN);
  assert.ok(s.events.week.list[1].done, 'tre a testa');
});

test('cucina: ricette diverse, foto con accessorio, tira la corda in due', () => {
  const t = utc(2026, 11, 24, 9);
  const s = hatched(t - 3 * S.DAY);
  const E = withMissions(s, t, ['cook3d', 'photoAcc', 'tugDuo']);
  const dish = (at, id) => S.log(s, at, `Ale ha cucinato ${id}.`, 'food', 'a', { dish: id, ingredients: [] });
  dish(t + 1, 'torta'); dish(t + 2, 'torta'); dish(t + 3, 'pasticcio'); dish(t + 4, 'zuppa_verde');
  S.log(s, t + 5, 'Ale ha scattato una foto di Gnocco.', 'photo', 'a');
  S.log(s, t + 6, 'Ale ha vinto a tira la corda contro Gnocco.', 'play', 'a');
  EV.scan(s, t + 10);
  assert.equal(E.week.list[0].p, 2, 'la torta conta una volta, il pasticcio no');
  assert.equal(E.week.list[1].p, 0, 'senza accessorio no');
  assert.equal(E.week.list[2].p, 0, 'da soli no');
  s.wardrobe = { owned: { fiocco: { by: 'a', at: t } }, wearing: { testa: 'fiocco', collo: null, viso: null } };
  dish(t + 20, 'minestrone');
  S.log(s, t + 21, 'Bea ha scattato una foto di Gnocco.', 'photo', 'b');
  S.log(s, t + 22, 'Ale e Bea hanno vinto a tira la corda contro Gnocco.', 'play', 'a');
  EV.scan(s, t + 30);
  assert.ok(E.week.list.every(m => m.done));
});

test('premi una volta sola, medaglia con tutte e tre, poi la settimana scade', () => {
  const t = utc(2026, 11, 24, 9);
  const s = hatched(t - 3 * S.DAY);
  const E = withMissions(s, t, ['bath2', 'feed6', 'together3']);
  const wk = E.week.id;
  assert.equal(A.claim(s, t, { id: 'bath2' }, 'a').ok, false, 'non ancora completata');
  for (let i = 0; i < 2; i++) S.log(s, t + i, 'Ale gli ha fatto il bagno.', 'bath', 'a');
  const c0 = s.coins;
  const r = A.claim(s, t + S.MIN, { id: 'bath2' }, 'a');
  assert.ok(r.ok && !r.medal);
  assert.equal(s.coins, c0 + EV.COINS.tier[1]);
  assert.equal(A.claim(s, t + S.MIN, { id: 'bath2' }, 'b').ok, false, 'già ritirato');
  assert.equal(A.claim(s, t + S.MIN, { id: 'nope' }, 'a').ok, false);
  assert.equal(s.coins, c0 + EV.COINS.tier[1]);
  for (let i = 0; i < 6; i++) S.log(s, t + 2 * S.MIN + i, 'Bea gli ha dato: mela.', 'food', 'b', { food: 'mela' });
  for (let i = 0; i < 3; i++) S.log(s, t + 3 * S.MIN + i, 'Eravate qui tutti e due: Gnocco era felicissimo.', 'together');
  assert.ok(A.claim(s, t + 4 * S.MIN, { id: 'feed6' }, 'b').ok);
  const c1 = s.coins;
  const last = A.claim(s, t + 4 * S.MIN, { id: 'together3' }, 'a');
  assert.ok(last.ok && last.medal);
  assert.equal(s.coins, c1 + EV.COINS.tier[3] + EV.COINS.medal);
  assert.ok(s.events.medals[wk]);
  assert.ok(s.firsts['missioni.medaglia']);
  const msgs = EVM.notify(s, { type: 'events.claim', by: 'a', result: last }, ['b']);
  assert.equal(msgs[0].pid, 'b');
  assert.match(msgs[0].title, /Medaglia/);
  assert.doesNotThrow(() => roundtrip(s));
  // la settimana dopo: missioni nuove, niente premi vecchi
  const next = t + 7 * S.DAY;
  EV.scan(s, next);
  assert.equal(s.events.week.id, isoWeek(S.dateKey(next, ROME)));
  assert.ok(s.events.week.list.every(m => !m.done && !m.claimed));
  assert.equal(A.claim(s, next, { id: 'bath2' }, 'a').ok, false);
  assert.ok(s.events.medals[wk], 'la medaglia resta');
});

test('una riga della domenica sera letta il lunedì conta ancora per la sua settimana', () => {
  const sun = utc(2026, 11, 29, 22, 59); // 23:59 a Roma, domenica
  const s = hatched(sun - 3 * S.DAY);
  const E = withMissions(s, sun - S.HOUR, ['bath2', 'feed6', 'together3']);
  const wk = E.week.id;
  S.log(s, sun, 'Ale gli ha fatto il bagno.', 'bath', 'a');
  S.log(s, sun + 30e3, 'Ale gli ha fatto il bagno.', 'bath', 'a');
  const old = E.week;
  EV.scan(s, sun + 2 * S.MIN); // ormai è lunedì
  assert.equal(old.list[0].p, 2, 'contate nella settimana giusta');
  assert.ok(old.list[0].done);
  assert.notEqual(s.events.week.id, wk, 'settimana nuova');
  assert.ok(s.events.week.list.every(m => m.p === 0));
});

test('lo stato resta JSON e uguale dopo un viaggio sul filo; il saluto delle feste una volta', () => {
  const t = utc(2026, 12, 2, 8);
  const s = hatched(t - S.DAY);
  S.advance(s, t);
  const msg = EVM.onVisit(s, t, 'a', t - S.DAY);
  assert.match(msg, /Natale|Avvento/);
  assert.equal(EVM.onVisit(s, t + S.HOUR, 'a', t), null);
  assert.ok(EVM.onVisit(s, t, 'b', t - S.DAY));
  const peak = EVM.onVisit(s, utc(2026, 12, 25, 9), 'a', t);
  assert.match(peak, /Buon Natale/);
  const c = roundtrip(s);
  assert.deepEqual(c.events, s.events);
  assert.equal(JSON.stringify(EV.weekView(s, t)), JSON.stringify(EV.weekView(c, t)));
  // un ricordo deciso dal nido: sempre lo stesso, con la scala di rarità
  const k = EV.keepFor(s, 'natale', 2026);
  assert.deepEqual(k, EV.keepFor(c, 'natale', 2026));
  assert.ok(R.ORDER.includes(k.rarity));
  const st = EV.stickerFor(s, '2026-W49');
  assert.ok(st === null || EV.STICKER[st]);
});

test('il primo avvio del modulo non conta la storia passata', () => {
  const t = utc(2026, 11, 24, 9);
  const s = hatched(t - 3 * S.DAY);
  for (let i = 0; i < 8; i++) feed(s, t + i * S.MIN, 'a');
  delete s.events;
  const E = withMissions(s, t + 20 * S.MIN, ['feed6', 'bath2', 'together3']);
  assert.equal(E.week.list[0].p, 0);
});
