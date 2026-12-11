// Modulo "burraco" (tappa 30): voi due e il cucciolo, in tre (o tu contro lui). Regole pure (server e telefoni): niente
// Date.now, niente Math.random (il mazzo si mescola e il cucciolo decide con S.rnd(s), sul server). L'interfaccia è in
// js/ui/burraco.js, le carte disegnate in js/ui/deck.js.
//
// LE REGOLE (burraco italiano classico): 108 carte (due mazzi francesi + 4 jolly). Al tuo turno peschi una carta dal tallone
// OPPURE prendi tutti gli scarti; cali combinazioni (tris: 3+ carte dello stesso valore; scale: 3+ carte di fila dello stesso
// seme, l'asso sotto il 2 o sopra il re) o attacchi carte alle tue; poi scarti una carta e il turno passa. Jolly e pinelle
// (i 2) fanno da matta, al massimo una per combinazione; un 2 al suo posto in una scala del suo seme non è una matta.
// Burraco = combinazione di 7+ carte: pulito (senza matta) 200, sporco 100. Finite le carte in mano prendi il tuo pozzetto
// (al volo, se le hai calate tutte: continui a giocare; dopo lo scarto: lo giochi al turno dopo). Per chiudere servono il
// pozzetto preso, almeno un burraco e uno scarto finale (+100). Con il pozzetto preso e senza burraco devi tenere almeno due
// carte. Valori: jolly 30, pinella 20, asso 15, dal K all'8 10, dal 7 al 3 5. A fine mano le carte in mano contano in negativo
// e chi non ha preso il pozzetto perde 100. Non si scarta la sola carta appena presa dagli scarti (salvo sia l'ultima).
// Se il tallone finisce, la mano si chiude alla fine di quel turno (senza il premio di chiusura).
//
// IN TRE (la variante di Nido): ognuno per sé, 11 carte a testa e un pozzetto da 11 a testa; si siede chi invita, poi lui,
// poi l'altro (così ognuno riceve gli scarti di uno e li dà a un altro); chi comincia cambia a ogni partita. In due: tu contro
// lui, con le stesse regole. Una mano per partita, con il punteggio della mano e i record di coppia.
//
// IL CUCCIOLO GIOCA PIÙ FORTE CRESCENDO (l'età da js/features/life.js, fissata all'inizio della partita, vedi CPU):
// da neonato è goffo (mosse lecite quasi a caso), da cucciolo cala tutto quello che può, da adolescente tiene coppie e
// quasi-scale ed evita di dare carte utili a chi viene dopo, da adulto ricorda chi ha preso cosa, prende gli scarti quando
// conviene, tiene le matte per i burraco e chiude quando è avanti. I suoi turni li gioca il server dentro l'azione che gli
// passa il turno; g.log tiene i passi numerati e l'interfaccia li anima con calma.
//
// STATO (pigro, robusto ai salvataggi vecchi o rovinati):
//   s.burraco = { v: 1, seq, g: null | partita, best: { coppia: null | { v, at }, mano: null | { v, pid, at } },
//     wins: { posto: n }, played: { tre, due }, day: { key, paws: { pid: n }, games }, last: null | esito }
//   partita = { id, mode: 'tre'|'due', status: 'invito'|'gioco'|'fine', why, host, guest, at, startAt, lastAt, endedAt,
//     order: [posto] ('pet' = lui), turn (indice), phase: 'pesca'|'gioca', lvl (forza di lui, 0..3), mv (contro i doppi invii),
//     hands: { posto: [carta] }, pots: { posto: [carta] | null }, melds: { posto: [comb] }, stock: [carta], pile: [carta],
//     took: { posto: [carte prese dagli scarti, ancora in mano] }, disc: { posto: [ultimi scarti] }, pick, closer,
//     n (numero dell'ultimo passo), log: [passo], pinged: { pid: t }, result }
//   comb = { k: 's' (tris) | 'r' (scala), r (valore del tris), su, lo (seme e prima posizione della scala, 1..14), c: [carta], w (matte) }
//   carta = 0..103 i due mazzi: valore (c % 13) + 1 (1 = asso), seme floor(c / 13) % 4; 104..107 i jolly.
//   passo = { n, s: posto, k: 'draw'|'meld'|'add'|'pot'|'disc'|'end', f: 'stock'|'pile', c, i, why }
//
// AZIONI (prefisso burraco.; niente esperienza a raffica: noXp; draw, meld e attach sono quiet):
//   invite { mode: 'tre'|'due' } → { id, mode, guest? }   in due si comincia subito; in tre parte l'invito (push all'altro)
//   join { id }                 → si comincia                leave { id } → no all'invito, o la partita si chiude per tutti
//   draw { id, mv, from: 'stock'|'pile' }   meld { id, mv, cards }   attach { id, mv, cards, to }   discard { id, mv, card }
//   Lo scarto che chiude la mano ha ended: true e l'esito; push "tocca a te" a chi ha l'app chiusa (al massimo ogni 15 minuti).
import * as S from '../sim.js';
import { gain, stageKey } from './life.js';

const { MIN, DAY } = S;
export const PET = 'pet';

export const RULES = {
  hand: 11, pot: 11,
  inviteTtl: 5 * MIN,     // l'invito in tre aspetta 5 minuti
  idleTtl: 3 * DAY,       // una partita ferma da 3 giorni si chiude da sola (senza premi)
  paws: 4, winPaws: 6,    // zampette a fine mano: a testa, e a chi vince la mano
  dayPaws: 8,             // al massimo 8 al giorno a testa (BALANCE.md, "Le carte")
  careGames: 3,           // le prime 3 partite del giorno fanno bene a lui (umore, legame, esperienza)
  xp: 8,
  pingGap: 15 * MIN,      // "tocca a te" con l'app chiusa: al massimo una volta ogni 15 minuti
  maxTurns: 90,           // rete di sicurezza: dopo 90 turni (prendendo sempre gli scarti il tallone non finirebbe) si contano i punti
  logKeep: 40,
};
export const BONUS = { clean: 200, dirty: 100, close: 100, noPot: -100 };
export const MODES = {
  tre: { id: 'tre', label: 'In tre', desc: 'Voi due e lui: ognuno per sé, 11 carte e un pozzetto a testa.' },
  due: { id: 'due', label: 'Tu contro lui', desc: 'Una mano a due: tu e lui, 11 carte e un pozzetto a testa.' },
};

// ---------- le carte ----------
export const CARDS = 108;
export const isJoker = (c) => c >= 104;
export const rankOf = (c) => (c >= 104 ? 0 : (c % 13) + 1);
export const suitOf = (c) => (c >= 104 ? -1 : Math.floor(c / 13) % 4);
export const isWild = (c) => c >= 104 || c % 13 === 1; // jolly o pinella (i 2)
export const validCard = (c) => Number.isInteger(c) && c >= 0 && c < CARDS;
export function pointsOf(c) {
  if (c >= 104) return 30;
  const r = rankOf(c);
  if (r === 2) return 20;
  if (r === 1) return 15;
  return r >= 8 ? 10 : 5;
}
export const SUITS = ['cuori', 'quadri', 'fiori', 'picche'];
export const SUIT_SYM = ['♥', '♦', '♣', '♠'];
export const RANK_SYM = ['★', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RN = ['', 'asso', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'fante', 'donna', 're'];
const ART = ['', 'l\'', 'il ', 'il ', 'il ', 'il ', 'il ', 'il ', 'l\'', 'il ', 'il ', 'il ', 'la ', 'il '];
export function cardName(c, article = true) {
  if (isJoker(c)) return article ? 'il jolly' : 'jolly';
  const r = rankOf(c);
  return `${article ? ART[r] : ''}${RN[r]} di ${SUITS[suitOf(c)]}`;
}
export const shortName = (c) => (isJoker(c) ? 'Jolly' : `${RANK_SYM[rankOf(c)]}${SUIT_SYM[suitOf(c)]}`);
// La carta è naturale a quella posizione della scala del seme su (posizioni 1..14, l'asso vale 1 o 14)?
const naturalAt = (c, su, p) => !isJoker(c) && suitOf(c) === su && (rankOf(c) === p || (p === 14 && rankOf(c) === 1));

// ---------- le combinazioni ----------
// Un tris: 3+ carte dello stesso valore (non i 2, che sono matte), al massimo una matta.
export function asSet(cards) {
  if (!Array.isArray(cards) || cards.length < 3) return null;
  const nat = cards.filter(c => !isWild(c)), wild = cards.filter(isWild);
  if (wild.length > 1 || nat.length < 2) return null;
  const r = rankOf(nat[0]);
  if (!nat.every(c => rankOf(c) === r)) return null;
  const c = nat.slice().sort((x, y) => suitOf(x) - suitOf(y) || x - y).concat(wild);
  return { k: 's', r, c, w: wild.length };
}
// Una scala: 3+ carte di fila dello stesso seme, al massimo una matta. low: la matta che non riempie un buco va sotto
// (se c'è posto); altrimenti va sopra. Se ci sono più modi, vince quello senza matta (un 2 del seme al suo posto).
export function asRun(cards, low = false) {
  if (!Array.isArray(cards) || cards.length < 3 || cards.length > 14) return null;
  const jok = cards.filter(isJoker);
  const twos = cards.filter(c => !isJoker(c) && rankOf(c) === 2);
  const rest = cards.filter(c => !isJoker(c) && rankOf(c) !== 2);
  if (!rest.length) return null;
  const su = suitOf(rest[0]);
  if (!rest.every(c => suitOf(c) === su)) return null;
  const aces = rest.filter(c => rankOf(c) === 1);
  if (aces.length > 2) return null;
  const aceOpts = aces.length === 0 ? [[]] : aces.length === 1 ? [[1], [14]] : [[1, 14]];
  const natTwo = twos.find(c => suitOf(c) === su);
  let best = null;
  for (const nt of natTwo === undefined ? [null] : [natTwo, null]) {
    const wilds = jok.concat(twos.filter(c => c !== nt));
    if (wilds.length > 1) continue;
    for (const ap of aceOpts) {
      const pos = new Map();
      let ok = true, ai = 0;
      for (const c of rest) {
        const p = rankOf(c) === 1 ? ap[ai++] : rankOf(c);
        if (pos.has(p)) { ok = false; break; }
        pos.set(p, c);
      }
      if (!ok) continue;
      if (nt !== null) { if (pos.has(2)) continue; pos.set(2, nt); }
      const ps = [...pos.keys()].sort((a, b) => a - b);
      let lo = ps[0], hi = ps[ps.length - 1];
      const gaps = hi - lo + 1 - ps.length;
      if (gaps > wilds.length) continue;
      if (gaps === 1) {
        for (let p = lo; p <= hi; p++) if (!pos.has(p)) pos.set(p, wilds[0]);
      } else if (wilds.length === 1) {
        const canHi = hi < 14, canLo = lo > 1;
        if (!canHi && !canLo) continue;
        if ((low && canLo) || !canHi) { lo -= 1; pos.set(lo, wilds[0]); } else { hi += 1; pos.set(hi, wilds[0]); }
      }
      const c = [];
      for (let p = lo; p <= hi; p++) c.push(pos.get(p));
      const m = { k: 'r', su, lo, c, w: wilds.length };
      if (!best || m.w < best.w) best = m;
      if (best.w === 0) return best;
    }
  }
  return best;
}
export const meldOf = (cards) => asSet(cards) || asRun(cards);
// La combinazione con le carte in più, o null. La matta resta nella combinazione (se serve si sposta in cima o in fondo).
export function attachTo(meld, cards) {
  if (!meld || !Array.isArray(meld.c) || !Array.isArray(cards) || !cards.length) return null;
  const all = meld.c.concat(cards);
  if (meld.k === 's') { const m = asSet(all); return m && m.r === meld.r ? m : null; }
  const low = meld.w === 1 && !naturalAt(meld.c[0], meld.su, meld.lo);
  const m = asRun(all, low);
  return m && m.su === meld.su ? m : null;
}
export const isBurraco = (m) => !!m && m.c.length >= 7;
export const meldPoints = (m) => m.c.reduce((a, c) => a + pointsOf(c), 0) + (isBurraco(m) ? (m.w ? BONUS.dirty : BONUS.clean) : 0);
// Il nome di una combinazione, per i fumetti e il diario ("un tris di 7", "una scala di cuori").
export function meldName(m) {
  if (!m) return '';
  const b = isBurraco(m) ? (m.w ? 'un burraco sporco' : 'un burraco pulito') : null;
  if (b) return b;
  if (m.k === 's') {
    const what = m.r === 1 ? 'assi' : m.r === 11 ? 'fanti' : m.r === 12 ? 'donne' : RN[m.r];
    return m.c.length === 3 ? `un tris di ${what}` : m.c.length === 4 ? `un poker di ${what}` : `un tris di ${what} da ${m.c.length} carte`;
  }
  return `una scala di ${SUITS[m.su]}`;
}

// ---------- aiuti ----------
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && pid !== PET && isObj(s.players) && has(s.players, pid);
const nameOf = (s, pid) => S.whoName(s, pid) || 'Qualcuno';
const petName = (s) => (s && s.pet && s.pet.name) || 'Il cucciolo';
export const seatName = (s, seat) => (seat === PET ? petName(s) : nameOf(s, seat));
const no = (say, extra) => S.res(false, say, 'neutral', extra);
export function playersOf(s) {
  const P = isObj(s && s.players) ? s.players : {};
  return Object.keys(P).sort((x, y) => ((P[x] && P[x].joinedAt) || 0) - ((P[y] && P[y].joinedAt) || 0) || (x < y ? -1 : x > y ? 1 : 0));
}
function shuffle(s, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(S.rnd(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- stato ----------
function validMeld(m) {
  return isObj(m) && (m.k === 's' || m.k === 'r') && Array.isArray(m.c) && m.c.length >= 3 && m.c.every(validCard);
}
function validGame(g) {
  if (!isObj(g) || !Number.isInteger(g.id) || !['invito', 'gioco', 'fine'].includes(g.status) || !['tre', 'due'].includes(g.mode)) return false;
  if (!Array.isArray(g.order) || !g.order.every(x => typeof x === 'string') || !g.order.includes(PET)) return false;
  if (!Number.isFinite(g.at) || !Number.isFinite(g.lastAt)) return false;
  if (!g.startAt) return g.status !== 'gioco';
  if (!isObj(g.hands) || !isObj(g.melds) || !isObj(g.pots) || !Array.isArray(g.stock) || !Array.isArray(g.pile)) return false;
  const seen = new Set();
  const add = (a) => { for (const c of a) { if (!validCard(c) || seen.has(c)) return false; seen.add(c); } return true; };
  if (!add(g.stock) || !add(g.pile)) return false;
  for (const seat of g.order) {
    if (!Array.isArray(g.hands[seat]) || !add(g.hands[seat])) return false;
    if (!Array.isArray(g.melds[seat]) || !g.melds[seat].every(validMeld)) return false;
    for (const m of g.melds[seat]) if (!add(m.c)) return false;
    if (g.pots[seat] !== null && !(Array.isArray(g.pots[seat]) && add(g.pots[seat]))) return false;
  }
  return seen.size === CARDS && Number.isInteger(g.turn) && g.turn >= 0 && g.turn < g.order.length && ['pesca', 'gioca'].includes(g.phase);
}
function ensure(s) {
  if (!isObj(s.burraco)) s.burraco = {};
  const X = s.burraco;
  X.v = 1;
  if (!(X.seq >= 0)) X.seq = 0;
  if (!isObj(X.best)) X.best = {};
  for (const k of ['coppia', 'mano']) if (!(isObj(X.best[k]) && Number.isFinite(X.best[k].v))) X.best[k] = null;
  if (!isObj(X.wins)) X.wins = {};
  if (!isObj(X.played)) X.played = {};
  for (const k of ['tre', 'due']) if (!(X.played[k] >= 0)) X.played[k] = 0;
  if (X.g !== null && !validGame(X.g)) X.g = null;
  if (X.last !== null && !isObj(X.last)) X.last = null;
  return X;
}
function dayOf(X, s, t) {
  const key = S.dateKey(t, s.tz);
  if (!isObj(X.day) || X.day.key !== key) X.day = { key, paws: {}, games: 0 };
  if (!isObj(X.day.paws)) X.day.paws = {};
  if (!(X.day.games >= 0)) X.day.games = 0;
  return X.day;
}

// ---------- sola lettura (per l'interfaccia) ----------
export function gameOf(s) {
  const g = s && isObj(s.burraco) ? s.burraco.g : null;
  return validGame(g) ? g : null;
}
export function bestOf(s) {
  const b = s && isObj(s.burraco) && isObj(s.burraco.best) ? s.burraco.best : {};
  return { coppia: isObj(b.coppia) ? b.coppia : null, mano: isObj(b.mano) ? b.mano : null };
}
export function playedOf(s) {
  const p = s && isObj(s.burraco) && isObj(s.burraco.played) ? s.burraco.played : {};
  return { tre: p.tre || 0, due: p.due || 0, all: (p.tre || 0) + (p.due || 0) };
}
export const winsOf = (s) => (s && isObj(s.burraco) && isObj(s.burraco.wins) ? s.burraco.wins : {});
export const lastOf = (s) => (s && isObj(s.burraco) && isObj(s.burraco.last) ? s.burraco.last : null);
export function pawsLeft(s, t, pid) {
  const X = s && isObj(s.burraco) ? s.burraco : null;
  const D = X && isObj(X.day) && X.day.key === S.dateKey(t, s.tz) ? X.day : null;
  return Math.max(0, RULES.dayPaws - (D && isObj(D.paws) ? +D.paws[pid] || 0 : 0));
}
// 'invito' | 'gioco' | 'fine' | 'scaduto' (scaduto: il server lo chiuderà alla prossima occasione)
export function statusOf(g, t) {
  if (!g) return 'nessuno';
  if (g.status === 'invito' && t - g.at > RULES.inviteTtl) return 'scaduto';
  if (g.status === 'gioco' && t - g.lastAt > RULES.idleTtl) return 'scaduto';
  return g.status;
}
export const isOpen = (g, t) => { const st = statusOf(g, t); return st === 'invito' || st === 'gioco'; };
export const expiresIn = (g, t) => (g && g.status === 'invito' ? Math.max(0, g.at + RULES.inviteTtl - t) : 0);
export function inviteFor(s, pid, t) {
  const g = gameOf(s);
  return g && g.mode === 'tre' && g.guest === pid && statusOf(g, t) === 'invito' ? g : null;
}
export const turnOf = (g) => (g && g.status === 'gioco' ? g.order[g.turn] : null);
export const isMyTurn = (g, pid) => !!g && g.status === 'gioco' && g.order[g.turn] === pid;
export const potTaken = (g, seat) => !!g && has(g.pots, seat) && g.pots[seat] === null;
export const hasBurraco = (g, seat) => !!g && Array.isArray(g.melds[seat]) && g.melds[seat].some(isBurraco);
export const humansOf = (g) => (g ? g.order.filter(x => x !== PET) : []);
// Chi gioca dopo quel posto.
export const nextSeat = (g, seat) => g.order[(g.order.indexOf(seat) + 1) % g.order.length];
// I punti di un posto: in tavola (live) e il conto di fine mano.
export function scoreOf(g, seat) {
  let melds = 0, bonus = 0, clean = 0, dirty = 0;
  for (const m of (g && g.melds[seat]) || []) {
    for (const c of m.c) melds += pointsOf(c);
    if (isBurraco(m)) { if (m.w) { bonus += BONUS.dirty; dirty++; } else { bonus += BONUS.clean; clean++; } }
  }
  const hand = ((g && g.hands[seat]) || []).reduce((a, c) => a + pointsOf(c), 0);
  const pot = g && g.pots[seat] !== null ? BONUS.noPot : 0;
  const close = g && g.closer === seat ? BONUS.close : 0;
  return { melds, bonus, table: melds + bonus, hand, pot, close, clean, dirty, total: melds + bonus - hand + pot + close };
}
// La forza del cucciolo, dall'età: 0 neonato, 1 cucciolo, 2 adolescente, 3 adulto.
export const LEVEL_OF = { neonato: 0, cucciolo: 1, adolescente: 2, adulto: 3 };
export const LEVEL_LABEL = ['da neonato', 'da cucciolo', 'da ragazzo', 'da grande'];
export function cpuLevel(s, t) {
  try { const k = stageKey(s, t); return k in LEVEL_OF ? LEVEL_OF[k] : 1; } catch { return 1; }
}

// ---------- le regole delle mosse (le stesse per voi e per lui; l'interfaccia le usa per accendere i pulsanti) ----------
function inHand(hand, cards) {
  if (!Array.isArray(cards) || !cards.length || cards.length > 30) return false;
  const set = new Set(cards);
  return set.size === cards.length && cards.every(c => validCard(c) && hand.includes(c));
}
// Con il pozzetto già preso: non si resta senza carte da scartare, e con una sola carta serve un burraco per chiudere.
function potRule(g, seat, left, burraco) {
  if (!potTaken(g, seat)) return null;
  if (left === 0) return 'Ti serve una carta da scartare per chiudere.';
  if (left === 1 && !burraco) return 'Per chiudere serve un burraco: tieni almeno due carte.';
  return null;
}
// → { meld } oppure { err }
export function checkMeld(g, seat, cards) {
  if (!g || g.status !== 'gioco' || g.order[g.turn] !== seat || g.phase !== 'gioca') return { err: 'Adesso non si cala.' };
  const hand = g.hands[seat];
  if (!inHand(hand, cards)) return { err: 'Quali carte?' };
  const meld = meldOf(cards);
  if (!meld) return { err: cards.length < 3 ? 'Servono almeno tre carte.' : 'Queste carte non fanno né un tris né una scala.' };
  const e = potRule(g, seat, hand.length - cards.length, hasBurraco(g, seat) || isBurraco(meld));
  return e ? { err: e } : { meld };
}
export function checkAttach(g, seat, cards, i) {
  if (!g || g.status !== 'gioco' || g.order[g.turn] !== seat || g.phase !== 'gioca') return { err: 'Adesso non si attacca.' };
  const hand = g.hands[seat], melds = g.melds[seat];
  if (!Number.isInteger(i) || i < 0 || i >= melds.length) return { err: 'A quale combinazione?' };
  if (!inHand(hand, cards)) return { err: 'Quali carte?' };
  const meld = attachTo(melds[i], cards);
  if (!meld) return { err: 'Qui queste carte non si attaccano.' };
  const e = potRule(g, seat, hand.length - cards.length, melds.some((m, k) => k !== i && isBurraco(m)) || isBurraco(meld));
  return e ? { err: e } : { meld };
}
export function checkDiscard(g, seat, card) {
  if (!g || g.status !== 'gioco' || g.order[g.turn] !== seat || g.phase !== 'gioca') return 'Adesso non si scarta.';
  const hand = g.hands[seat];
  if (!validCard(card) || !hand.includes(card)) return 'Quale carta?';
  if (g.pick === card && hand.length > 1) return 'Non puoi scartare la carta che hai appena preso dagli scarti.';
  if (hand.length === 1 && potTaken(g, seat) && !hasBurraco(g, seat)) return 'Per chiudere serve almeno un burraco.';
  return null;
}

// ---------- il motore ----------
function log(g, e) {
  g.n = (g.n || 0) + 1;
  g.log = (Array.isArray(g.log) ? g.log : []).concat({ n: g.n, ...e }).slice(-RULES.logKeep);
}
function takePot(g, seat, how) {
  const pot = g.pots[seat];
  if (!Array.isArray(pot)) return;
  g.hands[seat].push(...pot);
  g.pots[seat] = null;
  log(g, { s: seat, k: 'pot', how, c: pot.length });
}
function doDraw(g, seat, from) {
  if (from === 'pile') {
    if (!g.pile.length) return 'Gli scarti sono vuoti: pesca dal tallone.';
    const taken = g.pile.splice(0);
    g.hands[seat].push(...taken);
    g.took[seat] = (g.took[seat] || []).concat(taken);
    g.pick = taken.length === 1 ? taken[0] : null;
    log(g, { s: seat, k: 'draw', f: 'pile', c: taken });
  } else {
    if (!g.stock.length) return 'Il tallone è finito.';
    g.hands[seat].push(g.stock.pop());
    g.pick = null;
    log(g, { s: seat, k: 'draw', f: 'stock' });
  }
  g.phase = 'gioca';
  return null;
}
const forget = (g, seat, cards) => { if (g.took[seat]) g.took[seat] = g.took[seat].filter(c => !cards.includes(c)); };
function doMeld(g, seat, cards) {
  const r = checkMeld(g, seat, cards);
  if (r.err) return r.err;
  g.hands[seat] = g.hands[seat].filter(c => !cards.includes(c));
  g.melds[seat].push(r.meld);
  forget(g, seat, cards);
  log(g, { s: seat, k: 'meld', i: g.melds[seat].length - 1, c: cards.slice() });
  if (!g.hands[seat].length) takePot(g, seat, 'volo');
  return null;
}
function doAttach(g, seat, cards, i) {
  const r = checkAttach(g, seat, cards, i);
  if (r.err) return r.err;
  g.hands[seat] = g.hands[seat].filter(c => !cards.includes(c));
  g.melds[seat][i] = r.meld;
  forget(g, seat, cards);
  log(g, { s: seat, k: 'add', i, c: cards.slice() });
  if (!g.hands[seat].length) takePot(g, seat, 'volo');
  return null;
}
// Lo scarto: ritorna { err } oppure { end: 'chiusura'|'tallone'|null }.
function doDiscard(g, seat, card, t) {
  const e = checkDiscard(g, seat, card);
  if (e) return { err: e };
  g.hands[seat] = g.hands[seat].filter(c => c !== card);
  g.pile.push(card);
  forget(g, seat, [card]);
  g.disc = isObj(g.disc) ? g.disc : {};
  g.disc[seat] = (g.disc[seat] || []).concat(card).slice(-12);
  log(g, { s: seat, k: 'disc', c: card });
  g.pick = null;
  g.lastAt = t;
  if (!g.hands[seat].length) {
    if (!potTaken(g, seat)) takePot(g, seat, 'scarto');
    else return { end: 'chiusura' };
  }
  if (!g.stock.length) return { end: 'tallone' };
  g.turns = (g.turns | 0) + 1;
  if (g.turns >= RULES.maxTurns) return { end: 'lunga' };
  g.turn = (g.turn + 1) % g.order.length;
  g.phase = 'pesca';
  g.turnAt = t;
  return { end: null };
}

function newGame(s, X, t, mode, host, guest) {
  X.seq += 1;
  const g = {
    id: X.seq, mode, status: mode === 'due' ? 'gioco' : 'invito', why: null, host, guest: guest || null,
    at: t, startAt: null, lastAt: t, endedAt: null, order: mode === 'tre' ? [host, PET, guest] : [host, PET],
    turn: 0, phase: 'pesca', lvl: cpuLevel(s, t), mv: 0, n: 0, log: [], pinged: {}, closer: null, result: null,
  };
  X.g = g;
  return g;
}
// Si danno le carte: 11 a testa, un pozzetto da 11 a testa, una carta scoperta negli scarti; chi comincia cambia ogni volta.
function deal(s, g, t) {
  const deck = shuffle(s, Array.from({ length: CARDS }, (_, i) => i));
  g.hands = {}; g.melds = {}; g.pots = {}; g.took = {}; g.disc = {};
  for (const seat of g.order) { g.hands[seat] = []; g.melds[seat] = []; g.took[seat] = []; g.disc[seat] = []; }
  for (let i = 0; i < RULES.hand; i++) for (const seat of g.order) g.hands[seat].push(deck.pop());
  for (const seat of g.order) g.pots[seat] = deck.splice(deck.length - RULES.pot, RULES.pot);
  g.pile = [deck.pop()];
  g.stock = deck;
  g.status = 'gioco'; g.startAt = t; g.lastAt = t; g.turnAt = t;
  g.turn = g.id % g.order.length; g.phase = 'pesca'; g.pick = null; g.closer = null;
  g.lvl = cpuLevel(s, t);
  log(g, { s: g.order[g.turn], k: 'start' });
}

// La fine della mano: punti, premi (con il tetto del giorno), record, il cucciolo, prime volte e diario.
function finish(s, t, why, closer) {
  const X = ensure(s), g = X.g;
  g.status = 'fine'; g.why = why; g.endedAt = t; g.closer = closer || null; g.lastAt = t;
  const scores = {};
  for (const seat of g.order) scores[seat] = scoreOf(g, seat);
  const max = Math.max(...g.order.map(seat => scores[seat].total));
  const winners = g.order.filter(seat => scores[seat].total === max);
  const humans = humansOf(g);
  const complete = why === 'chiusura' || why === 'tallone' || why === 'lunga';
  const paws = {};
  let coins = 0, record = null, prev = null, best = null;
  if (complete) {
    const D = dayOf(X, s, t);
    for (const p of humans) {
      if (!isPlayer(s, p)) continue;
      const room = Math.max(0, RULES.dayPaws - (+D.paws[p] || 0));
      const n = Math.min(winners.includes(p) ? RULES.winPaws : RULES.paws, room);
      if (n) { S.earn(s, n); D.paws[p] = (+D.paws[p] || 0) + n; coins += n; }
      paws[p] = n;
    }
    X.played[g.mode] = (X.played[g.mode] || 0) + 1;
    for (const w of winners) X.wins[w] = (+X.wins[w] || 0) + 1;
    if (g.mode === 'tre' && humans.length === 2) {
      const sum = scores[humans[0]].total + scores[humans[1]].total;
      prev = X.best.coppia ? X.best.coppia.v : null;
      if (prev === null || sum > prev) { X.best.coppia = { v: sum, at: t }; record = 'coppia'; }
    }
    for (const p of humans) {
      const v = scores[p].total;
      if (!X.best.mano || v > X.best.mano.v) { X.best.mano = { v, pid: p, at: t }; best = p; }
    }
    // il cucciolo: contento quando vince, sportivo quando perde
    const pet = s.phase === 'pet' && s.pet ? s.pet : null;
    if (pet && D.games < RULES.careGames) {
      D.games += 1;
      if (!pet.away) pet.mood = S.clamp(pet.mood + (g.mode === 'tre' ? 8 : 6));
      for (const p of humans) {
        if (!isPlayer(s, p)) continue;
        S.care(s, t, p, 2);
        try { gain(s, t, RULES.xp, p); } catch { /* l'esperienza non blocca la partita */ }
      }
      S.count(pet, 'burraco');
    }
    const pn = petName(s);
    S.firstTime(s, 'burraco', t, `La prima partita a burraco con ${pn}`);
    if (g.mode === 'tre') S.firstTime(s, 'burraco.tre', t, `Il primo burraco in tre: voi due e ${pn}`);
    if (humans.some(p => scores[p].clean > 0)) S.firstTime(s, 'burraco.pulito', t, 'Il primo burraco pulito');
    if (humans.every(p => scores[p].total > scores[PET].total)) S.firstTime(s, 'burraco.battuto', t, `${pn} battuto a burraco`);
    if (winners.includes(PET)) S.firstTime(s, 'burraco.lui', t, `${pn} ha vinto la sua prima partita a burraco`);
    const names = humans.map(p => nameOf(s, p));
    const who = names.length >= 2 ? `${names[0]} e ${names[1]}` : names[0] || 'Qualcuno';
    const win = winners.length === 1 ? (winners[0] === PET ? `ha vinto ${pn}` : `ha vinto ${nameOf(s, winners[0])}`) : 'pari';
    S.log(s, t, g.mode === 'tre' ? `${who} hanno giocato a burraco con ${pn}: ${win} (${max} punti).`
      : `${who} ha giocato a burraco contro ${pn}: ${win} (${max} punti).`, 'play', g.mode === 'tre' ? undefined : humans[0]);
  }
  log(g, { k: 'end', why, s: closer || null });
  const out = { id: g.id, mode: g.mode, why, closer: closer || null, scores, winners, paws, coins, record, prev, best, lvl: g.lvl, at: t, order: g.order.slice() };
  g.result = out;
  X.last = out;
  return out;
}

// Chiude inviti e partite scaduti. Ritorna l'esito se ne ha chiusa una.
export function sync(s, t) {
  const g = gameOf(s);
  if (!g) return null;
  if (g.status === 'invito' && t - g.at > RULES.inviteTtl) {
    g.status = 'fine'; g.why = 'scaduto'; g.endedAt = g.at + RULES.inviteTtl;
    return null;
  }
  if (g.status === 'gioco' && t - g.lastAt > RULES.idleTtl) return finish(s, t, 'ferma', null);
  return null;
}

// ---------- il cucciolo gioca ----------
// Le combinazioni nuove possibili con queste carte (liste di carte, già controllate).
export function meldCandidates(hand) {
  const out = [], keys = new Set();
  const push = (cards) => {
    const k = cards.slice().sort((a, b) => a - b).join(',');
    if (keys.has(k) || !meldOf(cards)) return;
    keys.add(k);
    out.push(cards);
  };
  const wilds = hand.filter(isWild);
  const nat = hand.filter(c => !isWild(c));
  // tris
  const byRank = new Map();
  for (const c of nat) { const r = rankOf(c); if (!byRank.has(r)) byRank.set(r, []); byRank.get(r).push(c); }
  for (const cs of byRank.values()) {
    if (cs.length >= 3) push(cs.slice());
    if (cs.length >= 2 && cs.length < 3 && wilds.length) for (const w of wilds.slice(0, 2)) push([...cs, w]);
  }
  // scale: per seme, ogni tratto p..q con al massimo un buco (riempito da una matta)
  for (let su = 0; su < 4; su++) {
    const at = new Map(); // posizione → carta
    const aces = [];
    for (const c of hand) {
      if (isJoker(c) || suitOf(c) !== su) continue;
      const r = rankOf(c);
      if (r === 1) aces.push(c);
      else if (!at.has(r)) at.set(r, c);
    }
    if (aces[0] !== undefined) at.set(1, aces[0]);
    if (aces.length) at.set(14, aces[1] !== undefined ? aces[1] : aces[0]);
    for (let p = 1; p <= 12; p++) {
      for (let q = p + 2; q <= 14; q++) {
        const cards = [], miss = [];
        for (let x = p; x <= q; x++) { if (at.has(x)) cards.push(at.get(x)); else miss.push(x); }
        if (miss.length > 1) break;
        if (new Set(cards).size !== cards.length) continue;
        if (!miss.length) { push(cards); for (const w of wilds.slice(0, 2)) if (!cards.includes(w) && q - p < 13) push([...cards, w]); }
        else for (const w of wilds.slice(0, 2)) if (!cards.includes(w)) push([...cards, w]);
      }
    }
  }
  return out;
}
// Le carte che si possono attaccare una alla volta alle combinazioni di quel posto: [{ i, c }].
function attachCandidates(hand, melds) {
  const out = [];
  for (const [i, m] of melds.entries()) for (const c of hand) if (attachTo(m, [c])) out.push({ i, c });
  return out;
}
const runDist = (a, b) => {
  const pa = rankOf(a) === 1 ? [1, 14] : [rankOf(a)], pb = rankOf(b) === 1 ? [1, 14] : [rankOf(b)];
  let d = 99;
  for (const x of pa) for (const y of pb) d = Math.min(d, Math.abs(x - y));
  return d;
};
// Quanto gli serve tenere quella carta (coppie, quasi-scale, matte, carte da attaccare).
function keepValue(c, hand, melds) {
  if (isWild(c)) return 50;
  let v = 0;
  const r = rankOf(c), su = suitOf(c);
  for (const x of hand) {
    if (x === c || isWild(x)) continue;
    if (rankOf(x) === r) v += 3;
    else if (suitOf(x) === su) { const d = runDist(c, x); if (d === 1) v += 3; else if (d === 2) v += 1.5; }
  }
  for (const m of melds) if (attachTo(m, [c])) v += 6;
  return v;
}
// Quanto quella carta servirebbe a chi gioca dopo (le sue combinazioni; da adulto anche quello che ha preso dagli scarti).
function dangerValue(g, c, seat, lvl) {
  const nx = nextSeat(g, seat);
  let v = 0;
  for (const m of g.melds[nx] || []) if (attachTo(m, [c])) v += 8;
  if (isWild(c)) v += 10;
  if (lvl >= 3) {
    for (const x of g.took[nx] || []) {
      if (isWild(x)) continue;
      if (rankOf(x) === rankOf(c)) v += 3;
      else if (suitOf(x) === suitOf(c) && runDist(x, c) <= 2) v += 2;
    }
    for (const x of (g.disc && g.disc[nx]) || []) if (!isWild(x) && rankOf(x) === rankOf(c)) v -= 2; // l'ha scartata: non gli serve
  }
  return v;
}
// La carta di cima (o tutto il mazzetto degli scarti) gli serve?
function usable(c, hand, melds) {
  if (melds.some(m => attachTo(m, [c]))) return true;
  return meldCandidates(hand.concat(c)).some(cs => cs.includes(c));
}
function wantPile(s, g, seat, lvl) {
  const pile = g.pile;
  if (!pile.length) return false;
  if (!g.stock.length) return true;
  const hand = g.hands[seat], melds = g.melds[seat], top = pile[pile.length - 1];
  if (lvl <= 0) return pile.length <= 4 && S.rnd(s) < 0.1;
  // con il pozzetto preso, senza burraco e due carte in mano non può calare niente: meglio cambiare carta dal tallone
  if (potTaken(g, seat) && !hasBurraco(g, seat) && hand.length <= 2 && !pile.some(isWild)) return false;
  if (lvl === 1) return usable(top, hand, melds);
  let useful = 0, value = 0;
  for (const c of pile) {
    if (isWild(c)) { useful++; value += 5; continue; }
    if (usable(c, hand, melds)) { useful++; value += 4; } else if (keepValue(c, hand, melds) >= 3) value += 1.5;
  }
  if (lvl === 2) return useful >= 2 || (usable(top, hand, melds) && pile.length <= 3);
  return useful >= 2 || (usable(top, hand, melds) && pile.length <= 4) || value - pile.length * 0.5 >= 4;
}
// Da adulto: chiude quando è avanti. Se è dietro aspetta un giro solo se un burraco sta per arrivare e nessuno sta per chiudere.
function wantClose(g, seat, lvl, gainNow) {
  if (lvl < 3 || g.stock.length <= 10) return true;
  const me = scoreOf(g, seat).table + gainNow + BONUS.close;
  const others = g.order.filter(x => x !== seat);
  const best = Math.max(...others.map(x => scoreOf(g, x).table - g.hands[x].length * 8 + (potTaken(g, x) ? 0 : BONUS.noPot)));
  if (me >= best) return true;
  const building = g.melds[seat].some(m => !isBurraco(m) && m.c.length >= 5);
  const danger = others.some(x => potTaken(g, x) && g.hands[x].length <= 4);
  return !building || danger;
}
// Una mossa del cucciolo che lascerebbe una carta sola (da chiudere): la fa solo se vuole chiudere.
function okToShrink(g, seat, lvl, left, gainNow) {
  if (!potTaken(g, seat) || left > 1) return true;
  return wantClose(g, seat, lvl, gainNow);
}
function cpuMelds(s, g, seat, lvl) {
  for (let guard = 0; guard < 60 && g.status === 'gioco'; guard++) {
    const hand = g.hands[seat], melds = g.melds[seat];
    const small = hand.length <= 4 || (!potTaken(g, seat) && hand.length <= 6);
    if (lvl <= 0) {
      if (S.rnd(s) < 0.35) {
        const cs = meldCandidates(hand);
        if (cs.length && !doMeld(g, seat, cs[Math.floor(S.rnd(s) * cs.length)])) continue;
      }
      if (S.rnd(s) < 0.3) {
        const as = attachCandidates(hand, melds);
        if (as.length) { const a = as[Math.floor(S.rnd(s) * as.length)]; if (!doAttach(g, seat, [a.c], a.i)) continue; }
      }
      return;
    }
    // combinazioni nuove: le più lunghe prima; dall'adolescenza le matte solo quando servono
    let cs = meldCandidates(hand);
    if (lvl >= 2 && !small) cs = cs.filter(c => meldOf(c).w === 0);
    cs.sort((a, b) => meldOf(a).w - meldOf(b).w || b.length - a.length || a[0] - b[0]);
    let done = false;
    for (const c of cs) {
      if (!okToShrink(g, seat, lvl, hand.length - c.length, c.reduce((x, y) => x + pointsOf(y), 0))) continue;
      if (!doMeld(g, seat, c)) { done = true; break; }
    }
    if (done) continue;
    // attacchi: prima le carte naturali; le matte solo per fare un burraco (o per scendere, quando restano poche carte)
    const as = attachCandidates(hand, melds).sort((a, b) => (isWild(a.c) ? 1 : 0) - (isWild(b.c) ? 1 : 0) || melds[b.i].c.length - melds[a.i].c.length || a.c - b.c);
    for (const a of as) {
      if (isWild(a.c) && lvl >= 2 && !small && melds[a.i].c.length !== 6) continue;
      if (!okToShrink(g, seat, lvl, hand.length - 1, pointsOf(a.c))) continue;
      if (!doAttach(g, seat, [a.c], a.i)) { done = true; break; }
    }
    if (!done) return;
  }
}
function cpuDiscard(s, g, seat, lvl) {
  const hand = g.hands[seat];
  const legal = hand.filter(c => !checkDiscard(g, seat, c));
  if (!legal.length) return null;
  if (lvl <= 0) return legal[Math.floor(S.rnd(s) * legal.length)];
  const melds = g.melds[seat];
  let best = null, bestV = Infinity;
  for (const c of legal) {
    let v = keepValue(c, hand, melds);
    if (lvl === 1) v += S.rnd(s) * 4 + (isWild(c) ? 40 : 0);
    else v += dangerValue(g, c, seat, lvl) - pointsOf(c) / 10 + S.rnd(s) * 0.5;
    if (v < bestV) { bestV = v; best = c; }
  }
  return best;
}
// Il turno intero del cucciolo. Ritorna la fine della mano, se arriva.
function cpuTurn(s, g, t) {
  const seat = PET, lvl = g.lvl | 0;
  if (doDraw(g, seat, wantPile(s, g, seat, lvl) ? 'pile' : 'stock')) doDraw(g, seat, 'stock');
  cpuMelds(s, g, seat, lvl);
  let card = cpuDiscard(s, g, seat, lvl);
  if (card === null) card = g.hands[seat][0];
  const r = doDiscard(g, seat, card, t);
  if (r.err) { // non dovrebbe succedere: per non restare mai bloccati, la mano si chiude qui
    return finish(s, t, 'tallone', null);
  }
  if (r.end) return finish(s, t, r.end, r.end === 'chiusura' ? seat : null);
  return null;
}
// Finché tocca a lui, gioca (dentro l'azione che gli passa il turno).
function runPet(s, g, t) {
  let out = null;
  for (let guard = 0; guard < 4 && g.status === 'gioco' && g.order[g.turn] === PET; guard++) out = cpuTurn(s, g, t) || out;
  return out;
}

// ---------- azioni ----------
function ping(g, t, by) {
  const p = g.status === 'gioco' ? g.order[g.turn] : null;
  if (!p || p === PET || p === by) return null;
  if (t - (+g.pinged[p] || 0) < RULES.pingGap) return null;
  g.pinged[p] = t;
  return p;
}
function start(s, g, t, by) {
  deal(s, g, t);
  const end = runPet(s, g, t);
  return { end, ping: ping(g, t, by) };
}

function invite(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  const a = isObj(args) ? args : {};
  const mode = typeof a.mode === 'string' && has(MODES, a.mode) ? a.mode : null; // non "__proto__", "constructor"…
  if (!mode) return no('Come giochiamo?');
  if (s.phase !== 'pet' || !s.pet) return no('Prima deve nascere.');
  if (s.pet.away) return no('È fuori: giocate quando torna.');
  if (s.pet.asleep) return S.res(false, 'Zzz… sta dormendo: la partita quando si sveglia.', 'sleep');
  const X = ensure(s);
  sync(s, t);
  const g = gameOf(s);
  const others = playersOf(s).filter(p => p !== by);
  if (g && isOpen(g, t)) {
    if (g.status === 'invito' && g.guest === by) return { ...join(s, t, { id: g.id }, by), joined: true }; // vi siete invitati insieme
    if (g.status === 'invito' && g.host === by) {
      if (mode === 'tre') return S.res(true, `L'invito è già partito: aspettiamo ${nameOf(s, g.guest)}.`, 'happy', { id: g.id, mode, guest: g.guest, again: true });
      g.status = 'fine'; g.why = 'annullato'; g.endedAt = t;
    } else if (g.status === 'gioco') {
      if (g.order.includes(by)) return no('C\'è già una partita in corso: tornaci!', { busy: true, id: g.id });
      return no(`${nameOf(s, g.host)} sta giocando a burraco con ${petName(s)}: aspetta che finisca la mano.`, { busy: true, id: g.id });
    } else return no('C\'è già un invito in giro.', { busy: true, id: g.id });
  }
  if (mode === 'tre' && !others.length) return no('In tre serve anche l\'altra persona del nido: intanto gioca tu contro di lui.');
  const ng = newGame(s, X, t, mode, by, mode === 'tre' ? others[0] : null);
  if (mode === 'due') {
    const st = start(s, ng, t, by);
    ng.mv += 1;
    return S.res(true, '', 'happy', { id: ng.id, mode, started: true, ...(st.end ? { ended: true, ...st.end } : {}) });
  }
  return S.res(true, `Invito mandato a ${nameOf(s, ng.guest)}.`, 'happy', { id: ng.id, mode, guest: ng.guest });
}

function join(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  sync(s, t);
  const g = gameOf(s);
  if (!g || !isObj(args) || args.id !== g.id) return no('Questo invito non c\'è più.');
  if (g.status === 'invito') {
    if (g.guest !== by) return no('Aspettiamo la risposta dell\'altro telefono.');
    if (s.phase !== 'pet' || !s.pet) return no('Prima deve nascere.');
    const st = start(s, g, t, by);
    g.mv += 1;
    return S.res(true, 'Si gioca!', 'happy', { id: g.id, mode: g.mode, started: true, ping: st.ping, ...(st.end ? { ended: true, ...st.end } : {}) });
  }
  if (g.status === 'gioco' && g.order.includes(by)) return S.res(true, '', 'happy', { id: g.id, already: true });
  return no(g.why === 'scaduto' || statusOf(g, t) === 'scaduto' ? 'L\'invito è scaduto.' : 'Questa partita è finita.');
}

function leave(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  sync(s, t);
  const g = gameOf(s);
  if (!g || !isObj(args) || args.id !== g.id) return no('Questa partita non c\'è più.');
  if (g.status === 'fine') return S.res(true, '', 'neutral', { id: g.id, why: g.why });
  if (g.status === 'invito') {
    if (by !== g.host && by !== g.guest) return no('Questo invito non è tuo.');
    g.status = 'fine'; g.why = by === g.host ? 'annullato' : 'no'; g.endedAt = t;
    return S.res(true, '', 'neutral', { id: g.id, why: g.why });
  }
  if (!g.order.includes(by)) return no('Questa partita non è tua.');
  const r = finish(s, t, 'chiusa', null);
  g.quitBy = by;
  return S.res(true, '', 'neutral', { id: g.id, ended: true, quit: true, ...r });
}

// La partita in cui sta per muovere `by`, oppure { err }.
function playing(s, t, args, by) {
  if (!isPlayer(s, by)) return { err: no('Non fai parte di questo nido.') };
  sync(s, t);
  const g = gameOf(s);
  if (!g || !isObj(args) || args.id !== g.id) return { err: no('Questa partita è finita.', { gone: true }) };
  if (g.status === 'invito') return { err: no('Aspettiamo che arrivi anche l\'altro telefono.') };
  if (g.status !== 'gioco') return { err: no('La partita è finita.', { gone: true }) };
  if (!g.order.includes(by)) return { err: no('Questa partita non è tua.') };
  if (g.order[g.turn] !== by) return { err: S.res(false, `Tocca a ${seatName(s, g.order[g.turn])}.`, 'neutral', { turn: g.order[g.turn] }) };
  if (args.mv !== g.mv) return { err: no('Questa mossa è già stata fatta.', { stale: true }) };
  return { g };
}

function draw(s, t, args, by) {
  const P = playing(s, t, args, by);
  if (P.err) return P.err;
  const g = P.g;
  if (g.phase !== 'pesca') return no('Hai già pescato.');
  const from = args.from === 'pile' ? 'pile' : 'stock';
  const before = g.hands[by].length;
  const e = doDraw(g, by, from);
  if (e) return no(e);
  g.mv += 1; g.lastAt = t;
  const got = g.hands[by].slice(before);
  return S.res(true, '', 'happy', { id: g.id, from, cards: got, mv: g.mv });
}
function meld(s, t, args, by) {
  const P = playing(s, t, args, by);
  if (P.err) return P.err;
  const g = P.g;
  const cards = Array.isArray(args.cards) ? args.cards : [];
  const potBefore = potTaken(g, by);
  const e = doMeld(g, by, cards);
  if (e) return no(e);
  g.mv += 1; g.lastAt = t;
  const m = g.melds[by][g.melds[by].length - 1];
  return S.res(true, '', isBurraco(m) ? 'love' : 'happy', { id: g.id, i: g.melds[by].length - 1, burraco: isBurraco(m), pot: !potBefore && potTaken(g, by), mv: g.mv });
}
function attach(s, t, args, by) {
  const P = playing(s, t, args, by);
  if (P.err) return P.err;
  const g = P.g;
  const cards = Array.isArray(args.cards) ? args.cards : [];
  const i = args.to;
  const was = Number.isInteger(i) && g.melds[by][i] ? isBurraco(g.melds[by][i]) : false;
  const potBefore = potTaken(g, by);
  const e = doAttach(g, by, cards, i);
  if (e) return no(e);
  g.mv += 1; g.lastAt = t;
  const m = g.melds[by][i];
  return S.res(true, '', !was && isBurraco(m) ? 'love' : 'happy', { id: g.id, i, burraco: !was && isBurraco(m), pot: !potBefore && potTaken(g, by), mv: g.mv });
}
function discard(s, t, args, by) {
  const P = playing(s, t, args, by);
  if (P.err) return P.err;
  const g = P.g;
  const potBefore = potTaken(g, by);
  const r = doDiscard(g, by, args.card, t);
  if (r.err) return no(r.err);
  g.mv += 1;
  let end = null;
  if (r.end) end = finish(s, t, r.end, r.end === 'chiusura' ? by : null);
  else end = runPet(s, g, t);
  const p = g.status === 'gioco' ? ping(g, t, by) : null;
  const out = { id: g.id, card: args.card, pot: !potBefore && potTaken(g, by), turn: g.status === 'gioco' ? g.order[g.turn] : null, ping: p, mv: g.mv };
  if (end) return S.res(true, '', end.winners.includes(PET) ? 'happy' : 'love', { ...out, ended: true, ...end });
  return S.res(true, '', 'happy', out);
}

// ---------- notifiche: l'invito e "tocca a te" anche con l'app chiusa (con misura) ----------
function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok) return [];
  const out = [];
  const pn = petName(s);
  if (ev.type === 'burraco.invite' && r.mode === 'tre' && !r.again && !r.joined && r.guest && others.includes(r.guest)) {
    out.push({ pid: r.guest, title: 'Una partita a burraco?', body: `${nameOf(s, ev.by)} ti invita a burraco: voi due e ${pn}. Hai 5 minuti per rispondere.`, tag: 'burraco' });
  }
  if (r.ping && r.ping !== ev.by && others.includes(r.ping) && !r.ended) {
    const g = gameOf(s);
    const last = g && Array.isArray(g.log) ? [...g.log].reverse().find(e => e.k === 'disc') : null;
    const what = last ? `${seatName(s, last.s)} ha scartato ${cardName(last.c)}` : `${nameOf(s, ev.by)} ha giocato`;
    out.push({ pid: r.ping, title: 'Tocca a te a burraco', body: `${what}: ora tocca a te.`, tag: 'burraco' });
  }
  if (r.ended && !r.quit && Array.isArray(r.order)) {
    for (const p of r.order) {
      if (p === PET || p === ev.by || !others.includes(p)) continue;
      const w = (r.winners || []).length === 1 ? (r.winners[0] === PET ? `ha vinto ${pn}` : r.winners[0] === p ? 'hai vinto tu' : `ha vinto ${nameOf(s, r.winners[0])}`) : 'è finita pari';
      out.push({ pid: p, title: 'Burraco: la mano è finita', body: `${r.why === 'tallone' ? 'Il tallone è finito' : 'Qualcuno ha chiuso'}: ${w}.`, tag: 'burraco' });
    }
  }
  return out;
}

export default {
  id: 'burraco',
  actions: { invite, join, leave, draw, meld, attach, discard },
  quiet: ['draw', 'meld', 'attach'],
  noXp: ['invite', 'join', 'leave', 'draw', 'meld', 'attach', 'discard'],
  tick(s, t) { if (s.burraco) sync(s, t); },
  notify,
};
