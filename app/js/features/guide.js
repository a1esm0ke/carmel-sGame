// Le "Novità": una guida gentile alle funzioni di Nido.
// Stato: s.guide = { seen: { [pid]: { [featureId]: t } }, last: { [pid]: t } }
//   seen = cosa ciascuno ha già visto (una carta Novità, o la funzione aperta da "Tutte le funzioni")
//   last = quando a quel giocatore è stata mostrata l'ultima carta (per non insistere)
// Regole: al massimo una carta per apertura (lo decide il telefono), mai più spesso di GAP,
// ogni carta una volta sola, in ordine di catalogo (prima le cose del momento, poi le funzioni base).
import * as S from '../sim.js';
import * as BD from './bond.js';
import * as SH from './shop.js';
import * as R from '../rarity.js';
import * as EV from './events.js';
import * as CAL from './calendar.js';
import * as ST from './story.js';
import * as IN from './insieme.js';
import * as LV from './levels.js';
import * as BJ from './blackjack.js';
import * as BU from './burraco.js';
import * as WH from './wheel.js';

export const GAP = 6 * S.HOUR;      // tra una carta e l'altra, per ciascuno
export const MAX_SEEN = 120;        // le chiavi "viste" che si tengono per giocatore
const ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9.\-]{0,39}$/;

const pet = (s) => (s && s.phase === 'pet' && s.pet && !s.pet.away ? s.pet : null);
const age = (s, t) => S.ageDays(s, t);
const cnt = (s, k) => (s.pet && s.pet.counts && s.pet.counts[k]) || 0;
const two = (s) => Object.keys(s.players || {}).length >= 2;
const opened = (s, pid) => !!(s.collection && s.collection.by && s.collection.by[pid] && s.collection.by[pid].opened);

// Il catalogo di tutte le funzioni, nell'ordine in cui vale la pena scoprirle.
// open = cosa apre il pulsante (lo traduce l'interfaccia). card = la carta Novità, se c'è:
// when(s, t, pid) dice se adesso è il momento giusto (e se la funzione non è già stata usata); text può dipendere dallo stato.
// lock = la funzione dei livelli (js/features/levels.js): finché è chiusa per il nido, nessuna carta (arriva dopo lo sblocco).
export const CATALOG = [
  { id: 'feed', label: 'Dargli da mangiare', desc: 'Tocca Cibo: ognuno ha i suoi gusti, scopriteli insieme.', open: 'food',
    card: { title: 'Ha un po\' di fame?', text: 'Prova a dargli da mangiare: tocca Cibo in basso e scegli qualcosa.', when: (s) => !cnt(s, 'feed') } },
  { id: 'bath', label: 'Il bagnetto', desc: 'Tocca Bagno e strofina con il dito: schiuma e bolle.', open: 'bath',
    card: { title: 'Un bel bagnetto', text: 'Quando si sporca, tocca Bagno e strofinalo con il dito.', when: (s, t) => !cnt(s, 'bath') && (s.pet.clean < 75 || age(s, t) >= 0.5) } },
  { id: 'play', label: 'Gioca', desc: 'Palla, bolle, nascondino, xilofono, tira la corda: tanti giochi in uno.', open: 'play',
    card: { title: 'Giochiamo?', text: 'Dal pulsante Gioca trovi la palla e tanti altri giochi, anche da fare in due.', when: (s, t) => !cnt(s, 'play') && age(s, t) >= 0.1 } },
  { id: 'ruota', label: 'La ruota della fortuna', desc: 'Un giro al giorno a testa: zampette, un abbraccio, un biscotto o un giro in più.', open: 'ruota',
    card: { title: 'La ruota della fortuna', text: "A destra nella stanza c'è la ruota: un giro al giorno a testa. Cosa uscirà oggi?", when: (s, t, pid) => age(s, t) >= 0.05 && !(WH.wheelOf(s).n[pid] > 0) } },
  { id: 'cortile', lock: 'cortile', label: 'Il cortile', desc: 'Altalena (in due va più in alto), piscinetta, sabbiera e animaletti di passaggio.', open: 'cortile',
    card: { title: 'Usciamo in cortile?', text: 'Accanto alla stanza c\'è un cortile: tocca la porticina a destra. Altalena, piscinetta, sabbiera, e animaletti che vanno e vengono. Spingete l\'altalena in due: va altissima!', when: (s, t) => age(s, t) >= 0.3 && !(s.yard && s.yard.visits) } },
  { id: 'feste', label: 'Feste e missioni', desc: 'Le feste dell\'anno, con ricordi da collezionare, e tre missioni a settimana.', open: 'feste',
    card: { title: 'Si fa festa!', text: 'Durante le feste la stanza si decora: tocca il calendario in alto a destra. Ci sono anche le missioni della settimana.', when: (s, t) => age(s, t) >= 0.5 && EV.activeEvents(s, t).length > 0 } },
  { id: 'carte', lock: 'carte', label: 'Le carte', desc: 'Una bustina al giorno, il raccoglitore, la polvere di stelle e i regali tra voi.', open: 'carte',
    card: { title: 'Le carte di Nido', text: 'Nella stanza, a destra, c\'è il raccoglitore: ogni giorno una bustina da 5 carte. Se vi prendete cura di lui tutti e due, arriva anche la bonus.', when: (s, t, pid) => age(s, t) >= 0.3 && !opened(s, pid) } },
  { id: 'calendario', label: 'Il calendario di coppia', desc: 'Le vostre date: vi siete conosciuti, anniversario, compleanni, viaggi.', open: 'calendario',
    card: { title: 'Le vostre date', text: 'Segnate nel calendario di coppia il giorno in cui vi siete conosciuti, l\'anniversario e i compleanni: quel giorno lui festeggia con voi. Lo trovate nel Diario, Opzioni.', when: (s, t) => age(s, t) >= 0.3 && CAL.count(s) === 0 } },
  { id: 'storia', lock: 'storia', label: 'La storia a capitoli', desc: 'La mappa strappata del Paese di Nido: un capitolo a settimana, da vivere in due.', open: 'storia',
    card: { title: 'Una mappa strappata', text: 'Sotto il cuscino c\'era un pezzo di mappa! Toccate la mappa arrotolata a destra nella stanza: ogni settimana si apre un capitolo nuovo, con tre passi da fare in due.', when: (s, t, pid) => age(s, t) >= 0.2 && ST.storyOf(s).started && !(ST.storyOf(s).seen[pid] >= 1) } },
  { id: 'insieme', lock: 'insieme', label: 'Giochiamo insieme', desc: 'La torre di biscotti e il memory a due, a turno dai vostri due telefoni.', open: 'insieme',
    card: { title: 'Giochiamo insieme?', text: 'Nuovo nel menu Gioca: la torre di biscotti e il memory a due. Uno invita, l\'altro risponde dal suo telefono, e si gioca a turno. Lui fa il tifo!', when: (s, t) => two(s) && age(s, t) >= 0.3 && !IN.playedOf(s).torre && !IN.playedOf(s).memory } },
  { id: 'blackjack', lock: 'blackjack', label: 'Il blackjack', desc: 'Lui fa il banco: carta o stai, con fiches finte.', open: 'blackjack',
    card: { title: 'Lui fa il banco!', text: 'Nuovo nel menu Gioca: il blackjack. Si gioca con fiches finte, 100 a testa (se finiscono, lui ve ne ridà), da soli o tutti e due allo stesso tavolo.', when: (s, t) => age(s, t) >= 0.3 && !BJ.handsPlayed(s) } },
  { id: 'burraco', lock: 'burraco', label: 'Il burraco', desc: 'In tre con lui, o tu contro lui: più cresce, più gioca bene.', open: 'burraco',
    card: { title: 'Una partita a burraco?', text: 'Nuovo nel menu Gioca: il burraco, in tre (voi due e lui) o tu contro lui. Più cresce, più diventa bravo: da grande ricorda gli scarti e prepara i burraco!', when: (s, t) => age(s, t) >= 0.3 && !BU.playedOf(s).all } },
  { id: 'notes', label: 'La bacheca', desc: 'Bigliettini per l\'altra persona, appesi nella stanza.', open: 'notes',
    card: { title: 'Un bigliettino', text: 'Sulla bacheca potete lasciarvi dei bigliettini: li trova chi apre Nido dopo.', when: (s, t) => two(s) && !(s.notes || []).length && age(s, t) >= 0.5 } },
  { id: 'home', lock: 'casa', label: 'La casa', desc: 'Arredate la stanza: letti, tappeti, piante, pareti e pavimenti.', open: 'home',
    card: { title: 'Una stanza tutta vostra', text: 'Dal pulsante Casa potete spostare e comprare i mobili.', when: (s, t) => age(s, t) >= 1 } },
  { id: 'walk', lock: 'parco', label: 'La passeggiata', desc: 'Scegliete una meta sulla mappa: torna con amici e tesori.', open: 'walk',
    card: { title: 'Una passeggiata?', text: 'Sai che può fare la passeggiata? Da Gioca, Passeggiata: a volte torna con un tesoro.', when: (s, t) => age(s, t) >= 2 && !(s.walk && s.walk.walks) } },
  { id: 'cook', lock: 'cucina', label: 'La cucina', desc: 'Biscotti, zuppa e piatti speciali, preparati passo dopo passo ai fornelli.', open: 'cook',
    card: { title: 'Si cucina!', text: "Biscotti e zuppa ora si preparano ai fornelli, passo dopo passo: nel foglio Cibo, Apri il ricettario e i fornelli. Gli ingredienti sono al mercatino.", when: (s, t) => age(s, t) >= 0.3 && !cnt(s, 'cook') } },
  { id: 'livello', label: 'Livelli ed età', desc: "L'esperienza, le età e, da grande, le uscite da solo.", open: 'livello',
    card: { title: 'Sta crescendo', when: (s, t) => age(s, t) >= 1 && ((s.pet && s.pet.xp) || 0) > 40,
      text: (s) => (LV.active(s)
        ? "In alto a sinistra c'è il suo livello: ogni cura dà esperienza, in due di più. E con i livelli del nido si aprono cose nuove: toccatelo per vedere la strada."
        : "In alto a sinistra c'è il suo livello: ogni cura dà esperienza, in due di più. Per diventare grande servono tempo e livello.") } },
  { id: 'metro', label: 'Il metro', desc: "Quanto è cresciuto: un ritratto per ogni età, con la data.", open: 'livello',
    card: { title: "Guarda com'è cresciuto", text: "Ora il suo aspetto cambia con l'età: da neonato ha il ciuccio, il biberon o il sonaglino. Nella scheda Crescita c'è il metro con un ritratto per ogni età.", when: (s, t) => age(s, t) >= 0.05 } },
  { id: 'orto', lock: 'orto', label: "L'orto sul davanzale", desc: "Vasi da seminare e annaffiare: frutta per la dispensa e fiori per l'Erbario.", open: 'orto',
    card: { title: 'Un orto tutto vostro', text: 'Sul davanzale ci sono dei vasi: toccateli, piantate un seme e annaffiatelo ogni giorno. In due cresce più in fretta.', when: (s, t) => age(s, t) >= 1 && !cnt(s, 'plant') } },
  { id: 'photos', lock: 'foto', label: 'Le foto ricordo', desc: 'La macchina fotografica in alto: scatti da tenere nell\'album.', open: 'photos',
    card: { title: 'Cheese!', text: 'Con la macchina fotografica in alto fate una foto ricordo da tenere nell\'album.', when: (s, t) => age(s, t) >= 1.5 && !((s.photos && s.photos.list) || []).length } },
  { id: 'duo', lock: 'domanda', label: 'Voi due', desc: 'La domanda del giorno, la serie di giorni e i regali a sorpresa.', open: 'duo',
    card: { title: 'Una domanda per voi', text: 'Ogni giorno c\'è una domanda per tutti e due: rispondete e vedete se la pensate uguale.', when: (s, t) => two(s) && age(s, t) >= 1 && !(s.duo && s.duo.answered) } },
  { id: 'tricks', lock: 'trucchi', label: 'I trucchi', desc: 'Insegnategli a sedersi, rotolare e altro, un po\' ogni giorno.', open: 'tricks',
    card: { title: 'Un trucco nuovo', text: 'Da Gioca, Trucchi: con pazienza impara a sedersi, a rotolare e altro.', when: (s, t) => age(s, t) >= 3 && !cnt(s, 'trick') } },
  { id: 'wardrobe', label: 'L\'armadio', desc: 'Cappellini, sciarpe e occhiali: vestitelo come volete.', open: 'wardrobe',
    card: { title: 'Cosa si mette oggi?', text: 'L\'armadio è nella stanza: cappellini, sciarpe e tanto altro.', when: (s, t) => age(s, t) >= 3 && !Object.keys((s.wardrobe && s.wardrobe.owned) || {}).length } },
  { id: 'shop', label: 'Il negozio', desc: 'Toccate le zampette in alto: vetrina della settimana, mercato e regali.', open: 'shop',
    card: { title: 'Il negozio', when: (s, t) => age(s, t) >= 2,
      text: (s) => (LV.unlocked(s, 'vetrina') ? 'Toccando le zampette in alto si entra nel negozio, con una vetrina nuova ogni settimana.'
        : 'Toccando le zampette in alto si entra nel negozio: il mercato, gli accessori e i regali.') } },
  { id: 'gym', lock: 'palestra', label: 'Allenamento', desc: 'Boxe, pesi, corda e corsa: diventa più forte, meglio se in due.', open: 'gym',
    card: { title: 'In palestra', text: 'Da Gioca, Allenamento: boxe, pesi e corsa. In coppia c\'è il bonus del coach.', when: (s, t) => age(s, t) >= 4 && !cnt(s, 'gym') } },
  { id: 'trucco', lock: 'trucco', label: 'Il trucco', desc: 'Lo specchio: fard, ombretto e brillantini sul suo musetto.', open: 'trucco',
    card: { title: 'Allo specchio', text: 'Da Gioca, Trucco: fard, ombretto e brillantini, per un musetto da star.', when: (s, t) => age(s, t) >= 5 && !cnt(s, 'trucco') } },
  { id: 'sfilata', lock: 'sfilate', label: 'La sfilata', desc: 'Abito, trucco e musica in passerella: l\'altra persona vota.', open: 'sfilata',
    card: { title: 'In passerella', text: 'Da Gioca, Sfilata: scegliete abito e musica, poi l\'altra persona vota con i cuori.', when: (s, t) => two(s) && age(s, t) >= 6 && !cnt(s, 'sfilata') } },
  { id: 'nonna', label: 'Dalla nonna', desc: 'Se partite, lo portate dalla nonna: torna con le cartoline.', open: 'nonna',
    card: { title: 'Se partite', text: 'Se andate via qualche giorno, portatelo dalla nonna: è nel Diario, scheda Lui.', when: (s, t) => age(s, t) >= 7 && !(s.postcards || []).length } },
  { id: 'carattere', label: 'Il suo carattere', desc: 'Coraggioso o timido, goloso o schizzinoso: si forma da come lo crescete.', open: 'lui',
    card: { title: 'Ha un caratterino…', text: 'Piano piano si forma il suo carattere, da come lo crescete. Nel Diario, scheda Lui, c\'è anche la pagella del mese.', when: (s, t) => age(s, t) >= 10 } },
  { id: 'collezioni', label: 'Le collezioni', desc: 'Tesori, ricette, armadio, foto, trucchi e palestra in un colpo d\'occhio.', open: 'collezioni' },
  { id: 'album', label: 'L\'album', desc: 'Le prime volte, i sogni e le cartoline: si riempie da solo.', open: 'album' },
  { id: 'diario', label: 'Il diario di casa', desc: 'Tutto quello che è successo, giorno per giorno.', open: 'diario' },
  { id: 'meteo', label: 'Il meteo vero', desc: 'Scrivete la vostra città: alla finestra piove quando piove davvero.', open: 'opzioni' },
];
export const FEATURE = Object.fromEntries(CATALOG.map(f => [f.id, f]));

export function guideOf(s) {
  const g = s.guide = (s.guide && typeof s.guide === 'object') ? s.guide : {};
  g.seen = g.seen && typeof g.seen === 'object' ? g.seen : {};
  g.last = g.last && typeof g.last === 'object' ? g.last : {};
  return g;
}
export const seenBy = (s, pid) => (s && s.guide && s.guide.seen && s.guide.seen[pid]) || {};
export const hasSeen = (s, pid, id) => !!seenBy(s, pid)[id];
export const lastCardAt = (s, pid) => (s && s.guide && s.guide.last && s.guide.last[pid]) || 0;

// Le carte "del momento", che cambiano col tempo: un livello di legame appena festeggiato,
// una vetrina con un oggetto leggendario.
function timely(s, t, pid) {
  const out = [];
  const L = BD.levelOf(s, pid);
  if (L.max > 0 && L.ack >= L.max) {
    const lv = BD.LEVELS.find(x => x.n === L.max);
    if (lv) out.push({ id: `bond.${lv.n}`, title: `Legame: ${lv.label.toLowerCase()}`, text: `${lv.text} Nel Diario, scheda Lui, vedete il vostro cammino.`, open: 'lui' });
  }
  const sc = SH.showcase(s, t);
  const leg = LV.unlocked(s, 'vetrina') && sc.items.find(x => x.rarity === R.LEGENDARY);
  if (leg) out.push({ id: `shop.leg.${sc.week}`, title: 'Qualcosa di leggendario', text: `Questa settimana in vetrina c'è ${leg.name.toLowerCase()}: capita di rado.`, open: 'shop', rarity: leg.rarity });
  return out;
}

// Tutte le carte possibili adesso per quel giocatore, in ordine (anche già viste).
export function candidates(s, t, pid) {
  if (!s || !s.players || !s.players[pid] || !pet(s)) return [];
  const out = timely(s, t, pid);
  for (const f of CATALOG) {
    if (!f.card || (f.lock && !LV.unlocked(s, f.lock))) continue;
    let ok = false;
    try { ok = !!f.card.when(s, t, pid); } catch { ok = false; }
    if (!ok) continue;
    let text = f.card.text;
    try { if (typeof text === 'function') text = text(s, t, pid); } catch { text = ''; }
    if (text) out.push({ id: f.id, title: f.card.title, text, open: f.open });
  }
  return out;
}

// La carta da mostrare adesso (al massimo una), o null.
export function pickCard(s, t, pid) {
  if (!s || !s.players || !s.players[pid]) return null;
  if (t - lastCardAt(s, pid) < GAP) return null;
  const seen = seenBy(s, pid);
  return candidates(s, t, pid).find(c => !seen[c.id]) || null;
}

export function validId(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return false;
  return !!FEATURE[id] || /^bond\.[1-9]$/.test(id) || /^shop\.leg\.\d{4}-W\d{2}$/.test(id);
}

// Segna come vista. card = è stata mostrata come carta Novità (fa partire la pausa GAP).
export function markSeen(s, t, pid, id, card = false) {
  const g = guideOf(s);
  const mine = g.seen[pid] = g.seen[pid] || {};
  if (!mine[id]) mine[id] = t;
  const keys = Object.keys(mine);
  if (keys.length > MAX_SEEN) {
    keys.sort((a, b) => mine[a] - mine[b]);
    for (const k of keys.slice(0, keys.length - MAX_SEEN)) delete mine[k];
  }
  if (card) g.last[pid] = t;
}

export default {
  id: 'guide',
  actions: {
    seen(s, t, args, by) {
      const a = args || {};
      const ids = (Array.isArray(a.ids) ? a.ids : [a.id]).slice(0, 10).filter(validId);
      if (!ids.length || !s.players || !s.players[by]) return S.res(false, '', 'neutral');
      for (const id of ids) markSeen(s, t, by, id, !!a.card);
      return S.res(true, '', 'neutral', { ids });
    },
  },
  quiet: ['seen'],
};
