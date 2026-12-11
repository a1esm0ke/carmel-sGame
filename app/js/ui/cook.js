// Modulo "cook": interfaccia di "Cuciniamo insieme".
// Dal foglio Cibo si aprono i fornelli: si scelgono 2 o 3 ingredienti, si cucina, si scopre il piatto
// e il cucciolo lo mangia nella sua ciotola. Il Ricettario mostra le ricette trovate e gli indizi delle altre.
import { RECIPES, PASTICCIO, RULES, match, check, book, discovered, recipeById, rarityOf, BASICS, canBake, STAR_WORDS } from '../features/cook.js';
import { play, planFor, BASIC_PLANS } from './chef.js';
import * as RAR from '../rarity.js';

const INK = '#2b1838';
const PLATE = '<ellipse cx="20" cy="31" rx="17" ry="5.5" fill="#fff" stroke="#e6dcee" stroke-width="2"/><ellipse cx="20" cy="30.5" rx="10" ry="2.6" fill="#f4eef8"/>';
const BOWL = (soup) => `<path d="M5 20 h30 q0 15 -15 15 q-15 0 -15 -15z" fill="#fff"/><path d="M8 27 q12 6 24 0" stroke="#efe6f4" stroke-width="2" fill="none"/><ellipse cx="20" cy="20" rx="15" ry="4" fill="${soup}"/>`;
const STEAM = '<g stroke="#c7b9cf" stroke-width="2" fill="none" stroke-linecap="round"><path d="M15 12 q-3 -3 0 -7"/><path d="M24 12 q-3 -3 0 -7"/></g>';
const GLASS = (fill, top = '#fff') => `<path d="M11 10 h18 l-2.4 23 a3 3 0 0 1 -3 2.8 h-7.2 a3 3 0 0 1 -3 -2.8z" fill="${fill}"/><path d="M11 10 h18 l-.5 4 h-17z" fill="${top}"/><path d="M14 16 l1.4 15" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>`;
const STRAW = (c = '#3d7bff') => `<path d="M24 12 l4 -10 h4" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const BERRY = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 7 C-5 4 -5 -1 -2.5 -2 q2.5 -1 2.5 1 q0 -2 2.5 -1 C5 -1 5 4 0 7Z" fill="#ff3d5a"/><path d="M-3 -2.4 l3 1.2 3 -1.2 -1.5 -1.6 -1.5 1.2 -1.5 -1.2z" fill="#5fb84a"/><circle cx="-1.2" cy="1.5" r=".6" fill="#ffe08a"/><circle cx="1.5" cy="3" r=".6" fill="#ffe08a"/></g>`;
const APPLE_SLICE = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-5 0 a5 5 0 0 0 10 0z" fill="#fff6dc"/><path d="M-5 0 a5 5 0 0 0 10 0" stroke="#ff5a5a" stroke-width="1.6" fill="none"/><circle cx="-1" cy="1.6" r=".6" fill="#6b3f22"/><circle cx="1.2" cy="1.6" r=".6" fill="#6b3f22"/></g>`;
const COOKIE = (x, y, r = 6) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#e8a965"/><circle r="${r}" fill="none" stroke="#c98a4a" stroke-width="1.4"/><g fill="#6b3f22"><circle cx="${-r * 0.35}" cy="${-r * 0.3}" r="${r * 0.15}"/><circle cx="${r * 0.35}" cy="${r * 0.1}" r="${r * 0.15}"/><circle cx="${-r * 0.1}" cy="${r * 0.45}" r="${r * 0.13}"/></g></g>`;

// I disegni dei piatti, viewBox 0 0 40 40 come FOOD_ICONS.
export const DISH_ICONS = {
  frullato: `${STRAW()}${GLASS('#ff8fb0', '#fff0f4')}${BERRY(12, 8, 0.9)}`,
  inzuppati: `<path d="M7 16 h20 v12 a7 7 0 0 1 -7 7 h-6 a7 7 0 0 1 -7 -7z" fill="#8fd0ff"/><path d="M27 19 a5 5 0 0 1 0 10" stroke="#8fd0ff" stroke-width="3.2" fill="none"/><ellipse cx="17" cy="16" rx="10" ry="3" fill="#fff"/><g transform="rotate(-25 21 11)">${COOKIE(21, 11, 7)}</g><path d="M11 24 q2 3 0 6" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>`,
  macedonia: `${BOWL('#ffd9a8')}<circle cx="13" cy="19" r="3" fill="#ff5a5a"/><rect x="18" y="16.5" width="5" height="4.5" rx="1.2" fill="#fff6dc"/>${BERRY(26, 17, 0.75)}<circle cx="22" cy="21" r="2" fill="#5fb84a"/><rect x="9" y="18" width="3.5" height="3.5" rx="1" fill="#fff6dc" transform="rotate(20 10 19)"/>`,
  crumble: `${PLATE}<path d="M7 30 q0 -14 13 -14 q13 0 13 14z" fill="#e8a965"/><g fill="#c98a4a"><circle cx="12" cy="24" r="2"/><circle cx="19" cy="20" r="2.2"/><circle cx="26" cy="23" r="2"/><circle cx="16" cy="27" r="1.6"/><circle cx="24" cy="28" r="1.6"/></g><g fill="#fff2d2"><circle cx="15" cy="21" r="1.2"/><circle cx="23" cy="19" r="1"/></g>${APPLE_SLICE(20, 14, 0)}`,
  vellutata: `${STEAM}${BOWL('#c9de62')}<ellipse cx="18" cy="20" rx="6" ry="1.6" fill="#e2ef9a"/>${APPLE_SLICE(25, 18.5, -10)}`,
  frappe: `${STRAW('#ff8fa8')}${GLASS('#cdeb8f', '#f2fbe0')}<g transform="translate(11 9)"><path d="M-5 0 a5 5 0 0 1 10 0z" fill="#ff5a5a"/><path d="M-3.6 0 a3.6 3.6 0 0 1 7.2 0z" fill="#fff6dc"/></g>`,
  crostini: `${STEAM}${BOWL('#ffae3d')}<g fill="#e8a965" stroke="#c98a4a" stroke-width="1"><rect x="11" y="17" width="4.5" height="4" rx="1"/><rect x="18" y="16" width="4.5" height="4" rx="1" transform="rotate(15 20 18)"/><rect x="25" y="18" width="4" height="3.6" rx="1"/></g>`,
  biscofragola: `${PLATE}${COOKIE(14, 24, 8)}<g transform="translate(25 22)"><circle r="8.5" fill="#e8a965"/><circle r="8.5" fill="none" stroke="#c98a4a" stroke-width="1.4"/><path d="M0 4 C-5 0 -3.6 -4.4 0 -2 C3.6 -4.4 5 0 0 4Z" fill="#ff3d5a"/></g>`,
  pappa: `${STEAM}${BOWL('#fff4d8')}<path d="M13 20 q4 -2.5 7 0 q3 2.5 7 0" stroke="#ffc23d" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="20" cy="19.5" r="1.4" fill="#e8a965"/>`,
  torta: `${PLATE}<path d="M7 20 v8 a13 4 0 0 0 26 0 v-8z" fill="#e8a965"/><ellipse cx="20" cy="20" rx="13" ry="4.4" fill="#ffd27a"/><path d="M7 24 a13 4 0 0 0 26 0" stroke="#fff4d8" stroke-width="2" fill="none"/>${APPLE_SLICE(14, 19, -20)}${APPLE_SLICE(20, 17.5, 0)}${APPLE_SLICE(26, 19, 20)}`,
  crostata: `${PLATE}<path d="M6 22 v5 a14 4.5 0 0 0 28 0 v-5z" fill="#e8a965"/><ellipse cx="20" cy="22" rx="14" ry="5" fill="#d88a4a"/><ellipse cx="20" cy="22" rx="11.5" ry="3.8" fill="#ff3d5a"/><g stroke="#f0b97a" stroke-width="1.8" stroke-linecap="round"><path d="M12 19.5 l10 6"/><path d="M18 18.4 l10 6"/><path d="M28 19.5 l-10 6"/><path d="M22 18.4 l-10 6"/></g>${BERRY(20, 14, 0.8)}`,
  arcobaleno: `${STRAW('#ffc23d')}<path d="M11 10 h18 l-2.4 23 a3 3 0 0 1 -3 2.8 h-7.2 a3 3 0 0 1 -3 -2.8z" fill="#cdeb8f"/><path d="M11.5 15 h17 l-.8 7 h-15.4z" fill="#ffc23d"/><path d="M11 10 h18 l-.5 5 h-17z" fill="#ff8fb0"/><path d="M14 16 l1.4 15" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>${BERRY(28, 8, 0.8)}`,
  minestrone: `${STEAM}${BOWL('#ff9a4a')}<circle cx="12" cy="19.5" r="1.6" fill="#5fb84a"/><circle cx="17" cy="21" r="1.4" fill="#ff5a5a"/><circle cx="27" cy="20.5" r="1.4" fill="#5fb84a"/><rect x="20" y="17" width="4" height="3.6" rx="1" fill="#e8a965" stroke="#c98a4a" stroke-width="1"/><rect x="25" y="18" width="3.4" height="2.4" rx=".8" fill="#fff6dc"/>`,
  merenda: `${PLATE}${COOKIE(12, 26, 6)}<g transform="translate(22 24) scale(.62)"><circle cx="0" cy="0" r="11" fill="#ff5a5a"/><path d="M6 -5 a7 7 0 0 1 -5 -3" stroke="#fff" stroke-width="2.4" fill="none" opacity=".6" stroke-linecap="round"/><path d="M0 -10 v-4" stroke="#8a5a3c" stroke-width="2.6" stroke-linecap="round"/><path d="M1 -12 q7 -5 10 0 q-5 3 -10 0z" fill="#5fb84a"/></g>${BERRY(30, 26, 0.9)}`,
  mou: `${PLATE}${[[12, 26, '#e8a965', -20], [21, 22, '#c98a4a', 10], [29, 27, '#f0c48e', 30], [18, 30, '#d9a05a', -5]].map(([x, y, c, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-9 -3 l4 3 -4 3z M9 -3 l-4 3 4 3z" fill="#ffc23d"/><rect x="-5" y="-4" width="10" height="8" rx="2" fill="${c}"/><path d="M-3 -2 h4" stroke="#fff" stroke-width="1.4" opacity=".6"/></g>`).join('')}`,
  pasticcio: `${PLATE}<path d="M8 29 q-2 -7 4 -9 q-1 -6 6 -7 q4 -5 9 -1 q6 0 5 6 q4 3 1 9 q-12 4 -25 2z" fill="#a8845c"/><path d="M14 22 q4 3 8 -1 q3 -3 6 1" stroke="#ff8fa8" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="14" cy="18" r="3" fill="#fff"/><circle cx="14.6" cy="18.4" r="1.4" fill="${INK}"/><circle cx="23" cy="16" r="2.4" fill="#fff"/><circle cx="22.4" cy="16.6" r="1.1" fill="${INK}"/><path d="M15 26 q4 2.6 8 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="30" cy="11" r="1.4" fill="#5fb84a"/><path d="M33 6 q2 -2 3 0" stroke="#c7b9cf" stroke-width="1.4" fill="none"/>`,
  ignoto: `${PLATE}<path d="M7 29 q0 -15 13 -15 q13 0 13 15z" fill="#efe6f4"/><path d="M20 12 v-3" stroke="#d9cbe2" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="8" r="2" fill="#d9cbe2"/><text x="20" y="27" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="11" fill="#b9a6c6">?</text>`,
};
const icon = (id, A) => `<svg viewBox="0 0 40 40" aria-hidden="true">${DISH_ICONS[id] || (A && A.FOOD_ICONS[id]) || ''}</svg>`;

const CSS = `
.ck-open { width: 100%; margin-top: 4px; }
.ck-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 10px; }
.ck-row svg { width: 44px; height: 44px; flex: none; }
.ck-pot { display: block; width: 100%; max-width: 300px; height: auto; margin: 0 auto 4px; }
.ck-pot .ck-ing { transition: transform .3s; }
.ck-boil .ck-bub { animation: ckBub .9s ease-in infinite; }
.ck-boil .ck-bub:nth-of-type(2n) { animation-delay: .3s; }
.ck-boil .ck-bub:nth-of-type(3n) { animation-delay: .55s; }
.ck-boil .ck-steam path { animation: ckSteam 1.4s ease-out infinite; }
.ck-boil .ck-steam path:nth-child(2) { animation-delay: .45s; }
.ck-boil .ck-steam path:nth-child(3) { animation-delay: .9s; }
.ck-steam path { opacity: 0; }
.ck-boil .ck-float { animation: ckFloat .5s ease-in-out infinite alternate; }
.ck-boil .ck-lid { animation: ckLid .25s ease-in-out infinite alternate; }
.ck-boil .ck-flame { animation: ckFlame .3s ease-in-out infinite alternate; transform-origin: 80px 112px; }
@keyframes ckBub { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-12px); opacity: 0; } }
@keyframes ckSteam { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(-26px); opacity: 0; } }
@keyframes ckFloat { from { transform: translateY(1px) rotate(-4deg); } to { transform: translateY(-3px) rotate(4deg); } }
@keyframes ckLid { from { transform: translateY(0) rotate(-1.5deg); } to { transform: translateY(-4px) rotate(1.5deg); } }
@keyframes ckFlame { from { transform: scaleY(.85); } to { transform: scaleY(1.12); } }
.ck-pick button[aria-pressed="true"] { background: var(--pinkp); border-color: var(--pink); box-shadow: 0 0 0 2px var(--pink) inset; }
.ck-msg { text-align: center; font-weight: 800; min-height: 1.4em; margin: 6px 0 8px; }
.ck-go { display: flex; gap: 8px; margin-top: 12px; }
.ck-go .btn { flex: 1; }
.ck-card { text-align: center; padding: 6px 0 2px; animation: ckPop .45s cubic-bezier(.2,1.6,.4,1); }
.ck-card > svg { width: 132px; height: 132px; filter: drop-shadow(0 6px 0 rgba(43,24,56,.08)); }
.ck-card h3 { font-family: Fredoka, sans-serif; font-size: 26px; margin: 4px 0 2px; }
.ck-new { display: inline-block; background: #ffc23d; color: #2b1838; font-weight: 800; font-size: 13px; border-radius: 99px; padding: 3px 12px; margin: 2px 3px; }
.ck-new.fav { background: #ff8fa8; }
.ck-new.two { background: #2b1838; color: #fff; }
.ck-combo { display: flex; justify-content: center; align-items: center; gap: 4px; font-weight: 800; color: #9a8aa6; }
.ck-combo svg { width: 30px; height: 30px; }
@keyframes ckPop { from { transform: scale(.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.ck-book { display: grid; gap: 8px; }
.ck-rec { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 10px; align-items: center; border: 1px solid var(--line); background: var(--card); border-radius: 18px; padding: 8px 10px; }
.ck-rec > svg { width: 52px; height: 52px; }
.ck-rec b { display: block; font-size: 16px; }
.ck-rec small { display: block; color: #8a7896; font-weight: 700; }
.ck-rec .ck-combo { justify-content: flex-start; }
.ck-rec .ck-combo svg { width: 22px; height: 22px; }
.ck-rec.unk { opacity: .78; border-style: dashed; }
.ck-rec.unk b { letter-spacing: 3px; }
.ck-rec em { font-style: normal; color: #e23d78; font-weight: 800; }
`;

const st = {
  sel: [], tab: 'fornelli', phase: 'pick', msg: '', last: null, pending: null, bowl: null,
};

// ---------- la pentola ----------
function potMarkup(ui, sel, boiling) {
  const A = ui.A;
  const slots = [[60, 52], [80, 46], [100, 52]];
  const pos = sel.length === 2 ? [[68, 50], [92, 50]] : slots;
  const ings = sel.map((id, i) => `<g class="ck-ing" transform="translate(${pos[i][0] - 14} ${pos[i][1] - 18}) scale(.7)"><g class="ck-float" style="animation-delay:${i * 0.15}s;transform-box:fill-box;transform-origin:center">${A.FOOD_ICONS[id]}</g></g>`).join('');
  const soup = sel.length ? '#ffd0a0' : '#dfe8f7';
  return `<svg class="ck-pot${boiling ? ' ck-boil' : ''}" viewBox="0 0 160 124" aria-hidden="true">
    <ellipse cx="80" cy="118" rx="58" ry="5" fill="#000" opacity=".1"/>
    <g class="ck-flame"><path d="M62 116 q4 -12 8 -4 q3 -10 10 -14 q7 4 10 14 q4 -8 8 4z" fill="#ffc23d"/><path d="M70 116 q3 -7 6 -2 q2 -6 4 -8 q3 3 4 8 q3 -4 6 2z" fill="#ff7a5c"/></g>
    <rect x="44" y="104" width="72" height="6" rx="3" fill="#6b5674"/>
    <g class="ck-steam" stroke="#c7b9cf" stroke-width="4" fill="none" stroke-linecap="round"><path d="M60 30 q-6 -8 0 -16"/><path d="M80 26 q-6 -8 0 -16"/><path d="M100 30 q-6 -8 0 -16"/></g>
    <path d="M30 50 h-8 a5 5 0 0 0 0 10 h8" stroke="#5b6bd0" stroke-width="6" fill="none"/>
    <path d="M130 50 h8 a5 5 0 0 1 0 10 h-8" stroke="#5b6bd0" stroke-width="6" fill="none"/>
    <path d="M30 44 h100 v42 a18 18 0 0 1 -18 18 h-64 a18 18 0 0 1 -18 -18z" fill="#7b8cf0"/>
    <path d="M38 54 v28 a10 10 0 0 0 8 10" stroke="#fff" stroke-width="5" opacity=".35" fill="none" stroke-linecap="round"/>
    <ellipse cx="80" cy="44" rx="50" ry="10" fill="#5b6bd0"/>
    <ellipse cx="80" cy="45" rx="44" ry="7.5" fill="${soup}"/>
    ${boiling ? `<g fill="#fff" opacity=".85"><circle class="ck-bub" cx="58" cy="44" r="3"/><circle class="ck-bub" cx="76" cy="46" r="2.4"/><circle class="ck-bub" cx="96" cy="44" r="3.2"/><circle class="ck-bub" cx="108" cy="46" r="2"/><circle class="ck-bub" cx="66" cy="47" r="2"/></g>` : ''}
    ${ings}
    ${sel.length ? '' : `<text x="80" y="76" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="12" fill="#fff">Metti qui</text>`}
    <circle cx="62" cy="74" r="3" fill="${'#2b1838'}"/><circle cx="98" cy="74" r="3" fill="#2b1838"/><path d="M72 80 q8 6 16 0" stroke="#2b1838" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="54" cy="81" r="4" fill="#ff8fa8" opacity=".6"/><circle cx="106" cy="81" r="4" fill="#ff8fa8" opacity=".6"/>
  </svg>`;
}

// ---------- suoni ----------
function sizzle(ui, secs = 1.6) {
  for (let i = 0; i < secs * 14; i++) ui.beep(1800 + ui.rand(0, 2600), 0.03, 'sawtooth', 0.006, i / 14 + ui.rand(0, 0.05));
  for (let i = 0; i < 5; i++) ui.beep(240 + i * 30, 0.12, 'sine', 0.03, i * 0.3 + 0.1); // blub blub
}
function tada(ui, big) {
  const notes = big ? [523, 659, 784, 1046, 1318] : [659, 784, 1046];
  notes.forEach((f, i) => ui.beep(f, 0.14, 'triangle', 0.05, i * 0.09));
}

// ---------- il foglio ----------
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const comboMarkup = (ui, ings, sep = '+') => `<span class="ck-combo">${ings.map(x => icon(x, ui.A)).join(`<span>${sep}</span>`)}</span>`;

function fornelli(ui) {
  const s = ui.s, p = s.pet;
  if (st.phase === 'reveal' && st.last) return revealCard(ui, st.last);
  const tiles = [...Object.values(ui.S.FOODS), ...Object.values(ui.S.INGREDIENTS)].map(f => {
    const n = (s.pantry[f.id] || 0);
    const on = st.sel.includes(f.id);
    const dis = st.phase !== 'pick' || (!on && (n <= 0 || st.sel.length >= 3));
    return `<button type="button" data-ck-ing="${f.id}" aria-pressed="${on}" ${dis ? 'disabled' : ''}><b class="n">${n - (on ? 1 : 0)}</b><svg viewBox="0 0 40 40" aria-hidden="true">${ui.A.FOOD_ICONS[f.id]}</svg>${f.label}</button>`;
  }).join('');
  let msg = st.msg;
  if (!msg && st.phase === 'pick') {
    if (st.sel.length < 2) msg = st.sel.length ? 'Ancora uno o due ingredienti…' : 'Scegli due o tre ingredienti diversi.';
    else {
      const d = match(st.sel, s), known = book(s)[d.id];
      msg = d !== PASTICCIO && known ? `Sai già cosa viene: ${d.label.toLowerCase()}.` : 'Chissà cosa viene fuori…';
    }
  }
  if (st.phase === 'cooking') msg = 'Sfrigola, borbotta… quasi pronto!';
  const ready = st.phase === 'pick' && st.sel.length >= 2;
  const basics = Object.values(BASICS).map(b => {
    const need = Object.entries(b.ing).map(([x, n]) => `${n > 1 ? n + ' ' : ''}${ui.S.goodOf(x).label.toLowerCase()} (${s.pantry[x] || 0})`).join(', ');
    const bad = canBake(s, b.id);
    return `<div class="ck-rec">${icon(b.out, ui.A)}<div><b>${ui.esc(b.label)}</b><small>${ui.esc(need)} → ${b.n} porzioni in dispensa</small>
      <button type="button" class="btn" style="margin-top:6px;min-height:38px" data-ck-bake="${b.id}" ${bad || st.phase !== 'pick' ? 'disabled' : ''}>Prepara</button></div></div>`;
  }).join('');
  const bakeMsg = st.bakeMsg ? `<p class="sh-ok">${ui.esc(st.bakeMsg)}</p>` : '';
  return `<h3 style="margin-top:0">Ricette base</h3>${bakeMsg}<div class="ck-book">${basics}</div>
    <h3>Piatti speciali</h3>
    ${potMarkup(ui, st.sel, st.phase === 'cooking')}
    <p class="ck-msg" aria-live="polite">${ui.esc(msg)}</p>
    <div class="foods ck-pick">${tiles}</div>
    <div class="ck-go">
      <button type="button" class="btn alt" data-ck-clear ${st.sel.length && st.phase === 'pick' ? '' : 'disabled'}>Svuota</button>
      <button type="button" class="btn" data-ck-go ${ready ? '' : 'disabled'}>Cucina!</button>
    </div>
    <p class="muted" style="margin-top:10px">Un ingrediente per tipo, dalla dispensa di tutti e due: anche quelli crudi. ${p ? ui.esc(p.name) : 'Il cucciolo'} lo mangia appena è pronto.</p>`;
}

function revealCard(ui, r) {
  const d = recipeById(r.dish) || PASTICCIO, name = ui.s.pet ? ui.s.pet.name : 'lui';
  const badges = [
    r.newly ? '<span class="ck-new">Nuova ricetta!</span>' : '',
    r.fav ? `<span class="ck-new fav">♥ Il piatto preferito di ${ui.esc(name)}</span>` : '',
    r.together ? '<span class="ck-new two">Cucinato a quattro mani!</span>' : '',
  ].join('');
  return `<div class="ck-card">
      ${icon(d.id)}
      <h3>${ui.esc(d.label)}</h3>
      ${comboMarkup(ui, r.ingredients || d.ing || [])}
      ${r.stars != null ? `<p style="font-size:22px;margin:4px 0;color:#ffc23d">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</p><b>${ui.esc(STAR_WORDS[r.stars])}</b>` : ''}
      <div style="margin:8px 0">${badges}</div>
      <p>${ui.esc(r.say || '')}</p>
    </div>
    <div class="ck-go"><button type="button" class="btn" data-ck-serve>Servilo a ${ui.esc(name)}</button></div>`;
}

function ricettario(ui) {
  const s = ui.s, b = book(s), p = s.pet;
  const rows = RECIPES.map(r => {
    const e = b[r.id];
    if (!e) return `<div class="ck-rec unk">${icon('ignoto')}<div><b>???</b> ${RAR.badge(rarityOf(r.id))}<small>${r.ing.length} ingredienti. ${ui.esc(r.hint)}</small></div></div>`;
    const who = e.by && s.players[e.by] ? s.players[e.by].name : null;
    const fav = p && r.fav.includes(p.species);
    return `<div class="ck-rec">${icon(r.id)}<div><b>${ui.esc(r.label)} ${fav ? '<em>♥</em>' : ''}</b> ${RAR.badge(rarityOf(r.id))}${comboMarkup(ui, r.ing)}<small>${fav ? 'Il suo piatto preferito. ' : ''}Cucinato ${e.times === 1 ? 'una volta' : `${e.times} volte`}${who ? `, scoperto da ${ui.esc(who)}` : ''}.</small></div></div>`;
  }).join('');
  const mou = b.mou ? `<div class="ck-rec">${icon('mou')}<div><b>Caramelle mou</b> ${RAR.badge(rarityOf('mou'))}${comboMarkup(ui, ['zucchero', 'burro', 'latte'])}<small>La ricetta segreta. Cucinata ${b.mou.times === 1 ? 'una volta' : `${b.mou.times} volte`}.</small></div></div>` : '';
  const past = b.pasticcio ? `<div class="ck-rec">${icon('pasticcio')}<div><b>Pasticcio</b><small>Quando la ricetta non esiste. Fatto ${b.pasticcio.times === 1 ? 'una volta' : `${b.pasticcio.times} volte`}: lo mangia ridendo.</small></div></div>` : '';
  return `<p class="muted">Avete scoperto <b>${discovered(s)}</b> ricette su ${RECIPES.length}. Cucinate a poca distanza l'uno dall'altra (entro ${RULES.togetherWindow / 60e3} minuti) per il bonus a quattro mani.</p>
    <div class="ck-book">${rows}${mou}${past}</div>`;
}

function openCook(ui) {
  const s = ui.s;
  if (!s || !s.pet) return;
  if (ui.lockGate && ui.lockGate('cucina')) return; // livelli (js/ui/levels.js): ancora chiusa, si vede il lucchetto
  const tabs = [['fornelli', 'Fornelli'], ['ricettario', 'Ricettario']].map(([k, l]) => `<button type="button" data-ck-tab="${k}" class="${st.tab === k ? 'on' : ''}">${l}</button>`).join('');
  const body = st.tab === 'ricettario' ? ricettario(ui) : fornelli(ui);
  ui.openSheet(`<div class="tabs">${tabs}<button type="button" data-ck-back>Dispensa</button></div>
    <h2>${st.tab === 'ricettario' ? 'Il ricettario' : 'Cuciniamo insieme'}</h2>${body}`, 'cook');
  bind(ui, document.getElementById('sheetBody'));
}

function bind(ui, el) {
  el.querySelectorAll('[data-ck-tab]').forEach(b => b.addEventListener('click', () => {
    st.tab = b.dataset.ckTab;
    if (st.phase === 'reveal') { st.phase = 'pick'; }
    ui.sfx.tap(); openCook(ui);
  }));
  const back = el.querySelector('[data-ck-back]');
  if (back) back.addEventListener('click', () => { if (st.phase !== 'cooking') ui.openFood(); });
  el.querySelectorAll('[data-ck-ing]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.ckIng, i = st.sel.indexOf(id);
    if (i >= 0) st.sel.splice(i, 1);
    else if (st.sel.length < 3) st.sel.push(id);
    st.msg = '';
    ui.sfx.pop(); openCook(ui);
  }));
  const clear = el.querySelector('[data-ck-clear]');
  if (clear) clear.addEventListener('click', () => { st.sel = []; st.msg = ''; openCook(ui); });
  el.querySelectorAll('[data-ck-bake]').forEach(b => b.addEventListener('click', () => bakeNow(ui, b.dataset.ckBake)));
  const go = el.querySelector('[data-ck-go]');
  if (go) go.addEventListener('click', () => cookNow(ui));
  const serve = el.querySelector('[data-ck-serve]');
  if (serve) serve.addEventListener('click', () => { st.phase = 'pick'; ui.closeSheet(); serveNow(ui); });
}

async function cookNow(ui) {
  if (st.phase !== 'pick') return;
  const s = ui.s, ings = [...st.sel];
  const bad = check(s, ings);
  if (bad) { st.msg = bad.say; ui.sfx.no(); openCook(ui); return; }
  if (ui.view.busy) { st.msg = 'Un attimo, sta già facendo qualcosa.'; openCook(ui); return; }
  st.phase = 'cooking'; st.msg = '';
  const game = await play(ui, { title: 'Ai fornelli', steps: planFor(ings) });
  if (!game) { st.phase = 'pick'; openCook(ui); return; }
  openCook(ui);
  sizzle(ui, 0.8);
  const [r] = await Promise.all([ui.act('cook.make', { ingredients: ings, score: game.score }), wait(900)]);
  if (!r || !r.ok) {
    st.phase = 'pick';
    st.msg = r ? r.say : '';
    if (r) ui.sfx.no();
    if (document.getElementById('sheet').dataset.kind === 'cook') openCook(ui);
    return;
  }
  st.sel = [];
  st.last = r;
  st.pending = r;
  st.phase = 'reveal';
  tada(ui, r.newly || r.fav);
  if (document.getElementById('sheet').dataset.kind === 'cook') openCook(ui);
}

async function bakeNow(ui, id) {
  if (st.phase !== 'pick') return;
  const bad = canBake(ui.s, id);
  if (bad) { st.msg = bad.say; ui.sfx.no(); openCook(ui); return; }
  st.phase = 'cooking'; st.bakeMsg = '';
  const game = await play(ui, BASIC_PLANS[id]);
  st.phase = 'pick';
  if (!game) { openCook(ui); return; }
  const r = await ui.act('cook.bake', { recipe: id, score: game.score });
  if (r && r.ok) {
    st.bakeMsg = `${'★'.repeat(r.stars || 0)}${'☆'.repeat(3 - (r.stars || 0))} ${r.say}`;
    tada(ui, r.stars === 3);
    if (r.stars === 3) ui.hearts(2);
  } else if (r) { st.msg = r.say; ui.sfx.no(); }
  openCook(ui);
}

// ---------- il cucciolo mangia ----------
function serveNow(ui) {
  const r = st.pending;
  st.pending = null;
  if (!r || !ui.s || !ui.s.pet) return;
  const v = ui.view;
  if (v.busy) { ui.react(r); return; }
  v.busy = true;
  const bx = ui.clampN(v.x + (v.x > 200 ? -70 : 70), 70, 310);
  st.bowl = { x: bx, dish: r.dish };
  ui.sfx.pop();
  ui.walkTo(bx + (bx > v.x ? -40 : 40), 90, () => {
    ui.setAnim('eat', 1700); ui.sfx.eat();
    setTimeout(() => {
      if (st.bowl) st.bowl = { ...st.bowl, dish: null };
      ui.react(r);
      if (r.fav) { setTimeout(() => { ui.hearts(4, '#ff8fa8'); ui.sfx.love(); }, 500); }
      if (r.together) { ui.toast('Cucinato a quattro mani! ♥', '#ffc23d'); ui.hearts(2, '#ffc23d'); }
      if (r.newly) ui.star && ui.star(v.x, ui.petBase() - 120);
      setTimeout(() => { st.bowl = null; v.busy = false; }, 1400);
    }, 1700);
  });
}

// Il partner ha cucinato: una ciotolina veloce, come per il pasto normale.
function partnerBowl(ui, r) {
  const v = ui.view;
  if (v.busy || !ui.s.pet || ui.s.pet.asleep) return;
  st.bowl = { x: ui.clampN(v.x + 60, 70, 310), dish: r.dish };
  ui.setAnim('eat', 1500); ui.sfx.eat();
  setTimeout(() => { if (st.bowl) st.bowl = { ...st.bowl, dish: null }; ui.react(r); }, 1500);
  setTimeout(() => { if (!v.busy) st.bowl = null; }, 2600);
}

export default {
  id: 'cook',
  games: [],
  install(ui) {
    const el = document.createElement('style');
    el.id = 'ck-style';
    el.textContent = CSS;
    document.head.appendChild(el);
  },
  foodSection(ui) {
    const s = ui.s;
    if (!s || !s.pet) return '';
    const lk = ui.lockOf && ui.lockOf('cucina'); // livelli: la cucina si apre al livello 2 del nido
    if (lk) return ui.isSoon('cucina') ? `<h3>Cucina</h3><div class="ck-row">${icon('frullato')}<p class="muted" style="margin:0">${ui.esc(lk.say)}</p></div>
      <button type="button" class="btn alt ck-open" data-lv-chip="cucina">I fornelli sono in arrivo</button>` : '';
    return `<h3>Cucina</h3>
      <div class="ck-row">${icon('frullato')}<p class="muted" style="margin:0">Mescolate due o tre ingredienti e scoprite nuove ricette. Ne avete trovate ${discovered(s)} su ${RECIPES.length}.</p></div>
      <button type="button" class="btn ck-open" data-ck-open>Apri il ricettario e i fornelli</button>`;
  },
  bindFood(ui, el) {
    const b = el.querySelector('[data-ck-open]');
    if (b) b.addEventListener('click', () => { if (st.phase !== 'cooking') st.phase = st.pending ? 'reveal' : 'pick'; st.tab = 'fornelli'; st.msg = ''; ui.sfx.tap(); openCook(ui); });
  },
  onEvent(ev, ui, mine) {
    if (ev.type !== 'cook.make') return;
    const r = ev.result || {};
    if (mine || !r.ok) return;
    const d = recipeById(r.dish);
    if (!d) return;
    ui.toastBy(ev.by, r.newly ? `ha scoperto una ricetta: ${d.label.toLowerCase()}!` : `ha cucinato ${d.a}`);
    if (r.newly) ui.sfx.ding();
    partnerBowl(ui, r);
    const sheet = document.getElementById('sheet');
    if (sheet.dataset.kind === 'cook' && st.phase === 'pick') openCook(ui);
    else if (sheet.dataset.kind === 'food') ui.openFood();
  },
  drawItems(ui) {
    if (!st.bowl) return '';
    const dish = st.bowl.dish ? `<g transform="translate(-16 -40) scale(.8)">${DISH_ICONS[st.bowl.dish] || ''}</g>` : '';
    return `<g transform="translate(${st.bowl.x} ${ui.FLOOR + 6})">${ui.A.bowlMarkup(null)}${dish}</g>`;
  },
  frame(ui) {
    // Il piatto è pronto ma il foglio è stato chiuso senza servirlo: lo mangia lo stesso.
    if (st.pending && st.phase !== 'cooking') {
      const sh = document.getElementById('sheet');
      if (sh && sh.hidden) { st.phase = 'pick'; serveNow(ui); }
    }
  },
  diary(ui) {
    const s = ui.s;
    if (!s || !s.pet) return '';
    const n = discovered(s);
    if (!n) return '';
    const b = book(s);
    const top = RECIPES.filter(r => b[r.id]).sort((x, y) => b[y.id].times - b[x.id].times)[0];
    return `<h3>In cucina</h3><div class="ck-row">${icon(top.id)}<p style="margin:0">Ricette scoperte: <b>${n}</b> su ${RECIPES.length}. La più cucinata: ${ui.esc(top.label.toLowerCase())}.</p></div>`;
  },
};
