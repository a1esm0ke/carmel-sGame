// Modulo "shop": il Negozio unico. Si apre toccando le zampette in alto (#coins).
// Reparti: Mercato, Casa, Armadio, Regali e la Vetrina Rarità della settimana. Solo zampette, mai soldi veri.
// Comprare usa le azioni dei moduli (buy, home.buy, wardrobe.buy/gift, duo.gift); la vetrina usa shop.buy.
import * as SH from '../features/shop.js';
import * as H from '../features/home.js';
import * as W from '../features/wardrobe.js';
import { GIFTS, MAX_PENDING, MAX_MESSAGE, pendingFrom } from '../features/duo.js';
import * as R from '../rarity.js';
import { itemSvg as wardSvg } from './wardrobe.js';

const INK = '#2b1838';
const st = { tab: 'vetrina', gift: null, msg: '', ok: '' };
const TABS = [['vetrina', 'Vetrina'], ['mercato', 'Mercato'], ['casa', 'Casa'], ['cortile', 'Cortile'], ['armadio', 'Armadio'], ['regali', 'Regali']];
// Reparti in più dei moduli (es. gym → Palestra): ui.shopTabs = [{ id, label, render(ui), bind(ui, el, run) }].
// Livelli (js/ui/levels.js): i reparti di una funzione ancora chiusa per il nido restano nascosti.
const TAB_LOCK = { vetrina: 'vetrina', casa: 'casa', cortile: 'cortile', regali: 'domanda', orto: 'orto', palestra: 'palestra', trucco: 'trucco' };
const tabOpen = (ui, k) => !(TAB_LOCK[k] && ui.lockOf && ui.lockOf(TAB_LOCK[k]));
const allTabs = (ui) => TABS.concat((ui.shopTabs || []).map(x => [x.id, x.label])).filter(([k]) => tabOpen(ui, k));
const extraTab = (ui, id) => (ui.shopTabs || []).find(x => x.id === id) || null;
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const CSS = `
.sh-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 44px 10px 0; }
.sh-top h2 { margin: 0 !important; }
.sh-coins { display: inline-flex; align-items: center; gap: 4px; background: linear-gradient(#fff9e8, #ffe7c0); color: #805438; border: 1px solid #e8c99e; box-shadow: 0 2px 0 #e3c8a9; border-radius: 99px; padding: 4px 12px 4px 8px; font-weight: 800; font-variant-numeric: tabular-nums; }
.sh-coins svg, .sh-price svg { width: 16px; height: 18px; }
.sh-price { display: inline-flex; align-items: center; gap: 3px; font-variant-numeric: tabular-nums; font-weight: 800; }
.sh-price s { color: var(--soft); font-weight: 700; margin-right: 2px; }
.sh-tabs { display: flex; gap: 6px; overflow-x: auto; margin: 0 -18px 12px; padding: 2px 18px 4px; scrollbar-width: none; }
.sh-tabs::-webkit-scrollbar { display: none; }
.sh-tabs button { flex: none; border: 1px solid #ead7d0; background: #fffaf3; box-shadow: 0 2px 0 rgba(111,65,75,.12); border-radius: 99px; padding: 0 14px; min-height: 39px; font-weight: 800; font-size: 14px; color: #62485c; }
.sh-tabs button.on { border-color: #b57082; background: #ffe1d8; color: #57354f; box-shadow: 0 2px 0 #d9a8a6; }
.sh-tabs button.vt { border-color: #ffd977; }
.sh-tabs button.vt.on { border-color: #ffc23d; background: #fff3d6; }
.sh-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 480px) { .sh-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.sh-card { border: 1px solid #e8d5cb; background: linear-gradient(160deg, #fffdf8, #fff1e9); border-radius: 20px; padding: 8px 10px 12px; display: grid; gap: 5px; position: relative; align-content: start; box-shadow: 0 3px 0 #e8d5cb, 0 8px 16px rgba(90,49,66,.07); }
.sh-card.r3 { border-color: #d9c8f7; background: linear-gradient(#faf6ff, var(--card)); }
.sh-card.r4 { border: 2px solid #ffc23d; background: linear-gradient(#fff8e0, var(--card)); box-shadow: 0 0 14px rgba(255,194,61,.35); }
.sh-art { height: 92px; border-radius: 14px; border: 1px solid rgba(229,194,184,.65); background: radial-gradient(circle at 50% 30%, #fffef7 0%, #ffe6dd 95%); display: grid; place-items: center; overflow: hidden; position: relative; }
.sh-art::after { content: ''; position: absolute; inset: auto 12% 6px; height: 9px; border-radius: 50%; background: rgba(96,59,68,.08); filter: blur(3px); pointer-events: none; }
.sh-art svg { width: 100%; height: 80px; position: relative; z-index: 1; filter: drop-shadow(0 3px 2px rgba(75,45,57,.15)); }
.sh-card.r4 .sh-art { background: radial-gradient(circle, #fff6c9, #fff 70%); }
.sh-card b { font-family: Fredoka, Nunito, sans-serif; font-size: 17px; line-height: 1.15; color: #563b52; }
.sh-card small { color: var(--soft); font-weight: 800; font-size: 13px; }
.sh-card .btn { min-height: 38px; font-size: 14px; padding: 0 10px; width: 100%; }
.sh-card .btn[disabled] { opacity: .45; }
.sh-btns { display: grid; gap: 6px; }
.sh-lim { position: absolute; top: 6px; left: 8px; z-index: 2; background: #56384f; color: #fff; border-radius: 99px; padding: 2px 8px; font-size: 11px; font-weight: 800; box-shadow: 0 2px 3px rgba(59,30,51,.18); }
.sh-hero { display: flex; gap: 12px; align-items: center; background: linear-gradient(130deg, #fff3d8, #ffe0db); border: 1px solid #efd6c9; box-shadow: 0 3px 0 #e9cfc5; border-radius: 20px; padding: 13px 14px; margin: 0 0 15px; }
.sh-hero svg { width: 46px; height: 46px; flex: none; }
.sh-hero p { margin: 0; line-height: 1.3; }
.sh-row { display: flex; align-items: center; gap: 10px; border: 1px solid #e9d8d0; background: linear-gradient(120deg, #fffdf8, #fff4ed); box-shadow: 0 2px 0 #ead7d0; border-radius: 16px; padding: 9px 10px; margin: 0 0 9px; }
.sh-row svg.ic { width: 40px; height: 40px; flex: none; }
.sh-row div { flex: 1; min-width: 0; }
.sh-row b { display: block; font-family: Fredoka, Nunito, sans-serif; font-size: 16px; }
.sh-row small { color: var(--soft); font-weight: 800; font-size: 13px; }
.sh-row .btn { min-height: 38px; font-size: 14px; padding: 0 12px; flex: none; }
.sh-gifts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.sh-gifts button { border: 1px solid #e9d8d0; background: linear-gradient(#fffdf8, #fff1eb); box-shadow: 0 2px 0 #e5cec8; border-radius: 16px; padding: 10px; display: grid; gap: 3px; justify-items: start; font: inherit; color: ${INK}; text-align: left; }
.sh-gifts button.on { border-color: var(--pink); background: var(--pinkp); }
.sh-gifts button[disabled] { opacity: .45; }
.sh-gifts b { font-family: Fredoka, Nunito, sans-serif; font-size: 15px; }
.sh-ok { background: #e3f6ea; color: #2f8a57; border-radius: 12px; padding: 8px 12px; font-weight: 800; }
.sh-link { margin-top: 12px; }
`;

const ACORN = (A) => `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;
const STAR_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fff" opacity=".6"/><path d="M20 6 L24 15.5 L34 16.4 L26.4 23 L28.7 33 L20 27.8 L11.3 33 L13.6 23 L6 16.4 L16 15.5Z" fill="#ffc23d" stroke="#2b1838" stroke-width="2" stroke-linejoin="round"/><circle cx="31" cy="8" r="2" fill="#ff8fa8"/><circle cx="8" cy="30" r="1.6" fill="#ff8fa8"/></svg>';
const GIFT_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="16" width="26" height="18" rx="3" fill="#ff8fa8" stroke="#2b1838" stroke-width="2"/><rect x="5" y="11" width="30" height="7" rx="2" fill="#ffb3c5" stroke="#2b1838" stroke-width="2"/><path d="M20 11 V34" stroke="#fff" stroke-width="3"/><path d="M20 11 C15 3 8 7 13 11 M20 11 C25 3 32 7 27 11" stroke="#2b1838" stroke-width="2" fill="none"/></svg>';
const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };

function homeSvg(ui, id) {
  const p = ui.A.itemPreview(id, Date.now(), ui.s && ui.s.tz);
  return `<svg viewBox="${p.viewBox}" aria-hidden="true">${p.markup}</svg>`;
}
const artOf = (ui, kind, id) => (kind === 'casa' ? homeSvg(ui, id) : wardSvg(id));
const rcls = (r) => `r${R.rank(r)}`;
const fmtDay = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); };

// ---------- i reparti ----------
function vetrina(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, t = ui.now();
  const sc = SH.showcase(s, t);
  const petHere = s.phase === 'pet' && s.pet && !s.pet.away;
  const cards = sc.items.map(x => {
    const own = SH.owned(s, x), short = x.price - s.coins;
    const price = `<span class="sh-price">${x.exclusive ? '' : `<s>${x.full}</s>`}${x.price} ${ACORN(A)}</span>`;
    let btns;
    if (own) btns = '<button type="button" class="btn alt" disabled>Ce l\'avete</button>';
    else if (short > 0) btns = `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`;
    else {
      btns = (x.giftOnly ? '' : `<button type="button" class="btn" data-sh-vt="${x.key}">Compra</button>`)
        + (x.kind === 'armadio' && petHere ? `<button type="button" class="btn ${x.giftOnly ? '' : 'alt'}" data-sh-vt="${x.key}" data-gift="1">Regalalo</button>` : '');
    }
    const lim = x.limited === 'week' ? 'Solo questa settimana' : x.limited === 'month' ? `Solo a ${MESI[sc.month - 1]}` : '';
    return `<div class="sh-card ${rcls(x.rarity)}">${lim ? `<span class="sh-lim">${lim}</span>` : ''}<div class="sh-art">${artOf(ui, x.kind, x.id)}</div>
      <b>${esc(x.name)}</b><span>${R.badge(x.rarity)}</span><small>${x.kind === 'casa' ? (H.isOut(x.id) ? 'Per il cortile' : 'Per la casa') : 'Per l\'armadio'} · ${price}</small><div class="sh-btns">${btns}</div></div>`;
  }).join('');
  return `<div class="sh-hero">${STAR_ICON}<p><b>Vetrina Rarità</b><br><span class="muted">Cambia ogni lunedì. Questa settimana fino a ${esc(fmtDay(sc.until))}. A volte compare un pezzo leggendario: non lasciatevelo scappare!</span></p></div>
    <div class="sh-grid">${cards}</div>
    <p class="muted" style="margin-top:10px">I pezzi rarissimi e leggendari si trovano solo qui, o per puro caso durante una passeggiata.</p>`;
}

function mercato(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, t = ui.now(), S = ui.S;
  const m = s.market;
  const rows = m ? m.items.map(it => {
    const f = S.goodOf(it.food);
    return `<div class="sh-row"><svg class="ic" viewBox="0 0 40 40" aria-hidden="true">${A.FOOD_ICONS[it.food]}</svg><div><b>${esc(f.label)}</b><small>${it.deal ? 'Offerta di oggi · ' : ''}${it.stock ? `ne restano ${it.stock}` : 'esaurito'} · in dispensa ${s.pantry[it.food] || 0}</small></div>
      <button type="button" class="btn alt" data-sh-buy="${it.food}" ${it.stock && s.coins >= it.price ? '' : 'disabled'}><span class="sh-price">${it.price} ${ACORN(A)}</span></button></div>`;
  }).join('') : '<p class="muted">Il mercatino apre a breve.</p>';
  return `<h3 style="margin-top:0">Il mercatino di oggi</h3>${rows}<h3>Sempre disponibile</h3>${stapleRow(ui, t)}
    <button type="button" class="btn alt wide sh-link" data-sh-food="1">Apri la dispensa</button>`;
}
function stapleRow(ui, t) {
  const s = ui.s, A = ui.A, S = ui.S, f = S.FOODS[SH.STAPLE.food];
  if (SH.canRescue(s, t)) {
    return `<div class="sh-row"><svg class="ic" viewBox="0 0 40 40" aria-hidden="true">${A.FOOD_ICONS[SH.STAPLE.food]}</svg><div><b>La mela della nonna</b><small>La dispensa è vuota e le zampette non bastano: la nonna ve la regala.</small></div>
      <button type="button" class="btn" data-sh-staple="1">Grazie nonna!</button></div>`;
  }
  const left = SH.stapleLeft(s, t);
  return `<div class="sh-row"><svg class="ic" viewBox="0 0 40 40" aria-hidden="true">${A.FOOD_ICONS[SH.STAPLE.food]}</svg><div><b>${f.label} di scorta</b><small>${left > 0 ? `Ne restano ${left} per oggi` : 'Finite per oggi, domani ce ne sono altre'} · in dispensa ${s.pantry[SH.STAPLE.food] || 0}</small></div>
    <button type="button" class="btn alt" data-sh-staple="1" ${left > 0 && s.coins >= SH.STAPLE.price ? '' : 'disabled'}><span class="sh-price">${SH.STAPLE.price} ${ACORN(A)}</span></button></div>`;
}

function casa(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, h = H.layoutOf(s);
  const ids = Object.keys(H.ITEMS).filter(id => H.inCatalog(id) && !H.isOut(id) && H.ITEMS[id].price > 0)
    .sort((a, b) => R.rank(H.rarityOf(a)) - R.rank(H.rarityOf(b)) || H.ITEMS[a].price - H.ITEMS[b].price);
  const card = (id) => {
    const d = H.ITEMS[id], n = (h.owned && h.owned[id]) || 0, full = n >= d.max, short = d.price - s.coins, r = H.rarityOf(id);
    const btn = full ? `<button type="button" class="btn alt" disabled>${d.max === 1 ? 'Ce l\'avete' : 'Bastano così'}</button>`
      : short > 0 ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
        : `<button type="button" class="btn" data-sh-home="${id}">Compra</button>`;
    return `<div class="sh-card ${rcls(r)}"><div class="sh-art">${homeSvg(ui, id)}</div><b>${esc(d.name)}</b><span>${R.badge(r)}</span>
      <small><span class="sh-price">${d.price} ${ACORN(A)}</span>${n ? ` · ne avete ${n}` : ''}</small>${btn}</div>`;
  };
  const looks = [...Object.entries(H.WALLS).map(([id, d]) => [id, d, 'carta da parati', (h.walls || []).includes(id)]), ...Object.entries(H.FLOORS).map(([id, d]) => [id, d, 'pavimento', (h.floors || []).includes(id)])]
    .filter(([, d]) => d.price > 0)
    .map(([id, d, what, own]) => `<div class="sh-row"><div><b>${esc(d.name)}</b><small>${what} · ${R.badge(R.ofItem(d))}</small></div>${own ? '<button type="button" class="btn alt" disabled>Ce l\'avete</button>' : `<button type="button" class="btn alt" data-sh-home="${id}" ${s.coins >= d.price ? '' : 'disabled'}><span class="sh-price">${d.price} ${ACORN(A)}</span></button>`}</div>`).join('');
  return `<p class="muted" style="margin-top:0">Quello che comprate finisce subito nella stanza (o in cantina).</p><div class="sh-grid">${ids.map(card).join('')}</div>
    <h3>Pareti e pavimenti</h3>${looks}
    <button type="button" class="btn alt wide sh-link" data-sh-open="home">Apri la casa e sistemala</button>`;
}

// Il cortile: le cose da mettere fuori (finiscono subito in cortile).
function cortile(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc;
  const ids = Object.keys(H.ITEMS).filter(id => H.inCatalog(id) && H.isOut(id) && H.ITEMS[id].price > 0)
    .sort((a, b) => R.rank(H.rarityOf(a)) - R.rank(H.rarityOf(b)) || H.ITEMS[a].price - H.ITEMS[b].price);
  const card = (id) => {
    const d = H.ITEMS[id], n = H.ownedN(s, id), full = n >= d.max, short = d.price - s.coins, r = H.rarityOf(id), why = !full && H.lockedWhy(s, id);
    const btn = full ? `<button type="button" class="btn alt" disabled>${d.max === 1 ? 'Ce l\'avete' : 'Bastano così'}</button>`
      : why ? `<button type="button" class="btn alt" disabled>Ancora chiusa</button>`
        : short > 0 ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
          : `<button type="button" class="btn" data-sh-home="${id}">Compra</button>`;
    return `<div class="sh-card ${rcls(r)}"><div class="sh-art">${homeSvg(ui, id)}</div><b>${esc(d.name)}</b><span>${R.badge(r)}</span>
      <small><span class="sh-price">${d.price} ${ACORN(A)}</span>${n ? ` · ne avete ${n}` : ''}</small>${why ? `<small>${esc(why)}</small>` : ''}${btn}</div>`;
  };
  return `<p class="muted" style="margin-top:0">Per il cortile accanto alla casa: quello che comprate va subito fuori (o in cantina).</p><div class="sh-grid">${ids.map(card).join('')}</div>
    <button type="button" class="btn alt wide sh-link" data-sh-open="cortile">Vai in cortile e sistemalo</button>`;
}

function armadio(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, t = ui.now(), w = W.wardrobeOf(s);
  const petHere = s.phase === 'pet' && s.pet && !s.pet.away;
  const ids = Object.keys(W.ITEMS).filter(id => W.inCatalog(id))
    .sort((a, b) => R.rank(W.rarityOf(a)) - R.rank(W.rarityOf(b)) || W.ITEMS[a].price - W.ITEMS[b].price);
  const card = (id) => {
    const d = W.ITEMS[id], o = w.owned[id], r = W.rarityOf(id), short = d.price - s.coins;
    let btns;
    if (o) btns = '<button type="button" class="btn alt" disabled>Nell\'armadio</button>';
    else if (!W.inShop(s, t, id)) btns = `<button type="button" class="btn alt" disabled>${esc(W.seasonNote(id))}</button>`;
    else if (short > 0) btns = `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`;
    else btns = (d.gift ? '' : `<button type="button" class="btn" data-sh-ward="${id}">Compra</button>`)
      + (petHere ? `<button type="button" class="btn ${d.gift ? '' : 'alt'}" data-sh-ward="${id}" data-gift="1">Regalalo</button>` : '');
    return `<div class="sh-card ${rcls(r)}"><div class="sh-art">${wardSvg(id)}</div><b>${esc(d.name)}</b><span>${R.badge(r)}</span>
      <small><span class="sh-price">${d.price} ${ACORN(A)}</span>${d.gift ? ' · solo da regalare' : d.season ? ' · di stagione' : ''}</small><div class="sh-btns">${btns}</div></div>`;
  };
  return `<p class="muted" style="margin-top:0">Un regalo lo rende felicissimo, e si ricorda di chi gliel'ha fatto.</p><div class="sh-grid">${ids.map(card).join('')}</div>
    <button type="button" class="btn alt wide sh-link" data-sh-open="wardrobe">Apri l'armadio e vestilo</button>`;
}

function regali(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc;
  const partner = ui.partnerId();
  const can = !!partner && s.phase === 'pet' && !!s.pet;
  const pend = pendingFrom(s, ui.me.pid).length;
  const list = GIFTS.map(g => `<button type="button" data-sh-gpick="${g.id}" class="${st.gift === g.id ? 'on' : ''}" ${can && s.coins >= g.cost ? '' : 'disabled'}><b>${esc(g.label)}</b>${R.badge(g.rarity)}<span class="sh-price">${g.cost} ${ACORN(A)}</span></button>`).join('');
  const who = partner ? esc(ui.player(partner).name) : 'l\'altra persona';
  return `<div class="sh-hero">${GIFT_ICON}<p><b>Un regalo a sorpresa per ${who}</b><br><span class="muted">Lo tiene ${esc((s.pet && s.pet.name) || 'il cucciolo')} e lo consegna appena apre Nido.</span></p></div>
    ${can ? '' : '<p class="muted">Serve il cucciolo e serve anche l\'altra persona nel nido.</p>'}
    <div class="sh-gifts">${list}</div>
    ${st.gift ? `<label for="shMsg" style="display:block;margin-top:12px"><b>Un messaggio (se vuoi)</b></label><input type="text" id="shMsg" maxlength="${MAX_MESSAGE}" placeholder="Per te, con amore…" style="width:100%">
    <button type="button" class="btn wide" data-sh-gift="1" style="margin-top:8px" ${pend >= MAX_PENDING ? 'disabled' : ''}>Affidalo al cucciolo</button>` : ''}
    ${pend ? `<p class="muted">In consegna: ${pend} su ${MAX_PENDING}.</p>` : ''}`;
}

// ---------- il foglio ----------
function openShop(ui, tab) {
  const s = ui.s;
  if (!s) return;
  if (tab && allTabs(ui).some(([k]) => k === tab)) st.tab = tab;
  if (!tabOpen(ui, st.tab)) st.tab = 'mercato';
  const A = ui.A, esc = ui.esc;
  const body = { vetrina, mercato, casa, cortile, armadio, regali }[st.tab] || (extraTab(ui, st.tab) || {}).render || vetrina;
  let html = '';
  try { html = body(ui); } catch (err) { console.error(err); html = '<p class="muted">Il negozio è chiuso un attimo, riprovate.</p>'; }
  const msg = st.msg, ok = st.ok; st.msg = ''; st.ok = '';
  ui.openSheet(`<div class="sh-top"><h2>Negozio</h2><span class="sh-coins">${ACORN(A)} ${s.coins}</span></div>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}${ok ? `<p class="sh-ok">${ok}</p>` : ''}
    <div class="sh-tabs">${allTabs(ui).map(([k, l]) => `<button type="button" data-sh-tab="${k}" class="${k === st.tab ? 'on' : ''} ${k === 'vetrina' ? 'vt' : ''}">${k === 'vetrina' ? '★ ' : ''}${l}</button>`).join('')}</div>
    ${html}`, 'shop');
  bind(ui);
}
function reopen(ui, msg, ok) {
  const B = document.getElementById('sheetBody');
  const panel = B && B.closest('.panel'), top = panel ? panel.scrollTop : 0;
  if (msg) st.msg = msg;
  if (ok) st.ok = ok;
  openShop(ui);
  if (panel) panel.scrollTop = top;
}

function bind(ui) {
  const B = document.getElementById('sheetBody');
  const on = (sel, fn) => B.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => fn(b)));
  const run = async (b, type, args, done) => {
    b.disabled = true;
    const r = await ui.act(type, args);
    if (!r) { reopen(ui); return; }
    if (!r.ok) { ui.sfx.no(); reopen(ui, r.say); return; }
    ui.sfx.coin();
    reopen(ui, '', done(r) || '');
  };
  on('[data-sh-tab]', b => { ui.sfx.tap(); st.tab = b.dataset.shTab; st.gift = null; openShop(ui); });
  on('[data-sh-vt]', b => run(b, 'shop.buy', { key: b.dataset.shVt, gift: !!b.dataset.gift }, (r) => {
    const x = SH.byKey(r.key);
    if (r.gift) { ui.react(r); ui.hearts(4); }
    if (R.rank(r.rarity) >= 4) { ui.hearts(3); ui.sparkle(195, 300, '#ffc23d'); ui.sfx.love(); }
    if (x && x.kind === 'casa') ui.redrawRoom();
    return x ? `${R.badge(r.rarity)} ${ui.esc(x.name)}: ${x.kind === 'casa' ? (H.isOut(x.id) ? 'è già in cortile!' : 'è già nella stanza!') : r.gift ? 'regalato, lo indossa subito!' : 'è nell\'armadio.'}` : 'Comprato!';
  }));
  on('[data-sh-buy]', b => run(b, 'buy', { food: b.dataset.shBuy }, () => `${ui.esc(ui.S.FOODS[b.dataset.shBuy].label)} nella dispensa.`));
  on('[data-sh-staple]', b => run(b, 'shop.staple', {}, (r) => (r.free ? 'La nonna vi ha mandato una mela!' : 'Una mela in più nella dispensa.')));
  on('[data-sh-home]', b => run(b, 'home.buy', { id: b.dataset.shHome }, (r) => {
    ui.redrawRoom();
    const d = H.ITEMS[r.id] || H.WALLS[r.id] || H.FLOORS[r.id];
    return d ? `${ui.esc(d.name)}: ${r.kind === 'item' ? (r.uid ? (r.out ? 'è già in cortile!' : 'è già nella stanza!') : 'è in cantina.') : 'messo subito!'}` : 'Comprato!';
  }));
  on('[data-sh-ward]', b => run(b, b.dataset.gift ? 'wardrobe.gift' : 'wardrobe.buy', { id: b.dataset.shWard }, (r) => {
    if (b.dataset.gift) { ui.react(r); ui.hearts(4); }
    return `${ui.esc(W.ITEMS[r.id].name)}: ${b.dataset.gift ? 'regalato, lo indossa subito!' : 'è nell\'armadio.'}`;
  }));
  on('[data-sh-gpick]', b => { ui.sfx.pop(); st.gift = st.gift === b.dataset.shGpick ? null : b.dataset.shGpick; openShop(ui); });
  on('[data-sh-gift]', b => {
    const mt = document.getElementById('shMsg');
    const kind = st.gift;
    run(b, 'duo.gift', { kind, message: (mt && mt.value) || '' }, () => { st.gift = null; return 'Il regalo è al sicuro: lo consegna lui!'; });
  });
  on('[data-sh-food]', () => { ui.sfx.tap(); ui.openFood(); });
  const ex = extraTab(ui, st.tab); // reparto di un altro modulo
  if (ex && ex.bind) { try { ex.bind(ui, B, run); } catch (err) { console.error(err); } }
  on('[data-sh-open]', b => {
    ui.sfx.tap();
    ui.closeSheet();
    if (b.dataset.shOpen === 'cortile') { if (ui.yardGo) ui.yardGo('yard'); return; }
    const el = document.getElementById(b.dataset.shOpen === 'home' ? 'homeBtn' : 'wardrobeBtn');
    if (el) el.click();
  });
}

export default {
  id: 'shop',
  games: [],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'shop-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openShop = (tab) => openShop(ui, tab);
    const c = document.getElementById('coins');
    if (c) c.addEventListener('click', () => { if (!ui.s) return; ui.sfx.tap(); openShop(ui); });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    if (sheetKind() === 'shop' && !mine) reopen(ui);
    if (mine || ev.type !== 'shop.buy') return;
    const x = SH.byKey(r.key);
    if (!x) return;
    ui.toastBy(ev.by, `ha preso in vetrina ${x.name.toLowerCase()}`);
    if (x.kind === 'casa') ui.redrawRoom();
    if (R.rank(r.rarity) >= 4) { ui.hearts(3); ui.sfx.love(); }
  },
  // Nel foglio "Cibo": la mela di scorta sempre disponibile e la strada per il negozio.
  foodSection(ui) {
    const s = ui.s;
    if (!s) return '';
    return `<h3>Sempre disponibile</h3>${stapleRow(ui, ui.now())}<button type="button" class="btn alt wide" data-sh-goshop="1" style="margin-top:6px">Vai al negozio</button>`;
  },
  bindFood(ui, el) {
    el.querySelectorAll('[data-sh-staple]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await ui.act('shop.staple', {});
      if (r && r.ok) { ui.sfx.coin(); if (r.free) ui.toast('La nonna vi ha mandato una mela!', '#ffc23d'); } else if (r) { ui.say(r.say); ui.sfx.no(); }
      ui.openFood();
    }));
    el.querySelectorAll('[data-sh-goshop]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); openShop(ui, 'mercato'); }));
  },
  diary(ui) {
    const s = ui.s, sc = SH.showcase(s, ui.now());
    const best = sc.items.slice().sort((a, b) => R.rank(b.rarity) - R.rank(a.rarity))[0];
    if (!best) return '';
    return `<h3>Negozio</h3><p class="muted">In Vetrina Rarità questa settimana: ${ui.esc(best.name.toLowerCase())} ${R.badge(best.rarity)}. Toccate le zampette in alto per entrare.</p>`;
  },
};
