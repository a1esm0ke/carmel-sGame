// Modulo "seasons": le stagioni vere (tappa 26). Regole pure, uguali sul server e sui telefoni.
// Niente funzioni nuove: rende vivo quello che c'è (stagione dal mese, meteo vero della città in s.weather).
//
// - Il tempo che fa: quello vero della città (S.currentWeather) oppure, senza città (nessun s.place), un tempo
//   "finto ma credibile": un copione di 8 fasce di 3 ore per ogni giorno, scelto per stagione con un hash del nido
//   e della data (nestSalt, come gli animaletti del cortile). Niente S.rnd e niente stato: uguale sui due telefoni.
//   È solo da vedere: la simulazione (umore, prima neve…) continua a usare soltanto il meteo vero.
// - Pozzanghere, neve accumulata, arcobaleno, brina e vento si calcolano in modo puro da data e meteo.
//   Per il meteo vero serve ricordare quando è piovuto o nevicato: s.seasons = { seen, rain, snow },
//   aggiornato dal tick solo quando arriva un campione nuovo (s.weather.at, circa ogni 45 minuti).
//   rain / snow = l'ultimo episodio { from, to, on, base }: on = sta ancora piovendo (nevicando) all'ultimo campione,
//   to = l'ultimo campione con la pioggia (se on) o il primo senza (se finita). base = neve rimasta da prima.
// - Lo strato "meteo" del cucciolo (gearFor): impermeabile, stivaletti e ombrellino quando piove, cappellino e sciarpa
//   col freddo, paglia o occhiali col sole caldo. Solo fuori; se l'armadio occupa lo stesso posto, vince l'armadio.
import * as S from '../sim.js';
import { hashStr } from './duo.js';
import { nestSalt } from './shop.js';

const { MIN, HOUR } = S;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const r2 = (v) => Math.round(v * 100) / 100;
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null);

export const SEASON_IT = { winter: 'inverno', spring: 'primavera', summer: 'estate', autumn: 'autunno' };
export const WEATHER_IT = { clear: 'sereno', cloudy: 'nuvoloso', fog: 'nebbia', rain: 'pioggia', storm: 'temporale', snow: 'neve' };
// Stagioni "del calendario del meteo": inverno dicembre-febbraio (come il cielo di art.js e il cortile di yard.js).
export const seasonOfMonth = (m) => (m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn');
export const monthOf = (t, tz) => +S.dateKey(t, tz).slice(5, 7);
export const seasonAt = (t, tz) => seasonOfMonth(monthOf(t, tz));

// Alba e tramonto medi (ora locale, con l'ora legale d'estate), da gennaio a dicembre: bastano per cielo e arcobaleno.
export const SUNRISE = [7.6, 7.2, 6.5, 6.7, 6.0, 5.6, 5.8, 6.3, 7.0, 7.5, 7.0, 7.5];
export const SUNSET = [17.1, 17.8, 18.4, 19.9, 20.5, 21.0, 21.0, 20.4, 19.5, 18.6, 17.0, 16.8];
// Il momento del giorno: notte, alba, giorno, tramonto (u = ore dall'alba, v = ore dal tramonto).
export function phaseAt(h, month) {
  const rise = SUNRISE[month - 1], set = SUNSET[month - 1];
  const u = h - rise, v = h - set;
  const kind = u < -0.9 || v > 1.1 ? 'night' : u < 1.3 ? 'dawn' : v < -1.1 ? 'day' : 'dusk';
  return { kind, u, v, rise, set, sun: u > 0.15 && v < -0.15 };
}

// ---------- il tempo finto ----------
// Copioni di una giornata: 8 fasce di 3 ore (0-3, 3-6, … 21-24). c sereno, p poco nuvoloso, n coperto, f nebbia,
// r pioggia, s temporale, w neve. [copione, peso, gradi in più o in meno per tutto il giorno]
export const SLOT_H = 3;
export const SCRIPTS = {
  winter: [['cccccccc', 24, 0], ['ppcccppn', 14, 0], ['nnnnnnnn', 16, -1], ['fffffpcc', 14, -1], ['nnrrrnnn', 10, 0],
    ['nnwwwnnc', 12, -5], ['wwnnppcw', 6, -5], ['ccnnwwww', 4, -4]],
  spring: [['cccccccc', 26, 1], ['ppcccppp', 16, 0], ['nnnrrpcc', 14, -1], ['ccccrccc', 12, 0], ['rrrnnnpp', 10, -1],
    ['nnnnnnnn', 10, -1], ['ffpccccc', 6, 0], ['cccccsnc', 6, 1]],
  summer: [['cccccccc', 44, 0], ['cccccccc', 14, 3], ['ccccscpc', 14, 0], ['cccccspc', 10, 0], ['ppcccppp', 10, -1],
    ['nnrrnppc', 4, -2], ['sscccccc', 4, 0]],
  autumn: [['cccccccc', 18, 0], ['ppcccppn', 14, 0], ['fffppccc', 12, -1], ['nnnnnnnn', 14, -1], ['nnrrrrnn', 14, -1],
    ['rrnnpccc', 10, 0], ['ccccrrpc', 10, 0], ['nnnsrnnn', 4, 0], ['ffffnnnn', 4, -1]],
};
const LETTER = { c: ['clear', 0], p: ['cloudy', 2], n: ['cloudy', 3], f: ['fog', 45], r: ['rain', 61], s: ['storm', 95], w: ['snow', 71] };
// Medie del mese (gradi), da gennaio a dicembre: un clima mite, da città italiana.
export const MEAN = [6, 7, 10, 14, 18, 23, 26, 26, 22, 17, 11, 7];
const AMP = { clear: 5, cloudy: 3, fog: 2, rain: 2, storm: 3, snow: 1.5 };
const WET_TEMP = { rain: -2, storm: -3, fog: -1 };

const saltOf = (s) => (s ? nestSalt(s) : 0);
function scriptOf(salt, key, season) {
  const list = SCRIPTS[season];
  const total = list.reduce((n, x) => n + x[1], 0);
  let r = hashStr(`${salt}|${key}|meteo`) % total;
  for (const x of list) { if ((r -= x[1]) < 0) return x; }
  return list[0];
}
// Il tempo finto di un momento: { kind, code, temp, at (inizio della fascia), fake: true }.
export function fakeAt(s, t) {
  const tz = s && s.tz, salt = saltOf(s);
  const key = S.dateKey(t, tz), month = +key.slice(5, 7), h = S.hourOf(t, tz);
  const season = seasonOfMonth(month);
  const [pat, , dt] = scriptOf(salt, key, season);
  const slot = Math.min(7, Math.floor(h / SLOT_H));
  const [kind, code] = LETTER[pat[slot]] || LETTER.c;
  const r = hashStr(`${salt}|${key}|temp`);
  let temp = MEAN[month - 1] + dt + ((r % 7) - 3) + AMP[kind] * Math.cos(2 * Math.PI * (h - 15) / 24) + (WET_TEMP[kind] || 0);
  if (kind === 'snow') temp = Math.min(temp, 1 - ((r >> 4) % 3));
  const at = t - Math.round((h - slot * SLOT_H) * 60) * MIN - (t % MIN);
  return { kind, code, temp: Math.round(temp), at, fake: true, slot, day: key };
}
// Il tempo che si vede adesso: il vero se c'è, il finto se non avete scelto una città, niente se la città c'è ma
// il meteo non è ancora arrivato (o è troppo vecchio).
export function weatherAt(s, t) {
  if (!s) return null;
  const w = S.currentWeather(s, t);
  if (w) return { kind: w.kind, code: Number.isFinite(w.code) ? w.code : null, temp: Number.isFinite(w.temp) ? w.temp : null, at: w.at, fake: false };
  if (s.place) return null;
  return fakeAt(s, t);
}

// ---------- la memoria del tempo vero (s.seasons) ----------
const EP_GAP = 2 * HOUR;         // una pausa più corta di così fa parte dello stesso episodio
const STALE = 45 * MIN;          // senza campioni nuovi, la pioggia "finisce" poco dopo l'ultimo visto
// Un episodio dopo un campione (senza toccare quello di prima).
function stepEp(ep, on, at, base) {
  ep = obj(ep);
  if (on) {
    if (ep && at >= ep.from && (ep.on || at - ep.to <= EP_GAP)) return { ...ep, on: true, to: at };
    return { from: at, to: at, on: true, base: r2(base || 0) };
  }
  if (ep && ep.on) return { ...ep, on: false, to: Math.max(ep.to, at) };
  return ep || null;
}
// La memoria dopo un campione del meteo vero (pura: ritorna un oggetto nuovo, o quello di prima se il campione è già visto).
export function withSample(mem, w) {
  const m = obj(mem) || {};
  if (!w || !Number.isFinite(w.at) || m.seen === w.at) return m;
  const snowOn = w.kind === 'snow';
  const left = snowOn && m.snow && !m.snow.on ? snowLevel(m.snow, w.at, false) : 0;
  return { ...m, seen: w.at, rain: stepEp(m.rain, w.kind === 'rain' || w.kind === 'storm', w.at, 0), snow: stepEp(m.snow, snowOn, w.at, left) };
}
// Un campione nuovo si ricorda in s.seasons (una volta sola per campione). Ritorna true se era nuovo.
export function record(s, w) {
  if (!s || !w || !Number.isFinite(w.at) || (s.seasons && s.seasons.seen === w.at)) return false;
  s.seasons = withSample(s.seasons, w);
  return true;
}
function tick(s) { record(s, s.weather); }

// Gli episodi di pioggia e neve del tempo finto: si guarda indietro fascia per fascia (al massimo un giorno e mezzo).
function fakeEpisodes(s, t, kinds, back) {
  const out = [];
  let cur = null;
  for (let k = 0; k <= back; k++) {
    const f = fakeAt(s, t - k * SLOT_H * HOUR);
    const on = kinds.includes(f.kind);
    if (on) {
      if (cur) cur.from = f.at; // la fascia prima di quella già vista: stesso episodio
      else { cur = { from: f.at, to: f.at + SLOT_H * HOUR, on: k === 0, base: 0 }; out.push(cur); }
    } else cur = null;
    if (out.length >= 2 && !on) break;
  }
  // l'episodio in corso finisce "adesso"; quelli passati alla fine della loro ultima fascia
  for (const ep of out) if (ep.on) ep.to = t;
  return out;
}
function historyOf(s, t, w) {
  if (w && w.fake) return { rain: fakeEpisodes(s, t, ['rain', 'storm'], 4), snow: fakeEpisodes(s, t, ['snow'], 13) };
  // il campione arrivato da poco conta anche se il tick non l'ha ancora scritto (stesso risultato prima e dopo)
  const m = withSample(s && s.seasons, s && s.weather);
  return { rain: m.rain ? [m.rain] : [], snow: m.snow ? [m.snow] : [] };
}
const endOf = (ep, t, now) => (now ? t : ep.on ? Math.min(t, ep.to + STALE) : ep.to);

// Pozzanghere (0..1): si formano subito, crescono con la pioggia, poi si asciugano in qualche ora (d'estate prima).
export const DRY = { summer: 3 * HOUR, spring: 5 * HOUR, autumn: 6 * HOUR, winter: 8 * HOUR };
function puddleLevel(ep, t, raining, season) {
  const grow = (a, b) => clamp01(0.35 + (b - a) / (2 * HOUR) * 0.65);
  if (!ep) return raining ? 0.35 : 0;
  const end = endOf(ep, t, raining);
  if (t <= end) return r2(grow(ep.from, t));
  return r2(grow(ep.from, end) * clamp01(1 - (t - end) / DRY[season]));
}
// Neve per terra (0..1): una spolverata subito, piena dopo 4 ore; resta per la notte e il giorno dopo si scioglie piano.
export const SNOW = { full: 4 * HOUR, hold: 8 * HOUR, melt: 30 * HOUR };
export function snowLevel(ep, t, snowing) {
  if (!ep) return snowing ? 0.2 : 0;
  const end = endOf(ep, t, snowing);
  const peak = clamp01(Math.max(0.2, (ep.base || 0) + (Math.min(t, end) - ep.from) / SNOW.full));
  if (t <= end) return r2(peak);
  return r2(peak * clamp01(1 - (t - end - SNOW.hold) / SNOW.melt));
}
// Arcobaleno (0..1): se dopo la pioggia torna il sole di giorno, per un'ora e poco più.
export const RAINBOW = { full: 50 * MIN, gone: 80 * MIN };
function rainbowLevel(ep, t) {
  if (!ep || ep.on) return 0;
  const d = t - ep.to;
  if (d < 0 || d >= RAINBOW.gone) return 0;
  return r2(d < RAINBOW.full ? 1 : 1 - (d - RAINBOW.full) / (RAINBOW.gone - RAINBOW.full));
}
// Brina agli angoli del vetro: col freddo, soprattutto d'inverno, di notte e al mattino.
function frostLevel(temp, season, phase) {
  let f;
  if (temp === null) f = season === 'winter' ? 0.5 : 0;
  else if (season === 'winter') f = temp <= -1 ? 0.95 : temp <= 2 ? 0.7 : temp <= 6 ? 0.4 : 0;
  else f = temp <= 0 ? 0.6 : temp <= 2 ? 0.35 : 0;
  if (phase === 'day') f *= 0.65;
  return r2(f);
}
// Vento: d'autunno le foglie volano (alcuni giorni di più); col temporale sempre.
function windLevel(salt, key, season, wk) {
  if (wk === 'storm') return 1;
  const r = hashStr(`${salt}|${key}|vento`) % 100;
  let w = season === 'autumn' ? (r < 45 ? 0.8 : 0.4) : r < 15 ? 0.55 : 0.15;
  if (wk === 'rain' || wk === 'snow') w = Math.max(w, 0.45);
  return w;
}

// Tutto quello che serve per disegnare stanza, cortile e cucciolo in un momento (stessa cosa sui due telefoni).
export function envOf(s, t) {
  const tz = s ? s.tz : undefined;
  const key = S.dateKey(t, tz), month = +key.slice(5, 7), h = S.hourOf(t, tz);
  const season = seasonOfMonth(month);
  const ph = phaseAt(h, month);
  const w = weatherAt(s, t);
  const wk = w ? w.kind : null;
  const temp = w && Number.isFinite(w.temp) ? w.temp : null;
  const raining = wk === 'rain' || wk === 'storm', snowing = wk === 'snow';
  const hist = historyOf(s, t, w);
  const puddles = Math.max(0, ...hist.rain.map((ep, i) => puddleLevel(ep, t, raining && i === 0, season)), raining ? 0.35 : 0);
  const snow = Math.max(0, ...hist.snow.map((ep, i) => snowLevel(ep, t, snowing && i === 0)), snowing ? 0.2 : 0);
  const sunny = wk === 'clear' || (wk === 'cloudy' && w.code !== null && w.code <= 2);
  const rainbow = !raining && !snowing && sunny && ph.sun && hist.rain[0] ? rainbowLevel(hist.rain[0], t) : 0;
  return {
    t, tz, h, month, season, phase: ph.kind, sun: ph.sun, wk, code: w ? w.code : null, temp, fake: !!(w && w.fake),
    puddles: r2(puddles), ice: puddles > 0 && temp !== null && temp <= 0, snow: r2(snow), snowing, rainbow,
    frost: frostLevel(temp, season, ph.kind), wind: windLevel(saltOf(s), key, season, wk), day: key,
  };
}

// ---------- lo strato "meteo" del cucciolo ----------
// o: { outside, asleep, wearing: { testa, collo, viso } (l'armadio), party, species }
// Ritorna { coat, boots, umbrella, beanie, scarf, straw, shades } (solo le chiavi vere) o null.
export const COLD = 8, HOT = 26;
export function gearFor(env, o = {}) {
  if (!env || !o.outside) return null;
  const g = {};
  const wet = env.wk === 'rain' || env.wk === 'storm';
  const cold = env.temp !== null ? env.temp < COLD : env.season === 'winter';
  const hot = env.temp !== null && env.temp >= HOT && env.wk === 'clear' && env.sun;
  const w = o.wearing || {};
  const headFree = !w.testa && !o.party, neckFree = !w.collo, faceFree = !w.viso;
  if (wet) { g.coat = true; g.boots = true; if (!o.asleep) g.umbrella = true; } // l'impermeabile resta anche con
  if (env.puddles >= 0.3 || env.snow >= 0.3) g.boots = true;                     // la sciarpa dell'armadio: ci va sopra
  if (cold || env.snowing) { if (headFree) g.beanie = true; if (neckFree) g.scarf = true; }
  if (hot && !wet && !o.asleep) {
    // un giorno il cappello di paglia, un giorno gli occhiali (sempre lo stesso per tutto il giorno);
    // se l'armadio ha già quel posto, l'altro
    const straw = hashStr(`${env.day || ''}|${o.species || ''}|sole`) % 2 === 1;
    if (straw && headFree) g.straw = true;
    else if (faceFree) g.shades = true;
    else if (headFree) g.straw = true;
  }
  return Object.keys(g).length ? g : null;
}
export const gearKey = (g) => (g ? Object.keys(g).sort().join(',') : '');

// ---------- l'invito a scegliere la città ----------
// Lo mostra js/ui/seasons.js una volta sola su ogni telefono, quando è tutto tranquillo (niente stato in più).
export const INVITE = 'Il tempo alla finestra ora è inventato. Scrivete la vostra città nel Diario, in Opzioni: piove quando piove davvero.';
export function inviteDue(s, t) {
  return !!(s && !s.place && s.phase === 'pet' && s.pet && !s.pet.away && !s.pet.asleep && t - (s.pet.bornAt || t) >= 3 * HOUR);
}

export default {
  id: 'seasons',
  actions: {},
  quiet: [],
  tick,
};
