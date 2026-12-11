// Modulo "wheel": la ruota della fortuna. Regole pure (server e telefoni): niente Math.random, niente Date.now.
//
// Un giro al giorno a testa (il giorno della coppia, S.dateKey(t, s.tz): si riparte a mezzanotte). Lo spicchio lo
// decide un numero che dipende dal giorno, da chi gira e dal nido (come "dolcetto o scherzetto" nelle feste): il server
// lo calcola e i due telefoni vedono lo stesso. Gli spicchi sono grandi quanto la loro probabilità: quello che si vede
// sulla ruota è quello che c'è. "Ancora un giro!" dà un secondo giro quel giorno (sul secondo giro quello spicchio non
// c'è, quindi al massimo due giri al giorno). Niente soldi veri: solo zampette, un abbraccio e un biscotto.
//
// Stato: s.wheel = { day: { pid: 'AAAA-MM-GG' }, extra: { pid: 'AAAA-MM-GG' }, last: { pid: { day, k, i, at } }, n: { pid } }
//   day = l'ultimo giorno in cui ha girato; extra = il giorno in cui ha ancora un giro in più;
//   last = l'ultimo giro (k = 0 il primo del giorno, 1 quello in più; i = lo spicchio, indice di PRIZES); n = i giri in tutto.
//
// Zampette (BALANCE.md): in media ≈ 5,4 a giro, cioè ≈ 11 al giorno per una coppia che gira tutti e due.
import * as S from '../sim.js';
import { hashStr } from './duo.js';
import { nestSalt } from './shop.js';

// In ordine intorno alla ruota (da mezzogiorno, in senso orario). w = peso su 100 = grandezza dello spicchio.
export const PRIZES = [
  { id: 'z3', kind: 'coins', n: 3, w: 28, label: '3 zampette' },
  { id: 'z15', kind: 'coins', n: 15, w: 7, label: '15 zampette' },
  { id: 'z5', kind: 'coins', n: 5, w: 24, label: '5 zampette' },
  { id: 'ancora', kind: 'again', w: 3, label: 'Ancora un giro!' },
  { id: 'z8', kind: 'coins', n: 8, w: 14, label: '8 zampette' },
  { id: 'z50', kind: 'coins', n: 50, w: 2, label: '50 zampette' },
  { id: 'abbraccio', kind: 'hug', w: 12, label: 'Un abbraccio' },
  { id: 'biscotto', kind: 'food', food: 'biscotto', w: 10, label: 'Un biscotto' },
];
export const TOTAL = PRIZES.reduce((a, p) => a + p.w, 0);
export const HUG_MOOD = 10;

const no = (say) => S.res(false, say, 'neutral');
const has = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && has(s.players, pid);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';

export const wheelOf = (s) => (s && s.wheel) || { day: {}, extra: {}, last: {}, n: {} };
function ensure(s) {
  if (!s.wheel || typeof s.wheel !== 'object') s.wheel = {};
  for (const k of ['day', 'extra', 'last', 'n']) if (!s.wheel[k] || typeof s.wheel[k] !== 'object') s.wheel[k] = {};
  return s.wheel;
}
const own = (o, k) => (has(o, k) ? o[k] : undefined);

// Lo spicchio di un giro: k = 0 il primo del giorno, 1 quello in più (senza "Ancora un giro!"). Ritorna l'indice in PRIZES.
export function pick(s, day, pid, k = 0) {
  const list = k ? PRIZES.filter(p => p.kind !== 'again') : PRIZES;
  const tot = list.reduce((a, p) => a + p.w, 0);
  let x = hashStr(`${day}|${pid}|${nestSalt(s)}|ruota|${k}`) % tot;
  for (const p of list) { if (x < p.w) return PRIZES.indexOf(p); x -= p.w; }
  return 0;
}

// Per l'interfaccia e per l'azione: si può girare adesso?
// { day, can, k, extra, last }: last = il giro di oggi (o null); k = quale giro sarebbe (0 o 1).
export function stateFor(s, t, pid) {
  const W = wheelOf(s), day = S.dateKey(t, s.tz);
  const spun = own(W.day, pid) === day, extra = own(W.extra, pid) === day;
  const l = own(W.last, pid);
  return { day, can: !spun || extra, k: spun ? 1 : 0, extra, spun, last: l && l.day === day ? l : null };
}

// L'ultimo giro di oggi di un altro giocatore (per "Oggi Bea ha vinto…"), o null.
export const todayOf = (s, t, pid) => stateFor(s, t, pid).last;

function spin(s, t, args, by) {
  if (!isPlayer(s, by)) return no('');
  const bad = S.petReady(s);
  if (bad) return bad;
  const v = stateFor(s, t, by);
  if (!v.can) return no('Oggi hai già girato la ruota: torna domani!');
  const W = ensure(s);
  const k = v.k, i = pick(s, v.day, by, k), p = PRIZES[i];
  W.day[by] = v.day;
  if (k) delete W.extra[by];
  W.last[by] = { day: v.day, k, i, at: t };
  W.n[by] = (W.n[by] || 0) + 1;
  let coins = 0, say, anim = 'happy';
  if (p.kind === 'coins') {
    coins = S.earn(s, p.n);
    say = p.n >= 50 ? 'Cinquanta zampette! Che fortuna!' : `${p.n} zampette!`;
    if (p.n >= 15) anim = 'love';
  } else if (p.kind === 'hug') {
    S.care(s, t, by, 2);
    s.pet.mood = S.clamp(s.pet.mood + HUG_MOOD);
    say = 'Un abbraccio! Che bello.';
    anim = 'love';
  } else if (p.kind === 'food') {
    s.pantry = s.pantry && typeof s.pantry === 'object' ? s.pantry : {};
    s.pantry[p.food] = (s.pantry[p.food] || 0) + 1;
    say = 'Un biscotto! L\'ho messo in dispensa.';
  } else {
    W.extra[by] = v.day;
    say = 'Ancora un giro! Gira di nuovo.';
    anim = 'love';
  }
  S.log(s, t, `${who(s, by)} ha girato la ruota della fortuna: ${p.label.toLowerCase().replace(/!$/, '')}.`, 'ruota', by);
  S.firstTime(s, 'ruota', t, 'Il primo giro della ruota della fortuna');
  // won e non coins: il telefono fa volare le zampette solo a ruota ferma (js/ui/wheel.js), non appena arriva la risposta
  return S.res(true, say, anim, { i, prize: p.id, label: p.label, won: coins, again: p.kind === 'again', k });
}

export default {
  id: 'wheel',
  actions: { spin },
  quiet: [],
};
