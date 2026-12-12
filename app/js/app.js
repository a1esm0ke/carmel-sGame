import * as S from './sim.js';
import { createMusic } from './music.js';
import * as A from './art.js';
import * as D from './duty.js';
import { UI_MODULES } from './ui/index.js';
import './features/index.js';
import * as HM from './features/home.js';
import * as YD from './features/yard.js';
import * as R from './rarity.js';
import { fullOf } from './archive.js';

const CKEY = 'nido.creds.v2', PKEY = 'nido.prefs.v1';
// Il nido di prova (impostazioni, server/core.js provaWanted): VKEY il nido vero salvato mentre si prova, TKEY il nido di prova.
const VKEY = 'nido.vero.v1', TKEY = 'nido.prova.v1';
const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* spazio pieno o privato */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* niente */ } },
};
const esc = A.escapeXml;
const rand = (a, b) => a + Math.random() * (b - a);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- chi sono e lo stato che arriva dal server ----------
let me = store.get(CKEY);          // { code, pid, token }
let s = null;                      // stato del nido (copia del server, avanzata qui per l'animazione)
let serverOffset = 0;              // differenza tra l'orologio del server e quello del telefono
let presence = [];                 // chi ha l'app aperta adesso
let devMode = false, es = null, vapidKey = null;
// sound / music: accesi; soundVol / musicVol: da 0 a 100 (si regolano nel Diario, Opzioni)
const prefs = Object.assign({ sound: true, soundVol: 70, music: true, musicVol: 50 }, store.get(PKEY) || {});
const now = () => Date.now() + serverOffset;
const player = (pid) => (s && s.players[pid]) || { name: '?', color: '#999' };
const partnerId = () => s && me && Object.keys(s.players).find(id => id !== me.pid);

// ---------- rete ----------
async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (me) { headers['X-Nido-Pid'] = me.pid; headers['X-Nido-Token'] = me.token; }
  let r;
  try {
    r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  } catch {
    throw Object.assign(new Error('Non riesco a raggiungere il nido. Controlla la connessione.'), { status: 0 });
  }
  let j;
  try { j = await r.json(); } catch {
    // il corpo non è arrivato intero (la rete è caduta a metà): con un 200 l'azione può essere già fatta sul server, quindi vale
    // come "nessuna risposta" (status 0): postOnce riprova con lo stesso rid e il server rimanda il risultato di allora
    if (r.ok) throw Object.assign(new Error('Non riesco a raggiungere il nido. Controlla la connessione.'), { status: 0 });
    j = {};
  }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Qualcosa è andato storto.'), { status: r.status });
  return j;
}
const newId = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, '0')).join(''); };
const wait = (ms) => new Promise(r => setTimeout(r, ms));
// Questa apertura dell'app: la diretta e le azioni portano lo stesso SID, così il server non rimanda alla diretta di questo
// telefono le azioni che ha appena fatto (stato ed evento arrivano già con la risposta, vedi liveFor in server/core.js).
const SID = newId();
// Se la risposta si perde (rete ballerina: status 0) si riprova da soli con lo stesso rid: il server, se l'aveva già
// ricevuta, rimanda il risultato di allora invece di rifarla (server/core.js, RID_MS).
const RETRY_MS = [600, 1600];
async function postOnce(path, body, rid = newId()) {
  for (let i = 0; ; i++) {
    try { return await api(path, 'POST', { ...body, rid }); } catch (e) {
      if (e.status !== 0 || i >= RETRY_MS.length) throw Object.assign(e, { rid });
      await wait(RETRY_MS[i]);
    }
  }
}

// La risposta di un'azione e la diretta (SSE) viaggiano su connessioni diverse: uno stato completo più vecchio
// può arrivare dopo uno più nuovo. state.t è l'ora del server in cui è stato fotografato: se è più vecchio
// dell'ultimo applicato lo si ignora (gli eventi che porta con sé si mostrano lo stesso, vedi openEvents).
let stateT = 0;
let isProva = false; // questo telefono è nel nido di prova (vedi provaHtml)
let knownRev = null; // le novità del nido già viste qui (rev del server): il controllo leggero "pulse" le confronta
// Chi c'è secondo il server (chi ha la diretta aperta), più questo telefono se è davanti agli occhi: con la diretta chiusa
// per riposo il server non lo conta, ma qui qualcuno sta guardando.
const presenceFrom = (list) => (me && !document.hidden ? [...new Set([me.pid, ...list])] : list);
function applyServer(j) {
  if (j && !j.state && j.patch && s) { // aggiornamento leggero di un modulo
    if (j.serverNow && j.serverNow < stateT) return; // già compreso in uno stato completo più nuovo
    Object.assign(s, j.patch);
    if (j.serverNow) serverOffset = j.serverNow - Date.now();
    if (j.presence) { presence = presenceFrom(j.presence); syncBallPartner(); }
    if (typeof j.rev === 'number') knownRev = j.rev;
    wake();
    return;
  }
  if (!j || !j.state) return;
  const t = typeof j.state.t === 'number' ? j.state.t : 0;
  if (s && t && t < stateT) return; // stato vecchio arrivato in ritardo
  if (t) stateT = t;
  if (typeof j.rev === 'number') knownRev = j.rev;
  wake();
  const prev = s && s.phase;
  s = j.state;
  serverOffset = j.serverNow - Date.now();
  if (j.presence) { presence = presenceFrom(j.presence); syncBallPartner(); }
  devMode = !!j.dev;
  isProva = !!j.prova;
  document.documentElement.classList.toggle('prova', isProva);
  if (j.vapidKey) {
    const first = !vapidKey;
    vapidKey = j.vapidKey;
    if (first) refreshPush();
  }
  view.hudKey = '';
  if (prev !== s.phase) {
    view.petKey = ''; view.roomKey = '';
    if (s.phase === 'pet') { view.x = 195; view.tx = 195; }
    setHint(s.phase === 'egg' ? eggHint() : '');
  }
}

function setOnline(v) { $('net').hidden = v; }

async function connect() {
  try {
    applyServer(await api(`/api/nests/${me.code}`));
    setOnline(true);
  } catch (e) {
    if (!lostNest(e)) setOnline(false);
    if (!me) return;
  }
  openEvents();
}
// 403: il posto è passato a un altro telefono; 404: il nido non c'è più. Si torna al benvenuto (true), il resto è rete.
const GONE_MSG = 'Questo nido non esiste più su questo server.';
function lostNest(e) {
  if (e && e.status === 403) { forget(KICKED_MSG); return true; }
  if (e && e.status === 404) { forget(GONE_MSG); return true; }
  return false;
}

function openEvents() {
  if (es) es.close();
  const q = `pid=${encodeURIComponent(me.pid)}&token=${encodeURIComponent(me.token)}&sid=${SID}`;
  es = new EventSource(`/api/nests/${me.code}/events?${q}`);
  es.onopen = () => setOnline(true);
  es.onerror = () => setOnline(false); // EventSource riprova da solo
  es.onmessage = (e) => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m.kicked) { forget(KICKED_MSG); return; }
    // Il server chiude le dirette troppo lunghe (rete di sicurezza per i telefoni che non chiudono la loro, vedi
    // LIVE_MAX_MS in server/core.js): se l'app è in uso si riapre subito, senza mostrare "offline".
    if (m.reconnect) { closeEvents(); if (!document.hidden && Date.now() - lastTouch < LIVE_IDLE_MS) openEvents(); return; }
    applyServer(m);
    setOnline(true);
    // in una raffica il server manda lo stato più recente con tutti gli eventi (events), "event" è l'ultimo
    for (const ev of Array.isArray(m.events) ? m.events : m.event ? [m.event] : []) onEvent(ev);
  };
}
const KICKED_MSG = 'Il tuo posto nel nido ora è su un altro telefono: qui l\'accesso è chiuso. Con il codice del nido e la tua chiave di recupero puoi rientrare quando vuoi.';

// ---------- archivio: le raccolte pesanti (foto, ricordi, regali scartati, diario vecchio) arrivano a richiesta ----------
// Nello stato c'è solo la parte recente e s.archived[chiave] = { n, rev }. ui.archive(chiave) dà la raccolta intera,
// presa dal telefono se la copia salvata ha lo stesso rev, altrimenti dal server.
const AKEY = 'nido.archive.v1';
let archiveCache = null;           // { code, items: { chiave: { rev, data } } }
const archiveLoads = {};
function archiveStore() {
  if (!archiveCache) archiveCache = store.get(AKEY);
  if (!archiveCache || !me || archiveCache.code !== me.code || !archiveCache.items) archiveCache = { code: me ? me.code : null, items: {} };
  return archiveCache;
}
// La raccolta intera se c'è già (nello stato o salvata sul telefono), altrimenti null.
function archiveNow(key) {
  if (!s) return null;
  const stub = s.archived && s.archived[key];
  if (!stub) return fullOf(s, key) || [];
  const c = archiveStore().items[key];
  return c && (c.rev === stub.rev || c.asked === stub.rev) ? c.data : null; // asked: il server aveva già qualcosa di più nuovo
}
// Quanti elementi ha la raccolta intera (senza scaricarla).
function archiveCount(key) {
  const stub = s && s.archived && s.archived[key];
  return stub ? stub.n : (s ? (fullOf(s, key) || []).length : 0);
}
function archive(key) {
  const have = archiveNow(key);
  if (have) return Promise.resolve(have);
  if (!me) return Promise.resolve([]);
  const rev = s.archived[key].rev;
  const id = `${key}@${rev}`;
  if (!archiveLoads[id]) {
    archiveLoads[id] = api(`/api/nests/${me.code}/archive?key=${encodeURIComponent(key)}`).then(j => {
      const st = archiveStore();
      st.items[key] = { rev: j.rev, asked: rev, data: j.data };
      store.set(AKEY, st);
      return j.data;
    }).finally(() => { delete archiveLoads[id]; });
  }
  return archiveLoads[id];
}

// Un'azione rimasta senza risposta anche dopo i tentativi: se la si ripete uguale entro UNSURE_MS, riusa lo stesso rid.
// Se la prima era arrivata, il server rimanda il suo risultato invece di farla due volte (niente doppie compere).
const UNSURE_MS = 2 * 60e3;
let unsure = null; // { key, rid, at }
async function act(type, args = {}, silent = false) {
  if (!me) return null;
  const code = me.code;
  let key = null;
  try { key = `${code}|${type}|${JSON.stringify(args)}`; } catch { key = null; }
  const again = key && unsure && unsure.key === key && Date.now() - unsure.at < UNSURE_MS;
  try {
    const j = await postOnce(`/api/nests/${code}/act`, { type, args, sid: SID }, again ? unsure.rid : undefined);
    if (unsure && unsure.key === key) unsure = null;
    if (!me || me.code !== code) return null; // nel frattempo si è usciti dal nido
    applyServer(j);
    if (j.result && j.result.coins) coinFx(j.result.coins);
    // L'evento della propria azione: la diretta di questo telefono non lo rimanda più, lo si vive da qui. Dopo il chiamante,
    // come quando arrivava dalla diretta un attimo dopo la risposta.
    if (j.event) setTimeout(() => onEvent(j.event), 0);
    return j.result;
  } catch (e) {
    if (e.status === 0 && key && e.rid) unsure = { key, rid: e.rid, at: Date.now() };
    if (!silent) { say(e.message); sfx.no(); }
    return null;
  }
}

// ---------- il nido di prova ----------
// Con il codice di prova si entra in un nido a parte con tutto aperto (lo crea il server). Il nido vero resta salvato qui
// (VKEY) e si torna con un tocco; il nido di prova resta salvato (TKEY) e la volta dopo non serve più il codice.
function provaHtml() {
  if (isProva) return `<h3>Nido di prova</h3><p class="muted">Qui è tutto aperto, per provare. Il vostro nido vero non cambia.</p>
    <button type="button" class="btn" id="provaBack">Torna al nido vero</button>`;
  const saved = store.get(TKEY);
  return `<details><summary>Nido di prova</summary><p class="muted">Un nido a parte con tutto aperto, per provare. Il vostro nido resta com'è e si torna con un tocco.</p>
    ${saved ? '<button type="button" class="btn alt" id="provaGo">Vai al nido di prova</button>'
    : '<div class="row"><input type="text" id="provaIn" maxlength="40" autocomplete="off" autocapitalize="characters" placeholder="Codice di prova" style="flex:1;margin:0"><button type="button" class="btn alt" id="provaGo">Entra</button></div>'}
    <p id="provaErr" class="err" hidden></p></details>`;
}
function bindProva(B) {
  const go = B.querySelector('#provaGo'), back = B.querySelector('#provaBack');
  if (back) back.addEventListener('click', () => { sfx.tap(); leaveProva(); });
  if (go) go.addEventListener('click', async () => {
    const inp = B.querySelector('#provaIn'), err = B.querySelector('#provaErr');
    if (inp && !inp.value.trim()) return;
    sfx.tap();
    go.disabled = true;
    try { await enterProva(inp ? inp.value : ''); } catch (e) { err.textContent = e.message; err.hidden = false; go.disabled = false; }
  });
}
// Si cambia nido ricaricando la pagina: si riparte pulito (diretta, stato, disegni). L'archivio salvato è del nido di prima.
function switchNest(creds) { store.del(AKEY); store.set(CKEY, creds); location.reload(); }
async function enterProva(code) {
  const vero = isProva ? null : me, saved = store.get(TKEY);
  let c = saved && saved.code && saved.pid && saved.token ? saved : null;
  if (!c) {
    const p = player(me.pid);
    const j = await api('/api/nests', 'POST', { name: p.name, color: p.color, tz: s && s.tz, prova: code });
    c = { code: j.code, pid: j.pid, token: j.token };
    store.set(TKEY, c);
  }
  if (vero) store.set(VKEY, vero);
  switchNest(c);
}
function leaveProva() {
  const v = store.get(VKEY);
  store.del(VKEY);
  if (v && v.code) switchNest(v); else forget();
}

function forget(msg) {
  // dal nido di prova (perso, o "Esci"): si torna al nido vero, e quello di prova si dimentica
  const vero = store.get(VKEY);
  if (vero && vero.code && (!me || vero.code !== me.code)) { store.del(VKEY); store.del(TKEY); switchNest(vero); return; }
  if (es) { es.close(); es = null; }
  setOnline(true); // niente "Senza connessione, riprovo…" sopra il benvenuto: non c'è più niente da riprovare
  store.del(CKEY);
  store.del(AKEY); archiveCache = null;
  me = null; s = null; stateT = 0;
  view.petKey = ''; view.roomKey = ''; view.itemsKey = '';
  G.pet.innerHTML = ''; G.items.innerHTML = '';
  showWelcome(msg);
}

// ---------- suoni ----------
let ac = null, sfxOut = null;
const audioCtx = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
// Il volume degli effetti: a 70 (di partenza) i suoni sono quelli di sempre.
const sfxGain = () => Math.max(0, Math.min(100, +prefs.soundVol || 0)) / 70;
function sfxNode() {
  if (!sfxOut) { sfxOut = ac.createGain(); sfxOut.connect(ac.destination); }
  sfxOut.gain.value = sfxGain();
  return sfxOut;
}
// La musica di sottofondo (js/music.js): in casa, in cortile, e una ninna nanna di notte o quando dorme.
const music = createMusic({ context: () => ac, destination: (c) => c.destination });
function applyAudio() { music.volume((+prefs.musicVol || 0) / 100); music.enable(!!prefs.music && !document.hidden); }
let sceneAt = 0;
function musicScene() {
  const r = performance.now();
  if (r - sceneAt < 1000) return;
  sceneAt = r;
  if (!s || !me) { music.scene(null); return; }
  const pet = s.phase === 'pet' && s.pet && !s.pet.away ? s.pet : null;
  const h = S.hourOf(now(), s.tz);
  music.scene((pet && pet.asleep) || h >= 22 || h < 6.5 ? 'notte' : inYard() ? 'cortile' : 'casa');
}
function beep(f = 660, d = 0.08, type = 'sine', v = 0.05, delay = 0) {
  if (!prefs.sound) return;
  try {
    audioCtx();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(sfxNode());
    o.start(t0); o.stop(t0 + d + 0.02);
  } catch { /* niente audio */ }
}
// Su iPhone l'audio parte solo dentro un tocco: tanti suoni arrivano dopo una risposta del server (fuori dal tocco)
// o dopo che l'app è tornata dal background ("interrupted"). Allora a ogni tocco, se serve, lo si risveglia.
function unlockAudio() {
  if ((!prefs.sound && !prefs.music) || (ac && ac.state === 'running')) return;
  try {
    audioCtx();
    ac.resume().then(() => music.kick()).catch(() => {});
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 1, 22050);
    src.connect(ac.destination);
    src.start(0);
  } catch { /* niente audio */ }
}
for (const ev of ['touchend', 'click']) document.addEventListener(ev, unlockAudio, { capture: true, passive: true });
const sfx = {
  tap:() => beep(880, 0.05, 'sine', 0.03),
  happy: () => { beep(660, 0.09); beep(990, 0.12, 'sine', 0.05, 0.09); },
  love: () => { beep(784, 0.08); beep(1046, 0.08, 'sine', 0.05, 0.08); beep(1318, 0.14, 'sine', 0.05, 0.16); },
  no: () => { beep(330, 0.1, 'triangle', 0.06); beep(247, 0.16, 'triangle', 0.06, 0.1); },
  eat: () => { for (let i = 0; i < 4; i++) beep(200 + i * 20, 0.05, 'square', 0.025, i * 0.28); },
  pop: () => beep(1300, 0.04, 'sine', 0.04),
  coin: () => { beep(1568, 0.06, 'square', 0.02); beep(2093, 0.09, 'square', 0.02, 0.06); },
  hatch: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.16, 'triangle', 0.06, i * 0.11)),
  splash: () => beep(500, 0.2, 'sawtooth', 0.015),
  ding: () => { beep(988, 0.1, 'sine', 0.04); beep(1319, 0.16, 'sine', 0.04, 0.1); },
};

// ---------- vista (solo grafica, non salvata) ----------
const FLOOR = 470;
// La cuccia (e la bacheca) stanno dove le avete messe: vedi js/features/home.js.
// In cortile (tappa 22) dorme nella cuccia di legno, se c'è; altrimenti rientra in casa (js/features/yard.js).
const inYard = () => !!(s && s.phase === 'pet' && (view.place === 'yard' || (view.place == null && YD.placeOf(s) === 'yard')));
const bedSpot = () => {
  if (inYard()) { const o = HM.outOf(s); return HM.bedOf(o) ? HM.bedSpot(o) : HM.YARD.bed; }
  return HM.bedSpot(HM.layoutOf(s));
};
const view = {
  x: 195, tx: 195, speed: 80, mode: 'idle',
  walkVelocity: 0, walkManaged: false, walkLastX: 195, face: 'right',
  gazeX: 0, gazeY: 0,
  anim: null, animUntil: 0, say: null, sayUntil: 0,
  look: null, lookUntil: 0, nextIdle: 0, nextBlink: 0, nextZ: 0, nextSpark: 0,
  ball: null, bowl: null, scrubbed: 0, scrubAmount: 0, scrubbing: false, lastScrub: null,
  holding: false, warmAcc: 0, warmSentAt: 0, naming: false,
  partnerWarmUntil: 0, partnerColor: '#ffc23d',
  petKey: '', roomKey: '', itemsKey: '', hudKey: '',
  onArrive: null, busy: false, lastPetToast: 0, lastPlayToast: 0,
  // il posto che si vede ('casa' | 'yard'): segue s.yard.place con la passeggiatina da un posto all'altro (js/ui/yard.js)
  place: null, placeMove: null, yardLift: 0,
};
const svg = $('scene');
const G = { room: $('room'), items: $('items'), pet: $('petG'), fx: $('fx'), dark: $('dark'), fx2: $('fx2') };
// In modalità Palla il secondo telefono ha un bersaglio esplicito, senza sottrarre tocchi alla scena.
const ballPartnerBtn = document.createElement('button');
ballPartnerBtn.type = 'button';
ballPartnerBtn.id = 'ballPartner';
ballPartnerBtn.hidden = true;
ballPartnerBtn.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(20 20)">${A.ballMarkup}</g></svg><span class="to-who"><small>All’altro</small><b></b></span><span class="to-arrow" aria-hidden="true">›</span>`;
$('stage').appendChild(ballPartnerBtn);
ballPartnerBtn.addEventListener('click', () => {
  const pid = partnerId();
  if (view.mode === 'play' && pid && presence.includes(pid)) tossBall(pid);
});
const reducePetMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
let petLandTimer = 0;

// Stato del ciclo dei fotogrammi (vedi "ciclo principale" in fondo): qui in alto perché say(), walkTo()… lo svegliano.
const IDLE_MS = 200;               // a riposo: un fotogramma ogni 200 ms (5 al secondo)
const MOTION_HOLD = 500;           // dopo l'ultimo movimento si resta a piena velocità ancora un po'
const loop = { raf: 0, timer: 0, wakeUntil: 0, lastMotion: 0, slow: false, key: '', fast: true };
// Piena velocità per ms millisecondi (0 = solo un fotogramma subito, senza aspettare il prossimo passo lento).
function wake(ms = 0) {
  if (ms > 0) loop.wakeUntil = Math.max(loop.wakeUntil, performance.now() + ms);
  if (loop.timer && !document.hidden) {
    clearTimeout(loop.timer); loop.timer = 0;
    loop.raf = requestAnimationFrame(frame);
  }
}

function svgPoint(e) {
  const p = svg.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function screenPoint(x, y) {
  const p = svg.createSVGPoint();
  p.x = x; p.y = y;
  const r = p.matrixTransform(svg.getScreenCTM());
  const box = $('stage').getBoundingClientRect();
  return { x: r.x - box.left, y: r.y - box.top };
}

// La creatura è il soggetto della scena: resta leggibile anche nei primi giorni.
function petScale(t) { return S.sizeOf(s, t) * 1.8; }
function petBase() {
  if (!s || !s.pet) return FLOOR;
  if (s.pet.asleep) return s.pet.sleptOnFloor ? FLOOR : bedSpot().y;
  // seduto sul pouf o sul tappeto (js/ui/home.js), sull'altalena o dentro la piscinetta (js/ui/yard.js)
  return FLOOR - (view.homeLift || 0) - (view.yardLift || 0);
}
function petBox(t) {
  const k = petScale(t), base = petBase();
  return { x0: view.x - 46 * k, x1: view.x + 46 * k, y0: base - 84 * k, y1: base };
}

function say(text, ms = 2600) {
  if (!text) return;
  view.say = text; view.sayUntil = performance.now() + ms;
  const b = $('bubble');
  b.textContent = text; b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  wake(); // la nuvoletta va messa sopra il cucciolo subito
}
function setAnim(a, ms = 1800) { view.anim = a; view.animUntil = performance.now() + ms; wake(); }
function react(r) {
  if (!r) return;
  if (r.say) say(r.say);
  if (r.anim) setAnim(r.anim);
  if (r.anim === 'love' || r.anim === 'happy') { hearts(r.anim === 'love' ? 3 : 1); sfx[r.anim](); }
  else if (r.ok === false || r.anim === 'yuck' || r.anim === 'angry') sfx.no();
}

let toastTimer = null;
function toast(html, color) {
  const el = $('toast');
  el.style.setProperty('--c', color || 'var(--pink)');
  el.innerHTML = `<i></i><span>${html}</span>`;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}
const toastBy = (pid, text) => toast(`<b>${esc(player(pid).name)}</b> ${esc(text)}`, player(pid).color);

// ---------- effetti ----------
function fxAdd(markup, layer = G.fx, ms = 1200) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = markup;
  layer.appendChild(g);
  setTimeout(() => g.remove(), ms);
}
function hearts(n = 1, color = '#ff4d7a') {
  if (!s || !s.pet) return;
  const k = petScale(now()), top = petBase() - 90 * k;
  for (let i = 0; i < n; i++) {
    const x = view.x + rand(-30, 30), y = top + rand(-10, 10);
    setTimeout(() => fxAdd(`<g transform="translate(${x} ${y}) scale(1.4)"><path class="fx-up" d="${A.heartPath}" fill="${color}"/></g>`), i * 160);
  }
}
function sparkle(x, y, color = '#ffc23d') {
  fxAdd(`<circle class="fx-pop" cx="${x}" cy="${y}" r="16" fill="none" stroke="${color}" stroke-width="4"/>`, G.fx2, 600);
}
function star(x, y, color) {
  fxAdd(`<g transform="translate(${x} ${y})"><path class="fx-up" d="M0 -9 L2.5 -2.5 9 0 2.5 2.5 0 9 -2.5 2.5 -9 0 -2.5 -2.5Z" fill="${color}"/></g>`, G.fx2, 1200);
}
// Le zampette in alto tenute ferme per un momento: la ruota della fortuna (js/ui/wheel.js) le tiene mentre gira, così il
// premio si scopre a ruota ferma. Al massimo 8 secondi, poi si torna al numero vero anche se nessuno le libera.
let coinHold = null;
function holdCoins(n) { coinHold = Number.isFinite(n) ? { n, until: Date.now() + 8000 } : null; view.hudKey = ''; }
const shownCoins = () => (coinHold && Date.now() < coinHold.until ? coinHold.n : s.coins);
function coinFx(n) {
  if (!s || !s.pet) return;
  const k = petScale(now());
  sfx.coin();
  fxAdd(`<g transform="translate(${view.x + 40 * k} ${petBase() - 80 * k})"><g class="fx-up"><g transform="translate(-10 -14)">${A.acornMarkup}</g><text x="14" y="0" font-family="Fredoka,sans-serif" font-weight="700" font-size="18" fill="#8a5a3c">+${n}</text></g></g>`, G.fx2, 1200);
}
function splash() {
  for (let i = 0; i < 14; i++) {
    setTimeout(() => fxAdd(`<path class="fx-up" style="animation-direction:reverse" d="M${view.x + rand(-50, 50)} ${petBase() - rand(20, 120)} q3 6 0 9 q-3 -3 0 -9Z" fill="#8fd3ff"/>`, G.fx2, 1100), i * 40);
  }
  sfx.splash();
}

// ---------- disegno ----------
// Cielo, lampada e stagione seguono l'ora della coppia (s.tz), come la simulazione, non quella del telefono.
function drawRoom(t) {
  const tz = s ? s.tz : undefined;
  const h = S.hourOf(t, tz);
  const off = !!(s && s.pet && s.pet.lightsOff && !s.pet.away);
  const w = s && S.currentWeather(s, t);
  if (inYard()) { drawYard(t, tz, h, off, w); return; }
  const home = HM.layoutOf(s);
  const key = Math.floor(h * 12) + ':' + off + ':' + (w ? w.kind : '') + ':' + S.dateKey(t, tz).slice(0, 7) + ':' + home.rev + ':' + (view.homeHide || '') + ':' + (view.homeNudgeKey || '');
  if (key === view.roomKey) return;
  view.roomKey = key;
  G.room.innerHTML = A.roomMarkup(t, { tz, weather: w ? w.kind : null, home, hide: view.homeHide, nudge: view.homeNudge });
  G.dark.innerHTML = off ? A.darkMarkup : '';
}
// Il cortile: stesso cielo, stessa ora, stagione e meteo; si ridisegna solo quando cambia qualcosa.
function drawYard(t, tz, h, off, w) {
  const out = HM.outOf(s), pool = YD.poolState(s, t);
  const key = 'Y' + Math.floor(h * 12) + ':' + off + ':' + (w ? w.kind : '') + ':' + S.dateKey(t, tz).slice(0, 7) + ':' + out.rev + ':' + pool + ':' + (view.homeHide || '') + ':' + (view.homeNudgeKey || '');
  if (key === view.roomKey) return;
  view.roomKey = key;
  G.room.innerHTML = A.yardMarkup(t, { tz, weather: w ? w.kind : null, out, pool, hide: view.homeHide, nudge: view.homeNudge });
  G.dark.innerHTML = off ? A.yardDarkMarkup : '';
}
// Le decorazioni che stanno appese in casa (davanzale, finestra, pareti): fuori non si disegnano.
const INDOOR_ONLY = new Set(['garden', 'events', 'secret', 'walk', 'calendar']);

const itemLayers = new Map();
function drawItems() {
  let out = '';
  if (s) {
    const p = s.pet;
    if (s.phase === 'dead') {
      const g = s.graves[s.graves.length - 1];
      out += `<g transform="translate(150 ${FLOOR})">${A.treeMarkup(g ? g.name : '')}</g>`;
    }
    const yard = inYard();
    const notes = yard ? [] : (s.notes || []).slice(-3); // la bacheca è in casa
    notes.forEach((n, i) => {
      const unread = me && n.by !== me.pid && !n.read;
      const ck = HM.corkBox(HM.layoutOf(s)) || { x0: 236, y0: 122 };
      out += A.noteMarkup(ck.x0 + 22 + i * 24, ck.y0 + 30 + (i % 2) * 8, n.by && s.players[n.by] ? s.players[n.by].color : '#999', unread, i);
    });
    if (p && p.away && !p.away.kind && !yard) { const bx = bedSpot().x; out += `<g transform="translate(${clampN(bx > 195 ? bx - 95 : bx + 95, 40, 350)} ${FLOOR + 4})">${A.suitcaseMarkup}</g>`; }
    if (p) {
      out += A.crumbsMarkup(p.crumbs);
      for (const pp of p.poops) out += `<g transform="translate(${40 + pp.x * 300} ${FLOOR + 14})">${A.poopMarkup}</g>`;
    }
    if (view.bowl) out += `<g transform="translate(${view.bowl.x} ${FLOOR + 6})">${A.bowlMarkup(view.bowl.food)}</g>`;
    if (view.ball && !view.ball.flying && !view.ball.carried) out += `<g transform="translate(${view.ball.x} ${view.ball.y})">${A.ballMarkup}</g>`;
    if (view.ball && view.ball.carried && p) {
      const k = petScale(now());
      out += `<g transform="translate(${(view.x + 26 * k).toFixed(1)} ${(FLOOR - 34 * k).toFixed(1)}) scale(.8)">${A.ballMarkup}</g>`;
    }
  }
  // Ogni modulo disegna nel suo gruppo: un minigioco che cambia a ogni fotogramma (corda, palestra…)
  // non fa ridisegnare anche cacche, biglietti e il resto.
  const base = itemLayer('');
  let changed = false;
  if (out !== view.itemsKey) { view.itemsKey = out; base.innerHTML = out; changed = true; }
  const outside = inYard();
  for (const m of UI_MODULES) {
    if (!m.drawItems) continue;
    let mk = '';
    if (s && !(outside && INDOOR_ONLY.has(m.id))) { try { mk = m.drawItems(ui) || ''; } catch (err) { console.error(err); } }
    const g = itemLayer(m.id);
    if (g.__key !== mk) { g.__key = mk; g.innerHTML = mk; changed = true; }
  }
  return changed; // qualcosa nella stanza è cambiato: il ciclo resta veloce (vedi frame)
}
function itemLayer(id) {
  let g = itemLayers.get(id);
  if (!g || g.parentNode !== G.items) {
    g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.__key = '';
    if (!id) G.items.insertBefore(g, G.items.firstChild); else G.items.appendChild(g);
    itemLayers.set(id, g);
    if (!id) view.itemsKey = null;
  }
  return g;
}

function currentExpr(t) {
  const d = S.describe(s, t);
  if (view.anim && performance.now() < view.animUntil) {
    if (s.pet.asleep && view.anim !== 'sleep') return d.expr;
    return view.anim === 'refuse' ? 'sulk' : view.anim;
  }
  if (presence.length === 2 && !s.pet.asleep && (d.expr === 'neutral' || d.expr === 'tired')) return 'happy';
  return d.expr;
}

function drawPet(t, dt) {
  const r = performance.now();
  if (!s) return;
  if (s.phase === 'egg') {
    const partnerWarm = r < view.partnerWarmUntil;
    const glowing = view.holding || partnerWarm || s.egg.ready;
    const glow = view.holding ? player(me.pid).color : partnerWarm ? view.partnerColor : '#ffc23d';
    const key = 'egg' + Math.floor(s.egg.warmth / 10) + glowing + glow;
    if (key !== view.petKey) {
      view.petKey = key;
      G.pet.innerHTML = `<g transform="translate(${195 - 66} ${FLOOR - 121}) scale(1.1)" class="${glowing ? 'wobble' : ''}">${A.eggMarkup(s.egg.species, s.egg.warmth, glowing, glow)}</g>`;
    }
    return;
  }
  if (s.phase !== 'pet' || s.pet.away) {
    view.walkVelocity = 0; view.walkManaged = false;
    if (view.petKey !== 'none') { view.petKey = 'none'; G.pet.innerHTML = ''; }
    return;
  }

  const p = s.pet;
  if (p.asleep) {
    if (!p.sleptOnFloor) view.x = bedSpot().x;
    view.tx = view.x;
    view.walkVelocity = 0; view.walkManaged = false;
  } else {
    const dx = view.tx - view.x;
    if (Math.abs(view.x - view.walkLastX) > 25) view.walkVelocity = 0; // salto di scena: nessuna inerzia residua
    if (Math.abs(dx) > 1) {
      const direction = Math.sign(dx);
      if (view.face !== (direction > 0 ? 'right' : 'left')) view.walkVelocity = 0;
      view.face = direction > 0 ? 'right' : 'left';
      // Solo le passeggiate comandate usano un passo morbido; i minigiochi che scrivono tx direttamente
      // conservano la risposta immediata. La posizione resta locale, senza modificare lo stato del nido.
      const natural = view.walkManaged && !view.capture && view.mode === 'idle' && !reducePetMotion.matches;
      let speed = view.speed;
      if (natural) {
        const target = Math.min(view.speed, Math.sqrt(2 * 650 * Math.abs(dx)));
        const rate = target < view.walkVelocity ? 650 : 850;
        view.walkVelocity += clampN(target - view.walkVelocity, -rate * dt / 1000, rate * dt / 1000);
        speed = view.walkVelocity;
      } else {
        view.walkVelocity = 0;
        view.walkManaged = false;
      }
      view.x += direction * Math.min(Math.abs(dx), speed * dt / 1000);
    } else {
      view.x = view.tx;
      view.walkVelocity = 0; view.walkManaged = false;
      if (view.onArrive) { const f = view.onArrive; view.onArrive = null; f(); }
    }
  }
  view.walkLastX = view.x;
  const walking = Math.abs(view.tx - view.x) > 1 && !p.asleep;
  const expr = currentExpr(t);
  const clean = Math.round(p.clean / 5) * 5;
  const party = S.specialDay(s, t).length > 0;
  const hr = S.hourOf(t, s.tz);
  const glow = p.species === 'stellino' && (p.lightsOff || hr >= 20 || hr < 7);
  let overlay = '';
  for (const m of UI_MODULES) if (m.petOverlay) { try { overlay += m.petOverlay(ui, p, expr) || ''; } catch (err) { console.error(err); } }
  const age = A.ageKey(S.stageOf(s, t));
  const key = [p.species, expr, clean, p.asleep, p.form, party, glow, overlay, age].join('|');
  const k = petScale(t);
  const base = petBase();
  if (key !== view.petKey) {
    view.petKey = key;
    G.pet.innerHTML = `<g id="petInner" class="${p.asleep ? 'sleeping' : walking ? 'walking' : 'idle'}" data-face="${view.face}" data-species="${p.species}" data-expr="${expr}">${A.petMarkup(p.species, expr, { clean: p.clean, form: p.form, party, glow, age })}${overlay}</g>`;
    // Stellino al buio brilla: sta sopra l'ombra della stanza
    if (glow && p.lightsOff) G.dark.after(G.pet); else G.items.after(G.pet);
  }
  const inner = G.pet.firstElementChild;
  if (!inner) return;
  const wasWalking = inner.classList.contains('walking');
  if (!p.asleep && wasWalking !== walking) {
    const movingParts = [...inner.querySelectorAll('.breathe, .pet-paw')];
    clearTimeout(petLandTimer);
    if (walking) {
      for (const part of movingParts) { part.style.animation = ''; part.style.transform = ''; part.style.transition = ''; }
      inner.classList.replace('idle', 'walking');
    } else {
      const poses = movingParts.map(part => getComputedStyle(part).transform);
      inner.classList.replace('walking', 'idle');
      if (movingParts.length && !reducePetMotion.matches) {
        // Corpo e zampe conservano il fotogramma finale del passo e tornano insieme a riposo.
        for (let i = 0; i < movingParts.length; i++) {
          movingParts[i].style.animation = 'none';
          movingParts[i].style.transform = poses[i] || 'none';
        }
        void movingParts[0].getBoundingClientRect();
        for (const part of movingParts) {
          part.style.transition = 'transform 180ms ease-out';
          part.style.transform = 'none';
        }
        petLandTimer = setTimeout(() => {
          if (!inner.isConnected || !inner.classList.contains('idle')) return;
          for (const part of movingParts) { part.style.animation = ''; part.style.transform = ''; part.style.transition = ''; }
        }, 190);
      }
    }
  }
  if (inner.dataset.face !== view.face) inner.dataset.face = view.face;
  // riscritto solo se cambia: un attributo riscritto uguale fa comunque ridipingere l'SVG
  const tf = `translate(${(view.x - 60 * k).toFixed(1)} ${(base - 110 * k).toFixed(1)}) scale(${k.toFixed(3)})`;
  if (inner.getAttribute('transform') !== tf) inner.setAttribute('transform', tf);

  const gaze = inner.querySelector('.gaze');
  if (gaze) {
    let target = null;
    if (view.ball) target = { x: view.ball.x, y: view.ball.y };
    else if (view.bowl) target = { x: view.bowl.x, y: FLOOR };
    else if (view.look && r < view.lookUntil) target = view.look;
    else if (walking) target = { x: view.tx, y: base - 60 * k };
    let gx = 0, gy = 0;
    if (target && expr !== 'sleep') {
      const ang = Math.atan2(target.y - (base - 60 * k), target.x - view.x);
      // gli occhi guardano, ma di poco: spostati di più scivolano sul muso e sembrano storti (la lista bianca di Zeus)
      gx = Math.cos(ang) * 2; gy = Math.sin(ang) * 1.4;
    } else if (expr === 'sulk') gx = 2.5;
    const gazeEase = reducePetMotion.matches ? 1 : 1 - Math.exp(-dt / 110);
    view.gazeX += (gx - view.gazeX) * gazeEase;
    view.gazeY += (gy - view.gazeY) * gazeEase;
    if (Math.abs(gx - view.gazeX) < .05) view.gazeX = gx;
    if (Math.abs(gy - view.gazeY) < .05) view.gazeY = gy;
    const gt = `translate(${view.gazeX.toFixed(2)} ${view.gazeY.toFixed(2)})`;
    if (gaze.getAttribute('transform') !== gt) { gaze.setAttribute('transform', gt); loop.lastMotion = r; }
  }
  if (!view.nextBlink) view.nextBlink = r + rand(1800, 3800);
  if (r > view.nextBlink && expr !== 'sleep') {
    inner.classList.add('blink');
    setTimeout(() => inner.classList.remove('blink'), 130);
    if (!reducePetMotion.matches && Math.random() < .18) {
      setTimeout(() => {
        if (inner.isConnected) { inner.classList.add('blink'); setTimeout(() => inner.classList.remove('blink'), 105); }
      }, 230);
    }
    view.nextBlink = r + rand(2200, 5800);
  }
  if (p.asleep && r > view.nextZ) {
    view.nextZ = r + 1400;
    fxAdd(`<text class="fx-z" x="${view.x + 30 * k}" y="${base - 90 * k}" font-size="${16 + Math.random() * 8}" fill="${p.lightsOff ? '#fff' : '#6b5674'}">z</text>`, G.fx2, 2600);
  }
  // le scintille: finché siete qui tutti e due
  if (presence.length === 2 && !p.asleep && r > view.nextSpark && G.pet.style.visibility !== 'hidden') {
    view.nextSpark = r + rand(900, 1800);
    const ids = Object.keys(s.players);
    star(view.x + rand(-55, 55) * k, base - rand(40, 110) * k, player(ids[Math.floor(Math.random() * ids.length)]).color);
  }
  const b = $('bubble');
  if (view.say && r < view.sayUntil) {
    const pt = screenPoint(view.x, base - 100 * k);
    const half = Math.min(b.offsetWidth / 2, 125) + 8, W = $('stage').clientWidth;
    b.style.left = clampN(pt.x, half, W - half) + 'px';
    b.style.top = Math.max(60, pt.y) + 'px';
  } else if (!b.hidden) { b.hidden = true; view.say = null; }
}

// ---------- vita autonoma ----------
function idle(t) {
  const r = performance.now();
  if (!s || s.phase !== 'pet' || view.mode !== 'idle' || view.busy || view.placeMove) return;
  const p = s.pet;
  if (p.asleep || r < view.nextIdle) return;
  view.nextIdle = r + rand(3000, 8000);
  const d = S.describe(s, t);
  const roll = Math.random();
  if (d.expr === 'sad' || d.expr === 'sick' || d.expr === 'tired') {
    if (roll < 0.3) say(d.expr === 'sick' ? 'Mi sento strano…' : d.expr === 'tired' ? '*sbadiglia*' : '…', 1800);
    return;
  }
  const pid = partnerId();
  if (pid && !presence.includes(pid) && roll < 0.08) {
    // va verso il bordo, come se aspettasse l'altro
    walkTo(300, 60);
    say(`Dov'è ${player(pid).name}?`, 2000);
    return;
  }
  if (roll < 0.55) walkTo(rand(70, 290), 70);
  else if (roll < 0.8) { view.look = { x: rand(0, 390), y: rand(80, 450) }; view.lookUntil = r + 1500; }
  else if (d.expr === 'hungry' && roll < 0.95) say('Brontola la pancia…', 2000);
  else if (p.mood > 70) setAnim('happy', 900);
  else { setAnim('tired', 1200); say('*sbadiglia*', 1200); }
}

// ---------- testa ----------
const NEED_ORDER = ['grave', 'sick', 'full', 'clean', 'energy', 'poop', 'sulk', 'grudge'];
function drawHud(t) {
  if (!s) return;
  let name = 'Un uovo', age = '', chips = '';
  if (s.phase === 'egg') {
    age = `Calore ${Math.round(s.egg.warmth)}%`;
    chips = Object.entries(s.players).map(([id, p]) => {
      const ok = ((s.egg.warmBy && s.egg.warmBy[id]) || 0) >= 20;
      return `<span class="chip" style="${ok ? `background:${p.color};color:#fff` : ''}">${esc(p.name)}: ${ok ? 'l\'ha scaldato' : 'deve scaldarlo'}</span>`;
    }).join('');
    if (Object.keys(s.players).length < 2 && !s.solo) chips += '<button type="button" class="chip invite" id="inviteChip">Manca il secondo genitore: invita</button>';
  } else if (s.phase === 'dead') {
    const g = s.graves[s.graves.length - 1];
    name = g ? g.name : 'Il giardino';
    age = 'Un alberello in giardino';
  } else {
    const p = s.pet;
    name = p.name;
    const d = S.ageDays(s, t);
    const ageTxt = d < 1 ? (Math.floor(d * 24) <= 1 ? '1 ora' : `${Math.floor(d * 24)} ore`) : `${Math.floor(d)} ${Math.floor(d) === 1 ? 'giorno' : 'giorni'}`;
    age = `${S.stageOf(s, t)}, ${ageTxt}`;
    const n = S.describe(s, t).needs.sort((a, b) => NEED_ORDER.indexOf(a[0]) - NEED_ORDER.indexOf(b[0]));
    chips = n.length ? n.map(([k, l]) => `<span class="chip ${k}">${l}</span>`).join('') : `<span class="chip ok">${p.asleep ? 'Dorme' : 'Sta bene'}</span>`;
    setBadge(n.length);
  }
  if (s.phase !== 'dead' && Object.keys(s.players).length) {
    const d = D.onDuty(s, t);
    const who = d === me.pid ? 'tu' : esc(player(d).name);
    chips = `<button type="button" class="chip duty" id="dutyChip" style="--c:${player(d).color}"><i></i>Di turno: ${who}</button>` + chips;
  }
  const people = Object.entries(s.players).map(([id, p]) =>
    `<i class="${presence.includes(id) ? 'on' : ''}" style="--c:${p.color}" title="${esc(p.name)}">${esc(p.name.charAt(0).toUpperCase())}</i>`).join('');
  const coins = `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>${shownCoins()}`;
  const key = name + age + chips + people + coins + view.mode + (inYard() ? ':cortile' : '') + (s.pet && s.pet.away && s.pet.away.kind ? Math.floor(t / 30000) : '');
  if (key === view.hudKey) return;
  view.hudKey = key;
  const put = (id, html) => { const el = $(id); if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; } };
  $('name').textContent = name;
  $('age').textContent = age;
  put('needs', chips);
  put('people', people);
  put('coins', coins);
  $('coins').hidden = false;
  $('coins').setAttribute('aria-label', `${shownCoins()} zampette: apri il negozio`);

  const away = s.phase === 'pet' && !!s.pet.away;
  const alive = s.phase === 'pet' && !away;
  document.querySelectorAll('#bar button').forEach(b => { b.disabled = !alive && !['diary', 'food'].includes(b.dataset.act); });
  $('medBtn').hidden = !(alive && s.pet.sick);
  const hb = $('homeBtn') && $('homeBtn').querySelector('span'), hl = inYard() ? 'Cortile' : 'Casa';
  if (hb && hb.textContent !== hl) hb.textContent = hl; // in cortile il pulsante arreda il cortile
  if (alive) {
    const lb = $('lightBtn');
    lb.querySelector('span').textContent = s.pet.lightsOff ? 'Luce' : 'Nanna';
    lb.classList.toggle('on', s.pet.lightsOff);
  }
  $('done').hidden = !(s.phase === 'dead' || away || view.mode !== 'idle');
  const out = away && s.pet.away.kind ? awayModule(s.pet.away.kind) : null;
  const outBtn = out && out.awayButton ? out.awayButton(ui) : null;
  $('done').textContent = s.phase === 'dead' ? 'Un nuovo uovo' : out ? (outBtn ? outBtn.label : '') : away ? 'Vai a riprenderlo' : 'Fatto';
  if (out) { $('done').hidden = !outBtn && view.mode === 'idle'; const h = out.awayHint ? out.awayHint(ui) : ''; view.awayHint = h; setHint(h); }
  else if (away) { view.awayHint = 'Dalla nonna'; setHint(`Dalla nonna: torna ${nonnaWhen(s.pet.away.until)}`); }
  else if (view.awayHint) { view.awayHint = ''; setHint(''); }
}

function setHint(text) {
  const h = $('hint');
  h.hidden = !text;
  if (text) h.textContent = text;
}

function syncBallPartner() {
  const pid = view.mode === 'play' ? partnerId() : null;
  const online = !!(pid && presence.includes(pid));
  ballPartnerBtn.hidden = !online;
  if (view.mode !== 'play') return;
  if (!online) { setHint('Tocca un punto per lanciare la palla'); return; }
  const name = player(pid).name;
  ballPartnerBtn.querySelector('b').textContent = name;
  ballPartnerBtn.setAttribute('aria-label', `Lancia la palla a ${name} sull’altro telefono`);
  setHint(`Tocca un punto oppure lancia a ${name} →`);
}
function eggHint() {
  if (!s || s.phase !== 'egg' || !me) return '';
  if (s.egg.ready) return 'Si sta schiudendo! Toccalo';
  const pid = partnerId();
  if (!pid) return !s.solo && ((s.egg.warmBy && s.egg.warmBy[me.pid]) || 0) >= 20
    ? 'Ora tocca all\'altro genitore'
    : 'Tieni premuto l\'uovo per scaldarlo';
  const mine = (s.egg.warmBy && s.egg.warmBy[me.pid]) || 0;
  const theirs = (s.egg.warmBy && s.egg.warmBy[pid]) || 0;
  if (mine >= 20 && theirs < 20) return `Ora serve il calore di ${player(pid).name}`;
  return 'Tieni premuto l\'uovo per scaldarlo';
}

function setMode(m) {
  view.mode = m;
  document.querySelectorAll('#bar button').forEach(b => b.classList.toggle('on', b.dataset.act === m));
  if (m === 'bath') { view.scrubbed = 0; view.scrubAmount = 0; setHint('Strofina il cucciolo con il dito'); }
  else if (m === 'play') syncBallPartner();
  else setHint(s && s.phase === 'egg' ? eggHint() : '');
  if (m !== 'play') ballPartnerBtn.hidden = true;
  view.hudKey = '';
}

// ---------- eventi dal server (soprattutto: cosa fa l'altro) ----------
function onEvent(ev) {
  if (!me) return;
  wake();
  const mine = ev.by === me.pid;
  if (ev.type === 'hello') { if (mine) greet(ev); else partnerArrived(ev); return; }
  if (ev.type === 'join') { if (!mine) { toastBy(ev.by, 'ora fa parte del nido!'); sfx.love(); setHint(eggHint()); } return; }
  if (ev.type === 'together') { celebrate(ev.result); return; }
  if (ev.type === 'presence') return;
  if (ev.type === 'dev' || ev.type === 'weather') { view.roomKey = ''; return; }
  if (ev.type && ev.type.includes('.')) {
    const m = UI_MODULES.find(x => x.id === ev.type.split('.')[0]);
    if (m && m.onEvent) { try { m.onEvent(ev, ui, mine); } catch (err) { console.error(err); } }
    return;
  }
  for (const m of UI_MODULES) if (m.onCoreEvent) { try { m.onCoreEvent(ev, ui, mine); } catch (err) { console.error(err); } }
  if (!mine) partnerDid(ev);
}

// Gli avvisi delle visite (sfilata da votare, domanda del giorno…) tornano a ogni apertura della diretta, che ora si
// chiude e riapre spesso: dopo una pausa breve, lo stesso testo già mostrato nell'ultima ora non si ripete.
const extrasShown = new Map();
function greet(ev) {
  if (ev.bonus) toast(`+${ev.bonus} zampette: la prima visita di oggi`, '#c98a4a');
  showAway(ev.prevSeen, ev.at);
  if (ev.special && ev.special.length) setTimeout(() => party(ev.special), 1200);
  if (!s || s.phase !== 'pet' || s.pet.asleep || s.pet.away) return;
  const away = ev.at - (ev.prevSeen || ev.at);
  const name = callName(me.pid);
  const nowMs = Date.now();
  for (const x of ev.extras || []) {
    if (away < 20 * S.MIN && nowMs - (extrasShown.get(x) || -Infinity) < S.HOUR) continue;
    extrasShown.set(x, nowMs);
    setTimeout(() => toast(esc(x), player(me.pid).color), 2600);
  }
  if (away > 12 * S.HOUR) {
    view.x = view.x < 195 ? -60 : 450;
    walkTo(195, 170);
    say(`${name}! Che bello rivederti!`, 3000);
    setTimeout(() => hearts(3, player(me.pid).color), 900);
    sfx.love();
  } else if (away > 10 * S.MIN) {
    say(`Ciao ${name}!`, 2200);
    hearts(1, player(me.pid).color);
  }
}

// "Mentre eri via": cosa è successo dall'ultima volta che hai aperto l'app.
function showAway(since, at) {
  if (!s || !since || at - since < 20 * S.MIN) return;
  const news = s.log.filter(e => e.at > since && e.by !== me.pid).slice(-5);
  if (!news.length) return;
  const el = $('away');
  el.innerHTML = `<b>Mentre eri via</b><ul>${news.map(e => `<li>${fmtTime(e.at)}: ${esc(e.text)}</li>`).join('')}</ul><small>Tocca per chiudere</small>`;
  el.hidden = false;
}
$('away').addEventListener('click', () => { $('away').hidden = true; });

function partnerArrived(ev) {
  if (ev.at - (ev.prevSeen || 0) < 2 * S.MIN) return; // solo una riconnessione
  toastBy(ev.by, 'ha aperto Nido');
  sfx.ding();
  if (s && s.phase === 'pet' && !s.pet.asleep) {
    view.look = { x: 390, y: 300 }; view.lookUntil = performance.now() + 1500;
    setAnim('happy', 1200);
  }
}

function celebrate(r) {
  if (!s || !s.pet) return;
  sfx.hatch();
  const k = petScale(now());
  const ids = Object.keys(s.players);
  for (let i = 0; i < 12; i++) {
    setTimeout(() => star(view.x + rand(-80, 80) * k, petBase() - rand(20, 140) * k, player(ids[i % ids.length]).color), i * 90);
  }
  react(r);
}

function partnerDid(ev) {
  const r = ev.result || {};
  // con l'articolo: "gli ha dato la mela", "ha comprato la farina" (anche gli ingredienti del mercatino)
  const good = ev.args && ev.args.food ? S.goodOf(ev.args.food) : null;
  const food = good ? good.the : 'qualcosa';
  let text = null;
  switch (ev.type) {
    case 'warm':
      view.partnerWarmUntil = performance.now() + 900;
      view.partnerColor = player(ev.by).color;
      setHint(eggHint());
      if (r.ready) eggReady();
      return;
    case 'feed':
      text = r.ok ? `gli ha dato ${food}` : `ha provato a dargli ${food}`;
      if (r.ok && !view.busy) {
        view.bowl = { x: clampN(view.x + 60, 70, 310), food: null };
        setAnim('eat', 1500); sfx.eat();
        setTimeout(() => { if (!view.busy) view.bowl = null; }, 2000);
      }
      break;
    case 'bath': text = 'gli ha fatto il bagno'; if (r.ok) splash(); break;
    case 'play':
      if (Date.now() - view.lastPlayToast < 20000) { if (r.ok) hearts(1, player(ev.by).color); return; }
      view.lastPlayToast = Date.now();
      text = 'sta giocando a palla con lui';
      break;
    case 'pet':
      if (r.anim === 'love') hearts(1, player(ev.by).color);
      if (performance.now() - view.lastPetToast < 15000 && r.ok) return;
      view.lastPetToast = performance.now();
      text = r.ok ? 'lo sta coccolando' : 'l\'ha fatto arrabbiare con troppe coccole';
      break;
    case 'lights': text = ev.args && ev.args.off ? 'ha spento la luce' : 'ha acceso la luce'; view.roomKey = ''; break;
    case 'poop': text = 'ha pulito la cacca'; break;
    case 'medicine': text = 'gli ha dato la medicina'; break;
    case 'buy': text = `ha comprato ${food} al mercatino`; if ($('sheet').dataset.kind === 'food') openFood(); break;
    case 'hatch':
      if (r.ok) { closeSheetIf('hatch'); sfx.hatch(); text = `l'ha chiamato ${s.pet ? s.pet.name : ''}`; }
      break;
    case 'newEgg': text = 'ha preso un nuovo uovo'; break;
    case 'vacation': text = 'l\'ha portato dalla nonna'; break;
    case 'comeBack': text = 'l\'ha ripreso dalla nonna'; sfx.love(); break;
    case 'note': text = 'ti ha lasciato un bigliettino in bacheca'; sfx.ding(); if ($('sheet').dataset.kind === 'notes') openNotes(); break;
    case 'readNote': case 'removeNote': if (r.ok && $('sheet').dataset.kind === 'notes') openNotes(); return;
    case 'toss': catchBall(ev); return;
    case 'dates': text = 'ha segnato le vostre date'; break;
    case 'place': text = 'ha scelto la città del meteo'; view.roomKey = ''; break;
    case 'duty': text = D.onDuty(s, now()) === me.pid ? 'ti ha passato il testimone' : 'ha preso il testimone'; if ($('sheet').dataset.kind === 'duty') openDuty(); break;
    case 'schedule': text = 'ha cambiato i turni'; if ($('sheet').dataset.kind === 'duty') openDuty(); break;
    case 'quiet': case 'escalate': case 'alerts': return;
    default: break;
  }
  if (text) toastBy(ev.by, text);
  // le conferme pensate per chi agisce ("Bigliettino appeso", "Date salvate") non si ripetono qui
  if ((r.say || r.anim) && !['note', 'dates', 'place', 'duty', 'schedule', 'buy'].includes(ev.type)) react(r);
}

// ---------- azioni ----------
function walkTo(x, speed, then) {
  view.tx = clampN(x, 50, 330);
  view.speed = speed;
  view.walkManaged = true;
  view.onArrive = then || null;
  wake(260); // l'anticipazione parte fluida anche se il primo spostamento è sotto il decimo di pixel
}

function startFeed(food) {
  closeSheet();
  if (view.busy || !s.pet) return;
  if (s.pet.asleep) { say('Zzz… sta dormendo.'); return; }
  if (!(s.pantry[food] > 0)) { say('Finito! Passate dal mercatino.'); sfx.no(); return; }
  view.busy = true;
  const bx = clampN(view.x + (view.x > 200 ? -70 : 70), 70, 310);
  view.bowl = { x: bx, food };
  sfx.pop();
  walkTo(bx + (bx > view.x ? -40 : 40), 90, async () => {
    const r = await act('feed', { food });
    if (r && r.ok) {
      setAnim('eat', 1700); sfx.eat();
      setTimeout(() => {
        if (view.bowl) view.bowl = { ...view.bowl, food: null };
        react(r);
        setTimeout(() => { view.bowl = null; view.busy = false; }, 1400);
      }, 1700);
    } else {
      react(r);
      setTimeout(() => { view.bowl = null; view.busy = false; }, 1600);
    }
  });
}

// La palla resta nello stesso spazio della stanza: l'ombra rimane sul pavimento
// mentre il corpo sale, e il piccolo anello marca il punto in cui tocca terra.
function ballFlight() {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  el.setAttribute('class', 'ball-flight');
  el.innerHTML = `<ellipse class="ball-flight-shadow" cy="${FLOOR + 18}" rx="15" ry="5"/>
    <ellipse class="ball-impact-ring" cy="${FLOOR + 17}" rx="8" ry="3" opacity="0"/>
    <g class="ball-flight-trail"><circle r="3"/><circle r="2.3"/><circle r="1.6"/></g>
    <g class="ball-flight-body">${A.ballMarkup}</g>`;
  G.fx.appendChild(el);
  const shadow = el.querySelector('.ball-flight-shadow');
  const ring = el.querySelector('.ball-impact-ring');
  const body = el.querySelector('.ball-flight-body');
  const trail = [...el.querySelectorAll('.ball-flight-trail circle')];
  let prev = null;
  function place(x, y, angle = 0, q = 0, scaleX = 1, scaleY = 1) {
    const lift = Math.max(0, FLOOR + 8 - y);
    shadow.setAttribute('cx', x.toFixed(1));
    shadow.setAttribute('rx', (15 + lift * .07).toFixed(1));
    shadow.setAttribute('ry', (4.5 + lift * .012).toFixed(1));
    shadow.setAttribute('opacity', Math.max(.06, .25 - lift * .0008).toFixed(2));
    body.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scaleX.toFixed(3)} ${scaleY.toFixed(3)})`);
    const dx = prev ? clampN(x - prev.x, -15, 15) : 0;
    const dy = prev ? clampN(y - prev.y, -15, 15) : 0;
    const gleam = reducePetMotion.matches ? 0 : Math.sin(Math.PI * q);
    trail.forEach((star, i) => {
      const step = (i + 1) * 1.8;
      star.setAttribute('cx', (x - dx * step).toFixed(1));
      star.setAttribute('cy', (y - dy * step).toFixed(1));
      star.setAttribute('opacity', (gleam * (.46 - i * .12)).toFixed(2));
    });
    prev = { x, y };
  }
  function land(x, y, done) {
    const t0 = performance.now(), dur = reducePetMotion.matches ? 90 : 260;
    const bounce = () => {
      const q = Math.min(1, (performance.now() - t0) / dur);
      const hop = reducePetMotion.matches ? 0 : Math.sin(Math.PI * q) * 14;
      const squash = reducePetMotion.matches ? 0 : Math.max(0, 1 - q * 5) * .17;
      place(x, y - hop, 0, 0, 1 + squash, 1 - squash);
      ring.setAttribute('cx', x.toFixed(1));
      ring.setAttribute('rx', (8 + q * 26).toFixed(1));
      ring.setAttribute('ry', (3 + q * 6).toFixed(1));
      ring.setAttribute('opacity', (reducePetMotion.matches ? 0 : .65 * (1 - q)).toFixed(2));
      if (q < 1) { requestAnimationFrame(bounce); return; }
      el.remove();
      done();
    };
    requestAnimationFrame(bounce);
  }
  return { el, place, land };
}

function throwBall(pt) {
  const c = S.canPlay(s, now());
  if (!c.ok) { react(c); return; }
  if (view.busy) return;
  view.busy = true;
  const x = clampN(pt.x, 40, 350), y = FLOOR + 8;
  const k = petScale(now());
  const sx = view.x, sy = FLOOR - 90 * k;
  const t0 = performance.now(), dur = reducePetMotion.matches ? 180 : 700;
  view.ball = { x: sx, y: sy, flying: true };
  sfx.tap();
  const flight = ballFlight();
  const fly = () => {
    const q = Math.min(1, (performance.now() - t0) / dur);
    const bx = sx + (x - sx) * q;
    const by = sy + (y - sy) * q - Math.sin(q * Math.PI) * 140;
    view.ball.x = bx; view.ball.y = by;
    flight.place(bx, by, q * 540, q, 1 + .1 * Math.sin(q * Math.PI), 1 + .1 * Math.sin(q * Math.PI));
    if (q < 1) { requestAnimationFrame(fly); return; }
    sfx.pop();
    flight.land(x, y, () => {
      view.ball = { x, y, flying: false };
      walkTo(x, 170, () => {
        view.ball = { x, y, carried: true };
        act('play').then(react);
        walkTo(rand(140, 240), 110, () => { view.ball = null; view.busy = false; });
      });
    });
  };
  requestAnimationFrame(fly);
}

function finishMode() {
  if (view.mode === 'bath') {
    splash();
    const amount = view.scrubAmount, scrubbed = view.scrubbed;
    setTimeout(() => act('bath', { amount, scrubbed }).then(react), 400);
  }
  setMode('idle');
}

async function flushWarm() {
  if (!view.warmAcc) return;
  const ms = Math.min(3000, view.warmAcc);
  view.warmAcc = 0;
  view.warmSentAt = performance.now();
  const r = await act('warm', { ms }, true);
  if (!r) return;
  if (r.ready) eggReady();
  else setHint(eggHint());
}

function eggReady() {
  if (view.naming || !s || s.phase !== 'egg') return;
  view.holding = false;
  setHint(eggHint());
  sfx.hatch();
  for (let i = 0; i < 6; i++) setTimeout(() => sparkle(195 + rand(-60, 60), FLOOR - rand(20, 110)), i * 120);
  setTimeout(openHatchSheet, 1000);
}

// ---------- tocchi sulla scena ----------
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || !s) return;
  $('away').hidden = true;
  const pt = svgPoint(e), t = now();
  const ck = inYard() ? null : HM.corkBox(HM.layoutOf(s));
  if (!view.capture && ck && pt.x > ck.x0 - 4 && pt.x < ck.x1 + 4 && pt.y > ck.y0 - 4 && pt.y < ck.y1 + 4 && view.mode === 'idle') { sfx.tap(); openNotes(); return; }
  if (s.phase === 'egg') {
    if (Math.abs(pt.x - 195) < 80 && pt.y > FLOOR - 140 && pt.y < FLOOR + 20) {
      if (s.egg.ready) { openHatchSheet(); return; }
      view.holding = true;
      try { $('stage').setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
      sfx.tap();
    }
    return;
  }
  if (view.capture) {
    // il dito resta al gioco anche se esce dalla scena (sulla barra in basso, fuori dallo schermo…)
    try { $('stage').setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
    try { view.capture.down && view.capture.down(pt, e); } catch (err) { console.error(err); }
    return;
  }
  if (s.phase !== 'pet' || s.pet.away) return;
  if (view.mode === 'play') {
    const pid = partnerId();
    if (pt.x > 340 && pid && presence.includes(pid)) { tossBall(pid); return; }
    throwBall(pt);
    return;
  }
  if (view.mode === 'bath') {
    view.scrubbing = true; view.lastScrub = pt;
    try { $('stage').setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
    return;
  }
  for (let i = s.pet.poops.length - 1; i >= 0; i--) {
    const x = 40 + s.pet.poops[i].x * 300;
    if (Math.hypot(pt.x - x, pt.y - (FLOOR + 4)) < 30) {
      sparkle(x, FLOOR + 4, '#5fb84a'); sfx.pop();
      act('poop', { i }).then(r => { if (r && r.ok) { setAnim('happy', 1000); hearts(1); } });
      return;
    }
  }
  const b = petBox(t);
  if (pt.x > b.x0 && pt.x < b.x1 && pt.y > b.y0 && pt.y < b.y1) {
    if (!s.pet.asleep && s.pet.grudgeUntil <= t) { hearts(1, player(me.pid).color); sfx.love(); setAnim('love', 900); }
    act('pet', {}, true).then(r => { if (r && !r.ok) react(r); else if (r && r.anim === 'sleep') say(r.say); });
    return;
  }
  view.look = pt; view.lookUntil = performance.now() + 1600;
});

$('stage').addEventListener('pointermove', (e) => {
  if (view.capture) { if (view.capture.move && s) { try { view.capture.move(svgPoint(e), e); } catch (err) { console.error(err); } } return; }
  if (view.mode !== 'bath' || !view.scrubbing || !s || s.phase !== 'pet') return;
  const pt = svgPoint(e), t = now();
  const b = petBox(t);
  const inside = pt.x > b.x0 - 10 && pt.x < b.x1 + 10 && pt.y > b.y0 - 10 && pt.y < b.y1 + 10;
  const d = view.lastScrub ? Math.hypot(pt.x - view.lastScrub.x, pt.y - view.lastScrub.y) : 0;
  view.lastScrub = pt;
  if (!inside || d < 2) return;
  if (s.pet.asleep) { say('Sta dormendo…'); view.scrubbing = false; return; }
  const amt = Math.min(d, 40) / 30;
  view.scrubbed += amt;
  view.scrubAmount += amt * 0.35;
  S.scrub(s, t, amt * 0.35);
  if (Math.random() < 0.5) {
    fxAdd(`<circle class="fx-pop" cx="${pt.x + rand(-8, 8)}" cy="${pt.y + rand(-8, 8)}" r="${rand(5, 11)}" fill="#fff" fill-opacity=".7" stroke="#9fd3ff" stroke-width="1.5"/>`, G.fx2, 520);
  }
  if (Math.random() < 0.04) sfx.pop();
});

function endPointer(e) {
  if (view.capture && view.capture.up && s && e && e.clientX !== undefined) { try { view.capture.up(svgPoint(e), e); } catch (err) { console.error(err); } }
  if (view.holding) { view.holding = false; flushWarm(); }
  view.scrubbing = false;
}
$('stage').addEventListener('pointerup', endPointer);
$('stage').addEventListener('pointercancel', endPointer);

$('done').addEventListener('click', () => {
  if (s && s.phase === 'dead') { act('newEgg'); return; }
  if (view.capture) { releaseCapture(true); return; }
  if (s && s.pet && s.pet.away && s.pet.away.kind) {
    const m = awayModule(s.pet.away.kind);
    const b = m && m.awayButton ? m.awayButton(ui) : null;
    if (b && b.run) { try { b.run(ui); } catch (err) { console.error(err); } }
    return;
  }
  if (s && s.pet && s.pet.away) {
    act('comeBack').then(r => {
      if (!r || !r.ok) return;
      if (s.lastNonna) store.set(NKEY, `${me.code}:${s.lastNonna.from}`); // le cartoline le apre questo tocco, tra un attimo
      view.x = -60; walkTo(195, 150);
      setTimeout(() => { react(r); openPostcards(); }, 1500);
    });
    return;
  }
  finishMode();
});

$('bar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled || !s) return;
  const what = b.dataset.act;
  sfx.tap();
  $('away').hidden = true;
  if (what === 'diary') { openDiary('stato'); return; }
  if (what === 'food') { if (view.mode !== 'idle') setMode('idle'); openFood(); return; }
  if (s.phase !== 'pet' || s.pet.away) return;
  if (what === 'bath') {
    if (view.mode === 'bath') finishMode();
    else if (s.pet.asleep) say('Sta dormendo, meglio dopo.');
    else setMode('bath');
  } else if (what === 'play') {
    if (view.capture) releaseCapture(true);
    if (view.mode === 'play') setMode('idle'); else openGames();
  } else if (what === 'light') {
    setMode('idle');
    act('lights').then(r => { view.roomKey = ''; react(r); });
  } else if (what === 'med') {
    act('medicine').then(react);
  }
});

// ---------- fogli ----------
function openSheet(html, kind = '', locked = false) {
  $('sheetBody').innerHTML = html;
  $('sheet').dataset.kind = kind;
  $('sheet').dataset.locked = locked ? '1' : '';
  $('sheetClose').hidden = locked;
  $('sheet').hidden = false;
  wake(400);
}
function closeSheet() { $('sheet').hidden = true; $('sheet').dataset.kind = ''; view.naming = false; kbReset(); wake(400); }
function closeSheetIf(kind) { if ($('sheet').dataset.kind === kind) closeSheet(); }
// ---------- la tastiera dell'iPhone sopra i fogli ----------
// Il foglio è position: fixed in basso e la tastiera di iOS lo copre (o fa saltare la pagina). Finché un campo del
// foglio è attivo e la tastiera è aperta, il foglio occupa solo la parte visibile dello schermo (visualViewport)
// e il pannello scorre fino al campo. Sul PC la parte visibile è tutta la finestra: non cambia niente.
const isField = (el) => !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
  || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|color|file|hidden|image)$/i.test(el.type)));
let kbRaf = 0;
function kbUpdate() {
  kbRaf = 0;
  const vv = window.visualViewport, sh = $('sheet');
  if (!vv || !sh) return;
  const el = document.activeElement;
  const open = !sh.hidden && isField(el) && sh.contains(el) && window.innerHeight - vv.height > 120 && Math.abs(vv.scale - 1) < 0.02;
  if (!open) { kbReset(); return; }
  sh.classList.add('kb');
  sh.style.setProperty('--vv-top', `${Math.max(0, vv.offsetTop).toFixed(0)}px`);
  sh.style.setProperty('--vv-h', `${vv.height.toFixed(0)}px`);
  kbReveal(el);
}
// Fa scorrere il pannello (non la pagina) quanto basta per vedere il campo.
function kbReveal(el) {
  const panel = el.closest('.panel');
  if (!panel) return;
  const pr = panel.getBoundingClientRect(), er = el.getBoundingClientRect(), pad = 14;
  if (er.bottom > pr.bottom - pad) panel.scrollTop += Math.min(er.bottom - pr.bottom + pad, er.top - pr.top - pad);
  else if (er.top < pr.top + pad) panel.scrollTop -= pr.top + pad - er.top;
}
function kbReset() {
  const sh = $('sheet');
  if (!sh || !sh.classList.contains('kb')) return;
  sh.classList.remove('kb');
  sh.style.removeProperty('--vv-top'); sh.style.removeProperty('--vv-h');
  if (window.scrollY) window.scrollTo(0, 0); // iOS a volte lascia la pagina spostata in su dopo la tastiera
}
const kbSoon = () => { if (!kbRaf) kbRaf = requestAnimationFrame(kbUpdate); };
if (window.visualViewport) {
  visualViewport.addEventListener('resize', kbSoon);
  visualViewport.addEventListener('scroll', kbSoon);
  document.addEventListener('focusin', (e) => {
    if (!isField(e.target) || !$('sheet').contains(e.target)) return;
    kbSoon();
    setTimeout(kbSoon, 350); // a fine animazione della tastiera
  });
  document.addEventListener('focusout', () => setTimeout(kbSoon, 60)); // da un campo all'altro non sfarfalla
}

$('sheetClose').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet') && !$('sheet').dataset.locked) closeSheet(); });

const acorn = `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;

function openFood() {
  if (!s) return;
  const p = s.pet;
  const items = Object.values(S.FOODS).map(f => {
    const k = p && p.known[f.id];
    const mark = k === 'like' ? '<em class="like">♥</em>' : k === 'hate' ? '<em class="hate">✕</em>' : '';
    const n = s.pantry[f.id] || 0;
    return `<button type="button" data-food="${f.id}" ${n && p ? '' : 'disabled'}><b class="n">${n}</b>${mark}<svg viewBox="0 0 40 40" aria-hidden="true">${A.FOOD_ICONS[f.id]}</svg>${f.label}</button>`;
  }).join('');
  const m = s.market;
  const market = m ? m.items.map(it => `<div class="mk">
      <svg viewBox="0 0 40 40" aria-hidden="true">${A.FOOD_ICONS[it.food]}</svg>
      <div><b>${S.goodOf(it.food).label}</b><small class="${it.deal ? 'deal' : ''}">${it.deal ? 'Offerta di oggi, ' : ''}${it.stock ? `ne restano ${it.stock}` : 'esaurito'}</small></div>
      <button type="button" class="btn alt" data-buy="${it.food}" ${it.stock && s.coins >= it.price ? '' : 'disabled'} aria-label="Compra ${S.goodOf(it.food).label} per ${it.price} zampette"><span class="price">${it.price}${acorn}</span></button>
    </div>`).join('') : '<p class="muted">Il mercatino apre a breve.</p>';
  openSheet(`<h2>${p ? 'Cosa gli prepari?' : 'La dispensa'}</h2>
    <div class="foods">${items}</div>
    <p class="muted" style="margin-top:10px">La dispensa è una sola, per tutti e due. ♥ lo adora, ✕ lo rifiuta.</p>
    <h3>Il mercatino di oggi</h3>
    <p class="muted">Avete <span class="price">${s.coins}${acorn}</span> zampette. Si guadagnano prendendosi cura di lui.</p>
    ${market}
    ${UI_MODULES.map(m => { try { return m.foodSection ? m.foodSection(ui) || '' : ''; } catch (err) { console.error(err); return ''; } }).join('')}`, 'food');
  for (const m of UI_MODULES) if (m.bindFood) { try { m.bindFood(ui, $('sheetBody')); } catch (err) { console.error(err); } }
  $('sheetBody').querySelectorAll('[data-food]').forEach(b => b.addEventListener('click', () => startFeed(b.dataset.food)));
  $('sheetBody').querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await act('buy', { food: b.dataset.buy });
    if (r && r.ok) sfx.coin(); else if (r) { say(r.say); sfx.no(); }
    openFood();
  }));
}

const fmtTime = (ms) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
function dayLabel(ms, t) {
  const a = new Date(ms), b = new Date(t);
  const d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  const diff = Math.round((d1 - d0) / S.DAY);
  if (diff === 0) return 'Oggi';
  if (diff === 1) return 'Ieri';
  return a.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
}

function shareText() {
  return `Entra nel nostro Nido: apri ${location.origin}/?code=${me.code} oppure inserisci il codice ${me.code}`;
}
function codeBlock() {
  return `<div class="codebig">${esc(me.code)}</div>
    <div class="row"><button type="button" class="btn" id="copyCode">Copia l'invito</button>
    ${navigator.share ? '<button type="button" class="btn alt" id="shareCode">Condividi</button>' : ''}</div>`;
}
function bindCode() {
  const c = $('copyCode'), sh = $('shareCode');
  if (c) c.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(shareText()); c.textContent = 'Copiato!'; } catch { c.textContent = 'Copia il codice a mano'; }
  });
  if (sh) sh.addEventListener('click', () => navigator.share({ title: 'Nido', text: shareText() }).catch(() => {}));
}

// ---------- la chiave di recupero (Diario, Opzioni): per riprendere il proprio posto da un telefono nuovo ----------
// Il server ne tiene solo l'impronta, quindi la chiave si vede solo quando nasce: il telefono la ricorda in me.rkey.
function recoveryOptionsHtml() {
  const k = me && me.rkey;
  return `<div id="recOpt">
      <h3>La tua chiave per rientrare</h3>
      <p class="muted">Se cambi telefono o cancelli i dati di Safari, con il codice del nido e questa chiave riprendi il tuo posto ("Rientra nel mio nido"). È solo tua: salvala nelle note o tra le password e non darla a nessuno. Anche l'altra persona ha la sua.</p>
      <div class="codebig" id="recShow" style="letter-spacing:2px">${k ? esc(k) : '····-····-····'}</div>
      <p class="muted" id="recMsg" ${k ? 'hidden' : ''}>${k ? '' : 'Un attimo, preparo la tua chiave…'}</p>
      <div class="row"><button type="button" class="btn" id="recCopy" ${k ? '' : 'disabled'}>Copia la chiave</button><button type="button" class="btn alt" id="recNew">Rigenera</button></div>
      <p class="muted">Rigenera crea una chiave nuova: quella vecchia smette subito di valere.</p>
    </div>`;
}
function bindRecoveryOptions(B) {
  const box = B.querySelector('#recOpt');
  if (!box || !me) return;
  const show = box.querySelector('#recShow'), msg = box.querySelector('#recMsg'), copy = box.querySelector('#recCopy'), again = box.querySelector('#recNew');
  const note = (m) => { msg.textContent = m || ''; msg.hidden = !m; };
  const got = (key) => {
    me.rkey = key;
    store.set(CKEY, me);
    show.textContent = key;
    copy.disabled = false;
    note('');
  };
  const ask = async (regenerate) => {
    try {
      const j = await api(`/api/nests/${me.code}/recovery`, 'POST', regenerate ? { regenerate: true } : {});
      if (j.key) { got(j.key); if (regenerate) toast('Chiave nuova: salvala, quella vecchia non vale più'); }
      else if (j.exists) note('La tua chiave è stata creata su un altro telefono, quindi qui non la vedo. Se non l\'hai salvata, tocca Rigenera per averne una nuova.');
    } catch (e) { note(e.message); }
  };
  if (!me.rkey) ask(false); // nidi di prima: la chiave nasce adesso
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(me.rkey); copy.textContent = 'Copiata!'; } catch { copy.textContent = 'Copiala a mano'; }
  });
  again.addEventListener('click', async () => {
    if (!again.dataset.sure) { again.dataset.sure = '1'; again.textContent = 'Confermi? Tocca di nuovo'; return; }
    again.disabled = true;
    await ask(true);
    again.disabled = false; again.dataset.sure = ''; again.textContent = 'Rigenera';
  });
}

function openDiary(tab) {
  if (!s) return;
  const t = now();
  S.advance(s, t);
  // 'stato' è il nome vecchio (pulsante Diario): si apre su "Lui", o dove ha chiesto un modulo (ui.diaryWant)
  if (!tab || tab === 'stato') tab = ui.diaryWant || 'lui';
  ui.diaryWant = null;
  const [main, sub] = String(tab).split(':');
  const section = (id) => {
    const m = UI_MODULES.find(x => x.id === id);
    try { return m && m.diary ? m.diary(ui) || '' : ''; } catch (err) { console.error(err); return ''; }
  };
  const fromMods = (fn) => UI_MODULES.flatMap(m => { try { return m[fn] ? [].concat(m[fn](ui) || []) : []; } catch (err) { console.error(err); return []; } });
  // livelli (js/ui/levels.js): le collezioni di una funzione ancora chiusa per il nido non si vedono
  const TILE_LOCK = { tesori: 'parco', ricette: 'cucina', foto: 'foto', trucchi: 'trucchi', palestra: 'palestra', trucco: 'trucco', casa: 'casa', carte: 'carte', storia: 'storia', cortile: 'cortile', insieme: 'insieme', erbario: 'orto' };
  const tiles = fromMods('diaryTiles').filter(x => !(TILE_LOCK[x.id] && ui.lockOf && ui.lockOf(TILE_LOCK[x.id])));
  const LUI = ['bond', 'duo'];
  const claimed = new Set([...LUI, ...tiles.map(x => x.section)]);
  const tabs = [['lui', 'Lui'], ['collezioni', 'Collezioni'], ['diario', 'Diario'], ['album', 'Album'], ['opzioni', 'Opzioni']]
    .map(([k, l]) => `<button type="button" data-tab="${k}" class="${k === main ? 'on' : ''}">${l}</button>`).join('');
  const back = (to, label) => `<button type="button" class="gd-back" data-tab="${to}">‹ ${label}</button>`;
  let body = '';
  if (main === 'lui') {
    if (s.pet) {
      const p = s.pet, sp = S.SPECIES[p.species];
      const bar = (l, v, c) => `<div class="m"><span>${l}</span><i><span class="${v < 30 && !c ? 'low' : ''}" style="width:${v.toFixed(0)}%;${c ? `background:${c}` : ''}"></span></i><em>${v.toFixed(0)}</em></div>`;
      const rows = [['Sazietà', p.full], ['Pulizia', p.clean], ['Energia', p.energy], ['Umore', p.mood], ['Salute', p.health]].map(([l, v]) => bar(l, v)).join('');
      const bondSec = section('bond');
      const bonds = Object.entries(p.bond).map(([id, v]) => bar(esc(player(id).name), v, player(id).color)).join('');
      const likes = Object.entries(p.known).filter(([, v]) => v === 'like').map(([k]) => S.FOODS[k].label);
      const hates = Object.entries(p.known).filter(([, v]) => v === 'hate').map(([k]) => S.FOODS[k].label);
      const habits = [];
      const hf = S.habitOf(s, 'feed'), hs = S.habitOf(s, 'sleep'), fav = S.favorite(s);
      if (hf) habits.push(`Mangia più volentieri quando cucina ${esc(player(hf).name)}.`);
      if (hs) habits.push(`Si addormenta prima se lo mette a letto ${esc(player(hs).name)}.`);
      if (fav) habits.push(`In questi giorni preferisce ${esc(player(fav).name)}.`);
      const others = UI_MODULES.filter(m => m.diary && !claimed.has(m.id)).map(m => section(m.id)).join('');
      body = `<div class="pet-profile"><div class="pet-profile-art"><svg viewBox="0 0 120 120" role="img" aria-label="Ritratto di ${esc(p.name)}">${A.petMarkup(p.species, 'happy', { age: A.ageKey(S.stageOf(s, now())), form: p.form, clean: p.clean })}</svg></div>
        <div class="pet-profile-copy"><h2>${esc(p.name)}</h2><p class="pet-profile-species">${sp.label} ${R.badge(sp.rarity)}</p><p>${sp.blurb}</p></div></div>
        ${ui.openCard ? `<div class="row cd-open-btn"><button type="button" class="btn alt" data-card-open="${p.species}">La sua carta</button></div>` : ''}<div class="meters">${rows}</div>
        ${bondSec || `<h3>Il legame con voi</h3><div class="meters">${bonds}</div>`}
        <h3>Le sue abitudini</h3>
        ${habits.length ? `<p>${habits.join(' ')}</p>` : '<p class="muted">Le sue abitudini con ciascuno di voi nascono col tempo.</p>'}
        <h3>Gusti scoperti</h3>
        <div class="chips">${likes.map(l => `<span>♥ ${l}</span>`).join('')}${hates.map(l => `<span>✕ ${l}</span>`).join('')}</div>
        ${likes.length + hates.length === 0 ? '<p class="muted">Ancora nessuno: provate cibi diversi.</p>' : ''}
        ${p.form ? `<h3>Da grande</h3><p>${S.FORMS[p.form].text}</p>` : ''}
        ${section('duo')}${others}
        <h3>La nonna</h3>
        ${p.away
          ? `<p>${p.away.kind ? 'Adesso è fuori.' : `È dalla nonna: torna da solo ${nonnaWhen(p.away.until)}. Lì non ha fame, non si sporca e non si annoia.`}</p><button type="button" class="btn" id="backBtn">Vai a riprenderlo</button>`
          : `<p class="muted">Se partite, portatelo dalla nonna: torna da solo alla fine dei giorni, con le cartoline e qualche zampetta. Se volete, andate a riprenderlo prima.</p>
             <div class="formgrid"><label for="vDays">Per quanti giorni</label><select id="vDays">${[1, 2, 3, 5, 7, 10, 14].map(d => `<option value="${d}" ${d === 3 ? 'selected' : ''}>${d} ${d === 1 ? 'giorno' : 'giorni'}</option>`).join('')}</select></div>
             <div class="row"><button type="button" class="btn alt" id="awayBtn">Portalo dalla nonna</button></div>
             <p class="err" id="awayErr" ${p.sick ? '' : 'hidden'}>${p.sick ? 'Adesso sta male e la nonna non può prenderlo: prima dategli la medicina (il pulsante nella stanza).' : ''}</p>`}`;
    } else if (s.egg) {
      body = `<h2>Un uovo misterioso</h2><p>Non si sa chi uscirà. Guardate bene le macchie: dicono qualcosa sulla specie. Si schiude solo se lo scaldate tutti e due.</p>
        <div class="m"><span>Calore</span><i><span style="width:${s.egg.warmth.toFixed(0)}%"></span></i><em>${s.egg.warmth.toFixed(0)}</em></div>`;
    } else body = '<h2>Il giardino</h2><p>Qui crescono gli alberelli dei cuccioli che non ci sono più.</p>';
  } else if (main === 'collezioni') {
    const tile = sub && tiles.find(x => x.id === sub);
    if (tile) {
      const html = section(tile.section);
      body = `${back('collezioni', 'Collezioni')}<h2>${esc(tile.label)} <small class="muted" style="font-size:16px">${esc(tile.count || '')}</small></h2>
        ${html || `<p class="muted">${esc(tile.empty || 'Ancora niente qui: si riempie col tempo.')}</p>`}
        ${tile.open ? `<button type="button" class="btn wide" style="width:100%;margin-top:14px" data-guide-open="${esc(tile.open)}">${esc(tile.openLabel || 'Apri')}</button>` : ''}`;
    } else if (!tiles.length) {
      body = `<h2>Le collezioni</h2><p class="muted">${s.pet ? 'Ancora niente da collezionare.' : 'Le collezioni cominciano quando nasce il cucciolo.'}</p>`;
    } else {
      body = `<h2>Le collezioni</h2><p class="muted">Tutto quello che avete raccolto insieme. Tocca per guardare da vicino.</p>
        <div class="gd-tiles">${tiles.map(x => `<button type="button" class="gd-tile" data-tab="collezioni:${esc(x.id)}">${x.icon || ''}<b>${esc(x.label)}</b><small>${esc(x.count || '')}</small></button>`).join('')}</div>`;
    }
  } else if (main === 'diario') {
    let last = '';
    const items = s.log.slice().reverse().slice(0, 100).map(e => {
      const dl = dayLabel(e.at, t);
      const head = dl !== last ? `<li class="day">${dl.charAt(0).toUpperCase() + dl.slice(1)}</li>` : '';
      last = dl;
      const dot = e.by && s.players[e.by] ? `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${s.players[e.by].color};margin-right:6px"></i>` : '';
      return `${head}<li><time>${fmtTime(e.at)}</time><span>${dot}${esc(e.text)}</span></li>`;
    }).join('');
    body = `<h2>Il diario di casa</h2><ul class="log">${items}</ul>`;
  } else if (main === 'album') {
    const f = Object.values(s.firsts).sort((a, b) => a.at - b.at)
      .map(e => `<li><time>${new Date(e.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</time><span>${esc(e.text)}</span></li>`).join('');
    const g = s.graves.map(x => `<li><time>${new Date(x.diedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</time><span>${esc(x.name)}, ${S.SPECIES[x.species].label}</span></li>`).join('');
    const dd = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const dreams = (s.dreams || []).slice().reverse().slice(0, 15).map(d => `<li><time>${dd(d.at)}</time><span>Ha sognato ${esc(d.text)}. ${d.rarity ? R.badge(d.rarity) : ''}</span></li>`).join('');
    const cards = (s.postcards || []).slice().reverse().map(c => `<li class="postcard"><time>${dd(c.at)}</time><span>${esc(c.text)}</span></li>`).join('');
    body = `<h2>Le prime volte</h2><ul class="log">${f || '<li><span class="muted">Ancora niente: si riempie da solo.</span></li>'}</ul>
      <h3>I sogni</h3><ul class="log">${dreams || '<li><span class="muted">Li racconta al risveglio, dopo una bella dormita.</span></li>'}</ul>
      <h3>Le cartoline della nonna</h3><ul class="log">${cards || '<li><span class="muted">Arrivano quando sta qualche giorno dalla nonna.</span></li>'}</ul>
      ${g ? `<h3>In giardino</h3><ul class="log">${g}</ul>` : ''}`;
  } else if (sub && UI_MODULES.some(m => m.diaryPages && m.diaryPages[sub])) {
    const pg = UI_MODULES.find(m => m.diaryPages && m.diaryPages[sub]).diaryPages[sub];
    let html = '';
    try { html = pg.html(ui) || ''; } catch (err) { console.error(err); }
    body = `${back(pg.back || 'opzioni', 'Opzioni')}<h2>${esc(pg.title || '')}</h2>${html}`;
  } else {
    const people = Object.values(s.players).map(p => `<span style="background:${p.color};color:#fff">${esc(p.name)}</span>`).join('');
    body = `<h2>Opzioni</h2>
      <h3>Il vostro nido</h3>
      <div class="chips">${people}</div>
      ${Object.keys(s.players).length < 2 ? '<p style="margin-top:10px">Manda l\'invito all\'altra persona:</p>' : '<p class="muted" style="margin-top:10px">Il codice del nido, se dovete reinstallare l\'app:</p>'}
      ${codeBlock()}
      <h3>Suoni e musica</h3>
      <label class="toggle">Musica <input type="checkbox" id="optMusic" ${prefs.music ? 'checked' : ''}></label>
      <label class="vol" for="volMusic"><span>Volume della musica</span><input type="range" id="volMusic" min="0" max="100" step="5" value="${prefs.musicVol}" ${prefs.music ? '' : 'disabled'}></label>
      <label class="toggle">Effetti sonori <input type="checkbox" id="optSound" ${prefs.sound ? 'checked' : ''}></label>
      <label class="vol" for="volSound"><span>Volume degli effetti</span><input type="range" id="volSound" min="0" max="100" step="5" value="${prefs.soundVol}" ${prefs.sound ? '' : 'disabled'}></label>
      <p class="muted">Valgono solo per questo telefono. Se l'iPhone è in modalità silenziosa non si sente niente.</p>
      ${fromMods('diaryOptions').join('')}
      <h3>Il meteo vero</h3>
      <p class="muted">Scrivete la vostra città: alla finestra piove quando piove davvero, e lui reagisce. Al servizio del meteo va solo la città.</p>
      ${s.place ? `<p>${esc(s.place.name)}${s.place.region ? `, ${esc(s.place.region)}` : ''}${S.currentWeather(s, t) ? `: ${S.currentWeather(s, t).temp}°, ${WEATHER_IT[S.currentWeather(s, t).kind]}` : ''}</p>` : ''}
      <div class="row"><input type="text" id="placeIn" maxlength="60" placeholder="Es. Bologna" value="${s.place ? esc(s.place.name) : ''}" style="flex:1;margin:0"><button type="button" class="btn alt" id="placeBtn">Salva</button></div>
      <p id="placeErr" class="err" hidden></p>
      <h3>Installarla su iPhone</h3>
      <p>Aprite questa pagina in Safari, toccate Condividi e poi "Aggiungi alla schermata Home". Da lì si apre a schermo intero come un'app.</p>
      ${devMode ? `<details><summary>Strumenti di prova</summary>
        <p class="muted">Fanno avanzare il tempo del nido per tutti e due.</p>
        <div class="row">${[['+1 ora', 1], ['+6 ore', 6], ['+1 giorno', 24]].map(([l, h]) => `<button type="button" class="btn alt" data-jump="${h}">${l}</button>`).join('')}</div>
        ${isProva ? `<p class="muted">Per vedere subito le età, senza aspettare mesi: ogni tocco è una tappa (cucciolo, adolescente, adulto, la prima uscita, l'amore, la proposta).</p>
        <div class="row"><button type="button" class="btn alt" id="growBtn">Fallo crescere</button></div>` : ''}
        <div class="row"><button type="button" class="btn danger" id="resetBtn">Nuovo uovo, da capo</button></div>
      </details>` : ''}${provaHtml()}
      <details><summary>Esci dal nido su questo telefono</summary>
        <p class="muted">Il nido resta com'è e il tuo posto resta tuo. Questo telefono dimentica il codice e l'accesso: per tornare ti servono il codice del nido e la tua chiave di recupero (qui sotto), quindi salvala prima di uscire.</p>
        <button type="button" class="btn danger" id="leaveBtn">Esci</button>
      </details>${recoveryOptionsHtml()}`;
  }
  openSheet(`<div class="tabs">${tabs}</div>${body}`, 'diary');
  const B = $('sheetBody');
  const tabRow = B.querySelector('.tabs'), activeTab = tabRow && tabRow.querySelector('.on');
  if (activeTab) {
    const rowBox = tabRow.getBoundingClientRect(), tabBox = activeTab.getBoundingClientRect();
    if (tabBox.right > rowBox.right) tabRow.scrollLeft += tabBox.right - rowBox.right + 8;
    else if (tabBox.left < rowBox.left) tabRow.scrollLeft -= rowBox.left - tabBox.left + 8;
  }
  if (openDiary.last !== tab) { const P = B.closest('.panel'); if (P) P.scrollTop = 0; }
  openDiary.last = tab;
  bindDiaryExtras(B, main);
  B.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { sfx.tap(); openDiary(b.dataset.tab); }));
  const so = B.querySelector('#optSound');
  const savePrefs = () => { store.set(PKEY, prefs); applyAudio(); };
  const mo = B.querySelector('#optMusic'), vm = B.querySelector('#volMusic'), vs = B.querySelector('#volSound');
  if (so) so.addEventListener('change', () => { prefs.sound = so.checked; vs.disabled = !so.checked; savePrefs(); sfx.happy(); });
  if (mo) mo.addEventListener('change', () => { prefs.music = mo.checked; vm.disabled = !mo.checked; savePrefs(); });
  if (vm) vm.addEventListener('input', () => { prefs.musicVol = +vm.value; savePrefs(); });
  if (vs) { vs.addEventListener('input', () => { prefs.soundVol = +vs.value; savePrefs(); }); vs.addEventListener('change', () => sfx.happy()); }
  bindCode();
  bindRecoveryOptions(B);
  bindProva(B);
  B.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', async () => {
    try { applyServer(await api(`/api/nests/${me.code}/dev`, 'POST', { jumpHours: +b.dataset.jump })); view.roomKey = ''; } catch (e) { say(e.message); }
    openDiary('opzioni');
  }));
  const gb = B.querySelector('#growBtn');
  if (gb) gb.addEventListener('click', async () => {
    gb.disabled = true;
    try { const j = await api(`/api/nests/${me.code}/dev`, 'POST', { grow: true }); applyServer(j); closeSheet(); if (j.say) toast(esc(j.say)); } catch (e) { gb.disabled = false; say(e.message); }
  });
  const rb = B.querySelector('#resetBtn');
  if (rb) rb.addEventListener('click', async () => {
    if (!rb.dataset.sure) { rb.dataset.sure = '1'; rb.textContent = 'Confermi? Tocca di nuovo'; return; }
    try { applyServer(await api(`/api/nests/${me.code}/dev`, 'POST', { reset: true })); } catch (e) { say(e.message); }
    closeSheet();
  });
  const lb = B.querySelector('#leaveBtn');
  if (lb) lb.addEventListener('click', () => {
    if (!lb.dataset.sure) { lb.dataset.sure = '1'; lb.textContent = 'Confermi? Tocca di nuovo'; return; }
    closeSheet(); forget();
  });
}

function openHatchSheet() {
  if (!s || s.phase !== 'egg' || view.naming) return;
  view.naming = true;
  const sp = S.SPECIES[s.egg.species];
  // Prima la bustina da "sbustare" (js/ui/cards.js), una volta per uovo su questo telefono; poi il nome.
  // Se qualcosa va storto, si passa subito al foglio di sempre.
  const packKey = `nido.pack.${me.code}.${s.egg.laidAt || 0}`;
  if (ui.openPack && !store.get(packKey)) {
    try {
      if (ui.openPack(sp.id, () => { store.set(packKey, 1); showHatchSheet(sp); })) return;
    } catch (err) { console.error(err); }
  }
  showHatchSheet(sp);
}
function showHatchSheet(sp) {
  if (!s || s.phase !== 'egg') { view.naming = false; return; } // l'ha già chiamato l'altro
  view.naming = true;
  openSheet(`<svg class="hatchart" viewBox="0 0 120 120" aria-hidden="true">${A.petMarkup(sp.id, 'happy')}</svg>
    <h2>È nato!</h2><p><b>Specie: ${sp.label}.</b> ${R.badge(sp.rarity)} ${sp.blurb}</p>
    <form id="nameForm"><label for="petName"><b>Come lo chiamate?</b></label>
    <input type="text" id="petName" maxlength="18" autocomplete="off" placeholder="${sp.label}">
    <button class="btn" type="submit">Benvenuto a casa</button></form>`, 'hatch', true);
  $('nameForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await act('hatch', { name: $('petName').value });
    closeSheet();
    if (r && r.ok) {
      view.x = 195; view.tx = 195;
      setTimeout(() => { hearts(3); sfx.love(); say(r.say, 3000); }, 300);
      // la specie segreta può uscire al posto di quella dell'uovo: la sua carta, come sorpresa
      if (s && s.pet && s.pet.species !== sp.id && ui.openCard) {
        setTimeout(() => { try { ui.openCard(s.pet.species, { name: s.pet.name, surprise: true }); } catch (err) { console.error(err); } }, 900);
      }
    }
  });
}

// ---------- turni e notifiche ----------
$('needs').addEventListener('click', (e) => {
  if (e.target.closest('#dutyChip')) { sfx.tap(); openDuty(); }
  else if (e.target.closest('#inviteChip')) { sfx.tap(); showInvite(); }
});

function setBadge(n) {
  if (!('setAppBadge' in navigator)) return;
  if (n > 0) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {});
}

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function pushState() {
  if (isIOS() && !isStandalone()) return 'install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  return Notification.permission; // default | granted | denied
}
function keyBytes(k) {
  let b = k.replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  return Uint8Array.from(atob(b), c => c.charCodeAt(0));
}
async function subscribePush() {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const want = keyBytes(vapidKey);
  if (sub && sub.options && sub.options.applicationServerKey) {
    const have = new Uint8Array(sub.options.applicationServerKey);
    if (have.length !== want.length || have.some((x, i) => x !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  await api(`/api/nests/${me.code}/push`, 'POST', { subscription: sub.toJSON() });
}
// A ogni apertura ridà l'abbonamento al server: su iOS a volte scade senza avvisare.
function refreshPush() {
  if (me && vapidKey && pushState() === 'granted') subscribePush().catch(() => {});
}
async function enablePush() {
  const st = pushState();
  if (st === 'install') return 'Prima aggiungi Nido alla schermata Home (Condividi, poi "Aggiungi alla schermata Home") e aprilo da lì.';
  if (st === 'unsupported') return 'Questo browser non riceve notifiche dalle web app.';
  if (st === 'insecure') return 'Le notifiche funzionano solo con l\'indirizzo https, cioè quando Nido è pubblicato online.';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'Permesso negato. Si riattiva da Impostazioni, Notifiche, Nido.';
  try { await subscribePush(); return null; } catch (e) { return `Non sono riuscito ad attivarle: ${e.message}`; }
}

function openDuty(msg) {
  if (!s || !me) return;
  const t = now();
  const ids = Object.keys(s.players);
  const d = D.onDuty(s, t);
  const other = partnerId();
  const sched = (s.duty && s.duty.schedule) || {};
  const opt = (sel) => `<option value="">Nessuno fisso</option>` + ids.map(id => `<option value="${id}" ${sel === id ? 'selected' : ''}>${esc(player(id).name)}</option>`).join('');
  const q = D.quietOf(s, me.pid);
  const hours = (sel) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${sel === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  const escM = D.escalateMin(s);
  const ps = pushState();
  const pushTxt = {
    granted: 'Attive su questo telefono.',
    default: 'Non ancora attive su questo telefono.',
    denied: 'Bloccate. Si riattivano da Impostazioni, Notifiche, Nido.',
    install: 'Per riceverle, aggiungi Nido alla schermata Home e aprilo da lì.',
    insecure: 'Funzionano solo quando Nido è pubblicato online (https).',
    unsupported: 'Questo browser non riceve notifiche dalle web app.',
  }[ps];
  let until = '';
  if (s.duty && s.duty.override && s.duty.override.until > t) until = ` fino alle ${fmtTime(s.duty.override.until)}`;
  openSheet(`<h2>Il testimone</h2>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <p class="dutynow" style="--c:${player(d).color}"><i></i><span>${d === me.pid ? 'Adesso sei di turno <b>tu</b>' : `Adesso è di turno <b>${esc(player(d).name)}</b>`}${until}. Gli avvisi arrivano a chi è di turno.</span></p>
    <div class="row">
      ${d !== me.pid ? '<button type="button" class="btn" id="takeBtn">Ci penso io</button>' : ''}
      ${d === me.pid && other ? `<button type="button" class="btn alt" id="giveBtn">Passa a ${esc(player(other).name)}</button>` : ''}
    </div>
    <h3>Turni fissi</h3>
    <div class="formgrid">
      <label for="schDay">Mattina (6–15)</label><select id="schDay">${opt(sched.day)}</select>
      <label for="schNight">Sera e notte (15–6)</label><select id="schNight">${opt(sched.night)}</select>
    </div>
    <h3>Se chi è di turno non risponde</h3>
    <div class="formgrid"><label for="escMin">Passa all'altro dopo</label>
      <select id="escMin">${[10, 20, 30, 60, 120].map(m => `<option value="${m}" ${m === escM ? 'selected' : ''}>${m < 60 ? m + ' minuti' : m / 60 + (m === 60 ? ' ora' : ' ore')}</option>`).join('')}</select></div>
    <h3>Le tue ore di silenzio</h3>
    <label class="toggle">Niente notifiche di notte <input type="checkbox" id="qOn" ${q.off ? '' : 'checked'}></label>
    <div class="formgrid" id="qHours" ${q.off ? 'hidden' : ''}>
      <label for="qFrom">Dalle</label><select id="qFrom">${hours(q.from)}</select>
      <label for="qTo">Alle</label><select id="qTo">${hours(q.to)}</select>
    </div>
    <p class="muted">Durante il silenzio l'avviso va all'altro. Se dormite tutti e due, aspetta il mattino. Al massimo ${D.MAX_PER_DAY} avvisi al giorno a testa, tranne quando è grave.</p>
    <h3>Notifiche</h3>
    <p>${pushTxt}</p>
    <div class="row">
      ${ps === 'default' || ps === 'install' ? '<button type="button" class="btn" id="pushBtn">Attiva le notifiche</button>' : ''}
      ${ps === 'granted' ? '<button type="button" class="btn alt" id="testBtn">Manda una prova</button>' : ''}
    </div>`, 'duty');
  const B = $('sheetBody');
  const after = (r) => { if (r) { if (r.ok === false) sfx.no(); else sfx.happy(); } openDuty(r && r.ok === false ? r.say : ''); };
  const tb = B.querySelector('#takeBtn'), gb = B.querySelector('#giveBtn');
  if (tb) tb.addEventListener('click', async () => after(await act('duty', {})));
  if (gb) gb.addEventListener('click', async () => after(await act('duty', { give: true })));
  const saveSched = async () => {
    const day = $('schDay').value || null, night = $('schNight').value || null;
    after(await act('schedule', { schedule: day || night ? { day, night } : null }));
  };
  $('schDay').addEventListener('change', saveSched);
  $('schNight').addEventListener('change', saveSched);
  $('escMin').addEventListener('change', async () => after(await act('escalate', { min: +$('escMin').value })));
  const saveQuiet = async () => after(await act('quiet', { off: !$('qOn').checked, from: +$('qFrom').value, to: +$('qTo').value }));
  $('qOn').addEventListener('change', saveQuiet);
  $('qFrom').addEventListener('change', saveQuiet);
  $('qTo').addEventListener('change', saveQuiet);
  const pb = B.querySelector('#pushBtn');
  if (pb) pb.addEventListener('click', async () => {
    const err = await enablePush();
    openDuty(err || '');
    if (!err) { sfx.love(); toast('Notifiche attive su questo telefono'); }
  });
  const tbt = B.querySelector('#testBtn');
  if (tbt) tbt.addEventListener('click', async () => {
    tbt.disabled = true;
    try {
      await subscribePush();
      const j = await api(`/api/nests/${me.code}/test-push`, 'POST', {});
      tbt.textContent = j.sent ? 'Inviata: guarda le notifiche' : 'Non è arrivata al servizio push';
    } catch (e) { tbt.textContent = e.message; }
  });
}

// ---------- tappa 4: i dettagli ----------
const WEATHER_IT = { clear: 'sereno', cloudy: 'nuvoloso', fog: 'nebbia', rain: 'pioggia', snow: 'neve', storm: 'temporale' };

// Feste: anniversario e compleanni.
function party(list) {
  if (!s || !s.pet || s.pet.away) return;
  const sd = list[0];
  say(sd.kind === 'anniversary' ? 'Buon anniversario!' : `Buon compleanno, ${player(sd.pid).name}!`, 3500);
  sfx.hatch();
  const cols = ['#ff4d7a', '#ffc23d', '#3d7bff', '#2fa36b', '#8a5cf6'];
  for (let i = 0; i < 24; i++) setTimeout(() => star(rand(30, 360), rand(60, 300), cols[i % cols.length]), i * 60);
}

// Il sogno della notte, raccontato una volta sola su ogni telefono.
let lastDreamCheck = 0;
function tellDream() {
  const r = performance.now();
  if (r - lastDreamCheck < 1500 || !s || !s.pet || s.pet.asleep || s.pet.away || view.busy) return;
  lastDreamCheck = r;
  const d = s.pet.lastDream;
  if (!d || now() - d.at > 6 * S.HOUR || store.get('nido.dreamSeen') === d.at) return;
  store.set('nido.dreamSeen', d.at);
  setTimeout(() => { say(`Ho sognato ${d.text}!`, 4200); setAnim('happy', 1500); }, 1200);
}

// Commenti sul meteo vero.
function weatherLine() {
  const w = s && S.currentWeather(s, now());
  if (!w) return null;
  const sp = s.pet.species;
  if (w.kind === 'rain' || w.kind === 'storm') {
    if (sp === 'muschio') return 'Piove! Che meraviglia!';
    if (sp === 'brace') return 'Brr, la pioggia no…';
    return w.kind === 'storm' ? 'Che tuoni…' : inYard() ? 'Piove! Mi bagno tutto il pelo!' : 'Senti la pioggia sul vetro?';
  }
  if (w.kind === 'snow') return inYard() ? 'La neve! Faccio un pupazzo?' : 'Nevica! Usciamo?';
  if (w.kind === 'clear' && w.temp >= 28) return 'Che caldo oggi…';
  if (w.temp <= 2) return sp === 'brace' ? 'Venite vicino, vi scaldo io.' : 'Che freddo fuori…';
  return null;
}
// Le manie di qualche specie: l'orologio suona allo scoccare dell'ora, il T-rex fa i passi pesanti.
function speciesLine() {
  const sp = s && s.pet && s.pet.species;
  const hr = S.hourOf(now(), s && s.tz), hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60 + 1e-6); // ora della coppia
  if (sp === 'tic') {
    if (mm < 3) { const h = hh % 12 || 12; return `Din don! ${h === 1 ? 'È l\'una' : `Sono le ${h}`}! ${'Don! '.repeat(Math.min(h, 3)).trim()}`; }
    return Math.random() < 0.3 ? 'Tic tac, tic tac…' : null;
  }
  if (sp === 'dino' && Math.random() < 0.3) return Math.random() < 0.5 ? 'Pum! Pum! Pum! Arriva il tirannosauro!' : 'Grrr! (ma piano, eh)';
  if (sp === 'tartufo' && Math.random() < 0.25) return 'Snif snif… sento odore di biscotti!';
  if (sp === 'pigiamino' && Math.random() < 0.25) return 'Che bello stare nel mio cappuccio…';
  if (sp === 'lillo' && Math.random() < 0.25) return 'Fiuu… un piccolo sbuffo alla menta!';
  if (sp === 'lupetto' && (hh >= 21 || hh < 5) && Math.random() < 0.35) return 'Auuuuuu! (alla luna, eh)';
  if (sp === 'pinna' && Math.random() < 0.25) return Math.random() < 0.5 ? 'Glu glu! Si fa il bagno?' : 'Ho tanti dentini, ma sono tutti per sorridere!';
  if (sp === 'bongo' && Math.random() < 0.3) return Math.random() < 0.5 ? 'Uh uh ah ah! Chi mi lancia una banana?' : 'Posso appendermi alla tenda? Solo un pochino!';
  if (sp === 'zigzag' && Math.random() < 0.25) return Math.random() < 0.5 ? 'Ssss… guardami negli occhi… ora mi fai una coccola.' : 'Mi arrotolo qui, sssolo un momento.';
  if (sp === 'rocco' && Math.random() < 0.25) return Math.random() < 0.5 ? 'Snap snap! Tranquilli, sono dentini da coccole.' : 'Un bagnetto caldo e poi una zuppa: la vita perfetta.';
  if (sp === 'volt' && Math.random() < 0.3) return Math.random() < 0.5 ? 'Bip bop. Sistemi pronti. Coccole: richieste.' : 'Modalità mecha attivata! ✦';
  return null;
}
const _idle = idle;
idle = function (t) { // aggiunge i commenti sul meteo alla vita autonoma
  if (s && s.phase === 'pet' && !s.pet.away && !s.pet.asleep && view.mode === 'idle' && !view.busy && !view.placeMove && performance.now() > view.nextIdle && Math.random() < 0.12) {
    const line = weatherLine() || speciesLine();
    if (line) { say(line, 2400); view.look = { x: 110, y: 150 }; view.lookUntil = performance.now() + 2200; view.nextIdle = performance.now() + rand(4000, 9000); return; }
  }
  _idle(t);
};

// La palla che vola sul telefono dell'altro.
function tossBall(pid) {
  if (view.busy) return;
  const c = S.canPlay(s, now());
  if (!c.ok) { react(c); return; }
  view.busy = true;
  const k = petScale(now());
  const sx = view.x, sy = FLOOR - 90 * k, t0 = performance.now(), dur = reducePetMotion.matches ? 180 : 650;
  const flight = ballFlight();
  view.ball = { x: sx, y: sy, flying: true };
  sfx.tap();
  const fly = () => {
    const q = Math.min(1, (performance.now() - t0) / dur);
    const bx = sx + (440 - sx) * q, by = sy - Math.sin(q * Math.PI) * 160 + (200 - sy) * q;
    view.ball.x = bx; view.ball.y = by;
    flight.place(bx, by, q * 600, q, 1 + .1 * Math.sin(q * Math.PI), 1 + .1 * Math.sin(q * Math.PI));
    if (q < 1) { requestAnimationFrame(fly); return; }
    flight.el.remove();
    view.ball = null;
    act('toss').then(r => {
      view.busy = false;
      if (r && r.ok) { say(`Vola da ${player(pid).name}!`, 2200); setAnim('happy', 1500); hearts(1, player(me.pid).color); }
      else react(r);
    });
  };
  requestAnimationFrame(fly);
}

function catchBall(ev) {
  toastBy(ev.by, 'ti ha lanciato la palla!');
  if (!s || !s.pet || s.pet.away) return;
  // Se è impegnato, il lancio si vede comunque, senza rubare lo stato del gioco in corso.
  const alreadyBusy = view.busy;
  const color = player(ev.by).color;
  const x = alreadyBusy && view.ball ? (view.ball.x < 195 ? 280 : 110) : rand(130, 250);
  const y = FLOOR + 8, t0 = performance.now(), dur = reducePetMotion.matches ? 220 : 800;
  const flight = ballFlight();
  if (!alreadyBusy) {
    view.busy = true;
    view.ball = { x: -30, y: 200, flying: true };
  }
  sfx.pop();
  const fly = () => {
    const q = Math.min(1, (performance.now() - t0) / dur);
    const bx = -30 + (x + 30) * q, by = 200 + (y - 200) * q - Math.sin(q * Math.PI) * 120;
    if (!alreadyBusy && view.ball) { view.ball.x = bx; view.ball.y = by; }
    flight.place(bx, by, q * 500, q, 1 + .1 * Math.sin(q * Math.PI), 1 + .1 * Math.sin(q * Math.PI));
    if (q < 1) { requestAnimationFrame(fly); return; }
    sfx.pop();
    flight.land(x, y, () => {
      if (alreadyBusy) return;
      view.ball = { x, y, flying: false };
      if (s.pet.asleep) { say('Zzz… non se n\'è accorto.', 2000); setTimeout(() => { view.ball = null; view.busy = false; }, 2500); return; }
      walkTo(x, 170, () => {
        view.ball = { x, y, carried: true };
        say(`La palla di ${player(ev.by).name}!`, 2400);
        hearts(2, color); sfx.happy();
        walkTo(rand(150, 230), 110, () => { view.ball = null; view.busy = false; });
      });
    });
  };
  requestAnimationFrame(fly);
}

// Bigliettini in bacheca.
function openNotes(msg) {
  if (!s || !me) return;
  const list = (s.notes || []).slice().reverse();
  const cards = list.map(n => {
    const mine = n.by === me.pid;
    const who = n.by && s.players[n.by] ? s.players[n.by] : { name: '?', color: '#999' };
    const seen = mine ? (n.read ? ' · letto' : ' · non ancora letto') : '';
    return `<div class="notecard ${mine ? 'mine' : ''}" style="--c:${who.color}"><button type="button" class="unpin" data-rm="${n.id}" aria-label="Stacca questo bigliettino">Stacca</button>${esc(n.text)}<small>${mine ? 'Tu' : esc(who.name)}, ${dayLabel(n.at, now()).toLowerCase()} alle ${fmtTime(n.at)}${seen}</small></div>`;
  }).join('');
  const other = partnerId();
  openSheet(`<h2>La bacheca</h2>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <label for="noteIn"><b>${other ? `Un bigliettino per ${esc(player(other).name)}` : 'Un bigliettino'}</b></label>
    <textarea id="noteIn" maxlength="140" placeholder="Ricordati la zuppa, e che ti voglio bene."></textarea>
    <div class="row"><button type="button" class="btn" id="noteBtn">Appendi</button></div>
    ${cards || '<p class="muted">Ancora nessun bigliettino.</p>'}`, 'notes');
  $('noteBtn').addEventListener('click', async () => {
    const text = $('noteIn').value.trim();
    if (!text) return;
    $('noteBtn').disabled = true;
    const r = await act('note', { text });
    if (r && r.ok) { sfx.happy(); toast('Bigliettino appeso in bacheca'); }
    openNotes(r && !r.ok ? r.say : '');
  });
  $('sheetBody').querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await act('removeNote', { id: +b.dataset.rm });
    if (r && r.ok) sfx.pop();
    openNotes(r && !r.ok ? r.say : '');
  }));
  for (const n of s.notes || []) if (n.by !== me.pid && !n.read) act('readNote', { id: n.id }, true);
}

// "domenica 13 dicembre alle 11:20"
function nonnaWhen(ms) {
  const d = new Date(ms);
  return `${d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} alle ${fmtTime(ms)}`;
}
// È tornato dalla nonna (da solo, o ripreso dall'altra persona): il bentornato con le cartoline, una volta per viaggio su ogni
// telefono, appena lo schermo è libero. NKEY = l'ultimo viaggio già visto qui.
const NKEY = 'nido.nonna.v1';
let nonnaAt = 0;
function nonnaBack() {
  const now0 = performance.now();
  if (now0 - nonnaAt < 1000) return;
  nonnaAt = now0;
  const L = s && me && s.lastNonna;
  if (!L || s.phase !== 'pet' || !s.pet || s.pet.away || now() - L.at > 3 * S.DAY) return;
  const key = `${me.code}:${L.from}`;
  if (store.get(NKEY) === key) return;
  if (!$('sheet').hidden || view.mode !== 'idle' || view.capture || view.busy || document.querySelector('.lv-party')) return;
  if (ui.tutorialBusy && ui.tutorialBusy()) return;
  $('away').hidden = true;
  openPostcards();
}
function openPostcards() {
  const L = s.lastNonna;
  if (L && me) store.set(NKEY, `${me.code}:${L.from}`);
  const cards = L && L.cards ? L.cards.map(text => ({ text })) : (s.postcards || []).slice(-4).reverse();
  if (!cards.length) return;
  openSheet(`<h2>${s.pet ? `${esc(s.pet.name)} è tornato!` : 'Le cartoline della nonna'}</h2>
    <p>La nonna saluta tutti e due${L && L.gift ? ` e vi manda ${L.gift} zampette` : ''}. Ecco le cartoline:</p>${cards.map(c => `<div class="notecard" style="--c:#3d7bff;background:#fff;font-style:italic">${esc(c.text)}</div>`).join('')}
    <p class="muted">Le trovate tutte nel Diario, scheda Album.</p>`, 'postcards');
}

function bindDiaryExtras(B, tab) {
  const vb = B.querySelector('#awayBtn');
  if (vb) vb.addEventListener('click', async () => {
    const r = await act('vacation', { days: +$('vDays').value });
    if (r && r.ok) { react(r); closeSheet(); return; }
    // un rifiuto si legge qui sotto (prima il foglio si ridisegnava da capo e sembrava che non succedesse niente)
    const e = $('awayErr');
    if (r && e) { e.textContent = r.say; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); sfx.no(); }
  });
  const bb = B.querySelector('#backBtn');
  if (bb) bb.addEventListener('click', () => { closeSheet(); $('done').click(); });
  const pb = B.querySelector('#placeBtn');
  if (pb) pb.addEventListener('click', async () => {
    pb.disabled = true;
    try {
      const j = await api(`/api/nests/${me.code}/place`, 'POST', { query: $('placeIn').value.trim() });
      applyServer(j); view.roomKey = '';
      openDiary('opzioni');
    } catch (e) {
      $('placeErr').textContent = e.message; $('placeErr').hidden = false; pb.disabled = false;
    }
  });
  // le vostre date (anniversario, compleanni…) ora stanno nel calendario di coppia: js/ui/calendar.js
}

// ---------- benvenuto: creare o raggiungere un nido ----------
function showWelcome(msg) {
  const preset = (new URLSearchParams(location.search).get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const cols = S.COLORS.map((c, i) => `<button type="button" class="sw ${i === (preset ? 1 : 0) ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colore ${i + 1}"></button>`).join('');
  const welcomeArt = `<svg viewBox="0 0 300 150" role="img" aria-label="Due cuccioli nel loro nido">
    <path d="M0 70Q54 53 99 72Q143 49 181 69Q232 48 300 72V127H0Z" fill="#eff3db" opacity=".55"/>
    <path d="M0 104Q75 84 150 102Q222 79 300 101V150H0Z" fill="#d5e8b9"/>
    <path d="M0 125Q92 105 170 128Q245 107 300 122V150H0Z" fill="#a9d48f"/>
    <circle cx="246" cy="30" r="25" fill="#fff2bd" opacity=".48"/><circle cx="246" cy="30" r="18" fill="#ffdf91"/><path d="M230 26q16 -13 32 0" fill="none" stroke="#fff8de" stroke-width="3"/>
    <path d="M25 42q11 -9 24 0q12 -10 23 0" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".8"/>
    <path d="M182 27q9 -7 18 0q9 -8 19 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".75"/>
    <path d="M8 106q12 -8 24 -3M126 103q10 -4 19 0M260 105q15 -7 34 -3" fill="none" stroke="#f2f8d7" stroke-width="2" opacity=".8"/>
    <ellipse cx="77" cy="132" rx="41" ry="6" fill="#75a770" opacity=".2"/><ellipse cx="203" cy="132" rx="39" ry="6" fill="#75a770" opacity=".2"/>
    <g transform="translate(27 41) scale(.83)">${A.petMarkup('briciola', 'happy', { age: 'cucciolo', plain: true })}</g>
    <g transform="translate(155 49) scale(.78)">${A.petMarkup('muschio', 'happy', { age: 'cucciolo', plain: true })}</g>
    <g fill="none" stroke="#5d9c65" stroke-width="1.7" stroke-linecap="round"><path d="M13 128v-10m0 7-4-4m4 2 4-5M285 130v-11m0 6-4-4m4 1 4-4M143 126v-6m0 4-3-3"/></g>
    <g fill="#f8bbc1"><circle cx="13" cy="116" r="3"/><circle cx="285" cy="117" r="3"/><circle cx="143" cy="119" r="2.5"/></g>
    <g fill="#fff9e6"><circle cx="13" cy="116" r="1.2"/><circle cx="285" cy="117" r="1.2"/><circle cx="143" cy="119" r="1"/></g>
    <g fill="#fff8eb"><circle cx="30" cy="132" r="3"/><circle cx="238" cy="131" r="3"/><circle cx="272" cy="120" r="2.5"/></g>
  </svg>`;
  openSheet(`<div class="welcome-hero">${welcomeArt}<span>Un piccolo mondo da crescere insieme</span></div><h2>Benvenuti in Nido</h2>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <p>Un cucciolo da crescere in due, ognuno dal suo telefono.</p>
    <label for="myName"><b>Come ti chiami?</b></label>
    <input type="text" id="myName" maxlength="18" autocomplete="given-name">
    <b>Il tuo colore</b>
    <div class="swatches">${cols}</div>
    <p id="wErr" class="err" hidden></p>
    ${preset ? '' : '<button class="btn wide" id="createBtn" type="button">Crea un nido nuovo</button><div class="or">oppure</div>'}
    <label for="joinCode"><b>${preset ? 'Il codice del vostro nido' : 'Hai già un codice?'}</b></label>
    <input type="text" id="joinCode" maxlength="7" autocapitalize="characters" autocomplete="off" placeholder="ABC123" value="${esc(preset)}">
    <button class="btn ${preset ? '' : 'alt'} wide" id="joinBtn" type="button">Entra nel nido</button>
    <details id="recBox"><summary>Rientra nel mio nido</summary>
      <p class="muted">Telefono nuovo, o hai cancellato i dati di Safari? Scrivi il codice del nido e la tua chiave di recupero (la trovi nel Diario, scheda Opzioni). Riprendi il tuo posto, con il tuo nome e il tuo colore.</p>
      <label for="recCode"><b>Il codice del nido</b></label>
      <input type="text" id="recCode" maxlength="7" autocapitalize="characters" autocomplete="off" placeholder="ABC123" value="${esc(preset)}">
      <label for="recKey"><b>La tua chiave di recupero</b></label>
      <input type="text" id="recKey" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K7PM-2QXD-9RTF">
      <p id="recErr" class="err" hidden></p>
      <button class="btn alt wide" id="recBtn" type="button">Rientra nel nido</button>
    </details>`, 'welcome', true);
  let color = S.COLORS[preset ? 1 : 0];
  const B = $('sheetBody');
  B.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => {
    color = b.dataset.c;
    B.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
  }));
  const err = (m) => { $('wErr').textContent = m; $('wErr').hidden = !m; };
  const name = () => $('myName').value.trim();
  const done = (j, rkey) => {
    me = { code: j.code, pid: j.pid, token: j.token };
    if (j.rkey || rkey) me.rkey = j.rkey || rkey; // la chiave di recupero, per mostrarla in Opzioni
    store.set(CKEY, me);
    applyServer(j);
    openEvents();
    if (location.search) history.replaceState(null, '', location.pathname);
  };
  $('recBtn').addEventListener('click', async () => {
    const rb = $('recBtn'), re = $('recErr');
    const rerr = (m) => { re.textContent = m; re.hidden = !m; };
    const code = $('recCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const key = $('recKey').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) { rerr('Il codice del nido ha 6 caratteri.'); return; }
    if (key.length !== 12) { rerr('La chiave ha 12 caratteri, in tre gruppi da quattro.'); return; }
    rb.disabled = true;
    try {
      const j = await api(`/api/nests/${code}/recover`, 'POST', { key });
      done(j, key.match(/.{4}/g).join('-'));
      refreshPush();
      closeSheet();
      toast(`Di nuovo nel nido: ciao, <b>${esc(player(me.pid).name)}</b>!`, player(me.pid).color);
      sfx.love();
    } catch (e) { rerr(e.message); rb.disabled = false; }
  });
  const cb = $('createBtn');
  if (cb) cb.addEventListener('click', async () => {
    if (!name()) { err('Scrivi il tuo nome.'); return; }
    cb.disabled = true;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      done(await api('/api/nests', 'POST', { name: name(), color, tz }));
      showInvite();
    } catch (e) { err(e.message); cb.disabled = false; }
  });
  $('joinBtn').addEventListener('click', async () => {
    const code = $('joinCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!name()) { err('Scrivi il tuo nome.'); return; }
    if (code.length !== 6) { err('Il codice ha 6 caratteri.'); return; }
    try {
      // con lo stesso rid: se la risposta si perde, il secondo tentativo ritrova il posto già preso (non "nido al completo")
      done(await postOnce(`/api/nests/${code}/join`, { name: name(), color }));
      closeSheet();
      const other = partnerId();
      toast(other ? `Sei nel nido con <b>${esc(player(other).name)}</b>` : 'Sei nel nido');
      sfx.love();
    } catch (e) { err(e.message); }
  });
}

function showInvite() {
  openSheet(`<h2>Il vostro nido è pronto</h2>
    <p>Manda questo codice all'altra persona. Apre Nido, sceglie "Hai già un codice?" e lo scrive. Oppure le mandi direttamente l'invito.</p>
    ${codeBlock()}
    <p class="muted">Intanto puoi iniziare a scaldare l'uovo: si schiude solo quando l'avete scaldato tutti e due.</p>
    <button type="button" class="btn alt wide" id="goBtn">Vai all'uovo</button>`, 'invite');
  bindCode();
  $('goBtn').addEventListener('click', closeSheet);
}

// ---------- ciclo principale ----------
// Batteria (tappa 21). Il ciclo va a 60 fps solo quando qualcosa si muove; con la stanza ferma scende a un
// fotogramma ogni IDLE_MS (5 al secondo): respiro, scintille, effetti dei livelli sono animazioni CSS e vanno
// avanti da sole. Con l'app nascosta (document.hidden) si ferma del tutto e riparte quando torna visibile.
// Piena velocità quando:
//  - c'è un gioco o una modalità (view.capture, view.mode !== 'idle'), si scalda l'uovo, vola la palla;
//  - si muove qualcosa, rilevato da solo: il cucciolo cammina o cambia posa (transform di #petG e #petInner,
//    anche se a cambiarlo è un modulo), cambia lo sguardo, cambia l'SVG di drawItems di un modulo, la nuvoletta
//    si sposta. Dopo l'ultimo movimento si resta veloci per MOTION_HOLD ms;
//  - un modulo lo chiede: frame(ui, t, dt) che ritorna true = "mi serve anche il prossimo fotogramma a
//    piena velocità"; oppure ui.wake(ms) = piena velocità per ms millisecondi (ui.wake() = un fotogramma subito,
//    utile quando un'animazione parte da un setTimeout o da un evento).
// Svegliano il ciclo da soli: tocchi, tasti, risposte e dirette del server, say, setAnim, walkTo, openSheet.
// A bassa velocità dt può arrivare a 100 ms: chi anima qualcosa con dt (o con le posizioni di un fotogramma prima)
// deve ritornare true da frame finché l'animazione dura. Chi ha un suo requestAnimationFrame (carte, cucina)
// non dipende da questo ciclo.
let lastFrame = performance.now(), frameErrAt = 0;
function frame() {
  loop.raf = 0;
  if (document.hidden) return; // in pausa: riparte da visibilitychange
  let modWants = false, changed = false;
  try {
    const r = performance.now();
    // dopo un passo lento, il primo fotogramma veloce non fa fare un salto al cucciolo che parte
    const dt = Math.min(loop.slow ? 34 : 100, r - lastFrame);
    lastFrame = r;
    const t = now();
    if (s) {
      if (s.phase === 'egg' && view.holding && !s.egg.ready) {
        S.warmEgg(s, t, dt, me.pid);
        view.warmAcc += dt;
        if (r - view.warmSentAt > 500) flushWarm();
      } else {
        S.advance(s, t);
      }
    }
    drawRoom(t);
    tellDream(t);
    idle(t);
    drawPet(t, dt);
    if (s) for (const m of UI_MODULES) if (m.frame) { try { if (m.frame(ui, t, dt)) modWants = true; } catch (err) { console.error(err); } }
    changed = drawItems();
    drawHud(t);
    nonnaBack();
    musicScene();
  } catch (err) {
    if (performance.now() - frameErrAt > 5000) { frameErrAt = performance.now(); console.error(err); } // senza riempire la console a 60 al secondo
  }
  // Il prossimo fotogramma si chiede sempre, anche dopo un errore: uno stato strano non deve fermare la stanza.
  let fast = true;
  try { fast = wantsFast(modWants, changed); } catch { /* nel dubbio, veloce */ }
  loop.fast = fast;
  loop.slow = !fast;
  scheduleFrame(fast);
}
function wantsFast(modWants, changed) {
  const r = performance.now(), v = view;
  // cos'è cambiato sullo schermo rispetto al fotogramma prima (posizione e posa del cucciolo, nuvoletta)
  const inner = G.pet.firstElementChild, b = $('bubble');
  const key = (G.pet.getAttribute('transform') || '') + '|' + (inner ? inner.getAttribute('transform') || '' : '')
    + '|' + (b.hidden ? '' : b.style.left + ',' + b.style.top);
  if (key !== loop.key) { loop.key = key; changed = true; }
  if (changed || modWants) loop.lastMotion = r;
  if (r - loop.lastMotion < MOTION_HOLD || r < loop.wakeUntil) return true;
  return !!(v.capture || v.mode !== 'idle' || v.holding || v.scrubbing || v.ball);
}
function scheduleFrame(fast) {
  if (loop.raf || loop.timer || document.hidden) return;
  if (fast) loop.raf = requestAnimationFrame(frame);
  else loop.timer = setTimeout(() => { loop.timer = 0; if (!document.hidden) loop.raf = requestAnimationFrame(frame); }, IDLE_MS);
}
// Un tocco o un tasto: si risponde subito e a piena velocità per un attimo.
document.addEventListener('pointerdown', () => wake(600), { capture: true, passive: true });
document.addEventListener('pointermove', (e) => { if (e.buttons) wake(300); }, { capture: true, passive: true });
document.addEventListener('keydown', () => wake(300), { capture: true, passive: true });

let hiddenAt = 0, swUpdated = false; // swUpdated: una versione nuova del service worker ha preso il comando (in fondo)
// La diretta col server tiene sveglio il nido su Cloudflare (e il tempo da sveglio ha un limite gratuito al giorno):
// si chiude appena l'app viene nascosta o se nessuno la tocca da 4 minuti, e si riapre al primo tocco.
// Nascosta: subito, non dopo un'attesa. Su iPhone il JavaScript di un'app in background si ferma dopo pochi secondi,
// quindi un timer di 15 secondi poteva non scattare mai e la diretta restava aperta (il nido sveglio) per ore.
// Il cucciolo intanto continua a vivere sul telefono; le novità dell'altro arrivano appena si riapre (o con le notifiche).
const LIVE_IDLE_MS = 4 * 60e3;
let lastTouch = Date.now();
function closeEvents() { if (es) { es.close(); es = null; } }
function refreshNow() {
  if (!me) return;
  api(`/api/nests/${me.code}`).then(j => { applyServer(j); setOnline(true); })
    .catch(e => { if (!lostNest(e)) setOnline(false); }); // come connect(): un 404 non è "offline"
}
function wakeEvents() {
  lastTouch = Date.now();
  if (!me || es || document.hidden) return;
  openEvents();
  refreshNow();
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, wakeEvents, { capture: true, passive: true });
setInterval(() => { if (es && !document.hidden && Date.now() - lastTouch > LIVE_IDLE_MS) closeEvents(); }, 30e3);
// Con la diretta chiusa per riposo ma l'app davanti agli occhi: ogni PULSE_MS un controllo leggerissimo (chi c'è adesso
// e se è cambiato qualcosa; solo allora lo stato intero), per al massimo PULSE_FOR dall'ultimo tocco. Il nido su Cloudflare
// si sveglia solo un attimo (una diretta aperta lo terrebbe sveglio, e pagato). Dopo, chi c'è non si sa più: meglio non dirlo.
const PULSE_MS = 90e3, PULSE_FOR = 30 * 60e3;
const samePeople = (a, b) => a.length === b.length && a.every(x => b.includes(x));
setInterval(() => {
  if (!me || es || document.hidden) return;
  if (Date.now() - lastTouch > PULSE_FOR) {
    const mine = presence.filter(id => id === me.pid);
    if (!samePeople(mine, presence)) { presence = mine; syncBallPartner(); view.hudKey = ''; wake(); }
    return;
  }
  const code = me.code;
  api(`/api/nests/${code}/pulse`).then(j => {
    if (!me || me.code !== code || es) return;
    setOnline(true);
    if (Array.isArray(j.presence)) {
      const p = presenceFrom(j.presence);
      if (!samePeople(p, presence)) { presence = p; syncBallPartner(); view.hudKey = ''; wake(); }
    }
    if (typeof j.rev === 'number' && j.rev !== knownRev) refreshNow();
  }).catch(e => { if (!lostNest(e)) setOnline(false); });
}, PULSE_MS);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    closeEvents();
    applyAudio(); // in tasca niente musica
    // in pausa: niente fotogrammi finché l'app non torna visibile
    if (loop.raf) { cancelAnimationFrame(loop.raf); loop.raf = 0; }
    if (loop.timer) { clearTimeout(loop.timer); loop.timer = 0; }
    return;
  }
  // una versione nuova dell'app è pronta (service worker, in fondo): si ricarica PRIMA di aprire la diretta e chiedere lo
  // stato, così la visita (bonus del giorno, "Mentre eri via", "ha aperto Nido" all'altro) la fa la pagina nuova
  if (swUpdated) { swUpdated = false; location.reload(); return; }
  applyAudio();
  lastFrame = performance.now();
  scheduleFrame(true);
  lastTouch = Date.now();
  if (!me) return;
  // Di solito è già chiusa (vedi sopra). Se no: su iPhone, dopo un po' in background, può restare "aperta" ma muta.
  if (!es || es.readyState === 2 || (hiddenAt && Date.now() - hiddenAt > 20e3)) openEvents();
  hiddenAt = 0;
  refreshNow();
});

// ---------- moduli: l'interfaccia che ricevono ----------
function makeUI() {
  return {
    get s() { return s; }, get me() { return me; }, get presence() { return presence; },
    get petAge() { return s && s.pet ? A.ageKey(S.stageOf(s, now())) : 'adulto'; },
    now, act, request: api, archive, archiveNow, archiveCount, say, setAnim, react, hearts, sparkle, star, fxAdd, coinFx, holdCoins, splash, sfx, beep, sfxGain,
    holdMusic: (who, v) => music.hold(who, v),
    toast, toastBy, player, partnerId, svgPoint, screenPoint, petScale, petBase, petBox,
    view, G, walkTo, wake, setHint, setMode, openSheet, closeSheet, esc, A, S, D, HM, R, FLOOR, rand, clampN, store,
    openFood, openNotes, startFeed, callName, greetName: callName,
    get roomKey() { return view.roomKey; }, redrawRoom() { view.roomKey = ''; view.petKey = ''; view.itemsKey = ''; },
    // il posto che si vede adesso: 'casa' o 'yard' (il cortile, js/ui/yard.js)
    get place() { return inYard() ? 'yard' : 'casa'; }, inYard, YD,
    capture(handlers) {
      if (view.capture) releaseCapture(true);
      if (view.mode !== 'idle') setMode('idle');
      view.capture = handlers || {};
      view.mode = 'game';
      setHint(handlers && handlers.hint ? handlers.hint : '');
      view.hudKey = '';
    },
    release() { releaseCapture(false); },
  };
}
const ui = makeUI();
applyAudio();

// Come il cucciolo chiama qualcuno: il nome, o un nomignolo dato da un modulo.
function callName(pid) {
  for (const m of UI_MODULES) if (m.callName) { try { const n = m.callName(ui, pid); if (n) return n; } catch (err) { console.error(err); } }
  return player(pid).name;
}
function awayModule(kind) { return UI_MODULES.find(m => (m.awayKinds || []).includes(kind)) || null; }

function releaseCapture(callEnd) {
  const c = view.capture;
  view.capture = null;
  if (c && callEnd && c.end) { try { c.end(); } catch (err) { console.error(err); } }
  setMode('idle');
}

const BALL_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="#ff5a7a"/><path d="M6 20 A14 14 0 0 0 34 20Z" fill="#fff"/><circle cx="20" cy="20" r="14" fill="none" stroke="#2b1838" stroke-width="2.4"/></svg>';
// I giochi che si fanno solo in casa (nascondigli tra i mobili, lo specchio, la passerella): dal cortile prima si rientra.
const INDOOR_GAMES = new Set(['hide', 'trucco', 'sfilata']);
function openGames() {
  if (!s || s.phase !== 'pet' || s.pet.away) return;
  const yard = inYard();
  const all = [{ id: 'ball', label: 'Palla', desc: yard ? 'Sul prato si corre che è un piacere: lanciala e te la riporta.' : 'Lanciagliela e te la riporta. Se l\'altro è online, arriva sul suo telefono.', icon: BALL_ICON, start: () => setMode('play') }];
  for (const m of UI_MODULES) for (const g of m.games || []) all.push(g);
  // livelli (js/ui/levels.js): un gioco ancora chiuso tra le prossime cose in arrivo si vede con il lucchetto, gli altri chiusi no
  const games = all.map(g => ({ g, lk: ui.gameLock ? ui.gameLock(g.id) : null })).filter(x => !x.lk || x.lk.soon);
  const note = (g) => (yard && INDOOR_GAMES.has(g.id) ? ' (in casa)' : '');
  const lockTxt = (lk) => (lk.levelOk ? lk.need : `In arrivo al livello ${lk.level} del nido`);
  openSheet(`<h2>A cosa giochiamo?</h2><div class="games">${games.map(({ g, lk }, i) => (lk
    ? `<button type="button" class="game lv-game" data-g="${i}">${g.icon || ''}<b>${esc(g.label)}</b><small>${esc(lockTxt(lk))}</small></button>`
    : `<button type="button" class="game" data-g="${i}">${g.icon || ''}<b>${esc(g.label)}${note(g)}</b><small>${esc(g.desc || '')}</small></button>`)).join('')}</div>`, 'games');
  $('sheetBody').querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => {
    const { g, lk } = games[+b.dataset.g];
    if (lk) { sfx.tap(); if (ui.lockSheet) ui.lockSheet(lk.id); return; }
    closeSheet();
    if (s.pet.asleep && g.id !== 'tricks') { say('Zzz… sta dormendo.'); return; }
    const go = () => { try { g.start(ui); } catch (err) { console.error(err); } };
    if (inYard() && INDOOR_GAMES.has(g.id) && ui.yardGo) { ui.yardGo('casa', go); return; } // prima si rientra
    go();
  }));
}

for (const m of UI_MODULES) if (m.install) { try { m.install(ui); } catch (err) { console.error(err); } }

// avvio
scheduleFrame(true);
if (me) connect(); else showWelcome();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // Una versione nuova (sw.js) si scarica intera in background e poi prende il comando: questa pagina continua con la sua,
  // e al prossimo ritorno nell'app (da sfondo) si ricarica una volta, dalla copia nuova. Il primo service worker non conta.
  // Il ricaricamento è in cima all'ascoltatore di visibilitychange qui sopra. Il primo service worker della prima apertura
  // non conta; ogni versione dopo sì, anche nella stessa sessione (su iPhone l'app resta in memoria per giorni).
  let hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) swUpdated = true; hadSW = true; });
}

// accesso per le prove, solo sul PC
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__nido = { get s() { return s; }, get me() { return me; }, S, view, act, flushWarm, ui, loop, applyServer };
