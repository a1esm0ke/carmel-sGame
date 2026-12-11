// Modulo "tug": Tira la corda. Regole pure, uguali sul server e sui telefoni.
// La corda ha un nodo: rope > 0 verso di voi, rope < 0 verso il cucciolo.
// Chi lo porta oltre il segno (±MARK) vince; allo scadere vince chi ha il nodo dalla sua parte.
import * as S from '../sim.js';

export const MARK = 40;          // il segno da superare
export const LIMIT = 46;         // la corda non va oltre
export const COUNTDOWN = 3000;   // 3, 2, 1… via!
export const DURATION = 18000;   // durata della sfida
export const WAIT = 20000;       // quanto si aspetta l'altro in due
export const RATE = 12;          // tirate al secondo al massimo, per giocatore
export const BURST = 1.5;        // secondi di tirate che si possono accumulare
export const DAILY_COINS = 8;    // zampette al giorno da questo gioco
const COOP_STRENGTH = 1.6;       // in due il cucciolo tira molto di più
const SPECIES_STRENGTH = { brace: 1.15, briciola: 1, muschio: 0.95, nuvola: 0.85, perla: 0.9, tartufo: 1, pigiamino: 0.85, dino: 1.15, lillo: 0.9, tic: 0.9, lupetto: 1.1, pinna: 1.05, volt: 1.2, bongo: 1.05, zigzag: 0.85, rocco: 1.25 };

const round = (v, d = 1000) => Math.round(v * d) / d;

// Il cucciolo può giocare? Ritorna un risultato di errore o null.
export function tugReady(s) {
  const e = S.petReady(s);
  if (e) return e;
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo, la corda può aspettare.', 'sleep');
  if (p.sick) return S.res(false, 'Non sta bene: niente tira e molla oggi.', 'sick');
  if (p.energy < 15) return S.res(false, 'È troppo stanco per tirare la corda.', 'tired');
  return null;
}

function state(s) {
  if (!s.tug) s.tug = { active: false, n: 0, last: null, day: null };
  return s.tug;
}

// Il cucciolo si scalda: nei primi RAMP secondi parte da un terzo della forza, così chi inizia un attimo dopo non ha già perso.
const RAMP = 4;
const forceAt = (g, tau) => g.base * Math.min(1, 0.35 + 0.65 * tau / RAMP) * (1 + 0.6 * Math.sin(g.w * tau + g.ph));
// Quanto ha tirato il cucciolo tra a e b (ms): forza integrata a passi fissi (uguale su server e telefoni).
function petPull(g, a, b) {
  if (b <= a) return 0;
  const ta = (a - g.startedAt) / 1000, tb = (b - g.startedAt) / 1000;
  const n = Math.max(1, Math.ceil((tb - ta) / 0.05)), h = (tb - ta) / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += forceAt(g, ta + (i + 0.5) * h);
  return sum * h;
}
// Forza del cucciolo in questo istante (per l'animazione: > base vuol dire che strattona).
export function petForce(g, t) {
  if (!g || !g.startedAt || t < g.startedAt) return 0;
  return forceAt(g, (t - g.startedAt) / 1000);
}

// Posizione del nodo all'istante t (senza cambiare lo stato), più eventuali tirate non ancora mandate.
export function ropeAt(g, t, extra = 0) {
  if (!g || !g.active || g.phase !== 'go') return g && g.last ? g.last.rope : 0;
  const end = Math.min(t, g.until);
  const from = Math.max(g.at, g.startedAt);
  const r = g.rope - (end > from ? petPull(g, from, end) : 0) + extra;
  return Math.max(-LIMIT, Math.min(LIMIT, r));
}

// Porta avanti la corda fino a t (non oltre la fine). Ritorna 'us' | 'pet' se qualcuno ha superato il segno.
function step(g, t) {
  const end = Math.min(t, g.until);
  const from = Math.max(g.at, g.startedAt);
  if (end > from) {
    g.rope = Math.max(-LIMIT, Math.min(LIMIT, g.rope - petPull(g, from, end)));
    g.at = end;
  }
  g.rope = round(g.rope);
  if (g.rope <= -MARK) return 'pet';
  if (g.rope >= MARK) return 'us';
  return null;
}

function finish(s, t, winner) {
  const g = s.tug, p = s.pet;
  const ids = g.players.slice();
  const duo = g.mode === 'coop' && ids.length >= 2;
  const usWin = winner === 'us';
  p.mood = S.clamp(p.mood + (usWin ? 8 : 12));
  p.energy = S.clamp(p.energy - (duo ? 10 : 8));
  p.full = S.clamp(p.full - 3);
  for (const id of ids) { S.care(s, t, id, duo ? 4 : 3); S.habit(s, id, 'tug'); }
  S.count(p, 'tug');

  const key = S.dateKey(t, s.tz);
  if (!g.day || g.day.key !== key) g.day = { key, coins: 0 };
  const want = usWin ? (duo ? 3 : 2) : 1;
  const coins = Math.max(0, Math.min(want, DAILY_COINS - g.day.coins));
  if (coins) { S.earn(s, coins); g.day.coins += coins; }

  S.firstTime(s, 'tug', t, 'La prima sfida a tira la corda');
  if (duo && usWin) S.firstTime(s, 'tugDuo', t, 'Vinta in due');

  const names = ids.map(id => S.whoName(s, id)).filter(Boolean);
  const who = names.length ? names.join(' e ') : 'Qualcuno';
  let say, anim;
  if (usWin && duo) { say = 'Vinta in due! È stremato ma felicissimo.'; anim = 'love'; }
  else if (usWin) { say = 'Hai vinto tu! Lui scodinzola lo stesso.'; anim = 'happy'; }
  else if (duo) { say = 'Ha vinto lui, contro tutti e due! È fierissimo.'; anim = 'happy'; }
  else { say = 'Ha vinto lui! È fierissimo di sé.'; anim = 'happy'; }
  // In due la riga è di tutti e due (niente "by", in "pids" chi c'era): "Mentre eri via" la mostra a ciascuno una volta.
  const [lby, lx] = ids.length === 1 ? [ids[0], undefined] : [undefined, { pids: ids.slice() }];
  S.log(s, t, usWin
    ? `${who} ${names.length > 1 ? 'hanno' : 'ha'} vinto a tira la corda contro ${p.name}.`
    : `${p.name} ha vinto a tira la corda contro ${who}.`, 'play', lby, lx);

  g.last = { id: g.id, winner, mode: g.mode, players: ids.slice(), rope: g.rope, at: t, coins, say, anim };
  g.active = false;
  return S.res(true, say, anim, { finished: true, coins, match: g.last });
}

function cancelMatch(s, t, say) {
  const g = s.tug;
  g.active = false;
  g.last = { id: g.id, winner: null, mode: g.mode, players: g.players.slice(), rope: 0, at: t, coins: 0, say, cancelled: true };
  return S.res(true, say, 'neutral', { finished: true, cancelled: true, match: g.last });
}

// Chiude la sfida se è il momento. Ritorna il risultato finale o null.
export function settle(s, t) {
  const g = s.tug;
  if (!g || !g.active) return null;
  if (g.phase === 'wait') return t >= g.createdAt + WAIT ? cancelMatch(s, t, 'Non è arrivato nessuno: la corda torna nella cesta.') : null;
  if (t < g.startedAt) return null;
  const w = step(g, t);
  if (w) return finish(s, t, w);
  if (t >= g.until) return finish(s, t, g.rope > 0 ? 'us' : 'pet');
  return null;
}

function newMatch(s, t, by, coop) {
  const g = state(s), p = s.pet;
  const energy = p.energy;
  const sp = SPECIES_STRENGTH[p.species] || 1;
  // Se si allena in palestra (s.gym.strength 1…1.3) tira un po' più forte: al massimo +15%.
  const gymK = 1 + Math.max(0, Math.min(0.3, ((s.gym && s.gym.strength) || 1) - 1)) * 0.5;
  const base = (7 + energy * 0.05) * sp * (0.85 + 0.35 * S.rnd(s)) * (coop ? COOP_STRENGTH : 1) * gymK;
  g.n = (g.n || 0) + 1;
  Object.assign(g, {
    active: true, id: g.n, mode: coop ? 'coop' : 'solo', phase: coop ? 'wait' : 'go',
    createdAt: t, startedAt: coop ? null : t + COUNTDOWN, until: coop ? null : t + COUNTDOWN + DURATION,
    at: coop ? null : t + COUNTDOWN, rope: 0, pulls: { [by]: 0 }, bucket: { [by]: 0 }, lastPull: { [by]: t + COUNTDOWN },
    players: [by], by,
    base: round(base), w: round(2 * Math.PI / (2.2 + 1.2 * S.rnd(s))), ph: round(2 * Math.PI * S.rnd(s)),
  });
  return g;
}

function go(g, t) {
  g.phase = 'go';
  g.startedAt = t + COUNTDOWN;
  g.until = g.startedAt + DURATION;
  g.at = g.startedAt;
  for (const id of g.players) g.lastPull[id] = g.startedAt;
}

// Il secondo giocatore raggiunge la sfida in due: si parte.
function join(s, t, args, by) {
  const e = tugReady(s);
  if (e) return e;
  const g = state(s);
  settle(s, t);
  if (!g.active || g.phase !== 'wait') return S.res(false, 'Non c\'è nessuna sfida da raggiungere.', 'neutral');
  if (g.players.includes(by)) return S.res(false, 'Sei già alla corda.', 'neutral', { match: pubMatch(g) });
  if (!s.players || !s.players[by]) return S.res(false, 'Non fai parte del nido.', 'neutral');
  g.players.push(by);
  g.pulls[by] = 0; g.bucket[by] = 0;
  go(g, t);
  return S.res(true, 'Tutti e due alla corda! Grrr!', 'happy', { match: pubMatch(g) });
}

const pubMatch = (g) => ({ id: g.id, mode: g.mode, phase: g.phase, startedAt: g.startedAt, until: g.until });

export default {
  id: 'tug',
  actions: {
    // args { coop }: in due solo se l'altro c'è (lo decide il telefono guardando chi è online).
    start(s, t, args, by) {
      const e = tugReady(s);
      if (e) return e;
      const g = state(s);
      settle(s, t);
      if (g.active) {
        if (g.phase === 'wait' && !g.players.includes(by)) return join(s, t, args, by);
        if (g.phase === 'wait' && g.by === by && !args.coop) { g.active = false; }
        else return S.res(false, 'C\'è già una sfida in corso.', 'neutral', { match: pubMatch(g) });
      }
      const coop = !!args.coop && Object.keys(s.players || {}).length >= 2;
      newMatch(s, t, by, coop);
      return S.res(true, coop ? 'Aspetta che arrivi anche l\'altro…' : 'Grrr! Ci sei?', 'happy', { match: pubMatch(g) });
    },
    join,
    // Chi ha aperto la sfida in due può rinunciare finché l'altro non arriva.
    cancel(s, t, args, by) {
      const g = state(s);
      settle(s, t);
      if (!g.active || g.phase !== 'wait' || g.by !== by) return S.res(false, '', 'neutral');
      return cancelMatch(s, t, 'Va bene, la corda torna nella cesta.');
    },
    // args { n }: tirate raccolte dal telefono (ogni ~250 ms). Limitate a RATE al secondo.
    pull(s, t, args, by) {
      const g = state(s);
      const done = settle(s, t);
      if (done) return done;
      if (!g.active) return S.res(false, '', 'neutral', { ended: true, match: g.last });
      if (!g.players.includes(by)) return S.res(false, 'Non sei alla corda.', 'neutral');
      if (g.phase !== 'go' || t < g.startedAt) return S.res(true, '', null, { taken: 0 });
      const n = Number.isFinite(+args.n) ? Math.max(0, +args.n) : 0;
      const since = Math.max(0, t - (g.lastPull[by] || g.startedAt)) / 1000;
      const bucket = Math.min(RATE * BURST, (g.bucket[by] || 0) + RATE * since);
      const taken = round(Math.min(n, bucket), 100);
      g.bucket[by] = round(bucket - taken);
      g.lastPull[by] = t;
      g.pulls[by] = round((g.pulls[by] || 0) + taken, 100);
      g.rope = Math.min(LIMIT, g.rope + taken);
      const w = step(g, t);
      if (w) return finish(s, t, w);
      return S.res(true, '', null, { taken });
    },
  },
  quiet: ['pull'],
  tick(s, t) { if (s.tug && s.tug.active) settle(s, t); },
  notify: null,
};
