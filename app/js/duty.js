// Turni, ore di silenzio e avvisi di Nido. Funzioni pure, condivise da server e telefoni:
// il server decide chi avvisare e quando, i telefoni mostrano chi è di turno.
import * as S from './sim.js';

const { MIN, HOUR, DAY } = S;
const DAY_FROM = 6, DAY_TO = 15;              // il turno "mattina" va dalle 6 alle 15, poi "sera"
export const DEFAULT_QUIET = { from: 23, to: 7, off: false };
export const MAX_PER_DAY = 6;                 // avvisi al giorno per persona (quelli gravi non contano)

// ---------- chi è di turno ----------

export function slotOf(s, t) {
  const h = S.hourOf(t, s.tz);
  return h >= DAY_FROM && h < DAY_TO ? 'day' : 'night';
}

// Solo i giocatori veri: un pid arrivato dal telefono come "__proto__" o "constructor" trovava un valore in s.players
// (quelli di Object.prototype), diventava "di turno" e poi rompeva il controllo degli avvisi (niente più notifiche).
const isPid = (s, pid) => typeof pid === 'string' && !!s.players && Object.prototype.hasOwnProperty.call(s.players, pid);

export function onDuty(s, t) {
  const ids = Object.keys(s.players || {});
  const d = s.duty || {};
  if (d.override && d.override.until > t && isPid(s, d.override.pid)) return d.override.pid;
  if (d.schedule && isPid(s, d.schedule[slotOf(s, t)])) return d.schedule[slotOf(s, t)];
  return isPid(s, d.holder) ? d.holder : ids[0] || null;
}

// Il prossimo cambio di turno (mattina/sera), per sapere fino a quando vale "ci penso io".
export function nextSwitch(s, t) {
  const start = slotOf(s, t);
  for (let x = t + 15 * MIN; x < t + DAY + HOUR; x += 15 * MIN) if (slotOf(s, x) !== start) return x;
  return t + 12 * HOUR;
}

export function quietOf(s, pid) {
  return Object.assign({}, DEFAULT_QUIET, (s.quiet || {})[pid]);
}

export function isQuiet(s, pid, t) {
  const q = quietOf(s, pid);
  if (q.off || q.from === q.to) return false;
  const h = S.hourOf(t, s.tz);
  return q.from > q.to ? (h >= q.from || h < q.to) : (h >= q.from && h < q.to);
}

export const escalateMin = (s) => (s.duty && s.duty.escalateMin) || 20;

// ---------- azioni sui turni (passano dal server come le altre) ----------

const nameOf = (s, pid) => S.whoName(s, pid) || 'Qualcuno';
const res = (ok, say) => ({ ok, say, anim: 'neutral' });

export function takeDuty(s, t, by) {
  s.duty = s.duty || {};
  const until = s.duty.schedule ? nextSwitch(s, t) : t + 12 * HOUR;
  s.duty.override = { pid: by, until };
  if (!s.duty.schedule) s.duty.holder = by;
  S.log(s, t, `${nameOf(s, by)} ha preso il testimone.`, 'duty', by);
  return res(true, 'Ora sei di turno tu.');
}

export function giveDuty(s, t, by) {
  const other = Object.keys(s.players).find(id => id !== by);
  if (!other) return res(false, 'Non c\'è ancora nessuno a cui passarlo.');
  s.duty = s.duty || {};
  const until = s.duty.schedule ? nextSwitch(s, t) : t + 12 * HOUR;
  s.duty.override = { pid: other, until };
  if (!s.duty.schedule) s.duty.holder = other;
  S.log(s, t, `${nameOf(s, by)} ha passato il testimone a ${nameOf(s, other)}.`, 'duty', by);
  return res(true, `Ora è di turno ${nameOf(s, other)}.`);
}

export function setSchedule(s, t, by, sched) {
  s.duty = s.duty || {};
  if (!sched) {
    s.duty.schedule = null;
    s.duty.override = null;
    S.log(s, t, `${nameOf(s, by)} ha tolto i turni fissi.`, 'duty', by);
    return res(true, 'Turni fissi tolti.');
  }
  const ok = (pid) => (isPid(s, pid) ? pid : null);
  s.duty.schedule = { day: ok(sched.day), night: ok(sched.night) };
  s.duty.override = null;
  const d = s.duty.schedule;
  S.log(s, t, `Nuovi turni: mattina ${d.day ? nameOf(s, d.day) : 'chi ha il testimone'}, sera ${d.night ? nameOf(s, d.night) : 'chi ha il testimone'}.`, 'duty', by);
  return res(true, 'Turni salvati.');
}

export function setQuiet(s, t, by, q) {
  s.quiet = s.quiet || {};
  const hour = (v, d) => (Number.isInteger(+v) && +v >= 0 && +v <= 23 ? +v : d);
  s.quiet[by] = { from: hour(q.from, 23), to: hour(q.to, 7), off: !!q.off };
  return res(true, 'Ore di silenzio salvate.');
}

export function setEscalate(s, t, by, min) {
  s.duty = s.duty || {};
  s.duty.escalateMin = [10, 20, 30, 60, 120].includes(+min) ? +min : 20;
  return res(true, 'Salvato.');
}

// ---------- i bisogni che meritano un avviso ----------

const PRIO = ['grave', 'malato', 'fame', 'cacca', 'sporco', 'nanna', 'broncio'];

export function needsAt(s, t) {
  if (s.phase !== 'pet' || s.pet.away) return [];
  const p = s.pet, out = [];
  if (p.flags && p.flags.grave) out.push('grave');
  else if (p.sick) out.push('malato');
  if (p.full < 30) out.push('fame');
  if (p.poops.length) out.push('cacca');
  if (p.clean < 30) out.push('sporco');
  const h = S.hourOf(t, s.tz);
  if (!p.asleep && !p.lightsOff && (h >= 22 || h < 4)) out.push('nanna');
  if ((p.lonely || 0) >= 4 && !p.asleep) out.push('broncio');
  return out;
}

const TEXT = {
  grave:   (n) => [`${n} è grave`, 'Nessuno passa da giorni. Ha bisogno di voi.'],
  malato:  (n) => [`${n} non sta bene`, 'Ha bisogno della medicina.'],
  fame:    (n) => [`${n} ha fame`, 'La pancia brontola. Cosa gli prepari?'],
  cacca:   (n) => [`${n} ha fatto la cacca`, 'Serve una pulita.'],
  sporco:  (n) => [`${n} è sporco`, 'Un bagnetto?'],
  nanna:   (n) => ['È ora di nanna', `${n} sbadiglia: spegnete la luce?`],
  broncio: (n) => [`${n} fa il broncio`, 'Nessuno lo guarda da ore.'],
};
const SHORT = { grave: 'è grave', malato: 'sta male', fame: 'ha fame', cacca: 'c\'è da pulire', sporco: 'è sporco', nanna: 'ha sonno', broncio: 'fa il broncio' };

function message(s, items, needs) {
  items.sort((a, b) => PRIO.indexOf(a.k) - PRIO.indexOf(b.k));
  const name = s.pet ? s.pet.name : 'Il cucciolo';
  const main = items[0];
  let [title, body] = TEXT[main.k](name);
  if (main.esc) { title = `${name} aspetta ancora`; body = `${body} Se hai un momento, ci pensi tu?`; }
  const rest = items.slice(1).map(i => SHORT[i.k]);
  if (rest.length) body += ` Inoltre ${rest.join(', ')}.`;
  return { title, body, tag: main.k, badge: needs.length };
}

// Controlla i bisogni e decide chi avvisare adesso. Aggiorna s.alerts e s.notified.
// presence: chi ha l'app aperta (non riceve notifiche: lo vede già).
export function checkAlerts(s, t, presence = []) {
  s.alerts = s.alerts || {};
  s.notified = s.notified || {};
  const needs = needsAt(s, t);
  for (const k of Object.keys(s.alerts)) if (!needs.includes(k)) delete s.alerts[k];
  for (const k of needs) if (!s.alerts[k]) s.alerts[k] = { since: t, stage: 0 };

  const ids = Object.keys(s.players);
  const duty = onDuty(s, t);
  const order = duty ? [duty, ...ids.filter(i => i !== duty)] : ids;
  const queue = {};
  const add = (pid, k, esc = false) => { (queue[pid] = queue[pid] || []).push({ k, esc }); };

  for (const k of needs) {
    const a = s.alerts[k];
    if (k === 'grave') {
      if (!a.sentAt || t - a.sentAt >= DAY) { ids.forEach(id => add(id, k)); a.sentAt = t; a.stage = 2; }
      continue;
    }
    if (a.stage === 0) {
      const target = order.find(id => !isQuiet(s, id, t));
      if (!target) continue; // tutti in silenzio: si riprova più tardi
      add(target, k); a.stage = 1; a.to = target; a.sentAt = t;
    } else if (a.stage === 1 && t - a.sentAt >= escalateMin(s) * MIN) {
      a.stage = 2;
      const next = ids.find(id => id !== a.to && !isQuiet(s, id, t));
      if (next) add(next, k, true);
    }
  }

  const out = [];
  const day = S.dateKey(t, s.tz);
  for (const [pid, items] of Object.entries(queue)) {
    if (presence.includes(pid)) continue;
    const n = s.notified[pid] && s.notified[pid].day === day ? s.notified[pid].n : 0;
    const urgent = items.some(i => i.k === 'grave' || i.k === 'malato');
    if (n >= MAX_PER_DAY && !urgent) continue;
    s.notified[pid] = { day, n: n + 1 };
    out.push({ pid, ...message(s, items, needs) });
  }
  return out;
}

// Quando serve ricontrollare: il prossimo passaggio all'altro, la fine del silenzio,
// o il primo nuovo bisogno che la simulazione prevede.
export function nextCheckAt(s, t) {
  let best = t + 6 * HOUR;
  for (const [k, a] of Object.entries(s.alerts || {})) {
    if (k === 'grave') best = Math.min(best, (a.sentAt || t) + DAY);
    else if (a.stage === 0) best = Math.min(best, t + 15 * MIN);
    else if (a.stage === 1) best = Math.min(best, a.sentAt + escalateMin(s) * MIN);
  }
  if (s.phase === 'pet') {
    const c = JSON.parse(JSON.stringify(s));
    const now = new Set(needsAt(s, t));
    for (let x = t + 5 * MIN; x < best; x += 5 * MIN) {
      S.advance(c, x);
      if (c.phase !== 'pet' || needsAt(c, x).some(k => !now.has(k))) { best = x; break; }
    }
  }
  return Math.max(best, t + MIN);
}

// Avvisi legati a ciò che fa l'altro (non ai bisogni del cucciolo).
export function eventMessages(s, ev, presence = []) {
  const out = [];
  const others = Object.keys(s.players).filter(id => id !== ev.by && !presence.includes(id));
  const who = nameOf(s, ev.by);
  if (ev.type === 'join') {
    for (const pid of others) out.push({ pid, title: 'Il nido è al completo', body: `Ora nel nido c'è anche ${who}. Scaldate l'uovo insieme!`, tag: 'nido' });
  } else if (ev.type === 'hatch' && ev.result && ev.result.ok && s.pet) {
    for (const pid of others) out.push({ pid, title: `È nato ${s.pet.name}!`, body: `Il nome l'ha scelto ${who}. Vieni a conoscerlo.`, tag: 'nido' });
  } else if (ev.type === 'note' && ev.result && ev.result.ok) {
    const n = (s.notes || []).find(x => x.id === ev.result.id);
    for (const pid of others) out.push({ pid, title: `${who} ti ha lasciato un bigliettino`, body: n ? n.text : 'Aprite la bacheca.', tag: 'bigliettino' });
  } else if (ev.type === 'comeBack' && ev.result && ev.result.ok && s.pet) {
    for (const pid of others) out.push({ pid, title: `${s.pet.name} è tornato dalla nonna!`, body: `L'ha ripreso ${who}. Ha delle cartoline per voi.`, tag: 'nido' });
  } else if (ev.type === 'warm' && ev.result && ev.result.justReady) {
    for (const pid of others) out.push({ pid, title: 'L\'uovo si sta schiudendo!', body: 'Aprite Nido per vedere chi esce.', tag: 'nido' });
  }
  return out;
}
