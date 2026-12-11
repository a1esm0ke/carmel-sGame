// Il ritmo dell'economia: entrate al giorno, cibo sempre alla portata, cataloghi che durano mesi.
// I numeri vengono da tests/economy.mjs (lo stesso modello che riempie BALANCE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import * as SH from '../js/features/shop.js';
import { simulate, catalogs, showcaseYear } from './economy.mjs';

test('entrate al giorno nella forbice, cibo che pesa meno della metà', () => {
  for (const seed of [1, 7, 42]) {
    const o = simulate({ seed, days: 200 });
    assert.ok(o.incomePerDay >= 40 && o.incomePerDay <= 65, `tipica: ${o.incomePerDay.toFixed(1)}/giorno`);
    assert.ok(o.foodPerDay < o.incomePerDay * 0.5, `cibo ${o.foodPerDay.toFixed(1)} su ${o.incomePerDay.toFixed(1)}`);
  }
  const light = simulate({ profile: 'leggera', days: 200 });
  assert.ok(light.netPerDay > 5, 'anche giocando poco si risparmia qualcosa');
  const hard = simulate({ profile: 'appassionata', days: 200 });
  assert.ok(hard.incomePerDay < 80, 'i tetti dei giochi tengono anche chi gioca tanto');
});

test('il cibo non manca mai per colpa delle zampette', () => {
  // con le sole zampette della visita (2 x 5) e del pasto (1 a pasto) le mele di scorta bastano per 4 pasti
  const income = 2 * 5 + SH.STAPLE.perDay * 1;
  assert.ok(SH.STAPLE.perDay * SH.STAPLE.price <= income);
  assert.ok(SH.STAPLE.perDay * S.FOODS[SH.STAPLE.food].fill >= 80, 'quattro mele quasi riempiono la giornata');
  assert.ok(SH.RESCUE.perDay >= 1, 'e se siete al verde, la nonna');
});

test('completare casa e armadio richiede mesi; le rarità di più', () => {
  const c = catalogs();
  assert.ok(c.homeBase >= 900 && c.wardBase >= 400 && c.vetrina >= 1500, JSON.stringify(c));
  for (const seed of [3, 9]) {
    const o = simulate({ seed, days: 500 });
    assert.ok(o.done.base >= 45 && o.done.base <= 120, `casa+armadio in ${o.done.base} giorni`);
    assert.ok(o.done.rarita >= 120, `tutte le rarità di sempre in ${o.done.rarita} giorni`);
    assert.ok(o.done.tutto === null || o.done.tutto >= 300, `proprio tutto (anche le cose di stagione) in ${o.done.tutto}`);
    assert.ok(o.firstLegendDay >= 20, `il primo leggendario dopo ${o.firstLegendDay} giorni`);
  }
  const hard = simulate({ profile: 'appassionata', days: 400 });
  assert.ok(hard.done.base >= 30, `anche giocando tanto: ${hard.done.base} giorni`);
});

test('i leggendari costano tanto e tornano in vetrina un paio di volte l\'anno', () => {
  for (const x of SH.POOL.filter(z => z.rarity === R.LEGENDARY)) assert.ok(x.price >= 250, x.key);
  for (const x of SH.POOL.filter(z => z.rarity === R.VERY_RARE)) assert.ok(x.price >= 100 && x.price < 250, x.key);
  for (const j of [1, 50, 777]) {
    const y = showcaseYear({ players: { a: { joinedAt: j }, b: { joinedAt: j + 3 } }, tz: 'Europe/Rome' });
    assert.ok(y.legendWeeks >= 8 && y.legendWeeks <= 9, `${y.legendWeeks} settimane leggendarie`);
    for (const x of SH.POOL.filter(z => z.rarity === R.LEGENDARY)) assert.ok(y.seen[x.key] >= 2, `${x.key}: ${y.seen[x.key]}`);
  }
});
