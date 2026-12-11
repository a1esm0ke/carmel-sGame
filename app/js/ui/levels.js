// Modulo "levels": l'interfaccia degli sblocchi (tappa 27). Regole in js/features/levels.js, contratto in js/features/levels.md.
// - I lucchetti morbidi: le prossime LV.SOON funzioni chiuse si vedono "in arrivo" (Liv. N), le altre chiuse restano nascoste,
//   così all'inizio lo schermo non è pieno di lucchetti. Qui: i pulsanti della stanza (colonna di destra, porticina del cortile)
//   e Casa in basso. Altrove, con ui.lockOf / ui.isSoon: menu Gioca e tessere del Diario (js/app.js), mete della passeggiata
//   (js/ui/walk.js), reparti del negozio (js/ui/shop.js), "Tutte le funzioni" e Novità (js/ui/guide.js), i fornelli nel foglio
//   Cibo (js/ui/cook.js), e i punti d'ingresso dei moduli (ui.lockGate).
// - Il foglio del lucchetto: cosa si apre, a che livello del nido, cosa manca, la barra dell'esperienza.
// - La festa di sblocco ("Livello 5! Si apre il cortile") con il disegno e "Andiamo!": una volta per telefono, su tutti e due.
// - La strada degli sblocchi nella scheda Crescita (js/ui/life.js usa roadHtml).
// Ganci per gli altri moduli: ui.lockOf(id) → null | lucchetto; ui.isSoon(id); ui.lockGate(id) → true se è chiusa (e mostra
// il foglio); ui.lockSheet(id); ui.gameLock(idDelGioco); ui.openUnlocked(id); ui.levelsRoad() (apre la strada).
import * as LV from '../features/levels.js';
import * as LF from '../features/life.js';
import * as G from '../features/guide.js';
import { UI_MODULES } from './index.js';
import { placeSvg } from './walk.js';

const INK = '#2b1838';
const K = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const st = { ui: null, last: 0, bootAt: 0, ack: null, party: null, partyTimer: null };
const $ = (id) => document.getElementById(id);
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

// ---------- quale funzione sta dietro a un gioco, una tessera, un reparto ----------
export const GAME_LOCK = { walk: 'parco', bubbles: 'bolle', hide: 'nascondino', xylo: 'xilofono', tug: 'corda', tricks: 'trucchi', gym: 'palestra', trucco: 'trucco', sfilata: 'sfilate', insieme: 'insieme', blackjack: 'blackjack', burraco: 'burraco' };
// le chiavi di ui.guideOpen (js/ui/guide.js, openFeature)
export const OPEN_LOCK = { ...GAME_LOCK, cook: 'cucina', tesori: 'parco', duo: 'domanda', carte: 'carte', storia: 'storia', orto: 'orto', erbario: 'orto', home: 'casa', photos: 'foto', cortile: 'cortile' };
// le tessere delle Collezioni nel Diario (js/app.js)
export const TILE_LOCK = { tesori: 'parco', ricette: 'cucina', foto: 'foto', trucchi: 'trucchi', palestra: 'palestra', trucco: 'trucco', casa: 'casa', carte: 'carte', storia: 'storia', cortile: 'cortile', insieme: 'insieme', erbario: 'orto' };
// i reparti del negozio (js/ui/shop.js)
export const SHOP_LOCK = { vetrina: 'vetrina', casa: 'casa', cortile: 'cortile', regali: 'domanda', orto: 'orto', palestra: 'palestra', trucco: 'trucco' };

// ---------- i disegni ----------
const OWN = {
  cucina: `<path d="M8 17h24v9a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7z" fill="#ff8fa8" ${K}/><path d="M5 17h30" ${K} stroke-width="2.6"/><path d="M15 12q-2-3 0-6M20 12q-2-3 0-6M25 12q-2-3 0-6" fill="none" stroke="#b9a6c6" stroke-width="2" stroke-linecap="round"/><ellipse cx="15.5" cy="22" rx="3" ry="1.4" fill="#fff" opacity=".6"/>`,
  domanda: `<path d="M8 7h24a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H19l-7 6v-6H8a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z" fill="#ffe1e8" ${K}/><path d="M20 24c-6-4-6.5-9-3-9.6 1.6-.3 2.6.8 3 1.8.4-1 1.4-2.1 3-1.8 3.5.6 3 5.6-3 9.6z" fill="#e23d78"/>`,
  carte: `<rect x="6" y="9" width="17" height="24" rx="3" fill="#b9a2ff" ${K} transform="rotate(-10 14 21)"/><rect x="16" y="7" width="17" height="24" rx="3" fill="#fff6f8" ${K} transform="rotate(8 25 19)"/><path d="M25 13l1.8 3.7 4 .5-3 2.7.8 4-3.6-2-3.6 2 .8-4-3-2.7 4-.5z" fill="#ffc23d" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`,
  storia: `<path d="M5 10l9-3 12 3 9-3v23l-9 3-12-3-9 3z" fill="#fff3d6" ${K}/><path d="M14 7v23M26 10v23" stroke="${INK}" stroke-width="1.4" opacity=".4"/><path d="M9 25q5-1 7-6t8-5" fill="none" stroke="#e23d78" stroke-width="2" stroke-dasharray="2.5 2.5" stroke-linecap="round"/><path d="M27 11l4 4M31 11l-4 4" stroke="#e23d78" stroke-width="2.4" stroke-linecap="round"/>`,
  orto: `<path d="M11 22h18l-2.5 12h-13z" fill="#e0795a" ${K}/><path d="M9.5 19h21v4h-21z" fill="#c95f43" ${K}/><path d="M20 19v-6" ${K}/><path d="M20 14c-1-5-6-6-8-5 0 4 4 6 8 5z" fill="#7fcf6a" ${K}/><path d="M20 12c1-5 6-6 8-5 0 4-4 6-8 5z" fill="#5fae4a" ${K}/>`,
  casa: `<path d="M6 19L20 7l14 12" fill="none" ${K} stroke-width="2.6"/><path d="M10 17v15a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V17" fill="#e8f6ee" ${K}/><path d="M20 30c-5.5-3.6-6-8-2.7-8.5 1.3-.2 2.2.6 2.7 1.4.5-.8 1.4-1.6 2.7-1.4 3.3.5 2.8 4.9-2.7 8.5z" fill="#ff8fa8"/>`,
  foto: `<rect x="5" y="12" width="30" height="21" rx="5" fill="${INK}"/><rect x="14" y="8" width="12" height="6" rx="2" fill="${INK}"/><circle cx="20" cy="22.5" r="7" fill="#fff"/><circle cx="20" cy="22.5" r="4" fill="#8fd0ff"/><circle cx="30" cy="16" r="1.6" fill="#ffc23d"/>`,
  cortile: `<path d="M3 33q17-5 34 0v4H3z" fill="#9bd38a"/><path d="M9 34V9M31 34V9M7 9h26" fill="none" ${K} stroke-width="2.6"/><path d="M15 9v15M25 9v15" stroke="${INK}" stroke-width="1.6"/><rect x="12.5" y="23" width="15" height="4" rx="2" fill="#ffc23d" ${K}/>`,
  vetrina: `<rect x="5" y="9" width="30" height="24" rx="4" fill="#fff0c2" ${K}/><path d="M5 15h30" ${K}/><path d="M20 18l2.2 4.5 5 .7-3.6 3.4.9 4.9-4.5-2.4-4.5 2.4.9-4.9-3.6-3.4 5-.7z" fill="#ffc23d" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="9" cy="12" r="1.2" fill="${INK}"/><circle cx="13" cy="12" r="1.2" fill="${INK}"/>`,
};
const PLACES = new Set(['parco', 'panetteria', 'lago', 'mercato', 'collina']);
const GAME_OF = Object.fromEntries(Object.entries(GAME_LOCK).filter(([g]) => g !== 'walk').map(([g, id]) => [id, g]));
const LOCK = '<svg class="lv-lk" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="2" fill="currentColor"/><path d="M3.5 6V4.5a2.5 2.5 0 0 1 5 0V6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const CHECK = '<svg class="lv-lk" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5l2.6 2.6L10 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function gameById(id) {
  for (const m of UI_MODULES) for (const g of m.games || []) if (g.id === id) return g;
  return null;
}
export function iconOf(id) {
  if (OWN[id]) return `<svg viewBox="0 0 40 40" aria-hidden="true">${OWN[id]}</svg>`;
  if (PLACES.has(id)) { try { return placeSvg(id); } catch { /* sotto, il disegno di riserva */ } }
  const g = GAME_OF[id] && gameById(GAME_OF[id]);
  if (g && g.icon) return g.icon;
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="#f3e8ff" ${K}/><path d="M20 12l2.4 5 5.4.6-4 3.7 1.1 5.4-4.9-2.8-4.9 2.8 1.1-5.4-4-3.7 5.4-.6z" fill="#ffc23d" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}

const CSS = `
.lv-hide { display: none !important; }
#stage > .lv-soon { background: #f6eff8 !important; }
#stage > .lv-soon > svg { filter: grayscale(1); opacity: .5; }
#stage > .lv-soon > :not(svg):not(.lv-badge) { display: none !important; }
#bar .lv-soon > svg { opacity: .45; }
#bar .lv-soon { position: relative; }
.lv-badge { position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 2px;
  background: #8a5cf6; color: #fff; font: 800 10px/1 Nunito, sans-serif; padding: 3px 6px 3px 5px; border-radius: 99px; white-space: nowrap;
  box-shadow: 0 2px 0 rgba(43,24,56,.16); pointer-events: none; }
#bar .lv-badge { bottom: auto; top: 1px; left: 50%; transform: translateX(1px); padding: 2px 5px 2px 4px; font-size: 9.5px; }
.lv-lk, #stage > button .lv-badge svg.lv-lk, #bar button .lv-badge svg.lv-lk, .game small svg.lv-lk { width: 9px !important; height: 10px !important; flex: none; margin: 0; }
.game.lv-game { opacity: 1; background: #f8f3fa; }
.game.lv-game > svg { filter: grayscale(1); opacity: .45; }
.game.lv-game small { color: #6b4fb8; font-weight: 800; display: inline-flex; align-items: center; gap: 4px; }
.lv-head { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: center; margin: 0 40px 6px 0; }
.lv-head .lv-ic { width: 64px; height: 64px; border-radius: 20px; background: #f6eff8; display: grid; place-items: center; }
.lv-head .lv-ic svg { width: 48px; height: 48px; }
.lv-head h2 { margin: 0 0 2px !important; }
.lv-head p { margin: 0; color: #6b5674; font-size: 14.5px; line-height: 1.3; }
.lv-big { font: 600 18px/1.25 Fredoka, Nunito, sans-serif; margin: 12px 0 6px; display: flex; gap: 8px; align-items: center; }
.lv-big svg.lv-lk { width: 15px !important; height: 17px !important; color: #8a5cf6; }
.lv-miss { background: #fff3d6; border-radius: 14px; padding: 8px 12px; font-weight: 800; margin: 8px 0; }
.lv-tip { color: #6b5674; font-size: 13.5px; line-height: 1.35; }
.lv-party { position: absolute; left: 14px; right: 14px; top: 50%; z-index: 6; transform: translateY(-50%); background: #fff; border-radius: 26px;
  padding: 14px 16px 16px; text-align: center; box-shadow: 0 10px 0 rgba(43,24,56,.16), 0 0 0 4px #f1e3f7; animation: lvIn .45s cubic-bezier(.2,1.4,.4,1); overflow: hidden; }
@keyframes lvIn { from { transform: translateY(-50%) scale(.6); opacity: 0; } }
.lv-party .lv-pic { position: relative; width: 120px; height: 120px; margin: 4px auto 6px; display: grid; place-items: center; }
.lv-party .lv-pic::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, #fff3c4 0 45%, #ffe1ef 46% 70%, transparent 71%); }
.lv-party .lv-pic > svg:not(.lv-ray) { position: relative; width: 78px; height: 78px; animation: lvBob 1.6s ease-in-out infinite alternate; }
@keyframes lvBob { to { transform: translateY(-5px) rotate(-3deg); } }
.lv-party .lv-pic > svg.lv-ray { position: absolute; left: -18px; top: -18px; width: 156px; height: 156px; animation: lvSpin 14s linear infinite; }
@keyframes lvSpin { to { transform: rotate(360deg); } }
.lv-party .lv-cf { position: absolute; top: -12px; width: 7px; height: 11px; border-radius: 2px; animation: lvFall 2.8s linear infinite; }
@keyframes lvFall { to { transform: translateY(360px) rotate(320deg); } }
.lv-party .lv-tag { display: inline-block; background: #8a5cf6; color: #fff; border-radius: 99px; padding: 3px 12px; font: 800 12.5px Nunito, sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.lv-party b { display: block; font: 600 23px/1.15 Fredoka, Nunito, sans-serif; margin: 8px 0 4px; }
.lv-party p { margin: 0 0 6px; font-size: 15px; line-height: 1.35; }
.lv-party .lv-also { color: #6b5674; font-weight: 800; font-size: 13.5px; }
.lv-party .lv-btns { display: flex; gap: 8px; margin-top: 12px; }
.lv-party .lv-btns .btn { flex: 1; min-height: 46px; }
.lv-road { list-style: none; padding: 0; margin: 8px 0 0; display: grid; gap: 8px; }
.lv-road > li { display: grid; grid-template-columns: 46px 1fr; gap: 10px; align-items: start; }
.lv-road .lv-n { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; font: 600 17px/1 Fredoka, Nunito, sans-serif;
  background: #f1e3f7; color: #9a8aa6; }
.lv-road .lv-n > span { display: flex; flex-direction: column; align-items: center; gap: 1px; }
.lv-road .lv-n small { display: block; font: 800 8.5px/1 Nunito, sans-serif; text-transform: uppercase; letter-spacing: .04em; }
.lv-road li.lv-done .lv-n { background: #8a5cf6; color: #fff; }
.lv-road li.lv-next .lv-n { background: #fff; color: #8a5cf6; box-shadow: inset 0 0 0 3px #8a5cf6; }
.lv-road .lv-items { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 6px; }
.lv-chip { display: inline-flex; flex-wrap: wrap; text-align: left; align-items: center; gap: 2px 5px; border-radius: 16px; padding: 5px 10px; font-weight: 800; font-size: 13px; background: #f7f1fa; color: #9a8aa6; border: 0; font-family: inherit; }
.lv-chip svg:not(.lv-lk) { width: 18px; height: 18px; }
.lv-road li.lv-done .lv-chip, .lv-chip.on { background: #efe6ff; color: #5b3aa8; }
.lv-road li.lv-next .lv-chip:not(.on) { background: #fff3d6; color: #8a5a00; }
.lv-chip em { font-style: normal; font-weight: 700; opacity: .8; flex-basis: 100%; font-size: 12px; padding-left: 14px; }
.lv-base { color: #6b5674; font-size: 13.5px; font-weight: 700; padding-top: 4px; line-height: 1.35; }
@media (prefers-reduced-motion: reduce) {
  .lv-party, .lv-party .lv-pic svg, .lv-party .lv-ray, .lv-party .lv-cf { animation: none !important; }
  .lv-party .lv-cf { display: none; }
}
`;

// ---------- aperto, chiuso, in arrivo ----------
const lockOf = (ui, id) => (ui.s && LV.UNLOCK[id] ? LV.lockOf(ui.s, id) : null);
const soonSet = (ui) => (ui.s && LV.active(ui.s) ? LV.soonIds(ui.s) : new Set());
const isSoon = (ui, id) => soonSet(ui).has(id);
const petName = (ui) => (ui.s && ui.s.pet && ui.s.pet.name) || 'il cucciolo';

// Le parole della barra: "Livello del nido: 4 (Gnocco: livello 2)".
function nestLine(ui) {
  const s = ui.s, lv = LV.nestLevel(s), p = s.pet;
  const plv = p ? LF.levelOf(p.xp) : null;
  return `Livello del nido: <b>${lv}</b>${plv !== null && plv !== lv ? ` <span class="muted">(${ui.esc(petName(ui))}: livello ${plv})</span>` : ''}`;
}

// ---------- il foglio del lucchetto ----------
export function lockSheet(ui, id) {
  const s = ui.s, e = LV.UNLOCK[id];
  if (!s || !e) return;
  const lk = lockOf(ui, id);
  if (!lk) { openUnlocked(ui, id); return; }
  const esc = ui.esc;
  const pr = LV.progressTo(s, e.level);
  const verb = e.pl ? 'si aprono' : 'si apre';
  const big = lk.levelOk
    ? `${LOCK}<span>Ci siete quasi!</span>`
    : `${LOCK}<span>${esc(cap(e.the))} ${verb} al livello ${e.level} del nido</span>`;
  const bar = lk.levelOk ? '' : `<div class="lf-bar"><span style="width:${(pr.k * 100).toFixed(0)}%"></span></div>
    <p class="lf-note">${nestLine(ui)}. Ancora ${pr.left} ${pr.left === 1 ? 'punto' : 'punti'} di esperienza.</p>`;
  const miss = lk.missing.length ? `<p class="lv-miss">Manca: ${esc(lk.missing.join(' e '))}</p>` : '';
  const desc = (e.needs || []).map(n => n.desc).join(' e ');
  ui.openSheet(`<div class="lv-head"><div class="lv-ic">${iconOf(id)}</div><div><h2>${esc(e.title)}</h2><p>${esc(e.hint)}</p></div></div>
    <p class="lv-big">${big}</p>${bar}${desc && !lk.levelOk ? `<p class="lv-tip">E poi: ${verb} ${esc(desc)}.</p>` : ''}${miss}
    <p class="lv-tip">Ogni cura, gioco o passeggiata dà esperienza al nido: se lo fate tutti e due nello stesso giorno, vale di più. Il livello del nido non torna mai indietro, nemmeno con un cucciolo nuovo.</p>
    <div class="row" style="margin-top:12px"><button type="button" class="btn alt" data-lv-road="1">La strada del nido</button><button type="button" class="btn" data-lv-ok="1">Va bene</button></div>`, 'lv-lock');
  const B = $('sheetBody');
  B.querySelector('[data-lv-ok]').addEventListener('click', () => { ui.sfx.tap(); ui.closeSheet(); });
  B.querySelector('[data-lv-road]').addEventListener('click', () => { ui.sfx.tap(); openRoad(ui); });
}
// Apre la scheda Crescita alla strada degli sblocchi.
function openRoad(ui) {
  if (!ui.openLife) return;
  ui.openLife();
  const el = document.getElementById('lvRoad');
  if (el) el.scrollIntoView({ block: 'start' });
}

// ---------- aprire una funzione appena sbloccata ("Andiamo!") ----------
const WALKS = new Set(['parco', 'panetteria', 'lago', 'mercato', 'collina']);
const GO = { cucina: 'cook', domanda: 'duo', carte: 'carte', bolle: 'bubbles', nascondino: 'hide', storia: 'storia', orto: 'orto', casa: 'home', cortile: 'cortile',
  insieme: 'insieme', xilofono: 'xylo', corda: 'tug', palestra: 'gym', trucchi: 'tricks', trucco: 'trucco', sfilate: 'sfilata',
  blackjack: 'blackjack', burraco: 'burraco' };
export function openUnlocked(ui, id) {
  if (!ui.s) return;
  if (WALKS.has(id)) { if (ui.openWalk) ui.openWalk(id); else if (ui.guideOpen) ui.guideOpen('walk'); return; }
  if (id === 'vetrina') { if (ui.openShop) ui.openShop('vetrina'); return; }
  if (id === 'foto') { ui.closeSheet(); const c = document.querySelector('#stage > .ph-cam'); if (c && !c.hidden) c.click(); return; }
  if (GO[id] && ui.guideOpen) ui.guideOpen(GO[id]);
}

// ---------- i pulsanti della stanza ----------
// sel: il pulsante; id: la funzione (può dipendere da dove si è); bar: Casa in basso (si vede sempre, con il lucchetto).
const ROOM = [
  { sel: '#stage > .ph-cam', id: () => 'foto' },
  { sel: '#stage > .duo-btn', id: () => 'domanda' },
  { sel: '#stage > .cl-btn', id: () => 'carte' },
  { sel: '#stage > .sr-btn', id: () => 'storia' },
  { sel: '#stage > .yd-btn', id: (ui) => (ui.inYard && ui.inYard() ? null : 'cortile') }, // in cortile è "Torna in casa"
  { sel: '#homeBtn', id: (ui) => (ui.inYard && ui.inYard() ? 'cortile' : 'casa'), bar: true },
];
// La colonna di destra, dall'alto: i pulsanti visibili uno sotto l'altro (senza buchi per quelli nascosti).
const COLUMN = ['.ph-cam', '.wd-btn', '.duo-btn', '.ev-btn', '.rf-btn', '.cl-btn', '.sr-btn', '.yd-btn'];
function setLock(el, mode, id, lk) {
  const was = el.dataset.lv || '';
  const want = mode ? `${mode}:${id}:${lk ? lk.short : ''}` : '';
  if (was === want) return;
  el.dataset.lv = want;
  el.classList.toggle('lv-soon', mode === 'soon');
  el.classList.toggle('lv-hide', mode === 'hide');
  if (mode) el.dataset.lvId = id; else delete el.dataset.lvId;
  let b = el.querySelector(':scope > .lv-badge');
  if (mode === 'soon') {
    if (!b) { b = document.createElement('i'); b.className = 'lv-badge'; el.appendChild(b); }
    b.innerHTML = `${LOCK}${lk.levelOk ? 'Quasi' : `Liv. ${lk.level}`}`;
    el.title = `In arrivo: ${lk.say}`;
  } else {
    if (b) b.remove();
    if (el.title && el.title.startsWith('In arrivo')) el.removeAttribute('title');
  }
}
function applyLocks(ui) {
  const s = ui.s, on = !!(s && LV.active(s) && s.phase === 'pet');
  const soon = on ? LV.soonIds(s) : new Set();
  for (const r of ROOM) {
    const el = document.querySelector(r.sel);
    if (!el) continue;
    const id = on ? r.id(ui) : null;
    const lk = id ? lockOf(ui, id) : null;
    setLock(el, lk ? (r.bar || soon.has(id) ? 'soon' : 'hide') : '', id, lk);
  }
  const stage = $('stage');
  if (!stage) return;
  // Di solito un pulsante ogni 54 px; sugli schermi bassi (iPhone SE, 667 px) con tutti gli otto pulsanti la colonna si
  // stringe, così l'ultimo non finisce sotto la barra in basso (al minimo 48 px, cioè 4 px tra un tondo e l'altro).
  const vis = COLUMN.map(sel => stage.querySelector(`:scope > ${sel}`)).filter(el => el && !el.hidden && el.offsetParent !== null);
  const room = stage.clientHeight - 64 - 8 - 44;
  const step = vis.length > 1 && room > 0 ? Math.max(48, Math.min(54, Math.floor(room / (vis.length - 1)))) : 54;
  let top = 64;
  for (const el of vis) {
    const want = `${top}px`;
    if (el.style.top !== want) el.style.top = want;
    top += step;
  }
}

// ---------- la festa di sblocco ----------
// La scritta in alto: "Ce l'avete fatta!" se l'ha aperta una cosa propedeutica (le tre passeggiate per il lago, la mano a
// blackjack per il burraco…) e non il livello, cioè il livello c'era già: è più basso di quello del nido, oppure le funzioni
// SENZA cose propedeutiche dello stesso livello erano già aperte prima. Altrimenti "Livello N del nido". (Prima contavano anche
// le altre con cose propedeutiche: il lago aperto con il burraco ancora chiuso diceva "Livello 5 del nido".)
export function partyTag(s, main) {
  const lv = LV.nestLevel(s);
  const o = (s && s.levels && s.levels.open) || {}, at = (id) => +o[id] || 0;
  const same = LV.UNLOCKS.filter(e => e.level === main.level && e.id !== main.id && e.level > 1 && !e.needs);
  const byNeeds = !!main.needs && (main.level < lv || (same.length > 0 && same.every(e => at(e.id) && at(e.id) < at(main.id))));
  return byNeeds ? 'Ce l\'avete fatta!' : `Livello ${lv} del nido`;
}
function freeForParty(ui) {
  const v = ui.view, sh = $('sheet');
  if (document.hidden || (sh && !sh.hidden)) return false;
  if (!v || v.capture || v.busy || (v.mode && v.mode !== 'idle')) return false;
  if (performance.now() - st.bootAt < 3500) return false;
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // prima il mini tutorial (js/ui/tutorial.js), poi la festa
  const away = $('away');
  if (away && !away.hidden) return false;
  return !document.querySelector('.cd-ov, .cl-ov, .cl-pop, .cal-note, .gd-card, .lf-card, .sr-pop, .sr-fly, .lv-party, .bj-ov:not([hidden]), .bu-ov:not([hidden]), .bj-pop, .bu-pop');
}
// Quello che questo telefono ha già festeggiato: { base, ids } (base = da quando guardare; ids = già visti).
function ackOf(ui) {
  const s = ui.s, key = `nido.levels.seen.${ui.me.code}`, since = +s.levels.since || 0;
  if (st.ack && st.ack.key === key && st.ack.since === since) return st.ack;
  let saved = ui.store.get(key);
  if (saved && saved.since !== undefined && saved.since !== since) saved = null; // il nido è ripartito da capo
  const me = s.players && s.players[ui.me.pid];
  // un telefono senza memoria (nuovo, reinstallato, o chi entra dopo): si festeggia solo quello degli ultimi giorni
  const base = saved && Number.isFinite(saved.base) ? saved.base : Math.max(since, (me && me.joinedAt) || 0, ui.now() - 3 * ui.S.DAY);
  st.ack = { key, since, base, ids: saved && Array.isArray(saved.ids) ? saved.ids.filter(x => typeof x === 'string') : [] };
  if (!saved) ui.store.set(key, { since, base: st.ack.base, ids: st.ack.ids });
  return st.ack;
}
function checkParty(ui) {
  const s = ui.s;
  st.pending = false;
  if (st.party || !s || !ui.me || !LV.active(s) || s.phase !== 'pet' || !s.pet || !s.players || !s.players[ui.me.pid]) return;
  const a = ackOf(ui), since = +s.levels.since || 0;
  const fresh = LV.openList(s).filter(x => x.at > since && x.at > a.base && !a.ids.includes(x.id));
  st.pending = fresh.length > 0; // gli altri avvisi (carte nuove, storia, Novità) aspettano la festa
  if (!fresh.length || !freeForParty(ui)) return;
  st.pending = false;
  a.ids = [...new Set([...a.ids, ...fresh.map(x => x.id)])];
  ui.store.set(a.key, { since: a.since, base: a.base, ids: a.ids });
  showParty(ui, fresh.map(x => LV.UNLOCK[x.id]));
}
function hideParty() {
  clearTimeout(st.partyTimer);
  if (st.party) { st.party.remove(); st.party = null; }
}
function showParty(ui, list) {
  const s = ui.s, esc = ui.esc, stage = $('stage');
  if (!stage || !list.length) return;
  list.sort((x, y) => y.level - x.level || x.i - y.i);
  const main = list[0], others = list.slice(1); // prima quelle del livello più alto
  const tag = partyTag(s, main);
  const title = `${main.pl ? 'Si aprono' : 'Si apre'} ${main.the}!`;
  const conf = Array.from({ length: 14 }, (_, i) => `<i class="lv-cf" style="left:${(i * 7.3 + 3) % 100}%;background:${['#ff8fb0', '#ffc23d', '#8a5cf6', '#7fd16a', '#5fb8ff'][i % 5]};animation-delay:${(i % 7) * 0.4}s"></i>`).join('');
  const rays = `<svg class="lv-ray" viewBox="-80 -80 160 160" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<path d="M0 0 L-8 -80 L8 -80Z" fill="#ffc23d" opacity=".16" transform="rotate(${i * 30})"/>`).join('')}</svg>`;
  const el = document.createElement('div');
  el.className = 'lv-party';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `${tag}. ${title}`);
  el.innerHTML = `${conf}<div class="lv-pic">${rays}${iconOf(main.id)}</div><span class="lv-tag">${esc(tag)}</span><b>${esc(title)}</b><p>${esc(main.hint)}</p>
    ${others.length ? `<p class="lv-also">E anche: ${others.slice(0, 3).map(e => esc(e.title)).join(' · ')}${others.length > 3 ? ` e altre ${others.length - 3} cose` : ''}</p>` : ''}
    <div class="lv-btns"><button type="button" class="btn alt" data-lv-party="later">Dopo</button><button type="button" class="btn" data-lv-party="go">Andiamo!</button></div>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lv-party]');
    if (!b) return;
    ui.sfx.tap();
    hideParty();
    if (b.dataset.lvParty !== 'go') return;
    // la carta Novità di questa funzione non serve più: l'avete appena aperta
    const g = guideIdOf(main.id);
    if (g && ui.me) ui.act('guide.seen', { id: g }, true);
    openUnlocked(ui, main.id);
  });
  stage.appendChild(el);
  st.party = el;
  st.partyTimer = setTimeout(hideParty, 45000);
  ui.levelsPartyAt = performance.now();
  [523, 659, 784, 1046, 1318].forEach((f, i) => ui.beep(f, 0.15, 'triangle', 0.05, i * 0.1));
  if (s.pet && !s.pet.away && !s.pet.asleep) { ui.setAnim('happy', 1800); ui.hearts(2); }
  ui.wake(600);
}
// La carta Novità (js/features/guide.js, CATALOG) che parla di questa funzione.
function guideIdOf(id) {
  const f = G.CATALOG.find(x => x.lock === id);
  return f ? f.id : null;
}

// ---------- la strada degli sblocchi (scheda Crescita) ----------
export function roadHtml(ui) {
  const s = ui.s, esc = ui.esc;
  if (!s || !LV.active(s)) return '';
  const lv = LV.nestLevel(s), next = LV.nextUnlocks(s);
  const nextLv = (next.find(x => !x.levelOk) || {}).level || null;
  let head = `<p class="lf-note" style="margin-bottom:4px">${nestLine(ui)}.</p>`;
  if (nextLv) {
    const pr = LV.progressTo(s, nextLv);
    const names = next.filter(x => x.level === nextLv).map(x => x.the);
    head += `<div class="lf-bar"><span style="width:${(pr.k * 100).toFixed(0)}%"></span></div>
      <p class="lf-note">Al livello ${nextLv}: ${esc(names.slice(0, 3).join(', '))}${names.length > 3 ? ' e altro' : ''}. Ancora ${pr.left} ${pr.left === 1 ? 'punto' : 'punti'}.</p>`;
  } else if (!next.length) head += '<p class="lf-note">Avete aperto tutto: ora il nido cresce per voi.</p>';
  const rows = [];
  for (let L = 1; L <= LV.MAX_LEVEL; L++) {
    const list = LV.UNLOCKS.filter(e => e.level === L);
    if (!list.length) continue;
    const cls = L <= lv ? 'lv-done' : L === nextLv ? 'lv-next' : 'lv-later';
    let items;
    if (L === 1) items = `<div class="lv-base">Si parte da qui: ${esc(list.map(e => e.the).join(', '))}.</div>`;
    else {
      items = `<div class="lv-items">${list.map(e => {
        const lk = LV.lockOf(s, e.id);
        const extra = lk && lk.levelOk && lk.need ? ` <em>${esc(lk.need.charAt(0).toLowerCase() + lk.need.slice(1))}</em>` : lk && e.needs ? ` <em>${esc(e.needs.map(n => n.desc).join(' e '))}</em>` : '';
        return `<button type="button" class="lv-chip${lk ? '' : ' on'}" data-lv-chip="${e.id}">${lk ? LOCK : CHECK}${esc(e.title)}${extra}</button>`;
      }).join('')}</div>`;
    }
    rows.push(`<li class="${cls}"><span class="lv-n"><span><small>liv.</small>${L}</span></span>${items}</li>`);
  }
  return `<h3 id="lvRoad">La strada del nido</h3>${head}<ol class="lv-road">${rows.join('')}</ol>
    <p class="lf-note">Il livello del nido somma l'esperienza di tutti i vostri cuccioli: quello che si apre resta aperto per sempre.</p>`;
}

export default {
  id: 'levels',
  games: [],
  install(ui) {
    st.ui = ui;
    st.bootAt = performance.now();
    const style = document.createElement('style');
    style.id = 'levels-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.lockOf = (id) => lockOf(ui, id);
    ui.isSoon = (id) => isSoon(ui, id);
    ui.lockGate = (id) => { if (!lockOf(ui, id)) return false; ui.sfx.tap(); lockSheet(ui, id); return true; };
    ui.lockSheet = (id) => lockSheet(ui, id);
    ui.openUnlocked = (id) => openUnlocked(ui, id);
    ui.levelsRoad = () => openRoad(ui);
    ui.partyPending = () => !!(st.pending || st.party);
    ui.gameLock = (gid) => {
      const id = GAME_LOCK[gid], lk = id ? lockOf(ui, id) : null;
      return lk ? { ...lk, soon: isSoon(ui, id) } : null;
    };
    // i pulsanti chiusi (in arrivo o nascosti): il tocco apre il foglio del lucchetto, non la funzione.
    // Solo se è ancora chiusa: i lucchetti dei pulsanti si aggiornano ogni mezzo secondo (frame) e lo stato può appena averla
    // aperta. Allora il lucchetto vecchio si toglie subito e il tocco va al pulsante. Prima il foglio del lucchetto la trovava
    // aperta e chiamava openUnlocked, che per Casa e per la macchina fotografica clicca lo stesso pulsante (ancora col
    // lucchetto vecchio): di nuovo qui, all'infinito (la pila delle chiamate si riempiva e non si apriva niente).
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('.lv-soon[data-lv-id], .lv-hide[data-lv-id]');
      if (b && lockOf(ui, b.dataset.lvId)) {
        e.stopPropagation(); e.preventDefault();
        ui.sfx.tap();
        lockSheet(ui, b.dataset.lvId);
        return;
      }
      if (b) { try { applyLocks(ui); } catch (err) { console.error(err); } }
      const rd = e.target.closest && e.target.closest('[data-lv-road-open]');
      if (rd) { ui.sfx.tap(); openRoad(ui); return; }
      const c = e.target.closest && e.target.closest('[data-lv-chip]');
      if (c && document.getElementById('sheetBody').contains(c)) {
        ui.sfx.tap();
        const id = c.dataset.lvChip;
        if (lockOf(ui, id)) lockSheet(ui, id); else openUnlocked(ui, id);
      }
    }, true);
  },
  frame(ui) {
    const r = performance.now();
    if (r - st.last < 500) return;
    st.last = r;
    try { applyLocks(ui); checkParty(ui); } catch (err) { console.error(err); }
  },
};
