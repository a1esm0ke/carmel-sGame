// Modulo "rare": le visite leggendarie in casa. Regole pure (server e telefoni).
// Una volta ogni tanto ("una volta ogni morte di papa"), di notte, passa a trovarlo qualcuno di speciale:
// la Volpe argentata o una Cometina. Resta un'ora: si vede nella stanza, si può fotografare, finisce nell'album.
// Si tira a sorte una volta per notte, alle 23 (ora della coppia), solo se il cucciolo è a casa.
// Se eravate qui tutti e due da poco (le "scintille" delle ultime 3 ore) la probabilità è più alta.
// Stato in s.rare (creato pigramente): { visitor: { kind, from, until } | null, seen: { kind: { count, firstAt, lastAt } }, rolled }.
import * as S from '../sim.js';
import * as R from '../rarity.js';
import { hashStr } from './duo.js';

export const VISITORS = {
  volpe: { id: 'volpe', name: 'Volpe argentata', un: 'una volpe argentata', la: 'la volpe argentata', rarity: R.LEGENDARY,
    line: 'Una volpe argentata è entrata in punta di zampe e si è accucciata accanto a lui.' },
  cometa: { id: 'cometa', name: 'Cometina', un: 'una piccola cometa', la: 'la cometina', rarity: R.LEGENDARY,
    line: 'Una cometina minuscola si è fermata alla finestra, e per un po\' la stanza era tutta d\'oro.' },
};
export const ODDS = { night: 1 / 200, together: 1 / 60 };
export const STAY = S.HOUR;
export const ROLL_HOUR = 23;

export function rareState(s) {
  if (!s.rare || typeof s.rare !== 'object') s.rare = { visitor: null, seen: {}, rolled: null };
  s.rare.seen = s.rare.seen || {};
  return s.rare;
}
// Chi c'è adesso (senza toccare lo stato).
export function visitorNow(s, t) {
  const v = s && s.rare && s.rare.visitor;
  return v && VISITORS[v.kind] && t >= v.from && t < v.until ? v : null;
}
// La probabilità di stanotte.
export function chanceAt(s, t) {
  return s.togetherAt && t - s.togetherAt <= 3 * S.HOUR ? ODDS.together : ODDS.night;
}

// Il dado della notte: deciso dalla data e dal nido (non consuma S.rnd, così non sposta le altre sorprese).
export function nightDice(s, day) {
  const ids = Object.keys(s.players || {}).sort().join(':');
  const born = Math.min(...Object.values(s.players || {}).map(p => p.joinedAt || 0), Infinity);
  const h = hashStr(`${day}|${ids}|${Number.isFinite(born) ? born : 0}|visita`);
  return [(h % 100000) / 100000, (Math.floor(h / 100000) % 2)];
}

// Prova (una volta per notte). Ritorna la visita iniziata o null.
export function rollVisit(s, t) {
  const st = rareState(s), day = S.dateKey(t, s.tz);
  if (st.rolled === day) return null;
  st.rolled = day;
  const [x, k] = nightDice(s, day);
  if (x >= chanceAt(s, t)) return null;
  const kind = k ? 'volpe' : 'cometa';
  return startVisit(s, t, kind);
}
export function startVisit(s, t, kind) {
  const st = rareState(s), v = VISITORS[kind];
  st.visitor = { kind, from: t, until: t + STAY };
  const seen = st.seen[kind] = st.seen[kind] || { count: 0, firstAt: t, lastAt: t };
  seen.count++; seen.lastAt = t;
  const name = (s.pet && s.pet.name) || 'il cucciolo';
  if (s.pet && !s.pet.away) s.pet.mood = S.clamp(s.pet.mood + 15);
  S.log(s, t, `${v.line} ${name} non ci credeva.`, 'rare');
  S.firstTime(s, `visita.${kind}`, t, `Una visita leggendaria: ${v.name}`);
  return st.visitor;
}

function tick(s, t, h) {
  const st = s.rare;
  if (st && st.visitor && t >= st.visitor.until) st.visitor = null;
  const prev = S.hourOf(t - h * S.HOUR, s.tz), now = S.hourOf(t, s.tz);
  if (!(prev < ROLL_HOUR && now >= ROLL_HOUR)) return;
  rollVisit(s, t);
}

function onVisit(s, t) {
  const v = visitorNow(s, t);
  if (!v) return null;
  return `Stanotte c'è un ospite leggendario: ${VISITORS[v.kind].un}! Fategli una foto prima che se ne vada.`;
}

export default {
  id: 'rare',
  actions: {},
  quiet: [],
  tick,
  onVisit,
};
