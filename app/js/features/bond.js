// Modulo "bond": i livelli di legame con ciascuno di voi e, molto più avanti, le generazioni.
// Regole pure (server e telefoni): niente Math.random né Date.now, solo S.rnd(s) e t.
//
// Stato in s.bond (resta anche tra una generazione e l'altra):
//   lv[pid] = { max, cur, at: { 1: t, … }, ack, nick, nickAt }   max = livello sbloccato (non si perde),
//             cur = livello di adesso (con isteresi), ack = ultimo livello già festeggiato su quel telefono
//   gift[pid] = 'AAAA-MM-GG'   ultimo regalo del mattino
//   offer = { at, yes: { pid: t } } | null   l'uovo trovato nel giardino, in attesa dei due sì
//   offerDay, nextOfferAt, lastOfferAt
//   family = { mark, tint } | null   il segno di famiglia, uguale per tutti i discendenti
//   elders = [{ name, species, form, bornAt, since, until, gen, traits, tricks, fav }]
import * as S from '../sim.js';
import { TRICKS } from './tricks.js';

export const LEVELS = [
  { n: 1, at: 50, key: 'segue', label: 'Ti segue', text: 'Quando non ha niente da fare, ti viene vicino e ti guarda.' },
  { n: 2, at: 80, key: 'regalo', label: 'Il regalo del mattino', text: 'La prima volta che apri Nido ogni giorno (meglio di mattina) trovi una sorpresa.' },
  { n: 3, at: 100, key: 'nomignolo', label: 'Un nomignolo solo per te', text: 'Scegli come ti chiama: lo usa solo con te.' },
];
export const RULES = {
  hysteresis: 8,            // si scende di livello solo sotto la soglia meno 8
  giftFrom: 6,              // il regalo del mattino non si apre prima delle 6
  offerMinAge: 60,          // giorni
  offerMinBond: 60,
  offerCooldown: 30 * S.DAY,
  offerChance: 0.12,        // una prova al giorno, di giorno
  offerTtl: 10 * S.DAY,     // poi l'uovo torna a nascondersi, senza fretta
  sameSpecies: 0.7,
  trickCarry: 30,
  offerOff: true,           // dalla tappa 14 il nuovo uovo arriva dal matrimonio (js/features/life.js), non dal giardino
  shownElders: 3,
};
export const MARKS = ['stella', 'cuore', 'luna', 'fiore', 'goccia'];
export const TINTS = ['#ffc23d', '#ff8fa8', '#8a5cf6', '#3d7bff', '#2fa36b', '#f08a24'];
export const NICK_IDEAS = ['Pulcino', 'Stellina', 'Orsetto', 'Biscottino', 'Patatino', 'Cuoricino', 'Fagiolino', 'Tesoro'];
const ORD = ['', 'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava', 'nona', 'decima'];

const blankLv = () => ({ max: 0, cur: 0, at: {}, ack: 0, nick: null, nickAt: 0 });
function ensure(s) {
  const b = s.bond = (s.bond && typeof s.bond === 'object') ? s.bond : {};
  b.lv = b.lv || {};
  b.gift = b.gift || {};
  b.elders = b.elders || [];
  if (b.offer === undefined) b.offer = null;
  if (b.family === undefined) b.family = null;
  b.nextOfferAt = b.nextOfferAt || 0;
  b.lastOfferAt = b.lastOfferAt || 0;
  if (b.offerDay === undefined) b.offerDay = null;
  return b;
}
const lvOf = (b, pid) => (b.lv[pid] = b.lv[pid] || blankLv());

// ---------- lettura (anche per l'interfaccia, senza toccare lo stato) ----------

// Livello dato un legame e il livello di prima (isteresi: non si sfarfalla intorno alla soglia).
export function levelFor(bond, cur = 0) {
  let l = 0;
  for (const L of LEVELS) if (bond >= L.at || (cur >= L.n && bond >= L.at - RULES.hysteresis)) l = L.n;
  return l;
}
export function levelOf(s, pid) {
  const lv = (s.bond && s.bond.lv && s.bond.lv[pid]) || blankLv();
  const bond = s.pet && s.pet.bond ? s.pet.bond[pid] : undefined;
  const next = LEVELS.find(L => L.n > lv.max) || null;
  return { max: lv.max, cur: lv.cur, ack: lv.ack, at: lv.at, nick: lv.nick, bond: bond ?? null, next, dropped: lv.cur < lv.max && bond !== undefined };
}
export const unlocked = (s, pid, n) => levelOf(s, pid).max >= n;
export function nickOf(s, pid) {
  const lv = s.bond && s.bond.lv && s.bond.lv[pid];
  return lv && lv.max >= 3 && lv.nick ? lv.nick : null;
}
export const eldersOf = (s) => (s.bond && s.bond.elders) || [];
export const offerOf = (s) => (s.bond && s.bond.offer) || null;
export const familyOf = (s) => (s.pet && s.pet.family) || null;
export function genOf(s) { return (s.pet && s.pet.family && s.pet.family.gen) || 1; }

// Il cibo preferito: tra quelli che la sua specie adora, quello che ha mangiato di più.
export function favFood(p) {
  if (!p) return null;
  const likes = (S.SPECIES[p.species] || { likes: [] }).likes;
  const eaten = p.eaten || {};
  const known = likes.filter(f => p.known && p.known[f] === 'like');
  const pool = known.length ? known : likes;
  return pool.slice().sort((a, b) => (eaten[b] || 0) - (eaten[a] || 0))[0] || null;
}
function learnedTricks(p) {
  const list = (p.tricks && p.tricks.list) || {};
  return TRICKS.filter(x => list[x.id] && list[x.id].learnedAt).map(x => x.id);
}

// Si può trovare l'uovo nel giardino? Adulto, almeno 60 giorni, tutti e due legati, niente proposte di recente.
export function offerEligible(s, t) {
  const p = s.pet, b = s.bond || {};
  if (s.phase !== 'pet' || !p || p.away || !p.form || p.sick) return false;
  if (t - p.bornAt < RULES.offerMinAge * S.DAY) return false;
  if (b.offer) return false;
  if (t < (b.nextOfferAt || 0) || t - (b.lastOfferAt || -Infinity) < RULES.offerCooldown) return false;
  const ids = Object.keys(s.players || {});
  if (ids.length < S.MAX_PLAYERS) return false;
  return ids.every(id => (p.bond[id] || 0) >= RULES.offerMinBond);
}

// ---------- livelli ----------

const LEVEL_LOG = [
  '',
  (pet, who) => `${pet} ora segue ${who} ovunque.`,
  (pet, who) => `${pet} ha deciso: ogni mattina un regalino per ${who}.`,
  (pet, who) => `${pet} vuole un nomignolo tutto per ${who}.`,
];

// Aggiorna i livelli di tutti e due. Chiamata a ogni minuto simulato, alle visite e nelle azioni del modulo.
export function sync(s, t) {
  const p = s.pet;
  if (!p || !p.bond) return [];
  const b = ensure(s), ups = [];
  for (const [pid, v] of Object.entries(p.bond)) {
    if (!s.players || !s.players[pid]) continue;
    const lv = lvOf(b, pid);
    lv.cur = levelFor(v, lv.cur);
    while (lv.max < lv.cur) {
      lv.max++;
      lv.at[lv.max] = t;
      const L = LEVELS[lv.max - 1], who = S.whoName(s, pid) || 'qualcuno';
      S.log(s, t, LEVEL_LOG[lv.max](p.name, who), 'bond', pid);
      S.firstTime(s, `bond.lv${lv.max}.${pid}`, t, `${who} e ${p.name}: ${L.label}`);
      ups.push({ pid, n: lv.max });
    }
  }
  return ups;
}

// ---------- regalo del mattino (livello 2) ----------

function morningGift(s, t, by) {
  const p = s.pet;
  if (s.phase !== 'pet' || !p || p.away || !s.players[by]) return null;
  const b = ensure(s);
  if (lvOf(b, by).max < 2) return null;
  if (S.hourOf(t, s.tz) < RULES.giftFrom) return null; // di notte no: lo trovi al risveglio
  const day = S.dateKey(t, s.tz);
  if (b.gift[by] === day) return null;
  b.gift[by] = day;
  const nick = nickOf(s, by), call = nick ? `, ${nick}` : '';
  const who = S.whoName(s, by);
  let text, what;
  if (S.rnd(s) < 0.55) {
    const n = 3 + Math.floor(S.rnd(s) * 4);
    S.earn(s, n);
    what = `${n} zampette`;
    const lines = [
      `Buongiorno${call}! ${p.name} ti ha lasciato ${n} zampette sul cuscino.`,
      `${p.name} ti aspettava: ha raccolto ${n} zampette solo per te.`,
      `Sorpresa${call}! ${n} zampette nascoste nella tua pantofola. Firmato: ${p.name}.`,
    ];
    text = lines[Math.floor(S.rnd(s) * lines.length)];
  } else {
    const likes = S.SPECIES[p.species].likes;
    const food = likes[Math.floor(S.rnd(s) * likes.length)], f = S.FOODS[food];
    s.pantry = s.pantry || {};
    s.pantry[food] = (s.pantry[food] || 0) + 1;
    what = f.label.toLowerCase();
    const lines = [
      `Buongiorno${call}! ${p.name} ha messo da parte ${f.the} per te: è in dispensa.`,
      `${p.name} ti ha lasciato ${f.the} in dispensa, con un biglietto a forma di cuore.`,
    ];
    text = lines[Math.floor(S.rnd(s) * lines.length)];
  }
  S.log(s, t, `${p.name} ha fatto il regalo del mattino a ${who}: ${what}.`, 'gift', by);
  S.firstTime(s, `bond.regalo.${by}`, t, `Il primo regalo del mattino per ${who}`);
  return text;
}

function onVisit(s, t, by) {
  if (s.phase !== 'pet' || !s.pet) return null;
  sync(s, t);
  return morningGift(s, t, by);
}

// ---------- azioni ----------

// Il telefono ha festeggiato il livello nuovo: lo segna (e l'altro riceve l'avviso).
function seen(s, t, args, by) {
  if (!by || !s.players[by]) return S.res(false, '', 'neutral');
  sync(s, t);
  const b = ensure(s), lv = lvOf(b, by);
  const n = Math.round(+args.n) || lv.max;
  if (n <= lv.ack || n > lv.max) return S.res(false, '', 'neutral');
  lv.ack = n;
  return S.res(true, '', 'love', { n, pid: by, level: LEVELS[n - 1].key });
}

export function cleanNick(name) {
  return String(name || '').replace(/[\u0000-\u001f<>"&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
}

// Il nomignolo: ciascuno sceglie solo il proprio, e solo con il legame al massimo (anche se poi cala, resta).
function nickname(s, t, args, by) {
  if (!by || !s.players[by]) return S.res(false, 'Non fai parte di questo nido.', 'neutral');
  if (args.pid && args.pid !== by) return S.res(false, 'Il nomignolo lo sceglie ciascuno per sé.', 'neutral');
  sync(s, t);
  const b = ensure(s), lv = lvOf(b, by);
  if (lv.max < 3) return S.res(false, 'Il nomignolo arriva quando il vostro legame è al massimo.', 'neutral');
  const nick = cleanNick(args.name);
  const pet = s.pet ? s.pet.name : 'Il cucciolo';
  const who = S.whoName(s, by);
  if (!nick) {
    lv.nick = null; lv.nickAt = t;
    return S.res(true, `Va bene, ti chiamo ${who}.`, 'happy', { nick: null });
  }
  if (nick === lv.nick) return S.res(true, `Ma certo, ${nick}!`, 'love', { nick });
  lv.nick = nick; lv.nickAt = t;
  S.log(s, t, `${pet} ha un nomignolo per ${who}: ${nick}.`, 'bond', by);
  S.firstTime(s, `bond.nick.${by}`, t, `Il nomignolo di ${who}: ${nick}`);
  return S.res(true, `${nick}! Mi piace tantissimo.`, 'love', { nick });
}

// Dire di sì all'uovo del giardino. Servono tutti e due: il primo sì aspetta il secondo.
function accept(s, t, args, by) {
  const b = ensure(s), o = b.offer;
  if (!by || !s.players[by]) return S.res(false, 'Non fai parte di questo nido.', 'neutral');
  if (!o) return S.res(false, 'Nel giardino non c\'è nessun uovo, per ora.', 'neutral');
  if (s.phase !== 'pet' || !s.pet) return S.res(false, 'Adesso non si può.', 'neutral');
  if (s.pet.away) return S.res(false, 'Aspettate che torni a casa.', 'neutral');
  if (o.yes[by]) return S.res(false, 'Hai già detto di sì: manca solo l\'altro.', 'neutral', { step: 'waiting', yes: Object.keys(o.yes) });
  o.yes[by] = t;
  const ids = Object.keys(s.players);
  const name = s.pet.name;
  if (!ids.every(id => o.yes[id])) {
    S.log(s, t, `${S.whoName(s, by)} ha detto di sì all'uovo del giardino. Manca solo un sì.`, 'bond', by);
    return S.res(true, 'Che bello! Ora manca solo l\'altro sì.', 'happy', { step: 'waiting', yes: Object.keys(o.yes) });
  }
  const elder = becomeElder(s, t);
  return S.res(true, `${name} è diventato il nonno di casa. Scaldate l'uovo insieme!`, 'love', { step: 'done', yes: ids, elder: elder.name, gen: elder.gen + 1 });
}

function decline(s, t, args, by) {
  const b = ensure(s);
  if (!by || !s.players[by]) return S.res(false, 'Non fai parte di questo nido.', 'neutral');
  if (!b.offer) return S.res(false, 'Nel giardino non c\'è nessun uovo, per ora.', 'neutral');
  b.offer = null;
  b.nextOfferAt = t + RULES.offerCooldown;
  const pet = s.pet ? s.pet.name : 'Il cucciolo';
  S.log(s, t, `"Non ancora", ha detto ${S.whoName(s, by)}. L'uovo resta nascosto nel giardino, al sicuro: ${pet} sta benissimo così.`, 'bond', by);
  return S.res(true, 'Va bene, niente fretta.', 'happy', { step: 'declined' });
}

// Il cucciolo diventa il nonno di casa: resta con voi, senza bisogni, e arriva un uovo con qualcosa di lui.
function becomeElder(s, t) {
  const b = ensure(s), p = s.pet;
  if (!b.family) b.family = { mark: MARKS[Math.floor(S.rnd(s) * MARKS.length)], tint: TINTS[Math.floor(S.rnd(s) * TINTS.length)] };
  const gen = (p.family && p.family.gen) || 1;
  const tricks = learnedTricks(p);
  const fav = favFood(p);
  const elder = {
    name: p.name, species: p.species, form: p.form || null, bornAt: p.bornAt, since: t, until: null, gen,
    traits: { mark: b.family.mark, tint: b.family.tint }, tricks, fav,
  };
  b.elders.push(elder);
  b.offer = null;
  b.lastOfferAt = t;
  b.nextOfferAt = t + RULES.offerCooldown;
  S.log(s, t, `${p.name} è diventato il nonno di casa: da oggi si riposa sul tappeto e guarda crescere il piccolo.`, 'birth');
  S.firstTime(s, 'bond.nonno', t, `${p.name} è diventato il nonno di casa`);
  S.layEgg(s, t);
  const same = S.rnd(s) < RULES.sameSpecies;
  if (same) s.egg.species = elder.species;
  s.egg.inherit = {
    from: elder.name, gen: gen + 1, species: same ? elder.species : null,
    traits: { ...elder.traits }, trick: tricks[0] || null, fav,
  };
  return elder;
}

// ---------- alla nascita: cosa passa dal nonno al piccolo ----------

function onHatch(s, t) {
  const inh = s.lastEgg && s.lastEgg.inherit;
  const p = s.pet;
  if (!inh || !p) return;
  p.family = { from: inh.from, gen: inh.gen || 2, mark: inh.traits && inh.traits.mark, tint: inh.traits && inh.traits.tint };
  if (inh.trick && TRICKS.some(x => x.id === inh.trick)) {
    // stessa forma di js/features/tricks.js (blank), con un po' di vantaggio
    p.tricks = p.tricks || { list: {}, coinDay: null, coins: 0 };
    p.tricks.list = p.tricks.list || {};
    p.tricks.list[inh.trick] = {
      p: RULES.trickCarry, best: RULES.trickCarry, last: 0, win: [], day: null, gain: 0, by: {}, ok: 0, tries: 0,
      learnedAt: null, rusty: false, inherited: true,
    };
  }
  if (inh.fav && S.FOODS[inh.fav]) {
    p.family.fav = inh.fav;
    const sp = S.SPECIES[p.species];
    if (sp.likes.includes(inh.fav)) p.known[inh.fav] = 'like';
  }
  S.log(s, t, `È nato ${p.name}, figlio di ${inh.from}.`, 'birth');
  const g = p.family.gen;
  S.firstTime(s, `bond.gen${g}`, t, `La ${ORD[g] || `${g}ª`} generazione`);
}

// ---------- ogni minuto simulato ----------

function tick(s, t) {
  sync(s, t);
  const b = s.bond;
  if (!b) return;
  if (b.offer) {
    if (t - b.offer.at > RULES.offerTtl) {
      b.offer = null;
      b.nextOfferAt = t + RULES.offerCooldown;
      S.log(s, t, `L'uovo del giardino si è nascosto di nuovo sotto le foglie. Nessuna fretta: ${s.pet.name} sta benissimo con voi.`, 'bond');
    }
    return;
  }
  if (RULES.offerOff || !offerEligible(s, t)) return;
  const h = S.hourOf(t, s.tz);
  if (h < 9 || h >= 20 || s.pet.asleep) return;
  const day = S.dateKey(t, s.tz);
  if (b.offerDay === day) return;
  b.offerDay = day;
  if (S.rnd(s) >= RULES.offerChance) return;
  b.offer = { at: t, yes: {} };
  S.log(s, t, `${s.pet.name} ha trovato un uovo nel giardino… Lo guarda, poi guarda voi.`, 'bond');
  S.firstTime(s, 'bond.uovo', t, 'L\'uovo trovato nel giardino');
}

// ---------- avvisi per l'altro ----------

const LEVEL_PUSH = [
  '',
  (pet, who) => `${pet} ora segue ${who} ovunque.`,
  (pet, who) => `${pet} prepara un regalo del mattino per ${who}.`,
  (pet, who) => `${pet} vuole dare un nomignolo a ${who}.`,
];
function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok) return [];
  const who = S.whoName(s, ev.by) || 'Qualcuno';
  if (ev.type === 'bond.seen' && s.pet && LEVEL_PUSH[r.n]) {
    return others.map(pid => ({ pid, title: 'Un legame speciale', body: LEVEL_PUSH[r.n](s.pet.name, who), tag: 'bond' }));
  }
  if (ev.type === 'bond.accept' && r.step === 'waiting' && s.pet) {
    return others.map(pid => ({ pid, title: `${s.pet.name} ha trovato un uovo`, body: `${who} ha detto di sì. Manca solo il tuo.`, tag: 'bond' }));
  }
  if (ev.type === 'bond.accept' && r.step === 'done') {
    return others.map(pid => ({ pid, title: 'Un uovo nuovo nel nido', body: `${r.elder} è diventato il nonno di casa. Scaldate l'uovo insieme.`, tag: 'bond' }));
  }
  return [];
}

export default {
  id: 'bond',
  actions: { seen, nickname, accept, decline },
  quiet: [],
  tick,
  notify,
  onHatch,
  onVisit,
};
