// Modulo "duo" ("Voi due"): interfaccia. Il pulsante con la nuvoletta, il foglio con tre schede
// (Domanda, Regali, Serie), il pacchetto portato dal cucciolo e scartato sul telefono di chi lo riceve,
// i coriandoli dei traguardi e la fiammella dei giorni insieme accanto alle zampette.
import {
  QUESTIONS, GIFTS, GIFT, MAX_ANSWER, MAX_MESSAGE, MILESTONES, MAX_PENDING,
  currentQuestion, visibleAnswers, pendingFor, pendingFrom, shelfOf, streakOf, today,
} from '../features/duo.js';
import * as RAR from '../rarity.js';

const INK = '#2b1838', PINK = '#ff8fa8', SUN = '#ffc23d';
const HAND = "'Bradley Hand', 'Noteworthy', 'Segoe Print', 'Comic Sans MS', cursive";
const K = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const K1 = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" fill="none"`;
const SH = `<ellipse cx="30" cy="53" rx="16" ry="3" fill="${INK}" opacity=".1"/>`;
const shine = (x, y, rx = 4, ry = 2) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".65"/>`;
const HEART = 'M30 50 C8 36 10 14 22 14 C27 14 30 18 30 22 C30 18 33 14 38 14 C50 14 52 36 30 50Z';
const $ = (id) => document.getElementById(id);

// ---------- i regali, disegnati a mano (viewBox 0 0 60 60) ----------
export const GIFT_ART = {
  fiore: `${SH}<path d="M30 30 Q28 42 30 52" fill="none" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/><path d="M30 30 Q28 42 30 52" fill="none" stroke="#5fb84a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M30 44 C36 38 43 40 43 44 C39 47 34 47 30 44Z" fill="#8fd16a" ${K}/>
    ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="30" cy="12" rx="6.5" ry="8" fill="${PINK}" ${K} transform="rotate(${a} 30 22)"/>`).join('')}
    <circle cx="30" cy="22" r="5.5" fill="${SUN}" ${K}/>${shine(27, 20, 1.8, 1.2)}`,
  letterina: `${SH}<g transform="rotate(-6 30 32)"><rect x="10" y="18" width="40" height="28" rx="4" fill="#fff6f8" ${K}/>
    <path d="M10 22 L30 36 L50 22" ${K1}/><path d="M10 46 L24 33 M50 46 L36 33" ${K1} opacity=".45"/>
    <path d="M30 41 C24 37 25 32 28 32 C29 32 30 33 30 34 C30 33 31 32 32 32 C35 32 36 37 30 41Z" fill="#e23d78" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/></g>`,
  cioccolatino: `${SH}<path d="M17 32 L6 23 L8 32 L6 41Z" fill="${SUN}" ${K}/><path d="M43 32 L54 23 L52 32 L54 41Z" fill="${SUN}" ${K}/>
    <ellipse cx="30" cy="32" rx="14" ry="11" fill="#8a4f2c" ${K}/><path d="M21 30 Q30 24 39 30" stroke="#c98a4a" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${shine(25, 27, 3.4, 1.6)}`,
  cuore: `${SH}<path d="${HEART}" fill="${PINK}" ${K}/><path d="M30 22 V48" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.4 2.6" opacity=".85"/>
    <path d="M30 22 C33 14 38 14 38 14 C46 14 50 22 46 32 L30 22Z" fill="#fff" opacity=".22"/>${shine(21, 22, 4, 2.2)}`,
  te: `${SH}<ellipse cx="29" cy="48" rx="19" ry="4.5" fill="#fff" ${K}/>
    <path d="M14 26 H44 V36 Q44 46 29 46 Q14 46 14 36Z" fill="#fff6f8" ${K}/><path d="M44 29 Q52 29 51 35 Q50 40 43 40" ${K1} stroke-width="2.2"/>
    <path d="M17 30 H41" stroke="#c98a4a" stroke-width="3" opacity=".55" stroke-linecap="round"/>
    <path d="M25 33 C21 30 22 27 24 27 C25 27 25 28 25 28 C25 28 26 27 27 27 C29 27 29 30 25 33Z" fill="${PINK}"/>
    <path d="M23 21 Q20 17 23 13 M30 21 Q27 16 30 11 M37 21 Q34 17 37 13" ${K1} opacity=".45"/>`,
  palloncino: `<path d="M30 42 Q26 48 31 52 Q35 56 30 60" ${K1}/>
    <path d="M30 6 C44 6 48 18 46 26 C44 34 36 40 30 41 C24 40 16 34 14 26 C12 18 16 6 30 6Z" fill="#ff5a7a" ${K}/>
    <path d="M27 41 L33 41 L31 45 L29 45Z" fill="#ff5a7a" ${K}/>${shine(22, 16, 3.4, 5.6)}`,
  conchiglia: `${SH}<path d="M30 50 L8 28 Q30 2 52 28Z" fill="#ffd5c6" ${K}/>
    <path d="M30 50 L17 18 M30 50 L30 12 M30 50 L43 18 M30 50 L11 27 M30 50 L49 27" ${K1} opacity=".55"/>
    <path d="M23 50 h14 l-3 -6 h-8z" fill="#ffb9a4" ${K}/>${shine(24, 22, 3, 1.6)}`,
  stellina: `<path d="M8 52 Q20 44 28 34" stroke="${SUN}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".45"/>
    <path d="M4 44 Q14 40 22 32" stroke="${PINK}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>
    <path d="M38 8 L42.5 18 L53 19.5 L45 27 L47.5 38 L38 32.5 L28.5 38 L31 27 L23 19.5 L33.5 18Z" fill="${SUN}" ${K}/>
    <circle cx="35.5" cy="24" r="1.4" fill="${INK}"/><circle cx="40.5" cy="24" r="1.4" fill="${INK}"/><path d="M35.5 28 Q38 30 40.5 28" ${K1}/>
    ${shine(34, 17, 2.4, 1.2)}<circle cx="14" cy="14" r="1.6" fill="${SUN}"/><circle cx="52" cy="46" r="1.4" fill="${PINK}"/>`,
};
const giftSvg = (kind, cls = '') => `<svg class="${cls}" viewBox="0 0 60 60" aria-hidden="true">${GIFT_ART[kind] || GIFT_ART.fiore}</svg>`;

// Il pacchetto chiuso, nelle coordinate della scena (piedi a y=0).
const BOX = `<ellipse cx="0" cy="1" rx="17" ry="3" fill="${INK}" opacity=".12"/>
  <rect x="-15" y="-24" width="30" height="24" rx="4" fill="${PINK}" ${K}/>
  <rect x="-3.5" y="-24" width="7" height="24" fill="${SUN}"/><rect x="-15" y="-24" width="30" height="24" rx="4" fill="none" ${K}/>
  <rect x="-17.5" y="-30" width="35" height="8" rx="3" fill="#ff7896" ${K}/><rect x="-3.5" y="-30" width="7" height="8" fill="${SUN}" stroke="${INK}" stroke-width="1.4"/>
  <path d="M0 -30 C-10 -40 -15 -31 -8 -30 Z M0 -30 C10 -40 15 -31 8 -30 Z" fill="${SUN}" ${K}/>
  <circle cx="0" cy="-30" r="2.6" fill="#e0a12a" ${K}/>${'<ellipse cx="-9" cy="-17" rx="2.4" ry="4" fill="#fff" opacity=".45"/>'}`;

// Pulsante: nuvoletta con il cuore
const BTN_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 7 H31 A5 5 0 0 1 36 12 V23 A5 5 0 0 1 31 28 H20 L12.5 34 V28 H9 A5 5 0 0 1 4 23 V12 A5 5 0 0 1 9 7Z" fill="${PINK}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 24 C12.5 19 13.5 12.5 17 12.5 C18.6 12.5 19.6 13.6 20 14.6 C20.4 13.6 21.4 12.5 23 12.5 C26.5 12.5 27.5 19 20 24Z" fill="#fff"/><circle cx="31.5" cy="11.5" r="1.4" fill="${SUN}"/></svg>`;
// La fiammella a cuore della serie
const FLAME = (h = 18) => `<svg viewBox="0 0 24 26" width="${h * 24 / 26}" height="${h}" aria-hidden="true"><path d="M12 1.5 C13.5 6 19.5 8.5 19.5 15.5 A7.5 7.5 0 0 1 4.5 15.5 C4.5 11.5 7 9.5 7.5 6 C9.5 8 10.5 9 12 1.5Z" fill="${SUN}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 20.5 C7.6 17.6 8.3 13.6 10.3 13.6 C11.2 13.6 11.8 14.2 12 14.8 C12.2 14.2 12.8 13.6 13.7 13.6 C15.7 13.6 16.4 17.6 12 20.5Z" fill="#ff5a7a"/></svg>`;
const ENVELOPE = `<svg viewBox="0 0 40 30" aria-hidden="true"><rect x="3" y="4" width="34" height="23" rx="4" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M3 7 L20 18 L37 7" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="18" r="4.4" fill="#e23d78" stroke="${INK}" stroke-width="1.4"/></svg>`;

const CSS = `
.duo-btn { position: absolute; right: 12px; top: 172px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  background: #fff; box-shadow: 0 4px 0 rgba(43,24,56,.12); display: grid; place-items: center; color: ${INK}; }
.duo-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.duo-btn svg { width: 28px; height: 28px; }
.duo-btn[hidden] { display: none; }
.duo-btn .duo-dot { position: absolute; right: 1px; top: 1px; width: 13px; height: 13px; border-radius: 50%; background: #e23d78;
  border: 2.5px solid #fff; animation: duodot 1.6s ease-in-out infinite; }
@keyframes duodot { 50% { transform: scale(1.18); } }
#hud .side.duo-side { position: relative; }
.duo-chip { position: absolute; right: 0; top: calc(100% + 7px); z-index: 2; display: inline-flex; align-items: center; gap: 3px; border: 0; background: rgba(255,255,255,.6); color: ${INK};
  border-radius: 99px; padding: 2px 8px 2px 5px; font: 800 14px Nunito, system-ui, sans-serif; font-variant-numeric: tabular-nums; min-height: 26px; }
.duo-chip[hidden] { display: none; }
.duo-chip.today { background: #fff; }
.duo-tap { position: absolute; z-index: 3; width: 66px; height: 66px; margin: -33px 0 0 -33px; border-radius: 50%; border: 0; padding: 0;
  background: transparent; }
.duo-tap::after { content: ""; position: absolute; inset: 8px; border-radius: 50%; border: 3px dashed ${SUN}; animation: duoring 1.8s linear infinite; opacity: .9; }
@keyframes duoring { to { transform: rotate(360deg); } }
.duo-tap[hidden] { display: none; }
.duo-q { background: linear-gradient(160deg, #ffe1e8, #fff6f8 70%); border-radius: 22px; padding: 14px 16px 16px; margin: 0 0 12px; position: relative; }
.duo-q small { display: block; color: var(--soft); font-weight: 800; font-size: 13px; text-transform: capitalize; }
.duo-q b { display: block; font-family: Fredoka, Nunito, sans-serif; font-size: 21px; line-height: 1.2; margin-top: 4px; }
.duo-ans { position: relative; background: #fff; border-radius: 18px; padding: 10px 14px 12px; margin: 8px 0; box-shadow: inset 4px 0 0 var(--c, ${PINK}), 0 2px 0 rgba(43,24,56,.06);
  border: 1px solid var(--line); }
.duo-ans i { font-style: normal; font-weight: 800; font-size: 13px; color: var(--c, ${INK}); display: block; }
.duo-ans p { margin: 2px 0 0 !important; font-size: 16px; overflow-wrap: anywhere; }
.duo-wait { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 10px; align-items: center; background: var(--card); border-radius: 16px; padding: 10px 12px; margin: 8px 0; }
.duo-wait svg { width: 40px; height: 30px; }
.duo-wait.sealed svg { animation: duowig 2.4s ease-in-out infinite; }
@keyframes duowig { 0%, 70%, 100% { transform: rotate(0); } 78% { transform: rotate(-8deg); } 86% { transform: rotate(7deg); } }
.duo-pet { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; align-items: center; margin: 10px 0 4px; }
.duo-pet svg { width: 64px; height: 64px; }
.duo-pet p { margin: 0 !important; background: #fff; border-radius: 16px 16px 16px 4px; padding: 10px 12px; border: 2px solid var(--line); font-weight: 700; }
.duo-pet.same p { border-color: ${SUN}; background: #fff8e4; }
.duo-count { text-align: right; font-size: 12px; font-weight: 800; color: var(--soft); margin: -10px 4px 4px; }
.duo-mem { border-bottom: 1px solid var(--line); padding: 10px 0; }
.duo-mem time { font-size: 13px; font-weight: 800; color: var(--soft); }
.duo-mem b { display: block; font-family: Fredoka, Nunito, sans-serif; font-size: 16px; line-height: 1.2; margin: 2px 0 4px; }
.duo-mem .duo-ans { margin: 5px 0; padding: 7px 12px 8px; }
.duo-mem .duo-ans p { font-size: 15px; }
.duo-same { display: inline-block; background: #fff3d6; color: #8a5a3c; border-radius: 99px; padding: 1px 8px; font-size: 12px; font-weight: 800; margin-left: 6px; vertical-align: 2px; }
.duo-gifts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 8px 0 10px; }
.duo-gifts button { border: 1px solid var(--line); background: var(--card); border-radius: 16px; padding: 6px 2px 7px; display: grid; justify-items: center; gap: 1px; color: ${INK}; font: inherit; }
.duo-gifts button svg { width: 46px; height: 46px; }
.duo-gifts button b { font-size: 12px; line-height: 1.1; text-align: center; font-weight: 800; min-height: 2.2em; display: grid; place-items: center; }
.duo-gifts button small { font-size: 12px; font-weight: 800; color: #8a5a3c; display: inline-flex; align-items: center; gap: 2px; }
.duo-gifts button small svg { width: 11px; height: 12px; }
.duo-gifts button.on { box-shadow: 0 0 0 3px ${PINK}; background: #fff; }
.duo-gifts button[disabled] { opacity: .45; }
.duo-shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 14px 10px; margin: 8px 0; }
.duo-shelf div { text-align: center; }
.duo-shelf svg { width: 100%; height: 58px; display: block; margin: 0 0 5px; border-bottom: 6px solid #e8c9a6; border-radius: 0 0 4px 4px; box-shadow: 0 3px 0 #d3a983; }
.duo-shelf small { display: block; font-size: 12px; font-weight: 800; color: var(--soft); line-height: 1.2; }
.duo-shelf em { display: block; font-family: ${HAND}; font-style: normal; font-size: 13px; line-height: 1.2; overflow-wrap: anywhere; color: ${INK}; margin-top: 2px; }
.duo-pend { display: flex; gap: 8px; align-items: center; background: var(--card); border-radius: 14px; padding: 6px 10px; margin: 6px 0; font-weight: 700; font-size: 15px; }
.duo-pend svg { width: 34px; height: 34px; flex: none; }
.duo-big { display: grid; justify-items: center; margin: 4px 0 8px; }
.duo-big .duo-num { font-family: Fredoka, Nunito, sans-serif; font-size: 52px; line-height: 1; font-weight: 700; display: flex; align-items: center; gap: 6px; }
.duo-big small { color: var(--soft); font-weight: 800; }
.duo-who { display: flex; gap: 8px; justify-content: center; margin: 8px 0 10px; flex-wrap: wrap; }
.duo-who span { border-radius: 99px; padding: 4px 12px 4px 8px; font-weight: 800; font-size: 14px; background: var(--card); display: inline-flex; align-items: center; gap: 6px; }
.duo-who span i { width: 12px; height: 12px; border-radius: 50%; background: var(--c); opacity: .35; }
.duo-who span.on i { opacity: 1; box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px var(--c); }
.duo-miles { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.duo-miles span { min-width: 46px; text-align: center; border-radius: 12px; padding: 5px 6px; font-weight: 800; font-size: 14px; background: var(--line); color: var(--soft); }
.duo-miles span.on { background: ${SUN}; color: ${INK}; box-shadow: 0 2px 0 rgba(43,24,56,.14); }
.duo-miles span.next { background: #fff; box-shadow: inset 0 0 0 2px ${SUN}; color: ${INK}; }
.duo-unwrap { position: absolute; inset: 0; z-index: 6; background: rgba(43,24,56,.42); display: grid; place-items: center; animation: duofade .25s ease-out; }
@keyframes duofade { from { opacity: 0; } }
.duo-card { width: min(290px, calc(100% - 40px)); background: #fff6f8; border-radius: 28px; padding: 16px 16px 14px; text-align: center;
  box-shadow: 0 6px 0 rgba(43,24,56,.14), 0 12px 30px rgba(43,24,56,.22); animation: duocard .45s cubic-bezier(.2,1.4,.4,1); }
@keyframes duocard { from { transform: translateY(40px) scale(.8); opacity: 0; } }
.duo-card h3 { margin: 0 0 2px !important; font-size: 20px; }
.duo-card .duo-from { color: var(--soft); font-weight: 800; font-size: 14px; margin: 0; }
.duo-stagebox { position: relative; width: 170px; height: 170px; margin: 6px auto 4px; border: 0; padding: 0; background: none; display: block; }
.duo-stagebox svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.duo-stagebox .duo-closed, .duo-stagebox .duo-inside, .duo-stagebox .duo-body { transform-box: fill-box; }
.duo-stagebox .duo-closed { animation: duoshake 1.6s ease-in-out infinite; transform-origin: 50% 90%; }
@keyframes duoshake { 0%, 60%, 100% { transform: rotate(0); } 68% { transform: rotate(-5deg); } 76% { transform: rotate(5deg); } 84% { transform: rotate(-3deg); } }
.duo-stagebox .duo-lid { transform-box: fill-box; transform-origin: 50% 100%; }
.duo-stagebox .duo-inside { opacity: 0; transform: scale(.2); transform-origin: 50% 70%; }
.duo-stagebox.open .duo-closed { animation: none; }
.duo-stagebox.open .duo-lid { animation: duolid .6s ease-in forwards; }
@keyframes duolid { 40% { transform: translate(-6px, -40px) rotate(-14deg); } 100% { transform: translate(-60px, -10px) rotate(-60deg); opacity: 0; } }
.duo-stagebox.open .duo-body { animation: duobody .5s .25s ease-in forwards; }
@keyframes duobody { to { transform: translateY(30px) scale(.9); opacity: 0; } }
.duo-stagebox.open .duo-inside { animation: duoin .7s .35s cubic-bezier(.2,1.5,.4,1) forwards; }
@keyframes duoin { to { opacity: 1; transform: scale(1); } }
.duo-card .duo-msg { font-family: ${HAND}; font-size: 20px; line-height: 1.25; margin: 4px 6px 10px; min-height: 1.2em; overflow-wrap: anywhere; opacity: 0; }
.duo-card.open .duo-msg { animation: duomsg .5s .9s ease-out forwards; }
@keyframes duomsg { to { opacity: 1; } }
.duo-card .duo-msg:empty { display: none; }
.duo-card .duo-hint { font-weight: 800; color: var(--soft); font-size: 14px; margin: 0 0 6px; }
.duo-card .btn { width: 100%; }
.duo-confetti { position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; }
.duo-confetti i { position: absolute; top: -16px; width: 9px; height: 14px; border-radius: 3px; animation: duofall var(--d, 2.6s) var(--w, 0s) cubic-bezier(.3,.6,.6,1) forwards; }
@keyframes duofall { to { transform: translate(var(--x, 0px), 640px) rotate(var(--r, 540deg)); } }
.duo-sec .duo-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 8px; }
.duo-sec .duo-chips span { background: var(--pinkp); border-radius: 99px; padding: 3px 10px; font-weight: 800; font-size: 14px; display: inline-flex; align-items: center; gap: 4px; }
.duo-sec .duo-chips span svg { width: 20px; height: 20px; }
`;

// ---------- stato dell'interfaccia (solo su questo telefono) ----------
const st = {
  btn: null, dot: null, chip: null, tap: null,
  tab: 'domanda', sub: null, pick: null, draft: '', msg: '',
  dl: null,               // consegna del regalo: { id, phase: 'wait' | 'walk' | 'hold', t0 }
  bornAt: 0, lastCheck: 0, overlay: null, chipKey: '', dotKey: '',
};

const sheetKind = () => { const sh = $('sheet'); return sh && !sh.hidden ? sh.dataset.kind : ''; };
const me = (ui) => ui.me && ui.me.pid;
const acornSvg = (ui) => `<svg viewBox="0 0 20 22" aria-hidden="true">${ui.A.acornMarkup}</svg>`;
function dayLong(day) {
  const [y, m, d] = String(day).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
}
function dayShort(ms) { return new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); }
const twoPlayers = (ui) => !!(ui.s && Object.keys(ui.s.players || {}).length >= 2);
const petName = (ui) => (ui.s && ui.s.pet && ui.s.pet.name) || 'il cucciolo';

function petFace(ui, expr) {
  const p = ui.s && ui.s.pet;
  if (!p) return '';
  try { return `<svg viewBox="0 0 120 120" aria-hidden="true">${ui.A.petMarkup(p.species, expr, { clean: 100, form: p.form, age: ui.petAge })}</svg>`; } catch { return ''; }
}
const ansBox = (ui, pid, text) => `<div class="duo-ans" style="--c:${ui.esc(ui.player(pid).color)}"><i>${ui.esc(ui.player(pid).name)}</i><p>${ui.esc(text)}</p></div>`;

// ---------- il foglio "Voi due" ----------
function openDuo(ui, tab) {
  if (!ui.s || !ui.me) return;
  if (tab) { st.tab = tab; st.sub = null; }
  // livelli (js/ui/levels.js): con la domanda del giorno ancora chiusa si guarda solo la serie di giorni insieme
  if ((tab || st.tab) !== 'serie' && ui.lockGate && ui.lockGate('domanda')) return;
  const tabs = [['domanda', 'Domanda'], ['regali', 'Regali'], ['serie', 'Serie']]
    .map(([k, l]) => `<button type="button" data-duo-tab="${k}" class="${k === st.tab ? 'on' : ''}">${l}</button>`).join('');
  let body = '';
  try {
    body = st.tab === 'regali' ? giftsTab(ui) : st.tab === 'serie' ? streakTab(ui) : st.sub === 'past' ? pastView(ui) : questionTab(ui);
  } catch (err) { console.error(err); body = '<p class="muted">Qualcosa non va, riprova tra poco.</p>'; }
  ui.openSheet(`<div class="tabs">${tabs}</div>${body}`, 'duo');
  bind(ui);
}
function refreshIfOpen(ui) {
  if (sheetKind() !== 'duo') return;
  const ta = $('sheetBody').querySelector('textarea');
  if (ta && document.activeElement === ta) return; // non interrompe chi sta scrivendo
  openDuo(ui);
}

// L'archivio: i ricordi e i regali scartati più vecchi non viaggiano nello stato, arrivano interi quando servono.
// Ritorna la raccolta intera se c'è già; se no la chiede e richiama "again" quando arriva (e intanto null).
function fromArchive(ui, key, again) {
  if (!ui.archiveNow) return null;
  const have = ui.archiveNow(key);
  if (have) return have;
  ui.archive(key).then(again).catch(() => {});
  return null;
}
const pastCount = (ui) => (ui.archiveCount ? ui.archiveCount('past') : ((ui.s.duo && ui.s.duo.past) || []).length);
function fullShelf(ui, tab) {
  const gifts = fromArchive(ui, 'gifts', () => { if (sheetKind() === 'duo' && st.tab === tab) openDuo(ui); });
  return shelfOf(gifts ? { duo: { gifts } } : ui.s); // intanto gli ultimi scartati, che sono nello stato
}

function questionTab(ui) {
  const s = ui.s, t = ui.now(), pid = me(ui), esc = ui.esc;
  const q = currentQuestion(s, t);
  const other = ui.partnerId();
  const n = pastCount(ui) + (visibleAnswers(s, pid, t).both ? 1 : 0);
  let html = `<h2>La domanda del giorno</h2>
    <div class="duo-q"><small>${esc(dayLong(today(s, t)))}</small><b>${esc(q.text)}</b></div>`;
  if (!other) {
    return html + '<p class="muted">Quando nel nido arriva anche l\'altra persona, ogni giorno c\'è una domanda nuova per voi due. Rispondete ciascuno dal suo telefono: le risposte si svelano solo quando ci sono entrambe.</p>';
  }
  const v = visibleAnswers(s, pid, t);
  if (v.both) {
    html += ansBox(ui, pid, v.mine) + ansBox(ui, other, v.theirs);
    html += `<div class="duo-pet ${v.same ? 'same' : ''}">${petFace(ui, v.same ? 'love' : 'happy')}<p>${esc(v.comment || '')}</p></div>`;
  } else {
    const draft = st.draft || v.mine || '';
    html += `<textarea id="duoAns" maxlength="${MAX_ANSWER}" placeholder="La tua risposta…" aria-label="La tua risposta">${esc(draft)}</textarea>
      <div class="duo-count" id="duoCount">${draft.length}/${MAX_ANSWER}</div>
      <div class="row"><button type="button" class="btn" id="duoSend">${v.mine ? 'Cambia risposta' : 'Rispondi'}</button></div>`;
    const on = ui.player(other).name;
    html += v.theirsAnswered
      ? `<div class="duo-wait sealed">${ENVELOPE}<span><b>${esc(on)}</b> ha già risposto! La sua risposta è in busta chiusa: si apre quando rispondi anche tu.</span></div>`
      : `<div class="duo-wait">${ENVELOPE}<span>${esc(on)} non ha ancora risposto. ${v.mine ? 'Appena lo fa, ' + esc(petName(ui)) + ' legge le vostre risposte.' : ''}</span></div>`;
  }
  html += `<div class="row"><button type="button" class="btn alt" data-duo-sub="past">I vostri ricordi${n ? ` (${n})` : ''}</button></div>`;
  return html;
}

function pastView(ui) {
  const s = ui.s, t = ui.now(), pid = me(ui), esc = ui.esc;
  const d = s.duo || { past: [] };
  const past = fromArchive(ui, 'past', () => { if (sheetKind() === 'duo' && st.sub === 'past') openDuo(ui); });
  if (!past) return `<h2>I vostri ricordi</h2><p class="muted">Un attimo, ${esc(petName(ui))} sfoglia i vostri ricordi…</p>
    <div class="row"><button type="button" class="btn alt" data-duo-sub="">Torna alla domanda di oggi</button></div>`;
  const list = past.slice();
  const v = visibleAnswers(s, pid, t);
  if (v.both && d.q) list.push({ day: d.q.day, text: d.q.text, ans: d.q.ans, same: d.q.same, comment: d.q.comment });
  const ids = Object.keys(s.players);
  const ordered = [pid, ...ids.filter(x => x !== pid)];
  const items = list.reverse().map(e => {
    const ans = ordered.filter(x => e.ans && e.ans[x]).map(x => ansBox(ui, x, e.ans[x].text)).join('');
    const miss = ordered.filter(x => !(e.ans && e.ans[x])).map(x => esc(ui.player(x).name));
    return `<div class="duo-mem"><time>${esc(dayLong(e.day))}</time>${e.same ? '<span class="duo-same">♥ risposta uguale</span>' : ''}
      <b>${esc(e.text || QUESTIONS[e.idx] || '')}</b>${ans}${miss.length ? `<p class="muted" style="margin:2px 0 0">${miss.join(' e ')}: nessuna risposta, quel giorno.</p>` : ''}</div>`;
  }).join('');
  return `<h2>I vostri ricordi</h2>
    <p class="muted">${list.length ? `${list.length} ${list.length === 1 ? 'domanda' : 'domande'}${d.sameCount ? `, ${d.sameCount} con la risposta uguale` : ''}.` : 'Qui finiscono le domande dei giorni passati, con le vostre risposte.'}</p>
    ${items}
    <div class="row"><button type="button" class="btn alt" data-duo-sub="">Torna alla domanda di oggi</button></div>`;
}

function giftsTab(ui) {
  const s = ui.s, pid = me(ui), esc = ui.esc, other = ui.partnerId();
  const ac = acornSvg(ui);
  let html = `<h2>Regalo a sorpresa</h2>`;
  if (!other) return html + '<p class="muted">Quando arriva anche l\'altra persona, potrete lasciarvi dei regalini: li consegna lui.</p>';
  const on = esc(ui.player(other).name), pn = esc(petName(ui));
  const mine = pendingFor(s, pid);
  if (mine.length) {
    html += `<div class="duo-pend"><svg viewBox="0 0 60 60" aria-hidden="true">${BOX_SMALL}</svg><span>${pn} ha ${mine.length === 1 ? 'un pacchetto' : `${mine.length} pacchetti`} per te!</span></div>
      <div class="row"><button type="button" class="btn" data-duo-unwrap="${mine[0].id}">Scartalo adesso</button></div>`;
  }
  const can = s.phase === 'pet' && s.pet;
  html += `<p class="muted">Scegli un regalino e scrivi un biglietto: lo tiene ${pn} e lo consegna a ${on} appena apre Nido. Avete <span class="price">${s.coins}${ac}</span> zampette.</p>
    <div class="duo-gifts">${GIFTS.map(g => `<button type="button" data-duo-pick="${g.id}" class="${st.pick === g.id ? 'on' : ''}" ${s.coins >= g.cost && can ? '' : 'disabled'} aria-label="${esc(g.label)}, ${g.cost} zampette">${giftSvg(g.id)}<b>${esc(g.label)}</b><small>${g.cost}${ac}</small>${RAR.badge(g.rarity, { hideCommon: true })}</button>`).join('')}</div>`;
  const sent = pendingFrom(s, pid);
  if (st.pick && GIFT[st.pick]) {
    const g = GIFT[st.pick];
    html += `<textarea id="duoMsg" maxlength="${MAX_MESSAGE}" placeholder="Un biglietto per ${on} (facoltativo)" aria-label="Biglietto" style="min-height:74px">${esc(st.msg)}</textarea>
      <div class="duo-count" id="duoMsgCount">${st.msg.length}/${MAX_MESSAGE}</div>
      <div class="row"><button type="button" class="btn" id="duoGive" ${sent.length >= MAX_PENDING || s.coins < g.cost ? 'disabled' : ''}>Affida ${esc(g.un)} a ${pn}</button></div>`;
  }
  if (!can) html += `<p class="muted">Serve il cucciolo per consegnarli.</p>`;
  if (sent.length) {
    html += `<h3>In consegna</h3>${sent.map(g => `<div class="duo-pend">${giftSvg(g.kind)}<span>${esc(GIFT[g.kind].label)}, in attesa che ${on} lo scarti</span></div>`).join('')}`;
    if (sent.length >= MAX_PENDING) html += `<p class="muted">${pn} ha le zampe piene: aspetta che ${on} li apra.</p>`;
  }
  const shelf = fullShelf(ui, 'regali');
  html += `<h3>Lo scaffale dei regali</h3>${shelfMarkup(ui, shelf) || '<p class="muted">Ancora vuoto: i regali scartati finiscono qui.</p>'}`;
  return html;
}
const BOX_SMALL = `<g transform="translate(30 50) scale(1.15)">${BOX}</g>`;

function shelfMarkup(ui, shelf, max = 60) {
  if (!shelf.length) return '';
  const esc = ui.esc;
  return `<div class="duo-shelf">${shelf.slice(0, max).map(g => `<div>${giftSvg(g.kind)}<small>${esc(GIFT[g.kind] ? GIFT[g.kind].label : '')}<br>da ${esc(ui.player(g.from).name)}, ${dayShort(g.openedAt || g.at)}</small>${g.msg ? `<em>“${esc(g.msg)}”</em>` : ''}</div>`).join('')}</div>`;
}

function streakTab(ui) {
  const s = ui.s, t = ui.now(), esc = ui.esc;
  const k = streakOf(s, t);
  let html = '<h2>Giorni insieme</h2>';
  if (!twoPlayers(ui)) return html + '<p class="muted">Un giorno conta quando vi prendete cura di lui entrambi. Prima serve l\'altra persona nel nido!</p>';
  html += `<div class="duo-big"><span class="duo-num">${FLAME(44)}${k.cur}</span><small>${k.cur === 1 ? 'giorno di fila' : 'giorni di fila'} · record ${k.best}</small></div>`;
  html += `<div class="duo-who">${Object.keys(s.players).map(id => `<span class="${k.cared[id] ? 'on' : ''}" style="--c:${esc(ui.player(id).color)}"><i></i>${esc(ui.player(id).name)} ${k.cared[id] ? '✓' : ''}</span>`).join('')}</div>`;
  html += `<p style="text-align:center">${k.counted ? 'Oggi conta già! Siete proprio una squadra.' : `Oggi conta quando vi prendete cura di ${esc(petName(ui))} entrambi: pappa, coccole, bagnetto, gioco…`}</p>`;
  html += `<h3>I traguardi</h3><div class="duo-miles">${MILESTONES.map(m => `<span class="${k.miles[m] ? 'on' : m === k.next ? 'next' : ''}">${m}</span>`).join('')}</div>`;
  if (k.next) html += `<p class="muted">Prossimo traguardo: ${k.next} giorni (${k.next - k.cur === 1 ? 'manca un giorno' : `mancano ${k.next - k.cur} giorni`}).</p>`;
  html += '<p class="muted">Se un giorno salta, la serie ricomincia piano piano: il record resta, e lui non se la prende. I giorni dalla nonna non contano.</p>';
  return html;
}

function bind(ui) {
  const B = $('sheetBody');
  B.querySelectorAll('[data-duo-tab]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); openDuo(ui, b.dataset.duoTab); }));
  B.querySelectorAll('[data-duo-sub]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); st.sub = b.dataset.duoSub || null; openDuo(ui); }));
  B.querySelectorAll('[data-duo-pick]').forEach(b => b.addEventListener('click', () => {
    ui.sfx.pop();
    const ta = $('duoMsg'); if (ta) st.msg = ta.value;
    st.pick = st.pick === b.dataset.duoPick ? null : b.dataset.duoPick;
    openDuo(ui);
    const nta = $('duoMsg'); if (nta) nta.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }));
  B.querySelectorAll('[data-duo-unwrap]').forEach(b => b.addEventListener('click', () => { ui.closeSheet(); showUnwrap(ui, +b.dataset.duoUnwrap); }));
  const ta = $('duoAns'), send = $('duoSend');
  if (ta) ta.addEventListener('input', () => { st.draft = ta.value; const c = $('duoCount'); if (c) c.textContent = `${ta.value.length}/${MAX_ANSWER}`; });
  if (send) send.addEventListener('click', async () => {
    const text = (ta && ta.value || '').trim();
    if (!text) { ui.say('Scrivi qualcosa, anche una parola sola.'); ui.sfx.no(); return; }
    send.disabled = true;
    const r = await ui.act('duo.answer', { text });
    send.disabled = false;
    if (!r) return;
    if (!r.ok) { ui.react(r); return; }
    st.draft = '';
    if (r.both) {
      ui.react(r);
      ui.hearts(r.same ? 4 : 2);
      if (r.same) { ui.sfx.love(); for (let i = 0; i < 8; i++) setTimeout(() => ui.star(ui.view.x + ui.rand(-70, 70), ui.petBase() - ui.rand(60, 150), [PINK, SUN][i % 2]), i * 90); }
    } else { ui.sfx.ding(); ui.say(r.say); ui.setAnim('happy'); }
    openDuo(ui);
  });
  const mt = $('duoMsg'), give = $('duoGive');
  if (mt) mt.addEventListener('input', () => { st.msg = mt.value; const c = $('duoMsgCount'); if (c) c.textContent = `${mt.value.length}/${MAX_MESSAGE}`; });
  if (give) give.addEventListener('click', async () => {
    give.disabled = true;
    const r = await ui.act('duo.gift', { kind: st.pick, message: (mt && mt.value) || '' });
    if (!r) { give.disabled = false; return; }
    if (!r.ok) { ui.react(r); give.disabled = false; return; }
    ui.sfx.coin();
    ui.toast(`${ui.esc(GIFT[r.kind].label)}: ${ui.esc(petName(ui))} lo tiene al sicuro`, SUN);
    ui.react({ ...r, anim: 'happy' });
    st.pick = null; st.msg = '';
    openDuo(ui);
  });
}

// ---------- la consegna: il cucciolo porta il pacchetto ----------
function petHome(ui) { const s = ui.s; return !!(s && s.phase === 'pet' && s.pet && !s.pet.away); }
function boxSpot(ui) {
  const t = ui.now(), k = ui.petScale(t), p = ui.s.pet;
  if (p.asleep) return { x: ui.clampN(ui.view.x + (ui.view.x > 195 ? -70 : 70), 40, 350), y: ui.FLOOR + 4, k: 1, carried: false };
  const walking = Math.abs(ui.view.tx - ui.view.x) > 1;
  const bob = walking ? Math.abs(Math.sin(performance.now() / 120)) * 3 : 0;
  // accanto a lui, sul lato verso il centro della stanza (dietro al cucciolo si vedrebbe poco)
  const side = ui.view.x > 300 ? -1 : 1;
  return { x: ui.view.x + side * (44 * k + 14), y: ui.petBase() - 4 * k - bob, k: Math.max(0.8, Math.min(1.15, 0.7 + k * 0.3)), carried: true };
}
function startDelivery(ui) {
  const dl = st.dl, s = ui.s, v = ui.view;
  const from = s.duo.gifts.find(g => g.id === dl.id);
  const who = from ? ui.player(from.from).name : 'qualcuno';
  const name = ui.callName ? ui.callName(me(ui)) : ui.player(me(ui)).name;
  if (s.pet.asleep) { dl.phase = 'hold'; return; }
  const fresh = performance.now() - st.bornAt < 15000;
  if (fresh) {
    // entra dal bordo con il pacchetto in mano
    dl.phase = 'walk'; dl.t0 = performance.now();
    v.busy = true;
    v.x = v.x < 195 ? -60 : 450;
    ui.walkTo(v.x < 0 ? 150 : 240, 110, () => {
      if (st.dl !== dl) return;
      v.busy = false; dl.phase = 'hold';
      ui.say(`Psst, ${name}! Questo è da parte di ${who}: toccalo!`, 3600);
      ui.setAnim('happy', 1500);
      ui.sfx.ding();
    });
  } else {
    dl.phase = 'hold';
    const b = boxSpot(ui);
    for (let i = 0; i < 5; i++) setTimeout(() => ui.sparkle(b.x + ui.rand(-18, 18), b.y - ui.rand(5, 35), SUN), i * 110);
    ui.say(`Oh! ${who} mi ha lasciato un pacchetto per te!`, 3200);
    ui.setAnim('happy', 1400);
    ui.sfx.ding();
  }
}
function updateDelivery(ui) {
  const s = ui.s, pid = me(ui);
  const pend = s && pid && s.duo ? pendingFor(s, pid).sort((a, b) => a.id - b.id) : [];
  if (!pend.length || !petHome(ui)) {
    if (st.dl && st.dl.phase === 'walk') ui.view.busy = false;
    st.dl = null;
    if (st.tap && !st.tap.hidden) st.tap.hidden = true;
    return;
  }
  if (!st.dl || !pend.some(g => g.id === st.dl.id)) st.dl = { id: pend[0].id, phase: 'wait', t0: 0 };
  const dl = st.dl, v = ui.view;
  if (dl.phase === 'wait' && performance.now() - st.bornAt > 3200 && !st.overlay && !v.busy && !v.capture && v.mode === 'idle' && !sheetKind()) startDelivery(ui);
  if (dl.phase === 'walk' && performance.now() - dl.t0 > 9000) { v.busy = false; dl.phase = 'hold'; } // non resta mai bloccato
  // il cerchio da toccare sopra il pacchetto
  const show = dl.phase === 'hold' && !st.overlay && !v.capture;
  if (st.tap) {
    if (show) {
      const b = boxSpot(ui);
      const p = ui.screenPoint(b.x, b.y - 16 * b.k);
      st.tap.style.left = `${p.x.toFixed(0)}px`; st.tap.style.top = `${p.y.toFixed(0)}px`;
      st.tap.dataset.id = dl.id;
    }
    if (st.tap.hidden === show) st.tap.hidden = !show;
  }
}

// ---------- lo scarto ----------
function showUnwrap(ui, id) {
  const s = ui.s, g = s && s.duo && s.duo.gifts.find(x => x.id === id);
  if (!g || g.opened || g.to !== me(ui) || st.overlay) return;
  const esc = ui.esc, from = ui.player(g.from), d = GIFT[g.kind] || GIFTS[0];
  const el = document.createElement('div');
  el.className = 'duo-unwrap';
  el.innerHTML = `<div class="duo-card" role="dialog" aria-label="Regalo a sorpresa">
      <h3>Un regalo per te!</h3>
      <p class="duo-from">da parte di <b style="color:${esc(from.color)}">${esc(from.name)}</b></p>
      <button type="button" class="duo-stagebox" aria-label="Scarta il regalo">
        <svg viewBox="-56 -100 112 112" aria-hidden="true">
          <g class="duo-inside"><g transform="translate(-40 -82) scale(1.33)">${GIFT_ART[g.kind] || GIFT_ART.fiore}</g></g>
          <g transform="scale(2.3)"><g class="duo-closed"><g class="duo-body"><ellipse cx="0" cy="1" rx="17" ry="3" fill="${INK}" opacity=".12"/>
            <rect x="-15" y="-24" width="30" height="24" rx="4" fill="${PINK}" ${K}/><rect x="-3.5" y="-24" width="7" height="24" fill="${SUN}"/>
            <rect x="-15" y="-24" width="30" height="24" rx="4" fill="none" ${K}/><ellipse cx="-9" cy="-17" rx="2.4" ry="4" fill="#fff" opacity=".45"/></g>
            <g class="duo-lid"><rect x="-17.5" y="-30" width="35" height="8" rx="3" fill="#ff7896" ${K}/><rect x="-3.5" y="-30" width="7" height="8" fill="${SUN}" stroke="${INK}" stroke-width="1.4"/>
            <path d="M0 -30 C-10 -40 -15 -31 -8 -30 Z M0 -30 C10 -40 15 -31 8 -30 Z" fill="${SUN}" ${K}/><circle cx="0" cy="-30" r="2.6" fill="#e0a12a" ${K}/></g></g></g>
        </svg>
      </button>
      <p class="duo-hint">Tocca il pacchetto per scartarlo</p>
      <p class="duo-msg">${g.msg ? `“${esc(g.msg)}”` : ''}</p>
      <button type="button" class="btn" data-k="ok" hidden>Che bello!</button>
      <button type="button" class="btn alt" data-k="later" style="margin-top:6px">Dopo</button>
    </div>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const card = el.querySelector('.duo-card'), boxBtn = el.querySelector('.duo-stagebox');
  const close = () => { el.remove(); if (st.overlay === el) st.overlay = null; };
  let opening = false;
  boxBtn.addEventListener('click', async () => {
    if (opening) return;
    opening = true;
    ui.sfx.pop();
    const r = await ui.act('duo.open', { id });
    if (!r || !r.ok) { opening = false; if (r) { ui.say(r.say); ui.sfx.no(); } if (r && r.say === 'Già scartato.') close(); return; }
    boxBtn.classList.add('open'); card.classList.add('open');
    el.querySelector('.duo-hint').textContent = `${d.label}!`;
    el.querySelector('[data-k="later"]').hidden = true;
    el.querySelector('[data-k="ok"]').hidden = false;
    setTimeout(() => ui.sfx.love(), 380);
    if (st.dl && st.dl.id === id) st.dl = null;
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) { if (e.target === el && !opening) close(); return; }
    close();
    if (b.dataset.k === 'ok') {
      ui.hearts(3, from.color);
      ui.setAnim('love', 1600);
      ui.say(`Ti piace? L'ha scelto ${from.name} apposta per te!`, 3000);
    }
  });
  $('stage').appendChild(el);
  st.overlay = el;
}

// ---------- coriandoli dei traguardi ----------
function confetti(ui) {
  const stage = $('stage');
  if (!stage) return;
  const el = document.createElement('div');
  el.className = 'duo-confetti';
  const cols = [PINK, SUN, '#3d7bff', '#2fa36b', '#8a5cf6', '#ff5a7a', '#fff'];
  el.innerHTML = Array.from({ length: 56 }, (_, i) => `<i style="left:${ui.rand(0, 100).toFixed(1)}%;background:${cols[i % cols.length]};--d:${ui.rand(2, 3.4).toFixed(2)}s;--w:${ui.rand(0, 0.8).toFixed(2)}s;--x:${ui.rand(-60, 60).toFixed(0)}px;--r:${ui.rand(240, 900).toFixed(0)}deg;${i % 3 === 0 ? 'border-radius:50%;width:10px;height:10px;' : ''}"></i>`).join('');
  stage.appendChild(el);
  setTimeout(() => el.remove(), 4600);
}
function checkParty(ui) {
  const s = ui.s, pty = s && s.duo && s.duo.streak && s.duo.streak.party;
  if (!pty || ui.now() - pty.at > 48 * ui.S.HOUR) return;
  const key = 'nido.duo.party';
  if (ui.store.get(key) === pty.at) return;
  if (performance.now() - st.bornAt < 4500 || st.overlay || ui.view.capture) return; // dopo il saluto
  ui.store.set(key, pty.at);
  confetti(ui);
  ui.sfx.hatch();
  if (petHome(ui) && !s.pet.asleep) {
    ui.say(`${pty.m} giorni di fila insieme! Vi voglio bene!`, 3800);
    ui.setAnim('love', 2200);
    ui.hearts(4);
  }
  ui.toast(`${FLAME(16)} <b>${pty.m} giorni di fila</b>: +${pty.coins || 0} zampette`, SUN);
}

// ---------- pulsante, puntino e fiammella ----------
function updateChrome(ui) {
  const s = ui.s, pid = me(ui), t = ui.now();
  const show = !!(s && pid && s.phase === 'pet' && s.pet && !ui.view.capture);
  if (st.btn && st.btn.hidden === show) st.btn.hidden = !show;
  if (!s || !pid) return;
  const dot = twoPlayers(ui) && (!visibleAnswers(s, pid, t).mine || pendingFor(s, pid).length > 0);
  const dk = String(dot);
  if (st.dot && dk !== st.dotKey) { st.dotKey = dk; st.dot.hidden = !dot; st.btn.setAttribute('aria-label', dot ? 'Voi due: c\'è qualcosa per te' : 'Voi due'); }
  if (st.chip) {
    const k = streakOf(s, t);
    const key = `${k.cur}:${k.counted}:${s.phase}`;
    if (key !== st.chipKey) {
      st.chipKey = key;
      st.chip.hidden = !(k.cur >= 2 && s.phase === 'pet');
      st.chip.classList.toggle('today', k.counted);
      st.chip.innerHTML = `${FLAME(16)}${k.cur}`;
      st.chip.setAttribute('aria-label', `${k.cur} giorni di fila insieme${k.counted ? ', oggi conta già' : ''}`);
    }
  }
}

export default {
  id: 'duo',
  games: [],
  install(ui) {
    st.bornAt = performance.now();
    const style = document.createElement('style');
    style.id = 'duo-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    const stage = $('stage');
    if (stage) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'duo-btn';
      btn.hidden = true;
      btn.setAttribute('aria-label', 'Voi due');
      btn.innerHTML = `${BTN_ICON}<span class="duo-dot" hidden></span>`;
      btn.addEventListener('click', () => { ui.sfx.tap(); const pend = ui.s && pendingFor(ui.s, me(ui)); openDuo(ui, pend && pend.length && visibleAnswers(ui.s, me(ui), ui.now()).mine ? 'regali' : 'domanda'); });
      stage.appendChild(btn);
      st.btn = btn; st.dot = btn.querySelector('.duo-dot');
      const tap = document.createElement('button');
      tap.type = 'button';
      tap.className = 'duo-tap';
      tap.hidden = true;
      tap.setAttribute('aria-label', 'Apri il regalo a sorpresa');
      tap.addEventListener('click', () => { const id = +tap.dataset.id; if (id) { tap.hidden = true; showUnwrap(ui, id); } });
      stage.appendChild(tap);
      st.tap = tap;
    }
    const side = document.querySelector('#hud .side');
    if (side) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'duo-chip';
      chip.hidden = true;
      chip.addEventListener('click', () => { ui.sfx.tap(); openDuo(ui, 'serie'); });
      side.classList.add('duo-side');
      side.appendChild(chip);
      st.chip = chip;
    }
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-duo-open]');
      if (!b) return;
      ui.sfx.tap();
      const w = b.dataset.duoOpen;
      openDuo(ui, w === 'past' ? 'domanda' : w);
      if (w === 'past') { st.sub = 'past'; openDuo(ui); }
    });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (r.ok && !mine) {
      if (ev.type === 'duo.answer' && r.both) {
        ui.toast('Ci sono entrambe le risposte: aprite la domanda del giorno!', PINK);
        if (petHome(ui) && !ui.s.pet.asleep) { ui.say(r.say, 3200); ui.setAnim(r.anim || 'happy'); ui.hearts(r.same ? 3 : 1); }
        ui.sfx.ding();
      } else if (ev.type === 'duo.answer' && !r.changed) {
        ui.toastBy(ev.by, 'ha risposto alla domanda del giorno: tocca a te!');
        ui.sfx.ding();
      } else if (ev.type === 'duo.open' && r.from === me(ui)) {
        const d = GIFT[r.kind];
        ui.toastBy(ev.by, `ha scartato il tuo regalo${d ? `: ${d.un}` : ''}!`);
        if (petHome(ui)) { ui.hearts(3, ui.player(ev.by).color); ui.setAnim('love', 1400); }
        ui.sfx.love();
      }
    }
    refreshIfOpen(ui);
  },
  drawItems(ui) {
    const dl = st.dl;
    if (!dl || dl.phase === 'wait' || !petHome(ui) || st.overlay) return '';
    const b = boxSpot(ui);
    return `<g transform="translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) scale(${b.k.toFixed(2)})${b.carried ? ' rotate(-4)' : ''}">${BOX}</g>`;
  },
  frame(ui) {
    if (!ui.s || !ui.me) return;
    updateDelivery(ui);
    const r = performance.now();
    if (r - st.lastCheck < 400) return;
    st.lastCheck = r;
    updateChrome(ui);
    checkParty(ui);
  },
  diary(ui) {
    const s = ui.s, t = ui.now(), esc = ui.esc;
    if (!s || !twoPlayers(ui)) return '';
    const k = streakOf(s, t), d = s.duo || {};
    const shelf = shelfOf(s);
    const v = visibleAnswers(s, me(ui), t);
    let html = `<div class="duo-sec"><h3>Voi due</h3><div class="duo-chips"><span>${FLAME(18)} ${k.cur} ${k.cur === 1 ? 'giorno' : 'giorni'} di fila</span><span>Record ${k.best}</span>${d.answered ? `<span>${d.answered} ${d.answered === 1 ? 'domanda' : 'domande'}${d.sameCount ? `, ${d.sameCount} ${d.sameCount === 1 ? 'uguale' : 'uguali'}` : ''}</span>` : ''}</div>`;
    const lk = ui.lockOf && ui.lockOf('domanda'); // livelli: la domanda del giorno e i regali a sorpresa arrivano dopo
    if (lk) return `${html}<p class="muted">I giorni di fila contano quando vi prendete cura di lui tutti e due. ${esc(lk.say)}</p></div>`;
    html += `<p class="muted">${v.both ? 'La domanda di oggi è fatta: leggete cosa ne pensa lui.' : v.mine ? 'Hai risposto alla domanda di oggi: manca l\'altra risposta.' : 'C\'è una domanda del giorno che aspetta la tua risposta.'}</p>`;
    if (shelf.length) html += `<p style="margin:8px 0 0"><b>Lo scaffale dei regali</b></p>${shelfMarkup(ui, shelf, 8)}`;
    html += `<div class="row"><button type="button" class="btn alt" data-duo-open="domanda">Domanda del giorno</button><button type="button" class="btn alt" data-duo-open="past">I vostri ricordi</button></div></div>`;
    return html;
  },
};
