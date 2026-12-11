// Cuore del server di Nido, uguale per il PC (node.mjs) e per Cloudflare (worker.js).
// Un "nido" è una stanza con un codice, due giocatori e lo stato del cucciolo.
import * as S from '../js/sim.js';
import * as D from '../js/duty.js';
import { FEATURES } from '../js/features/index.js';
import * as LV from '../js/features/levels.js';
import * as LF from '../js/features/life.js';
import { makeVapidKeys, sendPush, validSubscription } from './push.js';
import { slimState, fullOf, revOf, ARCHIVES, ARCHIVE_ROOTS } from '../js/archive.js';
export { slimState };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeCode() {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return [...a].map(b => CODE_CHARS[b % CODE_CHARS.length]).join('');
}
export const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

function randomId(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---------- chiave di recupero: per rientrare nel proprio posto da un telefono nuovo ----------
// 12 caratteri da un alfabeto senza simboli che si confondono (niente I, L, O, 0, 1): K7PM-2QXD-9RTF.
// Sul server ne resta solo l'impronta SHA-256 (con il codice del nido come sale), mai la chiave.
export const RKEY_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const RECOVER_LIMIT = { tries: 5, windowMs: 15 * 60e3 };
export function makeRecoveryKey() {
  let out = '';
  while (out.length < 12) {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    for (const b of a) if (b < 248 && out.length < 12) out += RKEY_CHARS[b % RKEY_CHARS.length]; // 248 = 31 * 8: niente sbilanciamenti
  }
  return out.match(/.{4}/g).join('-');
}
export const normRecoveryKey = (k) => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
async function hashRecoveryKey(code, key) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`nido-recupero:${code}:${normRecoveryKey(key)}`));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function validTz(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return typeof tz === 'string' && tz ? tz : 'Europe/Rome';
  } catch {
    return 'Europe/Rome';
  }
}

export class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const num = (v, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : a);
function needPet(s) {
  if (s.phase !== 'pet') throw new UserError('Il cucciolo non c\'è ancora.', 409);
  if (s.pet.away) throw new UserError('È dalla nonna: torna presto.', 409);
}
function needAlive(s) { if (s.phase !== 'pet') throw new UserError('Il cucciolo non c\'è ancora.', 409); }
function needFood(id) { if (!S.FOODS[id]) throw new UserError('Cibo sconosciuto.'); return id; }

// Ogni azione: (stato, ora, argomenti, chi) -> risultato da mostrare.
const ACTIONS = {
  warm: (s, t, a, by) => (s.phase === 'egg' ? S.warmEgg(s, t, num(a.ms, 0, 3000), by) : { ready: false }),
  hatch: (s, t, a, by) => {
    const p = S.hatch(s, t, a.name, by);
    return p ? { ok: true, say: `Ciao! Sono ${p.name}.`, anim: 'love' } : { ok: false, say: 'L\'uovo non è ancora pronto.' };
  },
  feed: (s, t, a, by) => { needPet(s); return S.feed(s, t, needFood(a.food), by); },
  bath: (s, t, a, by) => {
    needPet(s);
    S.scrub(s, t, num(a.amount, 0, 100));
    return S.finishBath(s, t, num(a.scrubbed, 0, 1e4), by);
  },
  play: (s, t, a, by) => { needPet(s); return S.play(s, t, by); },
  pet: (s, t, a, by) => { needPet(s); return S.pet(s, t, by); },
  lights: (s, t, a, by) => { needPet(s); return S.toggleLights(s, t, by); },
  poop: (s, t, a, by) => { needPet(s); return S.cleanPoop(s, t, num(a.i, 0, 10) | 0, by); },
  medicine: (s, t, a, by) => { needPet(s); return S.medicine(s, t, by); },
  buy: (s, t, a, by) => { if (!S.goodOf(a.food)) throw new UserError('Ingrediente sconosciuto.'); return S.buy(s, t, a.food, by); },
  newEgg: (s, t) => ({ ok: S.newEgg(s, t) }),
  duty: (s, t, a, by) => (a.give ? D.giveDuty(s, t, by) : D.takeDuty(s, t, by)),
  schedule: (s, t, a, by) => D.setSchedule(s, t, by, a.schedule || null),
  quiet: (s, t, a, by) => D.setQuiet(s, t, by, a),
  escalate: (s, t, a, by) => D.setEscalate(s, t, by, a.min),
  vacation: (s, t, a, by) => { needPet(s); return S.vacation(s, t, num(a.days, 1, 14), by); },
  comeBack: (s, t, a, by) => { needAlive(s); return S.comeBack(s, t, by); },
  note: (s, t, a, by) => S.leaveNote(s, t, a.text, by),
  readNote: (s, t, a, by) => S.readNote(s, t, num(a.id, 0, 1e9), by),
  removeNote: (s, t, a, by) => S.removeNote(s, t, num(a.id, 0, 1e9), by),
  toss: (s, t, a, by) => {
    needPet(s);
    if (Object.keys(s.players).length < 2) throw new UserError('Serve l\'altro telefono.', 409);
    return S.toss(s, t, by);
  },
  dates: (s, t, a, by) => S.setDates(s, t, by, a),
};
// Le azioni ripetute di continuo non finiscono nel salvataggio subito.
export const QUIET = new Set(['warm', 'pet', 'readNote']);

// Le azioni dei moduli: tipo "<modulo>.<azione>".
for (const f of FEATURES) {
  for (const [name, fn] of Object.entries(f.actions || {})) ACTIONS[`${f.id}.${name}`] = fn;
  for (const q of f.quiet || []) QUIET.add(`${f.id}.${q}`);
}
// Per le azioni frequentissime dei moduli (es. gli strattoni della corda) si manda solo il pezzo di stato del modulo.
export function lightPatch(room, event) {
  if (!event || !event.type || !event.type.includes('.')) return null;
  const fid = event.type.split('.')[0];
  if (ARCHIVE_ROOTS.has(fid)) return null; // il loro stato va mandato leggero, con il segnaposto dell'archivio
  const f = FEATURES.find(x => x.id === fid);
  const r = event.result || {};
  if (!f || !(f.quiet || []).includes(event.type.split('.')[1]) || r.finished || r.ended) return null;
  return { [fid]: room.state[fid] === undefined ? null : room.state[fid] };
}
function featureArgs(type, args) {
  if (!type.includes('.')) return undefined;
  try { const j = JSON.stringify(args || {}); return j.length < 600 ? JSON.parse(j) : undefined; } catch { return undefined; }
}

// ---------- azioni una volta sola, anche con la rete ballerina ----------
// Il telefono manda ogni azione con un rid casuale. Se la risposta si perde, riprova con lo stesso rid: il server riconosce
// l'azione già fatta e rimanda il risultato di allora invece di rifarla (prima: due compere al mercatino, due regali…).
// Gli ultimi RID_KEEP rid di ciascuno restano nel nido per RID_MS, in room.data.rids (fuori dallo stato che va ai telefoni).
// Lo stesso per l'ingresso nel nido (join): se la risposta si perde, il secondo tentativo ritrova il posto già preso.
export const RID_KEEP = 16, RID_MS = 15 * 60e3, RID_EVENT_MAX = 4096;
export const validRid = (r) => typeof r === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(r);

// ---------- nidi abbandonati ----------
// Un nido che nessuno apre da tanto non si sveglia più da solo (niente sveglie per gli avvisi e il meteo): non costa niente
// finché qualcuno non lo riapre, e allora riparte tutto da sé. L'uovo (o il giardino) dopo ABANDON.egg, il cucciolo dopo
// ABANDON.pet: un mese di notifiche a cui nessuno risponde basta.
export const ABANDON = { egg: 7 * 24 * 3600e3, pet: 30 * 24 * 3600e3 };
export function abandoned(state, t) {
  if (!state || !state.players) return false;
  let seen = 0;
  for (const p of Object.values(state.players)) seen = Math.max(seen, (p && (p.lastSeen || p.joinedAt)) || 0);
  if (!seen) return false;
  return t - seen > (state.phase === 'pet' ? ABANDON.pet : ABANDON.egg);
}

// ---------- nidi nuovi: un limite al giorno ----------
// Chiunque conosca l'indirizzo può chiamare POST /api/nests: senza un limite si potrebbero creare migliaia di nidi (ognuno un
// Durable Object con le sue sveglie) e consumare la quota gratuita di Cloudflare che serve al vostro. Ogni giorno (UTC) al
// massimo GATE.perIp nidi dalla stessa rete e GATE.total in tutto. L'indirizzo non si salva: solo un'impronta, con un sale
// casuale che cambia ogni giorno. Il libro dei conti vive in un Durable Object a parte (GateDO in worker.js).
export const GATE = { perIp: 5, total: 40 };
export const gateDay = (realNow = Date.now()) => new Date(realNow).toISOString().slice(0, 10);
export const newBook = (day) => ({ day, total: 0, ips: {}, salt: randomId(16) });
export function gateCheck(book, who, limits = GATE) {
  const n = book.ips[who] || 0;
  if (book.total >= limits.total) return { ok: false, error: 'Oggi sono già nati tanti nidi nuovi: riprova domani.' };
  if (n >= limits.perIp) return { ok: false, error: 'Da questa rete oggi sono già nati tanti nidi: riprova domani.' };
  book.total++;
  book.ips[who] = n + 1;
  return { ok: true };
}
// ---------- il nido di prova ----------
// Con il codice di prova nasce un nido a parte con tutto aperto (Room.makeProva): per provare ogni cosa senza toccare il nido
// vero. Qui c'è solo l'impronta del codice, non il codice: nell'app (pubblica) non c'è niente.
export const PROVA = { hash: '16782d2bf08cb57380a6fc0eb8b8fa5402513e622e77f44deece9a4f0b2739f8' };
export const PROVA_NO = 'Questo codice di prova non va.';
// Il nido di prova non manda notifiche: l'abbonamento resterebbe lì anche dopo "Torna al nido vero" e arriverebbero
// avvisi sul cucciolo di prova. Il nido vero intanto continua a mandarle.
export const PROVA_PUSH = 'Nel nido di prova le notifiche sono spente.';
const normProva = (c) => (typeof c === 'string' ? c : '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);
// null: nessun codice (un nido normale); true: il codice giusto; false: sbagliato
export async function provaWanted(body) {
  const c = body && typeof body === 'object' ? normProva(body.prova) : '';
  if (!c) return null;
  return safeEqual(await sha256hex(`nido-prova:${c}`), PROVA.hash);
}

export async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---------- meteo vero, da Open-Meteo (gratuito, senza chiave) ----------
export async function geocode(query, fetchFn = fetch) {
  const q = String(query || '').trim().slice(0, 60);
  if (!q) return null;
  const r = await fetchFn(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=it&format=json`);
  if (!r.ok) throw new UserError('Il servizio del meteo non risponde, riprova più tardi.', 502);
  const j = await r.json();
  const g = j.results && j.results[0];
  if (!g) throw new UserError('Non trovo questa città.', 404);
  // Basta la città: coordinate arrotondate a circa un chilometro.
  // nomi tagliati: arrivano da un servizio esterno e finiscono nello stato che viaggia
  return { name: String(g.name || '').slice(0, 60), region: String(g.admin1 || g.country || '').slice(0, 60), lat: Math.round(g.latitude * 100) / 100, lon: Math.round(g.longitude * 100) / 100 };
}
export async function fetchWeather(place, fetchFn = fetch) {
  const r = await fetchFn(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code,is_day`);
  if (!r.ok) return null;
  const j = await r.json();
  const c = j.current || {};
  return { kind: S.weatherKind(c.weather_code), code: c.weather_code, temp: Math.round(c.temperature_2m), isDay: !!c.is_day };
}

export class Room {
  // data: { code, state, secrets: { pid: token }, devOffset }
  constructor(data) {
    this.data = data;
    // Un nido senza fuso (nato prima che ci fosse) seguirebbe l'ora del server, cioè UTC: nanna e mattina sfasate.
    if (data && data.state && !data.state.tz) data.state.tz = 'Europe/Rome';
  }

  // prova: il nido di prova (provaWanted), con tutto aperto
  static async create(code, body, dev = false, prova = false) {
    const now = Date.now();
    const state = S.newGame(now, undefined, { tz: validTz(body.tz) });
    const room = new Room({ code, state, secrets: {}, subs: {}, devOffset: 0, dev, createdAt: now });
    await room.ensureKeys();
    const creds = room.addPlayer(body.name, body.color);
    creds.rkey = await room.newRecoveryKey(creds.pid);
    if (prova) room.makeProva(creds.pid);
    return { room, creds };
  }

  // Il nido di prova: il cucciolo nasce subito (da soli l'uovo non si schiude), tutto aperto senza feste, 5000 zampette,
  // gli strumenti di prova (il tempo che passa). Il livello del nido resta quello vero: si apre tutto lo stesso.
  makeProva(by) {
    const s = this.state, t = this.now();
    this.data.prova = true;
    this.data.dev = true;
    s.solo = true; // da soli: l'uovo si schiude anche senza l'altra persona (js/sim.js, warmEgg)
    LV.ensure(s, t);
    if (s.phase === 'egg' && s.egg) { s.egg.ready = true; s.egg.warmth = 100; S.hatch(s, t, 'Provino', by); }
    for (const e of LV.UNLOCKS) if (e.level > 1 && !Number.isFinite(s.levels.open[e.id])) s.levels.open[e.id] = s.levels.since;
    S.earn(s, 5000);
    return this;
  }

  // Ogni nido ha le sue chiavi VAPID per le notifiche (la parte privata non esce mai dal server).
  async ensureKeys() {
    if (!this.data.vapid) this.data.vapid = await makeVapidKeys();
    if (!this.data.subs) this.data.subs = {};
  }

  get state() { return this.data.state; }
  now() { return Date.now() + (this.data.devOffset || 0); }

  // Porta un nido alle regole di adesso. La chiamano i server (node.mjs, worker.js) quando creano un nido e quando
  // leggono dal salvataggio uno che c'era già. Tappa 27: gli sblocchi a livelli (s.levels, js/features/levels.js).
  // Un nido nuovo parte dalla base; uno di prima tiene aperto tutto quello che ha già usato, più ciò che il suo livello apre.
  // (I nidi costruiti a mano nei test vecchi non passano di qui: senza s.levels resta tutto aperto.)
  upgrade() {
    const s = this.state;
    if (!s || typeof s !== 'object') return this;
    if (!LV.active(s)) { LV.ensure(s, this.now()); LV.sync(s, this.now()); }
    if (this.data.prova) s.solo = true; // anche i nidi di prova già aperti
    return this;
  }

  addPlayer(name, color) {
    const s = this.state, t = this.now();
    S.advance(s, t);
    const pid = randomId(6), token = randomId(24);
    if (!S.addPlayer(s, t, pid, name, color)) throw new UserError('Questo nido è già al completo.', 409);
    this.data.secrets[pid] = token;
    return { code: this.data.code, pid, token };
  }

  // Una chiave nuova per pid: quella vecchia smette di valere. Ritorna la chiave in chiaro (solo a lui).
  async newRecoveryKey(pid) {
    const key = makeRecoveryKey();
    if (!this.data.recovery) this.data.recovery = {};
    this.data.recovery[pid] = await hashRecoveryKey(this.data.code, key);
    return key;
  }
  hasRecoveryKey(pid) { return !!(this.data.recovery && this.data.recovery[pid]); }

  // Rientro con la chiave: al massimo RECOVER_LIMIT.tries tentativi sbagliati ogni 15 minuti per nido.
  async recover(key, realNow = Date.now()) {
    const fails = (this.data.recoverFails || []).filter(x => realNow - x < RECOVER_LIMIT.windowMs);
    this.data.recoverFails = fails;
    if (fails.length >= RECOVER_LIMIT.tries) {
      const min = Math.max(1, Math.ceil((fails[0] + RECOVER_LIMIT.windowMs - realNow) / 60e3));
      throw new UserError(`Troppi tentativi sbagliati. Riprova tra ${min} ${min === 1 ? 'minuto' : 'minuti'}.`, 429);
    }
    const norm = normRecoveryKey(key);
    const h = norm.length === 12 ? await hashRecoveryKey(this.data.code, norm) : null;
    const pid = h && Object.keys(this.data.recovery || {}).find(id => this.state.players[id] && safeEqual(this.data.recovery[id], h));
    if (!pid) {
      fails.push(realNow);
      const left = RECOVER_LIMIT.tries - fails.length;
      throw new UserError(`Questa chiave non apre il nido.${left > 0 ? ` Ancora ${left} ${left === 1 ? 'tentativo' : 'tentativi'}.` : ''}`, 403);
    }
    this.data.recoverFails = [];
    const token = randomId(24);
    this.data.secrets[pid] = token; // il telefono vecchio non entra più
    if (this.data.subs) delete this.data.subs[pid]; // le notifiche le riattiva il telefono nuovo
    return { code: this.data.code, pid, token };
  }

  // La raccolta intera dell'archivio, per chi fa parte del nido.
  archive(key) {
    if (!Object.prototype.hasOwnProperty.call(ARCHIVES, key)) throw new UserError('Archivio sconosciuto.', 404);
    const s = this.state;
    S.advance(s, this.now());
    const data = fullOf(s, key);
    return { key, n: data.length, rev: revOf(data), data };
  }

  auth(pid, token) {
    const ok = pid && safeEqual(this.data.secrets[pid], token);
    if (!ok) throw new UserError('Non fai parte di questo nido.', 403);
    return pid;
  }

  // rev: quante novità ha avuto il nido (sale a ogni evento mandato ai telefoni, js/app.js lo confronta col controllo
  // leggero "pulse" quando la diretta è chiusa per riposo). Non è un'ora: serve solo a dire "è cambiato qualcosa".
  get rev() { return this.data.rev | 0; }
  bump() { this.data.rev = ((this.data.rev | 0) + 1) % 1e9; }

  view(presence = []) {
    const s = this.state, t = this.now();
    S.advance(s, t);
    S.ensureMarket(s, t);
    return { state: slimState(s, t), serverNow: t, presence, rev: this.rev, dev: !!this.data.dev, prova: !!this.data.prova, vapidKey: this.data.vapid ? this.data.vapid.publicKey : null };
  }

  // L'azione con questo rid c'è già stata (da meno di RID_MS)? Ritorna il suo evento di allora, altrimenti undefined.
  ridOf(pid, rid, realNow = Date.now()) {
    const list = this.data.rids && Array.isArray(this.data.rids[pid]) ? this.data.rids[pid] : null;
    const x = list && list.find(e => Array.isArray(e) && e[0] === rid && realNow - e[1] < RID_MS);
    return x ? x[2] || { type: '', result: { ok: true } } : undefined;
  }
  keepRid(pid, rid, event, realNow = Date.now()) {
    if (!this.data.rids || typeof this.data.rids !== 'object') this.data.rids = {};
    let ev = event;
    try {
      if (JSON.stringify(event).length > RID_EVENT_MAX) ev = { type: event.type, by: event.by, at: event.at, result: { ok: !!(event.result && event.result.ok !== false) } };
    } catch { ev = null; }
    const list = (Array.isArray(this.data.rids[pid]) ? this.data.rids[pid] : []).filter(e => Array.isArray(e) && realNow - e[1] < RID_MS && e[0] !== rid);
    list.push([rid, realNow, ev]);
    this.data.rids[pid] = list.slice(-RID_KEEP);
    for (const id of Object.keys(this.data.rids)) if (!this.state.players[id]) delete this.data.rids[id]; // chi non c'è più
  }
  // L'ingresso nel nido con questo rid: il pid di allora (se è ancora nel nido), altrimenti null.
  joinOf(rid, realNow = Date.now()) {
    const x = this.data.joins && this.data.joins[rid];
    return Array.isArray(x) && realNow - x[1] < RID_MS && this.state.players[x[0]] && this.data.secrets[x[0]] ? x[0] : null;
  }
  keepJoin(rid, pid, realNow = Date.now()) {
    const j = {};
    for (const [k, v] of Object.entries(this.data.joins || {})) if (Array.isArray(v) && realNow - v[1] < RID_MS) j[k] = v;
    j[rid] = [pid, realNow];
    this.data.joins = j;
  }

  // rid (facoltativo): vedi RID_MS. Se l'azione con quel rid è già stata fatta non si rifà: ritorna { result, again: evento }.
  act(pid, type, args, rid = null) {
    // solo le azioni vere: "constructor" o "toString" esistono su ogni oggetto (Object(s) rimandava lo stato intero)
    const fn = Object.prototype.hasOwnProperty.call(ACTIONS, type) ? ACTIONS[type] : null;
    if (typeof fn !== 'function') throw new UserError('Azione sconosciuta.');
    if (rid) {
      const old = this.ridOf(pid, rid);
      // lo stesso rid con un'altra azione non è un doppio invio: si fa (e il rid nuovo prende il posto del vecchio)
      if (old && (!old.type || old.type === type)) return { result: old.result || { ok: true }, event: null, again: old };
    }
    const s = this.state, t = this.now();
    S.advance(s, t);
    S.ensureMarket(s, t);
    const a = args && typeof args === 'object' ? args : {};
    // prima i "cancelli" (es. una funzione non ancora aperta, js/features/levels.js): un rifiuto gentile, l'azione non parte
    let result = null;
    for (const g of S.actionGuards) {
      try { result = g(s, t, type, a, pid) || null; } catch { result = null; } // un cancello rotto non blocca il nido
      if (result) break;
    }
    if (!result) result = fn(s, t, a, pid) || {};
    if (result.ok !== false) for (const f of S.actionHooks) { try { f(s, t, type, result, pid); } catch { /* un modulo non blocca l'azione */ } }
    const evArgs = type === 'feed' || type === 'buy' ? { food: args.food } : type === 'lights' ? { off: s.pet && s.pet.lightsOff } : featureArgs(type, args);
    const event = { type, by: pid, result, args: evArgs, at: t };
    if (rid) this.keepRid(pid, rid, event);
    return { result, event };
  }

  visit(pid) {
    const s = this.state, t = this.now();
    S.advance(s, t);
    const v = S.visit(s, t, pid);
    return v && { type: 'hello', by: pid, prevSeen: v.prevSeen, bonus: v.bonus, special: v.special, extras: v.extras, at: t };
  }

  // La diretta di pid si è chiusa: era qui fino ad adesso. La prossima visita conta l'assenza da qui, non dall'ultima
  // apertura della diretta (che ora si chiude e si riapre spesso: app nascosta, telefono fermo, vedi js/app.js).
  // Senza, dopo mezz'ora di gioco e due minuti di pausa arrivavano "Mentre eri via" e, all'altro, "ha aperto Nido".
  seen(pid) {
    const p = this.state && this.state.players && Object.prototype.hasOwnProperty.call(this.state.players, pid) ? this.state.players[pid] : null;
    if (p) p.lastSeen = Math.max(p.lastSeen || 0, this.now());
  }

  together() {
    let r = null;
    try { r = S.together(this.state, this.now()); } catch (e) { console.error('insieme', e); } // dopo un'azione già fatta: non deve impedire il salvataggio
    return r && { type: 'together', result: r, at: this.now() };
  }

  addSubscription(pid, sub) {
    if (this.data.prova) throw new UserError(PROVA_PUSH); // 400: il telefono non lo prende per "nido perso"
    if (!validSubscription(sub)) throw new UserError('Abbonamento alle notifiche non valido.');
    const clean = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, at: Date.now() };
    const list = (this.data.subs[pid] || []).filter(x => x.endpoint !== clean.endpoint);
    list.push(clean);
    this.data.subs[pid] = list.slice(-3); // al massimo 3 dispositivi a testa
  }

  removeSubscription(pid, endpoint) {
    this.data.subs[pid] = (this.data.subs[pid] || []).filter(x => x.endpoint !== endpoint);
  }

  // Decide gli avvisi da mandare adesso e quando ricontrollare (in ms dell'orologio vero).
  // nextReal null: nessuna sveglia (il nido è abbandonato, vedi abandoned): si riparte alla prossima apertura.
  alerts(presence = []) {
    const s = this.state, t = this.now();
    if (!presence.length && abandoned(s, t)) return { msgs: [], nextReal: null };
    S.advance(s, t);
    const msgs = D.checkAlerts(s, t, presence);
    let next = D.nextCheckAt(s, t);
    if (s.place) next = Math.min(next, t + 45 * S.MIN); // il meteo va aggiornato
    return { msgs, nextReal: Date.now() + (next - t) };
  }

  // Aggiorna il meteo se è vecchio. Ritorna true se è cambiato qualcosa da mostrare.
  async refreshWeather(fetchFn = fetch, force = false) {
    const s = this.state, t = this.now();
    if (!s.place) return false;
    if (!force && s.weather && t - s.weather.at < 40 * S.MIN) return false;
    try {
      const w = await fetchWeather(s.place, fetchFn);
      if (!w) return false;
      const changed = !s.weather || s.weather.kind !== w.kind || s.weather.temp !== w.temp;
      S.advance(s, t);
      s.weather = { ...w, at: t };
      return changed;
    } catch {
      return false;
    }
  }

  eventAlerts(event, presence = []) {
    if (!event) return [];
    let out = [];
    try { out = D.eventMessages(this.state, event, presence) || []; } catch (e) { console.error('avvisi azione', e); } // l'azione è già fatta: gli avvisi non la bloccano
    const f = event.type && event.type.includes('.') && FEATURES.find(x => x.id === event.type.split('.')[0]);
    if (f && f.notify) {
      const others = Object.keys(this.state.players).filter(id => id !== event.by && !presence.includes(id));
      try { out.push(...(f.notify(this.state, event, others) || [])); } catch { /* un modulo non blocca gli avvisi */ }
    }
    return out;
  }

  // Manda i messaggi a tutti i dispositivi di ciascuno. Toglie gli abbonamenti scaduti.
  async deliver(msgs, opts = {}) {
    if (this.data.prova) return 0; // anche gli abbonamenti salvati prima di questa regola
    let sent = 0;
    for (const m of msgs) {
      for (const sub of [...(this.data.subs[m.pid] || [])]) {
        const payload = { title: m.title, body: m.body, tag: m.tag, badge: m.badge || 0, url: '/' };
        let r;
        // un abbonamento che fa errore non ferma le notifiche degli altri
        try { r = await sendPush(sub, payload, this.data.vapid, { ...opts, topic: m.tag }); } catch (e) { console.error('notifica', e); continue; }
        if (r.gone) this.removeSubscription(m.pid, sub.endpoint);
        else if (r.status >= 200 && r.status < 300) sent++;
      }
    }
    return sent;
  }

  dev(body) {
    if (!this.data.dev) throw new UserError('Strumenti di prova non attivi.', 403);
    if (body.reset) {
      const old = this.state;
      const s = S.newGame(this.now(), undefined, { tz: old.tz });
      for (const [id, p] of Object.entries(old.players)) S.addPlayer(s, this.now(), id, p.name, p.color);
      this.data.state = s;
      if (LV.active(old)) this.upgrade(); // si riparte dalla base, come un nido nuovo
      if (this.data.prova) this.makeProva(Object.keys(s.players)[0]); // il nido di prova resta di prova
    } else if (body.grow) {
      if (!this.data.prova) throw new UserError('Si può solo nel nido di prova.', 400);
      S.advance(this.state, this.now());
      const say = LF.skipAhead(this.state, this.now());
      LV.sync(this.state, this.now());
      return { type: 'dev', at: this.now(), say };
    } else {
      this.data.devOffset = (this.data.devOffset || 0) + num(body.jumpHours, 0, 24 * 14) * S.HOUR;
    }
    return { type: 'dev', at: this.now() };
  }
}

// Le richieste a un nido già esistente, uguali su tutte le piattaforme.
// op: 'join' | 'view' | 'act' | 'push' | 'unpush' | 'dev'. Ritorna { status, body, event? }.
export async function handleRoom(room, op, auth, body, presence) {
  try {
    await room.ensureKeys();
    if (op === 'join') {
      const rid = validRid(body.rid) ? body.rid : null;
      const was = rid && room.joinOf(rid);
      if (was) { // la risposta di prima si era persa: lo stesso posto, e una chiave di recupero nuova (quella non l'ha vista nessuno)
        const creds = { code: room.data.code, pid: was, token: room.data.secrets[was] };
        creds.rkey = await room.newRecoveryKey(was);
        return { status: 200, body: { ...creds, ...room.view(presence) }, save: true };
      }
      const creds = room.addPlayer(body.name, body.color);
      creds.rkey = await room.newRecoveryKey(creds.pid);
      if (rid) room.keepJoin(rid, creds.pid);
      return { status: 200, body: { ...creds, ...room.view(presence) }, event: { type: 'join', by: creds.pid, at: room.now() } };
    }
    if (op === 'recover') {
      let creds;
      try { creds = await room.recover(body.key); } catch (e) {
        if (e instanceof UserError) return { status: e.status, body: { error: e.message }, save: true };
        throw e;
      }
      // kick: i telefoni ancora collegati con il vecchio accesso vanno chiusi.
      return { status: 200, body: { ...creds, ...room.view(presence) }, save: true, kick: creds.pid, event: { type: 'recover', by: creds.pid, at: room.now() } };
    }
    const pid = room.auth(auth.pid, auth.token);
    if (op === 'view') return { status: 200, body: room.view(presence) };
    if (op === 'archive') return { status: 200, body: room.archive(String(body.key || '')) };
    if (op === 'recovery') {
      // La chiave si vede solo quando nasce: sul server c'è solo l'impronta. Senza chiave (nidi di prima) ne nasce una.
      if (body.regenerate || !room.hasRecoveryKey(pid)) {
        const key = await room.newRecoveryKey(pid);
        return { status: 200, body: { ok: true, key, fresh: true }, save: true };
      }
      return { status: 200, body: { ok: true, exists: true } };
    }
    if (op === 'act') {
      const rid = validRid(body.rid) ? body.rid : null;
      const { result, event, again } = room.act(pid, String(body.type || ''), body.args || {}, rid);
      // già fatta (la risposta di prima si era persa): il risultato e l'evento di allora, senza rifarla né rimandarla all'altro
      if (again) return { status: 200, body: { result, event: again, again: true, ...room.view(presence) } };
      // l'evento torna anche a chi ha agito: la diretta non glielo rimanda (vedi liveFor), lo vive dalla risposta
      return { status: 200, body: { result, event, ...room.view(presence) }, event, quiet: QUIET.has(event.type) };
    }
    if (op === 'place') {
      const t = room.now();
      if (!body.query) {
        room.state.place = null; room.state.weather = null;
        return { status: 200, body: { result: { ok: true }, ...room.view(presence) }, event: { type: 'place', by: pid, result: { ok: true }, at: t } };
      }
      room.state.place = await geocode(body.query);
      await room.refreshWeather(fetch, true);
      S.log(room.state, t, `${S.whoName(room.state, pid)} ha scelto la città del meteo: ${room.state.place.name}.`, 'weather', pid);
      return { status: 200, body: { result: { ok: true }, ...room.view(presence) }, event: { type: 'place', by: pid, result: { ok: true }, at: t } };
    }
    if (op === 'push') {
      room.addSubscription(pid, body.subscription || {});
      return { status: 200, body: { ok: true }, save: true };
    }
    if (op === 'unpush') {
      room.removeSubscription(pid, String(body.endpoint || ''));
      return { status: 200, body: { ok: true }, save: true };
    }
    if (op === 'test-push') {
      if (room.data.prova) throw new UserError(PROVA_PUSH);
      const n = await room.deliver([{ pid, title: 'Prova di Nido', body: 'Se leggi questo, le notifiche funzionano.', tag: 'prova' }]);
      return { status: 200, body: { ok: true, sent: n }, save: true };
    }
    if (op === 'dev') {
      const event = room.dev(body);
      return { status: 200, body: event.say ? { ...room.view(presence), say: event.say } : room.view(presence), event };
    }
    return { status: 404, body: { error: 'Non trovato.' } };
  } catch (e) {
    if (e instanceof UserError) return { status: e.status, body: { error: e.message } };
    throw e;
  }
}


// I messaggi in diretta di un nido: al massimo uno ogni gap ms. Il primo di una raffica parte subito,
// gli altri si accumulano e partono insieme (lo stato più recente, con tutti gli eventi in ordine).
// sid: la diretta del telefono che ha fatto l'azione (vedi liveFor). send(eventi, [{ ev, sid }]).
export class Coalescer {
  constructor(send, gap = 250) { this.send = send; this.gap = gap; this.events = []; this.timer = null; this.last = 0; }
  push(event, sid = null) {
    if (!event) return;
    this.events.push({ ev: event, sid });
    if (this.timer) return;
    const wait = this.last + this.gap - Date.now();
    if (wait <= 0) this.flush();
    else {
      this.timer = setTimeout(() => this.flush(), wait);
      if (this.timer && this.timer.unref) this.timer.unref(); // solo in Node: non tiene vivo il processo
    }
  }
  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const items = this.events;
    this.events = [];
    if (!items.length) return;
    this.last = Date.now();
    // Parte da un timer: un errore qui non deve far cadere il processo (sul PC, tutti i nidi) né il Durable Object.
    try { this.send(items.map(x => x.ev), items); } catch (e) { console.error('diretta', e); }
  }
}

// Il messaggio della diretta per ciascun telefono. Chi ha fatto un'azione ha già avuto stato ed evento nella risposta
// (handleRoom, op 'act'): la diretta non glieli rimanda (prima: lo stesso stato due volte, ~35 KB in più per azione).
// Ritorna sid -> testo da mandare, o null se a quel telefono non resta niente di nuovo.
export function liveFor(view, items) {
  const all = sseMessage(view, items.map(x => x.ev));
  const cut = new Map();
  return (sid) => {
    if (!sid || !items.some(x => x.sid === sid)) return all;
    if (!cut.has(sid)) {
      const evs = items.filter(x => x.sid !== sid).map(x => x.ev);
      cut.set(sid, evs.length ? sseMessage(view, evs) : null);
    }
    return cut.get(sid);
  };
}

// ---------- salvataggi leggeri ----------
// Le azioni "a raffica" (strattoni della corda, note dello xilofono, punti parziali della palestra) non salvano
// una per una: si salva una volta sola, entro SAVE_DELAY ms dalla prima della raffica.
export const SAVE_DELAY = 3000;
// L'ora del prossimo salvataggio: quella già in programma se arriva prima, altrimenti tra `delay` ms.
// Così una raffica continua non rimanda il salvataggio all'infinito.
export function saveDeadline(pendingAt, now, delay = SAVE_DELAY) {
  const at = now + delay;
  return Number.isFinite(pendingAt) && pendingAt <= at ? pendingAt : at;
}
// Un Durable Object ha una sola sveglia, per due scopi: gli avvisi (alertAt) e il salvataggio rimandato (saveAt).
// La sveglia va alla prima delle due; quando suona si fa quello che è dovuto e si riarma per l'altra.
export function alarmTime(alertAt, saveAt) {
  const xs = [alertAt, saveAt].filter(Number.isFinite);
  return xs.length ? Math.min(...xs) : null;
}
// Cosa fare quando suona la sveglia. Senza alertAt (es. l'oggetto è ripartito) si ricontrollano gli avvisi:
// è innocuo e riprogramma la sveglia giusta. Un secondo di margine per gli orologi.
export function alarmDue(alertAt, saveAt, now) {
  return {
    alerts: !Number.isFinite(alertAt) || alertAt <= now + 1000,
    save: Number.isFinite(saveAt) && saveAt <= now + 1000,
  };
}
// La diretta più lunga: dopo LIVE_MAX_MS il server la chiude con RECONNECT_MSG. Un telefono in uso la riapre subito
// (js/app.js, senza mostrare "offline"); uno sospeso (iPhone in background che non l'ha chiusa, rete sparita) no, e il
// Durable Object può andare in letargo invece di restare sveglio (e pagato) per ore. È una rete di sicurezza: di solito
// la chiude prima il telefono (app nascosta, o 4 minuti senza tocchi).
export const LIVE_MAX_MS = 10 * 60e3;
export const RECONNECT_MSG = 'data: {"reconnect":true}\n\n';
// Il testo SSE di un gruppo di eventi: "event" è l'ultimo (per i telefoni con l'app vecchia), "events" tutti.
export function sseMessage(view, events) {
  const body = { ...view, event: events[events.length - 1] };
  if (events.length > 1) body.events = events;
  return `data: ${JSON.stringify(body)}\n\n`;
}
// Il messaggio leggero di un modulo (le raffiche: tug.pull, xylo.notes, gym.progress…), con rev come gli stati interi.
export const patchMessage = (room, patch, presence, event) =>
  `data: ${JSON.stringify({ patch, serverNow: room.now(), presence, rev: room.rev, event })}\n\n`;
