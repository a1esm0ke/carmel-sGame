// Simulazione dell'economia di Nido: quante zampette guadagna una coppia al giorno e quanto ci vuole
// a completare casa, armadio e Vetrina Rarità. Usa le costanti vere dei moduli, così ogni ritocco ai
// tetti o ai prezzi si riflette qui. Lanciala da sola per la tabella: node tests/economy.mjs
// Il comportamento è un modello (15-25 minuti al giorno a testa), non una partita giocata minuto per minuto.
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import * as H from '../js/features/home.js';
import * as W from '../js/features/wardrobe.js';
import * as SH from '../js/features/shop.js';
import { DAILY_COINS as TUG } from '../js/features/tug.js';
import { DAILY_COINS as BUBBLES } from '../js/features/bubbles.js';
import { DAILY_COINS as HIDE } from '../js/features/hide.js';
import { DAILY_COINS as XYLO } from '../js/features/xylo.js';
import { RULES as TRICKS } from '../js/features/tricks.js';
import { RULES as COOK, RECIPES } from '../js/features/cook.js';
import { MILE_COINS } from '../js/features/duo.js';

const VISIT = 5;          // sim.visit: zampette alla prima apertura del giorno, a testa
const FEED = 1, BATH = 2, POOP = 2, LIGHTS = 1, COOK_EACH = 1;

// Quanto fa una coppia in un giorno (in media). k = intensità: 0.6 leggera, 1 tipica, 1.4 appassionata.
export const PROFILES = {
  leggera: { k: 0.6, label: '≈10 minuti al giorno a testa' },
  tipica: { k: 1, label: '15-25 minuti al giorno a testa' },
  appassionata: { k: 1.4, label: '40 minuti e più al giorno a testa' },
};

function lcg(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646; }

// Una giornata: ritorna { earn, food, detail }.
export function day(r, k, d) {
  const detail = {};
  const add = (key, n) => { detail[key] = (detail[key] || 0) + n; };
  // aprono l'app tutti e due quasi ogni giorno
  add('visita', VISIT * ((r() < 0.97 ? 1 : 0) + (r() < 0.93 ? 1 : 0)));
  // pasti: ~110 punti di sazietà al giorno; 4 pasti normali e una ricetta (2 ingredienti)
  const meals = 4, cooks = 1;
  add('pappa e cucina', meals * FEED + cooks * COOK_EACH);
  const foodItems = meals + 2 * cooks;
  // cacche (una ogni 3-5 ore da sveglio), bagno, nanna
  add('pulizia e bagno', POOP * Math.round(3 + r()) + BATH * (r() < 0.8 * Math.min(1.2, k) ? 1 : 0) + LIGHTS);
  // palla: qualche lancio (al massimo 5 zampette l'ora)
  add('palla', Math.min(10, Math.round(5 * k + r() * 2)));
  // minigiochi: ognuno ha il suo tetto giornaliero
  const mg = [[TUG, 0.7], [BUBBLES, 0.6], [HIDE, 0.5], [XYLO, 0.4]];
  let g = 0;
  for (const [cap, p] of mg) if (r() < Math.min(1, p * k)) g += Math.min(cap, Math.round(cap * (0.55 + 0.35 * r()) * Math.min(1.3, k)));
  add('minigiochi', g);
  add('trucchi', r() < 0.7 * k ? Math.min(TRICKS.coinsPerDay, 1 + Math.floor(r() * 3)) : 0);
  if (d % 9 === 4 && d < 120) add('trucchi', 5); // un trucco imparato ogni tanto, all'inizio
  // passeggiate: due al giorno, a volte qualche zampetta per strada
  for (let i = 0; i < 2; i++) if (r() < 0.9 * Math.min(1.1, k) && r() < 0.45) add('passeggiate', 1 + Math.floor(r() * 3));
  // domanda del giorno (tutti e due), regalo del mattino (dal livello 2 di legame, dopo ~10 giorni)
  if (r() < 0.8 * Math.min(1.15, k)) add('domanda del giorno', r() < 0.25 ? 5 : 3);
  if (d >= 10) for (let i = 0; i < 2; i++) if (r() < 0.55) add('regalo del mattino', 3 + Math.floor(r() * 4));
  // ricette scoperte (una ogni tanto, all'inizio)
  if (d % 4 === 2 && d / 4 < RECIPES.length) add('pappa e cucina', COOK.discoverCoins + 1);
  // la colazione del mattino a volte è un cibo in dispensa invece delle zampette (bond): un acquisto in meno
  const giftFood = d >= 10 && r() < 0.45 ? 1 : 0;
  // il prezzo medio del mercatino (uno in offerta, gli altri a prezzo pieno o +1)
  const avg = Object.values(S.PRICES).reduce((a, b) => a + b, 0) / Object.keys(S.PRICES).length + 0.3;
  const food = Math.round((foodItems - giftFood) * avg);
  const earn = Object.values(detail).reduce((a, b) => a + b, 0);
  return { earn, food, detail };
}

// I cataloghi: totale di tutto, per parti.
export function catalogs() {
  const homeBase = Object.entries(H.ITEMS).filter(([, d]) => !d.vetrina).reduce((a, [, d]) => a + d.price * d.max, 0)
    + Object.values(H.WALLS).reduce((a, d) => a + d.price, 0) + Object.values(H.FLOORS).reduce((a, d) => a + d.price, 0);
  const wardBase = Object.values(W.ITEMS).filter(d => !d.vetrina).reduce((a, d) => a + d.price, 0);
  const vetrina = SH.POOL.filter(x => x.exclusive).reduce((a, x) => a + x.price, 0);
  const byRarity = {};
  for (const x of SH.POOL.filter(z => z.exclusive)) byRarity[x.rarity] = (byRarity[x.rarity] || 0) + x.price;
  return { homeBase, wardBase, vetrina, total: homeBase + wardBase + vetrina, byRarity };
}

// La lista della spesa di una coppia: prima la casa e l'armadio "normali" (dai più economici),
// la vetrina quando c'è qualcosa che manca e ci sono le zampette. Se in vetrina c'è un leggendario
// che non avete, si risparmia per quello.
export function simulate({ days = 730, seed = 7, profile = 'tipica', start = Date.UTC(2026, 11, 1, 12) } = {}) {
  const r = lcg(seed), k = PROFILES[profile].k;
  const nest = { players: { a: { joinedAt: start - 1000 }, b: { joinedAt: start } }, tz: 'Europe/Rome' };
  const base = [
    ...Object.entries(H.ITEMS).filter(([, d]) => !d.vetrina && d.price).flatMap(([id, d]) => Array.from({ length: d.max }, () => ({ key: `casa:${id}`, price: d.price, part: 'casa' }))),
    ...Object.entries(H.WALLS).filter(([, d]) => d.price).map(([id, d]) => ({ key: `muro:${id}`, price: d.price, part: 'casa' })),
    ...Object.entries(H.FLOORS).filter(([, d]) => d.price).map(([id, d]) => ({ key: `pav:${id}`, price: d.price, part: 'casa' })),
    ...Object.entries(W.ITEMS).filter(([, d]) => !d.vetrina).map(([id, d]) => ({ key: `armadio:${id}`, price: d.price, part: 'armadio' })),
  ].sort((a, b) => a.price - b.price);
  const exclusives = new Set(SH.POOL.filter(x => x.exclusive).map(x => x.key));
  const ownedEx = new Set(), ownedBase = new Set();
  let coins = 15, earned = 0, food = 0, spent = 0;
  const done = { casa: null, armadio: null, base: null, rarita: null, vetrina: null, tutto: null };
  const always = SH.POOL.filter(x => x.exclusive && !x.months).map(x => x.key);
  const firstLegend = { day: null };
  const detail = {};
  for (let d = 0; d < days; d++) {
    const t = start + d * S.DAY;
    const x = day(r, k, d);
    earned += x.earn; food += x.food;
    for (const [kk, v] of Object.entries(x.detail)) detail[kk] = (detail[kk] || 0) + v;
    coins += x.earn - x.food;
    const sc = SH.showcase(nest, t).items.filter(z => z.exclusive && !ownedEx.has(z.key));
    const legend = sc.find(z => z.rarity === R.LEGENDARY);
    // la vetrina: il pezzo più raro che manca e che ci si può permettere
    for (const z of sc.sort((a, b) => R.rank(b.rarity) - R.rank(a.rarity))) {
      if (coins >= z.price) { coins -= z.price; spent += z.price; ownedEx.add(z.key); if (z.rarity === R.LEGENDARY && firstLegend.day === null) firstLegend.day = d; }
    }
    const saving = legend && !ownedEx.has(legend.key);
    // il resto: le cose normali, dalle più economiche, tenendo da parte una scorta per il cibo
    if (!saving) {
      for (const it of base) {
        if (ownedBase.has(it) || coins - it.price < 10) continue;
        coins -= it.price; spent += it.price; ownedBase.add(it);
      }
    }
    const left = (part) => base.some(it => it.part === part && !ownedBase.has(it));
    if (done.casa === null && !left('casa')) done.casa = d + 1;
    if (done.armadio === null && !left('armadio')) done.armadio = d + 1;
    if (done.base === null && !left('casa') && !left('armadio')) done.base = d + 1;
    if (done.rarita === null && always.every(key => ownedEx.has(key))) done.rarita = d + 1;
    if (done.vetrina === null && [...exclusives].every(key => ownedEx.has(key))) done.vetrina = d + 1;
    if (done.tutto === null && done.base !== null && done.vetrina !== null) done.tutto = d + 1;
  }
  return {
    profile, days,
    incomePerDay: earned / days, foodPerDay: food / days, netPerDay: (earned - food) / days,
    detailPerDay: Object.fromEntries(Object.entries(detail).map(([kk, v]) => [kk, v / days])),
    done, firstLegendDay: firstLegend.day, ownedExclusives: ownedEx.size, exclusives: exclusives.size, catalogs: catalogs(),
  };
}

// Quanto spesso ogni pezzo della vetrina compare in un anno (52 settimane), per un nido.
export function showcaseYear(nest, start = Date.UTC(2026, 11, 7, 12), weeks = 52) {
  const seen = {};
  let legendWeeks = 0;
  for (let w = 0; w < weeks; w++) {
    const sc = SH.showcase(nest, start + w * 7 * S.DAY);
    if (sc.items.some(x => x.rarity === R.LEGENDARY)) legendWeeks++;
    for (const x of sc.items) seen[x.key] = (seen[x.key] || 0) + 1;
  }
  return { seen, legendWeeks };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('economy.mjs')) {
  for (const p of Object.keys(PROFILES)) {
    const out = simulate({ profile: p });
    console.log(`\n== ${p} (${PROFILES[p].label}) ==`);
    console.log(`entrate/giorno ${out.incomePerDay.toFixed(1)}, cibo/giorno ${out.foodPerDay.toFixed(1)}, netto/giorno ${out.netPerDay.toFixed(1)}`);
    console.log('dettaglio', Object.fromEntries(Object.entries(out.detailPerDay).map(([kk, v]) => [kk, +v.toFixed(1)])));
    console.log('completati (giorno)', out.done, 'primo leggendario', out.firstLegendDay, `vetrina ${out.ownedExclusives}/${out.exclusives}`);
  }
  console.log('\ncataloghi', catalogs());
  const nest = { players: { a: { joinedAt: 1 }, b: { joinedAt: 2 } }, tz: 'Europe/Rome' };
  console.log('vetrina in un anno', showcaseYear(nest));
}
