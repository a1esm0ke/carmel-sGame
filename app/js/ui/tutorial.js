// Il mini tutorial iniziale (tappa 28): pochi passi gentili, una luce morbida sui pulsanti veri e "Salta" sempre lì.
// L'uovo da scaldare insieme (se è ancora un uovo), Cibo / Bagno / Gioca / Nanna, il Diario, il nido che cresce e apre cose
// nuove con i livelli, il gioco in due da due telefoni; poi "Buon divertimento!". Si rivede da Diario › Opzioni.
//
// CHI LO VEDE (una volta per telefono e per nido; il ricordo è di questo telefono: localStorage, chiave nido.tutorial.<codice>)
//  - parte da solo su un telefono nuovo per il nido (il nido è stato creato o raggiunto da qui) e per un giocatore nuovo
//    (entrato da meno di NEW_PLAYER_MS): chi crea il nido e anche chi entra dopo;
//  - tutti gli altri NON lo subiscono: i telefoni che giocavano già prima di questa versione, o chi rientra con la chiave
//    di recupero dopo giorni di gioco, vedono una volta sola la carta piccola "Vuoi un giro veloce?", che si chiude con un tocco.
// CON GLI ALTRI AVVISI: mentre c'è il tutorial (o la carta, o il tutorial sta per partire) non arrivano le Novità
// (js/ui/guide.js) né le feste degli sblocchi (js/ui/levels.js): tutti e due chiedono ui.tutorialBusy(). Il tutorial vale
// come la Novità di questa apertura; le prime Novità che ha già spiegato (cibo, bagno, gioca e, se l'ha indicato, il
// livello) si segnano come viste (azione guide.seen), una per una, solo quelle dei passi davvero mostrati.
// BATTERIA: chiuso non ha cicli suoi (solo un controllo leggero nel ciclo della stanza finché non ha deciso, poi niente);
// aperto segue il bersaglio dentro lo stesso ciclo (frame), che a riposo va a 5 fotogrammi al secondo.
// Con "riduci movimento": niente transizioni, niente bagliore che pulsa.
import * as LV from '../features/levels.js';
import * as G from '../features/guide.js';

const DAY = 24 * 3600e3;
export const NEW_PLAYER_MS = 3 * DAY;  // "giocatore nuovo": entrato nel nido da meno di così
export const GUIDE_PAUSE = 10 * 60e3;  // dopo il tutorial (o la carta) le Novità aspettano un po' (è la guida di questa apertura)
export const AFTER_PAUSE = 2500;       // e le feste degli sblocchi un attimo, per non saltare fuori appena si chiude
export const OFFER_MS = 25000;         // la carta "Vuoi un giro veloce?" se ne va da sola
export const recKey = (code) => `nido.tutorial.${code}`;

// ---------- logica pura (anche nei test) ----------
// Il ricordo di questo telefono per un nido: null (mai visto), { fresh } (nido creato o raggiunto da qui: il tutorial
// aspetta lo schermo libero, anche dopo una chiusura), { done, how } (visto, saltato, o carta già offerta: non torna da solo).
export function readRec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (Number.isFinite(raw.done)) return { done: raw.done, how: typeof raw.how === 'string' ? raw.how.slice(0, 12) : '' };
  if (Number.isFinite(raw.fresh)) return { fresh: raw.fresh };
  return null;
}

// Cosa fare su questo telefono: 'full' (il tutorial parte da solo), 'offer' (una volta la carta "Vuoi un giro veloce?"),
// null (niente: qui è già stato visto o offerto). fresh = il nido è stato creato o raggiunto da questo telefono in questa
// apertura; joinedAt = quando il giocatore è entrato nel nido (dallo stato del server); now = l'ora del server.
export function modeFor({ rec, fresh, joinedAt, now }) {
  const r = readRec(rec);
  if (r && r.done) return null;
  const age = now - joinedAt;
  if ((fresh || (r && r.fresh)) && Number.isFinite(joinedAt) && age < NEW_PLAYER_MS && age > -DAY) return 'full';
  return 'offer';
}

// I passi, adattati al nido di adesso. env (dall'interfaccia): { badge: il distintivo del livello si vede,
// invite: c'è il pulsante "invita" in alto, auto: è partito da solo (primo giro) }.
// target = dove va la luce: 'egg' | 'pet' | 'care' | 'diary' | 'badge' | 'people' | 'invite', oppure null (carta al centro).
// guide = le carte Novità (js/features/guide.js) che quel passo spiega già.
export function stepsFor(s, pid, env = {}) {
  const out = [];
  if (!s || !s.players || !s.players[pid]) return out;
  const pet = s.phase === 'pet' && s.pet ? s.pet : null;
  const home = !!(pet && !pet.away);
  const two = Object.keys(s.players).length >= 2;
  const name = pet && typeof pet.name === 'string' ? pet.name.trim() : '';
  if (s.phase === 'egg' && s.egg) {
    out.push({ id: 'uovo', target: 'egg', title: 'Il vostro uovo', text: 'Tienilo premuto per scaldarlo: si schiude quando l\'avete scaldato tutti e due.' });
  } else if (home) {
    out.push({ id: 'lui', target: 'pet', title: name ? `Ecco ${name}!` : 'Ecco il vostro cucciolo!',
      text: pet.asleep ? 'Lo crescete insieme. Ora dorme: più tardi toccalo per una coccola.' : 'Lo crescete insieme. Toccalo per fargli una coccola.' });
  }
  out.push({ id: 'cure', target: 'care', title: 'Le cure di ogni giorno', guide: ['feed', 'bath', 'play'],
    text: pet ? 'Cibo, Bagno, Gioca e Nanna. In alto vedete di cosa ha bisogno.' : 'Quando nasce: Cibo, Bagno, Gioca e Nanna. In alto vedrete di cosa ha bisogno.' });
  out.push({ id: 'diario', target: 'diary', title: 'Il Diario', text: 'Come sta, cosa è successo, le collezioni e le Opzioni: è tutto qui.' });
  const badge = !!(env.badge && pet);
  const lv = LV.active(s);
  out.push({ id: 'livelli', target: badge ? 'badge' : null, title: 'Il nido cresce', guide: badge ? ['livello'] : [],
    text: lv
      ? (badge ? 'Ogni cura dà esperienza e, livello dopo livello, si aprono cose nuove. Toccando qui vedete cosa arriva.' : 'Ogni cura dà esperienza: livello dopo livello si aprono cose nuove, una alla volta.')
      : (badge ? 'Ogni cura dà esperienza: qui vedete il suo livello.' : 'Ogni cura dà esperienza: livello dopo livello, lui cresce con voi.') });
  if (two) out.push({ id: 'insieme', target: 'people', title: 'Si gioca in due', text: 'Ognuno dal suo telefono: qui vedete chi c\'è adesso. Le cose fatte insieme valgono di più.' });
  else if (env.invite) out.push({ id: 'insieme', target: 'invite', title: 'Si gioca in due', text: 'Ognuno dal suo telefono. Per invitare l\'altra persona tocca qui: c\'è il codice del nido.' });
  else out.push({ id: 'insieme', target: 'people', title: 'Si gioca in due', text: 'Ognuno dal suo telefono. Il codice per invitare l\'altra persona è nel Diario, in Opzioni.' });
  out.push({ id: 'fine', target: null, last: true, title: 'Buon divertimento!', text: 'Il resto lo scoprite insieme, un po\' alla volta.',
    sub: 'Questo giro è sempre nel Diario, in Opzioni.', go: env.auto ? 'Iniziamo!' : 'Fatto' });
  return out;
}

// Le carte Novità già spiegate dai passi mostrati (reached = gli id dei passi visti).
export function guideIdsFor(steps, reached) {
  const has = (id) => (reached instanceof Set ? reached.has(id) : Array.isArray(reached) && reached.includes(id));
  const out = new Set();
  for (const x of steps || []) if (has(x.id)) for (const id of x.guide || []) out.add(id);
  return [...out].filter(G.validId);
}

// Gli altri avvisi devono aspettare? who = 'guide' per le Novità, altrimenti (feste degli sblocchi…) solo il tutorial vero.
// x = { open, offer, pending: 'full' | 'offer' | null, ranAt }, r = performance.now().
export function busyFor(x, who, r) {
  if (!x) return false;
  if (x.open || x.offer || x.pending === 'full') return true;
  if (who === 'guide' && x.pending === 'offer') return true;
  if (x.ranAt) {
    const d = r - x.ranAt;
    if (d >= 0 && d < (who === 'guide' ? GUIDE_PAUSE : AFTER_PAUSE)) return true;
  }
  return false;
}

// ---------- interfaccia ----------
const CSS = `
.tu-ov { position: fixed; inset: 0; z-index: 9; touch-action: none; -webkit-user-select: none; user-select: none; }
.tu-ov.tu-out { opacity: 0; transition: opacity .25s ease-out; }
.tu-hole { position: fixed; left: 50%; top: 50%; width: 0; height: 0; border-radius: 26px; pointer-events: none;
  box-shadow: 0 0 0 200vmax rgba(43,24,56,.6), inset 0 0 14px 4px rgba(43,24,56,.32);
  transition: left .42s cubic-bezier(.3,1.15,.5,1), top .42s cubic-bezier(.3,1.15,.5,1), width .42s cubic-bezier(.3,1.15,.5,1),
    height .42s cubic-bezier(.3,1.15,.5,1), border-radius .42s ease, box-shadow .42s ease; }
.tu-ov.tu-calm .tu-hole { box-shadow: 0 0 0 200vmax rgba(43,24,56,.4), inset 0 0 0 0 rgba(43,24,56,0); }
.tu-hole.tu-lit::after { content: ''; position: absolute; inset: -3px; border-radius: inherit; pointer-events: none;
  box-shadow: 0 0 0 3px rgba(255,255,255,.92), 0 0 20px 6px rgba(255,214,228,.6); animation: tuGlow 1.6s ease-in-out infinite alternate; }
@keyframes tuGlow { from { opacity: .45; } to { opacity: 1; } }
.tu-card { position: fixed; left: 12px; top: 40%; width: 360px; z-index: 1; background: #fff; color: #2b1838; border-radius: 22px;
  padding: 12px 14px 14px; box-shadow: 0 8px 0 rgba(43,24,56,.18); transition: top .38s cubic-bezier(.3,1.15,.5,1), left .38s ease;
  animation: tuIn .32s ease-out; }
.tu-card::after { content: ''; position: absolute; left: calc(var(--ax, 50%) - 9px); width: 18px; height: 18px; background: #fff;
  border-radius: 4px; transform: rotate(45deg); display: none; }
.tu-card:focus { outline: none; }
.tu-card.tu-up::after { display: block; top: -7px; }
.tu-card.tu-down::after { display: block; bottom: -7px; }
.tu-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 36px; }
.tu-tag { display: inline-flex; align-items: center; gap: 8px; }
.tu-label { background: #ffc23d; color: #2b1838; border-radius: 99px; padding: 1px 9px; font: 800 12px Nunito, sans-serif; letter-spacing: .03em; text-transform: uppercase; white-space: nowrap; }
.tu-dots { display: inline-flex; gap: 4px; align-items: center; }
.tu-dots i { display: block; width: 7px; height: 7px; border-radius: 99px; background: #f3dbe5; transition: width .3s, background .3s; }
.tu-dots i.tu-past { background: #ffc0cf; }
.tu-dots i.tu-now { width: 18px; background: #ff8fa8; }
.tu-skip { border: 0; border-radius: 99px; background: #ffe1e8; color: #2b1838; font: 800 14px Nunito, sans-serif; min-height: 36px; padding: 0 14px; flex: none; }
.tu-body b { display: block; font: 600 21px/1.15 Fredoka, Nunito, sans-serif; margin: 8px 0 4px; }
.tu-body p { margin: 0 0 12px; font-size: 15.5px; line-height: 1.38; }
.tu-body .tu-sub { color: #6b5674; font-size: 14px; font-weight: 700; margin-top: -6px; }
.tu-body.tu-swap { animation: tuSwap .28s ease-out; }
.tu-btns { display: flex; gap: 8px; }
.tu-btns .btn { min-height: 46px; flex: 1; }
.tu-btns .tu-back { flex: 0 0 46px; padding: 0; font-size: 22px; line-height: 1; }
.tu-card .btn:focus-visible, .tu-skip:focus-visible, .tu-offer button:focus-visible { outline: 3px solid #3d7bff; outline-offset: 2px; }
.tu-card.tu-nudge { animation: tuNudge .42s ease-in-out; }
@keyframes tuIn { from { opacity: 0; transform: translateY(10px) scale(.96); } }
@keyframes tuSwap { from { opacity: 0; transform: translateX(10px); } }
@keyframes tuNudge { 20% { transform: translateX(-6px); } 45% { transform: translateX(5px); } 70% { transform: translateX(-3px); } }
body.tu-care #bar button[disabled] { opacity: 1; }
/* mentre c'è il tutorial, una Novità o una festa già sullo schermo aspettano nascoste (e tornano dopo) */
body.tu-on #stage > .gd-card, body.tu-on #stage > .lv-party { visibility: hidden; }
.tu-offer { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 5; background: #fff; border-radius: 20px; padding: 12px 14px;
  box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 2px solid #ffe1e8; animation: tuIn .35s ease-out; }
.tu-offer b { display: block; font: 600 19px/1.15 Fredoka, Nunito, sans-serif; margin: 2px 40px 2px 0; }
.tu-offer p { margin: 0 0 10px; font-size: 15px; line-height: 1.35; }
.tu-offer .tu-btns .btn { min-height: 42px; font-size: 15px; }
.tu-offer .tu-x { position: absolute; top: 8px; right: 8px; width: 36px; height: 36px; border: 0; border-radius: 50%; background: #fff6f8;
  font-size: 20px; line-height: 1; color: #6b5674; }
@media (prefers-reduced-motion: reduce) {
  .tu-ov.tu-out, .tu-hole, .tu-card, .tu-dots i { transition: none !important; }
  .tu-card, .tu-body.tu-swap, .tu-card.tu-nudge, .tu-offer, .tu-hole.tu-lit::after { animation: none !important; }
}
`;

// I riquadri che non vanno coperti: il tutorial (e la carta) aspettano che se ne vadano.
const BUSY = '.cd-ov, .cl-ov, .cl-pop, .cal-note, .gd-card, .lf-card, .sr-pop, .sr-fly, .lv-party, .ins-ov, .ins-pop, .duo-unwrap, .gym-invite, .tug-invite, .bj-ov, .bj-pop, .bu-ov, .bu-pop';
const st = {
  ui: null, bootCode: null, bootAt: 0, code: null, rec: null, idle: false, checkAt: 0, stateAt: 0, sheetAt: -1e9,
  pending: null, pendingSince: 0, offer: null, offerTimer: 0, ranAt: 0,
  open: false, openCode: null, auto: false, steps: [], i: 0, reached: new Set(), el: null, hole: null, card: null,
  lastKey: '', followAt: 0, safe: null,
};
const $ = (id) => document.getElementById(id);
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const seenOnScreen = (sel) => { for (const el of document.querySelectorAll(sel)) if (!el.hidden && el.getClientRects().length) return true; return false; };
const visibleEl = (sel) => { const el = document.querySelector(sel); return el && !el.hidden && el.getClientRects().length ? el : null; };

// ---------- decidere se e quando ----------
function check(ui, r) {
  const s = ui.s, me = ui.me;
  if (!s || !me || !s.players || !s.players[me.pid]) { st.stateAt = 0; return; }
  if (!st.stateAt) st.stateAt = r;
  if (st.code !== me.code) { // un altro nido (uscito e rientrato in un altro): si ricomincia
    st.code = me.code;
    st.rec = readRec(ui.store.get(recKey(me.code)));
    st.idle = false; st.pending = null;
  }
  if (st.idle) return;
  const fresh = me.code !== st.bootCode;
  // il segno resta: se l'app si chiude prima che il tutorial parta, alla prossima apertura parte lo stesso
  if (fresh && !st.rec) { st.rec = { fresh: Date.now() }; ui.store.set(recKey(me.code), st.rec); }
  const mode = modeFor({ rec: st.rec, fresh, joinedAt: s.players[me.pid].joinedAt, now: ui.now() });
  if (!mode) { st.idle = true; st.pending = null; return; }
  if (st.pending !== mode) { st.pending = mode; st.pendingSince = r; }
  if (!free(ui, mode, r)) return;
  if (mode === 'full') start(ui, { auto: true }); else showOffer(ui);
}
function free(ui, mode, r) {
  if (document.hidden) return false;
  const sheet = $('sheet');
  if (sheet && !sheet.hidden) { st.sheetAt = r; return false; }
  const v = ui.view;
  if (!v || v.mode !== 'idle' || v.capture || v.busy || v.holding || v.naming) return false;
  const away = $('away');
  if (away && !away.hidden) return false;
  // si lascia disegnare la stanza e chiudere il foglio di benvenuto; la carta aspetta i saluti dell'apertura
  if (r - st.bootAt < (mode === 'full' ? 1200 : 4500) || r - st.stateAt < 900 || r - st.sheetAt < 1100) return false;
  if (seenOnScreen(BUSY)) return false;
  if (mode === 'offer' && ui.partyPending && ui.partyPending()) return false; // la festa di uno sblocco viene prima
  // "Sei nel nido con…" si legge prima, ma senza aspettare all'infinito
  const toast = $('toast');
  if (toast && !toast.hidden && r - st.pendingSince < 6000) return false;
  return true;
}

// ---------- il tutorial ----------
function start(ui, { auto = false } = {}) {
  if (st.open || !ui.s || !ui.me) return;
  hideOffer();
  const steps = stepsFor(ui.s, ui.me.pid, envOf(auto));
  if (!steps.length) return;
  st.open = true; st.openCode = ui.me.code; st.auto = auto; st.steps = steps; st.reached = new Set();
  st.pending = null; st.idle = true; st.safe = null;
  const el = document.createElement('div');
  el.className = 'tu-ov';
  el.innerHTML = `<div class="tu-hole"></div>
    <div class="tu-card" role="dialog" aria-modal="true" aria-labelledby="tuTitle" aria-describedby="tuText" tabindex="-1">
      <div class="tu-top"><span class="tu-tag"><span class="tu-label">Giro veloce</span><span class="tu-dots" aria-hidden="true"></span></span>
        <button type="button" class="tu-skip" data-tu="skip">Salta</button></div>
      <div class="tu-body" aria-live="polite"><b id="tuTitle"></b><p id="tuText"></p><p class="tu-sub" hidden></p></div>
      <div class="tu-btns"><button type="button" class="btn alt tu-back" data-tu="back" aria-label="Indietro" hidden>‹</button>
        <button type="button" class="btn tu-next" data-tu="next">Avanti</button></div>
    </div>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tu]');
    if (!b) { if (!e.target.closest('.tu-card')) nudge(); return; } // un tocco fuori: la carta fa "ehi, sono qui"
    ui.sfx.tap();
    const what = b.dataset.tu;
    if (what === 'skip') close(ui, 'skip');
    else if (what === 'back') go(ui, st.i - 1);
    else if (st.i >= st.steps.length - 1) close(ui, 'end');
    else go(ui, st.i + 1);
  });
  document.body.appendChild(el);
  document.body.classList.add('tu-on');
  st.el = el; st.hole = el.querySelector('.tu-hole'); st.card = el.querySelector('.tu-card');
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  go(ui, 0);
  ui.sfx.pop && ui.sfx.pop();
  ui.wake(500);
}
// Quello che si vede adesso: il distintivo del livello, il pulsante "invita".
const envOf = (auto) => ({ badge: !!visibleEl('#stage > .lf-badge'), invite: !!visibleEl('#inviteChip'), auto });
function go(ui, i) {
  if (!st.open) return;
  st.i = Math.max(0, Math.min(st.steps.length - 1, i));
  // lo stesso passo, rifatto con lo stato di adesso (l'uovo si è schiuso, è arrivato l'altro, il distintivo ora c'è)
  const now = ui.s && ui.me ? stepsFor(ui.s, ui.me.pid, envOf(st.auto)).find(y => y.id === st.steps[st.i].id) : null;
  if (now) st.steps[st.i] = now;
  const x = st.steps[st.i], c = st.card;
  st.reached.add(x.id);
  c.querySelector('.tu-dots').innerHTML = st.steps.map((_, k) => `<i class="${k === st.i ? 'tu-now' : k < st.i ? 'tu-past' : ''}"></i>`).join('');
  const body = c.querySelector('.tu-body');
  body.querySelector('b').textContent = x.title;
  body.querySelector('#tuText').textContent = x.text;
  const sub = body.querySelector('.tu-sub');
  sub.hidden = !x.sub; sub.textContent = x.sub || '';
  body.classList.remove('tu-swap'); void body.offsetWidth; body.classList.add('tu-swap');
  // l'ultima carta è il saluto: niente da saltare
  c.querySelector('.tu-skip').hidden = !!x.last;
  c.querySelector('.tu-back').hidden = st.i === 0;
  const nx = c.querySelector('.tu-next');
  nx.textContent = x.last ? (x.go || 'Fatto') : 'Avanti';
  document.body.classList.toggle('tu-care', x.target === 'care'); // i pulsanti spenti (uovo, fuori casa) si vedono bene
  st.el.classList.toggle('tu-calm', !x.target);
  st.lastKey = '';
  follow(ui, true);
  // il fuoco sulla carta (non sul pulsante): niente anello blu sul telefono, e da tastiera Invio, frecce ed Esc funzionano
  try { c.focus({ preventScroll: true }); } catch { /* vecchi browser */ }
}
function onKey(e) {
  if (!st.open || !st.ui) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(st.ui, 'skip'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (st.i >= st.steps.length - 1) close(st.ui, 'end'); else go(st.ui, st.i + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(st.ui, st.i - 1); }
  else if ((e.key === 'Enter' || e.key === ' ') && !(e.target && e.target.closest && e.target.closest('button'))) {
    e.preventDefault(); e.stopPropagation();
    if (st.i >= st.steps.length - 1) close(st.ui, 'end'); else go(st.ui, st.i + 1);
  }
}
function onResize() { st.safe = null; st.lastKey = ''; if (st.open && st.ui) follow(st.ui, true); }
function nudge() {
  const c = st.card;
  if (!c || reduced()) return;
  c.classList.remove('tu-nudge'); void c.offsetWidth; c.classList.add('tu-nudge');
}
// Via il tutorial. how: 'end' (finito), 'skip' (saltato), 'gone' (il nido non c'è più su questo telefono).
function close(ui, how) {
  if (!st.open) return;
  st.open = false;
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', onResize);
  document.body.classList.remove('tu-care', 'tu-on');
  const el = st.el;
  st.el = st.hole = st.card = null;
  if (el) { if (reduced()) el.remove(); else { el.classList.add('tu-out'); setTimeout(() => el.remove(), 260); } }
  st.ranAt = performance.now();
  if (how === 'gone') return;
  const s = ui.s, me = ui.me;
  if (!s || !me) return;
  // questo telefono l'ha visto: da solo non riparte più (si rivede da Diario › Opzioni)
  st.rec = { done: Date.now(), how };
  ui.store.set(recKey(me.code), st.rec);
  st.idle = true; st.pending = null;
  // le Novità che il tutorial ha già spiegato non arrivano più: solo quelle dei passi mostrati, e vale come carta (pausa GAP)
  const ids = guideIdsFor(st.steps, st.reached).filter(id => !G.hasSeen(s, me.pid, id));
  if (ids.length) ui.act('guide.seen', { ids, card: true }, true);
  if (how === 'skip') { ui.toast('Il giro veloce è sempre nel Diario, in Opzioni.'); return; }
  const p = s.phase === 'pet' && s.pet;
  if (p && !p.away && !p.asleep) { ui.setAnim('happy', 1600); ui.hearts(2); ui.sfx.love(); }
  else if (s.phase === 'egg') { for (let k = 0; k < 4; k++) setTimeout(() => ui.sparkle(195 + (k - 1.5) * 34, ui.FLOOR - 40 - (k % 2) * 46), k * 130); ui.sfx.happy(); }
  ui.wake(800);
}

// ---------- la luce e la carta ----------
// Il bersaglio in coordinate della finestra: { x, y, w, h, r } (r = raggio degli angoli, 'oval' per un ovale), o null.
function sceneRect(ui, x0, y0, x1, y1, r) {
  const stage = $('stage');
  if (!stage) return null;
  const a = ui.screenPoint(x0, y0), b = ui.screenPoint(x1, y1), box = stage.getBoundingClientRect();
  return { x: box.left + Math.min(a.x, b.x), y: box.top + Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), r };
}
function boxOf(sels, pad, r) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const sel of sels) {
    const el = visibleEl(sel);
    if (!el) continue;
    const b = el.getBoundingClientRect();
    x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom);
  }
  if (!(x1 > x0 && y1 > y0)) return null;
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad, r };
}
function targetRect(ui, target) {
  const s = ui.s;
  switch (target) {
    case 'egg': return s && s.phase === 'egg' ? sceneRect(ui, 120, 338, 270, 494, 'oval') : null; // l'uovo: 195, ~421 nella scena
    case 'pet': {
      if (!s || !s.pet || s.pet.away) return null;
      const b = ui.petBox(ui.now()), p = 18;
      return sceneRect(ui, b.x0 - p, b.y0 - p, b.x1 + p, b.y1 + p * 0.5, 'oval');
    }
    case 'care': return boxOf(['#bar [data-act="food"]', '#bar [data-act="bath"]', '#bar [data-act="play"]', '#lightBtn'], 3, 20);
    case 'diary': return boxOf(['#bar [data-act="diary"]'], 3, 18);
    case 'badge': return boxOf(['#stage > .lf-badge'], 6, 20);
    case 'people': return boxOf(['#people'], 6, 999);
    case 'invite': return boxOf(['#inviteChip'], 5, 999) || boxOf(['#people'], 6, 999);
    default: return null;
  }
}
function safeArea() {
  if (st.safe) return st.safe;
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(p);
  const cs = getComputedStyle(p);
  st.safe = { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  p.remove();
  return st.safe;
}
// Segue il bersaglio (il cucciolo cammina, la finestra cambia misura). Dal ciclo della stanza, al massimo ~8 volte al secondo.
function follow(ui, force) {
  if (!st.open) return;
  if (!ui.s || !ui.me || ui.me.code !== st.openCode) { close(ui, 'gone'); return; }
  const r = performance.now();
  // fermo mentre gli si parla: niente passeggiate o chiacchiere a caso (vita autonoma in js/app.js)
  if (ui.view) ui.view.nextIdle = Math.max(ui.view.nextIdle || 0, r + 3000);
  if (!force && r - st.followAt < 120) return;
  st.followAt = r;
  const x = st.steps[st.i];
  let rect = null;
  try { rect = targetRect(ui, x.target); } catch { rect = null; }
  const vw = innerWidth, vh = innerHeight;
  if (rect) { // dentro lo schermo
    const x0 = Math.max(4, rect.x), y0 = Math.max(4, rect.y), x1 = Math.min(vw - 4, rect.x + rect.w), y1 = Math.min(vh - 4, rect.y + rect.h);
    rect = x1 - x0 > 8 && y1 - y0 > 8 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: rect.r } : null;
  }
  const key = `${st.i}|${vw}x${vh}|${rect ? [rect.x, rect.y, rect.w, rect.h].map(Math.round).join(',') : '-'}`;
  if (key === st.lastKey) return;
  st.lastKey = key;
  placeHole(rect);
  placeCard(rect);
}
function placeHole(rect) {
  const h = st.hole;
  if (!h) return;
  if (!rect) {
    const app = ($('app') || document.body).getBoundingClientRect();
    Object.assign(h.style, { left: `${Math.round(app.left + app.width / 2)}px`, top: `${Math.round(innerHeight / 2)}px`, width: '0px', height: '0px', borderRadius: '26px' });
    h.classList.remove('tu-lit');
    return;
  }
  Object.assign(h.style, { left: `${Math.round(rect.x)}px`, top: `${Math.round(rect.y)}px`, width: `${Math.round(rect.w)}px`, height: `${Math.round(rect.h)}px`,
    borderRadius: rect.r === 'oval' ? '50%' : `${Math.min(rect.r, Math.round(Math.min(rect.w, rect.h) / 2))}px` });
  h.classList.add('tu-lit');
}
function placeCard(rect) {
  const c = st.card;
  if (!c) return;
  const app = ($('app') || document.body).getBoundingClientRect();
  const vw = innerWidth, vh = innerHeight, m = 12, gap = 16, safe = safeArea();
  const W = Math.max(220, Math.min(app.width - 2 * m, vw - 2 * m, 400));
  const left = Math.max(m, Math.round(app.left + (app.width - W) / 2));
  c.style.width = `${W}px`;
  c.style.left = `${left}px`;
  const ch = c.offsetHeight;
  const minTop = safe.t + m, maxTop = vh - safe.b - m - ch;
  let top, dir = '';
  if (!rect) top = (vh - ch) / 2;
  else {
    const below = rect.y + rect.h + gap, above = rect.y - gap - ch;
    const fitsBelow = below <= maxTop, fitsAbove = above >= minTop;
    const preferBelow = rect.y + rect.h / 2 < vh / 2;
    if (preferBelow ? fitsBelow || !fitsAbove : !fitsAbove && fitsBelow) { top = below; dir = 'up'; } else { top = above; dir = 'down'; }
  }
  top = Math.round(Math.max(minTop, Math.min(maxTop, top)));
  // la freccina solo se la carta sta davvero accanto alla luce (non sopra)
  if (rect && top < rect.y + rect.h && top + ch > rect.y) dir = '';
  const first = !c.dataset.placed; // la prima volta compare lì, senza scivolare dal centro
  if (first) { c.dataset.placed = '1'; c.style.transition = 'none'; }
  c.style.top = `${top}px`;
  if (first) { void c.offsetHeight; c.style.transition = ''; }
  c.classList.toggle('tu-up', dir === 'up');
  c.classList.toggle('tu-down', dir === 'down');
  if (rect) c.style.setProperty('--ax', `${Math.round(Math.max(26, Math.min(W - 26, rect.x + rect.w / 2 - left)))}px`);
}

// ---------- la carta "Vuoi un giro veloce?" (nidi che giocavano già: una volta sola, mai forzato) ----------
function showOffer(ui) {
  const stage = $('stage');
  if (!stage || !ui.me) return;
  st.pending = null; st.idle = true;
  st.rec = { done: Date.now(), how: 'offer' }; // offerta una volta, qualunque sia la risposta
  ui.store.set(recKey(ui.me.code), st.rec);
  const el = document.createElement('div');
  el.className = 'tu-offer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Vuoi un giro veloce?');
  el.innerHTML = `<b>Vuoi un giro veloce?</b><p>Un minuto per ripassare le basi di Nido, un passo alla volta.</p>
    <div class="tu-btns"><button type="button" class="btn alt" data-tu-offer="no">No, grazie</button><button type="button" class="btn" data-tu-offer="yes">Sì, dai</button></div>
    <button type="button" class="tu-x" data-tu-offer="x" aria-label="Chiudi">×</button>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation()); // non è un tocco sulla stanza
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tu-offer]');
    if (!b) return;
    ui.sfx.tap();
    hideOffer();
    if (b.dataset.tuOffer === 'yes') start(ui);
    else if (b.dataset.tuOffer === 'no') ui.toast('Va bene! Se ti va, è nel Diario, in Opzioni.');
  });
  stage.appendChild(el);
  st.offer = el;
  st.ranAt = performance.now(); // vale come la carta di questa apertura
  st.offerTimer = setTimeout(hideOffer, OFFER_MS);
  ui.sfx.pop && ui.sfx.pop();
  ui.wake(400);
}
function hideOffer() {
  clearTimeout(st.offerTimer);
  st.offerTimer = 0;
  if (st.offer) { st.offer.remove(); st.offer = null; }
}

export default {
  id: 'tutorial',
  games: [],
  install(ui) {
    st.ui = ui;
    st.bootAt = performance.now();
    st.bootCode = ui.me ? ui.me.code : null; // un nido già su questo telefono all'avvio = non è la prima volta qui
    const style = document.createElement('style');
    style.id = 'tutorial-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.tutorialBusy = (who) => busyFor({ open: st.open, offer: !!st.offer, pending: st.pending, ranAt: st.ranAt }, who, performance.now());
    ui.openTutorial = () => { ui.closeSheet(); start(ui); };
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-tu-replay]');
      if (!b) return;
      ui.sfx.tap();
      ui.closeSheet();
      start(ui);
    });
  },
  frame(ui) {
    if (st.open) { follow(ui, false); return false; }
    if (st.idle && ui.me && st.code === ui.me.code) return false; // già deciso per questo nido: niente da fare
    const r = performance.now();
    if (r < st.checkAt) return false;
    st.checkAt = r + 600;
    try { check(ui, r); } catch (err) { console.error(err); }
    return false;
  },
  diaryOptions() {
    return `<h3>Il tutorial</h3><p class="muted">Le basi di Nido in pochi passi: le cure, il Diario, i livelli e il gioco in due.</p>
      <div class="row"><button type="button" class="btn alt" data-tu-replay>Rivedi il tutorial</button></div>`;
  },
};
