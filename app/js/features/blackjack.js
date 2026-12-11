// Modulo "blackjack" (tappa 30): lui fa il banco. Regole pure (server e telefoni): niente Date.now, niente Math.random
// (il sabot si mescola con S.rnd(s), sul server). L'interfaccia è in js/ui/blackjack.js, le carte disegnate in js/ui/deck.js.
//
// LE REGOLE: quattro mazzi francesi mescolati (si rimescola quando ne restano meno di RULES.reshuffle, prima di dare le carte);
// il banco tira fino a 17 e sta su ogni 17 (anche con l'asso); il blackjack (asso + 10 o figura con le prime due carte) paga 3:2.
// Carta, stai, raddoppia (sulle prime due carte: una carta sola e la puntata doppia), dividi (due carte dello stesso valore,
// una volta sola; gli assi divisi ricevono una carta a testa; dopo una divisione 21 non è blackjack). Alla europea: il banco ha
// una carta scoperta e prende la seconda quando tutti hanno finito; se fa blackjack si perde solo la puntata iniziale
// (raddoppi e divisioni tornano indietro). Con 21 si sta da soli.
//
// FICHES FINTE, SOLO DEL TAVOLO: chi si siede ne riceve RULES.chips. Servono solo per giocare (e per vedere chi va meglio
// tra voi due): non valgono niente, non diventano zampette e non si comprano. Restano finché il tavolo è aperto (chi si alza
// e torna ritrova le sue); il tavolo che si chiude se le porta via. Finite le fiches, il banco ne ridà RULES.chips subito,
// ogni volta che serve. Il blackjack non dà zampette: solo un po' di umore e di legame a lui con le prime mani del giorno.
//
// IL TAVOLO (uno per nido, due posti): si gioca da soli o tutti e due insieme, ognuno dal suo telefono con la sua mano.
// Si punta: quando tutti i seduti hanno puntato arrivano le carte (dopo RULES.betWait chi ha puntato può cominciare senza
// l'altro). Poi ognuno gioca la sua mano nello stesso momento; il banco gioca quando tutti hanno finito, dentro l'ultima mossa.
// Chi resta fermo durante la mano per RULES.playIdle: l'altro può far giocare il banco (le mani ferme restano come sono).
// Mai bloccati: una mano ferma da RULES.autoPlay la chiude il banco da solo; chi non fa niente da RULES.tableIdle si alza
// (le puntate tornano indietro) e il tavolo vuoto si chiude.
//
// STATO (pigro, robusto ai salvataggi vecchi o rovinati):
//   s.blackjack = { v: 1, seq, g: null | tavolo, day: { key, care, logged },
//     stats: { rounds, hands, bank, wins: { pid: n }, bj: { pid: n } } }
//   tavolo = { id, status: 'bet'|'play'|'done'|'closed', seats: [pid], seen: { pid: t }, at, lastAt, round, mv,
//     chips: { pid: n } (le fiches finte di questo tavolo), shoe: [carta], shuffles, bets: { pid: n }, betAt, inRound: [pid],
//     dealer: [carta], hands: { pid: [mano] }, cur: { pid: i }, out: null | { pid: { net, pay, staked, res: [..] } }, dealerBj, last }
//   mano = { c: [carta], bet, dbl, sp (nata da una divisione), done, res: null|'bj'|'win'|'push'|'lose'|'bust'|'back', pay }
//   carta = 0..207: valore (c % 13) + 1 (1 = asso, 11-13 figure), seme floor(c / 13) % 4 (cuori, quadri, fiori, picche).
//
// AZIONI (prefisso blackjack.; niente esperienza a raffica: noXp; le mosse sono quiet):
//   sit {}               → { id, seats }        ci si siede (crea il tavolo se non c'è)
//   leave { id }         → { id, left }         ci si alza (le mani aperte restano come sono)
//   bet { id, amount }   → { id, amount, chips, refill, dealt? }   refill: le fiches erano finite e il banco ne ha ridate
//   deal { id }          → le carte senza chi non ha puntato (dopo RULES.betWait)
//   hit | stand | double | split { id, h, n }   h = la mano, n = quante carte aveva (contro i doppi invii)
//   hurry { id }         → il banco gioca anche se l'altro è fermo da RULES.playIdle
//   Quando il banco gioca, il risultato ha ended: true (lo stato intero viaggia: umore, legame) e l'esito.
import * as S from '../sim.js';
import { gain } from './life.js';

const { MIN } = S;

export const RULES = {
  decks: 4,
  reshuffle: 52,        // sotto le 52 carte si rimescola, prima di dare
  chips: 100,           // le fiches finte di chi si siede (e di nuovo quando finiscono)
  minBet: 10, maxBet: 100, step: 10,
  careRounds: 6,        // le prime 6 mani del giorno fanno bene a lui (umore, legame, un po' di esperienza)
  betWait: 20e3,        // chi ha puntato può dare le carte senza l'altro dopo 20 secondi
  playIdle: 45e3,       // fermo da 45 secondi a metà mano: l'altro può far giocare il banco
  autoPlay: 3 * MIN,    // una mano (o una puntata) ferma da 3 minuti si chiude da sola
  tableIdle: 10 * MIN,  // chi non fa niente da 10 minuti si alza; il tavolo vuoto si chiude
};
export const CHIP_VALUES = [10, 20, 50];
export const CARDS = 52 * RULES.decks;
export const SUITS = ['cuori', 'quadri', 'fiori', 'picche'];

// ---------- le carte ----------
export const rankOf = (c) => (c % 13) + 1;
export const suitOf = (c) => Math.floor(c / 13) % 4;
export const validCard = (c) => Number.isInteger(c) && c >= 0 && c < CARDS;
// Il valore di una mano: { total, soft } (soft = c'è un asso che vale ancora 11).
export function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards || []) {
    const r = rankOf(c);
    if (r === 1) { aces++; total += 11; } else total += Math.min(10, r);
  }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isNatural = (cards) => Array.isArray(cards) && cards.length === 2 && handValue(cards).total === 21;
// Cosa paga una mano (puntata compresa): blackjack 3:2 arrotondato in su, vinta 1:1, pari la puntata.
export function payOf(res, bet) {
  if (res === 'bj') return bet + Math.ceil(bet * 1.5);
  if (res === 'win') return bet * 2;
  if (res === 'push' || res === 'back') return bet;
  return 0;
}
// La regola del banco: tira finché ha meno di 17.
export const dealerHits = (cards) => handValue(cards).total < 17;

function newShoe(s) {
  const a = Array.from({ length: CARDS }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(S.rnd(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function draw(s, g) {
  if (!g.shoe.length) { g.shoe = newShoe(s); g.shuffles = (g.shuffles || 0) + 1; }
  return g.shoe.pop();
}

// ---------- aiuti ----------
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && isObj(s.players) && has(s.players, pid);
const nameOf = (s, pid) => S.whoName(s, pid) || 'Qualcuno';
const petName = (s) => (s.pet && s.pet.name) || 'Il cucciolo';
const no = (say, extra) => S.res(false, say, 'neutral', extra);
const cardList = (a) => Array.isArray(a) && a.every(validCard);

// ---------- stato ----------
function validHand(h) {
  return isObj(h) && cardList(h.c) && Number.isFinite(h.bet) && h.bet >= 0;
}
function validTable(g) {
  if (!isObj(g) || !Number.isInteger(g.id) || !['bet', 'play', 'done', 'closed'].includes(g.status)) return false;
  if (!Array.isArray(g.seats) || !g.seats.every(p => typeof p === 'string') || !Array.isArray(g.inRound)) return false;
  if (!isObj(g.seen) || !isObj(g.bets) || !isObj(g.hands) || !isObj(g.cur)) return false;
  if (!cardList(g.shoe) || !cardList(g.dealer)) return false;
  for (const p of g.inRound) if (!Array.isArray(g.hands[p]) || !g.hands[p].length || !g.hands[p].every(validHand)) return false;
  return Number.isFinite(g.lastAt) && Number.isFinite(g.at);
}
function ensure(s) {
  if (!isObj(s.blackjack)) s.blackjack = {};
  const X = s.blackjack;
  X.v = 1;
  if (!(X.seq >= 0)) X.seq = 0;
  delete X.best; // i record di fiches di una versione di prova: le fiches sono finte, niente record
  if (!isObj(X.stats)) X.stats = {};
  for (const k of ['rounds', 'hands', 'bank']) if (!(X.stats[k] >= 0)) X.stats[k] = 0;
  for (const k of ['wins', 'bj']) if (!isObj(X.stats[k])) X.stats[k] = {};
  if (X.g !== null && !validTable(X.g)) X.g = null;
  if (X.day !== null && X.day !== undefined && !isObj(X.day)) X.day = null;
  return X;
}
// Il giorno serve solo per lui: le prime mani fanno bene (care) e una riga nel diario (logged).
function dayOf(X, s, t) {
  const key = S.dateKey(t, s.tz);
  if (!isObj(X.day) || X.day.key !== key) X.day = { key, care: 0, logged: 0 };
  const D = X.day;
  for (const k of ['chips', 'gift', 'paws']) delete D[k]; // fiches e premi del giorno di una versione di prova
  if (!(D.care >= 0)) D.care = 0;
  return D;
}
// Le fiches finte di quel giocatore a questo tavolo (quelle puntate sono già tolte): chi arriva ne ha RULES.chips.
function chipsAt(g, pid) {
  if (!isObj(g.chips)) g.chips = {};
  if (!(Number.isFinite(g.chips[pid]) && g.chips[pid] >= 0)) g.chips[pid] = RULES.chips;
  return g.chips[pid];
}

// ---------- sola lettura (per l'interfaccia) ----------
export function tableOf(s) {
  const g = s && isObj(s.blackjack) ? s.blackjack.g : null;
  return g && validTable(g) && g.status !== 'closed' ? g : null;
}
// Le fiches finte di quel giocatore al tavolo aperto (quelle puntate sono già tolte); senza tavolo, quelle con cui si parte.
export function chipsLeft(s, t, pid) {
  const g = tableOf(s);
  return g && isObj(g.chips) && Number.isFinite(g.chips[pid]) ? g.chips[pid] : RULES.chips;
}
// Finite (meno della puntata minima): alla prossima puntata il banco ne ridà RULES.chips.
export const refillDue = (s, t, pid) => chipsLeft(s, t, pid) < RULES.minBet;
// Quante fiches si possono puntare adesso: sempre almeno la puntata minima.
export function canBetUpTo(s, t, pid) {
  const c = refillDue(s, t, pid) ? RULES.chips : chipsLeft(s, t, pid);
  return Math.min(RULES.maxBet, Math.floor(c / RULES.step) * RULES.step);
}
export function statsOf(s) {
  const st = s && isObj(s.blackjack) && isObj(s.blackjack.stats) ? s.blackjack.stats : {};
  return { rounds: st.rounds || 0, hands: st.hands || 0, bank: st.bank || 0, wins: isObj(st.wins) ? st.wins : {}, bj: isObj(st.bj) ? st.bj : {} };
}
// Mani giocate dal nido (le cose propedeutiche dei livelli: il burraco si apre dopo una mano a blackjack).
export const handsPlayed = (s) => statsOf(s).hands;

export const seated = (g, pid) => !!g && g.seats.includes(pid);
export const inRound = (g, pid) => !!g && g.status === 'play' && g.inRound.includes(pid);
// La mano su cui sta giocando quel giocatore, o -1 (ha finito, o non è in questa mano).
export function activeHand(g, pid) {
  if (!g || g.status !== 'play' || !g.inRound.includes(pid)) return -1;
  const hs = g.hands[pid] || [];
  const i = g.cur[pid] | 0;
  if (hs[i] && !hs[i].done) return i;
  return hs.findIndex(h => !h.done);
}
export const playerDone = (g, pid) => activeHand(g, pid) < 0;
const allDone = (g) => g.inRound.every(p => (g.hands[p] || []).every(h => h.done));
// Posso far giocare il banco? (ho finito, l'altro no, ed è fermo da un po')
export function canHurry(g, pid, t) {
  return !!g && g.status === 'play' && g.inRound.includes(pid) && playerDone(g, pid)
    && g.inRound.some(p => !playerDone(g, p)) && t - g.lastAt >= RULES.playIdle;
}
// Posso dare le carte senza l'altro? (ho puntato, l'altro no, da betWait). Anche subito se hanno puntato tutti i seduti:
// succede quando l'altro si alza da fermo (sync, dopo RULES.tableIdle) mentre io avevo già puntato; le carte le dà
// un'azione (deal), mai il tick, che gira anche sui telefoni.
export function canDeal(g, pid, t) {
  if (!g || g.status !== 'bet' || !has(g.bets, pid)) return false;
  return g.seats.every(p => has(g.bets, p)) || t - g.betAt >= RULES.betWait;
}
// Quanto manca (ms) prima di poter dare le carte o far giocare il banco.
export const dealIn = (g, t) => (g && g.status === 'bet' && g.betAt ? Math.max(0, g.betAt + RULES.betWait - t) : 0);
export const hurryIn = (g, t) => (g && g.status === 'play' ? Math.max(0, g.lastAt + RULES.playIdle - t) : 0);
export function canDouble(s, t, g, pid) {
  const i = activeHand(g, pid);
  if (i < 0) return false;
  const h = g.hands[pid][i];
  if (h.c.length !== 2 || (h.sp && rankOf(h.c[0]) === 1)) return false;
  return chipsLeft(s, t, pid) >= h.bet;
}
export function canSplit(s, t, g, pid) {
  const i = activeHand(g, pid);
  if (i < 0) return false;
  const hs = g.hands[pid], h = hs[i];
  return hs.length === 1 && h.c.length === 2 && rankOf(h.c[0]) === rankOf(h.c[1]) && chipsLeft(s, t, pid) >= h.bet;
}

// ---------- il motore ----------
function newTable(s, X, t) {
  X.seq += 1;
  X.g = {
    id: X.seq, status: 'bet', seats: [], seen: {}, at: t, lastAt: t, round: 0, mv: 0, chips: {},
    shoe: newShoe(s), shuffles: 1, bets: {}, betAt: 0, inRound: [], dealer: [], hands: {}, cur: {},
    out: null, dealerBj: false, last: null,
  };
  return X.g;
}
// Le carte: una a testa, una al banco (scoperta), la seconda a testa. La seconda del banco arriva quando tutti hanno finito.
function dealRound(s, t, g) {
  if (g.shoe.length < RULES.reshuffle) { g.shoe = newShoe(s); g.shuffles = (g.shuffles || 0) + 1; g.shuffledAt = t; }
  const players = g.seats.filter(p => has(g.bets, p));
  g.inRound = players; g.hands = {}; g.cur = {}; g.out = null; g.dealerBj = false; g.dealer = [];
  for (const p of players) g.hands[p] = [{ c: [], bet: g.bets[p], dbl: false, sp: false, done: false, res: null, pay: 0 }];
  for (const p of players) g.hands[p][0].c.push(draw(s, g));
  g.dealer.push(draw(s, g));
  for (const p of players) g.hands[p][0].c.push(draw(s, g));
  for (const p of players) { g.cur[p] = 0; if (isNatural(g.hands[p][0].c)) g.hands[p][0].done = true; }
  g.bets = {}; g.betAt = 0;
  g.status = 'play'; g.round += 1; g.mv += 1; g.lastAt = t;
  g.last = { kind: 'deal', at: t, round: g.round };
  return allDone(g) ? settle(s, t, g) : null;
}

// Il banco gioca e si paga. Ritorna l'esito (per il risultato dell'azione).
function settle(s, t, g) {
  const X = ensure(s), D = dayOf(X, s, t);
  g.dealer.push(draw(s, g));
  const dealerBj = isNatural(g.dealer);
  // tira solo se serve: qualcuno ha una mano ancora viva che non è un blackjack
  const live = g.inRound.some(p => g.hands[p].some(h => handValue(h.c).total <= 21 && !(!h.sp && isNatural(h.c))));
  if (!dealerBj && live) while (dealerHits(g.dealer)) g.dealer.push(draw(s, g));
  const dv = handValue(g.dealer).total, bust = dv > 21;
  g.dealerBj = dealerBj;
  const out = {};
  let bankAll = g.inRound.length > 0, anyBj = false;
  for (const p of g.inRound) {
    const hs = g.hands[p];
    let staked = 0, pay = 0;
    const nat = hs.length === 1 && isNatural(hs[0].c);
    for (const [k, h] of hs.entries()) {
      staked += h.bet;
      const v = handValue(h.c).total;
      let r;
      if (nat) r = dealerBj ? 'push' : 'bj';
      else if (dealerBj) r = k === 0 ? (v > 21 ? 'bust' : 'lose') : 'back'; // alla europea: si perde solo la puntata iniziale
      else if (v > 21) r = 'bust';
      else if (bust || v > dv) r = 'win';
      else if (v === dv) r = 'push';
      else r = 'lose';
      h.res = r;
      h.pay = dealerBj && !nat && k === 0 && h.dbl ? h.bet / 2 : payOf(r, h.bet);
      pay += h.pay;
    }
    const net = pay - staked;
    const res = hs.map(h => h.res);
    const bj = res.includes('bj');
    if (bj) anyBj = true;
    if (net >= 0) bankAll = false;
    // le fiches vinte (o tornate) restano sul tavolo; niente zampette: sono fiches finte
    g.chips[p] = chipsAt(g, p) + pay;
    out[p] = { net, pay, staked, res };
    X.stats.hands += 1;
    if (net > 0) X.stats.wins[p] = (+X.stats.wins[p] || 0) + 1;
    if (bj) X.stats.bj[p] = (+X.stats.bj[p] || 0) + 1;
  }
  X.stats.rounds += 1;
  if (bankAll) X.stats.bank += 1;
  // il cucciolo: le prime mani del giorno gli fanno bene (gioca con voi!)
  const pet = s.phase === 'pet' && s.pet && !s.pet.away ? s.pet : null;
  const two = g.inRound.length >= 2;
  if (pet && g.inRound.length && D.care < RULES.careRounds) {
    D.care += 1;
    pet.mood = S.clamp(pet.mood + (two ? 5 : 3));
    for (const p of g.inRound) { S.care(s, t, p, 1); try { gain(s, t, 2, p); } catch { /* l'esperienza non blocca la mano */ } }
    S.count(pet, 'blackjack');
  }
  // prime volte e diario (una riga al giorno)
  const who = g.inRound.map(p => nameOf(s, p));
  if (g.inRound.length) {
    S.firstTime(s, 'blackjack', t, `La prima mano a blackjack: ${petName(s)} faceva il banco`);
    if (anyBj) S.firstTime(s, 'blackjack.bj', t, 'Il primo blackjack servito dal banco');
    if (two) S.firstTime(s, 'blackjack.duo', t, 'Il primo blackjack in due allo stesso tavolo');
    if (!D.logged) {
      D.logged = 1;
      S.log(s, t, two ? `${who[0]} e ${who[1]} hanno giocato a blackjack: ${petName(s)} faceva il banco.`
        : `${who[0]} ha giocato a blackjack: ${petName(s)} faceva il banco.`, 'play', two ? undefined : g.inRound[0]);
    }
  }
  g.out = out;
  g.status = 'done'; g.lastAt = t; g.mv += 1;
  g.last = { kind: 'settle', at: t, round: g.round };
  // contento quando vince, sportivo quando perde: mai cattivo
  const anim = bankAll ? 'happy' : 'love';
  return { dealer: g.dealer.slice(), dealerValue: dv, dealerBj, out, anim, bank: bankAll };
}

// Chiude ciò che è rimasto fermo. Ritorna l'esito se il banco ha giocato.
export function sync(s, t) {
  const X = s && isObj(s.blackjack) ? s.blackjack : null;
  if (!X || !X.g || !validTable(X.g) || X.g.status === 'closed') return null;
  const g = X.g;
  let r = null;
  // i posti di chi non è più nel nido
  for (const p of g.seats.slice()) if (!isPlayer(s, p)) unseat(g, p);
  if (g.status === 'play' && t - g.lastAt > RULES.autoPlay) {
    for (const p of g.inRound) for (const h of g.hands[p]) h.done = true;
    r = settle(s, t, g);
  }
  if (g.status === 'bet' && g.betAt && t - g.betAt > RULES.autoPlay) {
    for (const p of Object.keys(g.bets)) g.chips[p] = chipsAt(g, p) + g.bets[p]; // le puntate tornano indietro
    g.bets = {}; g.betAt = 0;
  }
  if (g.status !== 'play') {
    for (const p of g.seats.slice()) if (t - (+g.seen[p] || g.at) > RULES.tableIdle) unseat(g, p);
  }
  if (!g.seats.length && g.status !== 'play') { g.status = 'closed'; g.closedAt = t; }
  return r;
}
// Chi si alza riprende la puntata; le sue fiches restano al tavolo finché è aperto (se torna, le ritrova).
function unseat(g, p) {
  if (has(g.bets, p)) { g.chips[p] = chipsAt(g, p) + g.bets[p]; delete g.bets[p]; }
  g.seats = g.seats.filter(x => x !== p);
  delete g.seen[p];
}

// ---------- azioni ----------
const tired = (s) => (s.pet.asleep ? S.res(false, 'Zzz… il banco dorme: giocate quando si sveglia.', 'sleep') : null);
function petHere(s) {
  if (s.phase !== 'pet' || !s.pet) return no('Il banco non c\'è ancora: prima deve nascere.');
  if (s.pet.away) return no('Il banco è uscito: giocate quando torna.');
  return null;
}
function atTable(s, t, args, by) {
  if (!isPlayer(s, by)) return { err: no('Non fai parte di questo nido.') };
  const X = ensure(s);
  sync(s, t);
  const g = tableOf(s);
  if (!g || !isObj(args) || args.id !== g.id) return { err: no('Questo tavolo si è chiuso: siediti di nuovo.', { closed: true }) };
  if (!g.seats.includes(by)) return { err: no('Siediti al tavolo per giocare.', { stood: true }) };
  return { X, g };
}

function sit(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  const X = ensure(s);
  sync(s, t);
  let g = tableOf(s);
  if (g && g.seats.includes(by)) { g.seen[by] = t; chipsAt(g, by); return S.res(true, '', 'happy', { id: g.id, seats: g.seats.slice(), again: true }); }
  const nr = petHere(s) || tired(s);
  if (nr) return nr;
  if (g && g.seats.length >= 2) return no('Il tavolo è al completo.');
  if (!g) g = newTable(s, X, t);
  g.seats.push(by);
  g.seen[by] = t;
  chipsAt(g, by);
  return S.res(true, '', 'happy', { id: g.id, seats: g.seats.slice(), joined: g.seats.length > 1 });
}

function leave(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  ensure(s);
  sync(s, t);
  const g = tableOf(s);
  if (!g || !isObj(args) || args.id !== g.id || !g.seats.includes(by)) return S.res(true, '', 'neutral', { gone: true });
  let r = null;
  if (g.status === 'play' && g.inRound.includes(by)) {
    for (const h of g.hands[by]) h.done = true; // le sue mani restano come sono: "stai"
    if (allDone(g)) r = settle(s, t, g);
  }
  unseat(g, by);
  // chi resta aspettava solo questa puntata: si danno le carte
  if (!r && g.status === 'bet' && g.seats.length && Object.keys(g.bets).length && g.seats.every(p => has(g.bets, p))) r = dealRound(s, t, g);
  if (!g.seats.length && g.status !== 'play') { g.status = 'closed'; g.closedAt = t; }
  return S.res(true, '', 'neutral', { id: g.id, left: true, ...(r ? { ...r, ended: true } : {}) });
}

function bet(s, t, args, by) {
  const P = atTable(s, t, args, by);
  if (P.err) return P.err;
  const { g } = P;
  if (g.status === 'play') return no(g.inRound.includes(by) ? 'Prima finisci questa mano.' : 'Aspetta la fine di questa mano.');
  const nr = petHere(s) || tired(s);
  if (nr) return nr;
  if (has(g.bets, by)) return no('Hai già puntato: aspettiamo le carte.');
  const amount = args.amount;
  if (!Number.isInteger(amount) || amount < RULES.minBet || amount > RULES.maxBet || amount % RULES.step) return no('Quante fiches?');
  // fiches finite: il banco ne ridà RULES.chips, ogni volta che serve (sono finte)
  const chips = chipsAt(g, by);
  const refill = chips < RULES.minBet;
  const avail = refill ? RULES.chips : chips;
  if (amount > avail) return no(`Hai ${avail} fiches: punta di meno.`, { chips: avail });
  g.chips[by] = avail - amount;
  if (g.status === 'done') g.status = 'bet'; // una mano nuova: i risultati di prima restano da vedere finché arrivano le carte
  g.bets[by] = amount;
  if (!g.betAt) g.betAt = t;
  g.seen[by] = t; g.lastAt = t; g.mv += 1;
  g.last = { kind: 'bet', by, amount, at: t };
  const out = { id: g.id, amount, chips: g.chips[by], refill };
  const say = refill ? `Ecco altre ${RULES.chips} fiches: si ricomincia!` : '';
  if (g.seats.every(p => has(g.bets, p))) {
    const r = dealRound(s, t, g);
    return S.res(true, say, r ? r.anim : 'happy', { ...out, dealt: true, ...(r ? { ...r, ended: true, chips: g.chips[by] } : {}) });
  }
  return S.res(true, say, 'happy', out);
}

function deal(s, t, args, by) {
  const P = atTable(s, t, args, by);
  if (P.err) return P.err;
  const { g } = P;
  if (g.status !== 'bet' || !has(g.bets, by)) return no('Prima punta qualche fiche.');
  if (!canDeal(g, by, t)) return no('Aspettiamo ancora un attimo la puntata dell\'altro.');
  g.seen[by] = t;
  const r = dealRound(s, t, g);
  return S.res(true, '', r ? r.anim : 'happy', { id: g.id, dealt: true, ...(r ? { ...r, ended: true } : {}) });
}

function move(s, t, args, by, kind) {
  const P = atTable(s, t, args, by);
  if (P.err) return P.err;
  const { g } = P;
  if (g.status !== 'play' || !g.inRound.includes(by)) return no('Non hai una mano in gioco.');
  const hs = g.hands[by];
  const i = activeHand(g, by);
  if (i < 0) return no('Hai già finito: tocca al banco.');
  if (args.h !== i || args.n !== hs[i].c.length) return no('Questa mossa è già stata fatta.');
  const h = hs[i];
  if (kind === 'hit') {
    h.c.push(draw(s, g));
    if (handValue(h.c).total >= 21) h.done = true;
  } else if (kind === 'stand') {
    h.done = true;
  } else if (kind === 'double') {
    if (h.c.length !== 2 || (h.sp && rankOf(h.c[0]) === 1)) return no('Si raddoppia solo sulle prime due carte.');
    const chips = chipsAt(g, by);
    if (chips < h.bet) return no(`Per raddoppiare servono altre ${h.bet} fiches.`);
    g.chips[by] = chips - h.bet;
    h.bet *= 2; h.dbl = true;
    h.c.push(draw(s, g));
    h.done = true;
  } else if (kind === 'split') {
    if (hs.length !== 1 || h.c.length !== 2 || rankOf(h.c[0]) !== rankOf(h.c[1])) return no('Si dividono solo due carte uguali, una volta.');
    const chips = chipsAt(g, by);
    if (chips < h.bet) return no(`Per dividere servono altre ${h.bet} fiches.`);
    g.chips[by] = chips - h.bet;
    const second = h.c.pop();
    const h2 = { c: [second], bet: h.bet, dbl: false, sp: true, done: false, res: null, pay: 0 };
    h.sp = true;
    h.c.push(draw(s, g));
    h2.c.push(draw(s, g));
    hs.push(h2);
    const aces = rankOf(second) === 1;
    for (const x of hs) if (aces || handValue(x.c).total >= 21) x.done = true;
  } else return no('Quale mossa?');
  const next = activeHand(g, by);
  g.cur[by] = next < 0 ? i : next;
  g.seen[by] = t; g.lastAt = t; g.mv += 1;
  g.last = { kind, by, h: i, at: t };
  const out = { id: g.id, h: i, kind, chips: g.chips[by], value: handValue(h.c).total, bust: handValue(h.c).total > 21 };
  if (allDone(g)) {
    const r = settle(s, t, g);
    return S.res(true, '', r.anim, { ...out, ...r, ended: true, chips: g.chips[by] });
  }
  return S.res(true, '', 'happy', out);
}

function hurry(s, t, args, by) {
  const P = atTable(s, t, args, by);
  if (P.err) return P.err;
  const { g } = P;
  if (g.status !== 'play') return no('La mano è già finita.');
  if (!canHurry(g, by, t)) return no(playerDone(g, by) ? 'Aspettiamo ancora un attimo.' : 'Prima finisci la tua mano.');
  for (const p of g.inRound) for (const h of g.hands[p]) h.done = true;
  g.seen[by] = t;
  const r = settle(s, t, g);
  return S.res(true, '', r.anim, { id: g.id, hurried: true, ...r, ended: true });
}

export default {
  id: 'blackjack',
  actions: {
    sit, leave, bet, deal, hurry,
    hit: (s, t, a, by) => move(s, t, a, by, 'hit'),
    stand: (s, t, a, by) => move(s, t, a, by, 'stand'),
    double: (s, t, a, by) => move(s, t, a, by, 'double'),
    split: (s, t, a, by) => move(s, t, a, by, 'split'),
  },
  quiet: ['bet', 'deal', 'hit', 'stand', 'double', 'split', 'hurry'],
  noXp: ['sit', 'leave', 'bet', 'deal', 'hit', 'stand', 'double', 'split', 'hurry'],
  tick(s, t) { if (s.blackjack) sync(s, t); },
};
