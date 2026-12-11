// Modulo "levels": si parte dalle basi e si cresce (tappa 27). Regole pure (server e telefoni): niente Date.now, niente Math.random.
// Contratto: js/features/levels.md. L'interfaccia (lucchetti "in arrivo", festa di sblocco, strada degli sblocchi) è in js/ui/levels.js.
//
// Le funzioni del gioco si aprono con il LIVELLO DEL NIDO (js/features/life.js: levelOf(s.life.nest), la somma dell'esperienza
// di tutti i cuccioli, che non si azzera mai: un cucciolo nuovo dopo il matrimonio non richiude niente) e, per poche, con una
// cosa propedeutica (needs: tre passeggiate per il lago, il lago per la collina, un trucco e un accessorio per le sfilate).
// Una funzione aperta non si richiude più: resta in s.levels.open con l'ora in cui si è aperta.
//
// STATO: s.levels = { v: 1, since, open: { [id]: t }, old? }
//   since = da quando il nido ha gli sblocchi (la creazione, o la prima lettura di un nido che c'era già)
//   old   = il nido c'era già: alla prima lettura si è aperto anche tutto quello che risultava usato
// Gli sblocchi valgono SOLO se s.levels esiste. Lo crea il server (server/core.js, Room.upgrade, chiamato da node.mjs e
// worker.js) per i nidi nuovi e per quelli di prima, alla prima lettura. Senza s.levels (i nidi di prova dei test vecchi,
// costruiti a mano) tutto resta aperto come prima.
//
// IL SERVER DECIDE: guard(s, t, type, args) rifiuta gentilmente le azioni di una funzione chiusa ("La palestra si apre al
// livello 6 del nido."), prima ancora di chiamare il modulo (server/core.js, S.actionGuards). L'interfaccia mostra la stessa
// cosa prima di provarci (lockOf, nextUnlocks).
import * as S from '../sim.js';
import { levelOf, xpFor } from './life.js';
import { isOut, isItem } from './home.js';

const has = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const firsts = (s, ...keys) => !!(s && isObj(s.firsts) && keys.some(k => has(s.firsts, k)));
const firstLike = (s, pre) => !!(s && isObj(s.firsts) && Object.keys(s.firsts).some(k => k.startsWith(pre)));
const cnt = (s, k) => (s && s.pet && isObj(s.pet.counts) && +s.pet.counts[k]) || 0;
const walks = (s) => (s && isObj(s.walk) && +s.walk.walks) || 0;
const place = (s, id) => (s && isObj(s.walk) && isObj(s.walk.places) && +s.walk.places[id]) || 0;
const keys = (o) => (isObj(o) ? Object.keys(o) : []);
const len = (a) => (Array.isArray(a) ? a.length : 0);
const truccoDone = (s) => firsts(s, 'trucco') || cnt(s, 'trucco') > 0;
// Il burraco si apre dopo una mano a blackjack (js/features/blackjack.js: stats.hands, o la prima volta dell'album).
const bjDone = (s) => firsts(s, 'blackjack') || !!(s && isObj(s.blackjack) && isObj(s.blackjack.stats) && +s.blackjack.stats.hands > 0);
const accessories = (s) => keys(s && s.wardrobe && s.wardrobe.owned).length;
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

// ---------- la tabella degli sblocchi (una sola; anche in BALANCE.md, "Livelli e sblocchi") ----------
// id, level, title (come nei menu), the (con l'articolo, dentro le frasi), pl (plurale: "si aprono"), hint (una riga),
// needs (le cose propedeutiche: desc per le frasi, left(s) = quante ne mancano, miss(n) = cosa manca, a parole).
// Il livello 1 è la base, sempre aperta: c'è nella tabella solo per la strada degli sblocchi.
// Curva (life.js, una coppia tipica ~110-140 punti al giorno): liv. 2 il primo giorno, 3 il secondo, 4 il terzo,
// 5 in 5 giorni, 6 in una settimana, 7 in 10 giorni, 8 in due settimane, 9 in 18 giorni, 10 in 3-4 settimane.
export const UNLOCKS = [
  { id: 'cibo', level: 1, title: 'La pappa', the: 'la pappa', hint: 'Dal pulsante Cibo: ognuno ha i suoi gusti.' },
  { id: 'bagno', level: 1, title: 'Il bagnetto', the: 'il bagnetto', hint: 'Schiuma e bolle, strofinando con il dito.' },
  { id: 'nanna', level: 1, title: 'La nanna', the: 'la nanna', hint: 'Luce spenta quando ha sonno.' },
  { id: 'coccole', level: 1, title: 'Le coccole', the: 'le coccole', pl: true, hint: 'Una carezza gentile nella stanza.' },
  { id: 'palla', level: 1, title: 'La palla', the: 'la palla', hint: 'Lanciatela: ve la riporta, anche sul telefono dell\'altro.' },
  { id: 'bacheca', level: 1, title: 'La bacheca', the: 'la bacheca', hint: 'Bigliettini per l\'altra persona, appesi nella stanza.' },
  { id: 'armadio', level: 1, title: 'L\'armadio', the: 'l\'armadio', hint: 'Cappellini, sciarpe e occhiali.' },
  { id: 'negozio', level: 1, title: 'Il negozio', the: 'il negozio', hint: 'Il mercato e gli accessori: si entra dalle zampette.' },
  { id: 'calendario', level: 1, title: 'Il calendario di coppia', the: 'il calendario di coppia', hint: 'Le vostre date, che lui festeggia con voi.' },
  { id: 'meteo', level: 1, title: 'Il meteo vero', the: 'il meteo vero', hint: 'La vostra città: alla finestra piove quando piove davvero.' },
  { id: 'missioni', level: 1, title: 'Feste e missioni', the: 'feste e missioni', pl: true, hint: 'Tre missioni a settimana e le feste dell\'anno.' },

  { id: 'cucina', level: 2, title: 'La cucina', the: 'la cucina', hint: 'Biscotti, zuppa e ricette da scoprire ai fornelli.' },
  { id: 'parco', level: 2, title: 'La passeggiata al parco', the: 'la passeggiata al parco', hint: 'Esce davvero e torna con un tesoro.' },
  { id: 'domanda', level: 2, title: 'La domanda del giorno', the: 'la domanda del giorno', hint: 'Una domanda per voi due ogni giorno, e i regali a sorpresa.' },

  { id: 'carte', level: 3, title: 'Le carte', the: 'le carte', pl: true, hint: 'Una bustina al giorno a testa e il raccoglitore.' },
  { id: 'bolle', level: 3, title: 'Le bolle di sapone', the: 'le bolle di sapone', pl: true, hint: 'Soffiate le bolle e lui salta per scoppiarle.' },
  { id: 'nascondino', level: 3, title: 'Nascondino', the: 'il nascondino', hint: 'Un biscotto da nascondere, o si nasconde lui.' },
  { id: 'panetteria', level: 3, title: 'La panetteria', the: 'la panetteria', hint: 'Una meta nuova per la passeggiata: profumo di pane.' },
  { id: 'blackjack', level: 3, title: 'Il blackjack', the: 'il blackjack', hint: 'Lui fa il banco: carta o stai, con fiches finte.' },

  { id: 'storia', level: 4, title: 'La storia a capitoli', the: 'la storia a capitoli', hint: 'Una mappa strappata e un capitolo a settimana.' },
  { id: 'orto', level: 4, title: 'L\'orto sul davanzale', the: 'l\'orto sul davanzale', hint: 'Semi da piantare e annaffiare: frutta e fiori.' },
  { id: 'casa', level: 4, title: 'Arredare la casa', the: 'la casa da arredare', hint: 'Letti, tappeti, piante, pareti e pavimenti.' },
  { id: 'foto', level: 4, title: 'Le foto ricordo', the: 'le foto ricordo', pl: true, hint: 'La macchina fotografica e l\'album.' },

  { id: 'cortile', level: 5, title: 'Il cortile', the: 'il cortile', hint: 'Altalena, piscinetta, sabbiera e animaletti di passaggio.' },
  { id: 'insieme', level: 5, title: 'Giochiamo insieme', the: 'i giochi in due', pl: true, hint: 'Torre di biscotti e memory, a turno dai due telefoni.' },
  { id: 'xilofono', level: 5, title: 'Il piccolo xilofono', the: 'il piccolo xilofono', hint: 'Suonate e lui balla.' },
  { id: 'corda', level: 5, title: 'Tira la corda', the: 'tira la corda', hint: 'Chi tira più forte? Anche in due.' },
  { id: 'lago', level: 5, title: 'Il lago', the: 'il lago', hint: 'Papere, sassi piatti e tesori che luccicano.',
    needs: [{ id: 'passeggiate', desc: 'dopo tre passeggiate', left: (s) => Math.max(0, 3 - walks(s)), miss: (n) => (n === 1 ? 'una passeggiata' : `${n} passeggiate`) }] },
  { id: 'burraco', level: 5, title: 'Il burraco', the: 'il burraco', hint: 'In tre con lui, o tu contro lui: più cresce, più gioca bene.',
    needs: [{ id: 'blackjack', desc: 'dopo una mano a blackjack', left: (s) => (bjDone(s) ? 0 : 1), miss: () => 'una mano a blackjack' }] },

  { id: 'palestra', level: 6, title: 'La palestra', the: 'la palestra', hint: 'Boxe, pesi, corda e corsa: più forte in due.' },
  { id: 'mercato', level: 6, title: 'Il mercato dei fiori', the: 'il mercato dei fiori', hint: 'Bancarelle, petali e campanelli.' },
  { id: 'trucchi', level: 6, title: 'I trucchi', the: 'i trucchi', pl: true, hint: 'Seduto, zampa, rotola: un po\' ogni giorno.' },

  { id: 'trucco', level: 7, title: 'Il trucco', the: 'il trucco allo specchio', hint: 'Fard, ombretto e brillantini sul suo musetto.' },

  { id: 'collina', level: 8, title: 'La collina', the: 'la collina', hint: 'Vento, aquiloni e il quartiere tutto sotto.',
    needs: [{ id: 'lago', desc: 'dopo una passeggiata al lago', left: (s) => (place(s, 'lago') > 0 ? 0 : 1), miss: () => 'una passeggiata al lago' }] },
  { id: 'vetrina', level: 8, title: 'La Vetrina Rarità', the: 'la Vetrina Rarità', hint: 'Pezzi rari che cambiano ogni settimana.' },

  { id: 'sfilate', level: 9, title: 'Le sfilate', the: 'le sfilate', pl: true, hint: 'Abito, trucco e musica in passerella: l\'altra persona vota.',
    needs: [
      { id: 'trucco', desc: 'dopo il primo trucco allo specchio', left: (s) => (truccoDone(s) ? 0 : 1), miss: () => 'un trucco allo specchio' },
      { id: 'accessorio', desc: 'con un accessorio nell\'armadio', left: (s) => (accessories(s) > 0 ? 0 : 1), miss: () => 'un accessorio nell\'armadio' },
    ] },
];
export const UNLOCK = Object.fromEntries(UNLOCKS.map((e, i) => [e.id, Object.assign(e, { i })]));
export const MAX_LEVEL = Math.max(...UNLOCKS.map(e => e.level));
// Quante cose "in arrivo" si mostrano con il lucchetto (le altre restano nascoste: niente schermo pieno di lucchetti).
export const SOON = 3;

// ---------- cosa risulta già usato (per i nidi che c'erano già) ----------
// Contatori del cucciolo, stato dei moduli, passeggiate per posto, prime volte dell'album (che non si azzerano mai).
const USED = {
  cucina: (s) => firsts(s, 'cook.prima', 'cook.pasticcio', 'cook.insieme') || firstLike(s, 'cook.base.') || cnt(s, 'cook') > 0,
  parco: (s) => walks(s) > 0 || firsts(s, 'walk'),
  domanda: (s) => firsts(s, 'duo.domanda', 'duo.regalo') || !!(isObj(s.duo) && (+s.duo.answered > 0 || len(s.duo.past) || len(s.duo.gifts))),
  carte: (s) => firsts(s, 'carte', 'carte.regalo') || keys(s.collection && s.collection.by).some(p => s.collection.by[p] && s.collection.by[p].opened),
  bolle: (s) => firsts(s, 'bolle') || cnt(s, 'bubbles') > 0,
  nascondino: (s) => firsts(s, 'nascondino') || cnt(s, 'hide') > 0,
  panetteria: (s) => place(s, 'panetteria') > 0 || firsts(s, 'walk.panetteria'),
  storia: (s) => !!(isObj(s.story) && (keys(s.story.steps).some(n => keys(s.story.steps[n]).length) || keys(s.story.seen).length || keys(s.story.done).length)),
  orto: (s) => firsts(s, 'garden.semina') || cnt(s, 'plant') > 0 || !!(isObj(s.garden) && ((Array.isArray(s.garden.pots) && s.garden.pots.some(Boolean)) || keys(s.garden.book).length)),
  casa: (s) => firsts(s, 'arredo') || !!(isObj(s.home) && +s.home.rev > 0),
  foto: (s) => firsts(s, 'foto') || !!(isObj(s.photos) && len(s.photos.list)),
  cortile: (s) => firsts(s, 'arredo.cortile') || !!(isObj(s.yard) && +s.yard.visits > 0) || cnt(s, 'yard') > 0,
  insieme: (s) => firsts(s, 'insieme.torre', 'insieme.memory') || !!(isObj(s.insieme) && isObj(s.insieme.played) && (s.insieme.played.torre || s.insieme.played.memory)),
  xilofono: (s) => firsts(s, 'xilofono') || cnt(s, 'xylo') > 0,
  corda: (s) => firsts(s, 'tug') || cnt(s, 'tug') > 0,
  lago: (s) => place(s, 'lago') > 0 || firsts(s, 'walk.lago'),
  palestra: (s) => firsts(s, 'gym', 'gym.gear') || cnt(s, 'gym') > 0,
  mercato: (s) => place(s, 'mercato') > 0 || firsts(s, 'walk.mercato'),
  trucchi: (s) => firsts(s, 'trucchi') || cnt(s, 'trick') > 0,
  trucco: (s) => truccoDone(s) || firsts(s, 'trucco.comprato') || keys(s.beauty && s.beauty.owned).length > 0,
  collina: (s) => place(s, 'collina') > 0 || firsts(s, 'walk.collina'),
  vetrina: (s) => firsts(s, 'negozio.vetrina') || keys(s.shop && s.shop.bought).some(w => len(s.shop.bought[w])),
  sfilate: (s) => firsts(s, 'sfilata') || cnt(s, 'sfilata') > 0 || !!(isObj(s.beauty) && len(s.beauty.shows)),
  blackjack: (s) => bjDone(s),
  burraco: (s) => firsts(s, 'burraco') || !!(isObj(s.burraco) && (isObj(s.burraco.g) || (isObj(s.burraco.played) && (+s.burraco.played.tre || +s.burraco.played.due)))),
};
export function used(s, id) {
  const f = USED[id];
  if (!f || !s) return false;
  try { return !!f(s); } catch { return false; }
}
// Altri moduli possono dire cosa tenere aperto in un nido di prima: (s) → [id] (es. events.js: le missioni della settimana
// già scelte, così nessuna resta bloccata). Si registrano all'import, senza che questo file li importi.
export const usedHooks = [];
function usedByHooks(s) {
  const out = new Set();
  for (const h of usedHooks) { try { for (const id of h(s) || []) if (UNLOCK[id]) out.add(id); } catch { /* un modulo non blocca la migrazione */ } }
  return out;
}

// ---------- il livello del nido ----------
export const nestXp = (s) => Math.max(0, +(s && isObj(s.life) && s.life.nest) || 0);
export const nestLevel = (s) => levelOf(nestXp(s));
// La barra verso un livello: { level, xp, from, to, k (0..1), left (punti che mancano) }.
// La barra va dal livello di adesso a quello dello sblocco.
export function progressTo(s, level) {
  const xp = nestXp(s), lv = levelOf(xp);
  const to = xpFor(level), from = xpFor(Math.min(lv, level));
  const k = lv >= level ? 1 : Math.max(0, Math.min(1, (xp - from) / Math.max(1, to - from)));
  return { level, xp, from, to, k, left: Math.max(0, Math.ceil(to - xp)) };
}

// ---------- aperto o chiuso ----------
export const active = (s) => !!(s && isObj(s.levels) && isObj(s.levels.open));
const needsLeft = (s, e) => (e.needs || []).map(n => { let left = 0; try { left = Math.max(0, +n.left(s) || 0); } catch { left = 0; } return { n, left }; }).filter(x => x.left > 0);
// Le condizioni ci sono adesso (livello del nido e cose propedeutiche)?
export function meets(s, id) {
  const e = typeof id === 'string' ? UNLOCK[id] : id;
  if (!e) return true;
  if (e.level > 1 && nestLevel(s) < e.level) return false;
  return !needsLeft(s, e).length;
}
// È aperta per questo nido? (senza s.levels: sempre; una volta aperta: per sempre)
export function unlocked(s, id) {
  if (!active(s)) return true;
  const e = UNLOCK[id];
  if (!e || e.level <= 1) return true;
  if (has(s.levels.open, id)) return true;
  return meets(s, e);
}
// Perché è chiusa: null se è aperta, altrimenti
// { id, title, level, levelOk, missing: ['2 passeggiate'], need ('Mancano 2 passeggiate'), say (la frase intera),
//   short ('Liv. 6', o cosa manca se il livello c'è già) }.
export function lockOf(s, id) {
  if (unlocked(s, id)) return null;
  const e = UNLOCK[id];
  const levelOk = nestLevel(s) >= e.level;
  const left = needsLeft(s, e);
  const missing = left.map(x => x.n.miss(x.left));
  const verb = e.pl ? 'si aprono' : 'si apre';
  const desc = (e.needs || []).map(n => n.desc).join(' e ');
  let say = levelOk
    ? `${cap(e.the)} ${verb} ${desc}.`
    : `${cap(e.the)} ${verb} al livello ${e.level} del nido${desc ? `, ${desc}` : ''}.`;
  if (missing.length) say += ` Manca: ${missing.join(' e ')}.`;
  const need = missing.length ? `${missing.length > 1 || /^[0-9]/.test(missing[0]) ? 'Mancano' : 'Manca'} ${missing.join(' e ')}` : '';
  return { id, title: e.title, the: e.the, pl: !!e.pl, level: e.level, levelOk, missing, need, say, short: levelOk && need ? need : `Liv. ${e.level}` };
}
// Le prossime funzioni da aprire (le chiuse, in ordine: prima quelle a cui manca solo una cosa propedeutica, poi per livello).
export function nextUnlocks(s, n = Infinity) {
  const out = [];
  for (const e of UNLOCKS) { const lk = lockOf(s, e.id); if (lk) out.push({ ...lk, i: e.i }); }
  out.sort((a, b) => (a.levelOk === b.levelOk ? 0 : a.levelOk ? -1 : 1) || a.level - b.level || a.i - b.i);
  return out.slice(0, n);
}
// Le prossime SOON funzioni: queste si vedono con il lucchetto morbido, le altre restano nascoste.
export const soonIds = (s, n = SOON) => new Set(nextUnlocks(s, n).map(x => x.id));
// Le funzioni aperte, con l'ora in cui si sono aperte (per la festa: since = quelle di prima non si festeggiano).
export function openList(s) {
  if (!active(s)) return [];
  const o = s.levels.open;
  return UNLOCKS.filter(e => e.level > 1 && has(o, e.id)).map(e => ({ id: e.id, at: +o[e.id] || 0, level: e.level, i: e.i }));
}

// ---------- il motore ----------
// Crea o ripara s.levels. La prima volta (nido nuovo, o nido di prima alla prima lettura del server) si apre la base,
// ciò che il livello e le cose propedeutiche permettono già e tutto ciò che risulta usato. Ritorna s.levels.
export function ensure(s, t) {
  if (!s || typeof s !== 'object') return null;
  if (!isObj(s.levels) || !isObj(s.levels.open)) {
    const prev = isObj(s.levels) ? s.levels : {};
    const old = !!s.pet || keys(s.firsts).length > 0 || len(s.graves) > 0;
    const L = s.levels = { v: 1, since: Number.isFinite(prev.since) ? prev.since : t, open: {} };
    if (old) L.old = true;
    const keep = usedByHooks(s);
    for (const e of UNLOCKS) if (e.level > 1 && (meets(s, e) || used(s, e.id) || keep.has(e.id))) L.open[e.id] = t;
  }
  const L = s.levels;
  L.v = 1;
  if (!Number.isFinite(L.since)) L.since = t;
  for (const k of Object.keys(L.open)) if (!UNLOCK[k] || !Number.isFinite(L.open[k])) delete L.open[k];
  return L;
}

// Segna le funzioni appena aperte (livello raggiunto, cosa propedeutica fatta). Ritorna gli id nuovi.
// Una firma per stato evita di rifare i controlli a ogni minuto simulato quando non cambia niente.
const _sig = new WeakMap();
function sigOf(s) {
  return `${nestLevel(s)}|${walks(s)}|${place(s, 'lago')}|${truccoDone(s) ? 1 : 0}|${accessories(s)}|${bjDone(s) ? 1 : 0}|${keys(s.levels.open).length}`;
}
export function sync(s, t) {
  if (!active(s)) return [];
  const sig = sigOf(s), prev = _sig.get(s);
  if (prev && prev.sig === sig && prev.open === s.levels.open) return [];
  const o = s.levels.open, fresh = [];
  for (const e of UNLOCKS) {
    if (e.level <= 1 || has(o, e.id) || !meets(s, e)) continue;
    o[e.id] = t;
    fresh.push(e.id);
  }
  _sig.set(s, { sig: sigOf(s), open: o });
  return fresh;
}

// ---------- quale funzione chiede un'azione ----------
const ACTIONS = {
  'cook.make': 'cucina', 'cook.bake': 'cucina',
  'duo.answer': 'domanda', 'duo.gift': 'domanda',
  'collection.open': 'carte', 'collection.craft': 'carte', 'collection.gift': 'carte',
  'bubbles.play': 'bolle',
  'hide.result': 'nascondino',
  'story.read': 'storia', 'story.claim': 'storia',
  'garden.buy': 'orto', 'garden.buyPot': 'orto', 'garden.plant': 'orto', 'garden.water': 'orto', 'garden.pick': 'orto',
  'home.setWall': 'casa', 'home.setFloor': 'casa',
  'photos.take': 'foto', 'photos.caption': 'foto', 'photos.pin': 'foto', 'photos.remove': 'foto',
  'yard.push': 'cortile', 'yard.splash': 'cortile', 'yard.dig': 'cortile', 'yard.greet': 'cortile',
  'insieme.invite': 'insieme', 'insieme.join': 'insieme', 'insieme.drop': 'insieme', 'insieme.flip': 'insieme',
  'xylo.play': 'xilofono', 'xylo.notes': 'xilofono',
  'tug.start': 'corda', 'tug.join': 'corda', 'tug.pull': 'corda',
  'gym.start': 'palestra', 'gym.join': 'palestra', 'gym.progress': 'palestra', 'gym.session': 'palestra', 'gym.buy': 'palestra', 'gym.equip': 'palestra',
  'tricks.try': 'trucchi',
  'beauty.buy': 'trucco', 'beauty.apply': 'trucco', 'beauty.show': 'sfilate', 'beauty.vote': 'sfilate',
  'shop.buy': 'vetrina',
  'blackjack.sit': 'blackjack', 'blackjack.bet': 'blackjack', 'blackjack.deal': 'blackjack', 'blackjack.hit': 'blackjack',
  'blackjack.stand': 'blackjack', 'blackjack.double': 'blackjack', 'blackjack.split': 'blackjack', 'blackjack.hurry': 'blackjack',
  'burraco.invite': 'burraco', 'burraco.join': 'burraco', 'burraco.draw': 'burraco', 'burraco.meld': 'burraco',
  'burraco.attach': 'burraco', 'burraco.discard': 'burraco',
};
// Mai chiuse, anche se il modulo lo è: riportarlo a casa, smettere un gioco, scartare un regalo, struccarlo.
// (walk.call, yard.go verso casa, insieme.leave, tug.cancel, gym.cancel, duo.open, beauty.clear, collection.seen,
// blackjack.leave, burraco.leave…)
export function featureOf(type, a) {
  if (typeof type !== 'string') return null;
  const args = isObj(a) ? a : {};
  if (type === 'walk.start') return typeof args.dest === 'string' && UNLOCK[args.dest] && ['parco', 'panetteria', 'lago', 'mercato', 'collina'].includes(args.dest) ? args.dest : null;
  if (type === 'yard.go') return args.to === 'yard' ? 'cortile' : null;
  if (type === 'home.buy') return isItem(args.id) ? (isOut(args.id) ? 'cortile' : 'casa') : 'casa';
  if (type === 'home.place') return (args.uid !== undefined && args.uid !== null ? !!args.out : isOut(args.id)) ? 'cortile' : 'casa';
  if (type === 'home.store') return args.out ? 'cortile' : 'casa';
  return has(ACTIONS, type) ? ACTIONS[type] : null;
}

// Il rifiuto gentile del server (null = l'azione passa). Solo per i nidi con gli sblocchi (s.levels).
export function guard(s, t, type, args) {
  if (!active(s)) return null;
  const id = featureOf(type, args);
  if (!id) return null;
  const lk = lockOf(s, id);
  if (!lk) return null;
  return S.res(false, lk.say, 'neutral', { locked: { id, level: lk.level, missing: lk.missing } });
}

export default {
  id: 'levels',
  actions: {},
  quiet: [],
  tick(s, t) { sync(s, t); },
  // dopo l'esperienza dell'azione (life.js è registrato prima): si apre subito quello che il livello nuovo permette
  onAction(s, t) { sync(s, t); },
  onHatch(s, t) { sync(s, t); },
  guard,
};
