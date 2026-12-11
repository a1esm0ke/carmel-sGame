// Modulo "home": arredare la stanza. Negozio, cantina, pareti e la modalità "Sistema la stanza".
// In cortile (tappa 22) lo stesso foglio e lo stesso "Sistema" lavorano sulla disposizione del cortile (s.home.out).
import * as H from '../features/home.js';
import * as R from '../rarity.js';

const st = {
  tab: 'negozio', cat: 'cucce', catOut: 'giardino', editOut: false,
  edit: false, sel: null, drag: null, chip: null,
  // vita del cucciolo in casa (solo grafica)
  nextVisit: 0, nextNudge: 0, visit: null, perch: null, ownBusy: false,
  lastMoveToast: 0,
};

const CSS = `
.hm-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 44px 12px 0; }
.hm-top h2 { margin: 0 !important; }
.hm-coins { display: inline-flex; align-items: center; gap: 4px; background: #fff3d6; color: #8a5a3c; border-radius: 99px; padding: 4px 12px 4px 8px; font-weight: 800; font-variant-numeric: tabular-nums; }
.hm-coins svg, .hm-price svg { width: 16px; height: 18px; }
.hm-edit { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; margin: 0 0 14px; background: var(--pink); color: #fff; font-family: Fredoka, Nunito, sans-serif; font-size: 19px; box-shadow: 0 4px 0 #e2708c; }
.hm-edit:active { transform: translateY(2px); box-shadow: 0 2px 0 #e2708c; }
.hm-edit svg { width: 26px; height: 26px; }
.hm-cats { display: flex; gap: 6px; overflow-x: auto; margin: 0 -18px 12px; padding: 2px 18px 4px; scrollbar-width: none; }
.hm-cats::-webkit-scrollbar { display: none; }
.hm-cats button { flex: none; border: 2px solid var(--line); background: #fff; border-radius: 99px; padding: 0 12px; min-height: 36px; font-weight: 800; font-size: 14px; }
.hm-cats button.on { border-color: var(--pink); background: var(--pinkp); }
.hm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 480px) { .hm-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.hm-card { border: 1px solid var(--line); background: var(--card); border-radius: 18px; padding: 8px 10px 10px; display: grid; gap: 4px; position: relative; }
.hm-card .hm-art { height: 84px; border-radius: 12px; background: linear-gradient(#ffeef2, #fff); display: grid; place-items: center; overflow: hidden; }
.hm-card .hm-art svg { width: 100%; height: 76px; }
.hm-card b { font-family: Fredoka, Nunito, sans-serif; font-size: 16px; line-height: 1.15; }
.hm-card small { color: var(--soft); font-weight: 800; font-size: 13px; }
.hm-card .btn { min-height: 38px; font-size: 14px; padding: 0 10px; width: 100%; }
.hm-card .btn[disabled] { opacity: .45; }
.hm-badge { position: absolute; top: 6px; right: 8px; background: var(--ink); color: #fff; border-radius: 99px; padding: 0 8px; font-size: 12px; font-weight: 800; }
.hm-badge.use { background: #2fa36b; }
.hm-price { display: inline-flex; align-items: center; gap: 3px; font-variant-numeric: tabular-nums; }
.hm-sw .hm-art svg { height: 84px; }
.hm-card.on { box-shadow: 0 0 0 3px var(--pink); }
.hm-empty { text-align: center; padding: 18px 8px; color: var(--soft); font-weight: 800; }
.hm-empty svg { width: 64px; height: 64px; display: block; margin: 0 auto 6px; }
#bar button.hm-on { background: var(--pinkp); }
.hm-pop { animation: hmPop .35s ease-out; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes hmPop { 0% { transform: scale(.6); opacity: .2; } 70% { transform: scale(1.08); } 100% { transform: scale(1); } }
.hm-float { animation: hmFloat 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
@keyframes hmFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
`;

const ACORN = (A) => `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;
const HOUSE_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 34 V18 L20 8 L32 18 V34Z" fill="#fff" opacity=".35"/><path d="M14 28 l6 -6 6 6 M20 22 v12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 6 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8z" fill="#ffc23d"/></svg>';

const ART_NOW = () => Date.now();
// Il posto che si vede: la stanza o il cortile (ui.place, vedi js/ui/yard.js).
const outside = (ui) => ui.place === 'yard';
const layout = (ui) => (outside(ui) ? H.outOf(ui.s) : H.layoutOf(ui.s));
const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };

function previewSvg(ui, id) {
  const p = ui.A.itemPreview(id, ART_NOW(), ui.s && ui.s.tz);
  return `<svg viewBox="${p.viewBox}" aria-hidden="true">${p.markup}</svg>`;
}
function wallSvg(ui, id) {
  return `<svg viewBox="0 236 150 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ui.A.wallMarkup(id)}</svg>`;
}
function floorSvg(ui, id) {
  return `<svg viewBox="0 426 150 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ui.A.floorMarkup(id)}</svg>`;
}

// ---------- il foglio "La casa" ----------
function openHome(ui, msg = '') {
  const s = ui.s;
  if (!s) return;
  const out = outside(ui);
  if (ui.lockGate && ui.lockGate(out ? 'cortile' : 'casa')) return; // livelli (js/ui/levels.js): ancora chiusa, si vede il lucchetto
  const h = layout(ui), A = ui.A, esc = ui.esc;
  const coins = s.coins || 0;
  const inv = Object.keys(H.ITEMS).filter(id => !!H.ITEMS[id].out === out && H.spare(h, id) > 0);
  const tabs = [['negozio', 'Negozio'], ['cantina', `In cantina${inv.length ? ` (${inv.reduce((n, id) => n + H.spare(h, id), 0)})` : ''}`]].concat(out ? [] : [['pareti', 'Pareti e pavimenti']]);
  if (out && st.tab === 'pareti') st.tab = 'negozio';
  const cat = out ? st.catOut : st.cat;
  let body = '';
  if (st.tab === 'negozio') {
    const cats = (out ? H.OUT_CATS : H.CATS).map(c => `<button type="button" data-cat="${c.id}" class="${c.id === cat ? 'on' : ''}">${esc(c.label)}</button>`).join('');
    const cards = Object.entries(H.ITEMS).filter(([id, d]) => !!d.out === out && d.cat === cat && (!d.vetrina || (h.owned && h.owned[id]))).map(([id, d]) => {
      const n = (h.owned && h.owned[id]) || 0;
      const full = n >= d.max;
      const short = d.price - coins;
      const why = !full && H.lockedWhy(s, id);
      const btn = full
        ? `<button type="button" class="btn alt" disabled>${d.max === 1 ? 'Ce l\'avete' : 'Bastano così'}</button>`
        : why ? `<small>${esc(why)}</small><button type="button" class="btn alt" disabled>Ancora chiusa</button>`
        : short > 0
          ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
          : `<button type="button" class="btn" data-buy="${id}"><span class="hm-price">Compra · ${d.price} ${ACORN(A)}</span></button>`;
      const spare = H.spare(h, id);
      const put = spare > 0 ? `<button type="button" class="btn alt" data-put="${id}">${out ? 'Metti in cortile' : 'Metti nella stanza'}</button>` : '';
      return `<div class="hm-card">${n ? `<span class="hm-badge">${n === 1 ? 'ne avete 1' : `ne avete ${n}`}</span>` : ''}
        <div class="hm-art">${previewSvg(ui, id)}</div>
        <b>${esc(d.name)}</b><span>${R.badge(H.rarityOf(id))}</span><small>${d.vetrina ? 'Dalla Vetrina Rarità' : d.price ? `<span class="hm-price">${d.price} ${ACORN(A)}</span>` : 'C\'era già'}</small>${d.vetrina && !full ? '' : btn}${put}</div>`;
    }).join('');
    body = `<div class="hm-cats">${cats}</div><div class="hm-grid">${cards}</div>
      <button type="button" class="btn alt wide" data-goshop="${out ? 'cortile' : 'casa'}" style="margin-top:14px">${out ? 'Il cortile anche nel Negozio' : 'Le rarità sono nella Vetrina del Negozio'}</button>`;
  } else if (st.tab === 'cantina') {
    body = inv.length
      ? `<p class="muted">Le cose messe via aspettano qui. Tiratele fuori quando volete.</p><div class="hm-grid">${inv.map(id => {
        const d = H.ITEMS[id];
        const n = H.spare(h, id);
        return `<div class="hm-card">${n > 1 ? `<span class="hm-badge">×${n}</span>` : ''}<div class="hm-art">${previewSvg(ui, id)}</div><b>${esc(d.name)}</b>
          <button type="button" class="btn" data-put="${id}">${out ? 'Metti in cortile' : 'Metti nella stanza'}</button></div>`;
      }).join('')}</div>`
      : `<div class="hm-empty"><svg viewBox="0 0 64 64"><rect x="10" y="24" width="44" height="30" rx="5" fill="#e2b07a"/><path d="M8 24 l6 -10 h36 l6 10z" fill="#c98a4a"/><rect x="26" y="32" width="12" height="6" rx="3" fill="#fff6e6"/></svg>La cantina è vuota.<br>Quello che mettete via finisce qui.</div>`;
  } else {
    const look = (T, list, cur, kind, svg) => Object.entries(T).map(([id, d]) => {
      const owned = (list || []).includes(id);
      const on = cur === id;
      const short = d.price - coins;
      const btn = on ? `<button type="button" class="btn alt" disabled>In uso</button>`
        : owned ? `<button type="button" class="btn alt" data-${kind}="${id}">Usa</button>`
          : short > 0 ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
            : `<button type="button" class="btn" data-buy="${id}"><span class="hm-price">Compra · ${d.price} ${ACORN(A)}</span></button>`;
      return `<div class="hm-card hm-sw ${on ? 'on' : ''}">${on ? '<span class="hm-badge use">in uso</span>' : ''}<div class="hm-art">${svg(ui, id)}</div><b>${esc(d.name)}</b><span>${R.badge(H.rarityOf(id))}</span>${btn}</div>`;
    }).join('');
    body = `<h3>Carta da parati</h3><div class="hm-grid">${look(H.WALLS, h.walls, h.wall, 'wall', wallSvg)}</div>
      <h3>Pavimento</h3><div class="hm-grid">${look(H.FLOORS, h.floors, h.floor, 'floor', floorSvg)}</div>`;
  }
  ui.openSheet(`<div class="hm-top"><h2>${out ? 'Il cortile' : 'La casa'}</h2><span class="hm-coins">${ACORN(A)} ${coins}</span></div>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <button type="button" class="btn hm-edit" id="hmEdit">${HOUSE_ICON}${out ? 'Sistema il cortile' : 'Sistema la stanza'}</button>
    <div class="tabs">${tabs.map(([k, l]) => `<button type="button" data-tab="${k}" class="${k === st.tab ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    ${body}`, 'home');
  bindSheet(ui);
}

function bindSheet(ui) {
  const B = document.getElementById('sheetBody');
  const reopen = (msg) => {
    const p = B.closest('.panel'), top = p ? p.scrollTop : 0;
    openHome(ui, msg);
    if (p) p.scrollTop = top;
  };
  B.querySelector('#hmEdit').addEventListener('click', () => { ui.sfx.tap(); startEdit(ui, null); });
  B.querySelectorAll('[data-goshop]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); if (ui.openShop) ui.openShop(b.dataset.goshop); }));
  B.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); st.tab = b.dataset.tab; openHome(ui); }));
  B.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
    ui.sfx.tap(); if (outside(ui)) st.catOut = b.dataset.cat; else st.cat = b.dataset.cat;
    const row = B.querySelector('.hm-cats'), x = row ? row.scrollLeft : 0;
    openHome(ui);
    const row2 = document.querySelector('#sheetBody .hm-cats');
    if (row2) row2.scrollLeft = x;
  }));
  B.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const id = b.dataset.buy;
    const r = await ui.act('home.buy', { id });
    if (!r) { reopen(); return; }
    if (!r.ok) { ui.sfx.no(); reopen(r.say); return; }
    ui.sfx.coin();
    if (r.kind === 'item' && r.uid) {
      ui.toast(`Ecco ${ui.esc(H.ITEMS[id].un)}! Trascina con il dito per sistemare`, '#ffc23d');
      startEdit(ui, r.uid);
      petNotices(ui, r.uid, true);
    } else {
      ui.toast(r.kind === 'wall' ? 'Carta da parati nuova!' : r.kind === 'floor' ? 'Pavimento nuovo!' : 'Comprato!', '#ffc23d');
      petLoves(ui);
      reopen();
    }
  }));
  B.querySelectorAll('[data-put]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await ui.act('home.place', { id: b.dataset.put, out: outside(ui) });
    if (!r) { reopen(); return; }
    if (!r.ok) { ui.sfx.no(); reopen(r.say); return; }
    ui.sfx.pop();
    startEdit(ui, r.uid);
    petNotices(ui, r.uid, false);
  }));
  for (const kind of ['wall', 'floor']) {
    B.querySelectorAll(`[data-${kind}]`).forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await ui.act(kind === 'wall' ? 'home.setWall' : 'home.setFloor', { id: b.dataset[kind] });
      if (r && !r.ok) { ui.sfx.no(); reopen(r.say); return; }
      if (r) { ui.sfx.pop(); petLoves(ui); }
      reopen();
    }));
  }
}

// ---------- "Sistema la stanza" ----------
function itemAt(h, pt) {
  const L = H.layers(h.items);
  const order = [...L.floor].reverse().concat([...L.rug].reverse(), [...L.wall].reverse(), [...L.window].reverse());
  for (const it of order) {
    const b = H.absBox(it), d = H.ITEMS[it.id];
    const pad = (b.x1 - b.x0) < 50 ? 10 : 4;
    // le tende: si prendono dai lati, non dal vetro in mezzo
    if (d.zone === 'window' && pt.x > it.x - 36 && pt.x < it.x + 36 && pt.y > it.y - 70) continue;
    if (pt.x > b.x0 - pad && pt.x < b.x1 + pad && pt.y > b.y0 - pad && pt.y < b.y1 + pad) return it;
  }
  return null;
}

function editHint(ui) {
  if (!st.edit) return;
  const h = layout(ui);
  const it = st.sel && h.items.find(i => i.uid === st.sel);
  if (!it) { ui.setHint('Tocca un mobile e trascinalo col dito'); return; }
  const d = H.ITEMS[it.id];
  ui.setHint(d.pool ? `${d.name}: sta nella piscinetta` : d.zone === 'window' ? `${d.name}: stanno alla finestra` : d.zone === 'wall' ? (d.out ? `${d.name}: si appende alla staccionata` : `${d.name}: si appende al muro`) : d.out ? `${d.name}: trascinalo sul prato` : `${d.name}: trascinalo sul pavimento`);
}

function startEdit(ui, selUid) {
  ui.closeSheet();
  if (st.edit) { st.sel = selUid; editHint(ui); return; }
  stopPetVisit(ui);
  st.edit = true; st.sel = selUid; st.drag = null; st.chip = null; st.editOut = outside(ui);
  const stage = document.getElementById('stage');
  ui.capture({
    hint: 'Tocca un mobile e trascinalo col dito',
    down(pt, e) {
      if (!ui.s) return;
      const h = layout(ui);
      if (st.drag && st.drag.pending) return;
      const c = st.chip;
      if (c && pt.x > c.x0 && pt.x < c.x1 && pt.y > c.y0 && pt.y < c.y1) {
        storeItem(ui, c.uid);
        return;
      }
      const it = itemAt(h, pt);
      if (!it) { st.sel = null; editHint(ui); return; }
      st.sel = it.uid;
      st.drag = { uid: it.uid, id: it.id, ox: pt.x - it.x, oy: pt.y - it.y, x: it.x, y: it.y, x0: it.x, y0: it.y, sx: pt.x, sy: pt.y, moved: false, pending: false };
      ui.view.homeHide = it.uid;
      try { stage.setPointerCapture(e.pointerId); } catch { /* già rilasciato */ }
      ui.sfx.tap();
      editHint(ui);
    },
    move(pt) {
      const g = st.drag;
      if (!g || g.pending) return;
      if (!g.moved && Math.hypot(pt.x - g.sx, pt.y - g.sy) < 5) return;
      g.moved = true;
      const p = H.clampPos(g.id, pt.x - g.ox, pt.y - g.oy);
      g.x = p.x; g.y = p.y;
    },
    up() {
      const g = st.drag;
      if (!g || g.pending) return;
      if (!g.moved || (g.x === g.x0 && g.y === g.y0)) { dropDrag(ui); return; }
      g.pending = true;
      ui.sfx.pop();
      ui.sparkle(g.x, g.y - 10, '#ff8fa8');
      ui.act('home.place', { uid: g.uid, x: g.x, y: g.y, out: st.editOut }, true).then(r => {
        dropDrag(ui);
        if (r && !r.ok) ui.say(r.say);
      });
    },
    end() {
      const changed = st.edit;
      st.edit = false; st.sel = null; st.chip = null;
      dropDrag(ui);
      document.getElementById('homeBtn')?.classList.remove('hm-on');
      if (changed) {
        ui.toast(st.editOut ? 'Il cortile è sistemato!' : 'La stanza è sistemata!', '#ff8fa8');
        petLoves(ui);
      }
    },
  });
  document.getElementById('homeBtn')?.classList.add('hm-on');
  editHint(ui);
}

function dropDrag(ui) {
  st.drag = null;
  ui.view.homeHide = null;
}

async function storeItem(ui, uid) {
  const h = layout(ui);
  const it = h.items.find(i => i.uid === uid);
  if (!it) return;
  const b = H.absBox(it);
  const r = await ui.act('home.store', { uid, out: st.editOut }, true);
  if (!r) return;
  if (!r.ok) { ui.sfx.no(); ui.say(r.say, 2600); if (r.anim) ui.setAnim(r.anim, 1400); return; }
  ui.sfx.pop();
  ui.fxAdd(`<g transform="translate(${(b.x0 + b.x1) / 2} ${(b.y0 + b.y1) / 2})"><g class="fx-up"><text text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="16" fill="#2b1838">in cantina!</text></g></g>`, ui.G.fx2, 1100);
  st.sel = null;
  editHint(ui);
}

// Il disegno sopra la stanza mentre sistemate: contorni, l'oggetto che si trascina, "metti via".
function editOverlay(ui) {
  const h = layout(ui);
  let out = '';
  const g = st.drag;
  if (g && g.moved) {
    const zone = H.ITEMS[g.id].zone;
    if (zone === 'wall' && H.ITEMS[g.id].out) out += `<rect x="0" y="${H.YARD.fenceTop}" width="390" height="${428 - H.YARD.fenceTop}" fill="#fff" opacity=".2"/>`;
    else if (zone === 'wall') out += '<rect x="0" y="0" width="390" height="428" fill="#fff" opacity=".16"/>';
    else if (zone === 'floor' || zone === 'rug') out += '<rect x="0" y="430" width="390" height="130" fill="#fff" opacity=".18"/>';
  }
  for (const it of h.items) {
    if (g && it.uid === g.uid) continue;
    const b = H.absBox(it);
    const sel = it.uid === st.sel;
    out += `<rect x="${b.x0 - 4}" y="${b.y0 - 4}" width="${b.x1 - b.x0 + 8}" height="${b.y1 - b.y0 + 8}" rx="12" fill="${sel ? '#ff8fa8' : 'none'}" fill-opacity=".14" stroke="${sel ? '#ff8fa8' : '#2b1838'}" stroke-opacity="${sel ? 1 : .28}" stroke-width="${sel ? 3 : 2}" stroke-dasharray="${sel ? '8 5' : '5 6'}"/>`;
  }
  if (g) {
    const lift = g.moved && !g.pending ? -4 : 0;
    const b = H.absBox({ id: g.id, x: g.x, y: g.y });
    if (H.ITEMS[g.id].zone !== 'wall' && H.ITEMS[g.id].zone !== 'window') out += `<ellipse cx="${g.x}" cy="${g.y + 2}" rx="${(b.x1 - b.x0) / 2}" ry="6" fill="#2b1838" opacity=".12"/>`;
    out += `<g transform="translate(${g.x} ${g.y + lift})" opacity="${g.pending ? 1 : .95}">${ui.A.itemMarkup(g.id, { lampOn: ui.A.lampOnAt(ui.now(), ui.s && ui.s.tz), now: ui.now(), tz: ui.s && ui.s.tz, season: ui.A.skyEnv(ui.now(), { tz: ui.s && ui.s.tz }).season, pool: ui.YD ? ui.YD.poolState(ui.s, ui.now()) : 'open' })}</g>`;
    out += `<rect x="${b.x0 - 4}" y="${b.y0 - 4 + lift}" width="${b.x1 - b.x0 + 8}" height="${b.y1 - b.y0 + 8}" rx="12" fill="none" stroke="#ff8fa8" stroke-width="3" stroke-dasharray="8 5"/>`;
    st.chip = null;
    return out;
  }
  const it = st.sel && h.items.find(i => i.uid === st.sel);
  st.chip = null;
  if (it && !H.ITEMS[it.id].fixed) {
    const b = H.absBox(it);
    const w = 96, hh = 30;
    // sui telefoni stretti la scena è tagliata ai lati: si resta lontani dai bordi
    const cx = Math.max(w / 2 + 40, Math.min(390 - w / 2 - 40, (b.x0 + b.x1) / 2));
    let y = b.y0 - hh - 10;
    if (y < 34) y = b.y1 + 10;
    st.chip = { x0: cx - w / 2 - 6, y0: y - 6, x1: cx + w / 2 + 6, y1: y + hh + 6, uid: it.uid };
    out += `<g class="hm-pop"><rect x="${cx - w / 2}" y="${y}" width="${w}" height="${hh}" rx="15" fill="#2b1838"/>
      <g transform="translate(${cx - w / 2 + 12} ${y + 8})"><rect x="0" y="4" width="14" height="10" rx="2" fill="#e2b07a"/><path d="M-1 4 l2 -4 h12 l2 4z" fill="#c98a4a"/></g>
      <text x="${cx + 9}" y="${y + 20}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="14" fill="#fff">metti via</text></g>`;
  }
  return out;
}

// ---------- il cucciolo vive in casa ----------
const SEAT_LINES = {
  tappeti: ['Il mio angolino!', 'Che morbido il tappeto…', 'Qui si sta bene.'],
  sedute: ['Che morbido…', 'Il mio posto preferito!', 'Mi siedo un attimo.'],
  giochi: ['Giochiamo?', 'Quanti giochi!', 'Questo è il mio tesoro.'],
};
const NUDGE_LINES = ['Ops! L\'ho spostato un pochino.', 'Così sta meglio, no?', '*lo spinge col naso*', 'Ehm… non sono stato io.'];
const BED_WHERE = { cuccia: 'nella cuccia viola', nuvola: 'nel letto nuvola', cesta: 'nella cesta di vimini', baldacchino: 'nel lettino a baldacchino' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function canWander(ui) {
  const s = ui.s, v = ui.view;
  return s && s.phase === 'pet' && s.pet && !s.pet.asleep && !s.pet.away && v.mode === 'idle' && !st.edit && !v.ball && !v.bowl && !v.placeMove && !v.yardBusy;
}
function takeBusy(ui) { if (ui.view.busy) return false; ui.view.busy = true; st.ownBusy = true; return true; }
function freeBusy(ui) { if (st.ownBusy) { ui.view.busy = false; st.ownBusy = false; } }
function stopPetVisit(ui) {
  if (st.visit && ui.view.onArrive === st.visit.cb) ui.view.onArrive = null;
  st.visit = null; st.perch = null;
  freeBusy(ui);
}

function goSit(ui) {
  const h = layout(ui);
  const fav = H.favourite(h, ui.s.pet.name);
  if (!fav) return false;
  const d = H.ITEMS[fav.id];
  const tx = Math.round(fav.x + d.seat[0]);
  const x = ui.clampN(tx, 50, 330);
  const lift = Math.abs(x - tx) < 12 ? 470 - (fav.y + d.seat[1]) : 0;
  if (!takeBusy(ui)) return false;
  const cb = () => {
    if (!st.visit) return;
    st.visit = null;
    st.perch = { x: ui.view.x, lift, until: performance.now() + 7000 + Math.random() * 6000 };
    ui.setAnim('happy', 1200);
    ui.say(pick(SEAT_LINES[d.cat] || SEAT_LINES.sedute), 2400);
  };
  st.visit = { cb, until: performance.now() + 9000 };
  ui.walkTo(x, 65, cb);
  return true;
}

function goNudge(ui) {
  const h = layout(ui);
  const list = h.items.filter(i => H.ITEMS[i.id] && H.ITEMS[i.id].nudge && i.x > 40 && i.x < 350);
  if (!list.length) return false;
  const it = list[Math.floor(Math.random() * list.length)];
  const side = it.x > 195 ? -1 : 1;
  const x = ui.clampN(it.x + side * 44, 50, 330);
  if (!takeBusy(ui)) return false;
  const cb = () => {
    if (!st.visit) return;
    st.visit = null;
    const v = ui.view;
    v.homeNudge = v.homeNudge || {};
    const cur = v.homeNudge[it.uid] || 0;
    // lo spinge via da sé; se è già lontano dal suo posto, lo riporta indietro
    const push = Math.abs(cur - side * 4) > 12 ? side * 4 : -side * 4;
    v.homeNudge[it.uid] = Math.max(-12, Math.min(12, cur + push));
    v.homeNudgeKey = Object.entries(v.homeNudge).map(([k, n]) => k + '=' + n).join(',');
    v.look = { x: it.x, y: it.y - 20 }; v.lookUntil = performance.now() + 1500;
    ui.sfx.pop();
    ui.sparkle(it.x, it.y - 16, '#ffc23d');
    ui.setAnim('happy', 1000);
    ui.say(pick(NUDGE_LINES), 2600);
    st.perch = { x: v.x, lift: 0, until: performance.now() + 2500 };
  };
  st.visit = { cb, until: performance.now() + 9000 };
  ui.walkTo(x, 70, cb);
  return true;
}

// Una cosa nuova in stanza: la guarda incuriosito.
function petNotices(ui, uid, bought) {
  const s = ui.s;
  if (!s || !s.pet || s.pet.asleep || s.pet.away || s.phase !== 'pet') return;
  const it = layout(ui).items.find(i => i.uid === uid);
  if (!it) return;
  ui.view.look = { x: it.x, y: it.y - 20 }; ui.view.lookUntil = performance.now() + 2500;
  setTimeout(() => { ui.say(bought ? pick(['Ooh! Cos\'è?', 'Per me?!', 'Che bello!']) : 'Bentornato!', 2200); ui.setAnim('happy', 1200); }, 300);
}
function petLoves(ui) {
  const s = ui.s;
  if (!s || !s.pet || s.pet.asleep || s.pet.away || s.phase !== 'pet') return;
  setTimeout(() => { ui.say(pick(['Che bella la nostra casa!', 'Mi piace tantissimo!', 'Casa dolce casa.']), 2400); ui.setAnim('love', 1400); ui.hearts(2); }, 400);
}

export default {
  id: 'home',
  games: [],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'home-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    const btn = document.getElementById('homeBtn');
    if (btn) btn.addEventListener('click', () => {
      if (!ui.s) return;
      openHome(ui);
    });
    // Per il nascondino: 5-6 nascondigli presi dai mobili della stanza, nelle coordinate della scena.
    ui.homeSpots = () => H.hideSpots(H.layoutOf(ui.s)).map(({ x, y, label }) => ({ x, y, label }));
    ui.homeLayout = () => H.layoutOf(ui.s);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    const here = !!r.out === outside(ui); // è successo nel posto che si vede adesso?
    const h = layout(ui);
    if (st.sel && !h.items.some(i => i.uid === st.sel)) { st.sel = null; editHint(ui); }
    if (st.drag && !h.items.some(i => i.uid === st.drag.uid)) dropDrag(ui);
    if (ui.view.homeNudge && r.uid && ev.type === 'home.place') { delete ui.view.homeNudge[r.uid]; }
    if (sheetKind() === 'home' && !mine) openHome(ui);
    if (mine) return;
    const d = r.id && H.ITEMS[r.id];
    let text = '';
    switch (ev.type) {
      case 'home.buy':
        if (r.kind === 'wall') text = 'ha messo una carta da parati nuova';
        else if (r.kind === 'floor') text = 'ha messo un pavimento nuovo';
        else if (d) text = r.uid ? `ha messo ${d.nw}${d.out ? ' in cortile' : ''}` : `ha comprato ${d.un}`;
        break;
      case 'home.place':
        if (r.kind === 'new' && d) text = `ha rimesso ${d.il} nella stanza`;
        else if (r.kind === 'move' && d && Date.now() - st.lastMoveToast > 8000) { st.lastMoveToast = Date.now(); text = `sta spostando ${d.il}`; }
        break;
      case 'home.store': if (d) text = `ha messo via ${d.il}`; break;
      case 'home.setWall': text = 'ha cambiato la carta da parati'; break;
      case 'home.setFloor': text = 'ha cambiato il pavimento'; break;
      default: break;
    }
    if (text) ui.toastBy(ev.by, text);
    if (r.uid && (ev.type === 'home.buy' || r.kind === 'new') && here) {
      ui.sfx.ding();
      const it = h.items.find(i => i.uid === r.uid);
      if (it) ui.sparkle(it.x, it.y - 20, ui.player(ev.by).color);
      petNotices(ui, r.uid, true);
    } else if (ev.type === 'home.setWall' || ev.type === 'home.setFloor' || r.kind === 'wall' || r.kind === 'floor') petLoves(ui);
  },
  drawItems(ui) {
    if (!st.edit) return '';
    return editOverlay(ui);
  },
  frame(ui, t, dt) {
    const v = ui.view, r = performance.now();
    // salire e scendere dal pouf, morbido
    const target = st.perch && Math.abs(v.x - st.perch.x) < 2 ? st.perch.lift : 0;
    const cur = v.homeLift || 0;
    if (cur !== target) {
      const step = dt * 0.12;
      v.homeLift = Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step;
    }
    if (st.edit) return;
    if (!canWander(ui)) { if (st.visit || st.perch) stopPetVisit(ui); return; }
    if (st.visit) {
      if (r > st.visit.until || v.onArrive !== st.visit.cb) stopPetVisit(ui);
      return;
    }
    if (st.perch) {
      if (r > st.perch.until || Math.abs(v.x - st.perch.x) > 2) { st.perch = null; freeBusy(ui); }
      return;
    }
    if (!st.nextVisit) { st.nextVisit = r + 25000 + Math.random() * 25000; st.nextNudge = r + 4 * 60000 + Math.random() * 4 * 60000; return; }
    if (v.busy) return;
    if (r > st.nextNudge) {
      st.nextNudge = r + 5 * 60000 + Math.random() * 6 * 60000;
      if (Math.random() < 0.7 && goNudge(ui)) return;
    }
    if (r > st.nextVisit) {
      st.nextVisit = r + 50000 + Math.random() * 70000;
      if (Math.random() < 0.65) goSit(ui);
    }
  },
  diary(ui) {
    const h = H.layoutOf(ui.s), o = H.outOf(ui.s).items.length;
    const n = h.items.length;
    const bed = H.bedOf(h);
    const wall = H.WALLS[h.wall], floor = H.FLOORS[h.floor];
    return `<h3>La casa</h3><p class="muted">${n} ${n === 1 ? 'cosa' : 'cose'} nella stanza${bed && BED_WHERE[bed.id] ? `, dorme ${BED_WHERE[bed.id]}` : ''}. Pareti: ${ui.esc((wall || H.WALLS.rosa).name.toLowerCase())}, pavimento: ${ui.esc((floor || H.FLOORS.legno).name.toLowerCase())}.${o ? ` In cortile: ${o} ${o === 1 ? 'cosa' : 'cose'}.` : ''}</p>`;
  },
};
