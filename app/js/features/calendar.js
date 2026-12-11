// Modulo "calendar": il calendario di coppia (tappa 23). Regole pure (server e telefoni): niente Date.now, niente Math.random.
//
// La coppia segna le sue date: il giorno in cui vi siete conosciuti, l'anniversario, i compleanni di ciascuno,
// i viaggi e qualsiasi data (titolo + icona, ogni anno oppure una volta sola). Il giorno giusto (fuso della coppia,
// S.dateKey(t, s.tz)) il cucciolo festeggia: stanza decorata (interfaccia), una riga nel diario con i vostri nomi,
// un regalino di zampette, la carta "momento" la prima volta (S.firstTime → js/features/collection.js MOMENTS).
// Il giorno prima: una riga nel diario e, alla prima apertura, un avviso a ciascuno.
//
// Anniversario e compleanni c'erano già (s.dates, tappa 4, e il modulo Opzioni in js/app.js): qui diventano voci
// del calendario. s.dates resta come specchio: se qualcuno li cambia dal vecchio modulo, il calendario si allinea
// (sync), e quando li cambiate dal calendario s.dates si aggiorna. S.specialDay e la festa di S.visit passano da qui
// (S.specialDayHooks / S.celebrateHooks in js/sim.js).
//
// Stato: s.calendar = {
//   v, seq, rev,                      // seq: contatore degli id; rev: cresce a ogni modifica
//   list: [{ id, kind, pid?, title, icon, m, d, y, yearly, by, at }],
//     id = 'conosciuti' | 'anniversario' | 'compleanno.<pid>' (uniche) oppure 'c<n>' (viaggi e altre date)
//     y = anno (facoltativo per le date di ogni anno: serve a contare "da quanti anni"; obbligatorio per quelle una volta sola)
//   legacy: { anniversary, birthdays: { pid } },   // l'ultima versione di s.dates già portata nel calendario
//   done: { '<anno>:<id>': t },       // feste fatte (una all'anno per data)
//   remind: { '<AAAA-MM-GG>:<id>': t }, // promemoria del giorno prima già scritti
//   gifts: { '<anno>': n },           // regali dati per viaggi e date libere (tetto all'anno)
//   hello: { pid: 'AAAA-MM-GG' },     // l'avviso "domani…" già mostrato oggi a quel giocatore
//   recent: [{ key, id, kind, title, at, day, gift, years, line, note }],  // le ultime feste (per l'interfaccia)
//   chk,                              // firma dell'ultimo controllo (giorno + rev): il tick non rifà il giro
// }
//
// Zampette: GIFT a festa. Le date uniche (conosciuti, anniversario, compleanni) una volta all'anno ciascuna;
// viaggi e date libere al massimo CUSTOM_GIFTS all'anno in tutto (così aggiungere date non diventa una miniera).
// In un anno tipico: 4–5 date → 40–50 zampette, meno di un giorno di gioco.
import * as S from '../sim.js';

const { DAY } = S;
export const MAX_DATES = 40;
export const TITLE_MAX = 40;
export const GIFT = 10;
export const CUSTOM_GIFTS = 12;
export const RECENT_MAX = 6;

export const ICONS = ['cuori', 'anello', 'torta', 'valigia', 'aereo', 'stella', 'fiore', 'regalo', 'casa', 'nota', 'sole', 'luna', 'cuore'];

// I tipi di data. unique: una sola nel calendario (compleanno: una per persona). moment: la chiave di S.firstTime.
export const KINDS = {
  conosciuti: { id: 'conosciuti', label: 'Vi siete conosciuti', title: 'Il giorno in cui vi siete conosciuti', icon: 'cuori', unique: true, yearly: true, moment: 'cal.conosciuti', years: true },
  anniversario: { id: 'anniversario', label: 'Anniversario', title: 'Il vostro anniversario', icon: 'anello', unique: true, yearly: true, moment: 'anniversario', years: true },
  compleanno: { id: 'compleanno', label: 'Compleanno', title: '', icon: 'torta', perPlayer: true, yearly: true, moment: 'compleanno', years: false },
  viaggio: { id: 'viaggio', label: 'Viaggio', title: '', icon: 'valigia', yearly: false, moment: 'cal.viaggio', years: false },
  altro: { id: 'altro', label: 'Un\'altra data', title: '', icon: 'stella', yearly: true, moment: 'cal.altro', years: false },
};
export const KIND_IDS = Object.keys(KINDS);
export const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const no = (say) => S.res(false, say, 'neutral');
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && isObj(s.players) && has(s.players, pid);
const pids = (s) => Object.keys(s.players || {});
const nameOf = (s, pid) => S.whoName(s, pid) || 'Qualcuno';
const petName = (s) => (s.pet && s.phase === 'pet' && s.pet.name) || null;
const hash = (str) => { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------- date ----------
export const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// Giorni del mese; senza anno febbraio ne ha 29 (il 29 febbraio di ogni anno si può segnare).
export const daysIn = (m, y) => (m === 2 ? (y == null || leap(y) ? 29 : 28) : [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]);
const dnum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
const keyOf = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const parseKey = (k) => { const [y, m, d] = String(k).split('-').map(Number); return { y, m, d }; };
export const todayOf = (s, t) => parseKey(S.dateKey(t, s.tz));
const addDays = (p, n) => { const x = new Date((dnum(p.y, p.m, p.d) + n) * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; };

// Quando cade una data nell'anno Y (null se quell'anno non c'è). Il 29 febbraio, negli anni normali, si festeggia il 28.
export function occurrence(e, Y) {
  if (!e) return null;
  if (!e.yearly) return e.y === Y ? { y: Y, m: e.m, d: e.d } : null;
  if (e.y && Y < e.y) return null;
  const d = e.m === 2 && e.d === 29 && !leap(Y) ? 28 : e.d;
  return { y: Y, m: e.m, d };
}
// La prossima volta (oggi compreso) a partire dal giorno `from` ({ y, m, d }), o null.
export function nextOccurrence(e, from) {
  const today = dnum(from.y, from.m, from.d);
  for (const Y of [from.y, from.y + 1]) {
    const o = occurrence(e, Y);
    if (o && dnum(o.y, o.m, o.d) >= today) return o;
  }
  if (!e.yearly && e.y > from.y + 1) { const o = occurrence(e, e.y); if (o) return o; }
  if (e.yearly && e.y > from.y + 1) return occurrence(e, e.y);
  return null;
}
export const daysBetween = (a, b) => dnum(b.y, b.m, b.d) - dnum(a.y, a.m, a.d);
// Quanti anni compie quella data in quell'occorrenza (solo se sappiamo l'anno; 0 = il primo giorno).
export const yearsAt = (e, o) => (e && e.yearly && e.y && o ? o.y - e.y : null);

export function fmtDay(o, withYear = false) {
  if (!o) return '';
  return `${o.d} ${MONTHS[o.m - 1]}${withYear && o.y ? ` ${o.y}` : ''}`;
}
export function fmtUntil(days) {
  if (days === 0) return 'oggi';
  if (days === 1) return 'domani';
  if (days === 2) return 'dopodomani';
  return `tra ${days} giorni`;
}

// ---------- stato ----------
const uidOf = (kind, pid) => (kind === 'compleanno' ? `compleanno.${pid}` : kind);
const EMPTY = Object.freeze({ v: 1, seq: 0, rev: 0, list: Object.freeze([]), legacy: Object.freeze({ anniversary: null, birthdays: Object.freeze({}) }), done: Object.freeze({}), remind: Object.freeze({}), gifts: Object.freeze({}), hello: Object.freeze({}), recent: Object.freeze([]) });
const MD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const mdOk = (v) => (typeof v === 'string' && MD_RE.test(v) && +v.slice(3) <= daysIn(+v.slice(0, 2), null) ? v : null);
const mdOf = (e) => `${String(e.m).padStart(2, '0')}-${String(e.d).padStart(2, '0')}`;

function okEntry(x) {
  return isObj(x) && typeof x.id === 'string' && KINDS[x.kind] && Number.isInteger(x.m) && x.m >= 1 && x.m <= 12
    && Number.isInteger(x.d) && x.d >= 1 && x.d <= daysIn(x.m, x.y || null);
}
export function ensure(s) {
  if (!isObj(s.calendar)) s.calendar = {};
  const C = s.calendar;
  C.v = 1;
  if (!Array.isArray(C.list)) C.list = [];
  C.list = C.list.filter(okEntry);
  if (!(C.seq >= 0)) C.seq = 0;
  if (!(C.rev >= 0)) C.rev = 0;
  if (!isObj(C.legacy)) C.legacy = { anniversary: null, birthdays: {} };
  if (!isObj(C.legacy.birthdays)) C.legacy.birthdays = {};
  for (const k of ['done', 'remind', 'gifts', 'hello']) if (!isObj(C[k])) C[k] = {};
  if (!Array.isArray(C.recent)) C.recent = [];
  return C;
}
export const peek = (s) => (s && isObj(s.calendar) && Array.isArray(s.calendar.list) ? s.calendar : EMPTY);

// s.dates (il vecchio modulo) → calendario. Lavora sull'oggetto C che gli passate (vero o copia).
function needsSync(s, C) {
  const d = s.dates || {}, L = C.legacy || {};
  if ((mdOk(d.anniversary) || null) !== (L.anniversary || null)) return true;
  const b = d.birthdays || {}, lb = L.birthdays || {};
  for (const pid of new Set([...Object.keys(b), ...Object.keys(lb)])) if ((mdOk(b[pid]) || null) !== (lb[pid] || null)) return true;
  return false;
}
function upsertMD(s, C, kind, pid, md) {
  const id = uidOf(kind, pid), i = C.list.findIndex(e => e.id === id);
  if (!md) { if (i >= 0) C.list.splice(i, 1); C.rev++; return; }
  const m = +md.slice(0, 2), d = +md.slice(3);
  if (i >= 0) {
    const e = C.list[i];
    e.m = m; e.d = d;
    if (e.y && d > daysIn(m, e.y)) e.y = null;
  } else {
    if (C.list.length >= MAX_DATES) return;
    C.list.push({ id, kind, ...(pid ? { pid } : {}), title: '', icon: KINDS[kind].icon, m, d, y: null, yearly: true, by: null, at: null });
  }
  C.rev++;
}
function applyLegacy(s, C) {
  const d = s.dates || {}, L = C.legacy;
  const ann = mdOk(d.anniversary);
  if (ann !== (L.anniversary || null)) { upsertMD(s, C, 'anniversario', null, ann); L.anniversary = ann; }
  const b = d.birthdays || {};
  for (const pid of new Set([...Object.keys(b), ...Object.keys(L.birthdays)])) {
    const v = mdOk(b[pid]);
    if (v === (L.birthdays[pid] || null)) continue;
    if (isPlayer(s, pid)) upsertMD(s, C, 'compleanno', pid, v);
    L.birthdays[pid] = v;
  }
}
export function sync(s) {
  const C = ensure(s);
  if (needsSync(s, C)) applyLegacy(s, C);
  return C;
}
// Calendario → s.dates, così il vecchio modulo nelle Opzioni mostra le stesse date.
function mirror(s, C, e, gone = false) {
  if (!e || (e.kind !== 'anniversario' && e.kind !== 'compleanno')) return;
  s.dates = isObj(s.dates) ? s.dates : { anniversary: null, birthdays: {} };
  if (!isObj(s.dates.birthdays)) s.dates.birthdays = {};
  const md = gone ? null : mdOf(e);
  if (e.kind === 'anniversario') { s.dates.anniversary = md; C.legacy.anniversary = md; } else { s.dates.birthdays[e.pid] = md; C.legacy.birthdays[e.pid] = md; }
}

// Le date, pura: con le modifiche del vecchio modulo già applicate (senza toccare lo stato). Solo persone del nido.
export function entries(s) {
  if (!s) return [];
  let C = peek(s);
  if (needsSync(s, C)) {
    C = { ...C, list: C.list.map(e => ({ ...e })), legacy: { anniversary: C.legacy.anniversary || null, birthdays: { ...(C.legacy.birthdays || {}) } }, rev: C.rev || 0 };
    applyLegacy(s, C);
  }
  return C.list.filter(e => okEntry(e) && (e.kind !== 'compleanno' || isPlayer(s, e.pid)));
}
export const count = (s) => entries(s).length;

// ---------- testi ----------
export function titleOf(s, e) {
  if (!e) return '';
  if (e.title) return e.title;
  if (e.kind === 'compleanno') return `Il compleanno di ${nameOf(s, e.pid)}`;
  return KINDS[e.kind].title || KINDS[e.kind].label;
}
// "Ale e Carmela" (o un nome solo, se nel nido c'è una persona sola)
export function couple(s) {
  const n = pids(s).map(id => nameOf(s, id));
  return n.length >= 2 ? `${n[0]} e ${n[1]}` : n[0] || 'voi';
}
const otherOf = (s, pid) => pids(s).find(id => id !== pid) || null;

// La riga del diario (il biglietto della festa).
export function noteText(s, e, o, gift) {
  const P = petName(s), two = couple(s), y = yearsAt(e, o), title = titleOf(s, e);
  const anni = (n) => `${n} ${n === 1 ? 'anno' : 'anni'}`;
  const deco = P ? `${P} ha` : 'Il nido ha';
  let x;
  switch (e.kind) {
    case 'conosciuti': x = `Oggi è il giorno in cui vi siete conosciuti${y > 0 ? `, ${anni(y)} fa` : ''}. ${deco} appeso i festoni e preparato una torta per ${two}.`; break;
    case 'anniversario': x = `Buon ${y > 0 ? `${y}° ` : ''}anniversario, ${two}! ${deco} riempito la stanza di cuori.`; break;
    case 'compleanno': x = `Oggi è il compleanno di ${nameOf(s, e.pid)}${y > 0 ? `: ${anni(y)}` : ''}! ${deco} gonfiato i palloncini e preparato la torta.`; break;
    case 'viaggio': x = `Oggi nel calendario: ${title}. ${P ? `${P} ha preparato una valigia piccola piccola anche per sé.` : 'Buon viaggio!'}`; break;
    default: x = `Oggi nel calendario: ${title}. ${deco} decorato la stanza per ${two}.`;
  }
  return gift ? `${x} Un regalino: ${gift} zampette.` : x;
}
// Quello che dice il cucciolo quel giorno (uguale sui due telefoni: si sceglie con la data e l'id).
export function sweetLine(s, e, o) {
  const two = couple(s), y = yearsAt(e, o), title = titleOf(s, e);
  const ids = pids(s), A = nameOf(s, ids[0]), B = ids[1] ? nameOf(s, ids[1]) : null;
  let lines;
  switch (e.kind) {
    case 'conosciuti': lines = [`${two}: oggi vi siete conosciuti${y > 0 ? `, ${y} ${y === 1 ? 'anno' : 'anni'} fa` : ''}. Che fortuna, anche per me!`, `Il giorno in cui vi siete trovati è il mio preferito, ${two}.`]; break;
    case 'anniversario': lines = [`Buon anniversario, ${two}! Siete il mio nido.`, `${y > 0 ? `${y}° anniversario!` : 'Buon anniversario!'} Un abbraccio a tre, ${two}.`]; break;
    case 'compleanno': {
      const N = nameOf(s, e.pid), Q = otherOf(s, e.pid);
      lines = [`Tanti auguri, ${N}! ${Q ? `Ho preparato la torta con ${nameOf(s, Q)}.` : 'Ho preparato la torta.'}`, `Buon compleanno, ${N}! Soffia le candeline, esprimi un desiderio.`];
      break;
    }
    case 'viaggio': lines = [`Buon viaggio, ${two}! Mi portate una cartolina?`, `${title}! Io tengo la casa in ordine, voi divertitevi.`]; break;
    default: lines = [`Oggi è un giorno speciale: ${title}! Festeggiamo, ${two}.`, `${title}: me lo ricordavo! Vi voglio bene, ${B ? `${A} e ${B}` : A}.`];
  }
  return lines[hash(`${o.y}:${e.id}`) % lines.length];
}
function reminderText(s, e, o) {
  const P = petName(s), title = titleOf(s, e);
  if (e.kind === 'compleanno') return `Domani è il compleanno di ${nameOf(s, e.pid)}: ${P ? `${P} sta già gonfiando i palloncini` : 'preparate la festa'}.`;
  const t = e.kind === 'anniversario' ? 'il vostro anniversario' : e.kind === 'conosciuti' ? 'il giorno in cui vi siete conosciuti' : title;
  return `Domani nel calendario: ${t}. ${P ? `${P} sta già preparando i festoni.` : 'Ci si prepara!'}`;
}
function firstText(s, e) {
  switch (e.kind) {
    case 'conosciuti': return 'Il giorno in cui vi siete conosciuti, festeggiato insieme';
    case 'anniversario': return 'Il primo anniversario festeggiato';
    case 'compleanno': return `Il primo compleanno: ${nameOf(s, e.pid)}`;
    case 'viaggio': return `Il primo viaggio nel calendario: ${titleOf(s, e)}`;
    default: return `Il primo giorno speciale: ${titleOf(s, e)}`;
  }
}

// ---------- viste (pure) ----------
// Le date di oggi: [{ e, o, title, years, key }]
export function todayList(s, t) {
  if (!s || !s.players) return [];
  const T0 = todayOf(s, t);
  return entries(s).map(e => ({ e, o: occurrence(e, T0.y) })).filter(x => x.o && x.o.m === T0.m && x.o.d === T0.d)
    .map(x => ({ ...x, title: titleOf(s, x.e), years: yearsAt(x.e, x.o), key: `${T0.y}:${x.e.id}` }));
}
// In ordine di arrivo: [{ e, o, days, title, years }] (le date una volta sola già passate non ci sono).
export function upcoming(s, t, n = MAX_DATES) {
  if (!s || !s.players) return [];
  const T0 = todayOf(s, t);
  return entries(s).map(e => { const o = nextOccurrence(e, T0); return o && { e, o, days: daysBetween(T0, o), title: titleOf(s, e), years: yearsAt(e, o) }; })
    .filter(Boolean).sort((a, b) => a.days - b.days || a.title.localeCompare(b.title)).slice(0, n);
}
export const nextDate = (s, t) => upcoming(s, t, 1)[0] || null;
// Le date una volta sola già passate (restano in fondo all'elenco, si possono cancellare).
export function past(s, t) {
  if (!s || !s.players) return [];
  const T0 = todayOf(s, t);
  return entries(s).filter(e => !nextOccurrence(e, T0));
}
export const celebratedKey = (s, key) => !!peek(s).done[key];

// Per S.specialDay: le date di oggi nella forma di sempre (kind 'anniversary' | 'birthday' | 'calendar').
export function specialList(s, t) {
  return todayList(s, t).map(x => (x.e.kind === 'anniversario' ? { kind: 'anniversary', id: x.e.id, title: x.title }
    : x.e.kind === 'compleanno' ? { kind: 'birthday', pid: x.e.pid, id: x.e.id, title: x.title }
      : { kind: 'calendar', id: x.e.id, title: x.title, dateKind: x.e.kind }));
}

// ---------- la festa (mutante) ----------
function legacyKey(e, Y) {
  if (e.kind === 'anniversario') return `${Y}:anniversary:`;
  if (e.kind === 'compleanno') return `${Y}:birthday:${e.pid}`;
  return null;
}
function prune(C, T0) {
  const Y = T0.y, today = keyOf(T0.y, T0.m, T0.d);
  for (const k of Object.keys(C.done)) if (+k.slice(0, 4) < Y - 1) delete C.done[k];
  for (const k of Object.keys(C.remind)) if (k.slice(0, 10) < today) delete C.remind[k];
  for (const k of Object.keys(C.gifts)) if (+k < Y - 1) delete C.gifts[k];
}
// Festeggia le date di oggi non ancora festeggiate e scrive i promemoria di domani.
// Ritorna le feste appena fatte nella forma di S.visit ({ kind: 'anniversary' | 'birthday', pid }).
export function celebrateNow(s, t, force = false) {
  if (!s || !isObj(s.players) || !pids(s).length) return [];
  const C = sync(s);
  const T0 = todayOf(s, t), today = keyOf(T0.y, T0.m, T0.d);
  const sig = `${today}|${C.rev}|${pids(s).length}|${s.pet ? s.pet.name : ''}`;
  if (!force && C.chk === sig) return [];
  C.chk = sig;
  prune(C, T0);
  const out = [];
  s.celebrated = isObj(s.celebrated) ? s.celebrated : {};
  for (const x of todayList(s, t)) {
    const { e, o, key } = x;
    if (C.done[key]) continue;
    const lk = legacyKey(e, T0.y);
    if (lk && s.celebrated[lk]) { C.done[key] = s.celebrated[lk]; continue; } // già festeggiata dalla versione di prima
    C.done[key] = t;
    if (lk) s.celebrated[lk] = t;
    const K = KINDS[e.kind];
    let gift = 0;
    if (K.unique || K.perPlayer) gift = GIFT;
    else if ((C.gifts[T0.y] || 0) < CUSTOM_GIFTS) { gift = GIFT; C.gifts[T0.y] = (C.gifts[T0.y] || 0) + 1; }
    s.coins = (s.coins || 0) + gift;
    if (s.pet && !s.pet.away) s.pet.mood = S.clamp(s.pet.mood + 10);
    const note = noteText(s, e, o, gift);
    S.log(s, t, note, 'party');
    if (isObj(s.firsts)) S.firstTime(s, K.moment, t, firstText(s, e));
    C.recent.push({ key, id: e.id, kind: e.kind, title: x.title, at: t, day: today, gift, years: x.years, line: sweetLine(s, e, o), note });
    if (C.recent.length > RECENT_MAX) C.recent.splice(0, C.recent.length - RECENT_MAX);
    if (e.kind === 'anniversario') out.push({ kind: 'anniversary' });
    else if (e.kind === 'compleanno') out.push({ kind: 'birthday', pid: e.pid });
  }
  // il giorno prima: una riga nel diario
  const tm = addDays(T0, 1), tmKey = keyOf(tm.y, tm.m, tm.d);
  for (const e of entries(s)) {
    const o = occurrence(e, tm.y);
    if (!o || o.m !== tm.m || o.d !== tm.d) continue;
    const rk = `${tmKey}:${e.id}`;
    if (C.remind[rk]) continue;
    C.remind[rk] = t;
    S.log(s, t, reminderText(s, e, o), 'party');
  }
  return out;
}
// Le date di domani (per l'avviso alla prima apertura).
export function tomorrowList(s, t) {
  const tm = addDays(todayOf(s, t), 1);
  return entries(s).map(e => ({ e, o: occurrence(e, tm.y) })).filter(x => x.o && x.o.m === tm.m && x.o.d === tm.d);
}

// ---------- validazione ----------
export function cleanTitle(v) {
  return String(v ?? '').replace(/<[^>]*>?/g, ' ').replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX).trim();
}
// Gli argomenti di add/edit → { ok, entry } oppure { ok: false, why }.
// args: { kind, title, icon, date: 'AAAA-MM-GG' | m, d, y, yearly, keepYear, pid }
export function validate(s, t, a, prev = null) {
  a = isObj(a) ? a : {};
  const kind = prev ? prev.kind : a.kind;
  const K = KINDS[kind];
  if (!K) return { ok: false, why: 'Che tipo di data è?' };
  let m, d, y = null;
  if (typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date)) ({ y, m, d } = parseKey(a.date));
  else { m = +a.m; d = +a.d; y = a.y == null || a.y === '' ? null : +a.y; }
  if (!Number.isInteger(m) || m < 1 || m > 12) return { ok: false, why: 'Scegli il giorno e il mese.' };
  const T0 = todayOf(s, t);
  const yearly = typeof a.yearly === 'boolean' ? a.yearly : K.yearly;
  if (y != null && (!Number.isInteger(y) || y < 1900 || y > T0.y + 10)) return { ok: false, why: 'Quell\'anno non va bene.' };
  if (yearly && a.keepYear === false) y = null;
  if (!Number.isInteger(d) || d < 1 || d > daysIn(m, y)) return { ok: false, why: 'Quel giorno non esiste.' };
  if (!yearly) {
    if (y == null) return { ok: false, why: 'Per una data che vale una volta sola serve anche l\'anno.' };
    if (dnum(y, m, d) < dnum(T0.y, T0.m, T0.d)) return { ok: false, why: 'Quel giorno è già passato: per ricordarlo, segnalo "ogni anno".' };
  }
  let pid = null;
  if (kind === 'compleanno') {
    pid = prev ? prev.pid : (a.pid == null ? null : a.pid);
    if (!isPlayer(s, pid)) return { ok: false, why: 'Di chi è il compleanno?' };
  }
  const title = cleanTitle(a.title);
  if (!title && !K.title && kind !== 'compleanno') return { ok: false, why: 'Scrivete un titolo.' };
  const icon = ICONS.includes(a.icon) ? a.icon : (prev ? prev.icon : K.icon);
  return { ok: true, entry: { kind, ...(pid ? { pid } : {}), title: title === K.title ? '' : title, icon, m, d, y, yearly } };
}

// ---------- azioni ----------
function party(s, t) {
  const before = peek(s).recent.length ? peek(s).recent[peek(s).recent.length - 1].key : null;
  celebrateNow(s, t, true);
  const R = peek(s).recent, last = R[R.length - 1];
  return last && last.key !== before ? last : null;
}
const actions = {
  add(s, t, args, by) {
    if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
    const C = sync(s);
    if (C.list.length >= MAX_DATES) return no(`Il calendario è pieno: al massimo ${MAX_DATES} date.`);
    const v = validate(s, t, args);
    if (!v.ok) return no(v.why);
    const e = v.entry, K = KINDS[e.kind];
    const id = K.unique || K.perPlayer ? uidOf(e.kind, e.pid) : `c${++C.seq}`;
    if (C.list.some(x => x.id === id)) {
      return no(e.kind === 'compleanno' ? `C'è già il compleanno di ${nameOf(s, e.pid)}: toccalo per cambiarlo.` : `${K.title} c'è già: toccalo per cambiarlo.`);
    }
    const entry = { id, ...e, by, at: t };
    C.list.push(entry);
    C.rev++;
    mirror(s, C, entry);
    S.log(s, t, `${nameOf(s, by)} ha segnato nel calendario: ${titleOf(s, entry)} (${fmtDay(entry)}).`, 'info', by);
    const p = party(s, t);
    return S.res(true, p ? p.line : 'Segnato nel calendario!', 'happy', { id, title: titleOf(s, entry), party: p });
  },
  edit(s, t, args, by) {
    if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
    const C = sync(s);
    const e = C.list.find(x => x.id === (args && args.id));
    if (!e) return no('Questa data non c\'è più.');
    const v = validate(s, t, args, e);
    if (!v.ok) return no(v.why);
    Object.assign(e, v.entry, { by, at: t });
    C.rev++;
    mirror(s, C, e);
    const p = party(s, t);
    return S.res(true, p ? p.line : 'Data aggiornata.', p ? 'happy' : 'neutral', { id: e.id, title: titleOf(s, e), party: p });
  },
  remove(s, t, args, by) {
    if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
    const C = sync(s);
    const i = C.list.findIndex(x => x.id === (args && args.id));
    if (i < 0) return no('Questa data non c\'è più.');
    const [e] = C.list.splice(i, 1);
    C.rev++;
    mirror(s, C, e, true);
    S.log(s, t, `${nameOf(s, by)} ha tolto dal calendario: ${titleOf(s, e)}.`, 'info', by);
    return S.res(true, 'Tolta dal calendario.', 'neutral', { id: e.id, title: titleOf(s, e) });
  },
};

function onVisit(s, t, by) {
  celebrateNow(s, t);
  if (!isPlayer(s, by)) return null;
  const list = tomorrowList(s, t);
  if (!list.length) return null;
  const C = ensure(s), today = S.dateKey(t, s.tz);
  if (C.hello[by] === today) return null;
  C.hello[by] = today;
  for (const k of Object.keys(C.hello)) if (!isPlayer(s, k)) delete C.hello[k];
  const P = petName(s);
  return `Domani: ${list.map(x => titleOf(s, x.e)).join(', ')}. ${P ? `${P} ha già un'idea per festeggiare.` : 'Preparatevi a festeggiare!'}`;
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok || ev.type !== 'calendar.add') return [];
  const e = entries(s).find(x => x.id === r.id);
  if (!e) return [];
  const who = nameOf(s, ev.by);
  return others.map(pid => ({ pid, title: `${who} ha segnato una data`, body: `${titleOf(s, e)}, ${fmtDay(e)}. Aprite il calendario di coppia.`, tag: 'calendario' }));
}

S.specialDayHooks.push((s, t) => specialList(s, t));
S.celebrateHooks.push((s, t) => celebrateNow(s, t));

export default {
  id: 'calendar',
  actions,
  noXp: ['add', 'edit', 'remove'],
  tick(s, t) { celebrateNow(s, t); },
  onAction(s, t) { celebrateNow(s, t); },
  onVisit,
  notify,
};
