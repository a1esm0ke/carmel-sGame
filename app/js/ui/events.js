// Modulo "events": interfaccia di Feste e missioni.
// - Durante una festa: decorazioni nella stanza (drawItems), costume sul cucciolo (petOverlay),
//   un pulsante col calendario in alto a destra, e l'attività a tema nel foglio "Feste e missioni".
// - Pasqua: gli ovetti nascosti si toccano direttamente nella stanza. Natale: il regalo sotto l'albero anche.
// - Missioni della settimana: nel foglio, nel menu Gioca ("Missioni") e nel Diario → Collezioni.
//   Quando una missione è completata, il telefono ritira da solo il premio (events.claim, una volta sola).
import * as EV from '../features/events.js';
import * as R from '../rarity.js';
import { wardrobeOf } from '../features/wardrobe.js';

const INK = '#2b1838', PINK = '#ff8fa8', SUN = '#ffc23d';
const st = { btn: null, last: 0, claimAt: 0, claiming: {}, dayKey: '', active: [], ui: null };

const CSS = `
.ev-btn { position: absolute; right: 12px; top: 226px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  background: #fff; box-shadow: 0 4px 0 rgba(43,24,56,.12); display: grid; place-items: center; }
.ev-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.ev-btn svg { width: 30px; height: 30px; }
.ev-btn[hidden] { display: none; }
.ev-btn .ev-dot { position: absolute; right: 1px; top: 1px; width: 13px; height: 13px; border-radius: 50%; background: ${SUN}; border: 2.5px solid #fff; animation: evdot 1.6s ease-in-out infinite; }
@keyframes evdot { 50% { transform: scale(1.18); } }
.ev-card { border-radius: 20px; padding: 12px 14px; margin: 0 0 12px; background: linear-gradient(135deg, #fff3d6, #ffe1e8); }
.ev-card.season { background: linear-gradient(135deg, #e8f6ee, #fff6f8); }
.ev-head { display: flex; gap: 10px; align-items: center; }
.ev-head svg { width: 44px; height: 44px; flex: none; }
.ev-head b { font: 600 19px/1.1 Fredoka, Nunito, sans-serif; display: block; }
.ev-head small { color: #6b5674; font-weight: 800; font-size: 13px; }
.ev-card p { margin: 8px 0; line-height: 1.35; }
.ev-card .btn { min-height: 42px; font-size: 15px; }
.ev-card .btn[disabled] { opacity: .5; }
.ev-adv { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; margin: 8px 0; }
.ev-adv i { font-style: normal; aspect-ratio: 1; border-radius: 10px; display: grid; place-items: center; font: 600 15px Fredoka, Nunito, sans-serif;
  background: #c94b4b; color: #fff; box-shadow: inset 0 -3px 0 rgba(0,0,0,.15); position: relative; }
.ev-adv i:nth-child(3n) { background: #2f8a57; }
.ev-adv i:nth-child(4n) { background: #a86a00; }
.ev-adv i.open { background: #fff; color: ${INK}; box-shadow: inset 0 0 0 2px #efdbe3; }
.ev-adv i.open::after { content: ''; position: absolute; right: 3px; top: 3px; width: 7px; height: 7px; border-radius: 50%; background: ${PINK}; }
.ev-adv i.next { outline: 3px dashed ${SUN}; outline-offset: 1px; }
.ev-adv i.later { opacity: .45; }
.ev-keep { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-weight: 800; font-size: 14px; color: #6b5674; }
.ev-keep svg { width: 26px; height: 26px; }
.ev-who { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0; }
.ev-who span { border-radius: 99px; padding: 2px 10px; font-weight: 800; font-size: 13px; background: #fff; }
.ev-ms { display: grid; gap: 8px; margin: 8px 0; }
.ev-m { background: #fff6f8; border-radius: 16px; padding: 10px 12px; display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; align-items: center; }
.ev-m b { font: 600 16px/1.2 Fredoka, Nunito, sans-serif; }
.ev-m .ev-two { display: inline-block; margin-left: 6px; background: ${PINK}; color: #fff; border-radius: 99px; padding: 0 7px; font: 800 11px Nunito, sans-serif; vertical-align: 2px; }
.ev-m .ev-bar { grid-column: 1; height: 9px; border-radius: 9px; background: #f1e1e8; overflow: hidden; }
.ev-m .ev-bar i { display: block; height: 100%; background: ${SUN}; border-radius: 9px; }
.ev-m small { color: #6b5674; font-weight: 800; font-size: 13px; }
.ev-m .ev-rw { grid-row: span 2; display: inline-flex; align-items: center; gap: 3px; font-weight: 800; color: #8a5a3c; }
.ev-m .ev-rw svg { width: 15px; height: 17px; }
.ev-m.done { background: #e3f6ea; }
.ev-m .btn { min-height: 36px; padding: 0 12px; font-size: 14px; }
.ev-medal { display: flex; align-items: center; gap: 10px; background: #fff3d6; border-radius: 16px; padding: 8px 12px; font-weight: 800; }
.ev-medal svg { width: 36px; height: 36px; flex: none; }
.ev-col { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 12px; }
.ev-it { display: grid; justify-items: center; gap: 2px; width: 84px; text-align: center; background: #fff6f8; border-radius: 14px; padding: 8px 4px; }
.ev-it svg { width: 36px; height: 36px; }
.ev-it b { font: 600 13px/1.15 Fredoka, Nunito, sans-serif; }
.ev-it small { font-size: 11px; color: #6b5674; font-weight: 800; }
.ev-it.miss { opacity: .45; }
.ev-it.miss svg { filter: grayscale(1); }
@keyframes evfw { 0% { transform: scale(.2); opacity: 0; } 25% { opacity: 1; } 70% { opacity: .9; } 100% { transform: scale(1.15); opacity: 0; } }
.ev-fw { transform-box: fill-box; transform-origin: center; animation: evfw 2.4s ease-out infinite; }
@keyframes evsway { 50% { transform: rotate(4deg); } }
.ev-sway { transform-box: fill-box; transform-origin: top center; animation: evsway 3s ease-in-out infinite; }
@keyframes evglow { 50% { opacity: .35; } }
.ev-glow { animation: evglow 1.8s ease-in-out infinite; }
`;

const svg = (vb, inner) => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const CAL = svg('0 0 40 40', `<rect x="7" y="9" width="26" height="24" rx="5" fill="#fff" stroke="${INK}" stroke-width="2.2"/><path d="M7 15 a5 5 0 0 1 5 -6 h16 a5 5 0 0 1 5 6z" fill="${PINK}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 6 v6 M26 6 v6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M20 29 C14 25 15 20.5 17.6 20.8 C18.7 21 19.5 21.7 20 22.5 C20.5 21.7 21.3 21 22.4 20.8 C25 20.5 26 25 20 29Z" fill="${SUN}" stroke="${INK}" stroke-width="1.5"/></svg>`);
const TILE_ICON = svg('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#fff3d6"/>` + CAL.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''));
const MEDAL = svg('0 0 40 40', `<path d="M13 3 h6 l3 12 h-6z M27 3 h-6 l-3 12 h6z" fill="${PINK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="20" cy="25" r="11" fill="${SUN}" stroke="${INK}" stroke-width="2"/><path d="M20 18.5 l2 4.3 4.6.5 -3.4 3.1 1 4.6 -4.2-2.4 -4.2 2.4 1-4.6 -3.4-3.1 4.6-.5z" fill="#fff"/></svg>`);
const ACORN = (A) => `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;
const GAME_ICON = svg('0 0 40 40', `<circle cx="20" cy="20" r="18" fill="#fff3d6"/><circle cx="20" cy="23" r="9" fill="${SUN}" stroke="${INK}" stroke-width="2"/><path d="M14 6 h5 l2.4 8.5 h-5z M26 6 h-5 l-2.4 8.5 h5z" fill="${PINK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M20 18.4 l1.5 3.2 3.4.4 -2.5 2.3 .7 3.4 -3.1-1.8 -3.1 1.8 .7-3.4 -2.5-2.3 3.4-.4z" fill="#fff"/></svg>`);

// ---------- disegni dei ricordi e degli adesivi (viewBox 0 0 40 40) ----------
function keepArt(id, variant) {
  const gold = variant === 'oro', stars = variant === 'stelle';
  const f = (c) => (gold ? '#ffd34d' : stars ? '#4a4fb0' : c);
  const o = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`;
  let x = '';
  switch (id) {
    case 'natale': x = `<rect x="16" y="6" width="8" height="6" rx="2" fill="#c9c2cc" ${o}/><circle cx="20" cy="23" r="12" fill="${f('#e04848')}" ${o}/><path d="M11 21 q9 5 18 0" stroke="#fff" stroke-width="2.4" fill="none" opacity=".8"/>`; break;
    case 'capodanno': x = `<path d="M20 5 l4.2 9 9.8 1 -7.4 6.6 2.2 9.6 -8.8-5.1 -8.8 5.1 2.2-9.6 -7.4-6.6 9.8-1z" fill="${f(SUN)}" ${o}/><path d="M8 33 q6 -6 12 0 t12 0" stroke="${PINK}" stroke-width="2.4" fill="none"/>`; break;
    case 'pasqua': x = `<ellipse cx="20" cy="22" rx="11" ry="14" fill="${f('#8fd3ff')}" ${o}/><path d="M9.5 20 l4 -3 3.5 3 3 -3 3.5 3 3 -3 4 3" stroke="#fff" stroke-width="2.2" fill="none"/><circle cx="15" cy="27" r="2" fill="${PINK}"/><circle cx="25" cy="27" r="2" fill="${SUN}"/>`; break;
    case 'carnevale': x = `<path d="M5 17 q15 -8 30 0 q0 9 -7 10 q-5 0 -8 -4 q-3 4 -8 4 q-7 -1 -7 -10z" fill="${f(PINK)}" ${o}/><ellipse cx="13" cy="19" rx="3.6" ry="2.6" fill="#fff"/><ellipse cx="27" cy="19" rx="3.6" ry="2.6" fill="#fff"/><path d="M35 15 q4 -6 1 -11" stroke="${SUN}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`; break;
    case 'sanvalentino': x = `<path d="M20 33 C6 24 8 11 15 11 C17.6 11 19.2 12.6 20 14.4 C20.8 12.6 22.4 11 25 11 C32 11 34 24 20 33Z" fill="${f('#ff6b8b')}" ${o}/><path d="M14 16 q-2 3 0 6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/>`; break;
    case 'halloween': x = `<path d="M20 9 q2 -4 5 -4" stroke="#4f9a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="20" cy="23" rx="14" ry="11" fill="${f('#f08a24')}" ${o}/><path d="M14 20 l3 -3 3 3z M20 20 l3 -3 3 3z" fill="${INK}"/><path d="M13 26 q7 5 14 0" stroke="${INK}" stroke-width="2" fill="none"/>`; break;
    case 'ferragosto': x = `<path d="M5 14 a15 15 0 0 0 30 0z" fill="${f('#5fb84a')}" ${o}/><path d="M8 14 a12 12 0 0 0 24 0z" fill="${gold ? '#fff0a0' : '#ff6b6b'}"/><circle cx="15" cy="18" r="1.3" fill="${INK}"/><circle cx="21" cy="21" r="1.3" fill="${INK}"/><circle cx="26" cy="17" r="1.3" fill="${INK}"/>`; break;
    case 'primavera': x = `${[0, 72, 144, 216, 288].map(a => `<ellipse cx="20" cy="11" rx="5" ry="7" fill="${f('#ffb3c5')}" ${o} transform="rotate(${a} 20 20)"/>`).join('')}<circle cx="20" cy="20" r="5" fill="${SUN}" ${o}/>`; break;
    case 'estate': x = `${Array.from({ length: 10 }, (_, i) => `<ellipse cx="20" cy="8" rx="3.5" ry="6" fill="${f(SUN)}" stroke="#a86a00" stroke-width="1.2" transform="rotate(${i * 36} 20 20)"/>`).join('')}<circle cx="20" cy="20" r="7" fill="#8a5a3c" ${o}/>`; break;
    case 'autunno': x = `<path d="M20 4 l3 8 6 -3 -1 7 7 1 -5 5 3 4 -8 -1 -1 9 h-8 l-1 -9 -8 1 3 -4 -5 -5 7 -1 -1 -7 6 3z" fill="${f('#e0832f')}" ${o}/><path d="M20 15 v21" stroke="${INK}" stroke-width="1.8"/>`; break;
    case 'inverno': x = `<g stroke="${f('#6fb6e8')}" stroke-width="3" stroke-linecap="round">${[0, 60, 120].map(a => `<path d="M20 5 v30 M15 9 l5 4 5 -4 M15 31 l5 -4 5 4" transform="rotate(${a} 20 20)" fill="none"/>`).join('')}</g>`; break;
    default: x = `<circle cx="20" cy="20" r="12" fill="${f(PINK)}" ${o}/>`;
  }
  const spark = gold || stars ? `<path d="M33 5 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4z" fill="${stars ? '#fff6a8' : '#fff'}" stroke="${INK}" stroke-width=".8"/>` : '';
  return svg('0 0 40 40', x + spark);
}
const STICKER_ART = {
  cuoricino: `<path d="M20 31 C8 23 10 12 16 12 C18 12 19.4 13.4 20 15 C20.6 13.4 22 12 24 12 C30 12 32 23 20 31Z" fill="#ff6b8b"/>`,
  stellina: `<path d="M20 8 l3.6 7.6 8.4 1 -6.2 5.7 1.7 8.2 -7.5-4.3 -7.5 4.3 1.7-8.2 -6.2-5.7 8.4-1z" fill="${SUN}"/>`,
  nuvoletta: `<path d="M11 28 a6 6 0 0 1 1 -12 a8 8 0 0 1 15 -1 a6.5 6.5 0 0 1 2 13z" fill="#fff" stroke="#9aa8f0" stroke-width="2"/>`,
  fragolina: `<path d="M20 32 C10 26 10 15 20 15 C30 15 30 26 20 32Z" fill="#ff5a6a"/><path d="M14 15 l6 -5 6 5z" fill="#5fb84a"/><circle cx="17" cy="21" r="1" fill="#fff"/><circle cx="23" cy="23" r="1" fill="#fff"/>`,
  arcobaleno: `<path d="M7 28 a13 13 0 0 1 26 0" stroke="#ff6b6b" stroke-width="3.5" fill="none"/><path d="M11 28 a9 9 0 0 1 18 0" stroke="${SUN}" stroke-width="3.5" fill="none"/><path d="M15 28 a5 5 0 0 1 10 0" stroke="#5fb84a" stroke-width="3.5" fill="none"/>`,
  tazza: `<rect x="11" y="16" width="15" height="14" rx="4" fill="${PINK}"/><path d="M26 19 a4 4 0 0 1 0 7" stroke="${PINK}" stroke-width="3" fill="none"/><path d="M15 13 q2 -3 0 -5 M20 13 q2 -3 0 -5" stroke="#c9c2cc" stroke-width="2" fill="none"/>`,
  gattino: `<circle cx="20" cy="23" r="9" fill="#ffc062"/><path d="M12 18 l1 -8 6 5z M28 18 l-1 -8 -6 5z" fill="#ffc062"/><circle cx="17" cy="22" r="1.3" fill="${INK}"/><circle cx="23" cy="22" r="1.3" fill="${INK}"/><path d="M16 31 l4 -2 4 2 -4 2z" fill="#e23d78"/>`,
  luna: `<path d="M24 8 a12 12 0 1 0 8 18 a10 10 0 0 1 -8 -18z" fill="#fff4c9" stroke="#a86a00" stroke-width="1.6"/><path d="M15 20 q2 2 4 0" stroke="${INK}" stroke-width="1.5" fill="none"/>`,
  mongolfiera: `<path d="M20 6 a10 10 0 0 1 10 10 q0 6 -7 11 h-6 q-7 -5 -7 -11 a10 10 0 0 1 10 -10z" fill="#8fd3ff"/><path d="M20 6 q-4 10 -3 21 M20 6 q4 10 3 21" stroke="#fff" stroke-width="2" fill="none"/><rect x="17" y="29" width="6" height="5" rx="1" fill="#8a5a3c"/>`,
  unicorno: `<circle cx="20" cy="23" r="9" fill="#fff" stroke="#d7a3c1" stroke-width="2"/><path d="M20 5 l3 10 h-6z" fill="${SUN}"/><path d="M12 21 q-3 4 0 8" stroke="#b48ae6" stroke-width="3" fill="none"/><circle cx="23" cy="22" r="1.3" fill="${INK}"/>`,
  cometa: `<path d="M26 14 q-8 6 -20 18 q10 -14 14 -18z" fill="${SUN}" opacity=".5"/><path d="M28 7 l2.4 5 5.4.6 -4 3.7 1.1 5.3 -4.9-2.8 -4.9 2.8 1.1-5.3 -4-3.7 5.4-.6z" fill="${SUN}" stroke="#a86a00" stroke-width="1"/>`,
  zampetta: `<ellipse cx="20" cy="26" rx="8" ry="6.5" fill="${SUN}"/><circle cx="12" cy="17" r="3.2" fill="${SUN}"/><circle cx="17" cy="12" r="3.2" fill="${SUN}"/><circle cx="23" cy="12" r="3.2" fill="${SUN}"/><circle cx="28" cy="17" r="3.2" fill="${SUN}"/>`,
};
const stickerArt = (id) => svg('0 0 40 40', `<circle cx="20" cy="20" r="18" fill="#fff" stroke="#efdbe3" stroke-width="2"/>${STICKER_ART[id] || ''}`);

// ---------- utilità ----------
const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
const fmt = (key, opts = { day: 'numeric', month: 'long' }) => new Date(`${key}T12:00:00Z`).toLocaleDateString('it-IT', { ...opts, timeZone: 'UTC' });
function active(ui) {
  const s = ui.s;
  if (!s) return [];
  const key = ui.S.dateKey(ui.now(), s.tz) + '|' + (s.tz || '');
  if (key !== st.dayKey) { st.dayKey = key; st.active = EV.activeEvents(s, ui.now()); }
  return st.active;
}
const petHome = (s) => !!(s && s.phase === 'pet' && s.pet && !s.pet.away);
const dayIt = (key) => { const d = +key.slice(8, 10); return d === 1 ? fmt(key).replace(/^1 /, '1° ') : fmt(key); };
const dal = (key) => { const d = +key.slice(8, 10); return d === 8 || d === 11 ? `dall'${dayIt(key)}` : `dal ${dayIt(key)}`; };
const al = (key) => { const d = +key.slice(8, 10); return d === 8 || d === 11 ? `all'${dayIt(key)}` : `al ${dayIt(key)}`; };
const rangeText = (o) => (o.from === o.to ? dayIt(o.from) : `${dal(o.from)} ${al(o.to)}`);

// Qualcosa da fare oggi per me in questa festa?
function pending(ui, o) {
  const s = ui.s, pid = ui.me && ui.me.pid;
  if (!pid) return false;
  const k = o.def.kind;
  if (k === 'hunt') return EV.eggsToday(s, ui.now()).some(e => !e.got);
  if (k === 'xmas') { const t = ui.now(), v = EV.adventOf(s, t, pid), g = EV.giftOf(s, t, pid); return (!!v && !v.openedToday && !!v.next) || (!!g && g.giftDay && !g.giftOpen); }
  return !EV.todayFor(s, ui.now(), o, pid).done;
}

// ---------- il foglio ----------
function eventCard(ui, o) {
  const s = ui.s, esc = ui.esc, pid = ui.me && ui.me.pid, t = ui.now(), def = o.def;
  const E = EV.eventsOf(s), keep = E.keeps[o.key];
  let body = '';
  if (def.kind === 'tap' || def.kind === 'pair' || def.kind === 'knock') {
    const td = EV.todayFor(s, t, o, pid);
    const can = petHome(s) && !s.pet.asleep;
    body += `<button type="button" class="btn" data-ev-do="play" data-ev="${o.id}" ${td.done || !can ? 'disabled' : ''}>${esc(td.done ? 'Fatto oggi: a domani!' : def.btn)}</button>`;
    if (!can && !td.done) body += `<p class="muted">${s.pet && s.pet.asleep ? 'Sta dormendo: si festeggia quando si sveglia.' : 'Si festeggia quando è a casa.'}</p>`;
    if (def.kind === 'pair') {
      const a = E.act[o.key] || {};
      body += `<div class="ev-who">${Object.keys(s.players).map(id => `<span style="color:${ui.player(id).color}">${esc(ui.player(id).name)} ${a.n && a.n[id] ? '♥' : '…'}</span>`).join('')}</div>`;
    }
  } else if (def.kind === 'hunt') {
    const eggs = EV.eggsToday(s, t), got = eggs.filter(e => e.got).length;
    body += `<p><b>Ovetti trovati oggi: ${got} su ${eggs.length}</b></p>
      <button type="button" class="btn" data-ev-do="hunt" ${got >= eggs.length || !petHome(s) ? 'disabled' : ''}>${got >= eggs.length ? 'Tutti trovati! Domani ce ne sono altri' : 'Cerca nella stanza'}</button>`;
  } else if (def.kind === 'xmas') {
    const v = EV.adventOf(s, t, pid), g = EV.giftOf(s, t, pid);
    if (v) { // le porticine: solo dal 1° al 24 dicembre, dal 2027 (EV.ADVENT_FROM)
      const cells = Array.from({ length: 24 }, (_, i) => {
        const d = i + 1, open = v.doors[d];
        const cls = open ? 'open' : d === v.next && !v.openedToday ? 'next' : d > v.dom ? 'later' : '';
        return `<i class="${cls}" title="${open ? esc(EV.adventGift(o.year, d, pid)) : ''}">${d}</i>`;
      }).join('');
      body += `<div class="ev-adv" aria-label="Calendario dell'Avvento">${cells}</div>`;
      if (v.next && !v.openedToday) body += `<button type="button" class="btn" data-ev-do="advent">Apri la porticina ${v.next}</button>`;
      else if (v.next) body += `<button type="button" class="btn" disabled>Porticina di oggi aperta: a domani!</button>`;
      else body += '<p class="muted">Tutte le porticine sono aperte.</p>';
      const last = Object.keys(v.doors).map(Number).sort((a, b) => b - a)[0];
      if (last) body += `<p class="muted">Nell'ultima porticina: ${esc(EV.adventGift(o.year, last, pid))}.</p>`;
      body += `<p class="muted">Il 25 dicembre sotto l'albero c'è un regalo per ciascuno.</p>`;
    }
    if (g && g.giftDay) body += `<div class="row" style="margin-top:8px"><button type="button" class="btn alt" data-ev-do="gift" ${g.giftOpen ? 'disabled' : ''}>${g.giftOpen ? 'Regalo aperto' : 'Apri il regalo sotto l\'albero'}</button></div>`;
  }
  const kd = keep ? { name: keep.name, rarity: keep.rarity } : null;
  const keepLine = keep
    ? `<div class="ev-keep">${keepArt(o.id, /stelle/.test(keep.name) ? 'stelle' : /d'oro/.test(keep.name) ? 'oro' : null)} Ricordo: ${esc(kd.name)} ${R.badge(kd.rarity)}</div>`
    : `<div class="ev-keep">${keepArt(o.id)} Ricordo da conquistare: ${esc(def.keep.name.toLowerCase())} ${R.badge(def.keep.rarity)}</div>`;
  return `<section class="ev-card${def.season !== undefined ? ' season' : ''}"><div class="ev-head">${keepArt(o.id)}<div><b>${esc(def.name)}${o.isPeak && def.season === undefined ? ' – oggi!' : ''}</b><small>${esc(rangeText(o))}</small></div></div>
    <p>${esc(EV.textOf(o, 'desc'))}</p>${body}${keepLine}</section>`;
}

function missionsHtml(ui) {
  const s = ui.s, esc = ui.esc, A = ui.A;
  const w = EV.weekView(s, ui.now());
  const ids = Object.keys(s.players || {});
  const rows = w.list.map(m => {
    let prog = `${m.p}/${m.n}`;
    if (m.kind === 'each' && ids.length >= 2) prog = ids.map(id => `${esc(ui.player(id).name)} ${Math.min(m.n, (m.by && m.by[id]) || 0)}/${m.n}`).join(' · ');
    const status = m.claimed ? '<small>Fatto! Premio ritirato</small>'
      : m.done ? `<button type="button" class="btn" data-ev-do="claim" data-id="${esc(m.id)}">Ritira</button>`
      : `<small>${prog}</small>`;
    return `<div class="ev-m${m.done ? ' done' : ''}"><b>${esc(m.text)}${m.both ? '<span class="ev-two">in due</span>' : ''}</b>
      <span class="ev-rw">+${m.coins} ${ACORN(A)}</span>
      <div class="ev-bar"><i style="width:${Math.round(100 * Math.min(1, m.p / m.n))}%"></i></div>
      <div style="grid-column:1/-1">${status}</div></div>`;
  }).join('');
  const medal = w.medal
    ? `<div class="ev-medal">${MEDAL}<span>Medaglia della settimana conquistata! Che squadra, tutti e tre.</span></div>`
    : `<div class="ev-medal">${MEDAL}<span>Completatele tutte e tre: medaglia della settimana e +${EV.COINS.medal} zampette.</span></div>`;
  return `<h3 id="evMissions">Missioni della settimana</h3>
    <p class="muted">Tre missioni per voi, nuove ogni lunedì. Niente fretta: se non ci riuscite, domenica sera scadono e basta.</p>
    <div class="ev-ms">${rows || '<p class="muted">Le missioni arrivano col cucciolo.</p>'}</div>${medal}`;
}

function sheetHtml(ui) {
  const s = ui.s, esc = ui.esc;
  const list = active(ui);
  const cards = list.map(o => eventCard(ui, o)).join('');
  return `<h2>Feste e missioni</h2>
    ${cards || '<p class="muted">Oggi non c\'è nessuna festa. Ma le missioni della settimana sì!</p>'}
    ${missionsHtml(ui)}`; // le feste che verranno non si mostrano prima: ognuna si vede solo nei suoi giorni
}

function render(ui, focus) {
  ui.openSheet(sheetHtml(ui), 'feste');
  const body = document.getElementById('sheetBody');
  if (!body) return;
  body.querySelectorAll('[data-ev-do]').forEach(b => b.addEventListener('click', () => run(ui, b)));
  if (focus === 'missioni') { const h = document.getElementById('evMissions'); if (h) h.scrollIntoView({ block: 'start' }); }
}
function rerender(ui) {
  if (sheetKind() !== 'feste') return;
  const body = document.getElementById('sheetBody'), y = body ? body.scrollTop : 0;
  render(ui);
  if (body) body.scrollTop = y;
}

async function run(ui, b) {
  ui.sfx.tap();
  const what = b.dataset.evDo;
  if (what === 'hunt') {
    ui.closeSheet();
    ui.setHint('Cerca gli ovetti nascosti nella stanza e toccali!');
    setTimeout(() => ui.setHint(''), 6000);
    return;
  }
  b.disabled = true;
  if (what === 'play') await ui.act('events.play', { ev: b.dataset.ev });
  else if (what === 'advent') await ui.act('events.advent', {});
  else if (what === 'gift') await ui.act('events.gift', {});
  else if (what === 'claim') await ui.act('events.claim', { id: b.dataset.id });
  rerender(ui);
}

export function openFeste(ui, focus) {
  if (!ui.s) return;
  render(ui, focus);
}

// ---------- la stanza ----------
const hearts = (pts, c) => pts.map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 7 C-7 2 -6 -4 -2.6 -4 C-1.3 -4 -.4 -3.2 0 -2.2 C.4 -3.2 1.3 -4 2.6 -4 C6 -4 7 2 0 7Z" fill="${c}"/>`).join('');
function decor(ui, o, t) {
  const h = ui.S.hourOf(t, ui.s.tz);
  switch (o.id) {
    case 'natale': {
      const dom = +o.today.slice(8, 10);
      let x = `<g transform="translate(160 218)">
        <rect x="-8" y="-12" width="16" height="12" rx="3" fill="#c98a4a" stroke="${INK}" stroke-width="1.5"/>
        <path d="M0 -70 L18 -38 H10 L22 -14 H-22 L-10 -38 H-18Z" fill="#3f9a5a" stroke="#2a6b3d" stroke-width="2" stroke-linejoin="round"/>
        <path d="M0 -78 l2.6 5.4 5.9.7 -4.4 4 1.2 5.8 -5.3-3 -5.3 3 1.2-5.8 -4.4-4 5.9-.7z" fill="${SUN}" stroke="#a86a00" stroke-width="1"/>
        <circle class="bulb" cx="-6" cy="-44" r="3" fill="#ff4d4d"/><circle class="bulb" cx="8" cy="-30" r="3" fill="${SUN}" style="animation-delay:.5s"/>
        <circle class="bulb" cx="-12" cy="-22" r="3" fill="#8fd3ff" style="animation-delay:1s"/><circle class="bulb" cx="12" cy="-20" r="3" fill="${PINK}" style="animation-delay:1.4s"/></g>`;
      if (dom >= 24) x += `<g transform="translate(128 218)"><rect x="-9" y="-12" width="18" height="12" rx="2" fill="${PINK}" stroke="${INK}" stroke-width="1.4"/><path d="M0 -12 v12" stroke="#fff" stroke-width="2.4"/></g>`;
      const v = ui.me && EV.giftOf(ui.s, t, ui.me.pid);
      if (v && v.giftDay && !v.giftOpen && petHome(ui.s)) x += giftBox();
      return x;
    }
    case 'capodanno': {
      let x = `<path d="M20 40 Q110 58 200 40" stroke="#c9a14a" stroke-width="1.6" fill="none"/>`
        + [35, 65, 95, 125, 155, 185].map((cx, i) => `<g class="ev-sway" style="animation-delay:${i * .3}s"><path d="M${cx} ${46 + Math.sin(i) * 3} v8" stroke="#c9a14a" stroke-width="1.2"/><path transform="translate(${cx} ${60 + Math.sin(i) * 3})" d="M0 -6 l1.8 3.8 4.1.5 -3 2.8 .8 4.1 -3.7-2.1 -3.7 2.1 .8-4.1 -3-2.8 4.1-.5z" fill="${i % 2 ? SUN : PINK}"/></g>`).join('');
      if (h >= 18 || h < 2 || o.today.endsWith('-12-31') || o.today.endsWith('-01-01')) {
        x += `<g clip-path="url(#winClip)">${[[78, 118, SUN, 0], [140, 104, PINK, .8], [110, 150, '#8fd3ff', 1.6]].map(([cx, cy, c, d]) =>
          `<g class="ev-fw" style="animation-delay:${d}s">${Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return `<path d="M${cx + Math.cos(a) * 5} ${cy + Math.sin(a) * 5} L${(cx + Math.cos(a) * 15).toFixed(1)} ${(cy + Math.sin(a) * 15).toFixed(1)}" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}</g>`).join('')}</g>`;
      }
      return x;
    }
    case 'sanvalentino':
      return `<path d="M20 38 Q110 60 200 38" stroke="#e8a0b4" stroke-width="1.6" fill="none"/>`
        + `<g class="ev-sway">${hearts([[36, 48, 1.1], [66, 55, .9], [96, 59, 1.2], [126, 59, .9], [156, 55, 1.1], [186, 47, .8]], '#ff6b8b')}</g>`;
    case 'carnevale': {
      const cols = [PINK, SUN, '#8fd3ff', '#8fd16a', '#b48ae6'];
      const dots = Array.from({ length: 26 }, (_, i) => `<circle cx="${(30 + (i * 53) % 340)}" cy="${(486 + (i * 31) % 58)}" r="${2 + (i % 3) * .6}" fill="${cols[i % 5]}"/>`).join('');
      const fil = [[206, PINK], [232, SUN], [378, '#8fd3ff']].map(([x0, c], i) => `<path class="ev-sway" style="animation-delay:${i * .5}s" d="M${x0} 30 q8 10 0 20 q-8 10 0 20 q8 10 0 20" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('');
      return dots + fil;
    }
    case 'pasqua': {
      const eggs = EV.eggsToday(ui.s, t).filter(e => !e.got);
      return `<g transform="translate(118 218)"><path d="M-14 -10 h28 l-3 10 h-22z" fill="#c98a4a" stroke="${INK}" stroke-width="1.4"/><path d="M-12 -10 q12 -16 24 0" stroke="#a86a00" stroke-width="2" fill="none"/><ellipse cx="-5" cy="-12" rx="4" ry="5" fill="${PINK}"/><ellipse cx="5" cy="-12" rx="4" ry="5" fill="#8fd3ff"/></g>`
        + eggs.map(e => `<g transform="translate(${e.x} ${e.y})"><ellipse cx="0" cy="-8" rx="7" ry="9" fill="${e.color}" stroke="${INK}" stroke-width="1.4"/><path d="M-6.5 -9 l3 -2 3 2 3 -2 3.5 2" stroke="#fff" stroke-width="1.6" fill="none"/></g>`).join('');
    }
    case 'halloween':
      return `<g transform="translate(140 218)"><ellipse cx="0" cy="-11" rx="15" ry="11" fill="#f08a24" stroke="${INK}" stroke-width="1.5"/><path d="M0 -22 q1 -5 5 -6" stroke="#4f9a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <path class="ev-glow" d="M-7 -13 l3 -3 3 3z M1 -13 l3 -3 3 3z M-7 -7 q7 4 14 0 q-7 2 -14 0z" fill="#ffe680"/></g>
        <path d="M0 0 L60 0 Q38 22 0 60Z" fill="none" stroke="#d9d0de" stroke-width="1.2"/><path d="M0 0 L40 30 M0 0 L24 46 M48 6 Q34 16 28 4 M34 26 Q18 30 12 14" stroke="#d9d0de" stroke-width="1.2" fill="none"/>
        <g class="ev-sway">${[[80, 50], [124, 60], [168, 52]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0 0 q-5 -6 -12 -3 q3 3 2 6 q5 -2 10 2 q5 -4 10 -2 q-1 -3 2 -6 q-7 -3 -12 3z" fill="#4a3a5c"/>`).join('')}</g>`;
    case 'ferragosto':
      return `<path d="M20 38 Q110 58 200 38" stroke="#c9b8a0" stroke-width="1.4" fill="none"/>`
        + [30, 54, 78, 102, 126, 150, 174, 196].map((x, i) => { const y = 40 + Math.sin((x - 20) / 180 * Math.PI) * 9; return `<path d="M${x - 9} ${y.toFixed(1)} h18 l-9 14z" fill="${['#8fd16a', '#fff', PINK, SUN][i % 4]}" stroke="#e5d6c6" stroke-width="1"/>`; }).join('')
        + `<g transform="translate(140 202)"><path d="M-16 0 a16 16 0 0 0 32 0z" fill="#5fb84a"/><path d="M-13 0 a13 13 0 0 0 26 0z" fill="#ff6b6b"/><circle cx="-5" cy="5" r="1.1" fill="${INK}"/><circle cx="4" cy="7" r="1.1" fill="${INK}"/></g>`;
    case 'primavera':
      return `<g transform="translate(140 218)"><path d="M-9 -12 h18 l-3 12 h-12z" fill="#c98a4a"/><path d="M0 -12 v-14 M0 -18 q-6 -2 -8 2 M0 -20 q6 -2 8 2" stroke="#5fb84a" stroke-width="2" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-33" rx="3" ry="4.5" fill="#ffb3c5" transform="rotate(${a} 0 -28)"/>`).join('')}<circle cx="0" cy="-28" r="3" fill="${SUN}"/></g>`;
    case 'estate':
      return `<g transform="translate(140 218)"><path d="M-7 -22 h14 l-2 22 h-10z" fill="#fff6a8" stroke="#d9c86a" stroke-width="1.4" opacity=".9"/><circle cx="6" cy="-23" r="5" fill="${SUN}" stroke="#a86a00" stroke-width="1"/><path d="M-2 -30 l6 -10" stroke="${PINK}" stroke-width="2"/></g>`;
    case 'autunno':
      return [[60, 500, '#e0832f', 20], [210, 520, '#c94b2f', -30], [330, 494, '#d9a03a', 60], [140, 538, '#e0832f', 110]].map(([x, y, c, r]) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M-8 0 q8 -10 16 0 q-8 8 -16 0z" fill="${c}"/>`).join('');
    case 'inverno':
      return `<g clip-path="url(#winClip)" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9">${[[60, 100], [160, 110], [74, 196], [150, 186]].map(([x, y]) => [0, 60, 120].map(a => `<path d="M${x} ${y - 8} v16" transform="rotate(${a} ${x} ${y})"/>`).join('')).join('')}</g>`;
    default: return '';
  }
}
// Il regalo sotto l'albero, sul pavimento (si tocca per aprirlo).
const GIFT_AT = { x: 96, y: 474 };
function giftBox() {
  return `<g transform="translate(${GIFT_AT.x} ${GIFT_AT.y})"><ellipse cx="0" cy="2" rx="26" ry="5" fill="#000" opacity=".12"/>
    <circle cx="0" cy="-18" r="30" fill="${SUN}" opacity=".18" class="ev-glow"/>
    <rect x="-20" y="-30" width="40" height="30" rx="4" fill="#e04848" stroke="${INK}" stroke-width="1.8"/>
    <rect x="-23" y="-36" width="46" height="9" rx="3" fill="#ff6b6b" stroke="${INK}" stroke-width="1.8"/>
    <path d="M0 -36 V0" stroke="${SUN}" stroke-width="5"/><path d="M0 -36 C-8 -48 -18 -40 -8 -36 M0 -36 C8 -48 18 -40 8 -36" stroke="${SUN}" stroke-width="3" fill="none"/></g>`;
}

// Tocchi sulla scena: ovetti di Pasqua e regalo di Natale (prima dei tocchi normali).
function onStageDown(e) {
  const ui = st.ui;
  if (!ui || !ui.s || !ui.me || e.target.closest('button')) return;
  const v = ui.view;
  if (v.capture || v.mode !== 'idle' || !petHome(ui.s)) return;
  const list = active(ui);
  if (!list.length) return;
  const pt = ui.svgPoint(e), t = ui.now();
  if (list.some(o => o.id === 'pasqua')) {
    const egg = EV.eggsToday(ui.s, t).find(x => !x.got && Math.hypot(pt.x - x.x, pt.y - (x.y - 8)) < 22);
    if (egg) {
      e.stopPropagation();
      ui.sparkle(egg.x, egg.y - 8, egg.color);
      ui.sfx.pop();
      ui.act('events.egg', { i: egg.i }).then(r => { if (r && r.ok) { ui.say(r.say, 2200); ui.setAnim(r.anim, 1100); } rerender(ui); });
      return;
    }
  }
  if (list.some(o => o.id === 'natale')) {
    const g = EV.giftOf(ui.s, t, ui.me.pid);
    if (g && g.giftDay && !g.giftOpen && Math.abs(pt.x - GIFT_AT.x) < 30 && pt.y > GIFT_AT.y - 44 && pt.y < GIFT_AT.y + 8) {
      e.stopPropagation();
      ui.sfx.tap();
      ui.act('events.gift', {});
    }
  }
}

// ---------- costumi ----------
function costume(ui, p, o) {
  if (o.id === 'halloween') {
    return `<g opacity=".95"><path d="M24 74 Q8 58 0 64 Q6 70 3 78 Q10 76 12 84 Q16 78 24 84Z" fill="#4a3a5c" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M96 74 Q112 58 120 64 Q114 70 117 78 Q110 76 108 84 Q104 78 96 84Z" fill="#4a3a5c" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M44 84 L60 96 L76 84" fill="none" stroke="#f08a24" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  if (o.id === 'carnevale' && !wardrobeOf(ui.s).wearing.viso) {
    return `<path fill-rule="evenodd" d="M30 62 Q45 52 60 60 Q75 52 90 62 Q90 74 78 74 Q66 74 60 68 Q54 74 42 74 Q30 74 30 62Z M38 66 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0Z M68 66 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0Z"
      fill="${PINK}" stroke="${INK}" stroke-width="1.4" opacity=".95"/><circle cx="60" cy="58" r="2" fill="${SUN}"/><circle cx="34" cy="60" r="1.4" fill="${SUN}"/><circle cx="86" cy="60" r="1.4" fill="${SUN}"/>`;
  }
  return '';
}

// ---------- Diario ----------
function collection(ui) {
  const s = ui.s, esc = ui.esc, E = EV.eventsOf(s);
  const keeps = Object.values(E.keeps || {});
  const years = [...new Set(keeps.map(k => k.year))].sort((a, b) => b - a);
  // Ogni festa si vede solo nei suoi giorni: qui i ricordi presi e, durante una festa, quello da conquistare (niente "???"
  // per le feste lontane o già passate, per esempio quelle del 2026 prima che arrivasse Nido).
  const live = new Set(EV.activeEvents(s, ui.now()).map(o => o.key));
  for (const k of live) { const y = +k.split(':')[1]; if (!years.includes(y)) years.push(y); }
  years.sort((a, b) => b - a);
  const variant = (k) => (/di stelle$/.test(k.name) ? 'stelle' : /d'oro$/.test(k.name) ? 'oro' : null);
  const byYear = years.map(y => {
    const mine = EV.EVENT_IDS.map(id => ({ id, k: E.keeps[`${id}:${y}`] })).filter(x => x.k || live.has(`${x.id}:${y}`));
    const items = mine.map(({ id, k }) => k
      ? `<div class="ev-it">${keepArt(id, variant(k))}<b>${esc(k.name)}</b><small>${esc(EV.EVENTS[id].name)}</small>${R.badge(k.rarity)}</div>`
      : `<div class="ev-it miss">${keepArt(id)}<b>???</b><small>${esc(EV.EVENTS[id].name)}</small></div>`).join('');
    return `<h3>Ricordi delle feste ${y}</h3><div class="ev-col">${items}</div>`;
  }).join('') || '<h3>Ricordi delle feste</h3><p class="muted">Ogni festa ha il suo ricordo da conquistare: arriva nei giorni della festa.</p>';
  const medals = Object.keys(E.medals || {}).sort();
  const medalRow = medals.length
    ? `<div class="ev-col">${medals.slice(-12).reverse().map(w => `<div class="ev-it">${MEDAL}<b>${esc(w.replace('-W', ' · sett. '))}</b>${E.medals[w].sticker ? `<small>+ ${esc(EV.STICKER[E.medals[w].sticker].name)}</small>` : ''}</div>`).join('')}</div>`
    : '<p class="muted">Completate le tre missioni di una settimana per la prima medaglia.</p>';
  const stickers = EV.STICKERS.map(x => {
    const got = E.stickers && E.stickers[x.id];
    return got ? `<div class="ev-it">${stickerArt(x.id)}<b>${esc(x.name)}${got.n > 1 ? ` ×${got.n}` : ''}</b>${R.badge(x.rarity)}</div>`
      : `<div class="ev-it miss">${stickerArt(x.id)}<b>???</b>${R.badge(x.rarity)}</div>`;
  }).join('');
  return `${byYear}<h3>Medaglie della settimana: ${medals.length}</h3>${medalRow}
    <h3>Adesivi</h3><p class="muted">A volte, con la medaglia, arriva anche un adesivo.</p><div class="ev-col">${stickers}</div>`;
}

export default {
  id: 'events',
  games: [{
    id: 'missioni', label: 'Missioni', desc: 'Tre missioni per voi due, nuove ogni settimana. E le feste!', icon: GAME_ICON,
    start(ui) { openFeste(ui, 'missioni'); },
  }],
  install(ui) {
    st.ui = ui;
    const style = document.createElement('style');
    style.id = 'events-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openFeste = (focus) => openFeste(ui, focus);
    const stage = document.getElementById('stage');
    if (!stage) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ev-btn';
    btn.id = 'festeBtn';
    btn.hidden = true;
    btn.setAttribute('aria-label', 'Feste e missioni');
    btn.innerHTML = CAL + '<i class="ev-dot" hidden></i>';
    btn.addEventListener('click', () => { ui.sfx.tap(); openFeste(ui); });
    stage.appendChild(btn);
    st.btn = btn;
    stage.addEventListener('pointerdown', onStageDown, true);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    const esc = ui.esc;
    if (ev.type === 'events.claim') {
      if (mine) {
        ui.toast(r.medal ? `Medaglia della settimana! +${r.coins} zampette` : `Missione completata: ${esc(r.text)} +${r.coins}`, SUN);
        if (r.medal) { ui.sfx.love(); ui.hearts(3); if (r.medal.sticker) setTimeout(() => ui.toast(`Un adesivo nuovo: ${esc(EV.STICKER[r.medal.sticker].name)} ${R.badge(EV.STICKER[r.medal.sticker].rarity)}`, SUN), 2600); }
        else ui.sfx.ding();
      } else ui.toastBy(ev.by, r.medal ? 'ha completato l\'ultima missione: medaglia!' : `ha completato una missione: ${esc(r.text)}`);
    } else if (ev.type === 'events.play' || ev.type === 'events.gift' || ev.type === 'events.advent') {
      if (mine) {
        if (r.say) ui.say(r.say, 2800);
        if (r.anim) ui.setAnim(r.anim, 1400);
        ui.hearts(ev.type === 'events.gift' ? 3 : 1);
        ui.sfx.happy();
      } else if (ev.type === 'events.play' && r.ev === 'sanvalentino') {
        ui.toastBy(ev.by, 'ti ha mandato un cuore di San Valentino!'); ui.hearts(3); ui.sfx.love();
      } else if (ev.type === 'events.play') ui.toastBy(ev.by, `ha festeggiato: ${esc(EV.EVENTS[r.ev] ? EV.EVENTS[r.ev].name : '')}`);
    }
    if (r.keep) setTimeout(() => ui.toast(`Un ricordo nuovo: ${esc(r.keep.name)} ${R.badge(r.keep.rarity)}`, SUN), mine ? 1800 : 2600);
    rerender(ui);
  },
  drawItems(ui) {
    const s = ui.s;
    if (!petHome(s)) return '';
    const t = ui.now();
    return active(ui).map(o => { try { return decor(ui, o, t); } catch { return ''; } }).join('');
  },
  petOverlay(ui, p) {
    const o = active(ui).find(x => x.id === 'halloween' || x.id === 'carnevale');
    return o ? costume(ui, p, o) : '';
  },
  frame(ui) {
    const r = performance.now();
    if (r - st.last < 1000) return;
    st.last = r;
    const s = ui.s, list = active(ui);
    if (st.btn) {
      const show = list.length > 0 && petHome(s);
      st.btn.hidden = !show;
      const dot = st.btn.querySelector('.ev-dot');
      if (dot) dot.hidden = !(show && list.some(o => pending(ui, o)));
    }
    // Missioni completate: il premio si ritira da solo (il server lo dà una volta sola).
    if (!s || !ui.me || !s.players[ui.me.pid] || document.hidden || r < st.claimAt) return;
    st.claimAt = r + 4000;
    const w = EV.weekView(s, ui.now());
    const m = w.list.find(x => x.done && !x.claimed && !st.claiming[`${w.id}:${x.id}`]);
    if (m) {
      st.claiming[`${w.id}:${m.id}`] = true;
      ui.act('events.claim', { id: m.id }, true);
    }
  },
  diary(ui) {
    if (!ui.s) return '';
    return collection(ui) + `<div class="row" style="margin-top:10px"><button type="button" class="btn alt" data-guide-open="feste">Missioni di questa settimana</button></div>`;
  },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const E = EV.eventsOf(s);
    const n = Object.keys(E.keeps || {}).length, m = Object.keys(E.medals || {}).length;
    return [{ id: 'feste', label: 'Feste e missioni', count: `${n} ricordi · ${m} medaglie`, icon: TILE_ICON, section: 'events', open: 'feste', openLabel: 'Apri feste e missioni' }];
  },
};
