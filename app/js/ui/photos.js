// Modulo "photos": interfaccia. La macchina fotografica in alto a destra, l'anteprima polaroid,
// l'album e il salvataggio sul telefono. Le foto si ridisegnano dalla loro descrizione (js/features/photos.js).
import * as F from '../features/photos.js';
import { visitorMarkup } from './rare.js';
import { photoLookMarkup, runwayMarkup } from './beauty.js'; // trucco e passerella (modulo beauty)

const NS = 'http://www.w3.org/2000/svg';
const VIEW = { x: 0, y: 70, w: 390, h: 470 };         // il pezzo di stanza che entra nella foto
const HAND = "'Bradley Hand', 'Noteworthy', 'Segoe Print', 'Comic Sans MS', cursive";
const $ = (id) => document.getElementById(id);

let mods = null;                // UI_MODULES, caricati dopo (evita l'import circolare)
let camBtn = null, preview = null, shooting = false, camShown = null;
const cache = new Map();        // id:at -> data URI della foto
let cur = null;                 // { mode: 'album' } oppure { mode: 'photo', id }
let png = null;                 // { id, blob } pronto da condividere

const CSS = `
.ph-cam { position: absolute; right: 12px; top: 64px; z-index: 3; width: 44px; height: 44px; border-radius: 50%;
  border: 0; padding: 0; background: #fff; color: var(--ink, #2b1838); display: grid; place-items: center;
  box-shadow: 0 3px 0 rgba(43,24,56,.15); }
.ph-cam[hidden] { display: none; }
.ph-cam svg { width: 26px; height: 26px; }
.ph-cam:active { transform: scale(.92); }
.ph-flash { position: absolute; inset: 0; background: #fff; z-index: 5; pointer-events: none; animation: phflash .55s ease-out forwards; }
@keyframes phflash { 0% { opacity: .95; } 100% { opacity: 0; } }
.ph-preview { position: absolute; right: 12px; bottom: 14px; z-index: 4; width: 214px; background: #fff6f8;
  border-radius: 22px; padding: 12px; box-shadow: 0 6px 0 rgba(43,24,56,.14), 0 10px 26px rgba(43,24,56,.18);
  animation: phin .4s cubic-bezier(.2,1.3,.4,1); }
@keyframes phin { from { transform: translate(120%, 30px) rotate(12deg); opacity: 0; } }
.ph-preview.out { animation: phout .3s ease-in forwards; }
@keyframes phout { to { transform: translate(0, 40px) rotate(-8deg); opacity: 0; } }
.ph-pol { position: relative; display: block; background: #fff; padding: 7px 7px 26px; border-radius: 4px;
  box-shadow: 0 2px 0 rgba(43,24,56,.10), 0 6px 14px rgba(43,24,56,.14); transform: rotate(var(--tilt, 0deg)); }
.ph-pol img { display: block; width: 100%; aspect-ratio: 390 / 470; object-fit: cover; border-radius: 2px; background: #ffe3e8; }
.ph-pol .ph-cap { position: absolute; left: 8px; right: 30px; bottom: 5px; font-family: ${HAND}; font-size: 12px;
  color: #2b1838; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
.ph-pol time { position: absolute; right: 8px; bottom: 6px; font-size: 10px; font-weight: 800; color: #9a8aa0; }
.ph-pol .ph-dot { position: absolute; left: 12px; top: 12px; width: 10px; height: 10px; border-radius: 50%; border: 2px solid #fff; }
.ph-pol .ph-star { position: absolute; right: 10px; top: 8px; color: #ffc23d; font-size: 18px; text-shadow: 0 1px 0 #2b1838; font-style: normal; }
.ph-preview input { width: 100%; box-sizing: border-box; margin: 12px 0 8px; font-size: 15px; }
.ph-row { display: flex; gap: 6px; }
.ph-row button, .ph-link { flex: 1; border: 0; border-radius: 99px; min-height: 40px; font-weight: 800; font-size: 14px;
  background: #ffe1e8; color: #2b1838; padding: 0 8px; }
.ph-row button.main { background: #2b1838; color: #fff; }
.ph-link { display: block; width: 100%; margin-top: 6px; min-height: 32px; background: transparent; text-decoration: underline; font-size: 13px; }
.ph-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 16px 12px; margin: 12px 2px 6px; }
.ph-tile { border: 0; background: none; padding: 0; text-align: left; }
.ph-tile .ph-pol { transition: transform .15s; }
.ph-tile:active .ph-pol { transform: rotate(0deg) scale(.97); }
.ph-big { max-width: 330px; margin: 8px auto 14px; }
.ph-big.ph-pol { padding: 12px 12px 46px; }
.ph-big .ph-cap { font-size: 19px; bottom: 12px; left: 14px; right: 70px; }
.ph-big time { font-size: 12px; bottom: 15px; right: 14px; }
.ph-who { text-align: center; margin: 0 0 8px; }
.ph-who i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }
`;

// ---------- disegno della foto ----------
const fmtDay = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const fmtFull = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
  + ', ' + new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const tiltOf = (ph) => { let k = 7; for (const ch of String(ph.id) + ':' + ph.at) k = (k * 31 + ch.charCodeAt(0)) % 997; return ((k % 61) - 30) / 10; };

// Cosa indossava (modulo "wardrobe"), ridisegnato con il suo petOverlay su uno stato finto.
function wearMarkup(ui, ph) {
  const w = mods && mods.find(m => m.id === 'wardrobe');
  if (!w || !w.petOverlay || !ui.s) return '';
  try {
    const wearing = ph.wear === undefined ? null : ph.wear;
    const fakeS = Object.assign({}, ui.s, { wardrobe: Object.assign({}, ui.s.wardrobe || {}, { wearing }) });
    const fakeUi = Object.create(ui, { s: { value: fakeS }, petAge: { value: ph.age || 'adulto' } });
    const fakePet = Object.assign({}, ui.s.pet || {}, {
      species: ph.species, name: ph.name, form: ph.form, clean: ph.clean, asleep: ph.asleep,
      lightsOff: ph.lightsOff, wearing, wardrobe: { wearing },
    });
    return w.petOverlay(fakeUi, fakePet, ph.expr) || '';
  } catch (err) { console.error(err); return ''; }
}

// La scena intera (coordinate 390x560), come la disegna la stanza vera.
export function sceneMarkup(ui, ph) {
  const A = ui.A;
  const room = A.roomMarkup(ph.at, { tz: ui.s && ui.s.tz, weather: ph.weather || null, home: F.homeOfSnap(ph.home) });
  const k = ph.k || 1;
  const pet = `<g transform="translate(${(ph.x - 60 * k).toFixed(1)} ${(ph.y - 110 * k).toFixed(1)}) scale(${k})">`
    + A.petMarkup(ph.species, ph.expr, { clean: ph.clean, form: ph.form, party: ph.party, glow: ph.glow, age: ph.age || 'adulto' })
    + photoLookMarkup(ph)
    + wearMarkup(ui, ph) + '</g>';
  const dark = ph.lightsOff ? A.darkMarkup : '';
  const vis = ph.visitor ? visitorMarkup(ph.visitor, ph.at) : '';
  const run = ph.runway ? runwayMarkup(ph.name) : '';
  return room + run + (ph.glow && ph.lightsOff ? dark + pet : pet + dark) + vis;
}
// Inquadratura stretta sul cucciolo (stesse proporzioni di VIEW), dentro la stanza.
function viewOf(ph) {
  const w = 220, h = Math.round(w * VIEW.h / VIEW.w);
  const cx = Number.isFinite(ph.x) ? ph.x : 195, cy = Number.isFinite(ph.y) ? ph.y - 60 * (ph.k || 1) : 400;
  const x = Math.max(0, Math.min(390 - w, cx - w / 2));
  const y = Math.max(VIEW.y, Math.min(560 - h, cy - h * 0.55));
  return `${x.toFixed(1)} ${y.toFixed(1)} ${w} ${h}`;
}
function svgDoc(ui, ph, w, h) {
  return `<svg xmlns="${NS}" viewBox="${viewOf(ph)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">`
    + `<rect x="0" y="0" width="390" height="560" fill="#ffe3e8"/>${sceneMarkup(ui, ph)}</svg>`;
}
function imgSrc(ui, ph) {
  const key = (ph.id || 'new') + ':' + ph.at + ':' + (mods ? 1 : 0);
  if (ph.id && cache.has(key)) return cache.get(key);
  let src = '';
  try { src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgDoc(ui, ph, 390, 470)); } catch (err) { console.error(err); }
  if (ph.id) cache.set(key, src);
  return src;
}
function polaroid(ui, ph, cls = '') {
  const esc = ui.esc;
  const pl = ph.by && ui.s.players[ph.by];
  return `<div class="ph-pol ${cls}" style="--tilt:${tiltOf(ph)}deg">
    <img src="${imgSrc(ui, ph)}" alt="${esc(ph.caption || 'Foto di ' + ph.name)}">
    ${pl ? `<i class="ph-dot" style="background:${esc(pl.color)}"></i>` : ''}
    ${ph.pin ? '<em class="ph-star" aria-label="Preferita">★</em>' : ''}
    <span class="ph-cap">${esc(ph.caption || '')}</span><time>${fmtDay(ph.at)}</time>
  </div>`;
}

// ---------- scatto ----------
function shutter(ui) {
  ui.beep(2400, 0.025, 'square', 0.035);
  ui.beep(420, 0.07, 'triangle', 0.06, 0.03);
  ui.beep(1600, 0.03, 'square', 0.03, 0.13);
}
function petHere(ui) { const s = ui.s; return !!(s && s.phase === 'pet' && s.pet && !s.pet.away); }

function shoot(ui) {
  if (shooting) return;
  if (!petHere(ui)) { ui.say('Non c\'è nessuno da fotografare.'); return; }
  shooting = true;
  closePreview(true);
  shutter(ui);
  const stage = $('stage');
  const fl = document.createElement('div');
  fl.className = 'ph-flash';
  stage.appendChild(fl);
  setTimeout(() => fl.remove(), 600);
  const asleep = ui.s.pet.asleep;
  const expr = asleep ? 'sleep' : (ui.presence.length === 2 ? 'love' : 'happy');
  if (!asleep) {
    ui.setAnim(expr, 2200);
    ui.view.look = { x: 380, y: 70 };            // guarda la macchina fotografica
    ui.view.lookUntil = performance.now() + 1800;
  }
  setTimeout(() => {
    shooting = false;
    if (!petHere(ui)) return;
    const snap = F.snapshotOf(ui.s, ui.now(), { expr, x: ui.view.x, y: ui.petBase() }, ui.me && ui.me.pid);
    showPreview(ui, snap);
    if (!asleep) ui.hearts(1);
  }, 260);
}

function closePreview(now) {
  const el = preview;
  preview = null;
  if (!el) return;
  if (now) { el.remove(); return; }
  el.classList.add('out');
  setTimeout(() => el.remove(), 320);
}

function showPreview(ui, snap) {
  const el = document.createElement('div');
  el.className = 'ph-preview';
  el.innerHTML = `${polaroid(ui, snap)}
    <input type="text" maxlength="${F.MAX_CAPTION}" placeholder="Una didascalia? (facoltativa)" aria-label="Didascalia">
    <div class="ph-row"><button type="button" class="main" data-k="save">Salva nell'album</button><button type="button" data-k="drop">Butta via</button></div>
    <button type="button" class="ph-link" data-k="album">Apri l'album</button>`;
  // i tocchi sull'anteprima non arrivano alla stanza
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const input = el.querySelector('input');
  input.addEventListener('input', () => { const c = el.querySelector('.ph-cap'); if (c) c.textContent = F.cleanCaption(input.value); });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'drop') { ui.sfx.pop(); closePreview(); return; }
    if (k === 'album') { closePreview(); openAlbum(ui); return; }
    b.disabled = true;
    const r = await ui.act('photos.take', { expr: snap.expr, x: snap.x, y: snap.y, caption: F.cleanCaption(input.value) });
    if (r && r.ok) { ui.sfx.ding(); ui.toast('Foto salvata nell\'album'); closePreview(); refreshIfOpen(ui); }
    else { b.disabled = false; if (r && r.say) { ui.say(r.say); ui.sfx.no(); } }
  });
  $('stage').appendChild(el);
  preview = el;
}

// ---------- album ----------
const sheetOpen = () => { const sh = $('sheet'); return sh && !sh.hidden && sh.dataset.kind === 'photos'; };
// Le foto non viaggiano nello stato (archivio): arrivano intere con ui.archive('photos') e restano sul telefono.
// Mentre arriva la versione nuova si mostra l'ultima vista (known), poi si ridisegna.
let known = null; // { code, list }
function photoList(ui) {
  const code = ui.me && ui.me.code;
  const have = ui.archiveNow ? ui.archiveNow('photos') : F.photosOf(ui.s);
  if (have) { known = { code, list: have }; return have; }
  ui.archive('photos').then(list => { known = { code, list }; refreshIfOpen(ui); }).catch(() => {});
  return known && known.code === code ? known.list : null;
}
const photoCount = (ui) => (ui.archiveCount ? ui.archiveCount('photos') : F.photosOf(ui.s).length);
function refreshIfOpen(ui) {
  if (!sheetOpen() || !cur) return;
  const list = photoList(ui);
  if (!list) return;
  if (cur.mode === 'photo' && list.some(p => p.id === cur.id)) openPhoto(ui, cur.id, true);
  else openAlbum(ui);
}

function openAlbum(ui) {
  if (!ui.s) return;
  cur = { mode: 'album' };
  const all = photoList(ui);
  if (!all) { ui.openSheet("<h2>L'album delle foto</h2><p class=\"muted\">Un attimo, apro l'album…</p>", 'photos'); return; }
  const list = all.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at);
  const tiles = list.map(ph => `<button type="button" class="ph-tile" data-ph="${ph.id}" aria-label="Apri la foto del ${fmtDay(ph.at)}">${polaroid(ui, ph)}</button>`).join('');
  const pins = list.filter(p => p.pin).length;
  ui.openSheet(`<h2>L'album delle foto</h2>
    <p class="muted">${list.length ? `${list.length} foto${pins ? `, ${pins} tra le preferite` : ''}. L'album tiene le ultime ${F.MAX_PHOTOS}: le preferite ★ restano per sempre.` : 'Ancora nessuna foto: tocca la macchina fotografica in alto a destra.'}</p>
    <div class="ph-grid">${tiles}</div>`, 'photos');
  $('sheetBody').querySelectorAll('[data-ph]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); openPhoto(ui, +b.dataset.ph); }));
}

function openPhoto(ui, id, keepPng) {
  const ph = (photoList(ui) || []).find(p => p.id === id);
  if (!ph) { openAlbum(ui); return; }
  cur = { mode: 'photo', id };
  const esc = ui.esc, pl = ph.by && ui.s.players[ph.by];
  ui.openSheet(`${polaroid(ui, ph, 'ph-big')}
    <p class="ph-who muted">${pl ? `<i style="background:${esc(pl.color)}"></i>Scattata da <b>${esc(pl.name)}</b>, ` : ''}${fmtFull(ph.at)}</p>
    <div class="row"><input type="text" id="phCap" maxlength="${F.MAX_CAPTION}" value="${esc(ph.caption || '')}" placeholder="Scrivi una didascalia" aria-label="Didascalia" style="flex:1;margin:0"><button type="button" class="btn alt" id="phCapSave">Salva</button></div>
    <div class="row">
      <button type="button" class="btn" id="phShare">Salva sul telefono</button>
      <button type="button" class="btn alt" id="phPin">${ph.pin ? '★ Preferita' : '☆ Tra le preferite'}</button>
    </div>
    <div class="row">
      <button type="button" class="btn alt" id="phBack">Torna all'album</button>
      ${ph.pin ? '' : '<button type="button" class="btn danger" id="phDel">Butta via</button>'}
    </div>`, 'photos');
  if (!keepPng || !png || png.id !== id) { png = null; renderPng(ui, ph).then(blob => { if (cur && cur.id === id) png = { id, blob }; }).catch(() => {}); }
  const B = $('sheetBody');
  B.querySelector('#phBack').addEventListener('click', () => openAlbum(ui));
  B.querySelector('#phCapSave').addEventListener('click', async () => {
    const r = await ui.act('photos.caption', { id, caption: F.cleanCaption(B.querySelector('#phCap').value) });
    if (r && r.ok) { ui.sfx.pop(); openPhoto(ui, id, true); } else if (r && r.say) ui.say(r.say);
  });
  B.querySelector('#phPin').addEventListener('click', async () => {
    const r = await ui.act('photos.pin', { id, on: !ph.pin });
    if (r && r.ok) { if (r.pin) ui.sfx.ding(); else ui.sfx.pop(); openPhoto(ui, id, true); } else if (r && r.say) ui.say(r.say);
  });
  const del = B.querySelector('#phDel');
  if (del) del.addEventListener('click', async () => {
    if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Confermi? Tocca ancora'; return; }
    const r = await ui.act('photos.remove', { id });
    if (r && r.ok) { ui.sfx.pop(); openAlbum(ui); } else if (r && r.say) ui.say(r.say);
  });
  B.querySelector('#phShare').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    // Se è già pronta, si condivide subito: su iPhone la condivisione vuole il tocco "fresco".
    let blob = png && png.id === id ? png.blob : null;
    if (!blob) { b.disabled = true; b.textContent = 'Un attimo…'; try { blob = await renderPng(ui, ph); } catch { blob = null; } b.disabled = false; b.textContent = 'Salva sul telefono'; }
    if (!blob) { ui.say('Non riesco a preparare la foto.'); return; }
    sharePng(ui, blob, ph);
  });
}

// ---------- foto vera, per il telefono ----------
function loadImage(src) {
  return new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src; });
}
async function renderPng(ui, ph) {
  const W = 1080, M = 60, PW = W - 2 * M, PH = Math.round(PW * VIEW.h / VIEW.w), H = M + PH + 230;
  const svg = svgDoc(ui, ph, PW, PH);
  let im, url = null;
  try {
    url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    im = await loadImage(url);
  } catch {
    im = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdfb'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffe3e8'; g.fillRect(M, M, PW, PH);
  g.drawImage(im, M, M, PW, PH);
  g.strokeStyle = 'rgba(43,24,56,.08)'; g.lineWidth = 2; g.strokeRect(M, M, PW, PH);
  g.textBaseline = 'middle';
  if (ph.caption) {
    g.fillStyle = '#2b1838'; g.textAlign = 'left';
    let size = 58;
    g.font = `${size}px ${HAND}`;
    while (size > 30 && g.measureText(ph.caption).width > PW - 220) { size -= 4; g.font = `${size}px ${HAND}`; }
    g.fillText(ph.caption, M + 10, M + PH + 105, PW - 200);
  }
  g.fillStyle = '#9a8aa0'; g.textAlign = 'right';
  g.font = '600 34px -apple-system, system-ui, sans-serif';
  g.fillText(new Date(ph.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }), W - M - 6, M + PH + 105);
  const pl = ph.by && ui.s.players[ph.by];
  if (pl) { g.fillStyle = pl.color; g.beginPath(); g.arc(W - M - 10, M + PH + 170, 10, 0, Math.PI * 2); g.fill(); }
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('png'))), 'image/png'));
}
function sharePng(ui, blob, ph) {
  const d = new Date(ph.at);
  const name = `nido-${String(ph.name || 'foto').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${ph.id}.png`;
  let file = null;
  try { file = new File([blob], name, { type: 'image/png' }); } catch { file = null; }
  const download = () => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    navigator.share({ files: [file], title: 'Foto ricordo' }).catch(err => { if (!err || err.name !== 'AbortError') download(); });
  } else download();
}

// ---------- modulo ----------
const CAM_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 13 a3 3 0 0 1 3 -3 h4 l2.5 -3.5 h7 L26 10 h4 a3 3 0 0 1 3 3 v15 a3 3 0 0 1 -3 3 H10 a3 3 0 0 1 -3 -3Z" fill="#ff8fa8"/><circle cx="20" cy="20.5" r="7.2" fill="#fff"/><circle cx="20" cy="20.5" r="4.6" fill="#2b1838"/><circle cx="21.8" cy="18.8" r="1.4" fill="#fff"/><circle cx="29" cy="14.5" r="1.6" fill="#ffc23d"/></svg>`;

export default {
  id: 'photos',
  games: [],
  install(ui) {
    import('./index.js').then(m => { mods = m.UI_MODULES; cache.clear(); }).catch(() => {});
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    const stage = $('stage');
    if (!stage) return;
    camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'ph-cam';
    camBtn.setAttribute('aria-label', 'Scatta una foto');
    camBtn.hidden = true;
    camBtn.innerHTML = CAM_ICON;
    camBtn.addEventListener('click', () => { if (ui.lockGate && ui.lockGate('foto')) return; shoot(ui); }); // livelli: le foto si aprono al livello 4
    stage.appendChild(camBtn);
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('[data-photos-album]')) { ui.sfx.tap(); openAlbum(ui); }
    });
  },
  onEvent(ev, ui, mine) {
    if (!mine && ev.type === 'photos.take' && ev.result && ev.result.ok) {
      ui.toastBy(ev.by, `ha scattato una foto di ${(ui.s && ui.s.pet && ui.s.pet.name) || 'lui'}`);
      ui.sfx.ding();
    }
    if (!mine) refreshIfOpen(ui);
  },
  drawItems() { return ''; },
  frame(ui) {
    if (!camBtn) return;
    const show = petHere(ui);
    if (show !== camShown) { camShown = show; camBtn.hidden = !show; if (!show) closePreview(true); }
  },
  diary(ui) {
    const n = photoCount(ui);
    return `<h3>Foto ricordo</h3>
      <p class="muted">${n ? `${n} foto nell'album.` : 'Ancora nessuna: tocca la macchina fotografica in alto a destra.'}</p>
      <div class="row"><button type="button" class="btn alt" data-photos-album>Sfoglia le foto</button></div>`;
  },
};
