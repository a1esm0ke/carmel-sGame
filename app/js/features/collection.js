// La collezione di carte di Nido (tappa 20). Questo file ha DUE parti:
//  1) IL CATALOGO (qui sotto, scritto dal coordinatore): quali carte esistono. Funzioni pure.
//  2) LE REGOLE (bustine, polvere di stelle, creare, regalare, momenti): le scrive l'agente "regole".
// L'interfaccia (js/ui/collection.js) e i disegni delle carte (js/ui/cards.js) leggono solo da qui.
// Contratto completo: js/features/collection.md
import * as S from '../sim.js';
import * as R from '../rarity.js';

// ---------- 1) il catalogo ----------
// Ogni specie ha tre versioni: 'base' (la carta normale), 'holo' (olografica, colori "luccicanti"),
// 'arte' (illustrazione speciale: una scena e una posa diverse, sempre full art).
export const VARIANTS = ['base', 'holo', 'arte'];
export const VARIANT_LABEL = { base: 'Normale', holo: 'Olografica', arte: 'Arte speciale' };

// La rarità di una carta di specie sale con la versione (gli epici e i rarissimi restano in cima).
const UP = { comune: ['comune', 'raro', 'epico'], 'non comune': ['non comune', 'raro', 'epico'], raro: ['raro', 'epico', 'rarissimo'],
  epico: ['epico', 'rarissimo', 'leggendario'], rarissimo: ['rarissimo', 'leggendario', 'leggendario'] };
export function speciesCardRarity(spId, variant) {
  const base = R.norm(S.SPECIES[spId].rarity);
  return (UP[base] || UP.comune)[VARIANTS.indexOf(variant)] || base;
}

// I luoghi (le mete della passeggiata e qualche posto di casa).
export const PLACES = [
  { id: 'casa', label: 'Il Nido', rarity: 'comune', blurb: 'La stanza dove tutto è cominciato: la lampada, il tappeto, il letto viola.' },
  { id: 'parco', label: 'Il parco', rarity: 'comune', blurb: 'Erba alta, panchine e scoiattoli curiosi.' },
  { id: 'panetteria', label: 'La panetteria', rarity: 'comune', blurb: 'Profumo di pane caldo e briciole per tutti.' },
  { id: 'lago', label: 'Il lago', rarity: 'non comune', blurb: 'Acqua ferma, papere e sassi piatti da far rimbalzare.' },
  { id: 'collina', label: 'La collina', rarity: 'non comune', blurb: 'Una bella salita, vento e il quartiere tutto sotto. Al tramonto è magica.' },
  { id: 'mercato', label: 'Il mercato dei fiori', rarity: 'raro', blurb: 'Bancarelle colorate, petali e campanelli.' },
  { id: 'orto', label: "L'orto sul davanzale", rarity: 'non comune', blurb: 'Vasi, semi e acqua in due: qui cresce la frutta per la dispensa.' },
  { id: 'cucina', label: 'I fornelli', rarity: 'raro', blurb: 'Uova rotte, farina ovunque e un profumo di biscotti.' },
  { id: 'notte', label: 'La notte stellata', rarity: 'epico', blurb: 'Quando la luce si spegne e il cielo si accende.' },
];

// I momenti di coppia: non escono dalle bustine, si guadagnano vivendo (firsts in s.firsts).
// key = la chiave di S.firstTime che li sblocca (o una regola speciale scritta dall'agente regole).
export const MOMENTS = [
  { id: 'nascita', label: 'È nato!', rarity: 'raro', key: 'nascita', blurb: 'Il primo giorno: due persone, un uovo, e poi lui.' },
  { id: 'prima-ricetta', label: 'Prima ricetta', rarity: 'non comune', key: 'cook.prima', blurb: 'Farina ovunque, ma che profumo.' },
  { id: 'cucinato-insieme', label: 'Ai fornelli in due', rarity: 'raro', key: 'cook.insieme', blurb: 'Uno rompe le uova, l\'altro mescola.' },
  { id: 'prima-foto', label: 'La prima foto', rarity: 'non comune', key: 'foto', blurb: 'Clic. Da incorniciare.' },
  { id: 'orto-insieme', label: "L'orto in due", rarity: 'raro', key: 'garden.insieme', blurb: 'Annaffiato da tutti e due, cresce più in fretta.' },
  { id: 'sfilata', label: 'Sulla passerella', rarity: 'raro', key: 'sfilata', blurb: 'Luci, musica e un cucciolo che sfila.' },
  { id: 'incontro', label: 'Un incontro speciale', rarity: 'epico', key: 'life.incontro', blurb: 'Una sera è tornato a casa con gli occhi a cuore.' },
  { id: 'matrimonio', label: 'Sposi!', rarity: 'leggendario', key: 'life.matrimonio', blurb: 'Due sì, un arco di fiori e una casa nuova.' },
  { id: 'regina', label: 'Un nome da regina', rarity: 'leggendario', key: 'secret.regina', blurb: 'Un segreto che solo voi conoscete.', secret: true },
  // Il calendario di coppia (js/features/calendar.js): la prima volta che lui festeggia quella data con voi.
  { id: 'conosciuti', label: 'Il giorno in cui vi siete conosciuti', rarity: 'epico', key: 'cal.conosciuti', blurb: 'Due tazze, un tavolino, due sguardi: da lì è cominciato tutto.' },
  { id: 'anniversario', label: 'Buon anniversario', rarity: 'raro', key: 'anniversario', blurb: 'Un anno in più insieme, e la stanza piena di cuori.' },
  { id: 'compleanno', label: 'Tanti auguri!', rarity: 'raro', key: 'compleanno', blurb: 'Candeline, palloncini e un desiderio da esprimere.' },
  { id: 'in-viaggio', label: 'Si parte!', rarity: 'non comune', key: 'cal.viaggio', blurb: 'Valigie pronte, biglietti in tasca e una cartolina promessa.' },
  { id: 'giorno-nostro', label: 'Un giorno tutto vostro', rarity: 'non comune', key: 'cal.altro', blurb: 'Una data che conoscete solo voi, segnata col cuore.' },
];

// La storia a capitoli (tappa 24, js/features/story.js): una carta esclusiva per capitolo, a tutti e due quando ritirate il premio.
// Nel catalogo: id 'storia:<n>', set 'storia', kind 'momento' (così raccoglitore, regali e "creare" le trattano come i momenti:
// si guadagnano vivendo, l'unica copia non si regala), moment 'storia-<n>', chapter n, noPack: true. Rarità crescente.
export const STORY_CARDS = [
  { n: 1, label: 'La mappa strappata', rarity: 'raro', blurb: 'Sotto il cuscino, un foglio piegato in quattro: è cominciato tutto così.' },
  { n: 2, label: 'Il bosco dei sussurri', rarity: 'raro', blurb: 'Un riccio con gli occhiali e foglie che parlano piano.' },
  { n: 3, label: 'Il lago delle lucciole', rarity: 'epico', blurb: 'Di sera, sull\'acqua ferma, mille puntini d\'oro ritrovano la strada.' },
  { n: 4, label: 'La panetteria incantata', rarity: 'epico', blurb: 'Uno rompe le uova, l\'altro mescola: la ricetta che riesce solo in due.' },
  { n: 5, label: 'Il mercato dei mille colori', rarity: 'epico', blurb: 'Un seme stretto nella zampa, come un segreto.' },
  { n: 6, label: 'La collina del vento', rarity: 'rarissimo', blurb: 'Una spinta da una parte, una dall\'altra, e l\'aquilone vola.' },
  { n: 7, label: 'La grotta dei sogni', rarity: 'rarissimo', blurb: 'Una ninna nanna, una buonanotte scritta piano e lucine nel buio.' },
  { n: 8, label: 'Il tesoro del nido', rarity: 'leggendario', blurb: 'Nel baule, uno specchio. E nello specchio, voi.' },
];

// L'elenco completo, in ordine di album. id: 'sp:<specie>:<versione>', 'luogo:<id>', 'momento:<id>', 'storia:<n>'.
let _list = null;
export function cardList() {
  if (_list) return _list;
  const out = [];
  const spIds = Object.keys(S.SPECIES);
  for (const v of VARIANTS) for (const sp of spIds) {
    out.push({ id: `sp:${sp}:${v}`, kind: 'specie', species: sp, variant: v, rarity: speciesCardRarity(sp, v),
      label: S.SPECIES[sp].label, set: v === 'base' ? 'specie' : v, secret: !!S.SPECIES[sp].secret });
  }
  for (const p of PLACES) out.push({ id: `luogo:${p.id}`, kind: 'luogo', place: p.id, rarity: p.rarity, label: p.label, blurb: p.blurb, set: 'luoghi' });
  for (const m of MOMENTS) out.push({ id: `momento:${m.id}`, kind: 'momento', moment: m.id, rarity: m.rarity, label: m.label, blurb: m.blurb, key: m.key, set: 'momenti', secret: !!m.secret, noPack: true });
  for (const c of STORY_CARDS) out.push({ id: `storia:${c.n}`, kind: 'momento', moment: `storia-${c.n}`, chapter: c.n, story: true, rarity: c.rarity, label: c.label, blurb: c.blurb, key: `story.${c.n}`, set: 'storia', secret: false, noPack: true });
  out.forEach((c, i) => { c.n = i + 1; });
  _list = out;
  return out;
}
export const SETS = [
  { id: 'specie', label: 'Le specie' }, { id: 'holo', label: 'Olografiche' }, { id: 'arte', label: 'Arte speciale' },
  { id: 'luoghi', label: 'I luoghi' }, { id: 'momenti', label: 'I vostri momenti' }, { id: 'storia', label: 'La storia' },
];
export function cardById(id) { return cardList().find(c => c.id === id) || null; }
export const TOTAL = () => cardList().length;

// ---------- 2) le regole ----------
// Bustine del giorno, polvere di stelle, creare, regalare, momenti (contratto: js/features/collection.md, "Regole" ed "Eventi").
//
// STATO (pigro, robusto ai salvataggi vecchi: se manca, valgono i valori di default):
//   s.collection = { seq, by: { [pid]: { cards: { [id]: copie }, dust, day, free, bonus, opened, gifts, seen } }, log: [...] }
//   - free / bonus: 1 se quella bustina del giorno `day` è già stata aperta (0 = ancora da aprire). Al giorno nuovo si azzerano.
//   - seen: l'ultimo `n` del registro che questo giocatore ha già visto (azione `collection.seen`).
//   - log (max 40, il più vecchio esce): { n, t, kind, pid, cards: [id], to?, pids? }
//       open    { pid, cards: [5 id] }          craft { pid, cards: [id] }
//       gift    { pid: chi regala, to: chi riceve, cards: [id] }
//       momento { pid: null, pids: [chi l'ha ricevuta], cards: [id] }
//     `n` cresce sempre (s.collection.seq): serve all'interfaccia per sapere cosa c'è di nuovo.
//
// EVENTI per l'interfaccia:
//   - Le azioni arrivano come ogni azione dei moduli: { type: 'collection.open'|'collection.craft'|'collection.gift'|'collection.seen',
//     by, result, args, at } in onEvent(ev, ui, mine). Il regalo: ev.result = { ok, say, anim, id, from, to, fresh, rarity }:
//     l'altro telefono lo riconosce con `!mine && ev.result.to === ui.me.pid` (e riceve anche una notifica push se è chiuso).
//   - Le carte momento arrivano da sole (dopo una nascita, una prima ricetta…, dentro l'azione di un altro modulo o nel tick):
//     non hanno un evento loro. Per quelle (e per i regali arrivati a telefono chiuso) c'è `unseen(s, pid)` → le voci del registro
//     che riguardano quel giocatore (regali a lui, momenti suoi) con n > seen; `ui.act('collection.seen', { n })` le segna viste.
//
// Le azioni delle carte non danno esperienza (`noXp`, registrato in js/features/index.js), ma open/craft/gift non sono
// "quiet" per il server: così si salvano subito e il regalo può mandare la notifica push all'altro.

// Polvere di stelle per ogni doppione (la copia resta: si può regalare). Creare costa RULES.craftMult volte tanto.
export const DUST = { comune: 1, 'non comune': 2, raro: 5, epico: 12, rarissimo: 24, leggendario: 60 };
// Le bustine: 5 carte. Pesi per fascia (R.roll), dettagli e tempi in BALANCE.md ("Carte").
export const PACK = {
  size: 5,
  slots: [
    { comune: 64, 'non comune': 36 },                                         // 1-3: la fascia comune/non comune
    { comune: 64, 'non comune': 36 },
    { comune: 64, 'non comune': 36 },
    { raro: 84, epico: 14, rarissimo: 2 },                                    // 4: almeno rara
    { 'non comune': 32, raro: 40, epico: 20, rarissimo: 6, leggendario: 2 }, // 5: lo slot fortunato
  ],
};
export const RULES = { daily: 1, bonus: 1, craftMult: 20, logMax: 40, maxCopies: 99 };

const no = (say, anim = 'neutral') => S.res(false, say, anim);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isPlayer = (s, pid) => typeof pid === 'string' && isObj(s.players) && Object.prototype.hasOwnProperty.call(s.players, pid);
const partnerOf = (s, pid) => Object.keys(s.players || {}).find(id => id !== pid) || null;
const today = (s, t) => S.dateKey(t, s.tz);

export const dustValue = (rarity) => DUST[R.norm(rarity)] || DUST.comune;
export const craftCost = (rarity) => dustValue(rarity) * RULES.craftMult;

const EMPTY = Object.freeze({ cards: Object.freeze({}), dust: 0, day: null, free: 0, bonus: 0, opened: 0, gifts: 0, seen: 0 });

// Lo stato del modulo, creato o riparato (salvataggi vecchi o rovinati).
function ensure(s) {
  if (!isObj(s.collection)) s.collection = {};
  const C = s.collection;
  if (!isObj(C.by)) C.by = {};
  if (!Array.isArray(C.log)) C.log = [];
  if (!(C.seq >= 0)) C.seq = C.log.reduce((m, e) => Math.max(m, (e && e.n) || 0), 0);
  return C;
}
function mine(s, pid) {
  const C = ensure(s);
  let b = C.by[pid];
  if (!isObj(b)) b = C.by[pid] = {};
  if (!isObj(b.cards)) b.cards = {};
  for (const k of ['dust', 'free', 'bonus', 'opened', 'gifts', 'seen']) if (!(b[k] >= 0)) b[k] = 0;
  if (typeof b.day !== 'string') b.day = null;
  return b;
}
function addLog(s, entry) {
  const C = ensure(s);
  C.seq += 1;
  C.log.push({ n: C.seq, ...entry });
  if (C.log.length > RULES.logMax) C.log.splice(0, C.log.length - RULES.logMax);
  return C.seq;
}
const countOf = (b, id) => (b && b.cards && b.cards[id] > 0 ? b.cards[id] : 0);
function addCard(b, id) { b.cards[id] = Math.min(RULES.maxCopies, countOf(b, id) + 1); }

// Sola lettura: lo stato di un giocatore, con i valori di default (non modificarlo).
export function collectionOf(s, pid) {
  const b = s && isObj(s.collection) && isObj(s.collection.by) ? s.collection.by[pid] : null;
  if (!isObj(b)) return EMPTY;
  return {
    cards: isObj(b.cards) ? b.cards : EMPTY.cards, dust: b.dust >= 0 ? b.dust : 0, day: typeof b.day === 'string' ? b.day : null,
    free: b.free ? 1 : 0, bonus: b.bonus ? 1 : 0, opened: b.opened >= 0 ? b.opened : 0, gifts: b.gifts >= 0 ? b.gifts : 0, seen: b.seen >= 0 ? b.seen : 0,
  };
}
// Quante copie di una carta ha quel giocatore (0 se nessuna).
export const countIn = (s, pid, id) => countOf(collectionOf(s, pid), id);

// ---------- la specie segreta: è già nata in questo nido? ----------
// Le nascite stanno in s.life.species[id].n (js/features/life.js); per i nidi di prima guardo anche cucciolo, tombe e case.
export function bornHere(s, spId) {
  if (!s || !S.SPECIES[spId]) return false;
  const L = s.life && isObj(s.life.species) ? s.life.species[spId] : null;
  if (L && L.n > 0) return true;
  if (s.pet && s.pet.species === spId) return true;
  if (Array.isArray(s.graves) && s.graves.some(g => g && g.species === spId)) return true;
  if (s.life && Array.isArray(s.life.homes) && s.life.homes.some(h => h && h.species === spId)) return true;
  return false;
}
// La carta può uscire da una bustina (o essere creata) in questo nido? Mai i momenti, mai la segreta non ancora nata.
export function packable(s, card) {
  if (!card || card.noPack || card.kind === 'momento') return false;
  if (card.secret && card.kind === 'specie' && !bornHere(s, card.species)) return false;
  return true;
}
export const craftable = (s, id) => packable(s, cardById(id));
export const packPool = (s) => cardList().filter(c => packable(s, c));

// ---------- bustine del giorno ----------
// La bustina bonus: oggi vi siete presi cura di lui tutti e due (s.careDay di sim.js, o il bonus di coppia di life.js).
export function bonusUnlocked(s, t) {
  const ids = Object.keys(s.players || {});
  if (ids.length < 2) return false;
  const day = today(s, t), cd = s.careDay || {};
  if (ids.every(id => cd[id] === day)) return true;
  const L = s.life && s.life.day;
  return !!(L && L.key === day && L.duo);
}
// La prossima mezzanotte della coppia (fuso s.tz), quando tornano le bustine.
export function nextReset(s, t) {
  const day = today(s, t);
  const m = Math.floor(t / S.MIN) * S.MIN;
  let next = m - Math.round(S.hourOf(t, s.tz) * 60) * S.MIN + S.DAY;
  for (let i = 0; i < 3 && today(s, next - S.HOUR) !== day; i++) next -= S.HOUR; // ora legale
  for (let i = 0; i < 3 && today(s, next) === day; i++) next += S.HOUR;
  return next;
}
// { free, bonus, nextAt, bonusWaiting }: le bustine ancora da aprire oggi (0|1 ciascuna); nextAt = la prossima mezzanotte;
// bonusWaiting = la bustina bonus di oggi non è ancora sbloccata (manca la cura di uno dei due, o manca l'altro giocatore).
export function packsLeft(s, t, pid) {
  const b = collectionOf(s, pid), day = today(s, t), fresh = b.day !== day;
  const usedFree = fresh ? 0 : b.free, usedBonus = fresh ? 0 : b.bonus;
  const unlocked = bonusUnlocked(s, t), ok = isPlayer(s, pid);
  return {
    free: ok && !usedFree ? RULES.daily : 0,
    bonus: ok && unlocked && !usedBonus ? RULES.bonus : 0,
    nextAt: nextReset(s, t),
    bonusWaiting: ok && !usedBonus && !unlocked,
  };
}

// Le 5 carte (solo S.rnd: uguali su server e telefoni). Mai due volte la stessa carta nella stessa bustina.
export function rollPack(s) {
  const pool = packPool(s), tiers = {};
  for (const c of pool) (tiers[R.norm(c.rarity)] = tiers[R.norm(c.rarity)] || []).push(c);
  const chosen = new Set(), out = [];
  for (const w of PACK.slots) {
    const want = R.roll(S.rnd(s), w);
    const i = R.ORDER.indexOf(want);
    // se la fascia è vuota (o già tutta presa): prima giù (più comune), poi su
    const tryOrder = [...R.ORDER.slice(0, i + 1).reverse(), ...R.ORDER.slice(i + 1)];
    let list = null;
    for (const k of tryOrder) { const l = (tiers[k] || []).filter(c => !chosen.has(c.id)); if (l.length) { list = l; break; } }
    if (!list) list = pool;
    const c = list[Math.floor(S.rnd(s) * list.length)];
    chosen.add(c.id);
    out.push(c);
  }
  // dalla meno rara alla più rara (la sorpresa alla fine); a parità, l'ordine dell'album
  out.sort((a, b) => R.rank(a.rarity) - R.rank(b.rarity) || a.n - b.n);
  return out.map(c => c.id);
}

function open(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  if (args != null && !isObj(args)) return no('Richiesta non valida.');
  const b = mine(s, by), day = today(s, t);
  if (b.day !== day) { b.day = day; b.free = 0; b.bonus = 0; }
  let which = null;
  if (!b.free) which = 'free';
  else if (!b.bonus && bonusUnlocked(s, t)) which = 'bonus';
  if (!which) {
    return no(!b.bonus && Object.keys(s.players).length >= 2
      ? 'Per oggi basta: la bustina bonus arriva quando vi siete presi cura di lui tutti e due.'
      : 'Le bustine di oggi sono finite: torna domani!');
  }
  b[which] = 1;
  const cards = rollPack(s), fresh = [];
  let dust = 0;
  for (const id of cards) {
    if (countOf(b, id) > 0) dust += dustValue(cardById(id).rarity);
    else fresh.push(id);
    addCard(b, id);
  }
  b.dust += dust;
  b.opened += 1;
  addLog(s, { t, kind: 'open', pid: by, cards: cards.slice() });
  S.firstTime(s, 'carte', t, 'La prima bustina di carte');
  const best = cards.map(cardById).reduce((m, c) => (R.rank(c.rarity) > R.rank(m.rarity) ? c : m));
  if (best.rarity === R.LEGENDARY) S.firstTime(s, 'carte.leggendaria', t, `Una carta leggendaria: ${best.label}`);
  const left = packsLeft(s, t, by);
  const say = fresh.length ? (fresh.length === 1 ? 'Una carta nuova!' : `${fresh.length} carte nuove!`) : 'Tutti doppioni: polvere di stelle!';
  return S.res(true, say, R.rank(best.rarity) >= 3 ? 'love' : 'happy',
    { cards, fresh, dust, which, best: best.id, left: { free: left.free, bonus: left.bonus } });
}

// ---------- creare con la polvere di stelle ----------
// { ok, cost, why }: why = il motivo (in italiano) quando non si può.
export function craftCheck(s, pid, id) {
  const c = typeof id === 'string' ? cardById(id) : null;
  if (!c) return { ok: false, cost: 0, why: 'Questa carta non esiste.' };
  const cost = craftCost(c.rarity);
  if (!isPlayer(s, pid)) return { ok: false, cost, why: 'Non fai parte di questo nido.' };
  if (c.kind === 'momento' || c.noPack) return { ok: false, cost, why: 'I momenti non si creano: si vivono.' };
  if (!packable(s, c)) return { ok: false, cost, why: 'Questa carta è ancora un segreto.' };
  const b = collectionOf(s, pid);
  if (countOf(b, c.id) > 0) return { ok: false, cost, why: 'Ce l\'hai già.' };
  if (b.dust < cost) return { ok: false, cost, why: `Servono ${cost} di polvere di stelle (ne hai ${b.dust}).` };
  return { ok: true, cost, why: null };
}
export const canCraft = (s, pid, id) => craftCheck(s, pid, id).ok;

function craft(s, t, args, by) {
  if (!isObj(args) || typeof args.id !== 'string') return no('Quale carta?');
  const ck = craftCheck(s, by, args.id);
  if (!ck.ok) return no(ck.why);
  const b = mine(s, by), c = cardById(args.id);
  b.dust -= ck.cost;
  addCard(b, c.id);
  addLog(s, { t, kind: 'craft', pid: by, cards: [c.id] });
  return S.res(true, `${c.label}: creata con la polvere di stelle!`, 'love', { id: c.id, cost: ck.cost, dust: b.dust, rarity: c.rarity });
}

// ---------- regalare una copia all'altro ----------
// { ok, to, why }. Si regala una copia se ne hai almeno 2, oppure l'unica se non è un momento. Il regalo non fa polvere.
export function giftCheck(s, pid, id) {
  const c = typeof id === 'string' ? cardById(id) : null;
  if (!c) return { ok: false, to: null, why: 'Questa carta non esiste.' };
  if (!isPlayer(s, pid)) return { ok: false, to: null, why: 'Non fai parte di questo nido.' };
  const to = partnerOf(s, pid);
  if (!to) return { ok: false, to: null, why: 'Nel nido non c\'è ancora nessuno a cui regalarla.' };
  const n = countIn(s, pid, c.id);
  if (n < 1) return { ok: false, to, why: 'Non ce l\'hai.' };
  if (n < 2 && c.kind === 'momento') return { ok: false, to, why: 'Il vostro momento resta anche tuo.' };
  return { ok: true, to, why: null };
}
export const canGift = (s, pid, id) => giftCheck(s, pid, id).ok;

function gift(s, t, args, by) {
  if (!isObj(args) || typeof args.id !== 'string') return no('Quale carta?');
  const ck = giftCheck(s, by, args.id);
  if (!ck.ok) return no(ck.why);
  const c = cardById(args.id), from = mine(s, by), dest = mine(s, ck.to);
  from.cards[c.id] = countOf(from, c.id) - 1;
  if (!from.cards[c.id]) delete from.cards[c.id];
  const fresh = countOf(dest, c.id) === 0;
  addCard(dest, c.id);
  from.gifts += 1;
  addLog(s, { t, kind: 'gift', pid: by, to: ck.to, cards: [c.id] });
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha regalato una carta a ${S.whoName(s, ck.to) || 'qualcuno'}: ${c.label}.`, 'cards', by);
  S.firstTime(s, 'carte.regalo', t, 'La prima carta regalata');
  return S.res(true, `Regalata a ${S.whoName(s, ck.to) || 'l\'altro'}!`, 'love', { id: c.id, from: by, to: ck.to, fresh, rarity: c.rarity });
}

// ---------- novità da mostrare (regali ricevuti, momenti) ----------
// Le voci del registro per pid non ancora viste: regali a lui e momenti suoi (le sue bustine e creazioni no).
export function unseen(s, pid) {
  const C = s && isObj(s.collection) ? s.collection : null;
  if (!C || !Array.isArray(C.log)) return [];
  const seen = collectionOf(s, pid).seen;
  return C.log.filter(e => e && e.n > seen && ((e.kind === 'gift' && e.to === pid) || (e.kind === 'momento' && Array.isArray(e.pids) && e.pids.includes(pid))));
}
function seenAct(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  if (args != null && !isObj(args)) return no('Richiesta non valida.');
  if (args && args.n !== undefined && !(Number.isInteger(args.n) && args.n >= 0)) return no('Richiesta non valida.');
  const C = ensure(s), b = mine(s, by);
  const n = args && args.n !== undefined ? args.n : C.seq;
  b.seen = Math.max(b.seen, Math.min(n, C.seq));
  return S.res(true, '', 'neutral', { seen: b.seen });
}

// ---------- i momenti: arrivano a tutti e due, una volta sola ----------
function momentDone(s, m) {
  if (s.firsts && s.firsts[m.key]) return true;
  // 'nascita': appena c'è (o c'è stato) un cucciolo nato, anche nei nidi di prima
  if (m.id === 'nascita') return !!(s.pet || (Array.isArray(s.graves) && s.graves.length) || (s.life && Array.isArray(s.life.homes) && s.life.homes.length));
  return false;
}
// Controllo leggerissimo (gira a ogni minuto simulato): rifà il giro solo se è cambiato qualcosa (album, giocatori, cucciolo).
// La cache è solo un'ottimizzazione in memoria: il risultato non dipende da lei.
const _sig = new WeakMap();
export function grantMoments(s, t) {
  if (!s || !isObj(s.players)) return [];
  const ids = Object.keys(s.players);
  if (!ids.length) return [];
  const sig = `${isObj(s.firsts) ? Object.keys(s.firsts).length : 0}:${ids.join(',')}:${s.pet ? 1 : 0}:${(s.graves || []).length}`;
  const prev = _sig.get(s);
  if (prev && prev.sig === sig && prev.c === s.collection) return [];
  const got = [];
  for (const m of MOMENTS) {
    if (!momentDone(s, m)) continue;
    const id = `momento:${m.id}`;
    const need = ids.filter(pid => countIn(s, pid, id) === 0);
    if (!need.length) continue;
    for (const pid of need) addCard(mine(s, pid), id);
    addLog(s, { t, kind: 'momento', pid: null, pids: need, cards: [id] });
    S.log(s, t, `Una carta nuova nell'album dei vostri momenti: ${m.label}`, 'cards');
    got.push(id);
  }
  _sig.set(s, { sig, c: s.collection });
  return got;
}

// ---------- la storia a capitoli: la carta del capitolo a tutti i giocatori (una copia, una volta sola) ----------
// La chiama js/features/story.js quando si ritira il premio (e per chi arriva dopo). Registro: { kind: 'storia', pid: chi ha
// ritirato o null, pids: chi l'ha ricevuta, cards: [id] } (non compare in unseen(): la festa la fa la mappa della storia).
// Ritorna { id, pids } (pids vuoto se l'avevano già tutti) o null se la carta non esiste.
export function grantStory(s, t, n, by) {
  const id = `storia:${n}`, c = cardById(id);
  if (!c || !s || !isObj(s.players)) return null;
  const need = Object.keys(s.players).filter(pid => countIn(s, pid, id) === 0);
  if (!need.length) return { id, pids: [] };
  for (const pid of need) addCard(mine(s, pid), id);
  addLog(s, { t, kind: 'storia', pid: isPlayer(s, by) ? by : null, pids: need, cards: [id] });
  S.log(s, t, `Una carta nuova nell'album della storia: ${c.label}`, 'cards');
  return { id, pids: need };
}

// ---------- progressi ----------
// { have, total, bySet: { [set]: { have, total } } }: carte diverse possedute (i momenti e la segreta contano nel totale).
export function progress(s, pid) {
  const b = collectionOf(s, pid), bySet = {};
  for (const st of SETS) bySet[st.id] = { have: 0, total: 0 };
  let have = 0;
  for (const c of cardList()) {
    const k = bySet[c.set] || (bySet[c.set] = { have: 0, total: 0 });
    k.total++;
    if (countOf(b, c.id) > 0) { k.have++; have++; }
  }
  return { have, total: TOTAL(), bySet };
}

// ---------- notifiche push (all'altro, se non ha l'app aperta) ----------
function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type === 'collection.gift' && r.ok && r.to && others.includes(r.to)) {
    const c = cardById(r.id);
    return [{ pid: r.to, title: 'Una carta per te!', body: `${S.whoName(s, ev.by) || 'Qualcuno'} ti ha regalato ${c ? `${c.label} (${R.label(c.rarity)})` : 'una carta'}.`, tag: 'cards' }];
  }
  return [];
}

export default {
  id: 'collection',
  actions: { open, craft, gift, seen: seenAct },
  quiet: ['seen'],
  noXp: ['open', 'craft', 'gift', 'seen'],   // niente esperienza (js/features/index.js le mette in life.QUIET)
  tick(s, t) { grantMoments(s, t); },
  onAction(s, t) { grantMoments(s, t); },
  onHatch(s, t) { grantMoments(s, t); },
  notify,
};
