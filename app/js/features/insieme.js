// Modulo "insieme": "Giochiamo insieme" (tappa 25). Due minigiochi cooperativi a turni, giocati dai due telefoni
// nello stesso momento: la torre di biscotti e il memory a due. Regole pure (server e telefoni): niente Date.now,
// niente Math.random (il mazzo del memory viene da S.rnd(s), sul server). L'interfaccia è in js/ui/insieme.js.
//
// PERCHÉ A TURNI: ogni mossa passa dal server e arriva all'altro telefono con la diretta (SSE). Con i turni la latenza
// non conta: chi non è di turno guarda, e lo stato che vedono i due telefoni è sempre lo stesso (quello del server).
//
// STATO (pigro, robusto ai salvataggi vecchi o rovinati):
//   s.insieme = {
//     v: 1, seq,                       // seq: il numero dell'ultima partita creata
//     g: null | partita,              // la partita di adesso (o l'ultima finita, finché non ne nasce un'altra)
//     best: { torre, memory, torreSolo, memorySolo },   // record: torre = biscotti, memory = turni (meno è meglio, 0 = nessuno)
//     day: { key, coins, solo, games },                  // il giorno della coppia: zampette date, di cui da soli, partite "di cura"
//     played: { torre, memory },                         // partite finite con almeno una mossa
//     last: null | esito,                                // l'esito dell'ultima partita finita
//   }
//   partita = { id, kind: 'torre'|'memory', mode: 'duo'|'solo', host, guest, status: 'invito'|'gioco'|'fine',
//     at, startAt, lastAt, order: [pid], turn, turnAt, gone: { [pid]: t }, moves: { [pid]: n }, why, endedAt, result,
//     // torre:  tower: [{ x, w, by }] (il primo è il piatto), combo, wob, last
//     // memory: deck: [icona ×16], found: { [i]: pid }, up: [i], shown: [i, j], turns, flips, last }
//
// FLUSSO: insieme.invite crea l'invito (o, se nel nido c'è uno solo o si chiede solo: true, l'allenamento da soli, che
// parte subito). L'altro telefono riceve l'evento 'insieme.invite' (e una push se ha l'app chiusa) e risponde con
// insieme.join (o insieme.leave per dire di no). L'invito scade dopo RULES.inviteTtl; una partita ferma da RULES.idleTtl
// finisce da sola (con il premio per quello che avete fatto). Se chi è di turno non muove per RULES.turnIdle, l'altro
// può giocare al suo posto: chi sparisce esce dai turni e può rientrare con insieme.join. Chi resta finisce da solo
// o chiude (insieme.leave). Non si resta mai bloccati: statusOf(g, t) dice "scaduto" anche prima che il server lo segni.
//
// AZIONI (prefisso insieme.; niente esperienza a raffica: noXp; drop e flip sono quiet):
//   invite { kind, solo? } → { id, kind, mode, guest, joined? }    join { id } → { id, rejoined? }
//   leave  { id }          → { id, why?, ended? }
//   drop   { id, n, phase } la torre: n = l'altezza attesa (contro i doppi invii), phase in [0, 1) = dove oscillava
//                           il biscotto al momento del tocco. Il server decide quanto resta attaccato.
//   flip   { id, i, k }     il memory: i = la carta (0..15), k = quante carte erano già state girate (contro i doppi invii).
//   Le mosse che chiudono la partita hanno ended: true e l'esito (coins, record, score…).
import * as S from '../sim.js';
import { gain } from './life.js';

const { MIN } = S;

export const RULES = {
  inviteTtl: 3 * MIN,   // l'invito aspetta 3 minuti
  idleTtl: 3 * MIN,     // una partita ferma da 3 minuti finisce da sola
  turnIdle: 40e3,       // dopo 40 secondi fermo, il turno lo può giocare l'altro
  dayCap: 12,           // zampette al giorno da questi giochi (BALANCE.md, "Giochiamo insieme")
  soloCap: 4,           // di cui al massimo 4 dagli allenamenti da soli
  careGames: 6,         // le prime 6 partite del giorno fanno bene all'umore e al legame (e un po' di esperienza)
};

export const GAMES = {
  torre: { id: 'torre', label: 'La torre di biscotti', short: 'la torre di biscotti', to: 'alla torre di biscotti',
    desc: 'A turno lasciate cadere un biscotto: più è dritto, più la torre cresce.' },
  memory: { id: 'memory', label: 'Memory a due', short: 'il memory a due', to: 'al memory a due',
    desc: 'A turno girate due carte: ogni coppia trovata vale per tutti e due.' },
};
export const KINDS = Object.keys(GAMES);

// ---------- la torre ----------
// Il mondo è largo 100. Il piatto è al centro, largo baseW. Il biscotto da lasciare è largo quanto quello in cima e oscilla
// da sinistra a destra: x = 50 − amp·cos(2π·phase) (phase 0 = tutto a sinistra). Quello che sporge si stacca e cade.
export const TOWER = {
  baseW: 44, amp: 42,
  perfect: 1.6,     // entro 1,6 dal centro: perfetto, non si perde niente
  growEvery: 3,     // ogni 3 perfetti di fila il biscotto torna un po' più largo
  grow: 3,
  minW: 3,          // se resta attaccato meno di così, cade
  maxH: 60,         // fino al cielo: oltre la partita finisce in festa
  wobble: 0.55,     // se resta meno del 55%, la torre traballa (e lui si preoccupa)
};
const r2 = (v) => Math.round(v * 100) / 100;
export const swingX = (n, phase) => r2(50 - TOWER.amp * Math.cos(2 * Math.PI * phase));
// Secondi per un'oscillazione intera (solo per l'interfaccia): più la torre è alta, più va veloce.
export const periodOf = (n) => Math.max(0.95, 2 - 0.04 * Math.max(0, n - 1));

// Cosa succede lasciando il biscotto n (top = quello in cima) quando l'oscillazione è a `phase`.
// Uguale sul server (che decide) e sul telefono (che lo anima subito, senza aspettare la risposta).
// → { x, perfect, cut, combo, block: { x, w } | null (null = cade), wobble }
export function dropOutcome(top, n, phase, combo = 0) {
  const x = swingX(n, phase), dx = r2(x - top.x), ad = Math.abs(dx);
  if (ad <= TOWER.perfect) {
    const c = combo + 1;
    let w = top.w;
    if (c % TOWER.growEvery === 0) w = Math.min(TOWER.baseW, r2(w + TOWER.grow));
    return { x, perfect: true, cut: 0, combo: c, block: { x: top.x, w }, wobble: false };
  }
  const ov = r2(top.w - ad);
  if (ov < TOWER.minW) return { x, perfect: false, cut: r2(ad), combo: 0, block: null, wobble: true };
  return { x, perfect: false, cut: r2(ad), combo: 0, block: { x: r2(top.x + dx / 2), w: ov }, wobble: ov / top.w < TOWER.wobble };
}

// Zampette di una torre (prima del tetto del giorno).
export const towerCoins = (score, duo) => (duo ? Math.min(6, Math.floor(score / 3)) : Math.min(3, Math.floor(score / 5)));

// ---------- il memory ----------
export const PAIRS = 8, CARDS = 16;
// Le icone: cibi (js/art.js FOOD_ICONS), tesori (js/ui/walk.js ART), musetti delle specie (A.petMarkup).
export const FOOD_IDS = ['mela', 'biscotto', 'zuppa', 'fragole', 'latte', 'farina', 'uova', 'zucchero', 'burro', 'verdure'];
export const TREASURE_IDS = ['conchiglia', 'quadrifoglio', 'piuma', 'pigna', 'foglia', 'soffione', 'biglia', 'cuoresasso',
  'campanello', 'chiave', 'moneta', 'stella', 'corona', 'girasole', 'lumachina', 'nastro'];
const speciesIds = () => Object.keys(S.SPECIES).filter(id => S.SPECIES[id].weight > 0);
export function validIcon(id) {
  if (typeof id !== 'string') return false;
  const [k, v] = id.split(':');
  return (k === 'f' && FOOD_IDS.includes(v)) || (k === 't' && TREASURE_IDS.includes(v)) || (k === 'p' && !!S.SPECIES[v]);
}
// Zampette di un memory: tutto il mazzo, in pochi turni, vale di più. A metà, un pochino (solo in due).
export function memoryCoins(turns, pairs, duo) {
  if (pairs < PAIRS) return duo ? Math.floor(pairs / 3) : 0;
  if (duo) return turns <= 10 ? 6 : turns <= 13 ? 5 : turns <= 16 ? 4 : 3;
  return turns <= 10 ? 3 : turns <= 14 ? 2 : 1;
}
function pickSome(s, list, n, out) {
  const pool = list.filter(x => !out.includes(x));
  for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(S.rnd(s) * pool.length), 1)[0]);
}
// 8 coppie: il musetto del vostro cucciolo, altri 2 musetti, 3 cibi e 2 tesori, mescolati con S.rnd(s).
export function makeDeck(s) {
  const own = s.pet && S.SPECIES[s.pet.species] ? `p:${s.pet.species}` : null;
  const icons = own ? [own] : [];
  pickSome(s, speciesIds().map(id => `p:${id}`), 3 - icons.length, icons);
  pickSome(s, FOOD_IDS.map(id => `f:${id}`), 3, icons);
  pickSome(s, TREASURE_IDS.map(id => `t:${id}`), PAIRS - icons.length, icons);
  const deck = [...icons, ...icons];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(S.rnd(s) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// ---------- aiuti ----------
const no = (say) => S.res(false, say, 'neutral');
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && isObj(s.players) && has(s.players, pid);
const nameOf = (s, pid) => S.whoName(s, pid) || 'L\'altro';
export function playersOf(s) {
  const P = isObj(s && s.players) ? s.players : {};
  return Object.keys(P).sort((x, y) => ((P[x] && P[x].joinedAt) || 0) - ((P[y] && P[y].joinedAt) || 0) || (x < y ? -1 : x > y ? 1 : 0));
}

// ---------- stato ----------
function ensure(s) {
  if (!isObj(s.insieme)) s.insieme = {};
  const X = s.insieme;
  X.v = 1;
  if (!(X.seq >= 0)) X.seq = 0;
  if (!isObj(X.best)) X.best = {};
  for (const k of ['torre', 'memory', 'torreSolo', 'memorySolo']) if (!(X.best[k] >= 0)) X.best[k] = 0;
  if (!isObj(X.played)) X.played = {};
  for (const k of KINDS) if (!(X.played[k] >= 0)) X.played[k] = 0;
  if (!isObj(X.day)) X.day = { key: null, coins: 0, solo: 0, games: 0 };
  if (X.g !== null && !validGame(X.g)) X.g = null;
  if (X.last !== null && !isObj(X.last)) X.last = null;
  return X;
}
function validGame(g) {
  if (!isObj(g) || !KINDS.includes(g.kind) || !Array.isArray(g.order) || !isObj(g.gone) || !isObj(g.moves)) return false;
  if (g.kind === 'torre') return Array.isArray(g.tower) && g.tower.length > 0 && g.tower.every(b => isObj(b) && Number.isFinite(b.x) && Number.isFinite(b.w));
  return Array.isArray(g.deck) && g.deck.length === CARDS && isObj(g.found) && Array.isArray(g.up) && Array.isArray(g.shown);
}
function dayOf(X, s, t) {
  const key = S.dateKey(t, s.tz);
  if (!isObj(X.day) || X.day.key !== key) X.day = { key, coins: 0, solo: 0, games: 0 };
  return X.day;
}

// Sola lettura (per l'interfaccia): la partita di adesso o null.
export function gameOf(s) {
  const g = s && isObj(s.insieme) ? s.insieme.g : null;
  return validGame(g) ? g : null;
}
export function bestOf(s) {
  const b = s && isObj(s.insieme) && isObj(s.insieme.best) ? s.insieme.best : {};
  return { torre: b.torre || 0, memory: b.memory || 0, torreSolo: b.torreSolo || 0, memorySolo: b.memorySolo || 0 };
}
export const lastOf = (s) => (s && isObj(s.insieme) && isObj(s.insieme.last) ? s.insieme.last : null);
export function playedOf(s) {
  const p = s && isObj(s.insieme) && isObj(s.insieme.played) ? s.insieme.played : {};
  return { torre: p.torre || 0, memory: p.memory || 0 };
}
// Le zampette che si possono ancora guadagnare oggi { all, solo }.
export function coinsLeft(s, t) {
  const d = s && isObj(s.insieme) && isObj(s.insieme.day) && s.insieme.day.key === S.dateKey(t, s.tz) ? s.insieme.day : { coins: 0, solo: 0 };
  const all = Math.max(0, RULES.dayCap - (d.coins || 0));
  return { all, solo: Math.min(all, Math.max(0, RULES.soloCap - (d.solo || 0))) };
}

// Lo stato vero adesso: 'invito' | 'gioco' | 'fine' | 'scaduto' (scaduto: il server lo chiuderà alla prossima occasione).
export function statusOf(g, t) {
  if (!g) return 'nessuno';
  if (g.status === 'invito' && t - g.at > RULES.inviteTtl) return 'scaduto';
  if (g.status === 'gioco' && t - g.lastAt > RULES.idleTtl) return 'scaduto';
  return g.status;
}
export const isOpen = (g, t) => { const st = statusOf(g, t); return st === 'invito' || st === 'gioco'; };
// Quanto manca (ms) alla scadenza dell'invito o della partita ferma.
export function expiresIn(g, t) {
  if (!g) return 0;
  if (g.status === 'invito') return Math.max(0, g.at + RULES.inviteTtl - t);
  if (g.status === 'gioco') return Math.max(0, g.lastAt + RULES.idleTtl - t);
  return 0;
}
const activeOf = (g) => g.order.filter(p => !g.gone[p]);
export const activePlayers = (g) => (g ? activeOf(g) : []);
// Chi può muovere adesso: quello di turno; oppure chiunque sia in gioco, se quello di turno è uscito o è fermo da turnIdle.
export function canMove(g, pid, t) {
  if (!g || statusOf(g, t) !== 'gioco' || !g.order.includes(pid) || g.gone[pid]) return false;
  return g.turn === pid || !!g.gone[g.turn] || t - g.lastAt >= RULES.turnIdle;
}
// L'altro è fermo da tanto: posso giocare al suo posto?
export const canTakeOver = (g, pid, t) => !!g && g.turn !== pid && canMove(g, pid, t);
// L'invito per quel giocatore, se c'è ed è ancora valido.
export function inviteFor(s, pid, t) {
  const g = gameOf(s);
  return g && g.mode === 'duo' && g.guest === pid && statusOf(g, t) === 'invito' ? g : null;
}
export const pairsOf = (g) => (g && g.kind === 'memory' ? Math.floor(Object.keys(g.found).length / 2) : 0);
export const heightOf = (g) => (g && g.kind === 'torre' ? g.tower.length - 1 : 0);
export const scoreOf = (g) => (!g ? 0 : g.kind === 'torre' ? heightOf(g) : pairsOf(g));
export const inGame = (g, pid) => !!g && g.order.includes(pid);

// ---------- il motore ----------
// Chiude le partite scadute (con il premio per quello che c'è). Ritorna l'esito se ne ha chiusa una.
export function sync(s, t) {
  const g = gameOf(s);
  if (!g) return null;
  if (g.status === 'invito' && t - g.at > RULES.inviteTtl) {
    g.status = 'fine'; g.why = 'scaduto'; g.endedAt = g.at + RULES.inviteTtl;
    return null;
  }
  if (g.status === 'gioco' && t - g.lastAt > RULES.idleTtl) return finish(s, Math.min(t, g.lastAt + RULES.idleTtl), 'scaduto');
  return null;
}

function nextTurn(g, t) {
  const a = activeOf(g);
  if (!a.length) return;
  const i = a.indexOf(g.turn);
  g.turn = a[(i + 1) % a.length];
  g.turnAt = t;
}
// Una mossa fuori turno (l'altro è sparito o fermo): l'altro esce dai turni.
function takeOver(g, by, t) {
  if (g.turn !== by) {
    if (!g.gone[g.turn]) g.gone[g.turn] = t;
    g.turn = by; g.turnAt = t;
  }
  g.moves[by] = (g.moves[by] || 0) + 1;
  g.lastAt = t;
}

function newGame(s, t, kind, host, guest) {
  const X = ensure(s);
  X.seq += 1;
  const solo = !guest;
  const g = {
    id: X.seq, kind, mode: solo ? 'solo' : 'duo', host, guest: guest || null, status: solo ? 'gioco' : 'invito',
    at: t, startAt: solo ? t : null, lastAt: t, order: solo ? [host] : [host, guest], turn: host, turnAt: t,
    gone: {}, moves: {}, why: null, endedAt: null, result: null, last: null,
  };
  if (kind === 'torre') Object.assign(g, { tower: [{ x: 50, w: TOWER.baseW, by: null }], combo: 0, wob: 0 });
  else Object.assign(g, { deck: makeDeck(s), found: {}, up: [], shown: [], turns: 0, flips: 0 });
  X.g = g;
  return g;
}

// La fine della partita: record, zampette (con il tetto del giorno), umore, legame, prime volte, diario.
function finish(s, t, why) {
  const X = ensure(s), g = X.g;
  g.status = 'fine'; g.why = why; g.endedAt = t; g.up = g.kind === 'memory' ? [] : g.up;
  const movers = g.order.filter(p => (g.moves[p] || 0) > 0);
  const duo = g.mode === 'duo' && movers.length >= 2;
  const torre = g.kind === 'torre';
  const score = scoreOf(g), pairs = pairsOf(g), turns = torre ? 0 : g.turns;
  const complete = !torre && pairs >= PAIRS;
  // record
  const bk = `${g.kind}${duo ? '' : 'Solo'}`, prev = X.best[bk] || 0;
  let record = false;
  if (torre) record = score > 0 && score > prev;
  else record = complete && (prev === 0 || turns < prev);
  if (record) X.best[bk] = torre ? score : turns;
  const bonus = duo && record && (torre ? prev >= 3 : prev > 0) ? 2 : 0;
  // zampette
  const D = dayOf(X, s, t);
  let coins = (torre ? towerCoins(score, duo) : memoryCoins(turns, pairs, duo)) + bonus;
  let room = Math.max(0, RULES.dayCap - D.coins);
  if (!duo) room = Math.min(room, Math.max(0, RULES.soloCap - D.solo));
  coins = Math.max(0, Math.min(coins, room));
  if (coins) { S.earn(s, coins); D.coins += coins; if (!duo) D.solo += coins; }
  // il cucciolo
  const p = s.phase === 'pet' && s.pet && !s.pet.away ? s.pet : null;
  let cared = false;
  if (p && score > 0 && D.games < RULES.careGames) {
    D.games += 1; cared = true;
    p.mood = S.clamp(p.mood + (duo ? 8 : 4));
    for (const pid of movers) { S.care(s, t, pid, duo ? 2 : 1); try { gain(s, t, duo ? 6 : 3, pid); } catch { /* l'esperienza non blocca la partita */ } }
    S.count(p, 'insieme');
  }
  if (movers.length) X.played[g.kind] = (X.played[g.kind] || 0) + 1;
  // prime volte e diario
  const names = movers.map(pid => nameOf(s, pid));
  const who = names.length >= 2 ? `${names[0]} e ${names[1]}` : names[0] || 'Qualcuno';
  if (duo && score > 0) {
    if (torre) S.firstTime(s, 'insieme.torre', t, 'La prima torre insieme');
    else S.firstTime(s, 'insieme.memory', t, 'Il primo memory a due');
    if (torre && score >= 10) S.firstTime(s, 'insieme.torre10', t, 'Una torre di 10 biscotti, in due');
    if (torre && score >= 25) S.firstTime(s, 'insieme.torre25', t, 'Una torre di 25 biscotti: fino alle nuvole!');
    if (complete && turns <= 10) S.firstTime(s, 'insieme.memory10', t, 'Il memory a due in 10 turni');
    if (record && prev > 0) S.firstTime(s, 'insieme.record', t, 'Il primo record di coppia');
  }
  if (movers.length && score > 0) {
    const pet = p ? p.name : (s.pet && s.pet.name) || 'Il cucciolo';
    const rec = record && (duo || prev > 0) ? ' Nuovo record!' : '';
    if (torre) S.log(s, t, duo ? `${who} hanno costruito insieme una torre di ${score} biscotti. ${pet} faceva il tifo.${rec}`
      : `${who} ha fatto un allenamento alla torre di biscotti: ${score} biscotti.${rec}`, 'play', duo ? undefined : movers[0]);
    else S.log(s, t, duo ? (complete ? `${who} hanno finito il memory a due in ${turns} turni.${rec}` : `${who} hanno trovato ${pairs} coppie al memory a due.`)
      : (complete ? `${who} ha fatto un allenamento al memory: ${turns} turni.${rec}` : `${who} ha fatto un allenamento al memory.`), 'play', duo ? undefined : movers[0]);
  }
  const out = { id: g.id, kind: g.kind, duo, score, pairs, turns, complete, coins, record, prev, why, at: t, pids: movers, cared };
  g.result = out;
  X.last = out;
  return out;
}

// ---------- azioni ----------
function invite(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  const a = isObj(args) ? args : {};
  const kind = KINDS.includes(a.kind) ? a.kind : null;
  if (!kind) return no('A cosa giochiamo?');
  const nr = S.petReady(s);
  if (nr) return nr;
  if (s.pet.asleep) return S.res(false, 'Zzz… sta dormendo: giocate quando si sveglia.', 'sleep');
  const X = ensure(s);
  sync(s, t);
  const g = X.g;
  const others = playersOf(s).filter(p => p !== by);
  if (g && isOpen(g, t)) {
    if (g.status === 'invito' && g.guest === by) return { ...join(s, t, { id: g.id }, by), joined: true }; // vi siete invitati insieme: si gioca
    if (g.status === 'invito' && g.host === by) {
      if (g.kind === kind && !a.solo) return S.res(true, `L'invito è già partito: aspettiamo ${nameOf(s, g.guest)}.`, 'happy', { id: g.id, kind, mode: g.mode, guest: g.guest, again: true });
      g.status = 'fine'; g.why = 'annullato'; g.endedAt = t; // cambia gioco: il vecchio invito si chiude
    } else if (g.order.includes(by) && !g.gone[by]) {
      return S.res(false, 'C\'è già una partita in corso: tornaci!', 'neutral', { id: g.id, busy: true });
    } else if (activeOf(g).length) {
      const pl = activeOf(g).map(pid => nameOf(s, pid));
      return S.res(false, `${pl[0]} sta giocando ${GAMES[g.kind].to}: aspetta che finisca.`, 'neutral', { id: g.id, busy: true });
    } else finish(s, t, 'chiuso');
  }
  const solo = !!a.solo || !others.length;
  const guest = solo ? null : others[0];
  const ng = newGame(s, t, kind, by, guest);
  return S.res(true, solo ? '' : `Invito mandato a ${nameOf(s, guest)}.`, 'happy', { id: ng.id, kind, mode: ng.mode, guest: ng.guest });
}

function join(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  sync(s, t);
  const g = gameOf(s);
  if (!g || !isObj(args) || args.id !== g.id) return no('Questo invito non c\'è più.');
  if (g.status === 'invito') {
    if (g.guest !== by) return no('Aspettiamo la risposta dell\'altro telefono.');
    g.status = 'gioco'; g.startAt = t; g.lastAt = t; g.turn = g.host; g.turnAt = t;
    return S.res(true, 'Si gioca!', 'happy', { id: g.id, kind: g.kind, host: g.host });
  }
  if (g.status === 'gioco' && g.order.includes(by)) {
    if (!g.gone[by]) return S.res(true, '', 'happy', { id: g.id, kind: g.kind, already: true });
    delete g.gone[by];
    if (g.gone[g.turn]) g.turn = by;
    return S.res(true, 'Di nuovo in partita!', 'happy', { id: g.id, kind: g.kind, rejoined: true });
  }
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
  g.gone[by] = g.gone[by] || t;
  if (!activeOf(g).length) {
    const r = finish(s, t, 'chiuso');
    return S.res(true, '', 'happy', { id: g.id, ended: true, ...r });
  }
  if (g.turn === by) nextTurn(g, t);
  g.lastAt = t; // chi resta ha tutto il tempo per decidere
  return S.res(true, '', 'neutral', { id: g.id, left: true, turn: g.turn });
}

// La partita in cui sta per muovere `by`, oppure { err }.
function playing(s, t, args, by, kind) {
  if (!isPlayer(s, by)) return { err: no('Non fai parte di questo nido.') };
  sync(s, t);
  const g = gameOf(s);
  if (!g || !isObj(args) || args.id !== g.id || g.kind !== kind) return { err: no('Questa partita è finita.') };
  if (g.status === 'invito') return { err: no('Aspettiamo che arrivi anche l\'altro telefono.') };
  if (g.status !== 'gioco') return { err: no('La partita è finita.') };
  if (!g.order.includes(by)) return { err: no('Questa partita non è tua.') };
  if (g.gone[by]) return { err: no('Non sei più nei turni: tocca «Rientra» per tornare in partita.') };
  if (!canMove(g, by, t)) return { err: S.res(false, `Tocca a ${nameOf(s, g.turn)}.`, 'neutral', { turn: g.turn }) };
  return { g };
}

function drop(s, t, args, by) {
  const P = playing(s, t, args, by, 'torre');
  if (P.err) return P.err;
  const g = P.g, n = g.tower.length;
  if (args.n !== n) return no('Questo biscotto è già caduto.');
  const ph = args.phase;
  if (typeof ph !== 'number' || !Number.isFinite(ph) || ph < 0 || ph >= 1) return no('Il biscotto non era lì.');
  takeOver(g, by, t);
  const o = dropOutcome(g.tower[n - 1], n, ph, g.combo || 0);
  const top = g.tower[n - 1], x = o.x, perfect = o.perfect, cut = o.cut;
  g.combo = o.combo;
  const block = o.block ? { ...o.block, by } : null;
  if (!block) {
    g.last = { kind: 'fell', n, x, w: top.w, by, at: t };
    const r = finish(s, t, 'caduta');
    return S.res(true, '', 'sad', { id: g.id, n, x, w: top.w, fell: true, ended: true, ...r });
  }
  g.tower.push(block);
  const wobble = o.wobble;
  g.wob = wobble ? 1 : 0;
  g.last = { kind: 'drop', n, x, w: top.w, by, perfect, cut, at: t };
  const h = n;
  if (h >= TOWER.maxH) {
    const r = finish(s, t, 'cielo');
    return S.res(true, '', 'love', { id: g.id, n, x, bx: block.x, bw: block.w, perfect, cut, wobble, ended: true, ...r });
  }
  nextTurn(g, t);
  return S.res(true, '', perfect ? 'love' : wobble ? 'sad' : 'happy', { id: g.id, n, x, bx: block.x, bw: block.w, perfect, cut, wobble, combo: g.combo, score: h, turn: g.turn });
}

function flip(s, t, args, by) {
  const P = playing(s, t, args, by, 'memory');
  if (P.err) return P.err;
  const g = P.g, i = args.i;
  if (!Number.isInteger(i) || i < 0 || i >= CARDS) return no('Quale carta?');
  if (args.k !== g.flips) return no('Questa carta è già stata girata.');
  if (g.found[i] || g.up.includes(i)) return no('Questa carta è già girata.');
  takeOver(g, by, t);
  g.flips += 1;
  if (!g.up.length) {
    g.up = [i]; g.shown = [];
    g.last = { kind: 'first', i, by, at: t };
    return S.res(true, '', 'happy', { id: g.id, i, icon: g.deck[i], first: true, turn: g.turn });
  }
  const a = g.up[0];
  g.up = []; g.turns += 1;
  const match = g.deck[a] === g.deck[i];
  if (match) { g.found[a] = by; g.found[i] = by; g.shown = []; } else g.shown = [a, i];
  g.last = { kind: 'second', a, i, by, match, at: t };
  const pairs = pairsOf(g);
  if (pairs >= PAIRS) {
    const r = finish(s, t, 'finito');
    return S.res(true, '', 'love', { id: g.id, i, a, icon: g.deck[i], match, ended: true, ...r });
  }
  nextTurn(g, t);
  return S.res(true, '', match ? 'love' : 'neutral', { id: g.id, i, a, icon: g.deck[i], match, pairs, turns: g.turns, turn: g.turn });
}

// ---------- notifiche: l'invito arriva anche con l'app chiusa ----------
function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'insieme.invite' || !r.ok || r.mode !== 'duo' || r.again || !r.guest || !others.includes(r.guest)) return [];
  const G = GAMES[r.kind] || GAMES.torre;
  const pet = (s.pet && s.pet.name) || 'Il cucciolo';
  return [{ pid: r.guest, title: 'Giochiamo insieme?', body: `${nameOf(s, ev.by)} ti invita a giocare ${G.to}. ${pet} fa già il tifo: hai 3 minuti per rispondere.`, tag: 'insieme' }];
}

export default {
  id: 'insieme',
  actions: { invite, join, leave, drop, flip },
  quiet: ['drop', 'flip'],
  noXp: ['invite', 'join', 'leave', 'drop', 'flip'],
  tick(s, t) { if (s.insieme) sync(s, t); },
  notify,
};
