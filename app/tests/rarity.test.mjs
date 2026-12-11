// La scala di rarità unica e le cose leggendarie: tesori, amica, ritrovamenti, visite, sogni.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import '../js/features/index.js';
import * as H from '../js/features/home.js';
import * as WD from '../js/features/wardrobe.js';
import * as CK from '../js/features/cook.js';
import { GIFTS } from '../js/features/duo.js';
import W, { TREASURES, FRIENDS, TIER_ODDS, FIND_ODDS, LEGEND_FRIEND_ODDS, comeHome, rarityOf, friendRarity, findables } from '../js/features/walk.js';
import RARE, { VISITORS, ODDS, nightDice, visitorNow, startVisit, chanceAt } from '../js/features/rare.js';
import photos from '../js/features/photos.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.tz = undefined;
  return s;
}

test('la scala: sei gradini, etichette, colori, distintivo', () => {
  assert.deepEqual(R.ORDER, ['comune', 'non comune', 'raro', 'epico', 'rarissimo', 'leggendario']);
  assert.ok(R.atLeast(R.EPIC, R.RARE) && !R.atLeast(R.EPIC, R.VERY_RARE));
  assert.equal(R.COMMON, 'comune'); assert.equal(R.UNCOMMON, 'non comune'); assert.equal(R.RARE, 'raro');
  assert.equal(R.VERY_RARE, 'rarissimo'); assert.equal(R.LEGENDARY, 'leggendario');
  for (const k of R.ORDER) {
    assert.ok(R.tier(k).label && /^#[0-9a-f]{6}$/.test(R.color(k)), k);
    assert.ok(R.badge(k).includes(R.label(k)), k);
  }
  assert.equal(R.norm('v'), R.VERY_RARE); assert.equal(R.norm('l'), R.LEGENDARY); assert.equal(R.norm('boh'), R.COMMON);
  assert.ok(R.atLeast(R.LEGENDARY, R.RARE) && !R.atLeast(R.COMMON, R.UNCOMMON));
  assert.equal(R.badge(R.COMMON, { hideCommon: true }), '');
  assert.equal(R.ofPrice(8), R.COMMON); assert.equal(R.ofPrice(30), R.UNCOMMON); assert.equal(R.ofPrice(60), R.RARE);
  assert.equal(R.roll(0, { comune: 1, raro: 1 }), R.COMMON); assert.equal(R.roll(0.99, { comune: 1, raro: 1 }), R.RARE);
});

test('tutto ha la sua rarità: specie, arredi, accessori, ricette, regali, tesori, amici', () => {
  for (const sp of Object.values(S.SPECIES)) assert.ok(R.ORDER.includes(sp.rarity), sp.id);
  for (const id of Object.keys(H.ITEMS)) assert.ok(R.ORDER.includes(H.rarityOf(id)), id);
  for (const id of Object.keys(WD.ITEMS)) assert.ok(R.ORDER.includes(WD.rarityOf(id)), id);
  for (const r of CK.RECIPES) assert.ok(R.ORDER.includes(CK.rarityOf(r.id)), r.id);
  for (const g of GIFTS) assert.ok(R.ORDER.includes(g.rarity), g.id);
  for (const x of TREASURES) assert.ok(R.ORDER.includes(rarityOf(x)), x.id);
  for (const f of FRIENDS) assert.ok(R.ORDER.includes(friendRarity(f.id)), f.id);
  // almeno 3 tesori leggendari, un'amica leggendaria, 2 arredi e 2 accessori leggendari solo in vetrina
  assert.ok(TREASURES.filter(x => x.r === 'l').length >= 3);
  assert.equal(FRIENDS.filter(f => friendRarity(f.id) === R.LEGENDARY).length, 1);
  assert.ok(Object.values(H.ITEMS).filter(d => d.vetrina && d.rarity === R.LEGENDARY).length >= 2);
  assert.ok(Object.values(WD.ITEMS).filter(d => d.vetrina && d.rarity === R.LEGENDARY).length >= 2);
  assert.ok(Object.values(H.ITEMS).some(d => d.months && d.months.includes(12)), 'la palla di neve di dicembre');
  // ogni meta ha i suoi tesori leggendari
  for (const dest of ['parco', 'panetteria', 'lago', 'collina', 'mercato']) assert.ok(TREASURES.some(x => x.r === 'l' && x.at.includes(dest)), dest);
  const odds = Object.values(TIER_ODDS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(odds - 1) < 1e-9);
  assert.ok(TIER_ODDS.l <= 1 / 200, 'leggendario: uno su 200 o meno');
});

// Tante passeggiate finte, direttamente al ritorno (senza aspettare i minuti).
function manyWalks(seed, n, dest = 'collina') {
  const s = hatched(seed);
  let t = at(10), tiers = {}, legendFriend = 0, finds = 0;
  for (let i = 0; i < n; i++) {
    t += S.MIN;
    s.pet.away = { kind: 'walk', dest, from: t - 60 * S.MIN, until: t, by: 'a', label: 'A passeggio' };
    const last = comeHome(s, t, 'a', false);
    const x = TREASURES.find(z => z.id === last.treasure);
    if (x) tiers[x.r] = (tiers[x.r] || 0) + 1;
    if (last.friend && friendRarity(last.friend) === R.LEGENDARY) legendFriend++;
    if (last.find) finds++;
  }
  return { s, tiers, legendFriend, finds };
}

test('probabilità leggendarie nella forbice, su tanti semi', () => {
  let n = 0, l = 0, v = 0, lf = 0;
  for (const seed of [3, 17, 101, 4242, 99991]) {
    const r = manyWalks(seed, 4000);
    n += 4000; l += r.tiers.l || 0; v += r.tiers.v || 0; lf += r.legendFriend;
  }
  const pl = l / n, pv = v / n, pf = lf / n;
  assert.ok(pl > 0.001 && pl < 0.009, `tesoro leggendario: ${pl}`);
  assert.ok(pv > 0.025 && pv < 0.07, `tesoro rarissimo: ${pv}`);
  assert.ok(pf > 0.0015 && pf < 0.012, `amica leggendaria: ${pf} (atteso ${0.3 * LEGEND_FRIEND_ODDS})`);
  // le visite in casa: una notte su 200, una su 60 se eravate qui tutti e due
  const s = hatched(1);
  let hit = 0, k1 = 0;
  for (let d = 0; d < 40000; d++) { const [x, k] = nightDice(s, `d${d}`); if (x < ODDS.night) { hit++; k1 += k; } }
  assert.ok(hit / 40000 > 0.002 && hit / 40000 < 0.009, `visita: ${hit / 40000}`);
  assert.ok(k1 > 0 && k1 < hit, 'volpe e cometa tutte e due possibili');
  assert.ok(ODDS.night <= 1 / 200 && ODDS.together > ODDS.night);
  assert.ok(S.DREAM_ODDS.veryRare <= 1 / 100 && S.DREAM_ODDS.rare < 0.2);
});

test('ritrovamenti a passeggio: un pezzo della vetrina, gratis, una volta sola', () => {
  assert.ok(FIND_ODDS <= 1 / 200);
  const r = manyWalks(8, 6000);
  assert.ok(r.finds >= 3 && r.finds <= findables().length, `ritrovamenti: ${r.finds}`);
  const s = r.s;
  const got = findables().filter(f => f.kind === 'casa' ? s.home && s.home.owned[f.id] : s.wardrobe && s.wardrobe.owned[f.id]);
  assert.equal(got.length, r.finds, 'ogni ritrovamento è un pezzo diverso');
  assert.ok(s.firsts['walk.ritrovamento']);
  assert.ok(/Trovato a passeggio/.test(s.firsts['walk.ritrovamento'].text));
  assert.ok(s.walk.last && 'find' in s.walk.last);
});

test('la visita leggendaria: di notte alle 23, un\'ora, nell\'album e nella foto', () => {
  const s = hatched(5, at(20));
  // cerco una notte fortunata col dado del nido
  let d = 0, day;
  for (; d < 5000; d++) { day = S.dateKey(new Date(2026, 0, 1 + d, 23, 0).getTime()); if (nightDice(s, day)[0] < chanceAt(s, at(10))) break; }
  assert.ok(d < 5000, 'prima o poi capita');
  const t0 = new Date(2026, 0, 1 + d, 22, 50).getTime();
  s.t = t0; s.pet.lastCareAt = t0; s.pet.bornAt = t0 - S.DAY;
  Object.assign(s.pet, { asleep: false, full: 90, energy: 90, mood: 50 });
  S.advance(s, t0 + 15 * S.MIN);
  const v = visitorNow(s, s.t);
  assert.ok(v && VISITORS[v.kind], 'è arrivato qualcuno');
  assert.ok(s.firsts[`visita.${v.kind}`], 'nell\'album');
  assert.ok(s.log.some(e => e.kind === 'rare'));
  const ph = photos.actions.take(s, s.t, { expr: 'happy', x: 200, y: 470 }, 'a');
  assert.ok(ph.ok);
  assert.equal(s.photos.list.at(-1).visitor, v.kind, 'nella foto');
  S.advance(s, s.t + 70 * S.MIN);
  assert.equal(visitorNow(s, s.t), null, 'se ne va dopo un\'ora');
  assert.equal(s.rare.seen[v.kind].count, 1);
  // la stessa notte non si riprova, e l'avviso a chi apre
  const s2 = hatched(5, at(20));
  startVisit(s2, at(23), 'cometa');
  assert.ok(RARE.onVisit(s2, at(23, 10)).includes('cometa'));
  assert.equal(RARE.onVisit(s2, at(23, 10) + 2 * S.HOUR), null);
  assert.deepEqual(JSON.parse(JSON.stringify(s2.rare)), s2.rare);
});

test('ricette difficili: qualche zampetta in più alla scoperta', () => {
  assert.equal(CK.rarityOf('macedonia'), R.COMMON);
  assert.ok(R.rank(CK.rarityOf('minestrone')) >= 3);
  const s = hatched(4, at(10));
  s.pantry = { zuppa: 3, mela: 3, biscotto: 3, fragole: 3, latte: 3 };
  s.pet.full = 20;
  const r = CK.default.actions.make(s, at(10), { ingredients: ['zuppa', 'mela', 'biscotto'] }, 'a');
  assert.ok(r.ok && r.newly);
  assert.equal(r.coins, 1 + CK.RULES.discoverCoins + CK.RULES.rareBonus[CK.rarityOf('minestrone')]);
});
