// Il cortile (tappa 22): modulo "yard" e l'arredamento del cortile nel modulo "home".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import yard, * as YD from '../js/features/yard.js';
import home, * as H from '../js/features/home.js';
import shop, * as SH from '../js/features/shop.js';
import * as R from '../js/rarity.js';
import { Room, handleRoom, makeCode } from '../server/core.js';

const at = (h, m = 0, d = 15, mo = 6) => new Date(Date.UTC(2026, mo, d, h - 2, m)).getTime(); // ora di Roma d'estate
const A = yard.actions;
function hatched(t = at(10), seed = 5) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Carmela');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = 'Europe/Rome';
  s.pet.energy = 90; s.pet.mood = 50; s.pet.species = 'briciola';
  return s;
}
// come il server: prima avanza il tempo, poi l'azione, poi i ganci
function act(s, t, type, args, by) {
  S.advance(s, t);
  const [mod, name] = type.split('.');
  const r = FEATURES.find(f => f.id === mod).actions[name](s, t, args || {}, by);
  if (r.ok !== false) for (const f of S.actionHooks) f(s, t, type, r, by);
  return r;
}

test('il modulo si registra, e i salvataggi vecchi senza cortile funzionano', () => {
  assert.ok(FEATURES.includes(yard));
  assert.deepEqual(Object.keys(yard.actions).sort(), ['dig', 'go', 'greet', 'push', 'splash']);
  assert.deepEqual(yard.quiet, ['push']);
  const s = hatched();
  delete s.yard; delete s.home;
  assert.equal(YD.placeOf(s), 'casa', 'senza s.yard si sta in casa');
  assert.equal(H.outOf(s).items.length, 0, 'il cortile vuoto si legge senza toccare lo stato');
  assert.equal(s.home, undefined);
  assert.equal(YD.swingAmp(s, at(10)), 0);
  S.advance(s, at(12)); // il tick del cortile non si rompe senza stato
  assert.equal(s.yard, undefined);
  // una stanza salvata prima della tappa 22 (senza out) resta com'era
  s.home = H.defaultHome();
  assert.equal(H.outOf(s).items.length, 0);
  assert.equal(act(s, at(12, 5), 'yard.go', { to: 'yard' }, 'a').ok, true);
  assert.equal(YD.placeOf(s), 'yard');
  assert.ok(JSON.parse(JSON.stringify(s)).yard.place === 'yard');
});

test('uscire e rientrare: il posto è uno solo, per tutti e due', () => {
  const s = hatched();
  assert.equal(A.go(s, at(10), { to: 'giardino' }, 'a').ok, false);
  const r = act(s, at(10, 1), 'yard.go', { to: 'yard' }, 'a');
  assert.equal(r.ok, true); assert.equal(r.place, 'yard');
  assert.equal(s.yard.place, 'yard'); assert.equal(s.yard.by, 'a'); assert.equal(s.yard.visits, 1);
  assert.ok(s.firsts.cortile);
  assert.equal(act(s, at(10, 2), 'yard.go', { to: 'yard' }, 'b').same, true, 'già fuori');
  assert.equal(act(s, at(10, 3), 'yard.go', { to: 'casa' }, 'b').ok, true);
  assert.equal(YD.placeOf(s), 'casa');
  // addormentato non esce; dalla nonna o con l'uovo non si va da nessuna parte
  s.pet.asleep = true;
  assert.equal(A.go(s, at(10, 4), { to: 'yard' }, 'a').ok, false);
  s.pet.asleep = false;
  s.pet.away = { kind: 'walk', from: at(10), until: at(11) };
  assert.equal(A.go(s, at(10, 5), { to: 'yard' }, 'a').ok, false);
  s.pet.away = null;
  // senza cucciolo (uovo) si vede sempre la casa
  s.yard.place = 'yard'; s.phase = 'egg';
  assert.equal(YD.placeOf(s), 'casa');
});

test('di notte rientra a dormire, a meno che in cortile ci sia una cuccia', () => {
  const s = hatched(at(20));
  act(s, at(20, 1), 'yard.go', { to: 'yard' }, 'a');
  // spegne la luce in cortile: si addormenta e rientra subito (gancio dopo l'azione)
  S.advance(s, at(22));
  const r = S.toggleLights(s, at(22), 'a');
  for (const f of S.actionHooks) f(s, at(22), 'lights', r, 'a');
  assert.equal(s.pet.asleep, true);
  assert.equal(YD.placeOf(s), 'casa', 'senza cuccia dorme in casa');
  assert.ok(s.log.some(e => /rientrato in casa a dormire/.test(e.text)));
  // con la cuccia di legno resta fuori
  const s2 = hatched(at(20));
  s2.coins = 200;
  assert.equal(home.actions.buy(s2, at(20), { id: 'cuccia_legno' }, 'a').ok, true);
  assert.ok(H.outBed(s2));
  act(s2, at(20, 1), 'yard.go', { to: 'yard' }, 'a');
  S.advance(s2, at(22));
  const r2 = S.toggleLights(s2, at(22), 'a');
  for (const f of S.actionHooks) f(s2, at(22), 'lights', r2, 'a');
  assert.equal(s2.pet.asleep, true);
  assert.equal(YD.placeOf(s2), 'yard', 'dorme nella cuccia del cortile');
  // anche dal tick: si addormenta da solo, stanchissimo
  const s3 = hatched(at(15));
  act(s3, at(15, 1), 'yard.go', { to: 'yard' }, 'a');
  s3.pet.energy = 4;
  S.advance(s3, at(15, 10));
  assert.equal(s3.pet.asleep, true);
  assert.equal(YD.placeOf(s3), 'casa');
});

test('l\'altalena: si spinge solo in cortile, e in due va più in alto', () => {
  const s = hatched();
  assert.equal(act(s, at(10), 'yard.push', {}, 'a').ok, false, 'in casa niente altalena');
  act(s, at(10, 1), 'yard.go', { to: 'yard' }, 'a');
  const t0 = at(10, 2);
  const p1 = act(s, t0, 'yard.push', {}, 'a');
  assert.equal(p1.ok, true); assert.equal(p1.duo, false); assert.equal(p1.ended, true, 'la prima spinta manda lo stato intero');
  assert.ok(p1.coins === 1);
  assert.ok(s.firsts.altalena);
  assert.equal(act(s, t0 + 200, 'yard.push', {}, 'a').tooFast, true, 'non a raffica');
  const solo = act(s, t0 + 1200, 'yard.push', {}, 'a');
  assert.equal(solo.duo, false);
  // da soli c'è un tetto
  let t = t0 + 1200;
  for (let i = 0; i < 12; i++) { t += 800; act(s, t, 'yard.push', {}, 'a'); }
  const soloMax = YD.swingAmp(s, t);
  assert.ok(soloMax <= YD.SWING.max + 1e-9 && soloMax > YD.SWING.max * 0.8, `da soli ${soloMax}`);
  // arriva anche l'altra persona: spinte in due
  const d = act(s, t + 400, 'yard.push', {}, 'b');
  assert.equal(d.duo, true); assert.equal(d.ended, true);
  assert.ok(s.firsts['altalena.duo']);
  for (let i = 0; i < 8; i++) { t += 800; act(s, t + 400, 'yard.push', {}, i % 2 ? 'a' : 'b'); }
  const duoMax = YD.swingAmp(s, t + 400);
  assert.ok(duoMax > soloMax + 5, `in due ${duoMax} > da soli ${soloMax}`);
  assert.ok(duoMax <= YD.SWING.duoMax + 1e-9);
  // l'angolo è uguale per tutti e due (stesso stato, stessa ora) e si ferma da solo
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(YD.swingAngle(copy, t + 1234), YD.swingAngle(s, t + 1234));
  assert.equal(YD.swingActive(s, t + 1000), true);
  assert.equal(YD.swingActive(s, t + 60e3), false);
  assert.ok(YD.swingAmp(s, t + 60e3) < 0.3);
  // le zampette dell'altalena hanno un tetto al giorno
  assert.ok(s.yard.day.swing <= YD.SWING.coinsPerDay);
  // stanco o malato: niente
  s.pet.sick = true;
  assert.equal(act(s, t + 70e3, 'yard.push', {}, 'a').ok, false);
});

test('la piscinetta: aperta d\'estate, coperta a metà stagione, ghiacciata d\'inverno', () => {
  const s = hatched();
  assert.equal(YD.poolState(s, at(14, 0, 15, 6)), 'open', 'luglio');
  assert.equal(YD.poolState(s, at(14, 0, 15, 10)), 'covered', 'novembre');
  assert.equal(YD.poolState(s, at(14, 0, 15, 0)), 'frozen', 'gennaio');
  s.weather = { kind: 'clear', temp: 30, at: at(14, 0, 15, 3) };
  assert.equal(YD.poolState(s, at(14, 0, 15, 3)), 'open', 'un aprile caldissimo, col meteo vero');
  s.weather = { kind: 'clear', temp: 12, at: at(14, 0, 15, 6) };
  assert.equal(YD.poolState(s, at(14, 0, 15, 6)), 'covered', 'un luglio freddo');
  s.weather = { kind: 'snow', temp: -1, at: at(14, 0, 15, 2) };
  assert.equal(YD.poolState(s, at(14, 0, 15, 2)), 'frozen');
  s.weather = null;
  // d'estate: tuffo (si lava un po', è contento)
  const t = at(14);
  act(s, t, 'yard.go', { to: 'yard' }, 'a');
  s.pet.clean = 50;
  const r = act(s, t + 1000, 'yard.splash', {}, 'b');
  assert.equal(r.ok, true); assert.equal(r.pool, 'open');
  assert.ok(s.pet.clean > 50);
  assert.ok(s.firsts['cortile.piscina']);
  // chi odia l'acqua ci mette solo una zampa
  s.pet.species = 'brace';
  assert.equal(act(s, t + 2000, 'yard.splash', {}, 'b').shy, true);
  // a novembre è coperta: il server dice di no
  const s2 = hatched(at(14, 0, 15, 10));
  act(s2, at(14, 1, 15, 10), 'yard.go', { to: 'yard' }, 'a');
  const c = act(s2, at(14, 2, 15, 10), 'yard.splash', {}, 'a');
  assert.equal(c.ok, false); assert.equal(c.pool, 'covered');
  // a gennaio si pattina
  const s3 = hatched(at(14, 0, 15, 0));
  act(s3, at(14, 1, 15, 0), 'yard.go', { to: 'yard' }, 'a');
  const f = act(s3, at(14, 2, 15, 0), 'yard.splash', {}, 'a');
  assert.equal(f.ok, true); assert.equal(f.pool, 'frozen');
});

test('la sabbiera: si scava, a volte un tesoro con la sua rarità (e un tetto al giorno)', () => {
  const s = hatched();
  act(s, at(10), 'yard.go', { to: 'yard' }, 'a');
  let finds = 0;
  for (let i = 0; i < 20; i++) {
    s.pet.energy = 90; s.pet.clean = 90;
    const r = act(s, at(10, 1 + i), 'yard.dig', {}, i % 2 ? 'a' : 'b');
    assert.equal(r.ok, true);
    if (r.find) { finds++; assert.ok(YD.SAND_BY[r.find]); assert.equal(r.rarity, YD.sandRarity(YD.SAND_BY[r.find])); }
  }
  assert.ok(finds <= YD.DIG.findsPerDay, `al massimo ${YD.DIG.findsPerDay} al giorno: ${finds}`);
  assert.ok(s.firsts['cortile.sabbiera']);
  // su tanti giorni: si trova qualcosa, di rarità diverse, mai un tesoro inventato
  const tiers = {};
  let total = 0;
  for (let d = 0; d < 300; d++) {
    const t = at(10, 0, 1, 0) + d * S.DAY;
    s.t = Math.max(s.t, t - 1);
    s.pet.energy = 90; s.pet.sick = false; s.pet.away = null; s.pet.asleep = false;
    s.yard.place = 'yard';
    const r = A.dig(s, t, {}, 'a');
    if (r.find) { total++; tiers[r.rarity] = (tiers[r.rarity] || 0) + 1; }
  }
  assert.ok(total > 40 && total < 160, `ritrovamenti in 300 giorni: ${total}`);
  assert.ok(tiers[R.COMMON] > (tiers[R.RARE] || 0), JSON.stringify(tiers));
  for (const id of Object.keys(s.yard.found)) assert.ok(YD.SAND_BY[id], id);
  assert.equal(act(s, at(10), 'yard.dig', {}, 'a').ok, true);
  s.yard.place = 'casa';
  assert.equal(A.dig(s, at(10, 1, 20, 11), {}, 'a').ok, false, 'in casa niente sabbiera');
});

test('gli animaletti: deterministici, di stagione, controllati dal server', () => {
  const s = hatched();
  // stessa fascia, stesso nido: stessi animaletti; copia dello stato: uguale
  const t = Math.floor(at(11, 3) / YD.SLOT) * YD.SLOT;
  assert.deepEqual(YD.visitorsAt(s, t + 1000), YD.visitorsAt(JSON.parse(JSON.stringify(s)), t + YD.SLOT - 1000), 'tutta la fascia, su ogni telefono');
  // nel giro di una giornata d'estate passano farfalle di giorno e ricci di notte, mai il pettirosso
  const seen = {};
  for (let k = 0; k < 24 * 60 / 8; k++) for (const v of YD.visitorsAt(s, at(0, 4, 15, 6) + k * YD.SLOT)) {
    seen[v.kind] = (seen[v.kind] || 0) + 1;
    assert.ok(YD.VISITORS[v.kind]);
    const e = YD.envAt(s, at(0, 4, 15, 6) + k * YD.SLOT);
    if (v.kind === 'farfalla') assert.ok(e.day);
    if (v.kind === 'riccio' || v.kind === 'lucciole') assert.ok(e.night);
  }
  assert.ok(seen.farfalla > 10 && seen.riccio > 5 && seen.lucciole > 5, JSON.stringify(seen));
  assert.equal(seen.pettirosso, undefined);
  // d'inverno: pettirosso e gufo, niente farfalle né ricci (in letargo)
  const w = {};
  for (let k = 0; k < 24 * 60 / 8; k++) for (const v of YD.visitorsAt(s, at(0, 4, 15, 0) + k * YD.SLOT)) w[v.kind] = (w[v.kind] || 0) + 1;
  assert.ok(w.pettirosso > 5 && w.gufo > 5, JSON.stringify(w));
  assert.equal(w.farfalla, undefined); assert.equal(w.riccio, undefined);
  // mai più di tre alla volta
  for (let k = 0; k < 500; k++) assert.ok(YD.visitorsAt(s, at(0, 0, 1, 0) + k * 37 * S.MIN).length <= YD.MAX_VISITORS);
  // salutare: solo chi c'è davvero, e solo in cortile
  let tt = at(10), v = null;
  for (let k = 0; k < 200 && !v; k++, tt += YD.SLOT) v = YD.visitorsAt(s, tt)[0];
  assert.ok(v, 'qualcuno passa');
  assert.equal(act(s, tt - YD.SLOT, 'yard.greet', { kind: v.kind }, 'a').ok, false, 'in casa no');
  act(s, tt, 'yard.go', { to: 'yard' }, 'a');
  const g = act(s, tt + 1000, 'yard.greet', { kind: v.kind }, 'a');
  assert.equal(g.ok, true); assert.equal(g.isNew, true);
  assert.equal(s.yard.met[v.kind].n, 1);
  assert.ok(s.firsts[`cortile.${v.kind}`]);
  assert.equal(act(s, tt + 2000, 'yard.greet', { kind: v.kind }, 'b').isNew, false);
  const absent = YD.VISITOR_IDS.find(k => ![tt + 3000, tt + 3000 - 40e3, tt + 3000 + 20e3].some(x => YD.visitorsAt(s, x).some(o => o.kind === k)));
  assert.equal(act(s, tt + 3000, 'yard.greet', { kind: absent }, 'a').gone, true);
  assert.equal(act(s, tt + 3000, 'yard.greet', { kind: 'drago' }, 'a').ok, false);
  // la casetta degli uccellini ne fa passare di più
  const s2 = hatched();
  const birds = (x) => { let n = 0; for (let k = 0; k < 2000; k++) n += YD.visitorsAt(x, at(10, 0, 1, 3) + k * YD.SLOT * 3).filter(o => o.kind === 'passerotto').length; return n; };
  const before = birds(s2);
  s2.coins = 100;
  assert.equal(home.actions.buy(s2, at(10), { id: 'casetta_uccelli' }, 'a').ok, true);
  assert.ok(birds(s2) > before, `${birds(s2)} > ${before}`);
});

test('arredare il cortile: oggetti da fuori, comprati e sistemati sul prato', async () => {
  const art = await import('../js/art.js');
  const outs = Object.keys(H.ITEMS).filter(H.isOut);
  assert.ok(outs.length >= 10, `${outs.length} oggetti per il cortile`);
  for (const id of ['panchina', 'aiuola', 'lanterne', 'cuccia_legno', 'amaca', 'casetta_uccelli', 'ciambella', 'nano', 'fontana']) assert.ok(H.isOut(id), id);
  for (const id of outs) {
    const d = H.ITEMS[id];
    assert.ok(H.OUT_CATS.some(c => c.id === d.cat), `${id}: categoria`);
    assert.ok(art.itemMarkup(id, { season: 'winter' }).length > 40, id);
    assert.ok(R.ORDER.includes(H.rarityOf(id)), id);
  }
  assert.equal(H.rarityOf('fontana'), R.LEGENDARY);
  const s = hatched();
  s.coins = 500;
  const before = JSON.stringify(H.layoutOf(s).items);
  const b = home.actions.buy(s, at(10), { id: 'panchina' }, 'a');
  assert.equal(b.ok, true); assert.equal(b.out, true);
  assert.equal(s.coins, 500 - H.ITEMS.panchina.price);
  assert.equal(JSON.stringify(H.layoutOf(s).items), before, 'la stanza non cambia');
  const o = H.outOf(s);
  assert.equal(o.items.length, 1); assert.equal(o.owned.panchina, 1);
  assert.equal(H.ownedN(s, 'panchina'), 1);
  // spostare nel cortile (uid del cortile) e tenere le cose nelle zone giuste
  const mv = home.actions.place(s, at(10, 1), { uid: b.uid, x: 1000, y: 100, out: true }, 'a');
  assert.equal(mv.ok, true);
  assert.ok(o.items[0].x <= 388 - 50 && o.items[0].y >= 436, 'sul prato');
  const lt = home.actions.buy(s, at(10, 2), { id: 'lanterne' }, 'a');
  const lan = o.items.find(i => i.uid === lt.uid);
  assert.ok(lan.y >= H.YARD.fenceTop && lan.y <= 426, 'sulla staccionata');
  home.actions.buy(s, at(10, 3), { id: 'ciambella' }, 'a');
  assert.deepEqual(H.clampPos('ciambella', 10, 10), { x: H.YARD.pool.x, y: H.YARD.pool.y }, 'la ciambella sta nella piscinetta');
  // cantina del cortile e rimettere fuori; la cuccia del cortile si può mettere via
  const kb = home.actions.buy(s, at(10, 4), { id: 'cuccia_legno' }, 'a');
  assert.equal(home.actions.store(s, at(10, 5), { uid: kb.uid, out: true }, 'a').ok, true);
  assert.equal(H.spare(o, 'cuccia_legno'), 1);
  assert.equal(home.actions.place(s, at(10, 6), { id: 'cuccia_legno' }, 'a').out, true);
  assert.equal(H.spare(o, 'cuccia_legno'), 0);
  assert.equal(H.spare(H.layoutOf(s), 'panchina'), 0, 'la cantina della stanza non vede le cose del cortile');
  // la fontana leggendaria: chiusa finché non conoscete sei animaletti
  assert.equal(home.actions.buy(s, at(10, 7), { id: 'fontana' }, 'a').ok, false);
  assert.match(H.lockedWhy(s, 'fontana'), /6 animaletti/);
  s.yard = s.yard || {}; s.yard.met = Object.fromEntries(YD.VISITOR_IDS.slice(0, 6).map(k => [k, { n: 1 }]));
  assert.equal(H.lockedWhy(s, 'fontana'), null);
  assert.equal(home.actions.buy(s, at(10, 8), { id: 'fontana' }, 'a').ok, true);
  // non sono nel catalogo della stanza né in vetrina, e il negozio sa che li avete
  assert.ok(!SH.POOL.some(x => H.isOut(x.id) && x.rarity === R.LEGENDARY));
  assert.ok(SH.owned(s, { kind: 'casa', id: 'panchina' }));
  // il cortile si disegna, di giorno e di notte, in tutte le stagioni
  for (const mo of [0, 3, 6, 9]) for (const h of [3, 12, 19]) {
    const m = art.yardMarkup(at(h, 0, 15, mo), { tz: 'Europe/Rome', out: o, pool: YD.poolState(s, at(h, 0, 15, mo)) });
    assert.ok(m.includes('ydSky') && m.length < 30000, `${mo}/${h}: ${m.length}`);
  }
  assert.ok(JSON.stringify(s.home).length < 4000);
});

test('passando dal server: due telefoni, stesso cortile, altalena in due', async () => {
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Ale', color: '#ff8fa8', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Carmela', color: '#8a5cf6' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  for (let i = 0; i < 25; i++) { await handleRoom(room, 'act', a, { type: 'warm', args: { ms: 1000 } }, []); await handleRoom(room, 'act', b, { type: 'warm', args: { ms: 1000 } }, []); }
  assert.equal((await handleRoom(room, 'act', a, { type: 'hatch', args: { name: 'Gnocco' } }, [])).body.result.ok, true);
  room.state.pet.energy = 90; room.state.pet.asleep = false; room.state.pet.lightsOff = false;
  const g = await handleRoom(room, 'act', a, { type: 'yard.go', args: { to: 'yard' } }, []);
  assert.equal(g.body.result.ok, true);
  assert.equal(g.event.type, 'yard.go'); assert.equal(g.event.args.to, 'yard');
  assert.equal(g.body.state.yard.place, 'yard', 'lo stato che arriva ai telefoni dice dove siete');
  const p1 = await handleRoom(room, 'act', a, { type: 'yard.push', args: {} }, []);
  assert.equal(p1.body.result.ok, true);
  assert.equal(p1.quiet, true);
  const p2 = await handleRoom(room, 'act', b, { type: 'yard.push', args: {} }, []);
  assert.equal(p2.body.result.duo, true, 'spinta in due');
  // un tesoro inventato o un animaletto inventato non passano
  const bad = await handleRoom(room, 'act', b, { type: 'yard.greet', args: { kind: '<script>' } }, []);
  assert.equal(bad.body.result.ok, false);
  const back = await handleRoom(room, 'act', b, { type: 'yard.go', args: { to: 'casa' } }, []);
  assert.equal(back.body.state.yard.place, 'casa');
});
