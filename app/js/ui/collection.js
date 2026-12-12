// Modulo "collection": il raccoglitore delle carte (tappa 20). Regole in js/features/collection.js,
// disegni delle carte in js/ui/cards.js (cardThumb, openCatalogCard, openPackOf). Contratto: js/features/collection.md
// - Nella stanza: un pulsante rotondo (due carte) nella colonna a destra, con un pallino se c'è una bustina da aprire.
// - Il foglio "Le carte": la bustina del giorno (e la bonus), i progressi, la polvere di stelle ✦, i set,
//   i filtri, la griglia; tocco → la carta grande, con "Crea · N ✦" o "Regala a <nome>" sotto.
// - Avvisi: un regalo dall'altra persona, una carta momento appena guadagnata (mai durante un gioco).
// - Su questo telefono (ui.store): le carte già guardate ("Nuova!"), i regali ricevuti (il nastro), i momenti già festeggiati.
import * as C from '../features/collection.js';
import * as CD from './cards.js';
import * as R from '../rarity.js';

const INK = '#2b1838';
const DUST = '✦';
const st = {
  ui: null, btn: null, shown: null, top: null, last: 0, logKey: '',
  set: 'specie', filter: 'tutte', who: 'me', busy: false,
  bootAt: 0, msg: '', queue: [], doneN: 0, pop: null, popTimer: null, local: null, localKey: '', fallbackPack: null,
};

// ---------- aiuti puri (testati in tests/collection-ui.test.mjs) ----------
export const FILTERS = [{ id: 'tutte', label: 'Tutte' }, { id: 'mancanti', label: 'Mancanti' }, { id: 'doppioni', label: 'Doppioni' }];

// Le carte di un set filtrate. have = { [id]: count }.
export function filterCards(list, set, filter, have) {
  const n = (id) => (have && have[id]) || 0;
  return list.filter(c => (!set || c.set === set)
    && (filter === 'mancanti' ? n(c.id) <= 0 : filter === 'doppioni' ? n(c.id) >= 2 : true));
}

// Come si ottiene una carta che manca (testo breve per il dorso).
// locked = la carta segreta non ancora sbloccata in questo nido (di solito: card.secret).
export function howToGet(card, cost, locked = !!(card && card.secret)) {
  if (!card) return '';
  if (card.kind === 'momento') return 'Si guadagna vivendo';
  if (locked) return 'Un segreto: si scopre vivendo';
  return cost ? `Esce dalle bustine · si crea con ${cost} ${DUST}` : 'Esce dalle bustine';
}

// canCraft/canGift possono ritornare un booleano o { ok, why|say|reason }.
export function verdict(r) {
  if (r === true || r === false) return { ok: r, why: '' };
  if (!r || typeof r !== 'object') return { ok: false, why: '' };
  return { ok: !!r.ok, why: String(r.why || r.say || r.reason || '') };
}

// I regali ricevuti da pid letti dal registro condiviso: { [cardId]: daChi }, più l'ora dell'ultimo.
export function giftsFromLog(log, pid) {
  const out = {};
  let lastT = 0;
  for (const e of Array.isArray(log) ? log : []) {
    if (!e || e.kind !== 'gift' || e.to !== pid) continue;
    for (const id of e.cards || []) out[id] = e.pid;
    lastT = Math.max(lastT, e.t || 0);
  }
  return { byCard: out, lastT };
}

// Quante bustine ho aperto oggi (dal registro): per dire "anche la bonus è già aperta".
export function openedOn(log, pid, dayOf, today) {
  let n = 0;
  for (const e of Array.isArray(log) ? log : []) if (e && e.kind === 'open' && e.pid === pid && dayOf(e.t) === today) n++;
  return n;
}

// ---------- lo stato (difensivo: le regole potrebbero non esserci ancora) ----------
const rulesReady = () => typeof C.collectionOf === 'function' && typeof C.packsLeft === 'function';
const $ = (id) => document.getElementById(id);
function sheetKind() { const sh = $('sheet'); return sh && !sh.hidden ? sh.dataset.kind : ''; }
const binderOpen = () => sheetKind() === 'collection';
const partner = (ui) => (ui.partnerId ? ui.partnerId() : null);
const nameOf = (ui, pid) => ui.player(pid).name;

function colOf(ui, pid) {
  if (!rulesReady() || !ui.s || !pid) return { cards: {}, dust: 0 };
  try { return C.collectionOf(ui.s, pid) || { cards: {}, dust: 0 }; } catch (err) { console.error(err); return { cards: {}, dust: 0 }; }
}
function packsOf(ui) {
  if (!rulesReady() || !ui.s || !ui.me) return { free: 0, bonus: 0, nextAt: 0 };
  try { return C.packsLeft(ui.s, ui.now(), ui.me.pid) || { free: 0, bonus: 0 }; } catch (err) { console.error(err); return { free: 0, bonus: 0 }; }
}
function progressOf(ui, pid) {
  const have = colOf(ui, pid).cards || {};
  if (typeof C.progress === 'function') {
    try { const p = C.progress(ui.s, pid); if (p && p.bySet) return p; } catch (err) { console.error(err); }
  }
  const bySet = {};
  let n = 0;
  for (const c of C.cardList()) {
    const b = bySet[c.set] = bySet[c.set] || { have: 0, total: 0 };
    b.total++;
    if ((have[c.id] || 0) > 0) { b.have++; n++; }
  }
  return { have: n, total: C.TOTAL(), bySet };
}
// la segreta non ancora nata: niente spoiler, niente "crea"
function locked(ui, card) {
  if (!card || !card.secret || card.kind === 'momento') return false;
  if (typeof C.craftable === 'function') { try { return !C.craftable(ui.s, card.id); } catch { return true; } }
  return true;
}
const costOf = (card) => { try { return typeof C.craftCost === 'function' ? C.craftCost(card.rarity) : 0; } catch { return 0; } };
function craftVerdict(ui, id) {
  if (typeof C.craftCheck === 'function') { try { return verdict(C.craftCheck(ui.s, ui.me.pid, id)); } catch (err) { console.error(err); } }
  if (typeof C.canCraft !== 'function') return { ok: false, why: 'In arrivo' };
  try { return verdict(C.canCraft(ui.s, ui.me.pid, id)); } catch (err) { console.error(err); return { ok: false, why: '' }; }
}
function giftVerdict(ui, id) {
  if (typeof C.giftCheck === 'function') { try { return verdict(C.giftCheck(ui.s, ui.me.pid, id)); } catch (err) { console.error(err); } }
  if (typeof C.canGift !== 'function') return { ok: false, why: '' };
  try { return verdict(C.canGift(ui.s, ui.me.pid, id)); } catch (err) { console.error(err); return { ok: false, why: '' }; }
}

// ---------- memoria di questo telefono ----------
function local(ui) {
  const key = ui.me ? `nido.cards.v1.${ui.me.code}.${ui.me.pid}` : '';
  if (st.local && st.localKey === key) return st.local;
  const v = (key && ui.store.get(key)) || {};
  st.local = { seen: v.seen || {}, gifts: v.gifts || {} };
  st.localKey = key;
  return st.local;
}
function saveLocal(ui) { if (st.localKey && st.local) ui.store.set(st.localKey, st.local); }
function markSeen(ui, id) {
  const L = local(ui);
  if (L.seen[id]) return;
  L.seen[id] = 1;
  saveLocal(ui);
}

// ---------- disegni ----------
const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <rect x="6" y="9" width="17" height="24" rx="3" transform="rotate(-12 14 21)" fill="#a77bff" stroke="${INK}" stroke-width="2"/>
  <rect x="16" y="7" width="17" height="24" rx="3" transform="rotate(9 24 19)" fill="#fff6f8" stroke="${INK}" stroke-width="2"/>
  <path transform="rotate(9 24 19)" d="M24.5 14 l1.6 3.4 3.7.5 -2.7 2.6 .7 3.7 -3.3 -1.8 -3.3 1.8 .7 -3.7 -2.7 -2.6 3.7 -.5z" fill="#ffc23d" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
</svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#ece4ff"/>
  <rect x="9" y="11" width="13" height="18" rx="2.5" transform="rotate(-10 15 20)" fill="#a77bff"/>
  <rect x="18" y="10" width="13" height="18" rx="2.5" transform="rotate(8 24 19)" fill="#fff" stroke="#8a5cf6" stroke-width="1.6"/>
  <circle cx="24.5" cy="19" r="3" fill="#ffc23d"/></svg>`;

function fallbackThumb(ui, card, o) {
  const col = R.color(card.rarity) || '#8c7a93';
  if (o.missing) return `<div class="cl-fb miss" style="--rc:${col}"><span>?</span><small>N. ${card.n}</small></div>`;
  return `<div class="cl-fb" style="--rc:${col}"><b>${ui.esc(card.label)}</b><i>${ui.esc(R.label(card.rarity) || card.rarity)}</i><small>N. ${card.n}</small>${o.count > 1 ? `<em>×${o.count}</em>` : ''}</div>`;
}
function thumb(ui, card, o) {
  if (typeof CD.cardThumb === 'function') {
    try { const h = CD.cardThumb(ui, card.id, o); if (h) return h; } catch (err) { console.error(err); }
  }
  return fallbackThumb(ui, card, o);
}

// ---------- il foglio ----------
const CSS = `
.cl-btn { position: absolute; right: 12px; top: 280px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  background: #fff; box-shadow: 0 4px 0 rgba(43,24,56,.12); display: grid; place-items: center; color: ${INK}; }
.cl-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.cl-btn svg { width: 30px; height: 30px; }
.cl-btn[hidden] { display: none; }
.cl-btn .cl-dot { position: absolute; right: 1px; top: 1px; width: 13px; height: 13px; border-radius: 50%; background: #e23d78; border: 2.5px solid #fff; animation: cldot 1.6s ease-in-out infinite; }
.cl-btn .cl-dot[hidden] { display: none; }
@keyframes cldot { 50% { transform: scale(1.18); } }
.cl-top { display: flex; align-items: center; gap: 10px; margin: 0 44px 10px 0; flex-wrap: wrap; }
.cl-top h2 { margin: 0 !important; }
.cl-dust { display: inline-flex; align-items: center; gap: 4px; background: linear-gradient(160deg, #f8f2ff, #e8dbff); color: #5b3aa8; border: 1px solid #d5c1f5; border-radius: 99px; padding: 4px 12px; font-weight: 800; font-variant-numeric: tabular-nums; box-shadow: 0 2px 0 #d9c6eb; }
.cl-prog { display: flex; align-items: center; gap: 10px; font-weight: 800; color: #6b5674; margin: 0 0 12px; font-variant-numeric: tabular-nums; }
.cl-prog b { font: 600 20px/1 Fredoka, Nunito, sans-serif; color: ${INK}; }
.cl-prog i { flex: 1; height: 10px; border-radius: 99px; background: #f1e3f7; overflow: hidden; }
.cl-prog i span { display: block; height: 100%; background: linear-gradient(90deg, #8a5cf6, #ff8fb0); border-radius: 99px; }
.cl-msg { background: #ece4ff; color: #5b3aa8; border-radius: 14px; padding: 8px 12px; font-weight: 800; font-size: 14.5px; margin: 0 0 12px !important; animation: clpop .35s ease-out; }
.cl-msg .cl-look { border: 0; background: #5b3aa8; color: #fff; border-radius: 99px; padding: 3px 12px; font: 800 14px Nunito, sans-serif; margin-left: 4px; }
.cl-who { display: flex; gap: 6px; margin: 0 0 12px; }
.cl-who button { flex: 1; border: 0; border-radius: 99px; min-height: 38px; font-weight: 800; font-size: 15px; background: #ffe1e8; color: ${INK}; }
.cl-who button.on { background: ${INK}; color: #fff; }
.cl-pack { display: grid; grid-template-columns: 54px 1fr; gap: 4px 12px; align-items: center; background: radial-gradient(circle at 13% 12%, rgba(255,255,255,.92), transparent 35%), linear-gradient(120deg, #fff1d6, #ffe1ee 55%, #ece4ff); border: 1px solid #ead3d7; border-radius: 20px; padding: 12px; margin: 0 0 14px; box-shadow: 0 3px 0 #e0c8d0, 0 8px 18px rgba(80,46,74,.08); }
.cl-pack > svg { width: 54px; height: 72px; grid-row: span 2; }
.cl-pack b { font: 600 18px/1.15 Fredoka, Nunito, sans-serif; display: block; }
.cl-pack small { color: #6b5674; font-weight: 700; font-size: 13.5px; line-height: 1.3; display: block; }
.cl-pack .cl-pbtns { display: grid; gap: 6px; }
.cl-pack .btn { min-height: 42px; font-size: 15px; padding: 0 14px; width: 100%; }
.cl-pack .btn.bonus { background: #8a5cf6; }
.cl-pack .btn[disabled] { opacity: .5; }
.cl-pack.idle { background: #f7f1fa; }
.cl-last { display: flex; gap: 6px; overflow-x: auto; margin: 0 0 12px; padding-bottom: 2px; }
.cl-last > * { flex: none; width: 64px; }
.cl-sets { display: flex; gap: 6px; overflow-x: auto; margin: 0 0 8px; padding-bottom: 2px; -webkit-overflow-scrolling: touch; }
.cl-sets button { flex: none; border: 0; border-radius: 14px; padding: 6px 12px; min-height: 44px; background: #ffe1e8; color: ${INK}; font-weight: 800; font-size: 14px; line-height: 1.1; text-align: left; }
.cl-sets button small { display: block; font-size: 12px; opacity: .75; font-variant-numeric: tabular-nums; }
.cl-sets button.on { background: ${INK}; color: #fff; }
.cl-sets button.full small::after { content: ' ★'; color: #ffc23d; }
.cl-filters { display: flex; gap: 6px; margin: 0 0 12px; }
.cl-filters button { border: 2px solid #efdbe3; background: #fff; border-radius: 99px; min-height: 34px; padding: 0 12px; font-weight: 800; font-size: 14px; color: #6b5674; }
.cl-filters button.on { border-color: ${INK}; color: ${INK}; background: #fff6f8; }
.cl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; padding-top: 4px; contain: layout style; }
.cl-cell { position: relative; border: 0; padding: 0; background: none; display: block; width: 100%; text-align: center; color: inherit; font: inherit; }
.cl-cell:active { transform: scale(.96); }
.cl-cell .cl-new { position: absolute; left: -3px; top: -5px; z-index: 2; background: #ffc23d; color: ${INK}; border-radius: 99px; padding: 1px 7px; font: 800 11px Nunito, sans-serif; font-style: normal; box-shadow: 0 2px 0 rgba(43,24,56,.18); transform: rotate(-8deg); }
.cl-cell .cl-rib { position: absolute; left: 4px; right: 4px; bottom: 22%; z-index: 2; background: var(--c, #e23d78); color: #fff; font: 800 10px/1.5 Nunito, sans-serif; font-style: normal;
  border-radius: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 4px; box-shadow: 0 2px 0 rgba(43,24,56,.2); }
.cl-cell .cl-rib::before, .cl-cell .cl-rib::after { content: ''; position: absolute; top: 0; bottom: 0; width: 5px; background: inherit; filter: brightness(.8); }
.cl-cell .cl-rib::before { left: -4px; clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 50% 50%); }
.cl-cell .cl-rib::after { right: -4px; clip-path: polygon(0 0, 100% 0, 50% 50%, 100% 100%, 0 100%); }
.cl-cell .cl-want { position: absolute; right: -3px; top: -5px; z-index: 2; background: #2fa36b; color: #fff; border-radius: 99px; padding: 1px 7px; font: 800 11px Nunito, sans-serif; font-style: normal; }
.cl-empty { grid-column: 1 / -1; text-align: center; color: #6b5674; font-weight: 700; padding: 18px 8px; background: #f7f1fa; border-radius: 16px; }
.cl-soon { background: #f7f1fa; border-radius: 20px; padding: 14px; margin: 0 0 14px; }
.cl-soon b { font: 600 18px/1.15 Fredoka, Nunito, sans-serif; display: block; margin-bottom: 4px; }
.cl-fb { position: relative; aspect-ratio: 63 / 88; border-radius: 10px; border: 3px solid var(--rc); background: radial-gradient(circle at 28% 16%, #fff, #fff5f1 74%); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 4px; padding: 6px; color: ${INK}; box-shadow: inset 0 0 0 2px rgba(255,255,255,.8), 0 3px 0 rgba(68,39,68,.16), 0 7px 10px rgba(68,39,68,.1); }
.cl-fb:not(.miss)::before { content: ''; position: absolute; inset: 5px; border: 1px solid color-mix(in srgb, var(--rc) 30%, #fff); border-radius: 5px; pointer-events: none; }
.cl-fb b { font: 600 14px/1.1 Fredoka, Nunito, sans-serif; }
.cl-fb i { font: 800 10px Nunito, sans-serif; font-style: normal; color: var(--rc); text-transform: uppercase; }
.cl-fb small { position: absolute; bottom: 4px; left: 0; right: 0; font-size: 10px; font-weight: 800; color: #9a8aa6; }
.cl-fb em { position: absolute; right: 4px; top: 4px; font: 800 11px Nunito, sans-serif; font-style: normal; background: ${INK}; color: #fff; border-radius: 99px; padding: 0 5px; }
.cl-fb.miss { background: repeating-linear-gradient(45deg, #f1e3f7 0 8px, #f7f1fa 8px 16px); border-style: dashed; border-color: #cdb8dc; }
.cl-fb.miss span { font: 600 30px/1 Fredoka, Nunito, sans-serif; color: #b9a3c9; }
.cl-bar { position: absolute; left: 12px; right: 12px; bottom: calc(10px + env(safe-area-inset-bottom)); z-index: 6; background: linear-gradient(155deg, rgba(255,253,247,.98), rgba(255,236,227,.98)); color: ${INK}; border: 1px solid #e8d3c7; border-radius: 20px;
  padding: 10px 12px; display: grid; gap: 8px; box-shadow: 0 5px 0 #ddc4bc, 0 12px 25px rgba(47,25,48,.2); max-width: 520px; margin: 0 auto; animation: clbar .3s ease-out; }
@keyframes clbar { from { transform: translateY(16px); opacity: 0; } }
.cl-bar.fixed { position: fixed; z-index: 1000; padding-right: 44px; }
.cl-bar .cl-bx { position: absolute; right: 6px; top: 6px; width: 34px; height: 34px; border: 0; border-radius: 50%; background: #f7f1fa; color: #6b5674; font-size: 18px; padding: 0; }
.cl-bar p { margin: 0; font-size: 14.5px; line-height: 1.3; font-weight: 700; }
.cl-bar p small { display: block; color: #6b5674; font-weight: 700; font-size: 13px; }
.cl-bar .cl-bbtns { display: flex; gap: 8px; }
.cl-bar .btn { flex: 1; min-height: 44px; font-size: 15px; padding: 0 12px; }
.cl-bar .btn[disabled] { opacity: .45; }
.cl-bar .btn.dust { background: #8a5cf6; color: #fff; }
.cl-burst { position: absolute; left: 50%; top: 45%; z-index: 5; pointer-events: none; }
.cl-burst i { position: absolute; font-style: normal; color: #ffd34d; font-size: 22px; text-shadow: 0 0 8px rgba(255,211,77,.8); animation: clburst 1.1s ease-out forwards; }
@keyframes clburst { from { transform: translate(-50%, -50%) scale(.4); opacity: 1; } to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1); opacity: 0; } }
.cl-pop { position: absolute; left: 12px; right: 12px; bottom: 12px; z-index: 5; background: linear-gradient(150deg, #fffdf6, #fff0e8); border-radius: 20px; padding: 10px 12px 10px 14px; display: flex; align-items: center; gap: 10px;
  box-shadow: 0 5px 0 #e4cdc5, 0 12px 22px rgba(58,30,51,.12); border: 1px solid #e8d4cb; animation: clpop .35s ease-out; }
@keyframes clpop { from { transform: translateY(14px); opacity: 0; } }
.cl-pop > i { width: 12px; height: 12px; border-radius: 50%; background: var(--c, #8a5cf6); flex: none; }
.cl-pop span { flex: 1; font-size: 15px; line-height: 1.3; font-weight: 700; }
.cl-pop .btn { min-height: 40px; padding: 0 14px; font-size: 15px; flex: none; }
.cl-pop .cl-px { border: 0; background: #f7f1fa; width: 34px; height: 34px; border-radius: 50%; font-size: 18px; color: #6b5674; flex: none; padding: 0; }
.cl-ov { position: fixed; inset: 0; z-index: 30; background: radial-gradient(circle at 50% 40%, #70506e, #382842 58%, #201c31); display: grid; place-items: center; }
.cl-ov::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .2; background: radial-gradient(circle, #fff4d9 0 1px, transparent 1.5px) 0 0 / 31px 37px; }
.cl-ov .cl-fb { width: min(62vw, 260px); }
.cl-ov .cl-x { position: absolute; right: 12px; top: calc(10px + env(safe-area-inset-top)); width: 42px; height: 42px; border-radius: 50%; border: 0; background: rgba(255,255,255,.16); color: #fff; font: 700 26px/1 Nunito, sans-serif; }
`;

const PACK_ICON = `<svg viewBox="0 0 54 72" aria-hidden="true"><defs><linearGradient id="clPk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fb0"/><stop offset=".6" stop-color="#a77bff"/><stop offset="1" stop-color="#5b33b8"/></linearGradient></defs>
  <path d="M4 6 L8 2 L12 6 L16 2 L20 6 L24 2 L28 6 L32 2 L36 6 L40 2 L44 6 L48 2 L50 6 V66 L46 70 L42 66 L38 70 L34 66 L30 70 L26 66 L22 70 L18 66 L14 70 L10 66 L6 70 L4 66Z" fill="url(#clPk)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M6 14 H48" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>
  <text x="27" y="32" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="11" fill="#fff">NIDO</text>
  <path d="M27 40 l2.6 5.4 5.9.8 -4.3 4.1 1.1 5.9 -5.3 -2.9 -5.3 2.9 1.1 -5.9 -4.3 -4.1 5.9 -.8z" fill="#ffd34d" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

function packPanel(ui) {
  const esc = ui.esc;
  if (!rulesReady()) {
    return `<div class="cl-soon"><b>In arrivo</b><p class="muted" style="margin:0">Le bustine si stanno stampando: tra poco ne trovate una al giorno, qui.</p></div>`;
  }
  const P = packsOf(ui), two = !!partner(ui);
  const hint = two ? 'Se oggi vi prendete cura di lui tutti e due, arriva una bustina bonus.' : '';
  const dis = st.busy ? ' disabled' : '';
  let last = '';
  if (st.fallbackPack && st.fallbackPack.length) {
    last = `<div class="cl-last">${st.fallbackPack.map(id => { const c = C.cardById(id); return c ? thumb(ui, c, { count: 1 }) : ''; }).join('')}</div>`;
  }
  if (P.free > 0 || P.bonus > 0) {
    const btns = [P.free > 0 ? `<button type="button" class="btn" data-cl-pack="free"${dis}>Apri la bustina del giorno</button>` : '',
      P.bonus > 0 ? `<button type="button" class="btn bonus" data-cl-pack="bonus"${dis}>Apri la bustina bonus</button>` : ''].join('');
    const sub = P.free > 0 && P.bonus > 0 ? 'Oggi ce ne sono due: quella del giorno e la bonus, perché vi siete presi cura di lui in due.'
      : P.bonus > 0 ? 'La bonus di oggi: vi siete presi cura di lui tutti e due.'
        : `5 carte, almeno una rara.${hint ? ` ${hint}` : ''}`;
    return `<div class="cl-pack">${PACK_ICON}<div><b>${P.free > 0 ? 'La bustina di oggi' : 'Bustina bonus!'}</b><small>${esc(sub)}</small></div><div class="cl-pbtns">${btns}</div></div>${last}`;
  }
  const s = ui.s, today = ui.S.dateKey(ui.now(), s.tz);
  const both = 'bonusWaiting' in P ? !P.bonusWaiting
    : openedOn(s.collection && s.collection.log, ui.me.pid, (t) => ui.S.dateKey(t, s.tz), today) >= 2;
  const sub = !two ? 'Ogni giorno una bustina nuova.' : both ? 'Oggi hai aperto anche la bonus.' : hint;
  return `<div class="cl-pack idle">${PACK_ICON}<div><b>La prossima domani</b><small>${esc(sub)}</small></div></div>${last}`;
}

function binderHTML(ui) {
  const esc = ui.esc, me = ui.me.pid, pp = partner(ui);
  if (st.who === 'partner' && !pp) st.who = 'me';
  const pid = st.who === 'partner' ? pp : me;
  const col = colOf(ui, pid), have = col.cards || {};
  const mine = colOf(ui, me).cards || {};
  const prog = progressOf(ui, pid);
  const L = local(ui);
  const pct = prog.total ? Math.round(prog.have / prog.total * 100) : 0;
  if (!C.SETS.some(x => x.id === st.set)) st.set = C.SETS[0].id;
  const who = pp ? `<div class="cl-who"><button type="button" data-cl-who="me" class="${st.who === 'me' ? 'on' : ''}">Le mie</button><button type="button" data-cl-who="partner" class="${st.who === 'partner' ? 'on' : ''}">Di ${esc(nameOf(ui, pp))}</button></div>` : '';
  const sets = C.SETS.map(x => {
    const b = prog.bySet[x.id] || { have: 0, total: 0 };
    return `<button type="button" data-cl-set="${x.id}" class="${x.id === st.set ? 'on' : ''}${b.total && b.have >= b.total ? ' full' : ''}">${esc(x.label)}<small>${b.have}/${b.total}</small></button>`;
  }).join('');
  const filters = FILTERS.map(f => `<button type="button" data-cl-filter="${f.id}" class="${f.id === st.filter ? 'on' : ''}">${f.label}</button>`).join('');
  const list = filterCards(C.cardList(), st.set, st.filter, have);
  const cells = list.map(c => {
    const n = have[c.id] || 0;
    let extra = '';
    if (st.who === 'me') {
      if (n > 0 && !L.seen[c.id]) extra += '<em class="cl-new">Nuova!</em>';
      const g = n > 0 && L.gifts[c.id];
      if (g) extra += `<em class="cl-rib" style="--c:${ui.player(g).color}">Regalo di ${esc(nameOf(ui, g))}</em>`;
    } else if (n > 0 && !(mine[c.id] > 0)) extra += '<em class="cl-want">ti manca</em>';
    const label = n > 0 ? `${c.label}${n > 1 ? `, ${n} copie` : ''}` : `Carta ${c.n}, mancante`;
    return `<button type="button" class="cl-cell" data-cl-card="${c.id}" aria-label="${esc(label)}">${thumb(ui, c, { missing: n <= 0, count: n })}${extra}</button>`;
  }).join('') || `<div class="cl-empty">${st.filter === 'mancanti' ? 'Non manca niente in questo set!' : st.filter === 'doppioni' ? 'Nessun doppione qui, per ora.' : 'Ancora nessuna carta.'}</div>`;
  const msg = st.msg;
  st.msg = '';
  const dust = st.who === 'me' ? `<span class="cl-dust" title="Polvere di stelle">${DUST} ${col.dust || 0}</span>` : '';
  return `<div class="cl-top"><h2>${st.who === 'me' ? 'Le carte' : `Le carte di ${esc(nameOf(ui, pid))}`}</h2>${dust}</div>
    <div class="cl-prog"><span><b>${prog.have}</b>/${prog.total}</span><i><span style="width:${pct}%"></span></i></div>
    ${msg ? `<p class="cl-msg" role="status">${msg}</p>` : ''}${who}${st.who === 'me' ? packPanel(ui) : ''}
    <div class="cl-sets" role="tablist">${sets}</div>
    <div class="cl-filters">${filters}</div>
    <div class="cl-grid">${cells}</div>`;
}

function openBinder(ui, keep = false) {
  if (!ui.s || !ui.me) return;
  if (ui.lockGate && ui.lockGate('carte')) return; // livelli (js/ui/levels.js): ancora chiusa, si vede il lucchetto
  const panel = document.querySelector('#sheet .panel');
  const y = keep && binderOpen() && panel ? panel.scrollTop : 0;
  if (!keep) st.fallbackPack = null;
  const sx = keep && document.querySelector('#sheet .cl-sets');
  const x = sx ? sx.scrollLeft : 0;
  ui.openSheet(binderHTML(ui), 'collection');
  if (panel) panel.scrollTop = y;
  const nx = document.querySelector('#sheet .cl-sets');
  if (nx) { if (keep) nx.scrollLeft = x; else { const on = nx.querySelector('.on'); if (on && on.offsetLeft > nx.clientWidth) nx.scrollLeft = on.offsetLeft - 20; } }
}
function refreshIfOpen(ui) { if (binderOpen()) openBinder(ui, true); }

// ---------- la carta grande, con i pulsanti sotto ----------
function currentOverlay() {
  const ovs = [...document.querySelectorAll('.cd-ov:not(.out), .cl-ov')];
  return ovs[ovs.length - 1] || null;
}
function closeCardNow(ui) {
  try { ui.closeCard && ui.closeCard(); } catch { /* */ }
  document.querySelectorAll('.cl-ov, .cl-bar.fixed').forEach(el => el.remove());
}
function fallbackOverlay(ui, card, o) {
  const ov = document.createElement('div');
  ov.className = 'cl-ov';
  ov.setAttribute('role', 'dialog');
  ov.innerHTML = `<button type="button" class="cl-x" aria-label="Chiudi">×</button>${fallbackThumb(ui, card, o)}`;
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.cl-x')) ov.remove(); });
  document.body.appendChild(ov);
  return ov;
}

function burst(ov) {
  if (!ov) return;
  const b = document.createElement('div');
  b.className = 'cl-burst';
  b.innerHTML = Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2, r = 110 + (i % 3) * 30;
    return `<i style="--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;animation-delay:${(i % 4) * 0.05}s">${DUST}</i>`;
  }).join('');
  ov.appendChild(b);
  setTimeout(() => b.remove(), 1400);
}

function barHTML(ui, card, pid) {
  const esc = ui.esc, me = ui.me.pid, pp = partner(ui);
  const n = (colOf(ui, pid).cards || {})[card.id] || 0;
  if (pid !== me) {
    const mineN = (colOf(ui, me).cards || {})[card.id] || 0;
    if (n <= 0) return `<p>${esc(nameOf(ui, pid))} non ce l'ha ancora.<small>${esc(howToGet(card, 0, locked(ui, card)))}</small></p>`;
    return `<p>${esc(nameOf(ui, pid))} ne ha ${n === 1 ? 'una copia' : `${n} copie`}.${mineN > 0 ? '' : `<small>A te manca: se ne ha due, può regalartela.</small>`}</p>`;
  }
  if (n <= 0) {
    const lock = locked(ui, card);
    const how = howToGet(card, card.kind === 'momento' || lock ? 0 : costOf(card), lock);
    if (card.kind === 'momento' || lock || typeof C.craftCost !== 'function') return `<p>${esc(how)}</p>`;
    const cost = costOf(card), dust = colOf(ui, me).dust || 0, v = craftVerdict(ui, card.id);
    const why = v.ok ? '' : (dust < cost ? `Ti mancano ${cost - dust} ${DUST} di polvere di stelle.` : v.why);
    return `<p>${esc(how)}${why ? `<small>${esc(why)}</small>` : ''}</p>
      <div class="cl-bbtns"><button type="button" class="btn dust" data-cl-craft="${card.id}"${v.ok ? '' : ' disabled'}>Crea · ${cost} ${DUST}</button></div>`;
  }
  const g = local(ui).gifts[card.id];
  const info = `${n === 1 ? 'Ne hai una copia.' : `Ne hai ${n} copie.`}${g ? ` Regalo di ${nameOf(ui, g)}.` : ''}`;
  let btn = '';
  if (pp && card.kind !== 'momento') {
    const v = giftVerdict(ui, card.id);
    if (v.ok) btn = `<div class="cl-bbtns"><button type="button" class="btn" data-cl-gift="${card.id}" data-n="${n}">Regala a ${esc(nameOf(ui, pp))}</button></div>`;
    else if (n >= 2 && v.why) btn = `<p><small>${esc(v.why)}</small></p>`;
  }
  const dupe = n >= 2 && typeof C.dustValue === 'function' ? `<small>Ogni doppione nuovo vale ${C.dustValue(card.rarity)} ${DUST}.</small>` : '';
  return `<p>${esc(info)}${dupe}</p>${btn}`;
}

function attachBar(ui, card, pid, ov) {
  if (!ov) return;
  document.querySelectorAll('.cl-bar').forEach(el => el.remove());
  const bar = document.createElement('div');
  bar.className = ov === document.body ? 'cl-bar fixed' : 'cl-bar';
  bar.dataset.clFor = card.id;
  bar.innerHTML = barHTML(ui, card, pid) + (ov === document.body ? '<button type="button" class="cl-bx" aria-label="Chiudi">×</button>' : '');
  bar.addEventListener('pointerdown', (e) => e.stopPropagation());
  bar.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.classList.contains('cl-bx')) { bar.remove(); return; }
    if (b.dataset.clCraft) craft(ui, b.dataset.clCraft, b);
    else if (b.dataset.clGift) gift(ui, b.dataset.clGift, b);
  });
  ov.appendChild(bar);
}

function openCardView(ui, id, opts = {}) {
  const card = C.cardById(id);
  if (!card || !ui.me) return;
  const pid = opts.pid || (st.who === 'partner' && partner(ui)) || ui.me.pid;
  const n = (colOf(ui, pid).cards || {})[id] || 0;
  const mine = pid === ui.me.pid;
  const lock = locked(ui, card);
  const o = { missing: n <= 0, count: n, how: n <= 0 ? howToGet(card, card.kind === 'momento' || lock ? 0 : costOf(card), lock) : '', locked: lock,
    fresh: !!opts.fresh, gift: mine && n > 0 && local(ui).gifts[id] ? nameOf(ui, local(ui).gifts[id]) : '' };
  let ov = null;
  try {
    if (typeof CD.openCatalogCard === 'function') {
      const before = document.body.lastElementChild;
      const h = CD.openCatalogCard(ui, id, o);
      const last = document.body.lastElementChild;
      ov = (h && (h.ov || h.el) instanceof Element ? (h.ov || h.el) : null) || currentOverlay() || (last !== before ? last : null);
      if (!ov) ov = document.body; // non so dov'è la carta: i pulsanti restano fissi in basso, con la loro ×
    }
    else if (card.kind === 'specie' && card.variant === 'base' && CD.openCard) { CD.openCard(ui, card.species, n > 0 ? { owned: true } : { hidden: true }); ov = currentOverlay(); }
  } catch (err) { console.error(err); }
  if (!ov) ov = fallbackOverlay(ui, card, o);
  attachBar(ui, card, pid, ov);
  if (opts.celebrate) burst(ov);
  if (mine && n > 0 && !local(ui).seen[id]) { markSeen(ui, id); refreshIfOpen(ui); }
}

// ---------- azioni ----------
// Un messaggio: dentro il raccoglitore se è aperto (il toast resterebbe sotto il foglio), altrimenti un toast.
function tell(ui, html, color) {
  if (binderOpen()) { st.msg = html; openBinder(ui, true); } else ui.toast(html, color);
}
async function openDaily(ui, kind, btn) {
  if (st.busy || !rulesReady()) return;
  st.busy = true;
  if (btn) btn.disabled = true;
  ui.sfx.tap();
  const r = await ui.act('collection.open', {});
  if (!r || !r.ok) {
    st.busy = false;
    if (r && r.say) { tell(ui, ui.esc(r.say)); ui.sfx.no(); }
    refreshIfOpen(ui);
    return;
  }
  const ids = Array.isArray(r.cards) ? r.cards : [];
  const fresh = Array.isArray(r.fresh) ? r.fresh : [];
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    st.busy = false;
    for (const id of ids) if (!fresh.includes(id)) markSeen(ui, id); // i doppioni non sono "nuovi"
    if (r.dust) tell(ui, `+${r.dust} ${DUST} di polvere di stelle dai doppioni`, '#8a5cf6');
    else refreshIfOpen(ui);
  };
  st.fallbackPack = null;
  if (typeof CD.openPackOf === 'function') {
    try { CD.openPackOf(ui, ids, done, { fresh, title: (r.which || kind) === 'bonus' ? 'Bustina bonus' : 'Bustina del giorno' }); } catch (err) { console.error(err); done(); }
  } else {
    st.fallbackPack = ids;
    ui.sfx.hatch();
    done();
  }
}

async function craft(ui, id, btn) {
  const card = C.cardById(id);
  if (!card || st.busy) return;
  st.busy = true;
  btn.disabled = true;
  const r = await ui.act('collection.craft', { id });
  st.busy = false;
  if (!r || !r.ok) {
    btn.disabled = false;
    if (r && r.say) { tell(ui, ui.esc(r.say)); ui.sfx.no(); }
    return;
  }
  closeCardNow(ui);
  ui.sfx.hatch();
  st.who = 'me';
  refreshIfOpen(ui);
  setTimeout(() => openCardView(ui, id, { pid: ui.me.pid, fresh: true, celebrate: true }), 60);
}

async function gift(ui, id, btn) {
  const card = C.cardById(id), pp = partner(ui);
  if (!card || !pp || st.busy) return;
  // l'ultima copia: chiede conferma con un secondo tocco
  if (Number(btn.dataset.n) === 1 && !btn.dataset.sure) {
    btn.dataset.sure = '1';
    btn.textContent = 'È la tua unica copia: regalala?';
    return;
  }
  st.busy = true;
  btn.disabled = true;
  const r = await ui.act('collection.gift', { id });
  st.busy = false;
  if (!r || !r.ok) {
    btn.disabled = false;
    if (r && r.say) { tell(ui, ui.esc(r.say)); ui.sfx.no(); }
    return;
  }
  closeCardNow(ui);
  ui.sfx.love();
  tell(ui, `Hai regalato <b>${ui.esc(card.label)}</b> a ${ui.esc(nameOf(ui, pp))}.`, ui.player(pp).color);
}

// ---------- avvisi: regali e momenti ----------
function hidePop() {
  clearTimeout(st.popTimer);
  if (st.pop) { st.pop.remove(); st.pop = null; }
}
function showPop(ui, html, color, onShow) {
  const stage = $('stage');
  if (!stage) return;
  hidePop();
  const el = document.createElement('div');
  el.className = 'cl-pop';
  el.setAttribute('role', 'status');
  el.style.setProperty('--c', color || '#8a5cf6');
  el.innerHTML = `<i></i><span>${html}</span><button type="button" class="btn" data-pop="go">Guarda</button><button type="button" class="cl-px" data-pop="x" aria-label="Chiudi">×</button>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pop]');
    if (!b) return;
    ui.sfx.tap();
    hidePop();
    if (b.dataset.pop === 'go') onShow();
  });
  stage.appendChild(el);
  st.pop = el;
  st.popTimer = setTimeout(hidePop, 12000);
}

function freeForPop(ui) {
  const v = ui.view;
  if (performance.now() - st.bootAt < 8000) return false; // all'apertura parlano prima gli altri (saluti, "mentre eri via")
  const away = $('away');
  if (away && !away.hidden) return false;
  if (document.hidden || v.capture || v.busy || (v.mode && v.mode !== 'idle')) return false;
  if (document.querySelector('.cd-ov, .cl-ov, .lf-card, .gd-card, .lv-party')) return false; // una carta, una bustina, la scheda della sera, una festa
  if (ui.lockOf && ui.lockOf('carte')) return false; // livelli: le carte arrivate prima dello sblocco si annunciano dopo
  if (ui.partyPending && ui.partyPending()) return false; // e dopo la festa dello sblocco
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // e dopo il mini tutorial (js/ui/tutorial.js)
  const sh = $('sheet');
  if (sh && !sh.hidden && sh.dataset.kind !== 'collection') return false;
  return true;
}

// Guarda il registro e le carte: regali ricevuti, momenti nuovi. Leggero: solo quando cambia qualcosa.
function scan(ui) {
  const s = ui.s;
  if (!rulesReady() || !s || !ui.me || !s.collection) return;
  const me = ui.me.pid, L = local(ui);
  const mine = colOf(ui, me).cards || {};
  const log = s.collection.log || [];
  const key = `${s.collection.seq || 0}:${log.length}:${Object.keys(mine).length}:${colOf(ui, me).seen || 0}`;
  if (key === st.logKey) return;
  st.logKey = key;
  // i nastri "Regalo di …": dal registro (che tiene solo le ultime voci), poi conservati su questo telefono
  const G = giftsFromLog(log, me);
  let dirty = false;
  for (const [id, from] of Object.entries(G.byCard)) if (L.gifts[id] !== from) { L.gifts[id] = from; dirty = true; }
  if (dirty) saveLocal(ui);
  // regali e momenti non ancora visti (il server ricorda fin dove ha visto ciascuno: collection.seen)
  if (typeof C.unseen !== 'function') return;
  const list = C.unseen(s, me).filter(e => e.n > st.doneN);
  if (!list.length) return;
  st.doneN = Math.max(...list.map(e => e.n));
  const gifts = list.filter(e => e.kind === 'gift');
  if (gifts.length) {
    const last = gifts[gifts.length - 1];
    st.queue.push({ kind: 'gift', by: last.pid, ids: gifts.flatMap(e => e.cards || []), n: Math.max(...gifts.map(e => e.n)) });
  }
  for (const e of list) if (e.kind === 'momento' && e.cards && e.cards[0]) st.queue.push({ kind: 'momento', ids: [e.cards[0]], n: e.n });
  st.queue.sort((x, y) => (x.n || 0) - (y.n || 0));
}

function drainQueue(ui) {
  if (!st.queue.length || !freeForPop(ui)) return;
  const q = st.queue.shift();
  // visto: il server non lo riproporrà (né qui né dopo una reinstallazione)
  if (q.n && !st.queue.some(x => x.n > q.n)) ui.act('collection.seen', { n: Math.max(q.n, ...st.queue.map(x => x.n || 0)) }, true);
  const card = C.cardById(q.ids[q.ids.length - 1]);
  if (!card) return;
  const esc = ui.esc;
  const show = () => {
    if (!binderOpen()) openBinder(ui);
    if (st.who !== 'me') { st.who = 'me'; openBinder(ui, true); }
    openCardView(ui, card.id, { pid: ui.me.pid, fresh: true, celebrate: q.kind === 'momento' });
  };
  if (q.kind === 'gift') {
    const many = q.ids.length > 1;
    ui.sfx.love();
    if (binderOpen()) { // il foglio coprirebbe l'avviso: lo dico dentro il raccoglitore
      st.who = 'me';
      tell(ui, `<b>${esc(nameOf(ui, q.by))}</b> ti ha regalato ${many ? `${q.ids.length} carte` : 'una carta'}! <button type="button" class="cl-look" data-cl-card="${card.id}">Guarda</button>`);
      return;
    }
    showPop(ui, `<b>${esc(nameOf(ui, q.by))}</b> ti ha regalato ${many ? `${q.ids.length} carte` : 'una carta'}!`, ui.player(q.by).color, show);
    refreshIfOpen(ui);
  } else {
    ui.sfx.hatch();
    if (binderOpen()) { refreshIfOpen(ui); show(); }
    else showPop(ui, `Una carta nuova per voi: <b>${esc(card.label)}</b> ${DUST}`, R.color(card.rarity), show);
  }
}

// ---------- il pulsante nella stanza ----------
const COLUMN = ['.ph-cam', '.wd-btn', '.duo-btn', '.ev-btn'];
function placeButton(ui) {
  const b = st.btn, s = ui.s;
  const show = !!(s && s.phase === 'pet' && s.pet && !s.pet.away && !ui.view.capture);
  if (show !== st.shown) { st.shown = show; b.hidden = !show; }
  if (!show) return;
  // sotto l'ultimo pulsante visibile della colonna di destra
  let top = 64;
  const stage = b.parentElement;
  for (const sel of COLUMN) {
    const el = stage.querySelector(`:scope > ${sel}`);
    if (el && !el.hidden && el.offsetParent !== null) top = Math.max(top, el.offsetTop + 54);
  }
  if (top !== st.top) { st.top = top; b.style.top = `${top}px`; }
  const P = packsOf(ui);
  const dot = b.querySelector('.cl-dot');
  const on = P.free + P.bonus > 0;
  if (dot.hidden === on) dot.hidden = !on;
  b.setAttribute('aria-label', on ? 'Le carte: c\'è una bustina da aprire' : 'Le carte');
}

export default {
  id: 'collection',
  games: [],
  install(ui) {
    st.ui = ui;
    st.bootAt = performance.now();
    const style = document.createElement('style');
    style.id = 'collection-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openCollection = () => openBinder(ui);
    const stage = $('stage');
    if (stage) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cl-btn';
      btn.id = 'collectionBtn';
      btn.hidden = true;
      btn.setAttribute('aria-label', 'Le carte');
      btn.innerHTML = `${ICON}<i class="cl-dot" hidden></i>`;
      btn.addEventListener('click', () => { ui.sfx.tap(); openBinder(ui); });
      stage.appendChild(btn);
      st.btn = btn;
    }
    // un solo ascoltatore per tutto il foglio (la griglia può avere ~70 carte)
    document.addEventListener('click', (e) => {
      if (!binderOpen() || !e.target.closest) return;
      const body = e.target.closest('#sheetBody');
      if (!body) return;
      const cell = e.target.closest('[data-cl-card]');
      if (cell) { ui.sfx.tap(); openCardView(ui, cell.dataset.clCard); return; }
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.clPack) { openDaily(ui, b.dataset.clPack, b); return; }
      if (b.dataset.clSet && b.dataset.clSet !== st.set) { ui.sfx.tap(); st.set = b.dataset.clSet; openBinder(ui, true); return; }
      if (b.dataset.clFilter && b.dataset.clFilter !== st.filter) { ui.sfx.tap(); st.filter = b.dataset.clFilter; openBinder(ui, true); return; }
      if (b.dataset.clWho && b.dataset.clWho !== st.who) { ui.sfx.tap(); st.who = b.dataset.clWho; openBinder(ui, true); }
    });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok || ev.type === 'collection.seen') return;
    st.last = 0; // ricontrolla subito regali e momenti
    if (!mine && ev.type === 'collection.open' && Array.isArray(r.cards)) {
      const top = r.cards.map(id => C.cardById(id)).filter(c => c && R.atLeast(c.rarity, R.VERY_RARE));
      if (top.length) { ui.toastBy(ev.by, `ha trovato una carta ${R.label(top[0].rarity).toLowerCase()}: ${top[0].label}!`); ui.sfx.ding(); }
    }
    if (!mine && ev.type === 'collection.gift' && ui.me && (!r.to || r.to === ui.me.pid)) {
      const id = (ev.args && ev.args.id) || r.id;
      if (id && C.cardById(id)) { local(ui).gifts[id] = ev.by; saveLocal(ui); }
    }
    if (!mine) refreshIfOpen(ui);
  },
  drawItems() { return ''; },
  frame(ui) {
    const t = performance.now();
    if (t - st.last < 700) return;
    st.last = t;
    if (st.btn) placeButton(ui);
    try { scan(ui); drainQueue(ui); } catch (err) { console.error(err); }
  },
  diaryTiles(ui) {
    if (!ui.s || !ui.s.pet || !ui.me) return [];
    const p = progressOf(ui, ui.me.pid);
    return [{ id: 'carte', label: 'Carte', count: `${p.have}/${p.total}`, icon: TILE_ICON, section: 'collection', open: 'carte', openLabel: 'Apri il raccoglitore',
      empty: rulesReady() ? 'Ancora nessuna carta: aprite la bustina del giorno.' : 'Le carte sono in arrivo.' }];
  },
  diary(ui) {
    if (!rulesReady() || !ui.me) return '';
    const p = progressOf(ui, ui.me.pid), col = colOf(ui, ui.me.pid), esc = ui.esc;
    const rows = C.SETS.map(x => { const b = p.bySet[x.id] || { have: 0, total: 0 }; return `<span>${esc(x.label)} ${b.have}/${b.total}</span>`; }).join('');
    return `<p>Polvere di stelle: <b>${col.dust || 0} ${DUST}</b></p><div class="chips">${rows}</div>`;
  },
};
