// Modulo "tricks": insegnargli i trucchi. Regole pure (server e telefoni).
// Ci vuole tempo: poche prove utili ogni tre ore, un tetto di progressi al giorno,
// e se non si ripassa per giorni se ne dimentica un po'.
import * as S from '../sim.js';

// In ordine: ognuno si sblocca quando il precedente arriva al 40%.
export const TRICKS = [
  { id: 'seduto', label: 'Seduto', gesture: 'down', diff: 1, how: 'Scorri in giù sopra di lui', verb: 'a sedersi' },
  { id: 'zampa', label: 'Zampa', gesture: 'tap', diff: 1.15, how: 'Tocca la sua zampa, in basso', verb: 'a dare la zampa' },
  { id: 'giravolta', label: 'Giravolta', gesture: 'circle', diff: 1.3, how: 'Disegna un cerchio intorno a lui', verb: 'a fare la giravolta' },
  { id: 'saluta', label: 'Saluta', gesture: 'wave', diff: 1.5, how: 'Scorri a destra e a sinistra, avanti e indietro', verb: 'a salutare' },
  { id: 'rotola', label: 'Rotola', gesture: 'circle2', diff: 1.7, how: 'Disegna due cerchi di fila, senza staccare il dito', verb: 'a rotolare' },
  { id: 'morto', label: 'Fai il morto', gesture: 'tapHold', diff: 1.9, how: 'Tocca due volte e tieni premuto', verb: 'a fare il morto' },
];
export const GESTURES = ['down', 'tap', 'circle', 'wave', 'circle2', 'tapHold'];

export const RULES = {
  window: 3 * S.HOUR,   // finestra della stanchezza
  perWindow: 6,         // prove utili per trucco in ogni finestra
  dailyCap: 7,          // punti massimi al giorno (diviso la difficoltà)
  unlockAt: 40,
  learnedAt: 100,
  rustyBelow: 80,
  refreshAt: 95,
  forgetAfter: 5 * S.DAY,
  forgetPerDay: 2,
  coinsPerDay: 3,
};

const byId = Object.fromEntries(TRICKS.map(x => [x.id, x]));
const blank = () => ({ p: 0, best: 0, last: 0, win: [], day: null, gain: 0, by: {}, ok: 0, tries: 0, learnedAt: null, rusty: false });

// Lettura senza modificare lo stato (anche per l'interfaccia).
export function trickState(s, id) {
  const all = s.pet && s.pet.tricks && s.pet.tricks.list;
  return (all && all[id]) || blank();
}
function ensure(s, id) {
  const p = s.pet;
  p.tricks = p.tricks || { list: {}, coinDay: null, coins: 0 };
  p.tricks.list[id] = p.tricks.list[id] || blank();
  return p.tricks.list[id];
}

export function unlocked(s, id) {
  const i = TRICKS.findIndex(x => x.id === id);
  if (i < 0) return false;
  return i === 0 || trickState(s, TRICKS[i - 1].id).best >= RULES.unlockAt;
}

// Prove ancora utili in questa finestra, e quando torna la voglia.
export function attemptsLeft(s, id, t) {
  const w = trickState(s, id).win.filter(x => t - x < RULES.window);
  return { left: Math.max(0, RULES.perWindow - w.length), freshAt: w.length ? w[0] + RULES.window : t };
}

// Chi l'ha allenato di più su tutti i trucchi (deve staccare l'altro di un po').
export function trainerOf(s, id) {
  const tot = {};
  const ids = id ? [id] : TRICKS.map(x => x.id);
  for (const k of ids) for (const [pid, n] of Object.entries(trickState(s, k).by)) tot[pid] = (tot[pid] || 0) + n;
  const e = Object.entries(tot).sort((a, b) => b[1] - a[1]);
  if (!e.length || e[0][1] < 5) return null;
  if (e.length > 1 && e[0][1] < e[1][1] * 1.2 + 2) return null;
  return e[0][0];
}
export function practiceBy(s) {
  const tot = {};
  for (const x of TRICKS) for (const [pid, n] of Object.entries(trickState(s, x.id).by)) tot[pid] = (tot[pid] || 0) + n;
  return tot;
}

export function chanceOf(s, id, by) {
  const p = s.pet, tr = trickState(s, id), def = byId[id];
  let c = 0.10 + 0.45 * tr.p / 100;
  c += (p.mood - 50) / 400;
  if (p.energy < 30) c -= 0.12;
  c += ((p.bond && p.bond[by]) || 0) / 100 * 0.15;
  const top = trainerOf(s);
  if (top && by) c += top === by ? 0.07 : -0.05;
  c -= (def.diff - 1) * 0.08;
  return Math.max(0.04, Math.min(0.92, c));
}

function refuse(s, t) {
  const r = S.petReady(s);
  if (r) return r;
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo.', 'sleep');
  if (p.sick) return S.res(false, 'Non sta bene: oggi niente lezioni.', 'sick');
  if (p.grudgeUntil > t) return S.res(false, 'È offeso, non ti ascolta.', 'angry');
  if (p.energy < 15) return S.res(false, 'È troppo stanco per imparare.', 'tired');
  return null;
}

function tryTrick(s, t, args, by) {
  const no = refuse(s, t);
  if (no) return no;
  const id = String(args.trick || ''), gesture = String(args.gesture || '');
  const def = Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null; // "__proto__", "constructor"…: non sono trucchi
  if (!def) return S.res(false, 'Questo trucco non esiste.', 'neutral');
  if (!unlocked(s, id)) {
    const prev = TRICKS[TRICKS.indexOf(def) - 1];
    return S.res(false, `Prima deve imparare meglio ${prev.label}.`, 'neutral');
  }
  if (!GESTURES.includes(gesture) || gesture !== def.gesture) {
    return S.res(false, 'Ti guarda perplesso: non ha capito il gesto.', 'neutral', { trick: id, wrongGesture: true });
  }
  const { left, freshAt } = attemptsLeft(s, id, t);
  if (!left) return S.res(false, 'Basta, è stanco di questo trucco.', 'tired', { trick: id, tired: true, freshAt });

  const p = s.pet, name = p.name;
  const chance = chanceOf(s, id, by);
  const tr = ensure(s, id);
  tr.win = tr.win.filter(x => t - x < RULES.window);
  tr.win.push(t);
  tr.last = t;
  tr.tries++;
  if (by) tr.by[by] = (tr.by[by] || 0) + 1;
  const dk = S.dateKey(t, s.tz);
  if (tr.day !== dk) { tr.day = dk; tr.gain = 0; }
  const cap = RULES.dailyCap / def.diff;
  const success = S.rnd(s) < chance;
  const roll = S.rnd(s);
  let gain = success ? (2 + 3 * roll) / def.diff : 0.5 / def.diff;
  gain = Math.max(0, Math.min(gain, cap - tr.gain, 100 - tr.p));
  tr.gain += gain;
  tr.p = Math.min(100, tr.p + gain);
  const prevBest = tr.best;
  tr.best = Math.max(tr.best, tr.p);
  p.energy = S.clamp(p.energy - 0.6);
  p.full = S.clamp(p.full - 0.3);
  S.count(p, 'trick');
  S.habit(s, by, 'trick');
  let coins = 0, newly = false, refreshed = false, unlockedNext = null;
  if (success) {
    tr.ok++;
    p.mood = S.clamp(p.mood + 3);
    S.care(s, t, by, 1);
    const st = p.tricks;
    if (st.coinDay !== dk) { st.coinDay = dk; st.coins = 0; }
    if (st.coins < RULES.coinsPerDay) { st.coins++; coins += S.earn(s, 1); }
    S.firstTime(s, 'trucchi', t, `La prima volta che ha obbedito: ${def.label}`);
  } else {
    S.care(s, t, by, 0.3);
  }
  const who = S.whoName(s, by);
  if (!tr.learnedAt && tr.p >= RULES.learnedAt) {
    tr.learnedAt = t; newly = true;
    coins += S.earn(s, 5);
    const learnedCount = TRICKS.filter(x => trickState(s, x.id).learnedAt).length;
    S.firstTime(s, 'trucco_' + id, t, learnedCount === 1 ? `Il primo trucco: ${def.label}!` : `Ha imparato: ${def.label}!`);
    const top = trainerOf(s, id);
    log(s, t, `${name} ha imparato ${def.verb}!${top ? ` L'ha allenato soprattutto ${S.whoName(s, top)}.` : ' Ci avete lavorato tutti e due.'}`, by);
  } else if (tr.rusty && tr.p >= RULES.refreshAt) {
    tr.rusty = false; refreshed = true;
    log(s, t, `${name} si è ripassato ${def.label}: ora se lo ricorda di nuovo.`, by);
  }
  const i = TRICKS.indexOf(def);
  if (TRICKS[i + 1] && tr.best >= RULES.unlockAt && prevBest < RULES.unlockAt) {
    unlockedNext = TRICKS[i + 1].id;
    log(s, t, `${name} è pronto per un trucco nuovo: ${TRICKS[i + 1].label}.`, by);
  }
  if (success && tr.ok === 1 && !newly) log(s, t, `${name} ha fatto ${def.label} per la prima volta${who ? ` con ${who}` : ''}. Ancora tanta strada!`, by);

  let say;
  if (newly) say = `Ce l'ha fatta! Ha imparato: ${def.label}!`;
  else if (refreshed) say = 'Adesso se lo ricorda!';
  else if (success && gain === 0 && tr.p < 100) say = 'Bravo! Ma per oggi ha imparato abbastanza.';
  else if (success) say = tr.p >= 100 ? 'Perfetto!' : tr.p > 60 ? 'Bravissimo!' : tr.p > 25 ? 'Ci sta prendendo la mano!' : 'Quasi per caso… ma ci è riuscito!';
  else say = tr.p > 60 ? 'Si è distratto…' : 'Non ha capito… ma ci prova.';
  return S.res(true, say, success ? 'happy' : 'neutral', {
    trick: id, success, gain: Math.round(gain * 10) / 10, progress: Math.round(tr.p * 10) / 10,
    left: RULES.perWindow - tr.win.length, newly, refreshed, unlockedNext, coins,
  });
}

function log(s, t, text, by) { S.log(s, t, text, 'trick', by); }

// Se non si ripassa per più di cinque giorni, se ne dimentica piano piano.
function tick(s, t, h) {
  const st = s.pet.tricks;
  if (!st) return;
  for (const def of TRICKS) {
    const tr = st.list[def.id];
    if (!tr || tr.p <= 0 || !tr.last || t - tr.last <= RULES.forgetAfter) continue;
    const floor = tr.learnedAt ? 40 : 0;
    tr.p = Math.max(floor, tr.p - RULES.forgetPerDay * h / 24);
    if (tr.learnedAt && !tr.rusty && tr.p < RULES.rustyBelow) {
      tr.rusty = true;
      log(s, t, `${s.pet.name} non fa ${def.label} da tanto: è un po' arrugginito, serve un ripasso.`);
    }
  }
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok || !r.newly || !s.pet) return [];
  const def = byId[r.trick];
  const who = S.whoName(s, ev.by) || 'Qualcuno';
  return others.map(pid => ({ pid, title: `${s.pet.name} ha imparato un trucco!`, body: `${def.label}: gliel'ha insegnato ${who}.`, tag: 'tricks' }));
}

export default {
  id: 'tricks',
  actions: { try: tryTrick },
  quiet: [],
  tick,
  notify,
};
