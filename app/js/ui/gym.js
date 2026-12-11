// Modulo "gym": interfaccia degli Allenamenti.
// Un foglio con i quattro esercizi (livelli, record, traguardi, attrezzi) e, durante una sessione, un angolo
// palestra nella stanza (sacco, pesi, corda, tapis roulant) con il mini-gioco disegnato nella scena.
// Il tempo del gioco è quello del server (ui.now() e live.startedAt), così in coppia si parte insieme.
// Alla fine si manda gym.session { kind, score, duration }: il server controlla e decide.
import * as GY from '../features/gym.js';
import * as R from '../rarity.js';

const INK = '#2b1838', PINK = '#ff8fa8', SUN = '#ffc23d';
const BX = 314, BAG_TOP = 246, BAG_Y = 312;          // il sacco da boxe
const PET_AT = { boxe: 232, pesi: 195, corda: 195, corsa: 195 };
const PROG_MS = 1000;
const FONT = 'font-family="Fredoka,sans-serif" font-weight="700"';

const ICONS = {
  gym: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="15" y="17" width="10" height="6" rx="2" fill="#8c7a93" stroke="#2b1838" stroke-width="1.8"/><rect x="6" y="10" width="8" height="20" rx="3.5" fill="#ff8fa8" stroke="#2b1838" stroke-width="2.2"/><rect x="26" y="10" width="8" height="20" rx="3.5" fill="#ff8fa8" stroke="#2b1838" stroke-width="2.2"/><rect x="2.5" y="14" width="5" height="12" rx="2.5" fill="#ffc23d" stroke="#2b1838" stroke-width="2"/><rect x="32.5" y="14" width="5" height="12" rx="2.5" fill="#ffc23d" stroke="#2b1838" stroke-width="2"/></svg>',
  boxe: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 V9" stroke="#8c7a93" stroke-width="2.4" stroke-dasharray="2 2"/><rect x="11" y="9" width="18" height="28" rx="8" fill="#ff5a7a" stroke="#2b1838" stroke-width="2.4"/><rect x="11" y="14" width="18" height="4" fill="#2b1838" opacity=".18"/><path d="M15 22 Q15 30 18 33" stroke="#fff" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/></svg>',
  pesi: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="18" width="18" height="4" rx="2" fill="#8c7a93" stroke="#2b1838" stroke-width="1.6"/><rect x="5" y="11" width="7" height="18" rx="3" fill="#6b6f80" stroke="#2b1838" stroke-width="2.2"/><rect x="28" y="11" width="7" height="18" rx="3" fill="#6b6f80" stroke="#2b1838" stroke-width="2.2"/><circle cx="20" cy="9" r="3" fill="#ffc23d" stroke="#2b1838" stroke-width="1.6"/></svg>',
  corda: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 12 Q20 46 31 12" fill="none" stroke="#d9a05b" stroke-width="3.4" stroke-linecap="round"/><rect x="5" y="5" width="7" height="12" rx="3.5" fill="#ff8fa8" stroke="#2b1838" stroke-width="2.2"/><rect x="28" y="5" width="7" height="12" rx="3.5" fill="#ff8fa8" stroke="#2b1838" stroke-width="2.2"/></svg>',
  corsa: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="26" width="32" height="8" rx="4" fill="#4a3a58" stroke="#2b1838" stroke-width="2.2"/><path d="M9 30 H13 M18 30 H22 M27 30 H31" stroke="#fff" stroke-width="1.8" opacity=".6" stroke-linecap="round"/><path d="M31 26 L34 10" stroke="#2b1838" stroke-width="2.4" stroke-linecap="round"/><rect x="29" y="5" width="9" height="7" rx="2.5" fill="#5ec8ff" stroke="#2b1838" stroke-width="2"/></svg>',
};

const CSS = `
.gym-invite { position: absolute; left: 14px; right: 14px; top: 96px; z-index: 5; background: #fff; border-radius: 20px;
  padding: 12px 14px; box-shadow: 0 6px 0 rgba(43,24,56,.12); display: flex; align-items: center; gap: 10px; animation: pop .25s ease-out; }
.gym-invite[hidden] { display: none; }
.gym-invite .dot { width: 14px; height: 14px; border-radius: 50%; background: var(--c, #ff8fa8); flex: none; }
.gym-invite span { flex: 1; font-weight: 700; font-size: 15px; line-height: 1.25; }
.gym-invite b { font-family: Fredoka, sans-serif; }
.gym-invite button { border: 0; border-radius: 99px; font-weight: 800; font-size: 15px; min-height: 40px; padding: 0 14px; }
.gym-invite .yes { background: #2b1838; color: #fff; }
.gym-invite .no { background: #ffe1e8; color: #2b1838; padding: 0 12px; }
.gym-skills { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0 0 12px; }
.gym-skill { background: linear-gradient(#fff3d6, #fff); border: 1px solid var(--line); border-radius: 16px; padding: 8px 10px; }
.gym-skill b { display: block; font-family: Fredoka, Nunito, sans-serif; font-size: 15px; }
.gym-skill .lv { font-family: Fredoka, sans-serif; font-size: 22px; font-weight: 700; line-height: 1; }
.gym-skill small { color: var(--soft); font-weight: 800; font-size: 11.5px; }
.gym-bar { height: 8px; border-radius: 99px; background: #f3e4ea; overflow: hidden; margin: 5px 0 2px; }
.gym-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #ff8fa8, #ffc23d); }
.gym-list { display: grid; gap: 10px; }
.gym-card { border: 1px solid var(--line); background: var(--card); border-radius: 20px; padding: 10px 12px; display: grid; grid-template-columns: 52px 1fr; gap: 4px 12px; align-items: center; }
.gym-card > svg { width: 52px; height: 52px; grid-row: span 2; background: linear-gradient(#ffeef2, #fff); border-radius: 14px; padding: 4px; }
.gym-card h3 { margin: 0 !important; font-family: Fredoka, Nunito, sans-serif; font-size: 19px; }
.gym-card p { margin: 0; font-size: 13.5px; line-height: 1.3; color: var(--soft); font-weight: 700; }
.gym-card .rec { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; font-size: 12.5px; font-weight: 800; }
.gym-card .rec span { background: #f6eff8; border-radius: 99px; padding: 2px 9px; }
.gym-card .go { grid-column: 1 / -1; display: flex; gap: 8px; flex-wrap: wrap; }
.gym-card .go .btn { flex: 1; min-height: 42px; font-size: 15px; padding: 0 12px; }
.gym-card .go .btn.duo { background: #2b1838; color: #fff; }
.gym-kg { grid-column: 1 / -1; display: flex; gap: 6px; flex-wrap: wrap; }
.gym-kg button { border: 2px solid var(--line); background: #fff; border-radius: 99px; min-height: 34px; padding: 0 12px; font-weight: 800; font-size: 13.5px; color: #2b1838; }
.gym-kg button.on { border-color: #ff8fa8; background: #ffe1e8; }
.gym-kg button[disabled] { opacity: .4; }
.gym-badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.gym-badge { border-radius: 16px; padding: 8px; text-align: center; background: #f6f1f7; color: #8c7a93; font-size: 12px; font-weight: 800; line-height: 1.2; }
.gym-badge svg { width: 34px; height: 34px; display: block; margin: 0 auto 4px; }
.gym-badge.on { background: linear-gradient(#fff3d6, #fff); color: #2b1838; box-shadow: 0 0 0 1.5px #ffd977 inset; }
.gym-badge:not(.on) svg { filter: grayscale(1); opacity: .45; }
.gym-gear { display: flex; gap: 8px; flex-wrap: wrap; }
.gym-gear button { border: 2px solid var(--line); background: #fff; border-radius: 16px; padding: 4px 8px 4px 4px; display: inline-flex; align-items: center; gap: 4px; font-weight: 800; font-size: 13px; color: #2b1838; }
.gym-gear button svg { width: 30px; height: 30px; }
.gym-gear button.on { border-color: #ff8fa8; background: #ffe1e8; }
.gym-tip { background: linear-gradient(135deg, #fff3d6, #ffe1e8); border-radius: 18px; padding: 10px 14px; margin: 0 0 12px; font-weight: 700; line-height: 1.3; }
.gym-diary .gym-bar { max-width: 240px; }
@keyframes gymDrip { 0% { transform: translateY(-3px); opacity: 0; } 25% { opacity: .95; } 100% { transform: translateY(10px); opacity: 0; } }
.gym-drip { animation: gymDrip 1.7s ease-in infinite; transform-box: fill-box; }
.gym-drip.d2 { animation-delay: .8s; }
`;

let cur = null;        // la mia sessione: { id, kind, mode, weight, captured, c (gioco), sent, done, finalAt, resultUntil, result, progAt }
let held = false, posed = false;
let invite = null, inviteId = null;
let lastCount = -1;
let weightPick = 0;    // il peso scelto nel foglio

const me = (ui) => ui.me && ui.me.pid;
const liveOf = (ui) => (ui.s && ui.s.gym && ui.s.gym.live) || null;
const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
function hold(ui) { if (!held && !ui.view.busy) { ui.view.busy = true; held = true; } }
function letGo(ui) { if (held) { ui.view.busy = false; held = false; } }
function unpose(ui) { if (posed) { ui.G.pet.removeAttribute('transform'); posed = false; } }
const lerp = (a, b, k) => a + (b - a) * k;
const fx = (v) => v.toFixed(1);

// ---------- disegni degli attrezzi ----------
export function gearSvg(id, size = 40) {
  const d = GY.GEAR[id];
  if (!d) return '';
  const c = d.color;
  let m = '';
  if (d.slot === 'gloves') {
    const fill = d.gold ? 'url(#gymGold)' : c;
    m = `${d.gold ? '<defs><linearGradient id="gymGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#ffc23d"/><stop offset="1" stop-color="#d98c00"/></linearGradient></defs>' : ''}
      <path d="M9 22 C7 12 12 6 20 6 C28 6 32 12 31 20 C31 26 28 29 24 29 H15 C11 29 9 26 9 22Z" fill="${fill}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M11 18 C8 16 6 19 8 22 C9 24 11 24 12 23" fill="${fill}" stroke="${INK}" stroke-width="2.2"/>
      <rect x="13" y="28" width="14" height="8" rx="2.5" fill="#fff" stroke="${INK}" stroke-width="2.2"/>
      <path d="M15 11 Q19 8 24 10" stroke="#fff" stroke-width="2.4" fill="none" opacity=".55" stroke-linecap="round"/>
      ${d.stars ? '<path d="M22 17 l1.3 2.6 2.8.4 -2 2 .5 2.8 -2.6-1.4 -2.6 1.4 .5-2.8 -2-2 2.8-.4z" fill="#ffc23d" stroke="#2b1838" stroke-width="1"/>' : ''}
      ${d.gold ? '<path d="M33 6 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1-2.2 -2.2-1 2.2-1z" fill="#fff6c9" stroke="#a86a00" stroke-width=".8"/>' : ''}`;
  } else if (d.slot === 'band') {
    m = `<path d="M5 22 Q20 10 35 22" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M5 22 Q20 10 35 22" fill="none" stroke="${c}" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M33 21 L38 30 M33 21 L31 32" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><path d="M33 21 L38 30 M33 21 L31 32" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (d.slot === 'rope') {
    const rope = c === 'rainbow' ? 'url(#gymRainbow)' : c;
    m = `${c === 'rainbow' ? '<defs><linearGradient id="gymRainbow" x1="0" x2="1"><stop offset="0" stop-color="#ff5a7a"/><stop offset=".33" stop-color="#ffc23d"/><stop offset=".66" stop-color="#5fd1a8"/><stop offset="1" stop-color="#5e8cff"/></linearGradient></defs>' : ''}
      <path d="M10 12 Q20 50 30 12" fill="none" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/><path d="M10 12 Q20 50 30 12" fill="none" stroke="${rope}" stroke-width="3" stroke-linecap="round"/>
      ${d.lights ? [[13, 22], [17, 30], [23, 30], [27, 22]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${['#ffc23d', '#ff8fa8', '#5ec8ff', '#fff6c9'][i]}" stroke="${INK}" stroke-width=".8"/>`).join('') : ''}
      <rect x="6" y="4" width="8" height="12" rx="4" fill="#ff8fa8" stroke="${INK}" stroke-width="2.2"/><rect x="26" y="4" width="8" height="12" rx="4" fill="#ff8fa8" stroke="${INK}" stroke-width="2.2"/>`;
  } else {
    const big = id === 'bilanciere';
    m = `<rect x="7" y="18" width="26" height="4.5" rx="2" fill="#b9b2c4" stroke="${INK}" stroke-width="1.6"/>
      <rect x="${big ? 2 : 5}" y="${big ? 7 : 10}" width="${big ? 9 : 7}" height="${big ? 26 : 20}" rx="3" fill="${c}" stroke="${INK}" stroke-width="2.2"/>
      <rect x="${big ? 29 : 28}" y="${big ? 7 : 10}" width="${big ? 9 : 7}" height="${big ? 26 : 20}" rx="3" fill="${c}" stroke="${INK}" stroke-width="2.2"/>
      <text x="20" y="34" text-anchor="middle" ${FONT} font-size="9" fill="${INK}">${big ? '6' : '4'} kg</text>`;
  }
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${m}</svg>`;
}
const BADGE_ICON = (id) => {
  if (id.startsWith('cintura')) {
    const c = { cintura_bronzo: '#d08a4c', cintura_argento: '#c4c9d6', cintura_oro: SUN }[id];
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="15" width="34" height="9" rx="4" fill="${c}" stroke="${INK}" stroke-width="2.2"/><rect x="15" y="12" width="10" height="15" rx="3" fill="${c}" stroke="${INK}" stroke-width="2.2"/><path d="M17 27 L14 37 M23 27 L26 37" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M17 27 L14 37 M23 27 L26 37" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="13" fill="${SUN}" stroke="${INK}" stroke-width="2.4"/><path d="M13 4 L18 11 M27 4 L22 11" stroke="${PINK}" stroke-width="4" stroke-linecap="round"/><path d="M20 15 l2 4.2 4.6.6 -3.3 3.2 .8 4.6 -4.1-2.2 -4.1 2.2 .8-4.6 -3.3-3.2 4.6-.6z" fill="#fff6c9" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
};

// ---------- i mini-giochi ----------
// c = stato del gioco; el = millisecondi dal via (tempo del server). Ogni gioco: init, tap, update, draw.
function popText(c, el, text, color, x, y) { c.pops.push({ text, color, at: el, x, y }); if (c.pops.length > 5) c.pops.shift(); }

const ENG = {
  boxe: {
    init(c) {
      c.beats = []; c.hit = []; c.combo = 0; c.maxCombo = 0; c.swing = 0; c.punchAt = -1e9; c.tickI = 0;
      for (let tb = 900; tb < c.dur - 200;) { c.beats.push(tb); tb += lerp(680, 480, tb / c.dur); }
    },
    tap(ui, c, el) {
      const win = 95 + 4 * c.lv.agilita, wide = 200 + 4 * c.lv.agilita;
      let best = -1, bd = 1e9;
      for (let i = 0; i < c.beats.length; i++) {
        if (c.hit[i]) continue;
        const d = Math.abs(el - c.beats[i]);
        if (d < bd) { bd = d; best = i; }
        if (c.beats[i] > el + wide) break;
      }
      c.punchAt = el; c.swing = Math.min(18, c.swing + 9);
      if (best >= 0 && bd <= wide) {
        c.hit[best] = true;
        const perfect = bd <= win;
        c.combo++; c.maxCombo = Math.max(c.maxCombo, c.combo);
        const pts = (perfect ? 10 : 5) + Math.min(10, c.combo) * 0.5;
        c.score += pts;
        popText(c, el, perfect ? 'Perfetto!' : 'Bene!', perfect ? SUN : PINK, BX - 30, BAG_TOP - 14);
        ui.beep(perfect ? 180 : 150, 0.08, 'square', 0.05);
        if (c.combo % 8 === 0) { popText(c, el, `Combo ×${c.combo}!`, '#8a5cf6', 195, 200); ui.beep(990, 0.1, 'triangle', 0.05); }
      } else {
        c.combo = 0;
        popText(c, el, 'Fuori tempo', '#8c7a93', BX - 30, BAG_TOP - 14);
        ui.beep(120, 0.06, 'triangle', 0.04);
      }
    },
    update(ui, c, el, dt) {
      c.swing *= Math.pow(0.04, dt / 1000);
      const wide = 200 + 4 * c.lv.agilita;
      while (c.tickI < c.beats.length && c.beats[c.tickI] <= el) { ui.beep(520, 0.03, 'sine', 0.018); c.tickI++; }
      for (let i = 0; i < c.beats.length && c.beats[i] < el - wide; i++) {
        if (!c.hit[i]) { c.hit[i] = 'miss'; if (c.combo) { c.combo = 0; } }
      }
    },
    draw(ui, c, el) {
      let o = '';
      o += `<circle cx="${BX}" cy="${BAG_Y}" r="30" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="4 5" opacity=".35"/>`;
      for (let i = 0; i < c.beats.length; i++) {
        const dtb = c.beats[i] - el;
        if (dtb > 1000) break;
        if (c.hit[i] || dtb < -120) continue;
        const k = Math.max(0, dtb) / 1000;
        o += `<circle cx="${BX}" cy="${BAG_Y}" r="${fx(30 + 80 * k)}" fill="none" stroke="${SUN}" stroke-width="${fx(5 - 2 * k)}" opacity="${fx(1 - 0.6 * k)}"/>`;
      }
      if (c.combo >= 3) o += `<text x="${BX}" y="${BAG_Y + 92}" text-anchor="middle" ${FONT} font-size="17" fill="#8a5cf6">×${c.combo}</text>`;
      return o;
    },
    pose(c, el) {
      const p = Math.max(0, 1 - (el - c.punchAt) / 180);
      return { dx: 12 * p, dy: 0, rot: 6 * p };
    },
  },

  pesi: {
    init(c) {
      const w = GY.WEIGHTS[c.weight] || GY.WEIGHTS[0];
      c.mult = w.mult; c.kg = w.kg;
      c.fill = 0; c.state = 'ready'; c.stateAt = 0; c.reps = 0; c.combo = 0;
      c.liftMs = 1300 / Math.sqrt(w.mult);
      c.zw = Math.max(0.09, 0.2 - (w.mult - 1) * 0.12) + 0.004 * c.lv.forza;
      c.z0 = 0.86 - c.zw;
    },
    down(ui, c, el) { c.holding = true; if (c.state === 'ready') { c.state = 'lift'; c.stateAt = el; } },
    up(ui, c, el) {
      c.holding = false;
      if (c.state !== 'lift') return;
      const f = c.fill, z1 = c.z0 + c.zw;
      if (f >= c.z0 && f <= z1) {
        const perfect = Math.abs(f - (c.z0 + c.zw / 2)) < c.zw * 0.2;
        c.combo++; c.reps++;
        c.score += (perfect ? 15 : 10) * c.mult;
        popText(c, el, perfect ? 'Perfetto!' : 'Su!', perfect ? SUN : PINK, 195, 190);
        ui.beep(perfect ? 880 : 700, 0.1, 'triangle', 0.05);
        // la zona si sposta un poco: ogni ripetizione è diversa
        c.z0 = Math.max(0.5, Math.min(0.92 - c.zw, c.z0 + (((c.reps * 37) % 7) - 3) * 0.02));
      } else if (f < c.z0) {
        c.combo = 0; c.score += 2 * c.mult;
        popText(c, el, 'Ancora un po\'!', '#8c7a93', 195, 190);
        ui.beep(300, 0.06, 'triangle', 0.04);
      }
      c.state = 'lower'; c.stateAt = el;
    },
    update(ui, c, el, dt) {
      if (c.state === 'lift') {
        c.fill = Math.min(1, c.fill + dt / c.liftMs);
        if (c.fill >= 1) {
          c.state = 'drop'; c.stateAt = el; c.combo = 0;
          popText(c, el, 'Troppo! Gli è scappato', '#ff5a5f', 195, 190);
          ui.beep(110, 0.2, 'sawtooth', 0.03);
        }
      } else if (c.state === 'lower') {
        c.fill = Math.max(0, c.fill - dt / 450);
        if (c.fill <= 0) c.state = c.holding ? 'lift' : 'ready';
      } else if (c.state === 'drop') {
        c.fill = Math.max(0, c.fill - dt / 300);
        if (el - c.stateAt > 900) { c.fill = 0; c.state = 'ready'; c.holding = false; }
      }
    },
    draw(ui, c) {
      const x = 98, y0 = 150, h = 210;
      const yz1 = y0 + h * (1 - (c.z0 + c.zw)), yz0 = y0 + h * (1 - c.z0);
      let o = `<rect x="${x}" y="${y0}" width="28" height="${h}" rx="14" fill="#fff" stroke="${INK}" stroke-width="2.6"/>`;
      o += `<rect x="${x + 3}" y="${fx(yz1)}" width="22" height="${fx(yz0 - yz1)}" rx="5" fill="#5fd1a8" opacity=".85"/>`;
      const fh = (h - 6) * c.fill;
      o += `<rect x="${x + 6}" y="${fx(y0 + 3 + (h - 6) - fh)}" width="16" height="${fx(fh)}" rx="8" fill="${c.state === 'drop' ? '#ff5a5f' : PINK}"/>`;
      o += `<text x="${x + 14}" y="${y0 + h + 22}" text-anchor="middle" ${FONT} font-size="15" fill="${INK}">${c.kg} kg</text>`;
      if (c.state === 'ready') o += `<text x="${x + 14}" y="${y0 - 10}" text-anchor="middle" ${FONT} font-size="12" fill="${INK}" opacity=".7">tieni!</text>`;
      if (c.reps) o += `<text x="300" y="200" text-anchor="middle" ${FONT} font-size="15" fill="${INK}" opacity=".75">${c.reps} ${c.reps === 1 ? 'alzata' : 'alzate'}</text>`;
      return o;
    },
    pose(c) { return { dx: 0, dy: c.state === 'lift' ? 2 * c.fill : 0, rot: c.state === 'drop' ? -4 : 0 }; },
  },

  corda: {
    init(c) {
      c.jumps = []; c.hit = []; c.combo = 0; c.jumpAt = -1e9; c.tripAt = -1e9;
      for (let tb = 1100; tb < c.dur - 150;) { c.jumps.push(tb); tb += lerp(900, 400, tb / c.dur); }
    },
    tap(ui, c, el) {
      if (el - c.jumpAt < 160) return;
      const win = 110 + 4 * c.lv.agilita, wide = 210 + 4 * c.lv.agilita;
      let best = -1, bd = 1e9;
      for (let i = 0; i < c.jumps.length; i++) {
        if (c.hit[i]) continue;
        const d = Math.abs(el - c.jumps[i]);
        if (d < bd) { bd = d; best = i; }
        if (c.jumps[i] > el + wide) break;
      }
      c.jumpAt = el;
      if (best >= 0 && bd <= wide) {
        c.hit[best] = true;
        const perfect = bd <= win;
        c.combo++;
        c.score += (perfect ? 5 : 3) + Math.min(20, c.combo) * 0.25;
        ui.beep(perfect ? 1046 : 784, 0.05, 'sine', 0.04);
        if (c.combo % 10 === 0) popText(c, el, `${c.combo} di fila!`, '#8a5cf6', 195, 200);
      } else {
        ui.beep(260, 0.05, 'triangle', 0.03);
      }
    },
    update(ui, c, el) {
      const wide = 210 + 4 * c.lv.agilita;
      for (let i = 0; i < c.jumps.length && c.jumps[i] < el - wide; i++) {
        if (!c.hit[i]) {
          c.hit[i] = 'miss';
          c.combo = 0; c.tripAt = el;
          popText(c, el, 'Inciampato!', '#8c7a93', 195, 200);
          ui.beep(140, 0.12, 'triangle', 0.04);
        }
      }
    },
    // l'angolo della corda: 0 = sotto i piedi, π = sopra la testa
    angle(c, el) {
      const J = c.jumps;
      if (!J.length || el < J[0] - 900) return Math.PI;
      let i = 0;
      while (i < J.length && J[i] <= el) i++;
      const a = i === 0 ? J[0] - 900 : J[i - 1], b = i < J.length ? J[i] : a + 400;
      return 2 * Math.PI * ((el - a) / Math.max(1, b - a));
    },
    draw(ui, c) {
      return c.combo >= 3 ? `<text x="195" y="250" text-anchor="middle" ${FONT} font-size="17" fill="#8a5cf6">${c.combo} di fila</text>` : '';
    },
    pose(c, el) {
      const j = Math.max(0, 1 - Math.abs(el - c.jumpAt - 160) / 160);
      const trip = el - c.tripAt < 400 ? 1 - (el - c.tripAt) / 400 : 0;
      return { dx: 0, dy: -26 * j, rot: 7 * trip };
    },
  },

  corsa: {
    init(c) {
      c.dist = 0; c.stamina = 100; c.side = null; c.lastTap = -1e9; c.stumble = -1e9; c.steps = 0; c.belt = 0;
    },
    tap(ui, c, el, pt) {
      if (el - c.lastTap < 90 || el - c.stumble < 400) return;
      const side = pt && pt.x < 195 ? 'L' : 'R';
      c.lastTap = el;
      if (side === c.side) {
        c.stumble = el;
        popText(c, el, 'Alterna i piedi!', '#8c7a93', 195, 200);
        ui.beep(150, 0.08, 'triangle', 0.04);
        return;
      }
      c.side = side; c.steps++;
      const m = c.stamina > 35 ? 1 : c.stamina > 12 ? 0.6 : 0.25;
      c.dist += m; c.score = c.dist; c.belt += m;
      c.stamina = Math.max(0, c.stamina - 2.2);
      ui.beep(side === 'L' ? 330 : 392, 0.03, 'sine', 0.025);
      if (c.stamina < 12 && !c.puffed) { c.puffed = true; popText(c, el, 'Che fiatone! Rallenta…', '#ff5a5f', 195, 200); }
      if (c.stamina > 50) c.puffed = false;
    },
    update(ui, c, el, dt) {
      c.stamina = Math.min(100, c.stamina + (14 + 0.8 * c.lv.resistenza) * dt / 1000);
    },
    draw(ui, c) {
      const F = ui.FLOOR;
      const st = c.stamina / 100;
      let o = `<g transform="translate(115 112)"><text x="0" y="26" ${FONT} font-size="12" fill="${INK}" opacity=".7">fiato</text><rect x="34" y="16" width="126" height="12" rx="6" fill="#fff" opacity=".9"/><rect x="36" y="18" width="${fx(122 * st)}" height="8" rx="4" fill="${st > 0.35 ? '#5fd1a8' : st > 0.12 ? SUN : '#ff5a5f'}"/></g>`;
      const pad = (x, s) => {
        const next = c.side !== s;
        return `<g transform="translate(${x} ${F + 52})" opacity="${next ? 1 : 0.45}"><circle r="30" fill="${next ? '#ffe1e8' : '#fff'}" stroke="${INK}" stroke-width="2.6"/>
          <ellipse cx="0" cy="5" rx="9" ry="8" fill="${INK}"/><circle cx="-10" cy="-7" r="4" fill="${INK}"/><circle cx="-3" cy="-12" r="4" fill="${INK}"/><circle cx="5" cy="-12" r="4" fill="${INK}"/><circle cx="11" cy="-6" r="4" fill="${INK}"/></g>`;
      };
      o += pad(84, 'L') + pad(306, 'R');
      return o;
    },
    pose(c, el) {
      const run = el - c.lastTap < 300 ? 1 : 0;
      return { dx: 0, dy: -4 * run * Math.abs(Math.sin(c.steps * Math.PI / 2 + (el - c.lastTap) / 60)), rot: el - c.stumble < 400 ? 6 : 2 * run };
    },
  },
};

function newGame(ui, live) {
  const s = ui.s;
  const c = {
    kind: live.kind, dur: GY.KINDS[live.kind].dur, weight: live.weight || 0, score: 0, pops: [],
    lv: GY.levels(s),
  };
  ENG[live.kind].init(c);
  return c;
}

// ---------- la sessione ----------
function enter(ui, live) {
  cur = { id: live.id, kind: live.kind, mode: live.mode, weight: live.weight || 0, captured: true, c: newGame(ui, live), sent: false, done: false, finalAt: 0, resultUntil: 0, result: null, progAt: 0 };
  hold(ui);
  ui.walkTo(PET_AT[live.kind], 170);
  lastCount = -1;
  // Il momento del tocco è quello del dito, non quello in cui il telefono ha avuto tempo di guardarlo:
  // si toglie il ritardo dell'evento (e.timeStamp), così i giochi a tempo non sembrano "in ritardo".
  const lagOf = (e) => (e && e.timeStamp > 0 ? Math.max(0, Math.min(120, performance.now() - e.timeStamp)) : 0);
  const elNow = (e) => { const L = liveOf(ui); return L && L.startedAt && L.id === cur.id ? ui.now() - lagOf(e) - L.startedAt : -1; };
  ui.capture({
    hint: GY.KINDS[live.kind].hint || GY.KINDS[live.kind].how,
    down(pt, e) {
      if (!cur || cur.sent) return;
      const el = elNow(e), E = ENG[cur.kind];
      if (el < 0 || el > cur.c.dur) return;
      if (E.down) E.down(ui, cur.c, el, pt);
      if (E.tap) E.tap(ui, cur.c, el, pt);
    },
    up(pt, e) {
      if (!cur || cur.sent) return;
      const el = elNow(e), E = ENG[cur.kind];
      if (el < 0 || !E.up) return;
      E.up(ui, cur.c, Math.min(el, cur.c.dur), pt);
    },
    end() {
      if (!cur) return;
      cur.captured = false;
      if (cur.sent || cur.done) return;
      const L = liveOf(ui), el = elNow();
      if (L && L.phase === 'go' && el >= GY.MIN_DURATION) { send(ui, Math.min(el, cur.c.dur)); return; }
      ui.act('gym.cancel', {}, true).then(r => { if (r && r.say) ui.say(r.say); });
      cur.done = true; cur.resultUntil = performance.now();
    },
  });
}

function send(ui, duration) {
  if (!cur || cur.sent) return;
  cur.sent = true;
  cur.finalAt = performance.now();
  ui.act('gym.session', { kind: cur.kind, score: Math.round(cur.c.score), duration: Math.round(duration) }, true).then(r => {
    if (!cur || cur.done) return;
    if (!r) { cur.sent = false; return; } // rete: riprova al prossimo fotogramma
    if (r.finished && r.session) showResult(ui, r.session);
    else if (r.waiting) ui.say(`Aspettiamo i punti di ${ui.player(ui.partnerId()).name}…`, 2400);
    else if (!r.ok) { ui.react(r); finishLocal(ui); }
  });
}

function finishLocal(ui) {
  if (!cur) return;
  cur.done = true; cur.resultUntil = performance.now() + 600;
  if (cur.captured) { cur.captured = false; ui.release(); }
  ui.setHint('');
}

function showResult(ui, ss) {
  if (!cur || cur.done || !ss || ss.id !== cur.id) return;
  finishLocal(ui);
  cur.result = ss;
  cur.resultUntil = performance.now() + 4600;
  if (ss.cancelled) { if (ss.say) ui.say(ss.say); cur.resultUntil = performance.now() + 300; return; }
  ui.say(ss.say, 3400);
  ui.setAnim(ss.anim || 'happy', 2600);
  const big = (ss.badges || []).length || (ss.levelUps || []).length || (ss.records || []).length;
  if (big) {
    ui.sfx.love(); ui.hearts(3);
    for (let i = 0; i < 6; i++) setTimeout(() => ui.star(ui.rand(60, 330), ui.rand(160, 360), SUN), i * 110);
  } else {
    ui.sfx.happy();
    for (let i = 0; i < 3; i++) setTimeout(() => ui.sparkle(ui.view.x + ui.rand(-40, 40), ui.FLOOR - ui.rand(60, 140), SUN), i * 150);
  }
  if (sheetKind() === 'gym') openGym(ui);
}

function begin(ui, kind, coop) {
  const args = { kind, coop };
  if (kind === 'pesi') args.weight = weightPick;
  ui.act('gym.start', args).then(r => {
    if (!r) return;
    if (!r.ok) { ui.react(r); return; }
    enter(ui, r.live);
    if (r.live.phase === 'wait') ui.say(`Aspettiamo ${ui.player(ui.partnerId()).name}…`, 3000);
    else ui.react(r);
  });
}

function join(ui) {
  const e = GY.gymReady(ui.s);
  if (e) { ui.react(e); return; }
  ui.act('gym.join').then(r => {
    if (!r) return;
    if (!r.ok) { ui.react(r); return; }
    enter(ui, r.live);
    ui.react(r);
  });
}

function hideInvite() { if (invite) invite.hidden = true; inviteId = null; }
function showInvite(ui, by, live) {
  if (!invite) return;
  const p = ui.player(by);
  invite.style.setProperty('--c', p.color);
  invite.innerHTML = `<i class="dot"></i><span><b>${ui.esc(p.name)}</b> ti chiama ad allenarvi in coppia: ${ui.esc(GY.KINDS[live.kind].label.toLowerCase())}!</span><button type="button" class="yes">Arrivo!</button><button type="button" class="no" aria-label="No, grazie">×</button>`;
  invite.hidden = false;
  inviteId = live.id;
  invite.querySelector('.yes').addEventListener('click', () => { hideInvite(); join(ui); });
  invite.querySelector('.no').addEventListener('click', hideInvite);
  ui.sfx.ding();
}

// ---------- il foglio ----------
function skillBox(ui, k) {
  const g = GY.gymOf(ui.s), xp = g.xp[k] || 0, L = GY.levelOf(xp);
  const max = L >= GY.PROGRESS.maxLevel;
  const a = GY.needFor(L), b = GY.needFor(L + 1);
  const pct = max ? 100 : Math.round(100 * (xp - a) / (b - a));
  const day = g.day && g.day.key === ui.S.dateKey(ui.now(), ui.s.tz) ? (g.day.xp[k] || 0) : 0;
  const full = day >= GY.PROGRESS.dailyCap - 0.01;
  return `<div class="gym-skill"><b>${GY.SKILLS[k].label}</b><span class="lv">${L}</span><div class="gym-bar"><i style="width:${pct}%"></i></div>
    <small>${max ? 'Al massimo!' : full ? 'Per oggi basta' : `${Math.max(0, Math.ceil(b - xp))} al prossimo`}</small></div>`;
}
function workoutCard(ui, kind) {
  const s = ui.s, esc = ui.esc, k = GY.KINDS[kind], g = GY.gymOf(s), pid = me(ui);
  const partner = ui.partnerId(), online = partner && ui.presence.includes(partner);
  const mine = (g.pr[pid] || {})[kind], best = g.best[kind], team = g.team[kind];
  const rec = [
    mine ? `<span>Il tuo record: ${mine}</span>` : '',
    best && best.by !== pid ? `<span>Record di ${esc(ui.player(best.by).name)}: ${best.score}</span>` : '',
    team ? `<span>In coppia: ${team.score}</span>` : '',
    g.days[kind] ? `<span>${g.days[kind]} ${g.days[kind] === 1 ? 'giorno' : 'giorni'}</span>` : '',
  ].join('');
  const skills = Object.keys(k.skills).map(x => GY.SKILLS[x].label).join(' e ');
  let kg = '';
  if (kind === 'pesi') {
    if (!GY.weightOk(s, weightPick)) weightPick = 0;
    kg = `<div class="gym-kg">${GY.WEIGHTS.map((w, i) => {
      const ok = GY.weightOk(s, i);
      const why = ok ? '' : w.gear && !GY.hasGear(s, w.gear) && GY.levelOf(g.xp.forza || 0) >= w.lvl ? ' · negozio' : ` · Forza ${w.lvl}`;
      return `<button type="button" data-gym-kg="${i}" class="${i === weightPick ? 'on' : ''}" ${ok ? '' : 'disabled'}>${w.kg} kg${why}</button>`;
    }).join('')}</div>`;
  }
  return `<div class="gym-card">${ICONS[kind]}<h3>${esc(k.label)}</h3><p>${esc(k.how)} <br>Allena: ${skills}.</p>
    ${kg}${rec ? `<div class="rec">${rec}</div>` : ''}
    <div class="go"><button type="button" class="btn" data-gym-go="${kind}">Allenati</button>${online ? `<button type="button" class="btn duo" data-gym-go="${kind}" data-coop="1">In coppia con ${esc(ui.player(partner).name)}</button>` : ''}</div></div>`;
}
function openGym(ui) {
  const s = ui.s;
  if (!s || !s.pet) return;
  const g = GY.gymOf(s), esc = ui.esc, name = esc(s.pet.name);
  const L = GY.levels(s);
  const ready = GY.gymReady(s);
  const sweaty = g.sweatUntil > ui.now();
  const tip = ready ? ready.say
    : sweaty ? `${name} è ancora tutto sudato: ottimo lavoro! Si impara di più con un allenamento al giorno che con dieci di fila.`
      : `Ogni allenamento lo fa crescere un pochino. La prima sessione del giorno vale di più: poi si stanca.`;
  const owned = GY.GEAR_IDS.filter(id => g.gear.owned[id] && GY.GEAR[id].slot !== 'weights');
  const gear = owned.map(id => {
    const d = GY.GEAR[id], on = g.gear[d.slot] === id;
    return `<button type="button" data-gym-eq="${id}" class="${on ? 'on' : ''}">${gearSvg(id, 30)}${esc(d.name)}</button>`;
  }).join('');
  const badges = GY.BADGES.map(b => `<div class="gym-badge ${g.badges[b.id] ? 'on' : ''}" title="${esc(b.desc)}">${BADGE_ICON(b.id)}${esc(b.label)}<br><span style="font-weight:700;opacity:.8">${esc(b.desc)}</span></div>`).join('');
  ui.openSheet(`<h2>Allenamento</h2>
    <p class="gym-tip">${esc(tip)}</p>
    <div class="gym-skills">${GY.SKILL_IDS.map(k => skillBox(ui, k)).join('')}</div>
    <div class="gym-list">${GY.KIND_IDS.map(k => workoutCard(ui, k)).join('')}</div>
    <h3>Traguardi</h3><div class="gym-badges">${badges}</div>
    <h3>Attrezzi</h3><div class="gym-gear">${gear}</div>
    <p class="muted">Forza ${L.forza}: con più forza ${name} tira anche più forte. Guantoni, corde e pesi nuovi sono nel Negozio, reparto Palestra.</p>
    <button type="button" class="btn alt wide" data-gym-shop="1">Vai alla Palestra del negozio</button>`, 'gym');
  const B = document.getElementById('sheetBody');
  if (!B) return;
  B.querySelectorAll('[data-gym-go]').forEach(b => b.addEventListener('click', () => {
    ui.closeSheet();
    const e = GY.gymReady(ui.s);
    if (e) { ui.react(e); return; }
    begin(ui, b.dataset.gymGo, !!b.dataset.coop);
  }));
  B.querySelectorAll('[data-gym-kg]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); weightPick = +b.dataset.gymKg; openGym(ui); }));
  B.querySelectorAll('[data-gym-eq]').forEach(b => b.addEventListener('click', async () => {
    ui.sfx.pop();
    const r = await ui.act('gym.equip', { id: b.dataset.gymEq });
    if (r && !r.ok) ui.say(r.say);
    ui.redrawRoom();
    openGym(ui);
  }));
  B.querySelectorAll('[data-gym-shop]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); if (ui.openShop) ui.openShop('palestra'); }));
}

function start(ui) {
  const s = ui.s;
  if (!s || !s.pet) return;
  const L = liveOf(ui), pid = me(ui);
  if (L) {
    if (L.phase === 'wait' && !L.players.includes(pid)) { hideInvite(); join(ui); return; }
    if (L.players.includes(pid) && (!cur || cur.id !== L.id) && !(L.scores && L.scores[pid])) { enter(ui, L); return; }
    if (!L.players.includes(pid)) { ui.say('Si sta già allenando!'); return; }
  }
  openGym(ui);
}

// ---------- il reparto Palestra del Negozio ----------
function shopRender(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, g = GY.gymOf(s);
  const acorn = `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;
  const ids = GY.GEAR_IDS.filter(id => !GY.GEAR[id].free)
    .sort((a, b) => R.rank(GY.gearRarity(a)) - R.rank(GY.gearRarity(b)) || GY.GEAR[a].price - GY.GEAR[b].price);
  const card = (id) => {
    const d = GY.GEAR[id], r = GY.gearRarity(id), own = g.gear.owned[id], lock = GY.gearLocked(s, id), short = d.price - s.coins;
    const btn = own ? '<button type="button" class="btn alt" disabled>Ce l\'avete</button>'
      : lock ? `<button type="button" class="btn alt" disabled>${esc(lock)}</button>`
        : short > 0 ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
          : `<button type="button" class="btn" data-gym-buy="${id}">Compra</button>`;
    const what = { gloves: 'Guantoni da boxe', band: 'Fascia per la fronte', rope: 'Per la corda', weights: 'Per i pesi più pesanti' }[d.slot];
    return `<div class="sh-card r${R.rank(r)}"><div class="sh-art">${gearSvg(id, 74)}</div><b>${esc(d.name)}</b><span>${R.badge(r)}</span>
      <small>${what} · <span class="sh-price">${d.price} ${acorn}</span></small>${btn}</div>`;
  };
  return `<div class="sh-hero">${ICONS.gym}<p><b>Palestra</b><br><span class="muted">Attrezzi per gli allenamenti. I guantoni d'oro del campione si meritano con la cintura d'argento.</span></p></div>
    <div class="sh-grid">${ids.map(card).join('')}</div>
    <button type="button" class="btn alt wide sh-link" data-gym-open="1">Apri gli allenamenti</button>`;
}
function shopBind(ui, B, run) {
  B.querySelectorAll('[data-gym-buy]').forEach(b => b.addEventListener('click', () => run(b, 'gym.buy', { id: b.dataset.gymBuy }, (r) => {
    ui.redrawRoom();
    if (R.rank(r.rarity) >= 4) { ui.hearts(3); ui.sparkle(195, 300, SUN); ui.sfx.love(); }
    return `${R.badge(r.rarity)} ${ui.esc(GY.GEAR[r.id].name)}: già nella borsa della palestra!`;
  })));
  B.querySelectorAll('[data-gym-open]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); ui.closeSheet(); openGym(ui); }));
}

// ---------- la scena ----------
function petPt(ui, t, px, py, off) {
  const k = ui.petScale(t), base = ui.petBase();
  return { x: ui.view.x + (px - 60) * k + (off ? off.dx : 0), y: base + (py - 110) * k + (off ? off.dy : 0), k };
}
function bagMarkup(swing) {
  return `<g><path d="M${BX - 34} 136 H${BX + 18}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="${BX}" cy="139" r="4" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <g transform="rotate(${fx(swing)} ${BX} 140)"><path d="M${BX} 142 L${BX - 14} ${BAG_TOP} M${BX} 142 L${BX + 14} ${BAG_TOP}" stroke="#8c7a93" stroke-width="2.4"/>
    <rect x="${BX - 26}" y="${BAG_TOP}" width="52" height="136" rx="22" fill="#ff5a7a" stroke="${INK}" stroke-width="3"/>
    <rect x="${BX - 26}" y="${BAG_TOP + 22}" width="52" height="9" fill="${INK}" opacity=".16"/><rect x="${BX - 26}" y="${BAG_TOP + 104}" width="52" height="9" fill="${INK}" opacity=".16"/>
    <path d="M${BX - 14} ${BAG_TOP + 40} Q${BX - 16} ${BAG_TOP + 80} ${BX - 10} ${BAG_TOP + 98}" stroke="#fff" stroke-width="4" fill="none" opacity=".4" stroke-linecap="round"/>
</g></g>`;
}
function rackMarkup(F, rope) {
  const rc = rope === 'rainbow' ? '#ff8fa8' : rope;
  return `<g transform="translate(30 ${F - 92})"><rect x="0" y="0" width="58" height="96" rx="10" fill="#f7e6ee" stroke="${INK}" stroke-width="2.6"/>
    <path d="M4 40 H54 M4 72 H54" stroke="${INK}" stroke-width="2.4"/>
    <g transform="translate(8 26)"><rect x="4" y="5" width="14" height="4" fill="#b9b2c4"/><rect x="0" y="0" width="6" height="14" rx="2" fill="#6b6f80" stroke="${INK}" stroke-width="1.6"/><rect x="16" y="0" width="6" height="14" rx="2" fill="#6b6f80" stroke="${INK}" stroke-width="1.6"/></g>
    <g transform="translate(30 28)"><rect x="3" y="4" width="12" height="3" fill="#b9b2c4"/><rect x="0" y="0" width="5" height="11" rx="2" fill="${PINK}" stroke="${INK}" stroke-width="1.6"/><rect x="13" y="0" width="5" height="11" rx="2" fill="${PINK}" stroke="${INK}" stroke-width="1.6"/></g>
    <path d="M14 50 q15 26 30 0" fill="none" stroke="${rc}" stroke-width="3" stroke-linecap="round"/><rect x="10" y="46" width="7" height="10" rx="3" fill="${PINK}" stroke="${INK}" stroke-width="1.6"/><rect x="41" y="46" width="7" height="10" rx="3" fill="${PINK}" stroke="${INK}" stroke-width="1.6"/>
    <ellipse cx="29" cy="97" rx="30" ry="4" fill="#000" opacity=".1"/></g>`;
}
function treadmill(x, F, belt) {
  const off = (belt * 7) % 22;
  let stripes = '';
  for (let i = -1; i < 7; i++) { const sx = x - 66 + i * 22 - off; if (sx > x - 70 && sx < x + 62) stripes += `<path d="M${fx(sx)} ${F + 6} h10" stroke="#fff" stroke-width="2.4" opacity=".45" stroke-linecap="round"/>`; }
  return `<g><path d="M${x + 60} ${F + 2} L${x + 74} ${F - 74}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <rect x="${x + 56}" y="${F - 92}" width="40" height="22" rx="7" fill="#5ec8ff" stroke="${INK}" stroke-width="2.6"/><path d="M${x + 64} ${F - 81} h10 M${x + 79} ${F - 81} h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="${x - 78}" y="${F - 2}" width="156" height="18" rx="9" fill="#4a3a58" stroke="${INK}" stroke-width="2.8"/>${stripes}
    <ellipse cx="${x}" cy="${F + 20}" rx="80" ry="5" fill="#000" opacity=".12"/></g>`;
}
function mat(F) {
  return `<g><rect x="112" y="${F - 2}" width="186" height="14" rx="7" fill="#ffc2d1" stroke="${INK}" stroke-width="2.4"/><path d="M150 ${F + 5} h20 M190 ${F + 5} h20 M230 ${F + 5} h20" stroke="#fff" stroke-width="2.4" opacity=".7" stroke-linecap="round"/></g>`;
}
function dumbbell(x, y, k, mult, color) {
  const r = (6 + 4 * (mult - 1)) * k;
  return `<g><rect x="${fx(x - 11 * k)}" y="${fx(y - 2 * k)}" width="${fx(22 * k)}" height="${fx(4 * k)}" rx="2" fill="#b9b2c4" stroke="${INK}" stroke-width="1.6"/>
    <rect x="${fx(x - 13 * k - r * 0.6)}" y="${fx(y - r)}" width="${fx(r * 1.2)}" height="${fx(2 * r)}" rx="${fx(r * 0.4)}" fill="${color}" stroke="${INK}" stroke-width="2"/>
    <rect x="${fx(x + 13 * k - r * 0.6)}" y="${fx(y - r)}" width="${fx(r * 1.2)}" height="${fx(2 * r)}" rx="${fx(r * 0.4)}" fill="${color}" stroke="${INK}" stroke-width="2"/></g>`;
}
function ropeMarkup(ui, t, c, el, off, ropeColor, lights) {
  const L = petPt(ui, t, 12, 84, off), Rr = petPt(ui, t, 108, 84, off);
  const th = ENG.corda.angle(c, el);
  const k = L.k;
  const cy = L.y + 46 * k * Math.cos(th) * 1.6 - 10 * k;
  const behind = Math.sin(th) > 0;
  const col = ropeColor === 'rainbow' ? 'url(#gymRainbowRope)' : ropeColor;
  const d = `M${fx(L.x)} ${fx(L.y)} Q${fx(ui.view.x + off.dx)} ${fx(cy + 40 * k * Math.cos(th))} ${fx(Rr.x)} ${fx(Rr.y)}`;
  let o = ropeColor === 'rainbow' ? '<defs><linearGradient id="gymRainbowRope" x1="0" x2="1"><stop offset="0" stop-color="#ff5a7a"/><stop offset=".33" stop-color="#ffc23d"/><stop offset=".66" stop-color="#5fd1a8"/><stop offset="1" stop-color="#5e8cff"/></linearGradient></defs>' : '';
  o += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${behind ? 4 : 5.5}" opacity="${behind ? 0.45 : 1}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${behind ? 2 : 3.2}" opacity="${behind ? 0.6 : 1}" stroke-linecap="round"/>`;
  if (lights && !behind) {
    const mx = ui.view.x + off.dx, my = cy + 40 * k * Math.cos(th);
    for (let i = 1; i < 5; i++) {
      const u = i / 5, x = (1 - u) * (1 - u) * L.x + 2 * u * (1 - u) * mx + u * u * Rr.x, y = (1 - u) * (1 - u) * L.y + 2 * u * (1 - u) * my + u * u * Rr.y;
      o += `<circle cx="${fx(x)}" cy="${fx(y)}" r="2.6" fill="${['#ffc23d', '#ff8fa8', '#5ec8ff', '#fff6c9'][i % 4]}"/>`;
    }
  }
  for (const h of [L, Rr]) o += `<rect x="${fx(h.x - 4 * k)}" y="${fx(h.y - 7 * k)}" width="${fx(8 * k)}" height="${fx(14 * k)}" rx="${fx(4 * k)}" fill="${PINK}" stroke="${INK}" stroke-width="2"/>`;
  return o;
}
function coaches(ui, L, t) {
  if (!L || L.mode !== 'coop') return '';
  const ids = L.players || [];
  const r = performance.now();
  return ids.map((id, i) => {
    const p = ui.player(id), x = i === 0 ? 92 : 298, y = 128 - Math.abs(Math.sin(r / 260 + i)) * 4;
    const sc = (L.prog && L.prog[id]) || 0;
    const mineNow = cur && cur.id === L.id && id === me(ui) && !cur.sent ? Math.round(cur.c.score) : Math.round(sc);
    const right = i === 1;
    return `<g><circle cx="${x}" cy="${fx(y)}" r="15" fill="${p.color}" stroke="${INK}" stroke-width="2.6"/><text x="${x}" y="${fx(y + 6)}" text-anchor="middle" ${FONT} font-size="15" fill="#fff">${ui.esc((p.name || '?').charAt(0).toUpperCase())}</text>
      <text x="${right ? x - 22 : x + 22}" y="${fx(y + 6)}" text-anchor="${right ? 'end' : 'start'}" ${FONT} font-size="16" fill="${INK}">${mineNow}</text></g>`;
  }).join('') + `<text x="195" y="158" text-anchor="middle" ${FONT} font-size="13" fill="#8a5cf6">squadra · bonus coach +${Math.round(GY.COACH_BONUS * 100)}%</text>`;
}
function resultCard(ui, ss) {
  const esc = ui.esc, k = GY.KINDS[ss.kind];
  const gains = Object.entries(ss.gain || {}).filter(([, v]) => v > 0).map(([sk, v]) => `${GY.SKILLS[sk].label} +${v.toFixed(1)}`).join(' · ') || 'Per oggi ha già imparato abbastanza';
  const extra = [
    ...(ss.levelUps || []).map(l => `${GY.SKILLS[l.skill].label} livello ${l.level}!`),
    ...(ss.badges || []).map(b => (GY.BADGES.find(x => x.id === b) || {}).label),
    (ss.records || []).length ? 'Nuovo record!' : '',
  ].filter(Boolean).slice(0, 2);
  const h = 104 + extra.length * 22;
  return `<g><rect x="62" y="150" width="266" height="${h}" rx="22" fill="#fff" stroke="${INK}" stroke-width="2.6" opacity=".96"/>
    <text x="195" y="178" text-anchor="middle" ${FONT} font-size="15" fill="${INK}" opacity=".7">${esc(k.label)}${ss.coach ? ' in coppia' : ''}</text>
    <text x="195" y="214" text-anchor="middle" ${FONT} font-size="30" fill="${INK}">${ss.total} punti</text>
    <text x="195" y="240" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="12" fill="#2f8a57">${esc(gains)}</text>
    ${extra.map((x, i) => `<text x="195" y="${266 + i * 22}" text-anchor="middle" ${FONT} font-size="16" fill="#a86a00">★ ${esc(x)}</text>`).join('')}</g>`;
}

function scene(ui, L, t) {
  const s = ui.s, g = GY.gymOf(s), F = ui.FLOOR;
  const gear = g.gear, rope = GY.GEAR[gear.rope] || GY.GEAR.corda_base;
  const kind = (cur && (cur.result || cur.c) && cur.kind) || (L && L.kind) || 'boxe';
  const mineLive = cur && L && cur.id === L.id && !cur.done;
  const c = mineLive ? cur.c : null;
  const el = L && L.startedAt ? t - L.startedAt : -1;
  const off = poseOf(kind, c, el);
  let o = '<g class="gym" pointer-events="none">';
  o += rackMarkup(F, rope.color);
  if (kind === 'corsa') o += treadmill(ui.view.x, F, c ? c.belt : (el > 0 ? el / 140 : 0));
  else o += mat(F);
  o += bagMarkup(kind === 'boxe' ? (c ? c.swing : (el > 0 ? 4 * Math.sin(el / 300) : 0)) : 0);
  if (kind === 'pesi') {
    const fill = c ? c.fill : (el > 0 ? 0.5 + 0.5 * Math.sin(el / 500) : 0);
    const mult = c ? c.mult : (GY.WEIGHTS[(L && L.weight) || 0] || GY.WEIGHTS[0]).mult;
    const kg = (GY.WEIGHTS[(c ? c.weight : L && L.weight) || 0] || GY.WEIGHTS[0]).kg;
    const color = kg >= 6 ? INK : kg >= 4 ? '#6b6f80' : PINK;
    const y0 = petPt(ui, t, 0, 92, off).y, y1 = petPt(ui, t, 0, 16, off).y;
    const y = lerp(y0, y1, fill);
    const l = petPt(ui, t, 6, 0, off), r = petPt(ui, t, 114, 0, off);
    o += dumbbell(l.x, y, l.k, mult, color) + dumbbell(r.x, y, l.k, mult, color);
  }
  if (kind === 'corda' && L && L.phase === 'go') {
    const cc = c || { jumps: [], hit: [] };
    if (!c) { cc.jumps = []; for (let tb = 1100; tb < GY.KINDS.corda.dur;) { cc.jumps.push(tb); tb += lerp(900, 400, tb / GY.KINDS.corda.dur); } }
    o += ropeMarkup(ui, t, cc, Math.max(0, el), off, rope.color, rope.lights);
  }
  // il gioco
  if (L && L.phase === 'go') {
    const dur = GY.KINDS[L.kind].dur;
    const left = Math.max(0, Math.min(1, (L.until - t) / dur));
    o += `<g transform="translate(115 92)"><rect width="160" height="12" rx="6" fill="#fff" opacity=".85"/><rect x="2" y="2" width="${fx(156 * left)}" height="8" rx="4" fill="${SUN}"/></g>`;
    if (c) {
      o += ENG[kind].draw(ui, c, el);
      if (L.mode !== 'coop') o += `<text x="195" y="136" text-anchor="middle" ${FONT} font-size="26" fill="${INK}">${Math.round(c.score)}</text>`;
      for (const p of c.pops) {
        const a = (el - p.at) / 650;
        if (a < 0 || a > 1) continue;
        o += `<text x="${p.x}" y="${fx(p.y - 22 * a)}" text-anchor="middle" ${FONT} font-size="18" fill="${p.color}" stroke="#fff" stroke-width="4" paint-order="stroke" opacity="${fx(1 - a * a)}">${ui.esc(p.text)}</text>`;
      }
    } else if (!cur || cur.id !== L.id) {
      const who = (L.players || []).map(id => ui.player(id).name).join(' e ');
      o += `<text x="195" y="136" text-anchor="middle" ${FONT} font-size="16" fill="${INK}" opacity=".8">${ui.esc(who)}: ${ui.esc(GY.KINDS[L.kind].label.toLowerCase())}</text>`;
    } else if (cur.sent) {
      o += `<text x="195" y="136" text-anchor="middle" ${FONT} font-size="16" fill="${INK}" opacity=".8">Si aspettano i punti dell'altro…</text>`;
    }
    if (t < L.startedAt) {
      const n = Math.ceil((L.startedAt - t) / 1000);
      o += `<text x="195" y="230" text-anchor="middle" ${FONT} font-size="64" fill="${INK}">${n}</text>`;
    }
    o += coaches(ui, L, t);
  } else if (L && L.phase === 'wait') {
    o += `<text x="195" y="200" text-anchor="middle" ${FONT} font-size="22" fill="${INK}" opacity=".8">Si aspetta l'altro…</text>`;
  }
  if (cur && cur.result && !cur.result.cancelled && performance.now() < cur.resultUntil) o += resultCard(ui, cur.result);
  return o + '</g>';
}

function poseOf(kind, c, el) {
  if (c && el >= 0) return ENG[kind].pose(c, el);
  if (el > 0) { // chi guarda soltanto: un movimento generico
    const ph = el / 1000;
    if (kind === 'corda') return { dx: 0, dy: -18 * Math.max(0, Math.sin(ph * 8)), rot: 0 };
    if (kind === 'corsa') return { dx: 0, dy: -3 * Math.abs(Math.sin(ph * 9)), rot: 2 };
    if (kind === 'boxe') { const p = Math.max(0, Math.sin(ph * 9)); return { dx: 10 * p * p, dy: 0, rot: 5 * p * p }; }
  }
  return { dx: 0, dy: 0, rot: 0 };
}

export default {
  id: 'gym',
  games: [{ id: 'gym', label: 'Allenamento', desc: 'Boxe, pesi, corda e corsa: diventa più forte un giorno alla volta. In coppia c\'è il bonus del coach!', icon: ICONS.gym, start }],

  install(ui) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    const stage = document.getElementById('stage');
    if (stage) {
      invite = document.createElement('div');
      invite.className = 'gym-invite';
      invite.hidden = true;
      stage.appendChild(invite);
    }
    // il reparto Palestra nel Negozio (vedi js/ui/shop.js: ui.shopTabs)
    (ui.shopTabs = ui.shopTabs || []).push({ id: 'palestra', label: 'Palestra', render: shopRender, bind: shopBind });
    ui.openGym = () => openGym(ui);
  },

  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (sheetKind() === 'gym' && r.ok && !mine && ev.type !== 'gym.progress') openGym(ui);
    if (mine) return;
    if (ev.type === 'gym.start' && r.ok && r.live) {
      if (r.live.phase === 'wait') showInvite(ui, ev.by, r.live);
      else ui.toastBy(ev.by, `allena ${ui.s && ui.s.pet ? ui.s.pet.name : 'il cucciolo'}: ${GY.KINDS[r.live.kind].label.toLowerCase()}!`);
    } else if (ev.type === 'gym.join' && r.ok) {
      hideInvite();
      if (cur && !cur.done) { ui.toastBy(ev.by, 'si allena con te! Via!'); ui.sfx.happy(); }
    } else if (ev.type === 'gym.cancel' && r.ok) {
      hideInvite();
    } else if (ev.type === 'gym.session' && r.finished && r.session) {
      if (cur && cur.id === r.session.id) showResult(ui, r.session);
      else if (!r.session.cancelled) {
        const b = (r.session.badges || []).filter(x => GY.BELTS.includes(x)).pop();
        if (b) ui.toastBy(ev.by, `ha portato ${ui.s.pet.name} alla ${GY.BADGES.find(x => x.id === b).label.toLowerCase()}!`);
      }
    } else if (ev.type === 'gym.buy' && r.ok) {
      ui.toastBy(ev.by, `ha comprato per la palestra: ${GY.GEAR[r.id].name.toLowerCase()}`);
    }
  },

  frame(ui, t, dt) {
    const s = ui.s, L = liveOf(ui), r = performance.now();
    if (inviteId !== null && !(L && L.phase === 'wait' && L.id === inviteId)) hideInvite();

    if (cur && !cur.done) {
      const same = L && L.id === cur.id;
      if (same && L.phase === 'go') {
        const el = t - L.startedAt, E = ENG[cur.kind];
        if (el >= 0 && el <= cur.c.dur && !cur.sent) E.update(ui, cur.c, el, Math.min(100, dt || 16));
        // il conto alla rovescia
        if (cur.captured) {
          const n = el < 0 ? Math.ceil(-el / 1000) : 0;
          if (n !== lastCount) {
            lastCount = n;
            if (n > 0) ui.beep(520, 0.09, 'triangle', 0.05);
            else { ui.beep(880, 0.16, 'triangle', 0.06); ui.say('Via!', 900); }
          }
        }
        if (cur.mode === 'coop' && el > 0 && !cur.sent && r - cur.progAt > PROG_MS) {
          cur.progAt = r;
          ui.act('gym.progress', { score: Math.round(cur.c.score) }, true);
        }
        if (el >= cur.c.dur && !cur.sent) {
          if (E.up && cur.c.state === 'lift') E.up(ui, cur.c, cur.c.dur);
          send(ui, cur.c.dur);
        }
      }
      // fine decisa altrove (l'altro ha mandato per ultimo, o il server ha chiuso)
      const last = s && s.gym && s.gym.last;
      if (last && last.id === cur.id && (!L || L.id !== cur.id)) {
        if (last.cancelled) { if (last.say) ui.say(last.say); finishLocal(ui); }
        else showResult(ui, last);
      } else if (!L && !cur.sent && r - (cur.enteredAt || (cur.enteredAt = r)) > 4000) {
        finishLocal(ui);
      } else if (cur.sent && r - cur.finalAt > 45000) {
        finishLocal(ui);
      }
    }
    if (cur && cur.done && r > cur.resultUntil) cur = null;

    // la posa del cucciolo
    const active = L && s.pet && !s.pet.asleep && !s.pet.away && (L.phase === 'go' || (cur && cur.id === L.id));
    const showing = active || (cur && cur.done);
    if (showing) {
      hold(ui);
      const kind = (L && L.kind) || (cur && cur.kind);
      if (active && Math.abs(ui.view.tx - PET_AT[kind]) > 1) ui.walkTo(PET_AT[kind], 170);
      const el = L && L.startedAt ? t - L.startedAt : -1;
      const c = cur && L && cur.id === L.id && !cur.done ? cur.c : null;
      const p = active ? poseOf(kind, c, el) : { dx: 0, dy: 0, rot: 0 };
      const k = ui.petScale(t);
      ui.G.pet.setAttribute('transform', `translate(${fx(p.dx)} ${fx(p.dy)}) rotate(${fx(p.rot)} ${fx(ui.view.x)} ${fx(ui.FLOOR - 30 * k)})`);
      posed = true;
    } else {
      unpose(ui);
      letGo(ui);
    }
    return !!(showing || cur); // piena velocità durante l'allenamento
  },

  drawItems(ui) {
    const s = ui.s;
    if (!s || !s.pet || s.pet.away || s.phase !== 'pet') return '';
    const L = liveOf(ui), t = ui.now();
    // la palestra si vede solo mentre ci si allena (non nei secondi in cui il server aspetta i punti dell'altro)
    if (L && ((L.phase === 'go' && (!L.until || t < L.until + 3000)) || (cur && cur.id === L.id && !cur.done))) return scene(ui, L, t);
    if (cur && cur.done && cur.result && !cur.result.cancelled) return scene(ui, null, t);
    return '';
  },

  // Dopo l'allenamento: sudato, con la fascia se è forte (o se gliel'avete comprata).
  petOverlay(ui, p) {
    const s = ui.s, g = s && s.gym;
    if (!g || p.asleep) return '';
    const t = ui.now(), L = g.live;
    const training = L && L.phase === 'go' && t >= (L.startedAt || 0);
    const sweaty = training || g.sweatUntil > t;
    if (!sweaty) return '';
    let o = '';
    const bandId = g.gear && g.gear.band;
    const strong = GY.levelOf((g.xp && g.xp.forza) || 0) >= 3;
    if (bandId || strong) {
      const col = bandId && GY.GEAR[bandId] ? GY.GEAR[bandId].color : PINK;
      o += `<path d="M30 50 Q60 38 90 50" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M30 50 Q60 38 90 50" fill="none" stroke="${col}" stroke-width="5.6" stroke-linecap="round"/>
        <path d="M89 50 L98 58 M89 50 L95 61" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><path d="M89 50 L98 58 M89 50 L95 61" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    const drop = (x, y, cls) => `<path class="gym-drip ${cls}" d="M${x} ${y} q-6 9 0 13 q6 -4 0 -13z" fill="#9fdcff" stroke="#1f6ea0" stroke-width="1.4"/>`;
    o += drop(97, 46, '') + drop(23, 54, 'd2') + (training ? drop(88, 30, 'd2') : '');
    if (training && L.kind === 'boxe') {
      const gl = GY.GEAR[g.gear.gloves] || GY.GEAR.guantoni_rossi;
      const fill = gl.gold ? SUN : gl.color;
      o += `<circle cx="14" cy="88" r="10" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="106" cy="88" r="10" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
        <path d="M9 84 q4 -3 8 -1 M101 84 q4 -3 8 -1" stroke="#fff" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/>`;
    }
    return `<g class="gym-sweat">${o}</g>`;
  },

  diary(ui) {
    const s = ui.s, g = s && s.gym;
    if (!g || !g.sessions) return '';
    const L = GY.levels(s);
    const belt = GY.BELTS.filter(b => g.badges[b]).pop();
    const n = Object.keys(g.badges || {}).length;
    return `<div class="gym-diary"><h3>Allenamenti</h3><p class="muted">${g.sessions} ${g.sessions === 1 ? 'allenamento' : 'allenamenti'}${g.coop ? `, ${g.coop} in coppia` : ''}. Forza ${L.forza} · Resistenza ${L.resistenza} · Agilità ${L.agilita}.
      ${belt ? `Ha la ${ui.esc(GY.BADGES.find(b => b.id === belt).label.toLowerCase())}!` : ''} Traguardi: ${n} su ${GY.BADGES.length}.</p></div>`;
  },
};
