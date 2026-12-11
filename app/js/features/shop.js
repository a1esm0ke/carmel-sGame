// Modulo "shop": il Negozio unico (si apre toccando le zampette in alto). Regole pure (server e telefoni).
// Reparti: Mercato (il mercatino di oggi + una mela sempre disponibile), Casa e Armadio (le azioni dei loro moduli),
// Regali (duo.gift) e la Vetrina Rarità, che cambia ogni settimana: uguale sui due telefoni, decisa dalla
// settimana ISO e dal nido, mai da Math.random. Solo moneta di gioco (le zampette): mai soldi veri.
// Stato in s.shop (creato pigramente): { day, staple, rescue, bought: { 'AAAA-Wnn': [key] } }.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import * as H from './home.js';
import * as W from './wardrobe.js';
import { hashStr } from './duo.js';

// La mela di scorta: sempre in vendita, poche al giorno, così il cucciolo non resta mai a pancia vuota.
export const STAPLE = { food: 'mela', price: 2, perDay: 4 };
// Se la dispensa è vuota e le zampette non bastano nemmeno per la mela, la nonna ne manda una (una volta al giorno).
export const RESCUE = { food: 'mela', perDay: 1 };
// La vetrina: quante cose e con che probabilità.
export const SHOWCASE = {
  rareDiscount: 0.85,      // i pezzi rari del catalogo, in vetrina costano un po' meno
  legendEvery: 6,          // una settimana su sei c'è anche un pezzo leggendario, a turno: ognuno torna ogni 24 settimane
};

const no = (say, anim = 'neutral') => S.res(false, say, anim);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';

function ensure(s) {
  if (!s.shop || typeof s.shop !== 'object') s.shop = { day: null, staple: 0, rescue: null, bought: {} };
  s.shop.bought = s.shop.bought || {};
  return s.shop;
}

// ---------- il tempo della vetrina ----------
// La settimana ISO (lunedì-domenica) della data della coppia: 'AAAA-Wnn'.
export function isoWeek(dayKey) {
  const [y, m, d] = String(dayKey).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = (dt.getUTCDay() + 6) % 7;            // lunedì = 0
  dt.setUTCDate(dt.getUTCDate() - wd + 3);         // il giovedì di questa settimana
  const year = dt.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const w = 1 + Math.round(((dt - jan4) / S.DAY - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(w).padStart(2, '0')}`;
}
export const weekOf = (s, t) => isoWeek(S.dateKey(t, s.tz));
// Quando finisce la settimana (domenica sera): la data dell'ultimo giorno, AAAA-MM-GG.
export function weekEnd(s, t) {
  const day = S.dateKey(t, s.tz);
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + (6 - (dt.getUTCDay() + 6) % 7));
  return dt.toISOString().slice(0, 10);
}
// Un numero per ogni settimana (da lunedì), uguale ovunque.
export function weekIndex(dayKey) {
  const [y, m, d] = String(dayKey).split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const wd = (new Date(ms).getUTCDay() + 6) % 7;
  return Math.round((ms - wd * S.DAY) / (7 * S.DAY));
}
// Il "sale" del nido: dai giocatori, non da S.rnd (così si calcola senza toccare lo stato).
export function nestSalt(s) {
  const ids = Object.keys((s && s.players) || {}).sort().join(':');
  const born = Math.min(...Object.values((s && s.players) || {}).map(p => p.joinedAt || 0), Infinity);
  return hashStr(`${ids}|${Number.isFinite(born) ? born : 0}|vetrina`);
}
function rng(seed) { // mulberry32: piccolo e uguale ovunque
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- cosa può finire in vetrina ----------
// key = 'casa:<id>' | 'armadio:<id>'. Prezzo della vetrina; seasonal = solo in certi mesi.
function entry(kind, id) {
  const d = kind === 'casa' ? H.ITEMS[id] : W.ITEMS[id];
  const rarity = R.ofItem(d);
  const exclusive = !!d.vetrina;
  const price = exclusive ? d.price : Math.round(d.price * SHOWCASE.rareDiscount);
  return { key: `${kind}:${id}`, kind, id, name: d.name, rarity, price, full: d.price, exclusive, months: d.months || null, giftOnly: !!d.gift };
}
export function pool() {
  const out = [];
  for (const [id, d] of Object.entries(H.ITEMS)) if (d.vetrina || (d.price && R.ofItem(d) === R.RARE)) out.push(entry('casa', id));
  for (const [id, d] of Object.entries(W.ITEMS)) if (d.vetrina || (d.price && R.ofItem(d) === R.RARE)) out.push(entry('armadio', id));
  return out;
}
export const POOL = pool();
export const byKey = (key) => POOL.find(x => x.key === key) || null;

// La vetrina di questa settimana: 3 o 4 pezzi. Le cose di stagione ci sono per tutto il loro mese.
export function showcase(s, t) {
  const week = weekOf(s, t);
  const month = +S.dateKey(t, s.tz).slice(5, 7);
  const r = rng(hashStr(`${week}|${nestSalt(s)}`));
  const pickFrom = (list) => list.length ? list[Math.floor(r() * list.length) % list.length] : null;
  const items = [];
  const seasonal = POOL.filter(x => x.months && x.months.includes(month));
  for (const x of seasonal.slice(0, 1)) items.push({ ...x, limited: 'month' });
  const rares = POOL.filter(x => !x.months && x.rarity === R.RARE);
  const want = items.length ? 1 : 2;
  const used = new Set();
  for (let i = 0; i < want; i++) {
    const x = pickFrom(rares.filter(z => !used.has(z.key)));
    if (x) { used.add(x.key); items.push({ ...x, limited: null }); }
  }
  const vr = pickFrom(POOL.filter(x => !x.months && x.rarity === R.VERY_RARE));
  if (vr) items.push({ ...vr, limited: null });
  const n = weekIndex(S.dateKey(t, s.tz)) + (nestSalt(s) % 1000);
  if (n % SHOWCASE.legendEvery === 0) {
    const legs = POOL.filter(x => x.rarity === R.LEGENDARY);
    const lg = legs[Math.floor(n / SHOWCASE.legendEvery) % legs.length];
    if (lg) items.push({ ...lg, limited: 'week' });
  }
  return { week, until: weekEnd(s, t), month, items };
}

// Ce l'avete già? (per la casa: avete raggiunto il massimo)
export function owned(s, x) {
  if (x.kind === 'casa') return H.ownedN(s, x.id) >= H.ITEMS[x.id].max; // in stanza o in cortile
  return !!W.wardrobeOf(s).owned[x.id];
}

// ---------- azioni ----------
function buy(s, t, a, by) {
  const key = a && a.key;
  if (typeof key !== 'string') return no('Cosa volete comprare?');
  const sc = showcase(s, t);
  const x = sc.items.find(z => z.key === key);
  if (!x) return no(byKey(key) ? 'Questa settimana in vetrina non c\'è: tornate a guardare lunedì!' : 'Questo nel negozio non c\'è.');
  if (owned(s, x)) return no('Ce l\'avete già.');
  if (s.coins < x.price) return no(`Servono ${x.price} zampette: ne avete ${s.coins}.`);
  const gift = !!(a.gift) && x.kind === 'armadio';
  if (x.giftOnly && !gift) return no('Questo non si compra: si può solo regalare.');
  const r = x.kind === 'casa' ? H.grant(s, t, x.id, by, { price: x.price }) : W.grant(s, t, x.id, by, { price: x.price, gift });
  if (!r.ok) return r;
  const st = ensure(s);
  (st.bought[sc.week] = st.bought[sc.week] || []).push(key);
  for (const k of Object.keys(st.bought)) if (k < sc.week && Object.keys(st.bought).length > 12) delete st.bought[k];
  S.firstTime(s, 'negozio.vetrina', t, `Il primo tesoro della Vetrina Rarità: ${x.name}`);
  S.log(s, t, `${who(s, by)} ha preso in vetrina: ${x.name.toLowerCase()} (${R.label(x.rarity).toLowerCase()}).`, 'shop', by);
  return S.res(true, r.say || '', r.anim || 'happy', { key, kind: x.kind, id: x.id, rarity: x.rarity, price: x.price, gift, uid: r.uid || null });
}

// La mela di scorta, sempre disponibile. Se proprio non ci sono zampette e la dispensa è vuota, la regala la nonna.
export function stapleLeft(s, t) {
  const st = s.shop, day = S.dateKey(t, s.tz);
  return STAPLE.perDay - (st && st.day === day ? st.staple || 0 : 0);
}
export function canRescue(s, t) {
  const pantryEmpty = !Object.values(s.pantry || {}).some(n => n > 0);
  const day = S.dateKey(t, s.tz);
  return pantryEmpty && s.coins < STAPLE.price && !(s.shop && s.shop.rescue === day) && s.phase === 'pet';
}
function staple(s, t, a, by) {
  const st = ensure(s), day = S.dateKey(t, s.tz), f = S.FOODS[STAPLE.food];
  if (st.day !== day) { st.day = day; st.staple = 0; }
  s.pantry = s.pantry || {};
  if (canRescue(s, t)) {
    st.rescue = day;
    s.pantry[RESCUE.food] = (s.pantry[RESCUE.food] || 0) + 1;
    S.log(s, t, `La nonna ha mandato ${f.the} per ${(s.pet && s.pet.name) || 'il cucciolo'}: la dispensa era vuota.`, 'shop', by);
    return S.res(true, 'La nonna vi ha mandato una mela. Nessuno resta a pancia vuota!', 'love', { food: STAPLE.food, free: true });
  }
  if (st.staple >= STAPLE.perDay) return no(`Per oggi le mele di scorta sono finite: domani ce ne sono altre ${STAPLE.perDay}.`);
  if (s.coins < STAPLE.price) return no(`Servono ${STAPLE.price} zampette.`);
  s.coins -= STAPLE.price;
  st.staple++;
  s.pantry[STAPLE.food] = (s.pantry[STAPLE.food] || 0) + 1;
  S.log(s, t, `${who(s, by)} ha comprato una mela di scorta.`, 'shop', by);
  return S.res(true, '', 'neutral', { food: STAPLE.food, price: STAPLE.price, left: STAPLE.perDay - st.staple });
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'shop.buy' || !r.ok || R.rank(r.rarity) < 3) return [];
  const x = byKey(r.key);
  if (!x) return [];
  return others.map(pid => ({ pid, title: 'Dalla Vetrina Rarità', body: `${who(s, ev.by)} ha preso ${x.name.toLowerCase()} (${R.label(r.rarity).toLowerCase()})!`, tag: 'shop' }));
}

export default {
  id: 'shop',
  actions: { buy, staple },
  quiet: [],
  tick: null,
  notify,
};
