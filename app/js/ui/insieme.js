// Modulo "insieme": l'interfaccia di "Giochiamo insieme" (tappa 25). Regole in js/features/insieme.js.
// - Menu Gioca → "Giochiamo insieme": il foglio con i due giochi (record, invito all'altro, allenamento da soli).
// - L'invito: chi lo riceve vede un avviso nella stanza (e una push se ha l'app chiusa, dalle regole).
// - Lo schermo del gioco: un livello a tutto schermo con il campo, i turni (il colore di ciascuno), il cucciolo che
//   fa il tifo (felice quando va bene, preoccupato quando la torre traballa) e la fine partita con zampette e record.
// - La torre: sul tuo turno il biscotto oscilla; tocchi e cade. Il risultato si calcola subito sul telefono con la
//   stessa regola del server (dropOutcome), così l'animazione non aspetta la rete; il server poi conferma.
// - Il memory: 16 carte che si girano in 3D; le coppie trovate prendono il colore di chi le ha trovate.
// Batteria: niente ciclo di animazione con lo schermo chiuso; da aperto, requestAnimationFrame solo mentre il biscotto
// oscilla sul tuo turno o qualcosa cade, e un controllo leggero ogni secondo (conti alla rovescia, turni fermi).
import * as I from '../features/insieme.js';
import { FOOD_ICONS } from '../art.js';
import { ART as WALK_ART } from './walk.js';

const INK = '#2b1838';
const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);
const st = {
  ui: null, ov: null, open: false, key: '', timer: null, raf: 0, last: 0,
  pop: null, popId: null, popTimer: null, dismissed: new Set(), lastPoll: 0,
  // la torre
  swingFor: '', t0: 0, sending: false, hideTop: 0, fx: [], holdUntil: 0, camY: 0, landN: 0,
  // il memory
  pending: null, shownKey: -1, shownUntil: 0, popPair: null, missPair: null,
  // il cucciolo e i fumetti
  react: null, say: null, petKey: '', confirm: false, note: '',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// ---------- testi ----------
const CHEER = {
  perfect: ['Perfetto!', 'Dritto dritto!', 'Wow, preciso!', 'Che mira!'],
  good: ['Evviva!', 'Ancora uno!', 'Su, su, più in alto!', 'Che bella torre!'],
  wobble: ['Attenti, traballa!', 'Piano piano…', 'Oh oh… tenetela!', 'Mi tremano le zampe!'],
  fell: ['Patatrac!', 'Oh no, è caduta!', 'Briciole dappertutto!'],
  pair: ['Coppia!', 'Trovata!', 'Che memoria!', 'Evviva!'],
  miss: ['Quasi!', 'Mmm… non era quella.', 'Ritenta!', 'Mancava poco!'],
};

// ---------- disegni ----------
const K = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
// Un biscotto della torre, in coordinate della scena. i = il numero del biscotto (decide il gusto e le gocce).
const FLAVORS = [
  { body: '#f2b872', edge: '#c98a4a', top: null, chip: '#6b3f22' },          // classico
  { body: '#a8683f', edge: '#7a4527', top: null, chip: '#fff3e0' },          // al cacao
  { body: '#f2c27f', edge: '#c98a4a', top: '#ffa9c6', chip: '#fff' },        // glassa rosa
  { body: '#7a4527', edge: '#5a301a', top: null, chip: null, cream: true },  // con la crema
];
export function biscuitMarkup(i, cx, y, wpx, h = 20) {
  const f = FLAVORS[((i % 4) + 4) % 4], w = Math.max(2, wpx), x = cx - w / 2, rx = Math.min(9, w / 2, h / 2);
  let s = `<rect x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" width="${w.toFixed(1)}" height="${h - 2}" rx="${rx.toFixed(1)}" fill="${f.edge}"/>`
    + `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h - 3}" rx="${rx.toFixed(1)}" fill="${f.body}"/>`;
  if (f.cream && w > 8) s += `<rect x="${(x + 2).toFixed(1)}" y="${(y + h / 2 - 3).toFixed(1)}" width="${(w - 4).toFixed(1)}" height="5" rx="2.5" fill="#fff6e6"/>`;
  if (f.top && w > 8) s += `<path d="M${(x + 3).toFixed(1)} ${(y + 4).toFixed(1)} h${(w - 6).toFixed(1)} v3 q-${((w - 6) / 6).toFixed(1)} 4 -${((w - 6) / 3).toFixed(1)} 0 q-${((w - 6) / 6).toFixed(1)} 4 -${((w - 6) / 3).toFixed(1)} 0 q-${((w - 6) / 6).toFixed(1)} 4 -${((w - 6) / 3).toFixed(1)} 0z" fill="${f.top}"/>`;
  if (f.chip) {
    for (const [k, fx] of [[0, 0.18], [1, 0.42], [2, 0.66], [3, 0.86]]) {
      const px = x + w * fx, py = y + 6 + ((i * 7 + k * 5) % 3) * 2.6;
      if (px > x + 4 && px < x + w - 4) s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(1.6 + ((i + k) % 2) * 0.6).toFixed(1)}" fill="${f.chip}"/>`;
    }
  }
  if (w > 10) s += `<path d="M${(x + Math.min(8, w / 3)).toFixed(1)} ${(y + 3).toFixed(1)} h${Math.max(2, w * 0.3).toFixed(1)}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5"/>`;
  return s;
}
const HEART = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="${c}"/>`;
export const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <rect x="9" y="27" width="22" height="7" rx="3.5" fill="#c98a4a"/><rect x="9" y="26" width="22" height="6" rx="3" fill="#f2b872"/>
  <rect x="11" y="19" width="19" height="7" rx="3.5" fill="#7a4527"/><rect x="11" y="18" width="19" height="6" rx="3" fill="#a8683f"/>
  <rect x="8" y="11" width="18" height="7" rx="3.5" fill="#c98a4a"/><rect x="8" y="10" width="18" height="6" rx="3" fill="#f2c27f"/><path d="M10 11 h14 v2 q-3.5 2.5 -7 0 q-3.5 2.5 -7 0z" fill="#ffa9c6"/>
  <circle cx="14" cy="29" r="1.2" fill="#6b3f22"/><circle cx="22" cy="28.5" r="1.2" fill="#6b3f22"/><circle cx="17" cy="21" r="1.1" fill="#fff3e0"/><circle cx="25" cy="21.5" r="1.1" fill="#fff3e0"/>
  ${HEART(32, 9, 0.55, '#ff4d7a')}</svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#ffe9d6"/>${ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
const MEMORY_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="9" width="14" height="19" rx="3" fill="#ff8fa8" stroke="${INK}" stroke-width="1.8" transform="rotate(-8 12 18)"/>
  <rect x="20" y="10" width="14" height="19" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.8" transform="rotate(7 27 19)"/>${HEART(27.5, 18, 0.55, '#ff4d7a')}
  <path d="M9 16 l3 3 3 -3" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" transform="rotate(-8 12 18)"/></svg>`;
const PAW = `<svg viewBox="-10 -10 20 20" width="15" height="15" aria-hidden="true"><g fill="currentColor"><ellipse cx="0" cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g></svg>`;
const BACK_PAW = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><g fill="currentColor"><ellipse cx="0" cy="3" rx="5.4" ry="4.4"/><circle cx="-5.4" cy="-3.2" r="2.2"/><circle cx="-1.9" cy="-6.6" r="2.2"/><circle cx="1.9" cy="-6.6" r="2.2"/><circle cx="5.4" cy="-3.2" r="2.2"/></g></svg>`;
const MINI_BISCUIT = `<svg viewBox="0 0 24 16" width="22" height="15" aria-hidden="true"><rect x="1" y="3" width="22" height="12" rx="6" fill="#c98a4a"/><rect x="1" y="1" width="22" height="11" rx="5.5" fill="#f2b872"/><circle cx="7" cy="6" r="1.4" fill="#6b3f22"/><circle cx="14" cy="5" r="1.3" fill="#6b3f22"/><circle cx="18" cy="8" r="1.4" fill="#6b3f22"/></svg>`;

// Le icone del memory: cibi, tesori, musetti delle specie.
export function iconMarkup(id, A) {
  const [k, v] = String(id).split(':');
  if (k === 'f' && FOOD_ICONS[v]) return `<svg viewBox="0 0 40 40" aria-hidden="true">${FOOD_ICONS[v]}</svg>`;
  if (k === 't' && WALK_ART[v]) return `<svg viewBox="0 0 60 60" aria-hidden="true">${WALK_ART[v]}</svg>`;
  if (k === 'p' && A && A.petMarkup) { try { return `<svg viewBox="0 4 120 116" aria-hidden="true">${A.petMarkup(v, 'happy', { plain: true })}</svg>`; } catch { /* sotto: la stellina */ } }
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6l4 9 10 1-7.5 6.5 2.3 9.5L20 27l-8.8 5 2.3-9.5L6 16l10-1z" fill="#ffc23d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}

// ---------- lettura dello stato ----------
const gameNow = (ui) => (ui.s ? I.gameOf(ui.s) : null);
const me = (ui) => (ui.me ? ui.me.pid : null);
const nameOf = (ui, pid) => ui.esc(ui.player(pid).name || '?');
const colorOf = (ui, pid) => ui.player(pid).color || '#8a5cf6';
const online = (ui, pid) => Array.isArray(ui.presence) && ui.presence.includes(pid);
const petName = (ui) => ui.esc((ui.s && ui.s.pet && ui.s.pet.name) || 'Il cucciolo');
const partnerOf = (ui) => (ui.partnerId ? ui.partnerId() : null);
const otherIn = (ui, g) => (g ? g.order.find(p => p !== me(ui)) || null : null);
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const petReadyFor = (ui) => { const s = ui.s; return !!(s && s.phase === 'pet' && s.pet && !s.pet.away); };

// Quale schermata mostrare adesso nel livello del gioco.
function screenOf(ui) {
  const s = ui.s, g = gameNow(ui), t = ui.now(), pid = me(ui);
  if (!s || !pid) return { v: 'none' };
  const inv = I.inviteFor(s, pid, t);
  if (inv) return { v: 'invited', g: inv };
  if (!g) return { v: 'none' };
  const stt = I.statusOf(g, t);
  if (g.mode === 'duo' && g.host === pid && (stt === 'invito' || (stt === 'scaduto' && g.status === 'invito') || (g.status === 'fine' && !g.startAt && g.why !== 'annullato'))) {
    return { v: stt === 'invito' ? 'waiting' : 'unanswered', g, why: g.status === 'invito' ? 'scaduto' : g.why };
  }
  if (!I.inGame(g, pid)) return { v: 'none' };
  if (stt === 'gioco' || nowMs() < st.holdUntil || st.fx.length) {
    if (g.gone[pid] && stt === 'gioco') return { v: 'gone', g };
    return { v: 'play', g };
  }
  if (g.startAt && (g.status === 'fine' || stt === 'scaduto')) return { v: 'end', g };
  return { v: 'none' };
}

// ---------- il cucciolo nel gioco ----------
const SWEAT = `<g class="ins-sweat"><path d="M96 40 q5 8 0 11 q-5 -3 0 -11z" fill="#8fd3ff" stroke="${INK}" stroke-width="1.2"/></g><g stroke="${INK}" stroke-width="2.4" stroke-linecap="round"><path d="M18 30 l-5 -6"/><path d="M26 24 l-2 -7"/></g>`;
function petExpr(ui, g) {
  const p = ui.s && ui.s.pet;
  if (!p) return 'happy';
  if (st.react && st.react.until > nowMs()) return st.react.expr;
  if (p.asleep) return 'sleep';
  if (g && g.result && g.result.score > 0 && g.status === 'fine' && nowMs() >= st.holdUntil) return 'love';
  if (g && g.kind === 'torre' && g.wob && I.statusOf(g, ui.now()) === 'gioco') return 'worried';
  return 'happy';
}
function petSvg(ui, expr) {
  const p = ui.s && ui.s.pet;
  if (!p) return '';
  let m = '';
  try { m = ui.A.petMarkup(p.species, expr === 'worried' ? 'sad' : expr, { form: p.form, age: ui.petAge, clean: 100 }); } catch (err) { console.error(err); }
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${m}${expr === 'worried' ? SWEAT : ''}</svg>`;
}
function react(ui, expr, ms = 1600, say = '') {
  st.react = { expr, until: nowMs() + ms };
  if (say) st.say = { text: say, until: nowMs() + Math.max(ms, 1800) };
  drawPet(ui, true);
  setTimeout(() => { if (st.open) drawPet(ui, true); }, ms + 30);
  if (say) setTimeout(() => { if (st.open) drawPet(ui, true); }, Math.max(ms, 1800) + 40);
}
function drawPet(ui, force) {
  if (!st.ov) return;
  const box = st.ov.querySelector('[data-ins-pet]');
  if (!box) return;
  const g = gameNow(ui);
  const ex = petExpr(ui, g);
  const say = st.say && st.say.until > nowMs() ? st.say.text : '';
  const key = `${ex}|${say}|${ui.s && ui.s.pet ? ui.s.pet.species : ''}`;
  if (key === st.petKey && box.childElementCount) return;
  st.petKey = key;
  box.className = `ins-pet ${box.dataset.size || ''} ${ex === 'love' || ex === 'happy' ? 'hop' : ''} ${ex === 'worried' ? 'shiver' : ''}`;
  box.innerHTML = `${petSvg(ui, ex)}${say ? `<span class="ins-say">${ui.esc(say)}</span>` : ''}`;
}

// ---------- piccoli effetti (cuori, stelline) nel campo ----------
function burst(x, y, colors, n = 6, kind = 'heart') {
  const field = st.ov && st.ov.querySelector('.ins-field');
  if (!field) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = `ins-pt ${kind}`;
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.6, d = 40 + Math.random() * 40;
    el.style.left = `${x}%`; el.style.top = `${y}%`;
    el.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(0)}px`);
    el.style.setProperty('--dy', `${(Math.sin(a) * d - 30).toFixed(0)}px`);
    el.style.setProperty('--c', colors[i % colors.length]);
    field.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

// ---------- la torre: geometria della scena ----------
const VW = 360, VH = 500, BASE_Y = 430, BH = 26;
const SX = (x) => 30 + x * 3;
const camFor = (n) => Math.max(0, n * BH - 230);   // n = biscotti visibili (piatto compreso)

function towerScene(ui, g) {
  const vis = st.hideTop ? Math.min(st.hideTop, g.tower.length) : g.tower.length;
  const cam = camFor(vis);
  st.camY = cam;
  const best = I.bestOf(ui.s)[g.mode === 'duo' ? 'torre' : 'torreSolo'];
  let blocks = '';
  for (let i = 0; i < vis; i++) {
    const b = g.tower[i], y = BASE_Y - (i + 1) * BH;
    const land = i === st.landN && i === vis - 1 ? ' class="ins-land"' : '';
    blocks += `<g${land} style="transform-origin:${SX(b.x).toFixed(1)}px ${(y + BH).toFixed(1)}px">${biscuitMarkup(i, SX(b.x), y, b.w * 3, BH)}</g>`;
  }
  const recY = best > 0 ? BASE_Y - (best + 1) * BH : null;
  const rec = recY != null ? `<g opacity=".85"><path d="M24 ${recY} H336" stroke="#ff8fa8" stroke-width="2" stroke-dasharray="6 6"/>
    <rect x="276" y="${recY - 20}" width="60" height="18" rx="9" fill="#ff8fa8"/><text x="306" y="${recY - 7}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="11" fill="#fff">record ${best}</text></g>` : '';
  const wob = g.wob && I.statusOf(g, ui.now()) === 'gioco' ? ' ins-wob' : '';
  const sky = cam / 600;
  return `<svg class="ins-tw" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMax meet" aria-label="La torre di biscotti">
    <g class="ins-far" style="transform:translateY(${(cam * 0.35).toFixed(0)}px)">
      <g fill="#fff" opacity=".9"><ellipse cx="70" cy="90" rx="34" ry="13"/><ellipse cx="94" cy="82" rx="22" ry="14"/><ellipse cx="290" cy="40" rx="30" ry="11"/><ellipse cx="270" cy="34" rx="18" ry="11"/>
      <ellipse cx="250" cy="-150" rx="36" ry="13"/><ellipse cx="226" cy="-158" rx="20" ry="12"/><ellipse cx="80" cy="-320" rx="34" ry="12"/></g>
      <g fill="#ffd34d" opacity="${Math.min(1, sky * 1.6).toFixed(2)}"><circle cx="40" cy="-420" r="2.4"/><circle cx="300" cy="-500" r="2"/><circle cx="180" cy="-560" r="2.6"/><circle cx="120" cy="-460" r="1.8"/><circle cx="330" cy="-380" r="1.6"/></g>
    </g>
    <g class="ins-cam" style="transform:translateY(${cam}px)">
      <path d="M0 ${BASE_Y + 22} Q180 ${BASE_Y + 8} 360 ${BASE_Y + 22} V${VH + 400} H0Z" fill="#ffd9e2"/>
      <g fill="#fff" opacity=".7">${[30, 90, 150, 210, 270, 330].map(x => `<circle cx="${x}" cy="${BASE_Y + 40}" r="9"/>`).join('')}</g>
      <ellipse cx="180" cy="${BASE_Y + 6}" rx="98" ry="12" fill="${INK}" opacity=".1"/>
      <ellipse cx="180" cy="${BASE_Y + 2}" rx="94" ry="11" fill="#fff" stroke="#efdbe3" stroke-width="3"/>
      <ellipse cx="180" cy="${BASE_Y}" rx="70" ry="6" fill="#f7eef2"/>
      ${rec}
      <g class="ins-stack${wob}" style="transform-origin:180px ${BASE_Y}px">${blocks}</g>
      <g data-ins-fx></g>
    </g>
    <g data-ins-swing></g>
  </svg>`;
}
// Il biscotto che oscilla (in coordinate dello schermo della scena).
function swingY(n) { return BASE_Y - (n + 1) * BH + camFor(n) - 62; }
function swingMarkup(n, w, idle) {
  const y = swingY(n), wp = w * 3;
  return `<path d="M20 ${y - 44} H340" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/><path d="M20 ${y - 44} H340" stroke="#efc4d2" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>
    <g data-ins-bob transform="translate(${SX(50)} 0)"><g class="${idle ? 'ins-idle' : ''}">
      <rect x="-9" y="${y - 52}" width="18" height="14" rx="5" fill="#ff8fa8" ${K}/>
      <path d="M0 ${y - 38} V${y - 6}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="3 3"/>
      <path d="M-6 ${y - 8} q6 6 12 0" stroke="${INK}" stroke-width="2" fill="none"/>
      ${biscuitMarkup(n, 0, y, wp, BH)}
      ${idle ? '' : `<path d="M0 ${y + 26} v14 M-5 ${y + 34} l5 6 5 -6" stroke="#ff4d7a" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" class="ins-arrow"/>`}
    </g></g>`;
}

// ---------- la torre: il turno, il tocco, le cadute ----------
function myTurn(ui, g) { return !!g && I.canMove(g, me(ui), ui.now()); }
function phaseNow(n) {
  const el = Math.max(0, nowMs() - st.t0) / 1000;
  return (el / I.periodOf(n)) % 1;
}
function towerTap(ui) {
  const g = gameNow(ui);
  if (!g || g.kind !== 'torre' || st.sending || st.fx.length || st.hideTop) return;
  if (!myTurn(ui, g)) {
    const o = otherIn(ui, g);
    if (o && !g.gone[o]) st.say = { text: `Tocca a ${ui.player(o).name}!`, until: nowMs() + 1400 };
    drawPet(ui, true);
    return;
  }
  const n = g.tower.length;
  if (st.swingFor !== `${g.id}:${n}` || nowMs() < st.t0) return; // il biscotto non è ancora pronto
  const phase = Math.min(0.999999, Math.max(0, phaseNow(n)));
  const o = I.dropOutcome(g.tower[n - 1], n, phase, g.combo || 0);
  st.sending = true;
  st.swingFor = '';
  ui.sfx.pop();
  startDrop(ui, g, n, o, me(ui));
  ui.act('insieme.drop', { id: g.id, n, phase }, true).then((r) => {
    st.sending = false;
    if (!r || !r.ok) { // il server non era d'accordo (turno, rete…): si torna allo stato vero
      st.fx = []; st.hideTop = 0; st.holdUntil = 0;
      if (r && r.say) st.say = { text: r.say, until: nowMs() + 2200 };
      st.key = ''; render(ui);
      return;
    }
    if (r.ended) st.result = r;
  });
}

// La caduta: il biscotto scende, si posa (o scivola giù), la parte che sporge si stacca.
function startDrop(ui, g, n, o, by) {
  st.hideTop = n;
  st.holdUntil = nowMs() + (o.block ? 900 : 1700);
  const top = g.tower[n - 1];
  const cam = camFor(n);
  const y0 = swingY(n) - cam;                     // in coordinate della torre
  const y1 = BASE_Y - (n + 1) * BH;
  st.key = ''; render(ui);
  const fx = { kind: 'fall', n, x: o.x, w: top.w, y0, y1, t0: nowMs(), dur: 240, o, by, top, done: false };
  st.fx.push(fx);
  loopOn(ui);
  // se i fotogrammi si fermano (app in background a metà caduta), la caduta si chiude lo stesso
  setTimeout(() => flushFx(ui, fx), 700);
}
function flushFx(ui, fx) {
  if (!st.fx.includes(fx)) return;
  st.fx.splice(st.fx.indexOf(fx), 1);
  if (fx.node) fx.node.remove();
  landed(ui, fx);
  const pieces = st.fx.filter(f => f.kind === 'drop');
  setTimeout(() => {
    const left = pieces.filter(f => st.fx.includes(f));
    if (!left.length) return;
    for (const f of left) { if (f.node) f.node.remove(); st.fx.splice(st.fx.indexOf(f), 1); }
    if (!st.fx.length) { st.hideTop = 0; st.key = ''; render(ui); }
  }, 1800);
}
function landed(ui, fx) {
  const { o, top, n } = fx, g = gameNow(ui);
  const by = fx.by, col = colorOf(ui, by);
  if (!o.block) {
    // patatrac: scivola giù dal bordo girando
    st.fx.push({ kind: 'drop', n, x: o.x, w: top.w, y: fx.y1, vx: o.x > top.x ? 60 : -60, rot: o.x > top.x ? 160 : -160, t0: nowMs(), dur: 1100 });
    const stack = st.ov && st.ov.querySelector('.ins-stack');
    if (stack) stack.classList.add('ins-shake');
    ui.sfx.no();
    react(ui, 'sad', 1300, pick(CHEER.fell));
    st.landN = 0;
    return;
  }
  // la parte che sporge
  if (o.cut > 0.3) {
    const right = o.x > top.x;
    const cw = o.cut, cx = right ? top.x + top.w / 2 + cw / 2 : top.x - top.w / 2 - cw / 2;
    st.fx.push({ kind: 'drop', n, x: cx, w: cw, y: fx.y1, vx: right ? 40 : -40, rot: right ? 120 : -120, t0: nowMs(), dur: 900 });
  }
  st.hideTop = 0;
  st.landN = n;
  st.key = ''; render(ui);
  setTimeout(() => { if (st.landN === n) st.landN = 0; }, 450);
  const pctX = ((SX(o.block.x)) / VW) * 100;
  if (o.perfect) {
    ui.sfx.love();
    burst(pctX, 45, [col, '#ffc23d', '#ff8fa8'], 7, 'star');
    popText(ui, o.block.x, n, (g && g.combo >= 3) || o.combo >= 3 ? `Perfetto ×${o.combo}` : 'Perfetto!');
    react(ui, 'love', 1200, pick(CHEER.perfect));
  } else if (o.wobble) {
    ui.sfx.tap();
    react(ui, 'worried', 1600, pick(CHEER.wobble));
  } else {
    ui.sfx.happy();
    burst(pctX, 45, [col, '#ff8fa8'], 4, 'heart');
    react(ui, 'happy', 900, Math.random() < 0.5 ? pick(CHEER.good) : '');
  }
}
function popText(ui, x, n, text) {
  const fxg = st.ov && st.ov.querySelector('[data-ins-fx]');
  if (!fxg) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  el.setAttribute('transform', `translate(${SX(x).toFixed(1)} ${BASE_Y - (n + 1) * BH - 14})`);
  el.innerHTML = `<g class="ins-ptext"><text text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="22" fill="#ff4d7a" stroke="#fff" stroke-width="5" paint-order="stroke">${ui.esc(text)}</text></g>`;
  fxg.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

// ---------- il ciclo (solo quando serve) ----------
function needsLoop(ui) {
  if (!st.open || typeof document === 'undefined' || document.hidden) return false;
  if (st.fx.length) return true;
  const g = gameNow(ui);
  return !!g && g.kind === 'torre' && I.statusOf(g, ui.now()) === 'gioco' && myTurn(ui, g) && !st.sending && !st.hideTop;
}
function loopOn(ui) {
  if (st.raf || !needsLoop(ui)) return;
  st.raf = requestAnimationFrame((t) => tick(ui, t));
}
function tick(ui, t) {
  st.raf = 0;
  if (!st.open) return;
  const g = gameNow(ui);
  // il biscotto che oscilla sul mio turno
  if (g && g.kind === 'torre' && st.swingFor === `${g.id}:${g.tower.length}`) {
    const bob = st.ov.querySelector('[data-ins-bob]');
    if (bob) bob.setAttribute('transform', `translate(${SX(I.swingX(g.tower.length, phaseNow(g.tower.length))).toFixed(1)} 0)`);
  }
  // le cadute
  const fxg = st.ov.querySelector('[data-ins-fx]');
  for (let k = st.fx.length - 1; k >= 0; k--) {
    const f = st.fx[k];
    const p = Math.min(1, (t - f.t0) / f.dur);
    if ((!f.node || !f.node.isConnected) && fxg) {
      f.node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      f.node.innerHTML = biscuitMarkup(f.n, 0, -BH / 2, f.w * 3, BH);
      fxg.appendChild(f.node);
    }
    if (f.kind === 'fall') {
      const y = f.y0 + (f.y1 - f.y0) * p * p;
      if (f.node) f.node.setAttribute('transform', `translate(${SX(f.x).toFixed(1)} ${(y + BH / 2).toFixed(1)})`);
      if (p >= 1) { if (f.node) f.node.remove(); st.fx.splice(k, 1); landed(ui, f); }
    } else {
      const x = SX(f.x) + f.vx * p, y = f.y + BH / 2 + 420 * p * p, r = f.rot * p;
      if (f.node) { f.node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)})`); f.node.setAttribute('opacity', (1 - p * 0.8).toFixed(2)); }
      if (p >= 1) { if (f.node) f.node.remove(); st.fx.splice(k, 1); if (!st.fx.length) { if (st.hideTop) st.hideTop = 0; st.key = ''; render(ui); } }
    }
  }
  if (needsLoop(ui)) st.raf = requestAnimationFrame((tt) => tick(ui, tt));
}

// ---------- il memory ----------
function cardsUp(g) {
  const up = new Set(Object.keys(g.found).map(Number));
  for (const i of g.up) up.add(i);
  if (st.shownKey === g.flips && st.shownUntil > nowMs()) for (const i of g.shown) up.add(i);
  if (st.pending != null) up.add(st.pending);
  return up;
}
function memoryTap(ui, i) {
  const g = gameNow(ui);
  if (!g || g.kind !== 'memory' || st.sending) return;
  if (!myTurn(ui, g)) {
    const o = otherIn(ui, g);
    if (o && !g.gone[o]) { st.say = { text: `Tocca a ${ui.player(o).name}!`, until: nowMs() + 1400 }; drawPet(ui, true); }
    return;
  }
  if (g.found[i] || g.up.includes(i)) return;
  if (st.shownUntil > nowMs()) st.shownUntil = 0; // le due carte sbagliate tornano giù subito
  st.pending = i; st.sending = true;
  ui.sfx.tap();
  st.key = ''; render(ui);
  ui.act('insieme.flip', { id: g.id, i, k: g.flips }, true).then((r) => {
    st.sending = false; st.pending = null;
    if (!r || !r.ok) { if (r && r.say) st.say = { text: r.say, until: nowMs() + 2000 }; st.key = ''; render(ui); return; }
    afterFlip(ui, r, me(ui));
  });
}
function afterFlip(ui, r, by) {
  const g = gameNow(ui);
  if (r.ended) st.holdUntil = nowMs() + 1500; // l'ultima coppia si vede, poi la festa
  if (r.first) { st.key = ''; render(ui); return; }
  if (r.match) {
    st.popPair = [r.a, r.i];
    ui.sfx.love();
    react(ui, 'love', 1300, pick(CHEER.pair));
    st.key = ''; render(ui);
    const cell = st.ov && st.ov.querySelector(`[data-ins-card="${r.i}"]`), field = st.ov && st.ov.querySelector('.ins-field');
    if (cell && field) {
      const a = cell.getBoundingClientRect(), b = field.getBoundingClientRect();
      burst(((a.left + a.width / 2 - b.left) / b.width) * 100, ((a.top + a.height / 2 - b.top) / b.height) * 100, [colorOf(ui, by), '#ffc23d', '#ff8fa8'], 7, 'heart');
    }
    setTimeout(() => { st.popPair = null; }, 700);
  } else {
    st.shownKey = g ? g.flips : -1;
    st.shownUntil = nowMs() + 1400;
    st.missPair = [r.a, r.i];
    react(ui, 'neutral', 1000, pick(CHEER.miss));
    st.key = ''; render(ui);
    setTimeout(() => { st.missPair = null; if (st.open) { st.key = ''; render(ui); } }, 1450);
  }
}
function memoryScene(ui, g) {
  const up = cardsUp(g);
  const cells = g.deck.map((icon, i) => {
    const f = g.found[i];
    const cls = ['ins-card', up.has(i) ? 'up' : '', f ? 'found' : '', st.missPair && st.missPair.includes(i) ? 'miss' : '', st.popPair && st.popPair.includes(i) ? 'pop' : ''].filter(Boolean).join(' ');
    const face = up.has(i) ? iconMarkup(icon, ui.A) : '';
    return `<button type="button" class="${cls}" data-ins-card="${i}" style="${f ? `--fc:${colorOf(ui, f)}` : ''}" aria-label="${up.has(i) ? 'Carta girata' : 'Carta coperta'}">
      <span class="ins-in"><span class="ins-f ins-back">${BACK_PAW}</span><span class="ins-f ins-front">${face}${f ? `<i class="ins-fh"><svg viewBox="-11 -11 22 18" aria-hidden="true">${HEART(0, 0, 1, colorOf(ui, f))}</svg></i>` : ''}</span></span></button>`;
  }).join('');
  return `<div class="ins-grid">${cells}</div>`;
}

// ---------- le schermate ----------
function chips(ui, g) {
  return `<div class="ins-who">${g.order.map(pid => {
    const on = g.turn === pid && I.statusOf(g, ui.now()) === 'gioco' && !g.gone[pid];
    const nm = ui.player(pid).name || '?';
    return `<span class="ins-chip${on ? ' on' : ''}${g.gone[pid] ? ' gone' : ''}" style="--c:${colorOf(ui, pid)}"><i>${ui.esc(nm.slice(0, 1).toUpperCase())}</i>${pid === me(ui) ? 'Tu' : ui.esc(nm)}${on ? '<em>di turno</em>' : ''}</span>`;
  }).join('')}</div>`;
}
function topBar(ui, title, score) {
  return `<div class="ins-top"><b>${ui.esc(title)}</b>${score != null ? `<span class="ins-score">${score}</span>` : ''}<button type="button" class="ins-x" data-ins="x" aria-label="Chiudi">×</button></div>`;
}
function footText(ui, g) {
  const t = ui.now(), pid = me(ui), o = otherIn(ui, g);
  if (st.confirm) return `<div class="ins-confirm"><span>Esci dalla partita?</span><button type="button" class="btn" data-ins="leave">Esci</button><button type="button" class="btn alt" data-ins="stay">Resto</button></div>`;
  const left = I.expiresIn(g, t);
  const late = left < 60e3 ? `<small class="ins-late">Ferma da un po': si chiude da sola tra ${mmss(left)}.</small>` : '';
  if (g.mode === 'solo') return `<p>${g.kind === 'torre' ? 'Tocca dove vuoi per lasciarlo cadere!' : 'Gira due carte: trova le coppie.'} <small>Allenamento: premi più piccoli.</small></p>${late}`;
  if (o && g.gone[o]) return `<p><b>${nameOf(ui, o)}</b> ha lasciato la partita: continua tu, o chiudi quando vuoi.</p>${late}`;
  if (g.turn === pid) return `<p class="ins-mine">Tocca a te! ${g.kind === 'torre' ? 'Tocca dove vuoi per lasciarlo cadere.' : 'Gira due carte.'}</p>${late}`;
  if (I.canTakeOver(g, pid, t)) return `<p><b>${nameOf(ui, g.turn)}</b> non risponde da un po'. Puoi giocare tu al suo posto, o aspettare.</p>${late}`;
  const away = o && !online(ui, o) ? ' <small>(ha Nido chiuso?)</small>' : '';
  return `<p>Tocca a <b>${nameOf(ui, g.turn)}</b>${away}. ${petName(ui)} fa il tifo!</p>${late}`;
}
function playView(ui, g) {
  const torre = g.kind === 'torre';
  const vis = st.hideTop ? st.hideTop - 1 : I.heightOf(g);
  const score = torre ? `${MINI_BISCUIT} ${Math.max(0, vis)}` : `${I.pairsOf(g)}/${I.PAIRS} <small>coppie</small>`;
  const field = torre ? towerScene(ui, g) : memoryScene(ui, g);
  return `${topBar(ui, I.GAMES[g.kind].label, score)}${chips(ui, g)}
    <div class="ins-field ${torre ? 'tw' : 'mm'}" ${torre ? 'data-ins-field' : ''}>${field}${torre ? '<div class="ins-pet" data-ins-pet></div>' : ''}</div>
    <div class="ins-foot">${torre ? '' : '<div class="ins-pet small" data-ins-pet data-size="small"></div>'}<div class="ins-ft" data-ins-foot>${footText(ui, g)}</div></div>`;
}
const heroOf = (kind) => `<div class="ins-hero">${kind === 'memory' ? MEMORY_ICON : ICON}</div>`;
function bigPetView(ui, title, html, buttons, extra = '') {
  return `${topBar(ui, title)}<div class="ins-field ins-calm">${extra}<div class="ins-pet big" data-ins-pet data-size="big"></div></div>
    <div class="ins-card-msg">${html}<div class="ins-btns">${buttons}</div></div>`;
}
function endView(ui, g) {
  const r = g.result || {}, torre = g.kind === 'torre', duo = !!r.duo;
  const score = r.score || 0;
  let title;
  if (torre) title = score === 0 ? 'Oh no, è caduto subito!' : g.why === 'cielo' ? `Fino al cielo: ${score} biscotti!` : `Una torre di ${score} ${score === 1 ? 'biscotto' : 'biscotti'}!`;
  else title = r.complete ? `Tutte le coppie in ${r.turns} turni!` : `${r.pairs || 0} ${r.pairs === 1 ? 'coppia trovata' : 'coppie trovate'}`;
  const lines = [];
  if (g.why === 'scaduto') lines.push('La partita era ferma da un po\', così si è chiusa da sola.');
  if (r.record) lines.push(`<span class="ins-rec">★ ${duo ? (r.prev ? 'Nuovo record di coppia!' : 'Il vostro primo record!') : 'Il tuo record di allenamento!'}</span>`);
  else {
    const b = I.bestOf(ui.s)[`${g.kind}${duo ? '' : 'Solo'}`];
    if (b) lines.push(torre ? `Record: ${b} biscotti.` : `Record: ${b} turni.`);
  }
  const earned = torre ? I.towerCoins(score, duo) : I.memoryCoins(r.turns || 0, r.pairs || 0, duo);
  if (r.coins > 0) lines.push(`<span class="ins-coins">${PAW} +${r.coins} ${r.coins === 1 ? 'zampetta' : 'zampette'}</span>`);
  else if (earned > 0) lines.push('Le zampette di questi giochi per oggi sono finite: si gioca per la gloria!');
  else if (torre && score > 0) lines.push(`Una zampetta ogni ${duo ? 3 : 5} biscotti: la prossima volta più in alto!`);
  if (score > 0) lines.push(`${petName(ui)} ${duo ? 'è felicissimo di avervi visti giocare insieme.' : 'ha fatto il tifo per te.'}`);
  const again = `<button type="button" class="btn" data-ins="again" data-kind="${g.kind}" data-solo="${duo || g.mode === 'duo' ? '' : '1'}">Ancora!</button>`;
  return bigPetView(ui, I.GAMES[g.kind].label, `<h3>${ui.esc(title)}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
    `${again}<button type="button" class="btn alt" data-ins="lobby">Cambia gioco</button><button type="button" class="btn alt" data-ins="close">Chiudi</button>`,
    torre && score > 0 ? `<div class="ins-mini">${miniTower(g)}</div>` : !torre ? `<div class="ins-mini mm">${miniMemory(ui, g)}</div>` : '');
}
// Il memory finito: le carte scoperte, col colore di chi ha trovato la coppia.
function miniMemory(ui, g) {
  return `<div class="ins-mg">${g.deck.map((icon, i) => g.found[i] ? `<span style="--fc:${colorOf(ui, g.found[i])}">${iconMarkup(icon, ui.A)}</span>` : '<span class="off"></span>').join('')}</div>`;
}
// La torre finita, piccola, per la fine partita.
function miniTower(g) {
  const n = g.tower.length;
  let s = '';
  for (let i = 0; i < n; i++) { const b = g.tower[i]; s += biscuitMarkup(i, SX(b.x), BASE_Y - (i + 1) * BH, b.w * 3, BH); }
  const h = Math.max(230, n * BH + 70);
  return `<svg viewBox="40 ${BASE_Y + 24 - h} 280 ${h}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <ellipse cx="180" cy="${BASE_Y + 6}" rx="98" ry="12" fill="${INK}" opacity=".1"/><ellipse cx="180" cy="${BASE_Y + 2}" rx="94" ry="11" fill="#fff" stroke="#efdbe3" stroke-width="3"/>${s}</svg>`;
}
function view(ui) {
  const sc = screenOf(ui), g = sc.g, pid = me(ui);
  if (sc.v === 'invited') {
    return bigPetView(ui, 'Giochiamo insieme', `<h3><b style="color:${colorOf(ui, g.host)}">${nameOf(ui, g.host)}</b> ti invita a giocare ${I.GAMES[g.kind].to}!</h3>
      <p>${I.GAMES[g.kind].desc}</p><p class="muted" data-ins-count>L'invito vale ancora ${mmss(I.expiresIn(g, ui.now()))}.</p>`,
      `<button type="button" class="btn" data-ins="join" data-id="${g.id}">Gioco!</button><button type="button" class="btn alt" data-ins="decline" data-id="${g.id}">Non ora</button>`, heroOf(g.kind));
  }
  if (sc.v === 'waiting') {
    const o = g.guest, on = online(ui, o);
    return bigPetView(ui, I.GAMES[g.kind].label, `<h3>Aspettiamo ${nameOf(ui, o)}…</h3>
      <p>${on ? 'Ha Nido aperto: vede l\'invito subito.' : 'Ha Nido chiuso: arriva un avviso sul suo telefono.'}</p>
      <p class="muted" data-ins-count>L'invito scade tra ${mmss(I.expiresIn(g, ui.now()))}.</p>`,
      `<button type="button" class="btn alt" data-ins="cancel" data-id="${g.id}">Annulla l'invito</button>`, `${heroOf(g.kind)}<div class="ins-dots"><i></i><i></i><i></i></div>`);
  }
  if (sc.v === 'unanswered') {
    const o = g.guest;
    const msg = sc.why === 'no' ? `<h3>${nameOf(ui, o)} ora non può giocare.</h3><p>Niente paura: riprovate quando siete liberi tutti e due.</p>`
      : `<h3>L'invito è scaduto.</h3><p>${nameOf(ui, o)} non ha risposto in tempo. Riprovate più tardi, o fai un allenamento.</p>`;
    return bigPetView(ui, I.GAMES[g.kind].label, msg,
      `<button type="button" class="btn" data-ins="again" data-kind="${g.kind}">Invita di nuovo</button><button type="button" class="btn alt" data-ins="again" data-kind="${g.kind}" data-solo="1">Mi alleno</button><button type="button" class="btn alt" data-ins="close">Chiudi</button>`);
  }
  if (sc.v === 'gone') {
    return bigPetView(ui, I.GAMES[g.kind].label, `<h3>Hai perso il turno</h3><p>Non hai giocato per un po' e ${nameOf(ui, otherIn(ui, g))} ha continuato. Vuoi rientrare in partita?</p>`,
      `<button type="button" class="btn" data-ins="rejoin" data-id="${g.id}">Rientra</button><button type="button" class="btn alt" data-ins="leave">Lascia stare</button>`);
  }
  if (sc.v === 'play') return playView(ui, g);
  if (sc.v === 'end') return endView(ui, g);
  return '';
}
function stateKey(ui) {
  const sc = screenOf(ui), g = sc.g, t = ui.now();
  if (!g) return sc.v;
  const base = `${sc.v}:${g.id}:${g.status}:${g.turn}:${Object.keys(g.gone).join(',')}:${st.confirm ? 1 : 0}:${I.canMove(g, me(ui), t) ? 1 : 0}:${I.canTakeOver(g, me(ui), t) ? 1 : 0}:${I.expiresIn(g, t) < 60e3 ? 1 : 0}`;
  if (g.kind === 'torre') return `${base}:${g.tower.length}:${st.hideTop}:${g.wob}`;
  return `${base}:${g.flips}:${st.pending}:${st.shownUntil > nowMs() ? st.shownKey : -1}`;
}
function render(ui) {
  if (!st.open || !st.ov) return;
  const sc = screenOf(ui);
  if (sc.v === 'none') { close(ui); return; }
  const key = stateKey(ui);
  if (key !== st.key) {
    st.key = key;
    st.petKey = '';
    st.box.innerHTML = view(ui);
    if (sc.v === 'play' && sc.g.kind === 'torre') prepareSwing(ui, sc.g);
  } else {
    const c = st.box.querySelector('[data-ins-count]');
    if (c && sc.g) c.textContent = sc.v === 'waiting' ? `L'invito scade tra ${mmss(I.expiresIn(sc.g, ui.now()))}.` : `L'invito vale ancora ${mmss(I.expiresIn(sc.g, ui.now()))}.`;
    const late = st.box.querySelector('.ins-late');
    if (late && sc.g) late.textContent = `Ferma da un po': si chiude da sola tra ${mmss(I.expiresIn(sc.g, ui.now()))}.`;
  }
  drawPet(ui);
  loopOn(ui);
  // la partita si è fermata da sola: il server la chiude (e dà il premio) appena qualcuno glielo chiede
  if (sc.v === 'end' && !sc.g.result && st.syncAsked !== sc.g.id) { st.syncAsked = sc.g.id; ui.act('insieme.leave', { id: sc.g.id }, true); }
}
// Il biscotto in alto: oscilla sul mio turno, dondola piano sul turno dell'altro.
function prepareSwing(ui, g) {
  const sw = st.ov.querySelector('[data-ins-swing]');
  if (!sw) return;
  const n = g.tower.length;
  if (st.hideTop || st.fx.length || I.statusOf(g, ui.now()) !== 'gioco') { sw.innerHTML = ''; return; }
  const mine = myTurn(ui, g);
  sw.innerHTML = swingMarkup(n, g.tower[n - 1].w, !mine);
  if (mine) {
    const k = `${g.id}:${n}`;
    if (st.swingFor !== k) { st.swingFor = k; st.t0 = nowMs() + 300; }
    const bob = sw.querySelector('[data-ins-bob]');
    if (bob) bob.setAttribute('transform', `translate(${SX(I.swingX(n, phaseNow(n))).toFixed(1)} 0)`);
  } else st.swingFor = '';
}

// ---------- aprire e chiudere ----------
function ensureOverlay(ui) {
  if (st.ov) return;
  const ov = document.createElement('div');
  ov.className = 'ins-ov';
  ov.hidden = true;
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', 'Giochiamo insieme');
  ov.innerHTML = '<div class="ins-box"></div>';
  document.body.appendChild(ov);
  st.ov = ov;
  st.box = ov.firstChild;
  ov.addEventListener('pointerdown', (e) => {
    const field = e.target.closest && e.target.closest('[data-ins-field]');
    if (field) { e.preventDefault(); towerTap(ui); }
  });
  ov.addEventListener('click', (e) => {
    const card = e.target.closest && e.target.closest('[data-ins-card]');
    if (card) { memoryTap(ui, +card.dataset.insCard); return; }
    const b = e.target.closest && e.target.closest('[data-ins]');
    if (!b || b.disabled) return;
    onButton(ui, b);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.open) { st.key = ''; render(ui); } });
}
export function openGame(ui) {
  if (typeof document === 'undefined') return;
  ensureOverlay(ui);
  hidePop();
  if (ui.closeSheet) ui.closeSheet();
  st.open = true; st.key = ''; st.confirm = false;
  st.ov.hidden = false;
  render(ui);
  clearInterval(st.timer);
  st.timer = setInterval(() => { if (st.open && !document.hidden) render(ui); }, 1000);
}
function close(ui) {
  st.open = false;
  if (st.ov) st.ov.hidden = true;
  clearInterval(st.timer); st.timer = null;
  if (st.raf) cancelAnimationFrame(st.raf);
  st.raf = 0; st.fx = []; st.hideTop = 0; st.holdUntil = 0; st.swingFor = ''; st.confirm = false; st.sending = false; st.pending = null;
  if (ui && ui.wake) ui.wake(300);
}

async function onButton(ui, b) {
  const a = b.dataset.ins, g = gameNow(ui);
  ui.sfx.tap();
  if (a === 'x') {
    const sc = screenOf(ui);
    if (sc.v === 'play' && I.statusOf(sc.g, ui.now()) === 'gioco') { st.confirm = true; st.key = ''; render(ui); return; }
    if (sc.v === 'waiting') { await ui.act('insieme.leave', { id: sc.g.id }, true); close(ui); return; }
    close(ui); return;
  }
  if (a === 'stay') { st.confirm = false; st.key = ''; render(ui); return; }
  if (a === 'close') { close(ui); return; }
  if (a === 'lobby') { close(ui); openLobby(ui); return; }
  if (a === 'leave') {
    st.confirm = false;
    const r = g ? await ui.act('insieme.leave', { id: g.id }, true) : null;
    if (r && r.ended && r.score > 0 && st.open) { st.key = ''; render(ui); return; } // da soli: si vede com'è andata
    close(ui); return;
  }
  if (a === 'cancel') { await ui.act('insieme.leave', { id: +b.dataset.id }, true); close(ui); return; }
  if (a === 'decline') { st.dismissed.add(+b.dataset.id); await ui.act('insieme.leave', { id: +b.dataset.id }, true); close(ui); return; }
  if (a === 'join' || a === 'rejoin') {
    b.disabled = true;
    const r = await ui.act('insieme.join', { id: +b.dataset.id }, true);
    if (!r || !r.ok) { st.say = { text: (r && r.say) || 'Non ci sono riuscito.', until: nowMs() + 2500 }; }
    else ui.sfx.happy();
    st.key = ''; render(ui); return;
  }
  if (a === 'again') { b.disabled = true; await invite(ui, b.dataset.kind, !!b.dataset.solo); }
}

async function invite(ui, kind, solo) {
  st.result = null; st.fx = []; st.hideTop = 0; st.holdUntil = 0; st.landN = 0; st.shownUntil = 0;
  const r = await ui.act('insieme.invite', { kind, solo: !!solo }, true);
  if (!r || !r.ok) {
    const msg = (r && r.say) || 'Adesso non si può: riprova tra poco.';
    if (st.open) { st.say = { text: msg, until: nowMs() + 2600 }; drawPet(ui, true); st.key = ''; render(ui); }
    else ui.say(msg);
    if (r && r.busy) openGame(ui);
    return;
  }
  ui.sfx.happy();
  openGame(ui);
}

// ---------- il foglio dei giochi ----------
function lobbyHtml(ui) {
  const s = ui.s, t = ui.now(), pid = me(ui), esc = ui.esc;
  const P = partnerOf(ui), two = !!P;
  const g = gameNow(ui), inv = I.inviteFor(s, pid, t), best = I.bestOf(s), left = I.coinsLeft(s, t);
  let head = '';
  if (inv) head = `<div class="ins-banner"><span><b style="color:${colorOf(ui, inv.host)}">${nameOf(ui, inv.host)}</b> ti ha invitato ${I.GAMES[inv.kind].to}!</span><button type="button" class="btn" data-insl="join" data-id="${inv.id}">Gioco!</button></div>`;
  else if (g && I.isOpen(g, t) && (I.inGame(g, pid) || g.host === pid)) head = `<div class="ins-banner"><span>${g.status === 'invito' ? 'Il tuo invito aspetta una risposta.' : `C'è una partita in corso: ${ui.esc(I.GAMES[g.kind].label)}.`}</span><button type="button" class="btn" data-insl="resume">Torna</button></div>`;
  else if (g && I.isOpen(g, t)) head = `<div class="ins-banner"><span>${nameOf(ui, g.host)} sta giocando ${I.GAMES[g.kind].to}. Aspetta che finisca, poi tocca a voi due!</span></div>`;
  const card = (k, art) => {
    const G = I.GAMES[k];
    const rec = k === 'torre' ? (best.torre ? `Record di coppia: <b>${best.torre}</b> biscotti` : 'Ancora nessun record: il primo è vostro!')
      : (best.memory ? `Record di coppia: <b>${best.memory}</b> turni` : 'Ancora nessun record: il primo è vostro!');
    const solo = k === 'torre' ? (best.torreSolo ? ` · allenamento ${best.torreSolo}` : '') : (best.memorySolo ? ` · allenamento ${best.memorySolo} turni` : '');
    const btns = two
      ? `<button type="button" class="btn" data-insl="invite" data-kind="${k}">Invita ${nameOf(ui, P)}</button><button type="button" class="btn alt" data-insl="solo" data-kind="${k}">Allenamento</button>`
      : `<button type="button" class="btn" data-insl="solo" data-kind="${k}">Allenamento</button>`;
    return `<div class="ins-game">${art}<div><b>${esc(G.label)}</b><small>${esc(G.desc)}</small><small class="ins-r">${rec}${solo}</small><div class="ins-gb">${btns}</div></div></div>`;
  };
  const note = two ? `Uno invita, l'altro risponde dal suo telefono, e si gioca a turno. ${petName(ui)} fa il tifo per voi.`
    : 'Nel nido per ora ci sei solo tu: fai un allenamento (premi più piccoli). Quando arriva l\'altra persona, giocherete in due!';
  const today = left.all > 0 ? `Oggi ci sono ancora <b>${left.all}</b> zampette da vincere${two ? '' : ` (in allenamento al massimo ${left.solo})`}.` : 'Le zampette di oggi le avete già vinte tutte: si gioca per il record!';
  return `<h2>Giochiamo insieme</h2><p class="muted">${note}</p>${head}
    <div class="ins-games">${card('torre', `<span class="ins-art">${ICON}</span>`)}${card('memory', `<span class="ins-art">${MEMORY_ICON}</span>`)}</div>
    <p class="muted ins-today">${PAW} ${today}</p>`;
}
export function openLobby(ui) {
  if (!ui.s || !ui.me) return;
  if (!petReadyFor(ui)) { ui.say(ui.s.pet && ui.s.pet.away ? 'È fuori: giocate quando torna.' : 'Prima deve nascere.'); return; }
  ui.openSheet(lobbyHtml(ui), 'insieme');
  const body = $('sheetBody');
  if (!body) return;
  body.querySelectorAll('[data-insl]').forEach(b => b.addEventListener('click', async () => {
    ui.sfx.tap();
    const a = b.dataset.insl;
    if (a === 'resume') { openGame(ui); return; }
    if (a === 'join') {
      b.disabled = true;
      const r = await ui.act('insieme.join', { id: +b.dataset.id }, true);
      if (r && r.ok) { ui.sfx.happy(); openGame(ui); } else { ui.closeSheet(); ui.say((r && r.say) || 'L\'invito non c\'è più.'); }
      return;
    }
    b.disabled = true;
    ui.closeSheet();
    await invite(ui, b.dataset.kind, a === 'solo');
  }));
}

// ---------- l'avviso nella stanza ----------
function hidePop() {
  clearTimeout(st.popTimer);
  if (st.pop) { st.pop.remove(); st.pop = null; }
  st.popId = null;
}
function showPop(ui, html, color, goLabel, onGo, noLabel, onNo, id) {
  const stage = $('stage');
  if (!stage) return;
  hidePop();
  const el = document.createElement('div');
  el.className = 'ins-pop';
  el.setAttribute('role', 'status');
  el.style.setProperty('--c', color || '#ff8fa8');
  el.innerHTML = `<span class="ins-pa">${ICON}</span><span class="ins-pt2">${html}</span>
    <span class="ins-pb"><button type="button" class="btn" data-pop="go">${ui.esc(goLabel)}</button>${noLabel ? `<button type="button" class="btn alt" data-pop="no">${ui.esc(noLabel)}</button>` : ''}</span>
    <button type="button" class="ins-px" data-pop="x" aria-label="Chiudi">×</button>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pop]');
    if (!b) return;
    ui.sfx.tap();
    const k = b.dataset.pop;
    if (id != null) st.dismissed.add(id);
    hidePop();
    if (k === 'go') onGo();
    else if (k === 'no' && onNo) onNo();
  });
  stage.appendChild(el);
  st.pop = el; st.popId = id;
  st.popTimer = setTimeout(hidePop, 60000);
}
function showInvitePop(ui, g) {
  if (st.open || st.dismissed.has(g.id) || st.popId === g.id) return;
  ui.sfx.ding();
  showPop(ui, `<b>${nameOf(ui, g.host)}</b> ti invita a giocare ${I.GAMES[g.kind].to}!`, colorOf(ui, g.host), 'Gioco!',
    async () => {
      const r = await ui.act('insieme.join', { id: g.id }, true);
      if (r && r.ok) { ui.sfx.happy(); openGame(ui); } else ui.say((r && r.say) || 'L\'invito non c\'è più.');
    }, 'Non ora', () => ui.act('insieme.leave', { id: g.id }, true), g.id);
}

// ---------- il Diario ----------
function diaryHtml(ui) {
  const b = I.bestOf(ui.s), p = I.playedOf(ui.s), L = I.lastOf(ui.s);
  const rows = [
    ['La torre di biscotti', b.torre ? `${b.torre} biscotti` : '—', b.torreSolo ? `allenamento ${b.torreSolo}` : '', p.torre],
    ['Memory a due', b.memory ? `${b.memory} turni` : '—', b.memorySolo ? `allenamento ${b.memorySolo} turni` : '', p.memory],
  ].map(([l, r, s2, n]) => `<div class="gd-row"><div><b>${l}</b><small>Record di coppia: ${r}${s2 ? ` · ${s2}` : ''} · ${n} ${n === 1 ? 'partita' : 'partite'}</small></div></div>`).join('');
  const last = L && L.score > 0 ? `<p class="muted">L'ultima: ${L.kind === 'torre' ? `una torre di ${L.score} biscotti` : L.complete ? `memory in ${L.turns} turni` : `${L.pairs} coppie al memory`}${L.duo ? ', in due' : ', in allenamento'}.</p>` : '';
  return `<div class="gd-list">${rows}</div>${last}`;
}

// ---------- CSS ----------
const CSS = `
.ins-ov { position: fixed; inset: 0; z-index: 50; background: radial-gradient(circle at 50% 24%, #fff8e9 0%, #ffe9e5 58%, #e9c7d1 100%); color: ${INK};
  display: flex; justify-content: center; animation: insIn .22s ease-out; -webkit-user-select: none; user-select: none; }
.ins-ov::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .35; background: radial-gradient(circle, #fff 0 1px, transparent 1.5px) 0 0 / 34px 38px; }
.ins-ov[hidden] { display: none; }
@keyframes insIn { from { opacity: 0; transform: scale(.98); } }
.ins-box { width: 100%; max-width: 500px; height: 100%; display: flex; flex-direction: column; gap: 8px;
  padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px calc(env(safe-area-inset-bottom, 0px) + 12px); box-sizing: border-box; }
.ins-top { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.ins-top > b { font: 600 22px/1.1 Fredoka, Nunito, sans-serif; flex: 1; }
.ins-score { display: inline-flex; align-items: center; gap: 6px; background: #fffaf3; border: 1px solid #ead7cd; border-radius: 99px; padding: 4px 12px; font: 700 20px Fredoka, Nunito, sans-serif; box-shadow: 0 3px 0 #e6cfc9; }
.ins-score small { font: 800 12px Nunito, sans-serif; color: #6b5674; }
.ins-x { width: 42px; height: 42px; border: 0; border-radius: 50%; background: #fff; font-size: 24px; line-height: 1; color: #6b5674; box-shadow: 0 3px 0 #efdbe3; flex: none; }
.ins-who { display: flex; gap: 8px; flex-wrap: wrap; }
.ins-chip { display: inline-flex; align-items: center; gap: 6px; background: #fff; border-radius: 99px; padding: 3px 12px 3px 3px; font-weight: 800; font-size: 14px; border: 2px solid transparent; transition: border-color .2s, transform .2s; }
.ins-chip i { width: 26px; height: 26px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-style: normal; font-size: 13px; }
.ins-chip em { font-style: normal; font-size: 11px; background: var(--c); color: #fff; border-radius: 99px; padding: 1px 7px; }
.ins-chip.on { border-color: var(--c); transform: scale(1.04); animation: insGlow 1.6s ease-in-out infinite; }
.ins-chip.gone { opacity: .45; }
@keyframes insGlow { 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 25%, transparent); } }
.ins-field { position: relative; flex: 1; min-height: 0; border-radius: 26px; overflow: hidden; border: 1px solid #e8d0ca; box-shadow: inset 0 0 0 3px rgba(255,255,255,.82), 0 5px 0 #e0c4c3, 0 12px 25px rgba(75,41,66,.12); }
.ins-field.tw { background: linear-gradient(180deg, #cfe0ff 0%, #e9e4ff 45%, #fff1f5 100%); touch-action: manipulation; cursor: pointer; }
.ins-field.mm { background: radial-gradient(circle at 50% 25%, #fffdf7, #ffe9ec 82%); display: flex; }
.ins-field.ins-calm { background: radial-gradient(circle at 50% 70%, #fff 0%, #ffe9f0 60%, #ffd9e4 100%); display: grid; place-items: end center; flex: 1 1 40%; }
.ins-tw { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ins-cam, .ins-far { transition: transform .55s cubic-bezier(.3,.9,.4,1); }
.ins-stack { transform-box: view-box; }
.ins-wob { animation: insWob 1.1s ease-in-out infinite; }
@keyframes insWob { 25% { transform: rotate(-1.3deg); } 75% { transform: rotate(1.3deg); } }
.ins-shake { animation: insFall 1.2s ease-in forwards; }
@keyframes insFall { 15% { transform: rotate(-3deg); } 35% { transform: rotate(3deg); } 60% { transform: rotate(-2deg); } 100% { transform: rotate(0); } }
.ins-land { animation: insLand .32s ease-out; transform-box: view-box; }
@keyframes insLand { 30% { transform: scale(1.06, .82); } 70% { transform: scale(.98, 1.04); } }
.ins-idle { animation: insIdle 2.4s ease-in-out infinite; transform-box: view-box; }
@keyframes insIdle { 0%, 100% { transform: translateX(-14px); } 50% { transform: translateX(14px); } }
.ins-arrow { animation: insArrow .8s ease-in-out infinite; }
@keyframes insArrow { 50% { transform: translateY(5px); } }
.ins-ptext { animation: insPText 1s ease-out forwards; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes insPText { 0% { transform: scale(.4); opacity: 0; } 20% { transform: scale(1.15); opacity: 1; } 100% { transform: translateY(-34px); opacity: 0; } }
.ins-pet { position: absolute; left: 4px; bottom: 4px; width: 88px; height: 88px; pointer-events: none; }
.ins-pet svg { width: 100%; height: 100%; display: block; overflow: visible; }
.ins-pet.hop svg { animation: insHop .5s ease-out; }
.ins-pet.shiver svg { animation: insShiver .25s linear infinite; }
@keyframes insHop { 40% { transform: translateY(-12px); } }
@keyframes insShiver { 50% { transform: translateX(1.5px); } }
.ins-pet.big { position: relative; left: auto; bottom: auto; width: 150px; height: 150px; margin-bottom: 8px; }
.ins-pet.small { position: relative; left: auto; bottom: auto; width: 64px; height: 64px; flex: none; }
.ins-say { position: absolute; left: 70%; bottom: 82%; white-space: nowrap; background: #fff; border-radius: 14px; padding: 5px 11px; font: 800 14px Nunito, sans-serif;
  box-shadow: 0 3px 0 rgba(43,24,56,.12); animation: insSay .25s ease-out; z-index: 2; }
.ins-pet.big .ins-say { left: 50%; transform: translateX(-50%); bottom: 100%; }
@keyframes insSay { from { transform: scale(.6); opacity: 0; } }
.ins-pet.big .ins-say { animation: none; }
.ins-sweat { animation: insSweat 1.2s ease-in infinite; }
@keyframes insSweat { 70% { opacity: 1; } 100% { transform: translateY(8px); opacity: 0; } }
.ins-foot { display: flex; align-items: center; gap: 8px; min-height: 54px; }
.ins-ft { flex: 1; }
.ins-ft p { margin: 0; font-size: 15px; line-height: 1.3; font-weight: 700; text-align: center; }
.ins-foot .ins-pet.small + .ins-ft p { text-align: left; }
.ins-ft small { display: block; color: #6b5674; font-weight: 700; font-size: 13px; }
.ins-ft .ins-late { text-align: center; margin-top: 2px; }
.ins-mine { color: #e23d78; animation: insPulse 1.4s ease-in-out infinite; }
@keyframes insPulse { 50% { transform: scale(1.03); } }
.ins-confirm { display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 800; }
.ins-confirm .btn { min-height: 42px; padding: 0 16px; }
.ins-grid { flex: 1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 10px; }
.ins-card { border: 0; padding: 0; background: none; perspective: 700px; min-height: 0; touch-action: manipulation; }
.ins-in { position: relative; display: block; width: 100%; height: 100%; transition: transform .38s cubic-bezier(.3,1.35,.5,1); transform-style: preserve-3d; }
.ins-card.up .ins-in { transform: rotateY(180deg); }
.ins-f { position: absolute; inset: 0; border-radius: 14px; display: grid; place-items: center; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.ins-back { background: radial-gradient(circle at 30% 25%, #f8b8c5, #de8fac 60%, #bd7196); box-shadow: inset 0 0 0 3px #fff8ef, inset 0 0 0 5px rgba(118,58,98,.3), 0 4px 0 #b97596, 0 8px 10px rgba(93,46,78,.15); color: rgba(255,255,255,.88);
  background-image: radial-gradient(circle, rgba(255,255,255,.25) 1.6px, transparent 2px), radial-gradient(circle at 30% 25%, #f8b8c5, #de8fac 60%, #bd7196); background-size: 12px 12px, 100% 100%; }
.ins-back svg { width: 52%; max-height: 60%; }
.ins-card:active:not(.up) .ins-back { transform: scale(.95); }
.ins-front { background: radial-gradient(circle at 40% 24%, #fffefa, #fff4f1); transform: rotateY(180deg); box-shadow: inset 0 0 0 3px #f6e7ee, inset 0 0 0 5px rgba(221,175,185,.24), 0 4px 0 #efdbe3, 0 8px 10px rgba(93,46,78,.12); }
.ins-front svg { width: 78%; height: 78%; }
.ins-card.found .ins-front { box-shadow: inset 0 0 0 3px var(--fc), 0 4px 0 var(--fc); background: color-mix(in srgb, var(--fc) 9%, #fff); }
.ins-fh { position: absolute; right: 4px; top: 3px; font-style: normal; }
.ins-fh svg { width: 16px; height: 13px; }
.ins-card.miss .ins-in { animation: insMiss .45s ease-in-out .2s; }
@keyframes insMiss { 20% { transform: rotateY(180deg) translateX(-5px); } 40% { transform: rotateY(180deg) translateX(5px); } 60% { transform: rotateY(180deg) translateX(-4px); } 80% { transform: rotateY(180deg) translateX(3px); } }
.ins-card.pop .ins-in { animation: insPair .5s ease-out .15s; }
@keyframes insPair { 50% { transform: rotateY(180deg) scale(1.12); } }
.ins-card-msg { background: linear-gradient(150deg, #fffcf6, #fff0e8); border: 1px solid #e9d4c9; border-radius: 24px; padding: 16px 16px 14px; box-shadow: 0 5px 0 #e3c9c3; text-align: center; }
.ins-card-msg h3 { margin: 0 0 6px; font: 600 22px/1.15 Fredoka, Nunito, sans-serif; }
.ins-card-msg p { margin: 0 0 6px; font-size: 15px; line-height: 1.35; }
.ins-btns { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 10px; }
.ins-btns .btn { min-height: 46px; padding: 0 18px; }
.ins-rec { display: inline-block; background: #ffc23d; border-radius: 99px; padding: 3px 12px; font-weight: 800; animation: insPulse 1.4s ease-in-out infinite; }
.ins-coins { display: inline-flex; align-items: center; gap: 5px; color: #a86a00; font-weight: 800; font-size: 17px; }
.ins-mini { position: absolute; top: 14px; bottom: 10px; left: 26%; right: 6%; }
.ins-mini svg { width: 100%; height: 100%; display: block; }
.ins-mini.mm { display: grid; place-items: center; }
.ins-mg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; width: min(100%, 230px); }
.ins-mg span { aspect-ratio: 1; background: #fff; border-radius: 10px; box-shadow: inset 0 0 0 2.5px var(--fc, #efdbe3); display: grid; place-items: center; }
.ins-mg span.off { background: #ff8fa8; opacity: .5; }
.ins-mg svg { width: 74%; height: 74%; }
.ins-hero { position: absolute; top: 12%; left: 50%; width: 38%; max-width: 170px; transform: translateX(-50%); animation: insFloat 3s ease-in-out infinite; }
.ins-hero svg { width: 100%; height: auto; display: block; filter: drop-shadow(0 8px 0 rgba(43,24,56,.08)); }
@keyframes insFloat { 50% { transform: translateX(-50%) translateY(-8px) rotate(-3deg); } }
.ins-field.ins-calm:has(.ins-mini) .ins-pet.big { width: 110px; height: 110px; margin-right: 58%; }
.ins-dots { position: absolute; top: 52%; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; }
.ins-dots i { width: 14px; height: 14px; border-radius: 50%; background: #ff8fa8; animation: insDot 1.2s ease-in-out infinite; }
.ins-dots i:nth-child(2) { animation-delay: .2s; } .ins-dots i:nth-child(3) { animation-delay: .4s; }
@keyframes insDot { 40% { transform: translateY(-10px); opacity: 1; } 0%, 80%, 100% { opacity: .45; } }
.ins-pt { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; pointer-events: none; animation: insPt .85s ease-out forwards; }
.ins-pt.heart { background: var(--c); clip-path: path('M7 13 C-1 7 1 1 7 4.5 C13 1 15 7 7 13Z'); }
.ins-pt.star { background: var(--c); clip-path: polygon(50% 0, 62% 36%, 100% 38%, 70% 60%, 80% 100%, 50% 76%, 20% 100%, 30% 60%, 0 38%, 38% 36%); }
@keyframes insPt { from { transform: translate(0, 0) scale(.4); opacity: 1; } to { transform: translate(var(--dx), var(--dy)) scale(1.1); opacity: 0; } }
.ins-pop { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 6; background: #fff; border-radius: 20px; padding: 10px 12px; display: grid;
  grid-template-columns: 40px 1fr 34px; align-items: center; gap: 4px 10px; box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 3px solid var(--c); animation: insPop .4s cubic-bezier(.3,1.4,.5,1); }
@keyframes insPop { from { transform: translateY(-16px) scale(.96); opacity: 0; } }
.ins-pa svg { width: 40px; height: 40px; display: block; animation: insHop 1.2s ease-in-out infinite; }
.ins-pt2 { font-size: 15px; line-height: 1.3; font-weight: 700; }
.ins-pb { grid-column: 2 / 4; display: flex; gap: 8px; }
.ins-pb .btn { min-height: 40px; padding: 0 16px; font-size: 15px; }
.ins-px { grid-row: 1; grid-column: 3; border: 0; background: #f7f1fa; width: 34px; height: 34px; border-radius: 50%; font-size: 18px; color: #6b5674; padding: 0; }
#sheet[data-kind="insieme"] .ins-games { display: grid; gap: 10px; margin: 10px 0 6px; }
.ins-game { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: start; background: linear-gradient(150deg, #fffdf7, #ffebe5); border: 1px solid #ead4cc; border-radius: 20px; padding: 12px; box-shadow: 0 3px 0 #e1c8c3, 0 8px 14px rgba(79,43,69,.08); }
.ins-art { width: 64px; height: 64px; border-radius: 18px; background: #ffe9d6; display: grid; place-items: center; }
.ins-game:nth-child(2) .ins-art { background: #ffe1e8; }
.ins-art svg { width: 52px; height: 52px; }
.ins-game b { font: 600 19px/1.15 Fredoka, Nunito, sans-serif; display: block; }
.ins-game small { display: block; color: #6b5674; font-size: 14px; line-height: 1.3; margin-top: 2px; }
.ins-game .ins-r { color: ${INK}; font-weight: 700; margin-top: 4px; }
.ins-gb { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ins-gb .btn { min-height: 42px; padding: 0 16px; font-size: 15px; }
.ins-banner { display: flex; align-items: center; gap: 10px; background: #fff0c2; border-radius: 16px; padding: 10px 12px; font-weight: 700; margin: 8px 0; }
.ins-banner span { flex: 1; line-height: 1.3; }
.ins-banner .btn { min-height: 40px; padding: 0 16px; }
.ins-today { display: flex; align-items: center; gap: 6px; color: #a86a00 !important; }
@media (max-height: 640px) { .ins-pet { width: 70px; height: 70px; } .ins-pet.big { width: 110px; height: 110px; } .ins-top > b { font-size: 19px; } }
@media (prefers-reduced-motion: reduce) { .ins-idle, .ins-wob, .ins-chip.on, .ins-mine, .ins-rec, .ins-dots i, .ins-pa svg { animation: none; } }
`;

export default {
  id: 'insieme',
  games: [{ id: 'insieme', label: 'Giochiamo insieme', desc: 'Torre di biscotti e memory, a turno dai vostri due telefoni.', icon: ICON, start(ui) { start(ui); } }],
  install(ui) {
    st.ui = ui;
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.id = 'insieme-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openInsieme = () => start(ui);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok || !ui.me) return;
    const pid = me(ui), g = gameNow(ui);
    const type = ev.type === 'insieme.invite' && r.joined ? 'insieme.join' : ev.type; // vi siete invitati nello stesso momento
    if (type === 'insieme.invite') {
      if (!mine && r.mode === 'duo' && r.guest === pid && g && g.id === r.id) {
        if (st.open) { ui.sfx.ding(); st.key = ''; render(ui); } else showInvitePop(ui, g);
      }
      return;
    }
    if (type === 'insieme.join') {
      if (!mine && g && g.id === r.id) {
        if (st.open) { ui.sfx.happy(); react(ui, 'love', 1200, r.rejoined ? 'Di nuovo in due!' : 'Si gioca!'); st.key = ''; render(ui); }
        else if (g.host === pid && !r.rejoined) showPop(ui, `<b>${nameOf(ui, ev.by)}</b> è qui: si gioca ${I.GAMES[g.kind].to}!`, colorOf(ui, ev.by), 'Vai!', () => openGame(ui));
        else if (r.rejoined) ui.toastBy(ev.by, 'è di nuovo in partita');
      }
      return;
    }
    if (type === 'insieme.leave') {
      if (mine) return;
      if (st.popId === r.id) hidePop();
      if (st.open) {
        if (r.left) st.say = { text: `${ui.player(ev.by).name} ha lasciato la partita: continua tu!`, until: nowMs() + 2600 };
        st.key = ''; render(ui);
      } else if (r.why === 'no' && g && g.host === pid) ui.toastBy(ev.by, 'ora non può giocare: riprovate più tardi');
      return;
    }
    if (type === 'insieme.drop') {
      if (mine || !st.open || !g || g.id !== r.id || g.kind !== 'torre') { if (st.open && !mine) { st.key = ''; render(ui); } return; }
      const n = r.n, top = g.tower[n - 1];
      if (!top) { st.key = ''; render(ui); return; }
      const o = r.fell ? { x: r.x, perfect: false, cut: 0, block: null } : { x: r.x, perfect: !!r.perfect, cut: r.cut || 0, combo: r.combo || 0, block: { x: r.bx, w: r.bw }, wobble: !!r.wobble };
      startDrop(ui, g, n, o, ev.by);
      return;
    }
    if (type === 'insieme.flip') {
      if (mine) return;
      if (!st.open) return;
      if (r.first) ui.sfx.tap();
      afterFlip(ui, r, ev.by);
    }
  },
  frame(ui) {
    const t = nowMs();
    if (t - st.lastPoll < 700) return false;
    st.lastPoll = t;
    if (!ui.s || !ui.me || st.open) return false;
    const inv = I.inviteFor(ui.s, me(ui), ui.now());
    if (inv && !st.dismissed.has(inv.id) && st.popId !== inv.id && !document.hidden) showInvitePop(ui, inv);
    else if (st.pop && st.popId != null && !inv) hidePop();
    return false;
  },
  diaryTiles(ui) {
    if (!ui.s || !ui.s.pet || !ui.me) return [];
    const b = I.bestOf(ui.s);
    return [{ id: 'insieme', label: 'Insieme', count: b.torre ? `Torre ${b.torre}` : b.memory ? `Memory ${b.memory}` : 'Nuovo', icon: TILE_ICON, section: 'insieme',
      open: 'insieme', openLabel: 'Giochiamo insieme', empty: 'Ancora nessuna partita: dal menu Gioca, Giochiamo insieme.' }];
  },
  diary(ui) { return ui.s && ui.s.pet ? diaryHtml(ui) : ''; },
};

// Dal menu Gioca, dalla guida, dal Diario: se c'è già una partita (o un invito) mia, ci si torna; altrimenti il foglio dei giochi.
function start(ui) {
  if (!ui.s || !ui.me) return;
  if (ui.lockGate && ui.lockGate('insieme')) return; // livelli (js/ui/levels.js): ancora chiusa, si vede il lucchetto
  const sc = screenOf(ui);
  if (sc.v === 'invited' || sc.v === 'waiting' || sc.v === 'play' || sc.v === 'gone') { openGame(ui); return; }
  openLobby(ui);
}
