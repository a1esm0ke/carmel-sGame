// Interfaccia del modulo "wheel": la ruota della fortuna (regole in js/features/wheel.js).
// Un pulsante tondo nella colonna di destra (con il pallino quando c'è un giro da fare) apre il foglio con la ruota.
// Lo spicchio lo decide il server: il telefono fa girare la ruota e la ferma lì, e solo alla fine mostra il premio
// (le zampette volano a ruota ferma).
import * as WH from '../features/wheel.js';

const INK = '#2b1838', SUN = '#ffc23d';
const st = { btn: null, dot: null, last: 0, rot: 0, spinning: null, ui: null };
const SPIN_MS = 4200;

// I colori degli spicchi, nello stesso ordine di WH.PRIZES.
const COLOR = { z3: '#ffd6e0', z15: '#ffc23d', z5: '#bfe3ff', ancora: '#b79cff', z8: '#c8f0c0', z50: '#ffb000', abbraccio: '#ff8fa8', biscotto: '#f1d2a8' };

const CSS = `
.rf-btn { position: absolute; right: 12px; top: 280px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  display: grid; place-items: center; background: #fff; box-shadow: 0 3px 0 rgba(43,24,56,.12); cursor: pointer; }
.rf-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.rf-btn svg { width: 32px; height: 32px; }
.rf-btn[hidden] { display: none; }
.rf-btn .rf-dot { position: absolute; right: 1px; top: 1px; width: 13px; height: 13px; border-radius: 50%; background: #e23d78; border: 2.5px solid #fff; animation: rfdot 1.6s ease-in-out infinite; }
.rf-btn .rf-dot[hidden] { display: none; }
@keyframes rfdot { 50% { transform: scale(1.18); } }
.rf-sheet { display: grid; justify-items: center; gap: 10px; text-align: center; }
.rf-sheet h2 { margin: 0; }
.rf-sheet > p { margin: 0; }
.rf-box { position: relative; width: min(280px, 76vw); aspect-ratio: 1; margin: 6px auto 0; }
.rf-box .rf-wheel { width: 100%; height: 100%; display: block; transform: rotate(0deg); filter: drop-shadow(0 2px 0 rgba(255,255,255,.55)) drop-shadow(0 6px 3px rgba(43,24,56,.2)); }
.rf-box .rf-wheel.go { transition: transform ${SPIN_MS}ms cubic-bezier(.15,.72,.18,1); }
.rf-box .rf-pin { position: absolute; left: 50%; top: -10px; width: 34px; height: 40px; translate: -50% 0; z-index: 2; pointer-events: none; }
.rf-box .rf-hub { position: absolute; left: 50%; top: 50%; width: 22%; aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; background: #fff;
  border: 3px solid ${INK}; display: grid; place-items: center; font: 800 12px/1 Nunito, sans-serif; color: ${INK}; z-index: 2; }
.rf-res { min-height: 48px; display: grid; place-items: center; font: 800 18px/1.25 Nunito, sans-serif; color: ${INK}; }
.rf-res.win { animation: rfwin .5s ease-out; }
@keyframes rfwin { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.08); } 100% { transform: scale(1); opacity: 1; } }
.rf-sheet .btn { min-width: 220px; }
.rf-sheet .btn[disabled] { opacity: .55; }
.rf-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; font-size: 13px; color: #6b5a72; margin: 2px 0 0; padding: 0; list-style: none; }
.rf-legend li { display: flex; align-items: center; gap: 4px; border-radius: 99px; padding: 2px 6px; background: rgba(255,247,237,.7); }
.rf-legend i { width: 11px; height: 11px; border-radius: 50%; border: 1.5px solid ${INK}; display: inline-block; }
`;

const svg = (vb, inner) => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const pt = (r, a) => { const x = (a * Math.PI) / 180; return [+(r * Math.sin(x)).toFixed(2), +(-r * Math.cos(x)).toFixed(2)]; };
function wedge(r, a0, a1, fill) {
  const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, a1);
  return `<path d="M0 0 L${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}Z" fill="${fill}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
}
const BTN_ICON = svg('-20 -20 40 40', `${[0, 1, 2, 3, 4, 5].map(k => wedge(15, k * 60, k * 60 + 60, ['#ffd6e0', SUN, '#bfe3ff', '#b79cff', '#c8f0c0', '#ff8fa8'][k])).join('')}
  <circle r="4" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M-4.5 -19 h9 l-4.5 7z" fill="#e23d78" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`);
const PIN = svg('0 0 34 40', `<path d="M4 4 h26 l-13 32z" fill="#e23d78" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="17" cy="12" r="4" fill="#fff"/>`);
const COOKIE = `<circle r="9" fill="#d9a066" stroke="${INK}" stroke-width="1.6"/><circle cx="-3" cy="-3" r="1.6" fill="#6b3d1f"/><circle cx="3" cy="1" r="1.6" fill="#6b3d1f"/><circle cx="-2" cy="4" r="1.4" fill="#6b3d1f"/>`;

// Gli spicchi: angoli in gradi da mezzogiorno, in senso orario (uguali alle regole: grandi quanto la probabilità).
export const SLICES = (() => {
  let a = 0;
  return WH.PRIZES.map((p, i) => { const sw = (p.w / WH.TOTAL) * 360, o = { i, p, a0: a, a1: a + sw, mid: a + sw / 2, sw }; a += sw; return o; });
})();
function label(o) {
  const p = o.p, small = o.sw < 15;
  let inner;
  if (p.kind === 'coins') inner = small ? `<text y="-80" font-size="13">★</text>` : `<text y="-66" font-size="${p.n >= 10 ? 19 : 21}">${p.n}</text>`;
  else if (p.kind === 'again') inner = `<g transform="translate(0 -80)" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"><path d="M3.6 -3.2 A4.6 4.6 0 1 0 4.4 1.6"/><path d="M1.2 -4.6 L4 -3.4 L3.4 -0.4" stroke-linejoin="round"/></g>`; // il giro in più: una freccia in tondo
  else if (p.kind === 'hug') inner = `<text y="-66" font-size="20" fill="#c2185b">♥</text>`;
  else inner = `<g transform="translate(0 -66)">${COOKIE}</g>`;
  return `<g transform="rotate(${o.mid.toFixed(2)})" font-family="Nunito, sans-serif" font-weight="800" text-anchor="middle" dominant-baseline="middle" fill="${INK}">${inner}</g>`;
}
const WHEEL = svg('-104 -104 208 208', `<circle r="102" fill="#fff9e9" stroke="${INK}" stroke-width="3"/>
  <circle r="99" fill="none" stroke="#e9c691" stroke-width="2"/>
  ${SLICES.map(o => wedge(96, o.a0, o.a1, COLOR[o.p.id] || '#eee')).join('')}${SLICES.map(label).join('')}
  <circle r="96" fill="none" stroke="#fff8df" stroke-opacity=".75" stroke-width="1.3"/>
  ${SLICES.map(o => { const [x, y] = pt(99, o.a0); return `<circle cx="${x}" cy="${y}" r="2.4" fill="${SUN}" stroke="${INK}" stroke-width="1"/>`; }).join('')}`);

const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
const petHome = (s) => !!(s && s.phase === 'pet' && s.pet && !s.pet.away);
const lower = (txt) => String(txt).replace(/!$/, '').replace(/^Un /, 'un ').replace(/^Ancora/, 'ancora');
const prizeLine = (p) => (p.kind === 'coins' ? `${p.n} zampette` : p.kind === 'hug' ? 'un abbraccio per lui' : p.kind === 'food' ? 'un biscotto in dispensa' : 'un giro in più');
function untilMidnight(ui) {
  const h = ui.S.hourOf(ui.now(), ui.s.tz);
  const min = Math.max(1, Math.round((24 - h) * 60));
  const hh = Math.floor(min / 60), mm = min % 60;
  return hh ? `${hh} h${mm ? ` e ${mm} min` : ''}` : `${mm} min`;
}

function sheetHtml(ui) {
  const s = ui.s, esc = ui.esc, me = ui.me && ui.me.pid, t = ui.now();
  const v = WH.stateFor(s, t, me);
  const other = ui.partnerId && ui.partnerId();
  const ov = other ? WH.todayOf(s, t, other) : null;
  const otherLine = other ? (ov ? `Oggi ${esc(ui.player(other).name)} ha vinto: ${esc(prizeLine(WH.PRIZES[ov.i]))}.` : `${esc(ui.player(other).name)} oggi non ha ancora girato.`) : '';
  let btn, res = '';
  if (v.can) btn = `<button type="button" class="btn" id="rfGo">${v.k ? 'Gira ancora!' : 'Gira la ruota!'}</button>`;
  else btn = `<button type="button" class="btn" disabled>Il prossimo giro tra ${untilMidnight(ui)}</button>`;
  if (v.last) res = v.extra ? 'Ancora un giro: gira di nuovo!' : `Oggi hai vinto: ${esc(prizeLine(WH.PRIZES[v.last.i]))}`;
  const legend = SLICES.map(o => `<li><i style="background:${COLOR[o.p.id]}"></i>${esc(o.p.kind === 'coins' ? `${o.p.n} zampette` : lower(o.p.label))}: ${o.p.w}%</li>`).join('');
  return `<div class="rf-sheet"><h2>La ruota della fortuna</h2>
    <p class="muted">Un giro al giorno a testa: si riparte a mezzanotte.</p>
    <div class="rf-box"><div class="rf-pin">${PIN}</div><div class="rf-wheel" id="rfWheel" style="transform:rotate(${st.rot}deg)">${WHEEL}</div><div class="rf-hub">Nido</div></div>
    <div class="rf-res" id="rfRes">${res}</div>
    ${btn}
    ${otherLine ? `<p class="muted">${otherLine}</p>` : ''}
    <ul class="rf-legend" aria-label="I premi e quante volte escono">${legend}</ul>
    <p class="muted" style="font-size:13px">I numeri sono zampette. Gli spicchi sono grandi quanto la probabilità di uscire.</p></div>`;
}

// La ruota a riposo: con il giro di oggi sotto la freccetta (se c'è).
function restAngle(i) { const o = SLICES[i]; return o ? -o.mid : 0; }

export function openWheel(ui) {
  if (!ui.s || !ui.me) return;
  if (!st.spinning) {
    const v = WH.stateFor(ui.s, ui.now(), ui.me.pid);
    st.rot = v.last ? ((restAngle(v.last.i) % 360) + 360) % 360 : 0;
  }
  render(ui);
}
function render(ui) {
  ui.openSheet(sheetHtml(ui), 'ruota');
  const go = document.getElementById('rfGo');
  if (go) go.addEventListener('click', () => spin(ui, go));
}
function rerender(ui) {
  if (sheetKind() !== 'ruota' || st.spinning) return;
  render(ui);
}

async function spin(ui, go) {
  if (st.spinning) return;
  ui.sfx.tap();
  go.disabled = true;
  if (ui.holdCoins) ui.holdCoins(ui.s.coins); // le zampette in alto aspettano la ruota ferma
  const r = await ui.act('wheel.spin', {});
  if (!r || !r.ok) { if (ui.holdCoins) ui.holdCoins(null); go.disabled = false; rerender(ui); return; }
  const o = SLICES[r.i] || SLICES[0];
  // dove fermarsi: lo spicchio sotto la freccetta, non sempre nel mezzo; e almeno cinque giri
  const jitter = (Math.random() - 0.5) * o.sw * 0.6;
  const want = (((-o.mid - jitter) % 360) + 360) % 360;
  const from = st.rot, base = from - (((from % 360) + 360) % 360);
  let to = base + 5 * 360 + want;
  if (to - from < 4 * 360) to += 360;
  const el = document.getElementById('rfWheel');
  const res = document.getElementById('rfRes');
  if (res) { res.textContent = ''; res.classList.remove('win'); }
  st.rot = to;
  let ticks = 0;
  const tick = setInterval(() => { if (++ticks < 14) ui.sfx.pop(); }, 260);
  st.spinning = { r, done: false };
  const finish = () => {
    if (!st.spinning || st.spinning.done) return;
    st.spinning.done = true;
    clearInterval(tick);
    st.spinning = null;
    reveal(ui, r);
  };
  if (el) {
    el.classList.add('go');
    requestAnimationFrame(() => { el.style.transform = `rotate(${to}deg)`; });
    el.addEventListener('transitionend', finish, { once: true });
  }
  setTimeout(finish, SPIN_MS + 400); // anche se il foglio si chiude a metà giro
}

function reveal(ui, r) {
  const p = WH.PRIZES[r.i] || WH.PRIZES[0];
  const open = sheetKind() === 'ruota';
  const text = p.kind === 'coins' ? (p.n >= 50 ? 'Cinquanta zampette! Che fortuna!' : `Hai vinto ${p.n} zampette!`)
    : p.kind === 'hug' ? 'Un abbraccio! Lui è contentissimo.'
      : p.kind === 'food' ? 'Un biscotto: è in dispensa!'
        : 'Ancora un giro! Gira di nuovo.';
  if (ui.holdCoins) ui.holdCoins(null);
  if (r.won) ui.coinFx(r.won);
  if (p.kind === 'coins' && p.n >= 15) { ui.sfx.love(); ui.hearts(p.n >= 50 ? 5 : 2); }
  else if (p.kind === 'hug') { ui.sfx.love(); ui.hearts(3); }
  else if (!r.won) ui.sfx.ding();
  if (r.say) ui.say(r.say, 2800);
  if (r.anim) ui.setAnim(r.anim, 1400);
  if (!open) { ui.toast(`Ruota della fortuna: ${prizeLine(p)}`, SUN); return; }
  render(ui);
  const res = document.getElementById('rfRes');
  if (res) { res.textContent = text; res.classList.add('win'); }
}

export default {
  id: 'wheel',
  install(ui) {
    st.ui = ui;
    const style = document.createElement('style');
    style.id = 'wheel-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openWheel = () => openWheel(ui);
    const stage = document.getElementById('stage');
    if (!stage) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rf-btn';
    btn.id = 'wheelBtn';
    btn.hidden = true;
    btn.setAttribute('aria-label', 'La ruota della fortuna');
    btn.innerHTML = BTN_ICON + '<i class="rf-dot" hidden></i>';
    btn.addEventListener('click', () => { ui.sfx.tap(); openWheel(ui); });
    stage.appendChild(btn);
    st.btn = btn;
    st.dot = btn.querySelector('.rf-dot');
  },
  onEvent(ev, ui, mine) {
    if (ev.type !== 'wheel.spin') return;
    const r = ev.result || {};
    if (!r.ok) return;
    if (!mine) {
      const p = WH.PRIZES[r.i];
      if (p) ui.toastBy(ev.by, `ha girato la ruota della fortuna: ${prizeLine(p)}`);
      rerender(ui);
    }
  },
  frame(ui) {
    const now = performance.now();
    if (now - st.last < 1000 || !st.btn) return;
    st.last = now;
    const s = ui.s, show = petHome(s) && !!ui.me && !!s.players[ui.me.pid] && (!ui.inYard || !ui.inYard());
    st.btn.hidden = !show;
    if (st.dot) {
      const can = show && WH.stateFor(s, ui.now(), ui.me.pid).can;
      st.dot.hidden = !can;
      st.btn.setAttribute('aria-label', can ? 'La ruota della fortuna: c\'è un giro da fare' : 'La ruota della fortuna');
    }
  },
};
