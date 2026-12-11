// Le stagioni vere (tappa 26): tempo finto senza città, pozzanghere, neve, arcobaleno, strato "meteo" del cucciolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import seasons, * as SE from '../js/features/seasons.js';
import { Room, handleRoom, makeCode } from '../server/core.js';
import * as A from '../js/art.js';
import * as HM from '../js/features/home.js';
import { wearMarkup } from '../js/ui/wardrobe.js';

const H = S.HOUR, M = S.MIN;
// ora di Roma: d'inverno UTC+1, d'estate UTC+2 (qui basta il mese per sapere quale)
const rome = (y, mo, d, h, m = 0) => Date.UTC(y, mo, d, h - (mo >= 3 && mo <= 9 ? 2 : 1), m);
function hatched(t = rome(2026, 0, 10, 10), seed = 5) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = 'Europe/Rome';
  s.pet.energy = 90; s.pet.mood = 60; s.pet.species = 'briciola';
  return s;
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const sample = (s, t, kind, temp, code) => { s.weather = { kind, code: code ?? 0, temp, isDay: true, at: t }; };

test('il modulo si registra, non ha azioni e lo stato resta piccolo', () => {
  assert.ok(FEATURES.includes(seasons));
  assert.deepEqual(Object.keys(seasons.actions), []);
  assert.equal(typeof seasons.tick, 'function');
  assert.ok(S.tickHooks.includes(seasons.tick));
  assert.ok(!S.visitHooks.includes(seasons.onVisit));
  const s = hatched();
  assert.equal(SE.envOf(s, rome(2026, 0, 10, 11)).season, 'winter', 'senza s.seasons si legge tutto lo stesso');
  assert.equal(s.seasons, undefined, 'leggere non scrive niente');
});

test('le stagioni seguono il mese del fuso (dicembre è già inverno)', () => {
  const cases = [[0, 'winter'], [1, 'winter'], [2, 'spring'], [4, 'spring'], [5, 'summer'], [7, 'summer'], [8, 'autumn'], [10, 'autumn'], [11, 'winter']];
  for (const [mo, want] of cases) assert.equal(SE.seasonAt(rome(2026, mo, 15, 12), 'Europe/Rome'), want, `mese ${mo + 1}`);
  // 30 novembre 23:30 UTC: a Tokyo è già dicembre
  assert.equal(SE.seasonAt(Date.UTC(2026, 10, 30, 23, 30), 'Asia/Tokyo'), 'winter');
  assert.equal(SE.seasonAt(Date.UTC(2026, 10, 30, 23, 30), 'America/Los_Angeles'), 'autumn');
  // alba e tramonto: d'inverno buio presto, d'estate sere lunghe
  assert.equal(SE.phaseAt(18.5, 1).kind, 'night');
  assert.equal(SE.phaseAt(18, 6).kind, 'day');
  assert.equal(SE.phaseAt(21.2, 6).kind, 'dusk');
  assert.equal(SE.phaseAt(7, 1).kind, 'dawn');
  assert.equal(SE.phaseAt(13, 1).kind, 'day');
});

test('senza città: tempo finto credibile, uguale sui due telefoni, senza toccare lo stato', () => {
  const s = hatched();
  const seed = s.seed, before = JSON.stringify(s);
  const other = clone(s);
  const year = Date.UTC(2026, 0, 1);
  const count = { winter: {}, spring: {}, summer: {}, autumn: {} };
  const temps = { winter: [], summer: [] };
  for (let d = 0; d < 365; d++) for (let h = 1; h < 24; h += 3) {
    const t = year + d * S.DAY + h * H;
    const a = SE.fakeAt(s, t), b = SE.fakeAt(other, t);
    assert.deepEqual(a, b, 'stesso tempo sui due telefoni');
    const e = SE.seasonAt(t, s.tz);
    count[e][a.kind] = (count[e][a.kind] || 0) + 1;
    if (temps[e]) temps[e].push(a.temp);
    assert.ok(Number.isInteger(a.temp) && a.temp > -12 && a.temp < 42, `${a.temp}°`);
    assert.ok(a.at <= t && t - a.at < 3 * H, 'inizio della fascia di 3 ore');
  }
  assert.equal(s.seed, seed, 'niente S.rnd');
  assert.equal(JSON.stringify(s), before, 'lo stato non cambia');
  assert.equal(count.summer.snow || 0, 0, 'mai neve d\'estate');
  assert.equal((count.spring.snow || 0) + (count.autumn.snow || 0), 0, 'neve solo d\'inverno');
  assert.ok(count.winter.snow > 0 && count.winter.fog > 0, 'd\'inverno neve e nebbia, ogni tanto');
  assert.ok(count.summer.clear > (count.summer.rain || 0) + (count.summer.storm || 0), 'd\'estate soprattutto sole');
  assert.ok(count.summer.storm > 0 && count.spring.rain > 0 && count.autumn.rain > 0);
  const avg = (a) => a.reduce((n, x) => n + x, 0) / a.length;
  assert.ok(avg(temps.winter) < 9 && avg(temps.summer) > 22, `inverno ${avg(temps.winter)}, estate ${avg(temps.summer)}`);
  // nidi diversi, giornate diverse (non tutti i nidi hanno lo stesso tempo)
  const s2 = hatched(); s2.players = { x: { name: 'X', joinedAt: 1 }, y: { name: 'Y', joinedAt: 2 } };
  let diff = 0;
  for (let d = 0; d < 60; d++) if (SE.fakeAt(s, year + d * S.DAY + 13 * H).kind !== SE.fakeAt(s2, year + d * S.DAY + 13 * H).kind) diff++;
  assert.ok(diff > 5, `giornate diverse tra nidi: ${diff}`);
});

test('il tempo vero vince; con la città ma senza meteo fresco niente tempo finto', () => {
  const s = hatched(), t = rome(2026, 6, 10, 12);
  assert.equal(SE.weatherAt(s, t).fake, true);
  sample(s, t - 10 * M, 'storm', 24, 95);
  s.place = { name: 'Bologna', lat: 44.5, lon: 11.3 };
  const w = SE.weatherAt(s, t);
  assert.equal(w.kind, 'storm'); assert.equal(w.fake, false); assert.equal(w.temp, 24);
  assert.equal(SE.weatherAt(s, t + 4 * H), null, 'meteo vecchio: niente');
  s.place = null; s.weather = null;
  assert.equal(SE.weatherAt(s, t).fake, true);
});

test('pozzanghere dopo la pioggia vera, che poi si asciugano; arcobaleno se torna il sole di giorno', () => {
  const s = hatched(rome(2026, 3, 10, 8));
  s.place = { name: 'Bologna', lat: 44.5, lon: 11.3 };
  let t = rome(2026, 3, 10, 9);
  S.advance(s, t);
  sample(s, t, 'clear', 16, 0); S.advance(s, t + M);
  assert.equal(SE.envOf(s, t + M).puddles, 0);
  // piove dalle 10 alle 12 (un campione ogni 45 minuti)
  for (t = rome(2026, 3, 10, 10); t <= rome(2026, 3, 10, 12); t += 45 * M) { sample(s, t, 'rain', 13, 61); S.advance(s, t + M); }
  const wet = SE.envOf(s, t);
  assert.ok(wet.puddles > 0.8, `pozzanghere ${wet.puddles}`);
  assert.equal(wet.rainbow, 0, 'mentre piove niente arcobaleno');
  assert.ok(s.seasons.rain.on && JSON.stringify(s.seasons).length < 300, JSON.stringify(s.seasons));
  // torna il sole
  const sunAt = t;
  sample(s, sunAt, 'clear', 15, 1); S.advance(s, sunAt + M);
  assert.equal(s.seasons.rain.on, false);
  const after = SE.envOf(s, sunAt + 10 * M);
  assert.ok(after.rainbow > 0.9, 'arcobaleno');
  assert.ok(after.puddles > 0.7);
  assert.equal(SE.envOf(s, sunAt + 2 * H).rainbow, 0, 'l\'arcobaleno dura poco');
  sample(s, sunAt + 3 * H, 'clear', 18, 0); S.advance(s, sunAt + 3 * H + M);
  const later = SE.envOf(s, sunAt + 3 * H);
  assert.ok(later.puddles > 0 && later.puddles < after.puddles, `si asciugano: ${later.puddles}`);
  sample(s, sunAt + 6 * H, 'clear', 18, 0); S.advance(s, sunAt + 6 * H + M);
  assert.equal(SE.envOf(s, sunAt + 6 * H).puddles, 0, 'asciutte dopo qualche ora');
  // un campione già visto non cambia niente; il tick non riscrive a ogni minuto
  const snap = JSON.stringify(s.seasons);
  S.advance(s, sunAt + 7 * H);
  assert.equal(JSON.stringify(s.seasons), snap);
  // di notte, finita la pioggia, niente arcobaleno
  const n = hatched(rome(2026, 3, 10, 20));
  n.place = { name: 'Bologna' };
  sample(n, rome(2026, 3, 10, 21), 'rain', 12, 61); S.advance(n, rome(2026, 3, 10, 21, 1));
  sample(n, rome(2026, 3, 10, 22), 'clear', 11, 0); S.advance(n, rome(2026, 3, 10, 22, 1));
  assert.equal(SE.envOf(n, rome(2026, 3, 10, 22, 10)).rainbow, 0);
  assert.ok(SE.envOf(n, rome(2026, 3, 10, 22, 10)).puddles > 0);
});

test('la neve si accumula mentre nevica, resta la notte e il giorno dopo si scioglie piano', () => {
  const s = hatched(rome(2026, 0, 12, 8));
  s.place = { name: 'Torino' };
  let t = rome(2026, 0, 12, 9);
  const levels = [];
  for (; t <= rome(2026, 0, 12, 15); t += 45 * M) { sample(s, t, 'snow', -1, 71); S.advance(s, t + M); levels.push(SE.envOf(s, t + M).snow); }
  assert.ok(levels[0] >= 0.2 && levels[0] < 0.5, `spolverata: ${levels[0]}`);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] >= levels[i - 1], 'cresce');
  assert.equal(levels[levels.length - 1], 1, 'piena');
  sample(s, t, 'cloudy', 0, 3); S.advance(s, t + M);
  const end = t;
  assert.equal(SE.envOf(s, end + 5 * H).snow, 1, 'la sera c\'è ancora tutta');
  const nextDay = SE.envOf(s, end + 22 * H).snow;
  assert.ok(nextDay > 0.2 && nextDay < 0.8, `il giorno dopo si scioglie piano: ${nextDay}`);
  assert.equal(SE.envOf(s, end + 40 * H).snow, 0, 'poi sparisce');
  // una nevicata nuova sopra quella vecchia parte da quello che c'era
  sample(s, end + 20 * H, 'snow', -2, 71); S.advance(s, end + 20 * H + M);
  assert.ok(s.seasons.snow.base > 0.4, `base ${s.seasons.snow.base}`);
  assert.ok(SE.envOf(s, end + 20 * H + M).snow >= s.seasons.snow.base);
});

test('tempo finto: pozzanghere, neve e arcobaleno si calcolano da soli, uguali per tutti', () => {
  const s = hatched(), other = clone(s);
  const year = Date.UTC(2026, 0, 1);
  let rainbow = 0, puddlesDry = 0, snowy = 0;
  for (let d = 0; d < 365; d++) for (let h = 0; h < 24; h += 1) {
    const t = year + d * S.DAY + h * H + 20 * M;
    const e = SE.envOf(s, t);
    if (h % 6 === 0) assert.deepEqual(e, SE.envOf(other, t));
    if (e.rainbow > 0) { rainbow++; assert.ok(e.sun && (e.wk === 'clear' || e.wk === 'cloudy'), JSON.stringify(e)); }
    if (e.puddles > 0 && e.wk !== 'rain' && e.wk !== 'storm') puddlesDry++;
    if (e.snow > 0) { snowy++; assert.equal(e.season === 'winter' || e.month === 3, true, `neve a terra solo d'inverno (o rimasta dai primi di marzo): ${e.day}`); }
    for (const k of ['puddles', 'snow', 'rainbow', 'frost', 'wind']) assert.ok(e[k] >= 0 && e[k] <= 1, k);
  }
  assert.ok(rainbow > 5, `qualche arcobaleno in un anno: ${rainbow}`);
  assert.ok(puddlesDry > 20, 'le pozzanghere restano dopo la pioggia');
  assert.ok(snowy > 20, 'la neve resta per terra');
  assert.equal(s.seasons, undefined, 'col tempo finto lo stato non si tocca');
});

test('lo strato meteo: impermeabile, stivaletti e ombrellino; cappellino e sciarpa; paglia o occhiali; solo fuori', () => {
  const env = (o) => ({ season: 'spring', wk: 'clear', temp: 18, puddles: 0, snow: 0, snowing: false, sun: true, day: '2026-04-10', ...o });
  assert.equal(SE.gearFor(env({ wk: 'rain' }), { outside: false }), null, 'in casa se li toglie');
  assert.deepEqual(SE.gearFor(env({ wk: 'rain', temp: 12 }), { outside: true }), { coat: true, boots: true, umbrella: true });
  assert.deepEqual(SE.gearFor(env({ wk: 'storm', temp: 12 }), { outside: true, asleep: true }), { coat: true, boots: true }, 'dormendo niente ombrello');
  assert.deepEqual(SE.gearFor(env({ wk: 'cloudy', temp: 3, season: 'winter' }), { outside: true }), { beanie: true, scarf: true });
  assert.deepEqual(SE.gearFor(env({ wk: 'cloudy', temp: 12, puddles: 0.6 }), { outside: true }), { boots: true }, 'stivaletti per le pozzanghere');
  assert.equal(SE.gearFor(env({ wk: 'clear', temp: 22 }), { outside: true }), null, 'tiepido: niente');
  // col sole e il caldo: un giorno il cappello, un giorno gli occhiali
  const hot = [];
  for (let d = 1; d <= 20; d++) hot.push(SE.gearKey(SE.gearFor(env({ season: 'summer', temp: 30, day: `2026-07-${String(d).padStart(2, '0')}` }), { outside: true, species: 'dino' })));
  assert.ok(hot.includes('straw') && hot.includes('shades'), hot.join(' '));
  assert.equal(SE.gearFor(env({ season: 'summer', temp: 30, sun: false }), { outside: true }), null, 'senza sole niente cappello');
  // vince l'armadio sullo stesso posto
  const cold = env({ wk: 'snow', temp: -2, season: 'winter', snowing: true, snow: 0.5 });
  assert.deepEqual(SE.gearFor(cold, { outside: true, wearing: { testa: 'corona', collo: null, viso: null } }), { boots: true, scarf: true });
  assert.deepEqual(SE.gearFor(cold, { outside: true, wearing: { testa: null, collo: 'papillon' } }), { boots: true, beanie: true });
  assert.deepEqual(SE.gearFor(cold, { outside: true, party: true }), { boots: true, scarf: true }, 'il cappellino della festa vince');
  const rainy = env({ wk: 'rain', temp: 5, season: 'winter' });
  assert.deepEqual(SE.gearFor(rainy, { outside: true, wearing: { collo: 'sciarpa' } }), { coat: true, boots: true, umbrella: true, beanie: true }, 'l\'impermeabile resta, sotto la sciarpa dell\'armadio');
  for (let d = 1; d <= 10; d++) {
    const g = SE.gearFor(env({ season: 'summer', temp: 31, day: `2026-07-0${d % 9 + 1}` }), { outside: true, wearing: { viso: 'tondi' } });
    assert.deepEqual(g, { straw: true }, 'occhiali dell\'armadio: allora il cappello');
    assert.deepEqual(SE.gearFor(env({ season: 'summer', temp: 31, day: `2026-07-0${d % 9 + 1}` }), { outside: true, wearing: { testa: 'fiocco' } }), { shades: true });
  }
  assert.equal(SE.gearFor(env({ season: 'summer', temp: 31 }), { outside: true, wearing: { testa: 'fiocco', viso: 'tondi' } }), null);
});

test('l\'invito a scegliere la città: solo senza città, col cucciolo sveglio e in casa; niente stato e niente toast del server', () => {
  const s = hatched(rome(2026, 0, 10, 8));
  const t = rome(2026, 0, 10, 14);
  S.advance(s, t);
  s.pet.asleep = false;
  assert.equal(SE.inviteDue(s, rome(2026, 0, 10, 9)), false, 'non appena nato');
  assert.equal(SE.inviteDue(s, t), true);
  s.pet.asleep = true;
  assert.equal(SE.inviteDue(s, t), false, 'mentre dorme no (non lo vedrebbe)');
  s.pet.asleep = false;
  s.place = { name: 'Bologna' };
  assert.equal(SE.inviteDue(s, t), false, 'con la città no');
  assert.equal(seasons.onVisit, undefined, 'le visite (e i loro toast) restano degli altri moduli');
  const v = S.visit(s, t, 'a');
  assert.ok(!v.extras.includes(SE.INVITE));
  assert.equal(s.seasons, undefined);
  assert.ok(!/carmela/i.test(SE.INVITE));
});

test('passando dal server: il meteo vero si ricorda nello stato che arriva ai due telefoni', async () => {
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Ale', color: '#ff8fa8', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#8a5cf6' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  for (let i = 0; i < 25; i++) { await handleRoom(room, 'act', a, { type: 'warm', args: { ms: 1000 } }, []); await handleRoom(room, 'act', b, { type: 'warm', args: { ms: 1000 } }, []); }
  assert.equal((await handleRoom(room, 'act', a, { type: 'hatch', args: { name: 'Gnocco' } }, [])).body.result.ok, true);
  room.state.place = { name: 'Bologna', lat: 44.5, lon: 11.3 };
  const fake = async () => ({ ok: true, json: async () => ({ current: { temperature_2m: 9, weather_code: 63, is_day: 1 } }) });
  assert.equal(await room.refreshWeather(fake, true), true);
  // subito dopo il campione (stesso millisecondo, nessun tick ancora): i telefoni vedono già la pioggia
  const t0 = room.now(), fresh = clone(room.state);
  assert.equal(fresh.seasons, undefined, 'il tick non è ancora passato');
  const e0 = SE.envOf(fresh, t0);
  assert.ok(e0.puddles >= 0.35 && e0.wk === 'rain' && e0.fake === false);
  // un minuto dopo un'azione: il tick l'ha scritto nello stato condiviso, e si vede uguale
  room.data.devOffset = (room.data.devOffset || 0) + S.MIN;
  const r = await handleRoom(room, 'act', a, { type: 'pet', args: {} }, []);
  const st = r.body.state;
  assert.equal(st.weather.kind, 'rain');
  assert.equal(st.seasons.rain.on, true, 'l\'episodio di pioggia è nello stato condiviso');
  const e1 = SE.envOf(st, st.t), e2 = SE.envOf(clone(st), st.t);
  assert.deepEqual(e1, e2);
  assert.ok(e1.puddles >= e0.puddles && e1.fake === false);
  assert.deepEqual(SE.envOf(fresh, st.t), e1, 'con o senza il tick, stesso tempo da disegnare');
});

// ---------- i disegni (js/art.js) ----------
const BASE = { wk: null, code: null, temp: null, puddles: 0, ice: false, snow: 0, snowing: false, rainbow: 0, frost: 0, wind: 0.15 };
const CASES = [{}, { wk: 'clear', code: 0, temp: 31 }, { wk: 'cloudy', code: 3, wind: 0.9 }, { wk: 'rain', code: 61, puddles: 0.8 },
  { wk: 'storm', code: 95, puddles: 1, wind: 1 }, { wk: 'snow', code: 71, snowing: true, snow: 1, frost: 1, temp: -2 },
  { wk: 'fog', code: 45, frost: 0.8, temp: 1 }, { wk: 'clear', code: 1, rainbow: 1, puddles: 0.9 }, { wk: 'cloudy', code: 3, snow: 0.6, puddles: 0.5, ice: true, temp: -1 }];
const OUT = { items: Object.keys(HM.ITEMS).filter(id => HM.ITEMS[id].out).map((id, i) => ({ uid: i + 1, id, x: HM.ITEMS[id].at[0], y: HM.ITEMS[id].at[1] })) };

test('stanza e cortile: ogni stagione, ora e tempo si disegnano, senza NaN, e restano leggeri', () => {
  let maxY = 0, maxR = 0;
  for (const mo of [0, 2, 4, 6, 8, 10, 11]) for (const h of [3, 6.6, 8, 12, 17.2, 19.5, 21, 23]) for (const e of CASES) {
    const t = rome(2026, mo, 15, Math.floor(h), Math.round((h % 1) * 60)), env = { ...BASE, ...e };
    const room = A.roomMarkup(t, { tz: 'Europe/Rome', env });
    const yard = A.yardMarkup(t, { tz: 'Europe/Rome', env, out: OUT, pool: 'covered' });
    assert.doesNotMatch(room + yard + A.yardFrontMarkup(env), /NaN|undefined|Infinity/, `${mo}/${h} ${JSON.stringify(e)}`);
    assert.ok(room.includes('winClip') && room.includes('lampG') && yard.includes('ydSky'));
    maxY = Math.max(maxY, yard.length); maxR = Math.max(maxR, room.length);
  }
  assert.ok(maxY < 30000, `cortile con tutti gli oggetti: ${maxY}`);
  assert.ok(maxR < 16000, `stanza: ${maxR}`);
});

test('il tempo si vede: neve, pioggia, temporale, nebbia, arcobaleno, brina, foglie, lucciole, farfalle', () => {
  const at = (mo, h) => rome(2026, mo, 15, h);
  const draw = (mo, h, e) => {
    const env = { ...BASE, ...e };
    return { room: A.roomMarkup(at(mo, h), { tz: 'Europe/Rome', env }), yard: A.yardMarkup(at(mo, h), { tz: 'Europe/Rome', env, out: { items: [] }, pool: 'frozen' }) };
  };
  const snow = draw(0, 11, { wk: 'snow', snowing: true, snow: 0.8, frost: 0.9, temp: -1 });
  assert.match(snow.room, /ss-snowW/); assert.match(snow.room, /snowwin/); assert.match(snow.room, /ssFrostG/);
  assert.match(snow.yard, /ss-snowY/); assert.match(snow.yard, /ss-smoke/, 'il comignolo fuma col freddo');
  const melt = draw(0, 11, { wk: 'cloudy', code: 3, snow: 0.5 });
  assert.doesNotMatch(melt.yard, /ss-snowY/, 'non nevica più');
  assert.ok(melt.yard.length > draw(0, 11, { wk: 'cloudy', code: 3 }).yard.length, 'ma la neve per terra c\'è ancora');
  const rain = draw(3, 11, { wk: 'rain', puddles: 0.7 });
  assert.match(rain.room, /ss-rainW/); assert.match(rain.room, /ss-drip/, 'gocce sul vetro');
  assert.match(rain.yard, /ss-rainY/); assert.match(rain.yard, /ss-ripple/, 'cerchi nelle pozzanghere');
  assert.equal((rain.room.match(/<use /g) || []).length, 2, 'la copia degli strati è un <use>');
  const storm = draw(6, 16, { wk: 'storm', puddles: 0.9, wind: 1 });
  assert.match(storm.room, /ss-bolt/); assert.match(storm.yard, /ss-flash/);
  assert.match(draw(9, 8, { wk: 'fog' }).yard, /ss-fog/);
  const rb = draw(3, 15, { wk: 'clear', code: 1, rainbow: 1, puddles: 0.8 });
  assert.match(rb.room, /#ffe066/); assert.match(rb.yard, /#ffe066/);
  assert.doesNotMatch(draw(3, 15, { wk: 'clear' }).yard, /#ffe066/);
  const autumn = draw(9, 11, { wk: 'cloudy', code: 2, wind: 0.8 });
  assert.match(autumn.yard, /ss-leaf"/); assert.match(autumn.yard, /ss-windy/); assert.match(autumn.room, /ss-leafW/);
  assert.match(draw(6, 22, { wk: 'clear', temp: 24 }).yard, /ss-ffly/, 'lucciole la sera d\'estate');
  assert.match(draw(3, 12, { wk: 'clear', temp: 18 }).yard, /ss-bfly/, 'farfalle di giorno in primavera');
  assert.doesNotMatch(draw(3, 12, { wk: 'rain' }).yard, /ss-bfly/, 'ma non sotto la pioggia');
  assert.match(draw(0, 18, { wk: 'clear' }).room, /#ffb35c/, 'la sera d\'inverno la luce calda della lampada');
  assert.notEqual(A.skyEnv(at(6, 20), { tz: 'Europe/Rome' }).s3, A.skyEnv(at(6, 13), { tz: 'Europe/Rome' }).s3, 'il tramonto ha i suoi colori');
});

test('il tempo del nido arriva alla stanza (setEnvSource), le foto del passato tengono il loro cielo', () => {
  const t = rome(2026, 0, 15, 11);
  const plain = A.roomMarkup(t, { tz: 'Europe/Rome' });
  A.setEnvSource(() => ({ ...BASE, wk: 'snow', snowing: true, snow: 1 }));
  try {
    assert.match(A.roomMarkup(t, { tz: 'Europe/Rome' }), /ss-snowW/);
    A.setEnvSource(() => { throw new Error('rotto'); });
    assert.equal(A.roomMarkup(t, { tz: 'Europe/Rome' }), plain, 'un errore non rompe la stanza');
  } finally { A.setEnvSource(null); }
  assert.equal(A.roomMarkup(t, { tz: 'Europe/Rome' }), plain);
  // id del cielo presi dal contenuto: ore diverse, gradienti diversi; stessa ora, stesso id
  const id = (m) => m.match(/id="(skyG-[a-z0-9]+)"/)[1];
  assert.notEqual(id(plain), id(A.roomMarkup(rome(2026, 0, 15, 22), { tz: 'Europe/Rome' })));
  assert.equal(id(plain), id(A.roomMarkup(t + 60e3, { tz: 'Europe/Rome' })));
  // la luna ha la sua fase vera
  assert.ok(Math.abs(A.moonPhase(Date.UTC(2026, 0, 3, 10)) - 0.5) < 0.04, 'luna piena il 3 gennaio 2026');
  const nm = A.moonPhase(Date.UTC(2026, 0, 18, 19));
  assert.ok(nm < 0.03 || nm > 0.97, 'luna nuova il 18 gennaio 2026');
});

test('lo strato meteo: tutte le specie e le età, cappelli agganciati come quelli dell\'armadio', () => {
  const ALL = { coat: true, boots: true, umbrella: true, beanie: true, scarf: true };
  for (const sp of Object.keys(S.SPECIES)) for (const age of ['neonato', 'cucciolo', 'adolescente', 'adulto']) for (const expr of ['neutral', 'happy', 'sad', 'sleep']) {
    for (const g of [ALL, { straw: true }, { shades: true }, { boots: true }]) {
      assert.doesNotMatch(A.weatherWearMarkup(sp, expr, g, { age }), /NaN|undefined/, `${sp} ${age} ${expr}`);
    }
    // il cappellino scende come il cappello dell'armadio (stesso aggancio: creatureHatDy + età)
    const mine = A.weatherWearMarkup(sp, expr, { beanie: true }, { age }).match(/translate\(0 (-?[0-9.]+)\)/);
    const theirs = wearMarkup(sp, expr, { testa: 'lana' }, { age }).match(/class="wd-testa" transform="translate\(0 (-?[0-9.]+)\)"/);
    assert.equal(mine ? +mine[1] : 0, theirs ? +theirs[1] : 0, `${sp} ${age} ${expr}`);
  }
  assert.equal(A.weatherWearMarkup('zigzag', 'happy', { boots: true }), '', 'il serpente non ha zampe: niente stivaletti');
  assert.equal(A.weatherWearMarkup('briciola', 'sleep', { umbrella: true, shades: true }), '', 'dormendo niente ombrello né occhiali');
  assert.equal(A.weatherWearMarkup('briciola', 'happy', null), '');
});

test('l\'attaccapanni in casa e lo strato davanti in cortile', () => {
  const rack = A.coatRackMarkup({ coat: true, umbrella: true, boots: true }, 132, 322, { wet: true });
  assert.match(rack, /ss-drip2/); assert.match(rack, /#c98a5a/, 'la mensolina');
  assert.doesNotMatch(A.coatRackMarkup({ boots: true }, 132, 322), /#c98a5a/, 'solo stivaletti: niente mensolina');
  assert.equal(A.coatRackMarkup(null, 132, 322), '');
  assert.match(A.yardFrontMarkup({ ...BASE, wk: 'rain' }), /ss-rainF/);
  assert.match(A.yardFrontMarkup({ ...BASE, wk: 'snow', snowing: true }), /ss-snowF/);
  assert.equal(A.yardFrontMarkup({ ...BASE, wk: 'clear' }), '');
});
