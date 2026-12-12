// Novità e "Tutte le funzioni": una carta gentile alla volta, e le tessere delle Collezioni nel Diario.
// Ganci usati da openDiary() in js/app.js:
//   diaryTiles(ui)   → [{ id, label, count, icon, section, open }] tessere della scheda Collezioni
//   diaryOptions(ui) → HTML in fondo alla scheda Opzioni
//   diaryPages       → { nome: { title, html(ui) } } sotto-pagine del Diario (tab "opzioni:nome")
//   ui.guideOpen(key) apre una funzione; i pulsanti [data-guide-open="key"] fanno lo stesso ovunque.
import { UI_MODULES } from './index.js';
import * as G from '../features/guide.js';
import * as WK from '../features/walk.js';
import * as CK from '../features/cook.js';
import * as WD from '../features/wardrobe.js';
import * as PH from '../features/photos.js';
import * as TR from '../features/tricks.js';
import * as GY from '../features/gym.js';
import * as BT from '../features/beauty.js';
import * as RV from '../features/rare.js';
import * as H from '../features/home.js';
import { OPEN_LOCK } from './levels.js';

const CSS = `
.gd-card { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 5; background: linear-gradient(150deg, #fffdf6, #fff0e8); border-radius: 20px;
  padding: 12px 14px 12px; box-shadow: 0 5px 0 #e7d0c8, 0 12px 22px rgba(58,30,51,.13); border: 1px solid #efdad0; animation: gdin .35s ease-out; }
@keyframes gdin { from { transform: translateY(-14px); opacity: 0; } }
.gd-card .gd-tag { display: inline-block; background: #ffc23d; color: #2b1838; border-radius: 99px; padding: 1px 9px; font: 800 12px Nunito, sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.gd-card b { display: block; font: 600 19px/1.15 Fredoka, Nunito, sans-serif; margin: 6px 36px 2px 0; }
.gd-card p { margin: 0 0 10px; font-size: 15px; line-height: 1.35; color: #2b1838; }
.gd-card .gd-x { position: absolute; top: 8px; right: 8px; width: 36px; height: 36px; border: 0; border-radius: 50%; background: #fff6f8; font-size: 20px; line-height: 1; color: #6b5674; }
.gd-card .gd-btns { display: flex; gap: 8px; }
.gd-card .btn { min-height: 42px; padding: 0 16px; font-size: 15px; }
#sheet[data-kind="diary"] .tabs { flex-wrap: nowrap; overflow-x: auto; gap: 7px; margin-right: 42px; }
#sheet[data-kind="diary"] .tabs button { flex: none; padding: 0 14px; min-height: 38px; }
.gd-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.gd-tile { border: 1px solid #ead8d0; background: linear-gradient(140deg, #fffdf7, #fff0e9); box-shadow: 0 3px 0 #ead8d0; border-radius: 18px; padding: 11px 12px; display: grid; grid-template-columns: 38px 1fr; align-items: center; gap: 2px 10px; text-align: left; min-height: 73px; }
.gd-tile svg { width: 38px; height: 38px; grid-row: span 2; }
.gd-tile b { font: 600 17px/1.1 Fredoka, Nunito, sans-serif; }
.gd-tile small { color: #6b5674; font-weight: 800; font-size: 14px; }
.gd-tile:active { transform: scale(.97); }
.gd-back { border: 0; background: #ffe1e8; border-radius: 99px; padding: 6px 14px 6px 10px; font-weight: 800; font-size: 15px; margin: 0 0 10px; min-height: 38px; }
.gd-list { display: grid; gap: 8px; margin: 6px 0; }
.gd-row { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; background: #fff8f1; border: 1px solid #ecdad3; border-radius: 16px; padding: 9px 10px 9px 12px; }
.gd-row b { font: 600 16px/1.15 Fredoka, Nunito, sans-serif; display: block; }
.gd-row small { color: #6b5674; font-size: 13.5px; line-height: 1.3; display: block; }
.gd-row .btn { min-height: 38px; padding: 0 13px; font-size: 14px; }
.gd-row.lv { background: #f6eff8; }
.gd-row.lv b { color: #6b4fb8; }
.gd-row.new b::after { content: 'nuovo'; margin-left: 6px; background: #ffc23d; border-radius: 99px; padding: 0 7px; font: 800 11px Nunito, sans-serif; vertical-align: 2px; }
.gd-open { width: 100%; margin-top: 12px; }
`;

const ic = (bg, inner) => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${bg}"/>${inner}</svg>`;
const ICONS = {
  tesori: ic('#ffe9b0', '<path d="M11 17h18v13a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" fill="#c98a4a"/><path d="M10 13h20v5H10z" fill="#a86a00"/><circle cx="20" cy="22" r="2.6" fill="#ffc23d"/>'),
  ricette: ic('#ffe1e8', '<path d="M9 20h22q0 11-11 11T9 20z" fill="#ff8fa8"/><path d="M15 16q0-4 3-6M21 16q0-4 3-6" stroke="#2b1838" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
  armadio: ic('#e4ecff', '<path d="M20 12a3 3 0 1 1 3 3l-3 2.5L9 26h22l-11-8.5" fill="none" stroke="#3d7bff" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>'),
  foto: ic('#f1e6ee', '<rect x="9" y="14" width="22" height="16" rx="4" fill="#2b1838"/><circle cx="20" cy="22" r="5" fill="#fff"/><rect x="15" y="11" width="10" height="4" rx="2" fill="#2b1838"/>'),
  trucchi: ic('#fff0c2', '<path d="M20 9l3 7 7 .6-5.4 4.6 1.7 7.3L20 24.6l-6.3 3.9 1.7-7.3L10 16.6l7-.6z" fill="#ffc23d" stroke="#a86a00" stroke-width="1.6" stroke-linejoin="round"/>'),
  palestra: ic('#ffe1e8', '<rect x="8" y="15" width="5" height="10" rx="2" fill="#e23d78"/><rect x="27" y="15" width="5" height="10" rx="2" fill="#e23d78"/><rect x="12" y="18.5" width="16" height="3" rx="1.5" fill="#2b1838"/>'),
  trucco: ic('#ffe1e8', '<rect x="16" y="18" width="8" height="13" rx="2" fill="#2b1838"/><path d="M17 18v-6q3-3 6 0v6z" fill="#e23d78"/>'),
  visite: ic('#ece4ff', '<path d="M25 9a11 11 0 1 0 6 16 9 9 0 0 1-6-16z" fill="#8a5cf6"/><circle cx="13" cy="13" r="1.6" fill="#ffc23d"/>'),
  casa: ic('#e8f6ee', '<path d="M9 20l11-9 11 9" fill="none" stroke="#2fa36b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 19v11h16V19" fill="#2fa36b"/>'),
  giochi: ic('#ffe9d6', '<circle cx="20" cy="20" r="10" fill="#ff5a7a"/><path d="M10 20a10 10 0 0 0 20 0z" fill="#fff"/><circle cx="20" cy="20" r="10" fill="none" stroke="#2b1838" stroke-width="2"/>'),
  negozio: ic('#fff0c2', '<path d="M10 16h20l-2 14H12z" fill="#ffc23d"/><path d="M15 16a5 5 0 0 1 10 0" fill="none" stroke="#2b1838" stroke-width="2.4"/>'),
};

// ---------- aprire una funzione ----------
const $ = (id) => document.getElementById(id);
function clickEl(el) { if (el) { el.click(); return true; } return false; }
function fire(attr, val = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.hidden = true; b.setAttribute(attr, val);
  (document.getElementById('sheet') || document.body).appendChild(b); b.click(); b.remove();
}
function gameById(id) {
  for (const m of UI_MODULES) for (const g of m.games || []) if (g.id === id) return g;
  return null;
}
const DIARY_TABS = { lui: 'lui', nonna: 'lui', collezioni: 'collezioni', album: 'album', diario: 'diario', opzioni: 'opzioni', funzioni: 'opzioni:funzioni', erbario: 'collezioni:erbario', famiglia: 'collezioni:famiglia' };
function openDiaryTab(ui, tab) {
  ui.diaryWant = tab;
  clickEl(document.querySelector('#bar [data-act="diary"]'));
}
function petOk(ui, game) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet) { ui.say('Prima deve nascere.'); return false; }
  if (s.pet.away) { ui.say(s.pet.away.kind ? 'È fuori: aspettate che torni.' : 'È dalla nonna.'); return false; }
  if (game && s.pet.asleep && game !== 'tricks') { ui.say('Zzz… sta dormendo, più tardi.'); return false; }
  return true;
}
export function openFeature(ui, key) {
  if (!ui.s) return;
  // livelli (js/ui/levels.js): una funzione ancora chiusa per il nido mostra il suo lucchetto
  if (OPEN_LOCK[key] && ui.lockGate && ui.lockGate(OPEN_LOCK[key])) return;
  if (DIARY_TABS[key]) {
    openDiaryTab(ui, DIARY_TABS[key]);
    const at = key === 'nonna' && document.querySelector('#sheetBody #awayBtn, #sheetBody #backBtn');
    if (at) at.scrollIntoView({ block: 'center' });
    return;
  }
  if (key === 'food') { ui.closeSheet(); ui.openFood(); return; }
  if (key === 'cook') { ui.closeSheet(); ui.openFood(); clickEl(document.querySelector('#sheetBody [data-ck-open]')); return; }
  if (key === 'notes') { ui.closeSheet(); ui.openNotes(); return; }
  if (key === 'shop') { ui.closeSheet(); if (ui.openShop) ui.openShop('vetrina'); else clickEl($('coins')); return; }
  if (key === 'photos') { ui.closeSheet(); fire('data-photos-album'); return; }
  if (key === 'duo') { ui.closeSheet(); fire('data-duo-open', 'domanda'); return; }
  if (key === 'tesori') { ui.closeSheet(); fire('data-wk', 'tesori'); return; }
  if (key === 'carte') { if (ui.openCollection) ui.openCollection(); return; }
  if (key === 'feste') { if (ui.openFeste) ui.openFeste(); return; }
  if (key === 'ruota') { if (!petOk(ui)) return; if (ui.openWheel) ui.openWheel(); return; }
  if (key === 'livello') { if (!petOk(ui)) return; if (ui.openLife) ui.openLife(); return; }
  if (key === 'calendario') { if (ui.openCalendar) ui.openCalendar(); return; }
  if (key === 'storia') { if (!petOk(ui)) return; if (ui.openStory) ui.openStory(); return; }
  if (key === 'insieme') { if (!petOk(ui)) return; if (ui.openInsieme) ui.openInsieme(); return; }
  if (key === 'orto') { if (!petOk(ui)) return; if (ui.openGarden) ui.openGarden(); return; }
  if (key === 'cortile') { ui.closeSheet(); if (petOk(ui) && ui.yardGo) ui.yardGo('yard'); return; }
  ui.closeSheet();
  if (key === 'home') { if (petOk(ui)) clickEl($('homeBtn')); return; }
  if (key === 'wardrobe') { if (petOk(ui)) clickEl($('wardrobeBtn')); return; }
  if (key === 'bath' || key === 'play') { if (petOk(ui)) clickEl(document.querySelector(`#bar [data-act="${key}"]`)); return; }
  const g = gameById(key);
  if (g && petOk(ui, key)) { try { g.start(ui); } catch (err) { console.error(err); } }
}

// ---------- Collezioni ----------
function tiles(ui) {
  const s = ui.s;
  if (!s || !s.pet) return [];
  const f = WK.foundCount(s);
  const owned = Object.keys(WD.wardrobeOf(s).owned || {}).filter(id => WD.ITEMS[id]).length;
  const learned = TR.TRICKS.filter(d => TR.trickState(s, d.id).learnedAt).length;
  const badges = Object.keys(GY.gymOf(s).badges || {}).length;
  const prods = Object.keys(BT.PRODUCTS).filter(id => BT.owns(s, id)).length;
  const seen = (s.rare && s.rare.seen) || {};
  const met = Object.keys(RV.VISITORS).filter(id => seen[id]).length;
  const c = s.pet.counts || {};
  const played = ['play', 'tug', 'bubbles', 'hide', 'xylo'].reduce((n, k) => n + (c[k] || 0), 0);
  return [
    { id: 'tesori', label: 'Tesori', count: `${f.base}/${WK.TREASURES.length}`, icon: ICONS.tesori, section: 'walk' },
    { id: 'ricette', label: 'Ricettario', count: `${CK.discovered(s)}/${CK.RECIPES.length}`, icon: ICONS.ricette, section: 'cook', open: 'cook', openLabel: 'Vai ai fornelli' },
    { id: 'armadio', label: 'Armadio', count: `${owned}/${Object.keys(WD.ITEMS).length}`, icon: ICONS.armadio, section: 'wardrobe', open: 'wardrobe', openLabel: 'Apri l\'armadio', empty: 'L\'armadio è ancora vuoto.' },
    { id: 'foto', label: 'Foto', count: `${ui.archiveCount ? ui.archiveCount('photos') : PH.photosOf(s).length}/${PH.MAX_PHOTOS}`, icon: ICONS.foto, section: 'photos' },
    { id: 'trucchi', label: 'Trucchi', count: `${learned}/${TR.TRICKS.length}`, icon: ICONS.trucchi, section: 'tricks', open: 'tricks', openLabel: 'Allenalo' },
    { id: 'palestra', label: 'Palestra', count: `${badges}/${GY.BADGES.length}`, icon: ICONS.palestra, section: 'gym', open: 'gym', openLabel: 'Allenamento', empty: 'Ancora nessun allenamento: si comincia da Gioca, Allenamento.' },
    { id: 'trucco', label: 'Beauty case', count: `${prods}/${Object.keys(BT.PRODUCTS).length}`, icon: ICONS.trucco, section: 'beauty', open: 'trucco', openLabel: 'Allo specchio', empty: 'Il beauty case aspetta: provate lo specchio da Gioca, Trucco.' },
    { id: 'visite', label: 'Visite', count: `${met}/${Object.keys(RV.VISITORS).length}`, icon: ICONS.visite, section: 'rare' },
    { id: 'casa', label: 'Casa', count: `${H.layoutOf(s).items.length} cose`, icon: ICONS.casa, section: 'home', open: 'home', openLabel: 'Arreda la casa' },
    { id: 'giochi', label: 'Giochi', count: `${played} partite`, icon: ICONS.giochi, section: 'tug', open: 'play', openLabel: 'Gioca', empty: 'Palla, bolle, nascondino, xilofono e tira la corda: li trovate in Gioca.' },
    { id: 'negozio', label: 'Negozio', count: 'Vetrina', icon: ICONS.negozio, section: 'shop', open: 'shop', openLabel: 'Entra nel negozio' },
  ];
}

// ---------- Tutte le funzioni ----------
function allFeatures(ui) {
  const s = ui.s, pid = ui.me && ui.me.pid, esc = ui.esc;
  const seen = G.seenBy(s, pid);
  // livelli: le prossime cose in arrivo con il lucchetto, le altre chiuse non si elencano (c'è la strada del nido)
  let later = 0;
  const rows = G.CATALOG.map(f => {
    const lk = f.lock && ui.lockOf ? ui.lockOf(f.lock) : null;
    if (lk && !ui.isSoon(f.lock)) { later++; return ''; }
    if (lk) return `<div class="gd-row lv"><div><b>${esc(f.label)}</b><small>${esc(lk.say)}</small></div>
      <button type="button" class="btn alt" data-lv-chip="${f.lock}">${lk.levelOk ? 'Quasi' : `Liv. ${lk.level}`}</button></div>`;
    return `<div class="gd-row${seen[f.id] ? '' : ' new'}"><div><b>${esc(f.label)}</b><small>${esc(f.desc)}</small></div>
    <button type="button" class="btn alt" data-guide-open="${f.open}" data-guide-id="${f.id}">Apri</button></div>`;
  }).join('');
  const more = later ? `<p class="muted">E poi ${later === 1 ? 'un\'altra cosa' : `altre ${later} cose`}, livello dopo livello.</p>
    <div class="row"><button type="button" class="btn alt" data-lv-road-open="1">La strada del nido</button></div>` : '';
  return `<p class="muted">Tutto quello che si può fare in Nido. Quelle con "nuovo" non le hai ancora aperte da qui.</p><div class="gd-list">${rows}</div>${more}`;
}

// ---------- la carta Novità ----------
const st = { shown: false, startedAt: 0, checkAt: 0, sheetAt: 0, card: null };
function hideCard() { if (st.card) { st.card.remove(); st.card = null; } }
function showCard(ui, c) {
  const stage = $('stage');
  if (!stage) return;
  hideCard();
  const el = document.createElement('div');
  el.className = 'gd-card';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="gd-tag">Novità</span><b>${ui.esc(c.title)}</b><p>${ui.esc(c.text)}</p>
    <div class="gd-btns"><button type="button" class="btn" data-gd="show">Mostrami</button><button type="button" class="btn alt" data-gd="later">Più tardi</button></div>
    <button type="button" class="gd-x" data-gd="later" aria-label="Chiudi">×</button>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gd]');
    if (!b) return;
    ui.sfx.tap();
    hideCard();
    if (b.dataset.gd === 'show') openFeature(ui, c.open);
  });
  stage.appendChild(el);
  st.card = el;
  ui.sfx.pop && ui.sfx.pop();
  setTimeout(() => { if (st.card === el) hideCard(); }, 30000);
}

function readyForCard(ui) {
  const v = ui.view, sheet = $('sheet');
  if (!ui.s || !ui.me || document.hidden) return false;
  const away = $('away');
  if ((sheet && !sheet.hidden) || (away && !away.hidden)) { st.sheetAt = performance.now(); return false; }
  if (v.mode !== 'idle' || v.busy || v.capture) return false;
  // la festa di uno sblocco viene prima: la Novità arriva a un'altra apertura
  if (document.querySelector('.lv-party') || ui.levelsPartyAt || (ui.partyPending && ui.partyPending())) return false;
  // il mini tutorial (js/ui/tutorial.js) è la guida di questa apertura: niente Novità mentre c'è, né per un po' dopo
  if (ui.tutorialBusy && ui.tutorialBusy('guide')) return false;
  const r = performance.now();
  return r - st.startedAt > 6000 && r - st.sheetAt > 2500;
}

export default {
  id: 'guide',
  games: [],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'guide-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    st.startedAt = performance.now();
    ui.guideOpen = (key) => openFeature(ui, key);
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-guide-open]');
      if (!b) return;
      ui.sfx.tap();
      const id = b.dataset.guideId;
      if (id && ui.s && ui.me && !G.hasSeen(ui.s, ui.me.pid, id)) ui.act('guide.seen', { id }, true);
      openFeature(ui, b.dataset.guideOpen);
    });
  },
  frame(ui) {
    if (st.shown) return;
    const r = performance.now();
    if (r < st.checkAt) return;
    st.checkAt = r + 3000;
    if (!readyForCard(ui)) return;
    const c = G.pickCard(ui.s, ui.now(), ui.me.pid);
    if (!c) return;
    st.shown = true; // una carta al massimo per apertura
    showCard(ui, c);
    ui.act('guide.seen', { id: c.id, card: true }, true);
  },
  diaryTiles(ui) { return tiles(ui); },
  diaryOptions(ui) {
    return `<h3>Tutte le funzioni</h3><p class="muted">Un elenco di tutto quello che si può fare, da esplorare insieme.</p>
      <div class="row"><button type="button" class="btn alt" data-tab="opzioni:funzioni">Scopri tutte le funzioni</button></div>`;
  },
  diaryPages: {
    funzioni: { title: 'Tutte le funzioni', back: 'opzioni', html: allFeatures },
  },
};
