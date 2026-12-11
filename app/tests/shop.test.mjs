// Il Negozio unico: vetrina a rotazione, acquisti, mela di scorta, e i cataloghi di casa e armadio.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import { FEATURES } from '../js/features/index.js';
import shop, * as SH from '../js/features/shop.js';
import home, * as H from '../js/features/home.js';
import wardrobe, * as WD from '../js/features/wardrobe.js';
import { Room, handleRoom, makeCode } from '../server/core.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
const A = shop.actions;
function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = 'Europe/Rome';
  return s;
}
const nest = (j = 1) => ({ players: { a: { joinedAt: j }, b: { joinedAt: j + 5 } }, tz: 'Europe/Rome' });

test('il modulo si registra', () => {
  assert.ok(FEATURES.includes(shop));
  assert.equal(typeof A.buy, 'function');
  assert.equal(typeof A.staple, 'function');
});

test('settimana ISO e fine settimana', () => {
  assert.equal(SH.isoWeek('2026-11-26'), '2026-W48');
  assert.equal(SH.isoWeek('2021-01-03'), '2020-W53');
  assert.equal(SH.isoWeek('2026-01-01'), '2026-W01');
  assert.equal(SH.isoWeek('2026-12-28'), '2026-W53');
  assert.equal(SH.weekIndex('2026-11-23'), SH.weekIndex('2026-11-29'), 'da lunedì a domenica');
  assert.equal(SH.weekIndex('2026-11-30'), SH.weekIndex('2026-11-29') + 1);
  assert.equal(SH.weekEnd(nest(), Date.UTC(2026, 10, 26, 12)), '2026-11-29');
});

test('vetrina: deterministica, 3-4 pezzi, cambia ogni settimana, leggendari a turno', () => {
  const n = nest();
  const t = Date.UTC(2026, 10, 26, 12);
  assert.deepEqual(SH.showcase(n, t), SH.showcase(JSON.parse(JSON.stringify(n)), t + 2 * S.DAY - 3 * S.HOUR), 'uguale per tutta la settimana e su ogni telefono');
  const sets = new Set();
  let legends = 0;
  const legendSeen = {};
  for (let w = 0; w < 48; w++) {
    const sc = SH.showcase(n, t + w * 7 * S.DAY);
    assert.ok(sc.items.length >= 3 && sc.items.length <= 4, `${sc.week}: ${sc.items.length}`);
    assert.equal(new Set(sc.items.map(x => x.key)).size, sc.items.length, 'niente doppioni');
    for (const x of sc.items) assert.ok(R.rank(x.rarity) >= 2, `${x.key} almeno raro`);
    assert.ok(sc.items.some(x => x.rarity === R.VERY_RARE));
    const lg = sc.items.filter(x => x.rarity === R.LEGENDARY);
    if (lg.length) { legends++; assert.equal(lg[0].limited, 'week'); legendSeen[lg[0].key] = (legendSeen[lg[0].key] || 0) + 1; }
    sets.add(sc.items.map(x => x.key).join(','));
  }
  assert.ok(sets.size >= 15, `varietà: ${sets.size}`);
  assert.equal(legends, 8, 'una settimana su sei');
  assert.equal(Object.keys(legendSeen).length, 4, 'tutti e quattro i leggendari, a turno');
  // un altro nido ha un'altra vetrina
  const other = [0, 1, 2, 3, 4, 5].map(w => SH.showcase(nest(999), t + w * 7 * S.DAY).items.map(x => x.key).join(',')).join('|');
  const mine = [0, 1, 2, 3, 4, 5].map(w => SH.showcase(n, t + w * 7 * S.DAY).items.map(x => x.key).join(',')).join('|');
  assert.notEqual(other, mine);
});

test('vetrina: le cose di stagione solo nel loro mese', () => {
  const n = nest();
  const dec = SH.showcase(n, Date.UTC(2026, 11, 10, 12));
  assert.ok(dec.items.some(x => x.id === 'globo_neve' && x.limited === 'month'), 'a dicembre la palla di neve');
  const jun = SH.showcase(n, Date.UTC(2026, 5, 10, 12));
  assert.ok(!jun.items.some(x => x.months), 'a giugno niente di stagione');
  assert.ok(SH.showcase(n, Date.UTC(2026, 9, 10, 12)).items.some(x => x.id === 'zucca'));
  assert.ok(SH.showcase(n, Date.UTC(2026, 6, 10, 12)).items.some(x => x.id === 'salvagente'));
});

test('comprare in vetrina: zampette, nella stanza o nell\'armadio, una volta sola', () => {
  const s = hatched(5, at(9));
  const t = at(10);
  S.advance(s, t);
  const sc = SH.showcase(s, t);
  const x = sc.items.find(z => z.kind === 'casa' && !z.giftOnly) || sc.items[0];
  assert.equal(A.buy(s, t, { key: 'casa:nonesiste' }, 'a').ok, false);
  assert.equal(A.buy(s, t, {}, 'a').ok, false);
  const notNow = SH.POOL.find(z => !sc.items.some(y => y.key === z.key));
  s.coins = 9999;
  assert.equal(A.buy(s, t, { key: notNow.key }, 'a').ok, false, 'non in vetrina questa settimana');
  assert.equal(s.coins, 9999);
  s.coins = x.price - 1;
  const r0 = A.buy(s, t, { key: x.key }, 'a');
  assert.equal(r0.ok, false, 'non bastano le zampette');
  assert.equal(s.coins, x.price - 1);
  s.coins = x.price + 3;
  const r = A.buy(s, t, { key: x.key, gift: x.giftOnly }, 'b');
  assert.ok(r.ok, r.say);
  assert.equal(s.coins, 3);
  assert.equal(r.rarity, x.rarity);
  if (x.kind === 'casa') assert.equal(s.home.owned[x.id], 1);
  else assert.ok(s.wardrobe.owned[x.id]);
  s.coins = 9999;
  assert.equal(A.buy(s, t, { key: x.key }, 'a').ok, false, 'ce l\'avete già');
  assert.ok(s.firsts['negozio.vetrina']);
  assert.ok(s.log.some(e => e.kind === 'shop' && e.by === 'b'));
  assert.deepEqual(JSON.parse(JSON.stringify(s.shop)), s.shop);
});

test('i pezzi della vetrina non si comprano dai cataloghi normali, ma si regalano dalla vetrina', () => {
  const s = hatched(6, at(9));
  const t = at(10);
  S.advance(s, t);
  s.coins = 9999;
  assert.equal(home.actions.buy(s, t, { id: 'lanterna_lucciole' }, 'a').ok, false);
  assert.equal(wardrobe.actions.buy(s, t, { id: 'stelle' }, 'a').ok, false);
  assert.equal(wardrobe.actions.gift(s, t, { id: 'stelle' }, 'a').ok, false);
  assert.ok(!H.inCatalog('lanterna_lucciole') && H.inCatalog('cactus'));
  // la stessa via usata dal negozio (prezzo della vetrina) e dalle passeggiate (gratis)
  const g = WD.grant(s, t, 'stelle', 'b', { gift: true, price: 100 });
  assert.ok(g.ok);
  assert.equal(s.coins, 9899);
  assert.equal(s.wardrobe.wearing.testa, 'stelle', 'il regalo lo indossa subito');
  assert.ok(s.wardrobe.owned.stelle.gift);
  assert.ok(s.firsts['leggendario.stelle']);
  const h = H.grant(s, t, 'quadro_aurora', 'a', { price: 0, how: 'walk' });
  assert.ok(h.ok && h.uid);
  assert.equal(s.coins, 9899);
  assert.ok(/trovato a passeggio/.test(s.log.at(-1).text));
});

test('cercare una settimana con un pezzo da regalare e regalarlo dalla vetrina', () => {
  const s = hatched(7, at(9));
  let t = at(10), x = null;
  for (let w = 0; w < 30 && !x; w++) { x = SH.showcase(s, t + w * 7 * S.DAY).items.find(z => z.kind === 'armadio'); if (x) t += w * 7 * S.DAY; }
  assert.ok(x);
  s.t = t; s.pet.lastCareAt = t; s.pet.asleep = false;
  s.coins = x.price;
  const r = A.buy(s, t, { key: x.key, gift: true }, 'a');
  assert.ok(r.ok, r.say);
  assert.equal(r.gift, true);
  assert.equal(s.coins, 0);
  assert.equal(s.wardrobe.wearing[WD.ITEMS[x.id].slot], x.id);
  assert.ok(shop.notify(s, { type: 'shop.buy', by: 'a', result: r }, ['b']).length <= 1);
});

test('la mela di scorta: sempre in vendita, poche al giorno; la nonna aiuta se siete al verde', () => {
  const s = hatched(8, at(9));
  const t = at(10);
  S.advance(s, t);
  s.coins = 100;
  const p0 = s.pantry.mela || 0;
  for (let i = 0; i < SH.STAPLE.perDay; i++) assert.ok(A.staple(s, t, {}, 'a').ok);
  assert.equal(s.pantry.mela, p0 + SH.STAPLE.perDay);
  assert.equal(s.coins, 100 - SH.STAPLE.perDay * SH.STAPLE.price);
  assert.equal(A.staple(s, t, {}, 'a').ok, false, 'finite per oggi');
  assert.ok(A.staple(s, t + S.DAY, {}, 'a').ok, 'domani ce ne sono altre');
  assert.ok(SH.STAPLE.price <= Math.min(...Object.values(S.PRICES)) + 1, 'la scorta costa poco');
  // al verde e dispensa vuota: una mela in regalo, una volta al giorno
  for (const k of Object.keys(s.pantry)) s.pantry[k] = 0;
  s.coins = 1;
  assert.ok(SH.canRescue(s, t + S.DAY));
  const r = A.staple(s, t + S.DAY, {}, 'a');
  assert.ok(r.ok && r.free);
  assert.equal(s.coins, 1);
  assert.equal(s.pantry.mela, 1);
  s.pantry.mela = 0;
  assert.equal(SH.canRescue(s, t + S.DAY), false, 'una volta al giorno');
  assert.equal(A.staple(s, t + S.DAY, {}, 'a').ok, false);
  assert.ok(SH.canRescue(s, t + 2 * S.DAY));
});

test('passando dal server: shop.buy e shop.staple', async () => {
  const { room } = await Room.create(makeCode(), { name: 'Marco', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Giulia', color: '#e23d78' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  room.state.coins = 50;
  const r = await handleRoom(room, 'act', b, { type: 'shop.staple', args: {} }, []);
  assert.equal(r.status, 200);
  assert.equal(r.body.result.ok, true);
  assert.equal(room.state.coins, 50 - SH.STAPLE.price);
  const sc = SH.showcase(room.state, room.now());
  const x = sc.items.find(z => z.kind === 'casa');
  if (x) {
    room.state.coins = x.price;
    const r2 = await handleRoom(room, 'act', b, { type: 'shop.buy', args: { key: x.key } }, []);
    assert.equal(r2.body.result.ok, true);
    assert.equal(r2.event.type, 'shop.buy');
    assert.equal(room.state.coins, 0);
  }
});
