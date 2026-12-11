// Modulo "mind": il suo carattere. Regole pure (server e telefoni), niente Math.random né Date.now.
//
// Cinque tratti, da -100 a 100 (positivo = primo polo):
//   coraggio  Coraggioso ↔ Timido        gioco     Giocherellone ↔ Tranquillo
//   gola      Goloso ↔ Schizzinoso       coccole   Coccolone ↔ Indipendente
//   curiosita Curioso ↔ Abitudinario
//
// Si formano piano, in settimane: una volta al giorno (al cambio di data della coppia) ogni tratto si sposta
// al massimo di CAP punti, secondo i segnali della giornata appena finita (giochi, passeggiate e posti nuovi,
// pasti e ricette, carezze, ore da solo, temporali, risvegli di notte, l'ora della nanna). Un tiro gentile
// lo riporta piano verso l'indole della specie. Le giornate passate quasi tutte fuori casa (nonna) non contano.
//
// Stato: s.pet.mind (vedi fresh()). s.mind.lastPet tiene l'ultima fotografia del carattere, così quando il
// cucciolo diventa il nonno (js/features/bond.js, s.lastEgg.inherit.from) il piccolo parte in parte da lì.
//
// Piccoli effetti sulle regole (FX, sempre bonus, mai penalità, scalati dalla forza del tratto):
//   Goloso: +3 umore a pasto            Schizzinoso: +2 umore quando mangia un cibo che adora
//   Coccolone: +1 umore a carezza       Indipendente: la solitudine cresce fino al 25% più piano
//   Giocherellone: -2 energia in meno a partita (restituita)   Tranquillo: +1 energia/ora in più quando dorme
//   Coraggioso: +5 umore al ritorno dalla passeggiata          Timido: +2 umore per le carezze con il temporale o di notte
//   Curioso: +3 umore per ogni "prima volta" nell'album        Abitudinario: +1.5 umore con un cibo già mangiato 5+ volte
//
// Ogni mese, al primo giorno nuovo, la "pagella del carattere" (mind.reports). Quando un tratto arriva
// a |v| >= STRONG per la prima volta: voce nell'album, e il telefono che lo festeggia chiama mind.seen
// (così l'altro riceve l'avviso).
import * as S from '../sim.js';

export const AXES = [
  { id: 'coraggio', pos: 'Coraggioso', neg: 'Timido', posAdj: 'coraggioso', negAdj: 'timido' },
  { id: 'gioco', pos: 'Giocherellone', neg: 'Tranquillo', posAdj: 'giocherellone', negAdj: 'tranquillo' },
  { id: 'gola', pos: 'Goloso', neg: 'Schizzinoso', posAdj: 'goloso', negAdj: 'schizzinoso' },
  { id: 'coccole', pos: 'Coccolone', neg: 'Indipendente', posAdj: 'coccolone', negAdj: 'indipendente' },
  { id: 'curiosita', pos: 'Curioso', neg: 'Abitudinario', posAdj: 'curioso', negAdj: 'abitudinario' },
];
export const AXIS = Object.fromEntries(AXES.map(a => [a.id, a]));
export const IDS = AXES.map(a => a.id);

export const RULES = {
  drift: 3,        // spostamento massimo dai segnali in un giorno pieno
  cap: 3,          // tetto dello spostamento giornaliero (segnali + ritorno all'indole)
  pull: 0.01,      // ogni giorno si avvicina dell'1% all'indole della specie
  inherit: 0.4,    // quanto del carattere del genitore passa al piccolo
  strong: 60,      // da qui il tratto è "forte": album e avviso
  homeFull: 16,    // ore a casa per contare come giornata piena
  homeMin: 4,      // sotto queste ore a casa la giornata non sposta il carattere
  minMonthDays: 5, // la pagella arriva se ha vissuto almeno tanti giorni di quel mese
  maxReports: 24,
};
export const STRONG = RULES.strong;

// L'indole della specie: da dove si parte.
export const BIAS = {
  briciola: { coraggio: 5, gioco: 10, gola: 30, coccole: 10, curiosita: 5 },
  muschio: { coraggio: 5, gioco: -25, gola: 0, coccole: 0, curiosita: -10 },
  nuvola: { coraggio: -25, gioco: -10, gola: 0, coccole: 20, curiosita: 5 },
  brace: { coraggio: 25, gioco: 5, gola: 5, coccole: 10, curiosita: 0 },
  perla: { coraggio: -15, gioco: 0, gola: -15, coccole: 25, curiosita: 0 },
  stellino: { coraggio: 10, gioco: 0, gola: 0, coccole: -10, curiosita: 30 },
  tartufo: { coraggio: 5, gioco: 15, gola: 20, coccole: 5, curiosita: 25 },
  pigiamino: { coraggio: -10, gioco: -20, gola: 10, coccole: 30, curiosita: -5 },
  dino: { coraggio: 30, gioco: 15, gola: 20, coccole: -5, curiosita: 5 },
  lillo: { coraggio: -5, gioco: 10, gola: -10, coccole: 15, curiosita: 20 },
  tic: { coraggio: 0, gioco: -15, gola: -10, coccole: 5, curiosita: 25 },
  lupetto: { coraggio: 30, gioco: 10, gola: 10, coccole: 10, curiosita: 5 },
  pinna: { coraggio: 15, gioco: 25, gola: 25, coccole: 0, curiosita: 5 },
  volt: { coraggio: 25, gioco: 10, gola: -15, coccole: -5, curiosita: 30 },
  bongo: { coraggio: 10, gioco: 35, gola: 20, coccole: 5, curiosita: 20 },
  zigzag: { coraggio: 5, gioco: -10, gola: -5, coccole: 10, curiosita: 30 },
  rocco: { coraggio: 30, gioco: 0, gola: 30, coccole: 20, curiosita: -10 },
};
const ZERO = { coraggio: 0, gioco: 0, gola: 0, coccole: 0, curiosita: 0 };
// La forma da adulto (sim.js) dice già qualcosa: chi ha un cucciolo grande da prima di questo modulo parte da lì.
const FORM_NUDGE = { sportivo: { gioco: 15 }, goloso: { gola: 15 }, coccolone: { coccole: 15 }, elegante: { curiosita: -8 } };

export const FX = {
  food: 3, picky: 2, pet: 1, timid: 2, play: 2, calm: 1, walk: 5, indep: 0.25, curious: 3, routine: 1.5,
};
// Il massimo di umore in più che un singolo gesto può dare (per i test e il bilanciamento).
export const FX_MAX_MOOD = 5;

const GAMES = ['play', 'tug', 'bubbles', 'hide', 'xylo'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10 || 0;
const clampT = (v) => r1(lim(v, -100, 100));
export function hash(str) {
  let k = 7;
  for (const ch of String(str)) k = (k * 31 + ch.charCodeAt(0)) % 2147483647;
  return k;
}
// Forza di un polo: 0 fino a 15, 1 a 100.
export function power(v, sign) {
  const x = sign > 0 ? v : -v;
  return lim((x - 15) / 85, 0, 1);
}
export const monthOf = (s, t) => S.dateKey(t, s.tz).slice(0, 7);
export function monthLabel(m) {
  const [y, mo] = String(m).split('-');
  return `${MONTHS[(+mo - 1) % 12] || ''} ${y || ''}`.trim();
}
export const adjOf = (id, v) => (v >= 0 ? AXIS[id].posAdj : AXIS[id].negAdj);
export const poleOf = (id, v) => (v >= 0 ? AXIS[id].pos : AXIS[id].neg);

// ---------- contatori: una fotografia di quello che è successo finora ----------

export function counters(s) {
  const p = s.pet, c = (p && p.counts) || {}, w = s.walk || {};
  return {
    games: GAMES.reduce((n, k) => n + (c[k] || 0), 0),
    gym: c.gym || 0, feed: c.feed || 0, cook: c.cook || 0, pet: c.pet || 0, trick: c.trick || 0,
    walks: w.walks || 0,
    places: { ...(w.places || {}) },
    friends: Object.keys(w.friends || {}).length,
    recipes: Object.keys((s.cook && s.cook.book) || {}).length,
    firsts: Object.keys(s.firsts || {}).length,
    eaten: { ...((p && p.eaten) || {}) },
    tog: s.togetherAt || 0,
  };
}
const freshAcc = () => ({ home: 0, alone: 0, stormAlone: 0, stormWith: 0, sleep: 0, nightWake: 0, bed: null });
const freshEv = () => ({ thunder: 0, scared: 0, newPlaces: 0, recipes: 0, games: 0, pets: 0, walks: 0, feeds: 0 });

export function baseFor(species, form) {
  const b = { ...ZERO, ...(BIAS[species] || {}) };
  const n = FORM_NUDGE[form] || {};
  for (const k of IDS) b[k] = clampT(b[k] + (n[k] || 0));
  return b;
}

function fresh(s, t, v, extra = {}) {
  const p = s.pet;
  const c = counters(s);
  return {
    v: { ...v }, base: baseFor(p.species, null), born: p.bornAt,
    day: S.dateKey(t, s.tz), dayAt: t,
    month: monthOf(s, t), monthAt: t, mstart: { ...v },
    snap: c, fx: { feed: c.feed, pet: c.pet, games: c.games, walks: c.walks, firsts: c.firsts, eaten: { ...c.eaten } },
    acc: freshAcc(), ev: freshEv(), beds: [], asl: !!p.asleep,
    strong: {}, ack: {}, reports: [], last: null, ...extra,
  };
}

// Il carattere del cucciolo, creato pigramente (per i cuccioli nati prima del modulo: indole + forma).
export function mindOf(s, t) {
  const p = s.pet;
  if (!p) return null;
  const m = p.mind;
  if (m && typeof m === 'object' && m.v && m.born === p.bornAt) return m;
  const v = baseFor(p.species, p.form);
  p.mind = fresh(s, t ?? s.t, v);
  remember(s);
  return p.mind;
}
// Solo lettura (per l'interfaccia): non crea niente.
export function peek(s) {
  const p = s && s.pet;
  return p && p.mind && p.mind.v && p.mind.born === p.bornAt ? p.mind : null;
}
function remember(s) {
  const p = s.pet;
  s.mind = (s.mind && typeof s.mind === 'object') ? s.mind : {};
  s.mind.lastPet = { name: p.name, bornAt: p.bornAt, species: p.species, v: { ...p.mind.v } };
}

// Il punto di partenza di un piccolo: l'indole della specie, più un po' del genitore.
export function startFor(species, parent) {
  const b = baseFor(species, null);
  if (!parent) return b;
  const out = {};
  for (const k of IDS) out[k] = clampT(b[k] * (1 - RULES.inherit) + (+parent[k] || 0) * RULES.inherit);
  return out;
}

function onHatch(s, t) {
  const p = s.pet;
  if (!p) return;
  const inh = s.lastEgg && s.lastEgg.inherit;
  const lp = s.mind && s.mind.lastPet;
  const parent = inh && lp && lp.name === inh.from ? lp.v : null;
  p.mind = fresh(s, t, startFor(p.species, parent), parent ? { from: { name: lp.name, v: { ...lp.v } } } : {});
  remember(s);
}

// ---------- la deriva di un giorno ----------

// I segnali di una giornata: differenze tra due fotografie, più quello che il tick ha accumulato.
export function signals(a, b, acc = freshAcc(), extra = {}) {
  const placesNew = Object.keys(b.places).filter(k => !a.places[k]).length;
  const destDelta = Object.keys(b.places).map(k => (b.places[k] || 0) - (a.places[k] || 0)).filter(x => x > 0);
  const eatenNew = Object.keys(b.eaten).filter(k => (b.eaten[k] || 0) > (a.eaten[k] || 0)).length;
  const walks = Math.max(0, b.walks - a.walks);
  return {
    games: Math.max(0, b.games - a.games), gym: Math.max(0, b.gym - a.gym), trick: Math.max(0, b.trick - a.trick),
    feeds: Math.max(0, b.feed - a.feed), cooks: Math.max(0, b.cook - a.cook), pets: Math.max(0, b.pet - a.pet),
    walks, newPlaces: placesNew, newFriends: Math.max(0, b.friends - a.friends), recipes: Math.max(0, b.recipes - a.recipes),
    firsts: Math.max(0, b.firsts - a.firsts), variety: eatenNew, together: b.tog !== a.tog ? 1 : 0,
    repeatDest: walks >= 2 && destDelta.length === 1,
    alone: acc.alone, stormAlone: acc.stormAlone, stormWith: acc.stormWith, nightWake: acc.nightWake, sleep: acc.sleep,
    home: acc.home, refusals: extra.refusals || 0, routine: !!extra.routine,
  };
}

// Da segnali a punteggio, per tratto, tra -1 e 1.
export function scores(g) {
  const m = (x, c) => Math.min(c, x);
  const novelty = g.newPlaces + g.recipes + g.newFriends;
  return {
    coraggio: 0.3 * m(g.walks, 2) + 0.1 * m(g.gym, 3) + 0.25 * m(g.newPlaces, 2) + 0.3 * m(g.stormWith, 2)
      - 0.35 * m(g.stormAlone, 2) - 0.4 * m(g.nightWake, 2) - (g.walks + g.gym === 0 ? 0.15 : 0),
    gioco: (g.games + g.trick > 0 ? 0.15 * m(g.games + g.trick, 6) + 0.05 * m(g.gym, 4) : -0.4) - (g.sleep > 13 ? 0.2 : 0),
    gola: 0.12 * (m(g.feeds, 8) - 3) + 0.15 * m(g.cooks, 2) - 0.35 * m(g.refusals, 2) - (g.variety <= 1 && g.feeds >= 3 ? 0.2 : 0),
    coccole: 0.04 * m(g.pets, 25) + 0.3 * m(g.together, 1) - 0.12 * m(g.alone, 6) - (g.pets === 0 ? 0.3 : 0),
    curiosita: 0.4 * m(g.newPlaces, 2) + 0.3 * m(g.recipes, 2) + 0.2 * m(g.newFriends, 2) + 0.1 * m(Math.max(0, g.variety - 1), 3)
      + 0.1 * m(g.firsts, 3) - (g.routine ? 0.3 : 0) - (g.repeatDest ? 0.15 : 0) - (novelty === 0 ? 0.15 : 0),
  };
}

// Lo spostamento di un giorno per tratto: dai segnali (pesati dalle ore a casa) più il ritorno all'indole, con il tetto.
export function driftFor(v, base, g) {
  const sc = scores(g);
  const w = g.home < RULES.homeMin ? 0 : Math.min(1, g.home / RULES.homeFull);
  const out = {};
  for (const k of IDS) {
    const d = lim(sc[k], -1, 1) * RULES.drift * w + ((base[k] || 0) - v[k]) * RULES.pull * (w || 0);
    out[k] = r1(lim(d, -RULES.cap, RULES.cap));
  }
  return out;
}

// La nanna sempre alla stessa ora (entro un'ora, almeno 4 sere): un'abitudine.
export function regularBed(beds) {
  if (!beds || beds.length < 4) return false;
  const hs = beds.slice(-5).map(h => (h < 12 ? h + 24 : h));
  return Math.max(...hs) - Math.min(...hs) <= 1;
}

function refusalsSince(s, from) {
  let n = 0;
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i];
    if (e.at < from) break;
    if (e.kind === 'food' && !e.food && !e.dish && /rifiutato/.test(e.text)) n++;
  }
  return n;
}

function dayStep(s, t, m) {
  const now = counters(s);
  const g = signals(m.snap, now, m.acc, { refusals: refusalsSince(s, m.dayAt), routine: regularBed(m.beds) });
  const dv = driftFor(m.v, m.base, g);
  for (const k of IDS) m.v[k] = clampT(m.v[k] + dv[k]);
  m.last = { day: m.day, dv, home: r1(g.home) };
  const ev = m.ev;
  ev.thunder += g.stormWith > 0.2 ? 1 : 0;
  ev.scared += g.stormAlone > 0.2 || g.nightWake ? 1 : 0;
  ev.newPlaces += g.newPlaces; ev.recipes += g.recipes; ev.games += g.games;
  ev.pets += g.pets; ev.walks += g.walks; ev.feeds += g.feeds;
  m.snap = now;
  m.acc = freshAcc();
  checkStrong(s, t, m);
  remember(s);
}

function checkStrong(s, t, m) {
  const p = s.pet;
  for (const a of AXES) {
    const v = m.v[a.id];
    if (Math.abs(v) < RULES.strong) continue;
    const key = a.id + (v > 0 ? '+' : '-');
    if (m.strong[key]) continue;
    m.strong[key] = t;
    const adj = adjOf(a.id, v);
    S.log(s, t, `${p.name} ha un carattere tutto suo: è diventato proprio ${adj}.`, 'mind');
    S.firstTime(s, `mind.${key}.${p.bornAt}`, t, `${p.name} è diventato proprio ${adj}`);
  }
}

// ---------- la pagella del mese ----------

const LINES = {
  'coraggio+': [
    (n, ev) => (ev.thunder ? `Questo mese ${n} è diventato più coraggioso: ha abbaiato a un tuono!` : `Questo mese ${n} è diventato più coraggioso: ha guardato un piccione dritto negli occhi.`),
    (n, ev) => (ev.newPlaces ? `Più coraggioso di così si muore: ${n} è andato in posti nuovi senza voltarsi.` : `${n} è più coraggioso: ora entra per primo nelle stanze buie. Quasi.`),
    (n) => `Questo mese ${n} è più coraggioso: ha sgridato l'aspirapolvere, da lontano.`,
  ],
  'coraggio-': [
    (n, ev) => (ev.scared ? `Questo mese ${n} è un po' più timido: al primo tuono si è infilato dietro i mobili.` : `${n} è diventato un po' più timido: saluta la sua ombra con molta prudenza.`),
    (n) => `Un po' più timido, ${n}: se suona il campanello fa finta di essere un cuscino.`,
    (n) => `Un po' più timido, ${n}: ha scoperto che dietro la tenda si sta benissimo. Al sicuro.`,
  ],
  'gioco+': [
    (n, ev) => `Questo mese ${n} è diventato più giocherellone: ${ev.games > 20 ? 'ha consumato la palla a forza di riportarla' : 'riporta la palla anche quando nessuno l\'ha lanciata'}!`,
    (n) => `Più giocherellone che mai: ${n} ha inventato un gioco nuovo, e le regole cambiano ogni volta.`,
    (n) => `${n} è diventato più giocherellone: anche nei sogni rincorre qualcosa.`,
  ],
  'gioco-': [
    (n) => `Questo mese ${n} è diventato più tranquillo: il suo sport preferito è guardare le nuvole.`,
    (n) => `Più tranquillo, ${n}: ha scoperto il piacere di un pisolino dopo il pisolino.`,
    (n) => `${n} è più tranquillo: la palla la guarda rotolare, con grande rispetto.`,
  ],
  'gola+': [
    (n, ev) => (ev.recipes ? `Questo mese ${n} è diventato più goloso: ha assaggiato ricette nuove e ne vuole ancora!` : `Questo mese ${n} è diventato più goloso: sente la dispensa aprirsi da un'altra stanza.`),
    (n) => `Più goloso di prima: ${n} ha imparato a fare gli occhioni davanti al piatto vuoto.`,
    (n) => `Più goloso, ${n}: ha capito una cosa importante, c'è sempre posto per un biscotto.`,
  ],
  'gola-': [
    (n) => `Questo mese ${n} è diventato un po' schizzinoso: annusa tutto tre volte prima di assaggiare.`,
    (n) => `Un po' più schizzinoso, ${n}: si è offerto come critico gastronomico. Severissimo.`,
    (n) => `${n} è più schizzinoso: le briciole sbagliate le sposta col naso.`,
  ],
  'coccole+': [
    (n, ev) => `Questo mese ${n} è diventato più coccolone: ${ev.pets > 200 ? 'ha contato le carezze, poi ha perso il conto' : 'si addormenta appena qualcuno lo accarezza'}.`,
    (n) => `Più coccolone che mai: ${n} vi segue per casa sperando in un grattino.`,
    (n) => `${n} è più coccolone: ha chiesto più abbracci, e li ha avuti tutti.`,
  ],
  'coccole-': [
    (n) => `Questo mese ${n} è diventato più indipendente: ha imparato a farsi compagnia da solo, con stile.`,
    (n) => `Più indipendente, ${n}: vi vuole bene, ma decide lui quando. Un vero gatto, quasi.`,
    (n) => `${n} è più indipendente: ogni tanto si gode la stanza tutta per sé.`,
  ],
  'curiosita+': [
    (n, ev) => (ev.newPlaces ? `Questo mese ${n} è diventato più curioso: ha voluto vedere ogni angolo del quartiere.` : `Questo mese ${n} è diventato più curioso: ha annusato ogni cosa nuova in casa.`),
    (n) => `Più curioso di prima: ${n} passa ore alla finestra a fare domande alle nuvole.`,
    (n) => `Più curioso, ${n}: ha scoperto che il mondo è grande, e vuole vederlo tutto.`,
  ],
  'curiosita-': [
    (n) => `Questo mese ${n} è diventato più abitudinario: la nanna sempre alla stessa ora, guai a sgarrare.`,
    (n) => `Più abitudinario, ${n}: ha un posto preferito per tutto, e lo difende.`,
    (n) => `${n} è più abitudinario: cambiare? Magari il mese prossimo.`,
  ],
  same: [
    (n) => `Questo mese ${n} è rimasto proprio se stesso: e va benissimo così.`,
    (n) => `${n} non è cambiato quasi per niente: un carattere solido, come una pagnotta.`,
    (n) => `Un mese tranquillo per il carattere di ${n}: tutto in ordine, coda compresa.`,
  ],
};

// La frase della pagella: dipende solo da chi è, dal mese e da come è cambiato.
export function reportLine(name, month, dv, ev = freshEv()) {
  let top = null, best = 0;
  for (const k of IDS) if (Math.abs(dv[k] || 0) > best) { best = Math.abs(dv[k]); top = k; }
  const key = !top || best < 3 ? 'same' : top + (dv[top] > 0 ? '+' : '-');
  const list = LINES[key];
  const fn = list[hash(name + month + key) % list.length];
  return { key, top: key === 'same' ? null : top, line: fn(name, { ...freshEv(), ...ev }) };
}

export function makeReport(name, month, v, mstart, ev, t) {
  const dv = {};
  for (const k of IDS) dv[k] = r1((v[k] || 0) - (mstart[k] || 0));
  const { key, top, line } = reportLine(name, month, dv, ev);
  return { month, at: t, v: { ...v }, dv, key, top, line };
}

function monthStep(s, t, m, cur) {
  const p = s.pet;
  if (t - m.monthAt >= RULES.minMonthDays * S.DAY) {
    const rep = makeReport(p.name, m.month, m.v, m.mstart, m.ev, t);
    m.reports.push(rep);
    if (m.reports.length > RULES.maxReports) m.reports.splice(0, m.reports.length - RULES.maxReports);
    S.log(s, t, `È arrivata la pagella del carattere di ${p.name} (${monthLabel(m.month)}). ${rep.line}`, 'mind');
    S.firstTime(s, 'mind.pagella', t, `La prima pagella del carattere di ${p.name}`);
  }
  m.month = cur; m.monthAt = t; m.mstart = { ...m.v }; m.ev = freshEv();
}

// ---------- ogni minuto simulato (solo a casa) ----------

function tick(s, t, h) {
  const p = s.pet;
  if (!p) return;
  const m = mindOf(s, t);
  const sp = S.SPECIES[p.species] || {};
  const v = m.v;

  // accumuli della giornata
  const a = m.acc;
  a.home += h;
  const w = S.currentWeather(s, t);
  const storm = !!(w && w.kind === 'storm');
  if (p.asleep) a.sleep += h;
  else {
    if ((p.lonely || 0) >= 4) a.alone += h;
    if (storm) { if ((p.lonely || 0) < 0.5) a.stormWith += h; else a.stormAlone += h; }
  }
  if (m.asl !== !!p.asleep) {
    const night = S.isNight(t, sp, s.tz);
    if (p.asleep) {
      const hr = S.hourOf(t, s.tz);
      if (a.bed === null && (hr >= 19 || hr < 3)) {
        a.bed = r1(hr);
        m.beds.push(a.bed);
        if (m.beds.length > 7) m.beds.shift();
      }
    } else if (night) a.nightWake++;
    m.asl = !!p.asleep;
  }

  effects(s, t, h, m, sp, storm);

  // un giorno nuovo: il carattere si sposta un pochino; un mese nuovo: la pagella
  const day = S.dateKey(t, s.tz);
  if (day !== m.day) {
    dayStep(s, t, m);
    m.day = day; m.dayAt = t;
    const cur = day.slice(0, 7);
    if (cur !== m.month) monthStep(s, t, m, cur);
  }
}

// I piccoli bonus del carattere: si accorge dei gesti dai contatori (al più un minuto dopo).
function effects(s, t, h, m, sp, storm) {
  const p = s.pet, v = m.v, fx = m.fx;
  const c = counters(s);
  let mood = 0;
  const dFeed = Math.min(3, Math.max(0, c.feed - fx.feed));
  if (dFeed && v.gola > 0) mood += FX.food * power(v.gola, 1) * dFeed;
  for (const [food, n] of Object.entries(c.eaten)) {
    if (!(n > (fx.eaten[food] || 0))) continue;
    if (v.gola < 0 && (sp.likes || []).includes(food)) mood += FX.picky * power(v.gola, -1);
    if (v.curiosita < 0 && n >= 5) mood += FX.routine * power(v.curiosita, -1);
  }
  const dPet = Math.min(3, Math.max(0, c.pet - fx.pet));
  if (dPet && v.coccole > 0) mood += FX.pet * power(v.coccole, 1) * dPet;
  if (dPet && v.coraggio < 0 && (storm || S.isNight(t, sp, s.tz))) mood += FX.timid * power(v.coraggio, -1);
  const dGames = Math.min(3, Math.max(0, c.games - fx.games));
  if (dGames && v.gioco > 0) p.energy += FX.play * power(v.gioco, 1) * dGames;
  if (c.walks > fx.walks && v.coraggio > 0) mood += FX.walk * power(v.coraggio, 1);
  const dFirst = Math.min(2, Math.max(0, c.firsts - fx.firsts));
  if (dFirst && v.curiosita > 0) mood += FX.curious * power(v.curiosita, 1) * dFirst;
  if (mood) p.mood += Math.min(FX_MAX_MOOD, mood);
  if (p.asleep && v.gioco < 0) p.energy += FX.calm * power(v.gioco, -1) * h;
  if (!p.asleep && v.coccole < 0 && p.lonely > 0) p.lonely = Math.max(0, p.lonely - FX.indep * power(v.coccole, -1) * h);
  m.fx = { feed: c.feed, pet: c.pet, games: c.games, walks: c.walks, firsts: c.firsts, eaten: c.eaten };
}

// ---------- lettura ----------

// I tratti per l'interfaccia: [{ id, v, label, adj, word, strong }].
export function traits(s) {
  const m = peek(s);
  if (!m) return [];
  return AXES.map(a => {
    const v = m.v[a.id], x = Math.abs(v);
    const word = x < 15 ? 'equilibrato' : x < 35 ? 'un po\'' : x < STRONG ? '' : 'molto';
    return { id: a.id, v, label: x < 15 ? `Né ${a.posAdj} né ${a.negAdj}` : poleOf(a.id, v), adj: adjOf(a.id, v), word, strong: x >= STRONG };
  });
}
// Il tratto più marcato (|v| >= min), o null.
export function dominant(s, min = 25) {
  const m = peek(s);
  if (!m) return null;
  let best = null;
  for (const k of IDS) if (Math.abs(m.v[k]) >= min && (!best || Math.abs(m.v[k]) > Math.abs(m.v[best]))) best = k;
  return best ? { id: best, v: m.v[best], adj: adjOf(best, m.v[best]) } : null;
}
// Le pietre miliari non ancora festeggiate su un telefono.
export function pendingStrong(s) {
  const m = peek(s);
  if (!m) return [];
  return Object.keys(m.strong).filter(k => !m.ack[k]).sort((a, b) => m.strong[a] - m.strong[b]);
}
const KEY_RE = /^(coraggio|gioco|gola|coccole|curiosita)[+-]$/;

// ---------- azioni ----------

// Il telefono ha festeggiato un tratto forte: lo segna (e l'altro riceve l'avviso).
function seen(s, t, args, by) {
  if (!by || !s.players || !s.players[by] || !s.pet) return S.res(false, '', 'neutral');
  const m = mindOf(s, t);
  const key = String((args && args.key) || '');
  if (!KEY_RE.test(key) || !m.strong[key] || m.ack[key]) return S.res(false, '', 'neutral');
  m.ack[key] = t;
  const id = key.slice(0, -1), sign = key.endsWith('+') ? 1 : -1;
  return S.res(true, '', 'love', { key, axis: id, adj: sign > 0 ? AXIS[id].posAdj : AXIS[id].negAdj });
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'mind.seen' || !r.ok || !s.pet) return [];
  return others.map(pid => ({ pid, title: `${s.pet.name} ha un carattere tutto suo`, body: `È diventato proprio ${r.adj}! Lo trovate nel Diario, scheda Lui.`, tag: 'mind' }));
}

export default {
  id: 'mind',
  actions: { seen },
  quiet: [],
  tick,
  notify,
  onHatch,
};
