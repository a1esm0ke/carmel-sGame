// Modulo "gym": Allenamenti. Regole pure, uguali sul server e sui telefoni.
// Quattro esercizi (boxe, pesi, corda, corsa), ognuno un mini-gioco di 40-45 secondi sul telefono.
// Il server apre la sessione (gym.start), sa da quando si gioca e controlla il punteggio che arriva con
// gym.session { kind, score, duration }: tetti di punti al secondo, durata mai oltre il tempo trascorso davvero.
// Si cresce piano: tre abilità (Forza, Resistenza, Agilità) che salgono poco al giorno e sempre meno a ogni
// allenamento in più dello stesso giorno; record, cinture di boxe nelle settimane, attrezzi nel negozio.
// In due ("Allenamento in coppia"): l'altro raggiunge la sessione, i punti si sommano e c'è il bonus del coach.
// Stato in s.gym (creato pigramente), solo oggetti semplici (JSON).
// Per altri moduli: s.gym.strength (1 … 1.3) è la forza del cucciolo, utile per esempio a Tira la corda.
import * as S from '../sim.js';
import * as R from '../rarity.js';

export const COUNTDOWN = 3000;     // 3, 2, 1… via!
export const WAIT = 30000;         // quanto si aspetta l'altro in coppia
export const MIN_DURATION = 8000;  // sotto non conta
export const MAX_DURATION = 60000; // nessun esercizio dura di più
export const SLACK = 2500;         // margine per la rete
export const GRACE = 20000;        // dopo la fine, quanto si aspettano i punti del secondo
export const DAILY_COINS = 4;      // zampette al giorno dagli allenamenti (vedi BALANCE.md)
export const COACH_BONUS = 0.2;    // in coppia: +20% sul punteggio di squadra
export const SWEAT_MS = 45 * S.MIN;

// I quattro esercizi. maxPerSec = tetto anti-imbroglio; good = punti al secondo di una sessione "ben fatta".
export const KINDS = {
  boxe:  { id: 'boxe',  label: 'Boxe',  dur: 40000, maxPerSec: 32, good: 14, skills: { forza: 0.6, agilita: 0.4 }, how: 'Colpisci il sacco a tempo: il cerchio si stringe, tocca quando arriva al sacco.', hint: 'Colpisci a tempo sul sacco' },
  pesi:  { id: 'pesi',  label: 'Pesi',  dur: 45000, maxPerSec: 12, good: 6,  skills: { forza: 1 }, how: 'Tieni premuto per alzare, lascia quando la barra è nella zona verde.', hint: 'Tieni premuto, lascia nel verde' },
  corda: { id: 'corda', label: 'Corda', dur: 40000, maxPerSec: 28, good: 11, skills: { agilita: 0.7, resistenza: 0.3 }, how: 'Tocca quando la corda passa sotto i piedi. Va sempre più veloce!', hint: 'Tocca quando passa la corda' },
  corsa: { id: 'corsa', label: 'Corsa', dur: 45000, maxPerSec: 10, good: 5.5, skills: { resistenza: 1 }, how: 'Tocca a sinistra e a destra, alternando. Non finire il fiato!', hint: 'Tocca sinistra e destra, alternando' },
};
export const KIND_IDS = Object.keys(KINDS);

export const SKILLS = {
  forza: { id: 'forza', label: 'Forza' },
  resistenza: { id: 'resistenza', label: 'Resistenza' },
  agilita: { id: 'agilita', label: 'Agilità' },
};
export const SKILL_IDS = Object.keys(SKILLS);

// La crescita: lenta, con rendimenti che calano nello stesso giorno.
export const PROGRESS = {
  baseXp: 4,          // punti abilità di un buon allenamento (prima sessione del giorno)
  dayFactor: 0.6,     // ogni sessione in più nello stesso giorno vale il 60% della precedente
  dailyCap: 6,        // punti massimi al giorno per abilità
  coopXp: 1.15,       // in coppia si impara un po' di più
  maxLevel: 10,
};
// Punti che servono per arrivare al livello L: 5·L·(L+1) → 10, 30, 60, 100, 150, … 550.
export const needFor = (L) => 5 * L * (L + 1);
export function levelOf(xp) {
  let L = 0;
  while (L < PROGRESS.maxLevel && xp >= needFor(L + 1)) L++;
  return L;
}

// I pesi: più pesanti si sbloccano col livello di Forza, gli ultimi anche con un attrezzo del negozio.
export const WEIGHTS = [
  { kg: 1, mult: 1,    lvl: 0, gear: null },
  { kg: 2, mult: 1.25, lvl: 2, gear: null },
  { kg: 4, mult: 1.5,  lvl: 4, gear: 'manubri_ferro' },
  { kg: 6, mult: 1.8,  lvl: 6, gear: 'bilanciere' },
];

// Gli attrezzi (si comprano nel Negozio, reparto Palestra). slot: dove si indossano/usano.
export const GEAR = {
  guantoni_rossi:   { name: 'Guantoni rossi', slot: 'gloves', price: 0, color: '#ff5a5f', free: true },
  guantoni_blu:     { name: 'Guantoni blu', slot: 'gloves', price: 12, color: '#3d7bff' },
  guantoni_rosa:    { name: 'Guantoni rosa', slot: 'gloves', price: 14, color: '#ff8fa8' },
  guantoni_menta:   { name: 'Guantoni menta', slot: 'gloves', price: 24, color: '#5fd1a8' },
  guantoni_stelle:  { name: 'Guantoni a stelle', slot: 'gloves', price: 60, color: '#8a5cf6', stars: true },
  guantoni_oro:     { name: 'Guantoni d\'oro del campione', slot: 'gloves', price: 300, color: '#ffc23d', gold: true, needs: 'cintura_argento', rarity: R.LEGENDARY },
  fascia_rosa:      { name: 'Fascia rosa', slot: 'band', price: 8, color: '#ff8fa8' },
  fascia_azzurra:   { name: 'Fascia azzurra', slot: 'band', price: 10, color: '#5ec8ff' },
  corda_base:       { name: 'Corda semplice', slot: 'rope', price: 0, color: '#d9a05b', free: true },
  corda_arcobaleno: { name: 'Corda arcobaleno', slot: 'rope', price: 32, color: 'rainbow' },
  corda_lucine:     { name: 'Corda con le lucine', slot: 'rope', price: 130, color: '#ffc23d', lights: true },
  manubri_ferro:    { name: 'Manubri di ferro (4 kg)', slot: 'weights', price: 45, color: '#6b6f80' },
  bilanciere:       { name: 'Bilanciere da campione (6 kg)', slot: 'weights', price: 140, color: '#2b1838' },
};
export const GEAR_IDS = Object.keys(GEAR);
export const gearRarity = (id) => R.ofItem(GEAR[id]);

// I traguardi: ognuno finisce anche nell'album (s.firsts['gym.<id>']).
export const BADGES = [
  { id: 'primo_gancio', label: 'Primo gancio', desc: 'Il primo allenamento di boxe', test: (g) => (g.days.boxe || 0) >= 1 },
  { id: 'primo_peso', label: 'Primo sollevamento', desc: 'Il primo allenamento coi pesi', test: (g) => (g.days.pesi || 0) >= 1 },
  { id: 'primo_salto', label: 'Primo saltello', desc: 'Il primo allenamento con la corda', test: (g) => (g.days.corda || 0) >= 1 },
  { id: 'primo_giro', label: 'Primo giro', desc: 'La prima corsa', test: (g) => (g.days.corsa || 0) >= 1 },
  { id: 'in_coppia', label: 'Allenamento in coppia', desc: 'Il primo allenamento in due', test: (g) => (g.coop || 0) >= 1 },
  { id: 'cintura_bronzo', label: 'Cintura di bronzo', desc: 'Boxe in 5 giorni diversi', test: (g) => (g.days.boxe || 0) >= 5 },
  { id: 'cintura_argento', label: 'Cintura d\'argento', desc: 'Boxe in 15 giorni diversi e Forza al livello 3', test: (g) => (g.days.boxe || 0) >= 15 && levelOf(g.xp.forza || 0) >= 3 },
  { id: 'cintura_oro', label: 'Cintura d\'oro', desc: 'Boxe in 30 giorni diversi e Forza al livello 6', test: (g) => (g.days.boxe || 0) >= 30 && levelOf(g.xp.forza || 0) >= 6 },
  { id: 'maratoneta', label: 'Piccolo maratoneta', desc: 'Corsa in 12 giorni diversi', test: (g) => (g.days.corsa || 0) >= 12 },
  { id: 'saltatore', label: 'Re della corda', desc: 'Corda in 12 giorni diversi', test: (g) => (g.days.corda || 0) >= 12 },
  { id: 'sollevatore', label: 'Braccia d\'acciaio', desc: 'Pesi da 6 kg', test: (g) => !!g.heavy6 },
  { id: 'squadra', label: 'Squadra affiatata', desc: '10 allenamenti in coppia', test: (g) => (g.coop || 0) >= 10 },
  { id: 'atleta', label: 'Atleta completo', desc: 'Forza, Resistenza e Agilità al livello 5', test: (g) => SKILL_IDS.every(k => levelOf(g.xp[k] || 0) >= 5) },
];
const BADGE = Object.fromEntries(BADGES.map(b => [b.id, b]));
export const BELTS = ['cintura_bronzo', 'cintura_argento', 'cintura_oro'];

const round = (v, d = 100) => Math.round(v * d) / d;
const no = (say, anim = 'neutral', extra) => S.res(false, say, anim, extra);
// Chi firma una riga del diario: uno solo -> by; in due -> nessun by e { pids } (la riga è di entrambi).
export const logWho = (ids) => (ids.length === 1 ? [ids[0], undefined] : [undefined, { pids: ids.slice() }]);

// ---------- lo stato ----------
function blank() {
  return {
    n: 0, live: null, last: null,
    xp: { forza: 0, resistenza: 0, agilita: 0 },
    day: null,                       // { key, sessions, xp: { forza… }, coins }
    days: {}, lastDay: {},           // giorni diversi per esercizio
    best: {}, team: {}, pr: {},      // record: miglior singolo, miglior squadra, record personali per giocatore
    sessions: 0, coop: 0, heavy6: false,
    badges: {},
    gear: { owned: { guantoni_rossi: true, corda_base: true }, gloves: 'guantoni_rossi', rope: 'corda_base', band: null },
    strength: 1, sweatUntil: 0,
  };
}
export function gymOf(s) { return (s && s.gym) || blank(); }
function ensure(s) {
  if (!s.gym || typeof s.gym !== 'object') s.gym = blank();
  const g = s.gym, b = blank();
  for (const k of Object.keys(b)) if (g[k] === undefined) g[k] = b[k];
  return g;
}

export const levels = (s) => Object.fromEntries(SKILL_IDS.map(k => [k, levelOf(gymOf(s).xp[k] || 0)]));
export const strengthOf = (s) => round(1 + 0.03 * levelOf(gymOf(s).xp.forza || 0));
export const hasGear = (s, id) => !!(gymOf(s).gear.owned || {})[id];

// I pesi che si possono usare adesso.
export function weightOk(s, i) {
  const w = WEIGHTS[i];
  if (!w) return false;
  return levelOf(gymOf(s).xp.forza || 0) >= w.lvl && (!w.gear || hasGear(s, w.gear));
}
// Il tetto di punti di una sessione (per esercizio, durata e peso).
export function scoreCap(kind, durationMs, weight = 0) {
  const k = KINDS[kind];
  if (!k) return 0;
  const mult = kind === 'pesi' ? (WEIGHTS[weight] || WEIGHTS[0]).mult : 1;
  return Math.floor(k.maxPerSec * mult * Math.max(0, durationMs) / 1000);
}
// Quanto è stata buona una sessione: 0 … 1.5 (1 = ben fatta e abbastanza lunga).
export function quality(kind, score, durationMs, weight = 0) {
  const k = KINDS[kind];
  if (!k || durationMs <= 0) return 0;
  const mult = kind === 'pesi' ? (WEIGHTS[weight] || WEIGHTS[0]).mult : 1;
  const rate = score / (durationMs / 1000) / (k.good * mult);
  return round(Math.max(0, Math.min(1.5, rate)) * Math.min(1, durationMs / 30000), 1000);
}

// Il cucciolo può allenarsi?
export function gymReady(s) {
  const e = S.petReady(s);
  if (e) return e;
  const p = s.pet;
  if (p.asleep) return no('Zzz… sta dormendo: l\'allenamento può aspettare.', 'sleep');
  if (p.sick) return no('Non sta bene: oggi si riposa.', 'sick');
  if (p.energy < 20) return no('È troppo stanco per allenarsi. Prima un pisolino!', 'tired');
  if (p.full < 15) return no('Ha la pancia vuota: prima la pappa, poi la palestra.', 'hungry');
  return null;
}

const pubLive = (L) => L && ({ id: L.id, kind: L.kind, mode: L.mode, phase: L.phase, players: L.players.slice(), startedAt: L.startedAt, until: L.until, weight: L.weight });

function newLive(s, t, by, kind, coop, weight) {
  const g = ensure(s);
  g.n = (g.n || 0) + 1;
  g.live = {
    id: g.n, kind, mode: coop ? 'coop' : 'solo', phase: coop ? 'wait' : 'go', by, players: [by],
    createdAt: t, startedAt: coop ? null : t + COUNTDOWN, until: coop ? null : t + COUNTDOWN + KINDS[kind].dur,
    weight: kind === 'pesi' ? weight : 0, scores: {}, prog: {},
  };
  return g.live;
}

function cancelLive(s, t, say) {
  const g = s.gym, L = g.live;
  g.live = null;
  g.last = { id: L.id, kind: L.kind, mode: L.mode, players: L.players.slice(), at: t, cancelled: true, say };
  return S.res(true, say, 'neutral', { finished: true, cancelled: true, session: g.last });
}

// Chiude la sessione se è il momento (attesa scaduta, o punti del secondo mai arrivati).
export function settle(s, t) {
  const g = s.gym;
  if (!g || !g.live) return null;
  const L = g.live;
  if (L.phase === 'wait') return t >= L.createdAt + WAIT ? cancelLive(s, t, 'Non è arrivato nessuno: allenamento rimandato.') : null;
  if (t < L.until + GRACE) return null;
  if (!Object.keys(L.scores).length) { g.live = null; return null; } // nessuno ha mandato i punti: si lascia perdere
  return finish(s, t);
}

// Il giorno della coppia: sessioni, punti abilità e zampette di oggi.
function today(s, t) {
  const g = s.gym, key = S.dateKey(t, s.tz);
  if (!g.day || g.day.key !== key) g.day = { key, sessions: 0, xp: { forza: 0, resistenza: 0, agilita: 0 }, coins: 0 };
  return g.day;
}

// Quanto cresce ogni abilità per una sessione (senza cambiare lo stato).
export function xpGain(s, t, kind, q, opts = {}) {
  const g = gymOf(s), key = S.dateKey(t, s.tz);
  const day = g.day && g.day.key === key ? g.day : { sessions: 0, xp: {} };
  const dim = Math.pow(PROGRESS.dayFactor, day.sessions || 0);
  const qf = 0.4 + 0.6 * Math.min(1.5, Math.max(0, q));
  const heavy = kind === 'pesi' ? 1 + ((WEIGHTS[opts.weight || 0] || WEIGHTS[0]).mult - 1) * 0.5 : 1;
  const coop = opts.coop ? PROGRESS.coopXp : 1;
  const out = {};
  for (const [sk, w] of Object.entries(KINDS[kind].skills)) {
    const raw = PROGRESS.baseXp * w * qf * dim * heavy * coop;
    out[sk] = round(Math.max(0, Math.min(raw, PROGRESS.dailyCap - ((day.xp && day.xp[sk]) || 0))));
  }
  return out;
}

function finish(s, t) {
  const g = s.gym, L = g.live, p = s.pet;
  const ids = Object.keys(L.scores);
  const duo = L.mode === 'coop' && ids.length >= 2;
  const raw = ids.reduce((a, id) => a + L.scores[id].score, 0);
  const total = Math.round(raw * (duo ? 1 + COACH_BONUS : 1));
  const dur = Math.max(...ids.map(id => L.scores[id].duration));
  // la qualità: la media dei giocatori, col bonus del coach
  const q = round(ids.reduce((a, id) => a + quality(L.kind, L.scores[id].score, L.scores[id].duration, L.weight), 0) / ids.length * (duo ? 1 + COACH_BONUS : 1), 1000);
  const day = today(s, t);
  const gain = xpGain(s, t, L.kind, q, { weight: L.weight, coop: duo });
  const before = levels(s);
  for (const [sk, v] of Object.entries(gain)) { g.xp[sk] = round((g.xp[sk] || 0) + v); day.xp[sk] = round((day.xp[sk] || 0) + v); }
  day.sessions++;
  const after = levels(s);
  const levelUps = SKILL_IDS.filter(k => after[k] > before[k]).map(k => ({ skill: k, level: after[k] }));

  // giorni diversi, contatori
  const key = day.key;
  if (g.lastDay[L.kind] !== key) { g.lastDay[L.kind] = key; g.days[L.kind] = (g.days[L.kind] || 0) + 1; }
  g.sessions = (g.sessions || 0) + 1;
  if (duo) g.coop = (g.coop || 0) + 1;
  if (L.kind === 'pesi' && WEIGHTS[L.weight] && WEIGHTS[L.weight].kg >= 6) g.heavy6 = true;

  // record
  const records = [];
  for (const id of ids) {
    const sc = L.scores[id].score;
    g.pr[id] = g.pr[id] || {};
    if (sc > (g.pr[id][L.kind] || 0)) { if (g.pr[id][L.kind]) records.push({ kind: 'pr', by: id, score: sc }); g.pr[id][L.kind] = sc; }
    if (!g.best[L.kind] || sc > g.best[L.kind].score) { if (g.best[L.kind]) records.push({ kind: 'best', by: id, score: sc }); g.best[L.kind] = { score: sc, by: id, at: t }; }
  }
  if (duo && (!g.team[L.kind] || total > g.team[L.kind].score)) { if (g.team[L.kind]) records.push({ kind: 'team', score: total }); g.team[L.kind] = { score: total, at: t, players: ids.slice() }; }

  // il cucciolo: fatica, fame, buonumore e sudore
  const f = Math.min(1, dur / 45000);
  p.energy = S.clamp(p.energy - (5 + 5 * f) * (duo ? 1.1 : 1));
  p.full = S.clamp(p.full - (3 + 2 * f));
  p.mood = S.clamp(p.mood + (duo ? 10 : 6) + Math.round(3 * Math.min(1, q)));
  p.clean = S.clamp(p.clean - 4);
  g.sweatUntil = t + SWEAT_MS;
  g.strength = strengthOf(s);
  for (const id of ids) { S.care(s, t, id, duo ? 3 : 2); S.habit(s, id, 'gym'); }
  S.count(p, 'gym');

  // zampette: poche, con un tetto al giorno
  const want = (duo ? 2 : 1) + (records.length ? 1 : 0);
  const coins = Math.max(0, Math.min(want, DAILY_COINS - day.coins));
  if (coins) { S.earn(s, coins); day.coins += coins; }

  // traguardi
  const badges = [];
  for (const b of BADGES) {
    if (g.badges[b.id] || !b.test(g)) continue;
    g.badges[b.id] = t;
    badges.push(b.id);
    S.firstTime(s, 'gym.' + b.id, t, b.id === 'primo_gancio' ? `Il primo gancio di ${p.name}!` : `Allenamenti: ${b.label}`);
  }
  S.firstTime(s, 'gym', t, `Il primo allenamento: ${KINDS[L.kind].label.toLowerCase()}`);

  const names = ids.map(id => S.whoName(s, id)).filter(Boolean);
  const who = names.length ? names.join(' e ') : 'Qualcuno';
  const k = KINDS[L.kind];
  // In coppia la riga del diario è di tutti e due: niente "by" (così "Mentre eri via" la mostra a ciascuno una volta)
  // e in "pids" chi c'era. Da solo resta di chi si è allenato.
  const [lby, lx] = logWho(ids);
  S.log(s, t, duo
    ? `${p.name} si è allenato a ${k.label.toLowerCase()} con ${who}: ${total} punti di squadra.`
    : `${p.name} si è allenato a ${k.label.toLowerCase()} con ${who}: ${total} punti.`, 'play', lby, lx);
  for (const lu of levelUps) S.log(s, t, `${p.name} è salito di livello: ${SKILLS[lu.skill].label} ${lu.level}!`, 'play', lby, lx);
  for (const b of badges) if (BELTS.includes(b) || b === 'atleta') S.log(s, t, `${p.name} ha conquistato: ${BADGE[b].label}!`, 'play', lby, lx);

  let say, anim;
  if (badges.some(b => BELTS.includes(b))) { say = `${BADGE[badges.filter(b => BELTS.includes(b)).pop()].label}! È fierissimo.`; anim = 'love'; }
  else if (levelUps.length) { say = `${SKILLS[levelUps[0].skill].label} al livello ${levelUps[0].level}!`; anim = 'love'; }
  else if (records.length) { say = 'Nuovo record! Sbuffa tutto contento.'; anim = 'happy'; }
  else if (duo) { say = 'Che squadra! Il coach è fiero di voi.'; anim = 'love'; }
  else if (q >= 1) { say = 'Che allenamento! È sudato ma felice.'; anim = 'happy'; }
  else if (q >= 0.5) { say = 'Bravo! Un po\' di fiatone, ma ce l\'ha fatta.'; anim = 'happy'; }
  else { say = 'Si è impegnato… la prossima volta andrà meglio!'; anim = 'neutral'; }
  if (day.sessions > 3 && !levelUps.length && !records.length) say = 'Per oggi si è allenato tanto: domani impara di più.';

  g.last = {
    id: L.id, kind: L.kind, mode: L.mode, players: ids, at: t, weight: L.weight,
    scores: Object.fromEntries(ids.map(id => [id, L.scores[id].score])), total, coach: duo, q, gain, levelUps, records, badges, coins, say, anim,
  };
  g.live = null;
  return S.res(true, say, anim, { finished: true, coins, session: g.last });
}

// ---------- azioni ----------
// args { kind, coop, weight }: in coppia solo se l'altro c'è (lo decide il telefono).
function start(s, t, a, by) {
  const e = gymReady(s);
  if (e) return e;
  const g = ensure(s);
  settle(s, t);
  if (g.live) {
    const L = g.live;
    if (L.phase === 'wait' && !L.players.includes(by)) return join(s, t, a, by);
    if (L.phase === 'wait' && L.by === by) g.live = null; // chi aspetta può ricominciare (anche cambiando esercizio)
    else if (L.phase === 'go' && L.players.includes(by) && t > L.until + SLACK && !L.scores[by]) g.live = null;
    else return no('C\'è già un allenamento in corso.', 'neutral', { live: pubLive(L) });
  }
  const kind = String((a && a.kind) || '');
  if (!Object.prototype.hasOwnProperty.call(KINDS, kind)) return no('Questo esercizio non c\'è.'); // non "__proto__"…
  const weight = kind === 'pesi' ? Math.max(0, Math.min(WEIGHTS.length - 1, Math.floor(+a.weight || 0))) : 0;
  if (kind === 'pesi' && !weightOk(s, weight)) {
    const w = WEIGHTS[weight];
    return no(w.gear && !hasGear(s, w.gear) ? `Per i ${w.kg} kg servono ${GEAR[w.gear].name.toLowerCase()}: si trovano nel negozio.` : `I ${w.kg} kg sono troppo pesanti: serve Forza ${w.lvl}.`);
  }
  const coop = !!(a && a.coop) && Object.keys(s.players || {}).length >= 2;
  const L = newLive(s, t, by, kind, coop, weight);
  return S.res(true, coop ? 'Aspettiamo l\'altro per allenarci in coppia…' : 'Tre, due, uno… si comincia!', 'happy', { live: pubLive(L) });
}

function join(s, t, a, by) {
  const e = gymReady(s);
  if (e) return e;
  const g = ensure(s);
  settle(s, t);
  const L = g.live;
  if (!L || L.phase !== 'wait') return no('Non c\'è nessun allenamento da raggiungere.');
  if (L.players.includes(by)) return no('Ti stai già allenando.', 'neutral', { live: pubLive(L) });
  if (!s.players || !s.players[by]) return no('Non fai parte del nido.');
  L.players.push(by);
  L.phase = 'go';
  L.startedAt = t + COUNTDOWN;
  L.until = L.startedAt + KINDS[L.kind].dur;
  return S.res(true, 'In coppia! Lui si allena in mezzo a voi.', 'happy', { live: pubLive(L) });
}

function cancel(s, t, a, by) {
  const g = ensure(s);
  settle(s, t);
  const L = g.live;
  if (!L || !L.players.includes(by)) return no('');
  if (L.phase === 'wait' && L.by === by) return cancelLive(s, t, 'Va bene, allenamento rimandato.');
  if (L.phase === 'go' && L.mode === 'solo') { g.live = null; return S.res(true, 'Va bene, basta così per ora.', 'neutral', { finished: true, cancelled: true }); }
  return no('');
}

// I punti parziali durante una sessione in coppia (per vederli sull'altro telefono). Azione "quiet".
function progress(s, t, a, by) {
  const g = ensure(s), L = g.live;
  if (!L || L.phase !== 'go' || !L.players.includes(by) || t < L.startedAt) return S.res(true, '', null, { taken: 0 });
  const el = Math.min(KINDS[L.kind].dur, t - L.startedAt + SLACK);
  const v = Math.max(0, Math.min(Math.floor(+a.score || 0), scoreCap(L.kind, el, L.weight)));
  L.prog[by] = v;
  return S.res(true, '', null, { taken: v });
}

// La fine di un esercizio: { kind, score, duration } dal telefono, controllati qui.
function session(s, t, a, by) {
  const g = ensure(s);
  const done = settle(s, t);
  const L = g.live;
  if (!L) return done || no('Prima si comincia l\'allenamento.', 'neutral', { ended: true, session: g.last });
  if (!L.players.includes(by)) return no('Non ti stai allenando.');
  if (L.phase !== 'go') return no('Aspetta che arrivi l\'altro.');
  const kind = String((a && a.kind) || '');
  if (kind !== L.kind) return no('Non è questo l\'esercizio di adesso.');
  if (L.scores[by]) return no('I tuoi punti sono già arrivati.', 'neutral', { live: pubLive(L) });
  const elapsed = t - L.startedAt;
  if (elapsed < MIN_DURATION) return no('Troppo presto: l\'esercizio è appena cominciato.');
  let duration = Math.floor(+a.duration || 0);
  if (!Number.isFinite(duration) || duration <= 0) duration = elapsed;
  duration = Math.max(0, Math.min(duration, elapsed + SLACK, KINDS[kind].dur + SLACK, MAX_DURATION));
  if (duration < MIN_DURATION) return no('Troppo poco per contare: almeno qualche secondo!');
  const want = Math.max(0, Math.floor(+a.score || 0));
  const cap = scoreCap(kind, duration, L.weight);
  const score = Math.min(Number.isFinite(want) ? want : 0, cap);
  L.scores[by] = { score, duration };
  L.prog[by] = score;
  const all = L.players.every(id => L.scores[id]);
  if (all) return finish(s, t);
  return S.res(true, 'Fatto! Aspettiamo i punti dell\'altro…', 'happy', { waiting: true, score, capped: want > cap, live: pubLive(L) });
}

// Attrezzi: comprare e scegliere.
export function gearLocked(s, id) {
  const d = GEAR[id];
  if (!d || !d.needs) return null;
  return gymOf(s).badges[d.needs] ? null : `Serve la ${BADGE[d.needs].label.toLowerCase()}`;
}
function buy(s, t, a, by) {
  const id = String((a && a.id) || '');
  const d = GEAR[id];
  if (!d || d.free) return no('Questo attrezzo non c\'è.');
  const g = ensure(s);
  if (g.gear.owned[id]) return no('Ce l\'avete già.');
  const lock = gearLocked(s, id);
  if (lock) return no(`${lock}: allenatevi ancora un po'!`);
  if (s.coins < d.price) return no(`Servono ${d.price} zampette: ne avete ${s.coins}.`);
  s.coins -= d.price;
  g.gear.owned[id] = true;
  if (d.slot !== 'weights') g.gear[d.slot] = id;
  const rar = gearRarity(id);
  S.firstTime(s, 'gym.gear', t, `Il primo attrezzo da palestra: ${d.name.toLowerCase()}`);
  if (rar === R.LEGENDARY) S.firstTime(s, 'gym.' + id, t, `${d.name}: leggendari!`);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha comprato per la palestra: ${d.name.toLowerCase()} (${R.label(rar).toLowerCase()}).`, 'shop', by);
  return S.res(true, rar === R.LEGENDARY ? 'Li indossa e si sente un campione!' : 'Nuovo attrezzo!', 'happy', { id, price: d.price, rarity: rar });
}
function equip(s, t, a, by) {
  const id = a && a.id === null ? null : String((a && a.id) || '');
  const g = ensure(s);
  if (id === null || id === '') { g.gear.band = null; return S.res(true, '', null, { band: null }); }
  const d = GEAR[id];
  if (!d || !g.gear.owned[id] || d.slot === 'weights') return no('Questo attrezzo non ce l\'avete.');
  g.gear[d.slot] = g.gear[d.slot] === id && d.slot === 'band' ? null : id;
  return S.res(true, '', null, { id, slot: d.slot, on: g.gear[d.slot] === id });
}

function tick(s, t) { if (s.gym && s.gym.live) settle(s, t); }

function notify(s, ev, others) {
  const r = ev.result || {};
  const ss = r.session;
  if (!r.ok || !ss || !s.pet || ss.cancelled) return [];
  const belt = (ss.badges || []).filter(b => BELTS.includes(b) || b === 'atleta').pop();
  if (!belt) return [];
  return others.map(pid => ({ pid, title: `${s.pet.name}: ${BADGE[belt].label}!`, body: 'Si è allenato tanto e ce l\'ha fatta. Venite a vederlo!', tag: 'gym' }));
}

export default {
  id: 'gym',
  actions: { start, join, cancel, progress, session, buy, equip },
  quiet: ['progress'],
  tick,
  notify,
};
