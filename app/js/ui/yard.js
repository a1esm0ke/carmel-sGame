// Modulo "yard": l'interfaccia del cortile (tappa 22). Regole in js/features/yard.js, scena in js/art.js (yardMarkup).
// - La porticina nella colonna di destra: "Esci in cortile" / "Torna in casa". Il posto è di tutti e due:
//   quando cambia (da questo telefono o dall'altro) il cucciolo esce da un lato e rientra dall'altro.
// - Altalena (tocca per spingere; se spingete in due va più in alto), piscinetta, sabbiera, animaletti da salutare.
// - Batteria: frame() ritorna true solo mentre qualcosa si muove (passeggiatina, altalena, tuffo, buca);
//   nuvole, acqua, girandole e animaletti sono animazioni CSS (classi yd-* in css/style.css).
import * as YD from '../features/yard.js';
import * as H from '../features/home.js';
import * as R from '../rarity.js';

const INK = '#2b1838';
const SW = H.YARD.swing, POOL = H.YARD.pool, SAND = H.YARD.sand;
const SEAT_LIFT = 470 - SW.seat;            // quanto sta in alto il cucciolo seduto sull'altalena
const st = {
  ui: null, btn: null, swingG: null, front: null, frontKey: '',
  move: null, then: null,                  // la passeggiatina da un posto all'altro
  onSwing: false, toSwing: false, petTf: false, lastSay: 0, lastAngle: 0,
  act: null,                               // { kind: 'pool' | 'sand', phase, ... }
  lift: 0, ownBusy: false,
  tapped: {}, gone: {},                    // animaletti appena toccati
  nextLook: 0, lastPlace: null, lastSlot: -1,
};
const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sheetOpen = () => { const el = $('sheet'); return !!(el && !el.hidden); };

const DOOR_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 35 V12 Q9 5 16 5 H24 Q31 5 31 12 V35Z" fill="#c98a5a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 15 Q14 10 20 10 Q26 10 26 15 V20 H14Z" fill="#bfe4ff"/><circle cx="26.5" cy="24" r="1.8" fill="#ffc23d"/><path d="M4 35 H36" stroke="#5fb84a" stroke-width="3" stroke-linecap="round"/><path d="M33 9 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z" fill="#ffc23d"/></svg>`;
const HOUSE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 19 L20 7 L34 19" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 17 V33 H30 V17" fill="#ffe0cc" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M17 33 V25 H23 V33" fill="#c98a5a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path transform="translate(20 20) scale(.5)" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="#ff8fa8"/></svg>`;
export const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e3f6ea"/><path d="M6 30 h28" stroke="#5fb84a" stroke-width="3" stroke-linecap="round"/><path d="M9 30 V18 l3 -3 3 3 V30 M18 30 V18 l3 -3 3 3 V30 M27 30 V18 l3 -3 3 3 V30" fill="#fff6e6" stroke="#c9a46a" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 12 q4 -5 8 0 q-4 3 -8 0z" fill="#ff8fa8"/><path d="M14 10 v4" stroke="${INK}" stroke-width="1.2"/></svg>`;

// ---------- gli animaletti ----------
function visitorArt(v) {
  const f = v.flip ? ' scale(-1 1)' : '';
  const k = v.kind;
  if (k === 'farfalla') {
    const c = ['#ff8fa8', '#ffc23d', '#8fd0ff', '#b48ae6'][v.seed % 4];
    return `<g class="yd-drift"><g transform="translate(${v.x} ${v.y})${f}">
      <g class="yd-flutter"><path d="M0 0 C-12 -16 -22 -6 -14 2 C-20 8 -10 14 0 4Z" fill="${c}" stroke="${INK}" stroke-width="1.3"/><path d="M0 0 C12 -16 22 -6 14 2 C20 8 10 14 0 4Z" fill="${c}" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="-9" cy="-4" r="2.2" fill="#fff" opacity=".8"/><circle cx="9" cy="-4" r="2.2" fill="#fff" opacity=".8"/></g>
      <path d="M0 -6 V8" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M0 -6 q-3 -6 -6 -7 M0 -6 q3 -6 6 -7" stroke="${INK}" stroke-width="1" fill="none"/></g></g>`;
  }
  if (k === 'lucciole') {
    return `<g class="yd-drift">${[[0, 0], [24, -14], [46, 6], [-22, 14], [12, 22], [60, -20]].map(([dx, dy], i) => `<g class="yd-blink" style="animation-delay:${(i * .37).toFixed(2)}s"><circle cx="${v.x + dx}" cy="${v.y + 40 + dy}" r="6" fill="#fff6a8" opacity=".35"/><circle cx="${v.x + dx}" cy="${v.y + 40 + dy}" r="2.2" fill="#fffbd0"/></g>`).join('')}</g>`;
  }
  if (k === 'scoiattolo') {
    return `<g transform="translate(${v.x} ${v.y})${f}"><g class="yd-hop">
      <path d="M8 -4 C24 -6 26 -30 14 -36 C6 -40 2 -32 8 -28 C14 -24 12 -14 6 -10Z" fill="#d9783a" stroke="${INK}" stroke-width="1.4"/>
      <ellipse cx="-2" cy="-8" rx="10" ry="8" fill="#e8894a" stroke="${INK}" stroke-width="1.4"/><ellipse cx="-2" cy="-6" rx="5" ry="4" fill="#ffe0c0"/>
      <circle cx="-9" cy="-17" r="7" fill="#e8894a" stroke="${INK}" stroke-width="1.4"/><path d="M-11 -23 l-1 -6 4 4z" fill="#e8894a" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="-12" cy="-18" r="1.4" fill="${INK}"/><circle cx="-16" cy="-15" r="1.2" fill="${INK}"/><ellipse cx="-6" cy="-1" rx="3" ry="2" fill="#c96a2a"/></g></g>`;
  }
  if (k === 'passerotto' || k === 'pettirosso') {
    const breast = k === 'pettirosso' ? '#ff6b4a' : '#f3dcc0';
    return `<g transform="translate(${v.x} ${v.y})${f}"><g class="yd-hop">
      <path d="M8 -6 l10 -2 -8 6z" fill="#8a5a3c" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
      <ellipse cx="0" cy="-8" rx="10" ry="8" fill="#b07a4a" stroke="${INK}" stroke-width="1.4"/><ellipse cx="-3" cy="-6" rx="6" ry="5" fill="${breast}"/>
      <circle cx="-7" cy="-15" r="5.6" fill="#b07a4a" stroke="${INK}" stroke-width="1.4"/><circle cx="-9" cy="-16" r="1.3" fill="${INK}"/>
      <path d="M-12 -15 l-5 1.5 5 1.5z" fill="#ffc23d" stroke="${INK}" stroke-width=".8"/><path d="M-2 0 v3 M2 0 v3" stroke="${INK}" stroke-width="1.2"/>
      <path d="M2 -10 q4 -2 6 1" stroke="#7a4e30" stroke-width="1.4" fill="none"/></g></g>`;
  }
  if (k === 'riccio') {
    return `<g transform="translate(${v.x} ${v.y})${f}"><g class="yd-sniff">
      <ellipse cx="0" cy="2" rx="20" ry="4" fill="#000" opacity=".15"/>
      <path d="M-16 0 C-18 -18 0 -26 16 -14 L20 -16 L18 -10 L22 -8 L18 -4 L18 0Z" fill="#8a6a50" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M-10 -14 l-3 -5 M-2 -18 l-1 -6 M6 -18 l2 -6 M12 -14 l4 -4 M-4 -10 l-2 -4 M4 -12 l1 -4" stroke="#5a4030" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M-16 0 C-22 -2 -26 -6 -28 -4 C-26 0 -20 2 -14 2Z" fill="#f0c9a8" stroke="${INK}" stroke-width="1.3"/><circle cx="-28" cy="-4" r="1.8" fill="${INK}"/><circle cx="-19" cy="-5" r="1.3" fill="${INK}"/></g></g>`;
  }
  if (k === 'gufo') {
    return `<g transform="translate(${v.x} ${v.y})"><g class="yd-hop" style="animation-duration:4.5s">
      <ellipse cx="0" cy="-12" rx="13" ry="15" fill="#9a8270" stroke="${INK}" stroke-width="1.5"/><ellipse cx="0" cy="-6" rx="8" ry="8" fill="#d9c8b4"/>
      <path d="M-12 -24 l-2 -8 6 4z M12 -24 l2 -8 -6 4z" fill="#9a8270" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="-5" cy="-18" r="5" fill="#fff6a8" stroke="${INK}" stroke-width="1.2"/><circle cx="5" cy="-18" r="5" fill="#fff6a8" stroke="${INK}" stroke-width="1.2"/>
      <g class="yd-blink" style="animation-duration:5s"><circle cx="-5" cy="-18" r="2.4" fill="${INK}"/><circle cx="5" cy="-18" r="2.4" fill="${INK}"/></g>
      <path d="M-2 -13 l2 3 2 -3z" fill="#ffc23d"/><path d="M-5 3 v3 M5 3 v3" stroke="#ffc23d" stroke-width="2"/></g></g>`;
  }
  // ranocchio
  return `<g transform="translate(${v.x} ${v.y})${f}"><g class="yd-hop" style="animation-duration:2s">
    <ellipse cx="0" cy="-6" rx="12" ry="8" fill="#6fc456" stroke="${INK}" stroke-width="1.4"/><ellipse cx="0" cy="-3" rx="7" ry="4" fill="#c8f0a8"/>
    <circle cx="-6" cy="-14" r="4.4" fill="#6fc456" stroke="${INK}" stroke-width="1.3"/><circle cx="6" cy="-14" r="4.4" fill="#6fc456" stroke="${INK}" stroke-width="1.3"/>
    <circle cx="-6" cy="-14.5" r="1.8" fill="${INK}"/><circle cx="6" cy="-14.5" r="1.8" fill="${INK}"/><path d="M-5 -8 q5 3 10 0" stroke="${INK}" stroke-width="1.2" fill="none"/>
    <path d="M-12 0 q-4 2 -6 0 M12 0 q4 2 6 0" stroke="${INK}" stroke-width="1.4" fill="none"/></g></g>`;
}
const VHIT = { farfalla: [28, 0], lucciole: [50, 40], scoiattolo: [26, -14], passerotto: [22, -10], pettirosso: [22, -10], riccio: [30, -8], gufo: [24, -12], ranocchio: [22, -8] };

// ---------- i tesori della sabbiera: piccole icone ----------
const SAND_ICONS = {
  sassolino: '<ellipse cx="20" cy="24" rx="11" ry="8" fill="#8fd0ff"/><ellipse cx="17" cy="21" rx="4" ry="2" fill="#fff" opacity=".7"/>',
  formina: '<path d="M20 8 L24 17 L33 17 L26 23 L29 32 L20 27 L11 32 L14 23 L7 17 L16 17Z" fill="#ff8fa8" stroke="#2b1838" stroke-width="1.6" stroke-linejoin="round"/>',
  tappo: '<circle cx="20" cy="21" r="11" fill="#ffc23d" stroke="#a86a00" stroke-width="2" stroke-dasharray="3 2"/><circle cx="20" cy="21" r="6" fill="#ffe08a"/>',
  paletta: '<rect x="18" y="6" width="4" height="16" rx="2" fill="#ffc23d"/><path d="M12 22 h16 l-3 12 h-10z" fill="#ff5a5a"/>',
  biglia_az: '<circle cx="20" cy="21" r="11" fill="#3d7bff"/><path d="M14 18 q6 -6 12 0" stroke="#8fd0ff" stroke-width="3" fill="none"/><circle cx="16" cy="16" r="2.4" fill="#fff"/>',
  osso: '<path d="M12 16 a4 4 0 1 1 4 -4 L26 22 a4 4 0 1 1 -2 6 a4 4 0 1 1 -6 -2 L12 18 a4 4 0 1 1 0 -2z" fill="#ff8fa8" stroke="#2b1838" stroke-width="1.4"/>',
  spirale: '<path d="M20 32 C8 30 8 12 20 10 C30 10 30 24 22 24 C16 24 16 16 21 17" fill="#ffe3e8" stroke="#e892b2" stroke-width="2.4" stroke-linecap="round"/>',
  dino_plastica: '<path d="M8 30 V24 Q8 14 18 14 L22 8 Q30 8 30 14 L28 18 Q34 22 32 30 H26 V25 H14 V30Z" fill="#5fb84a" stroke="#2b1838" stroke-width="1.6" stroke-linejoin="round"/><circle cx="25" cy="12" r="1.4" fill="#2b1838"/>',
  anello: '<circle cx="20" cy="25" r="8" fill="none" stroke="#ffc23d" stroke-width="3.4"/><path d="M14 14 h12 l-3 -6 h-6z" fill="#ff5a7a" stroke="#2b1838" stroke-width="1.2"/>',
  argento: '<circle cx="20" cy="21" r="11" fill="#dfe6f2" stroke="#9aa4b4" stroke-width="2.4"/><path d="M20 14 v14 M16 17 h8 M16 25 h8" stroke="#9aa4b4" stroke-width="2"/>',
  chiave_vecchia: '<circle cx="13" cy="15" r="6" fill="none" stroke="#b5763f" stroke-width="3.4"/><path d="M17 19 L30 32 M26 28 l3 -3 M23 25 l3 -3" stroke="#b5763f" stroke-width="3.4" stroke-linecap="round"/>',
  mappa: '<path d="M8 10 L16 7 L24 10 L32 7 V30 L24 33 L16 30 L8 33Z" fill="#fff0c2" stroke="#c9a46a" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 26 q6 -10 14 -6" stroke="#e23d78" stroke-width="1.6" stroke-dasharray="2 2" fill="none"/><path d="M24 15 l4 4 M28 15 l-4 4" stroke="#e23d78" stroke-width="2"/>',
  scrigno: '<rect x="8" y="17" width="24" height="15" rx="2" fill="#c98a4a" stroke="#2b1838" stroke-width="1.6"/><path d="M8 17 Q20 5 32 17Z" fill="#e2b07a" stroke="#2b1838" stroke-width="1.6"/><rect x="18" y="20" width="4" height="5" rx="1" fill="#ffc23d"/><path d="M12 12 l1 -3 1 3 3 1 -3 1 -1 3 -1 -3 -3 -1z" fill="#ffd34d"/>',
};
const sandSvg = (id) => `<svg viewBox="0 0 40 40" aria-hidden="true">${SAND_ICONS[id] || ''}</svg>`;

// ---------- aiuti ----------
const now = (ui) => ui.now();
function petHere(ui) {
  const s = ui.s;
  return !!(s && s.phase === 'pet' && s.pet && !s.pet.away);
}
function takeBusy(ui) {
  const v = ui.view;
  v.yardBusy = true;
  if (!v.busy) { v.busy = true; st.ownBusy = true; }
}
function freeBusy(ui) {
  const v = ui.view;
  v.yardBusy = false;
  if (st.ownBusy) { v.busy = false; st.ownBusy = false; }
}
function clearPetTf(ui) {
  if (st.petTf) { if (!ui.view.capture) ui.G.pet.removeAttribute('transform'); st.petTf = false; }
}
// Ferma tutto quello che il cortile stava facendo fare al cucciolo.
function stopAll(ui) {
  st.act = null; st.onSwing = false; st.toSwing = false;
  st.lift = 0;
  clearPetTf(ui);
  freeBusy(ui);
}
function ensureLayers(ui) {
  const G = ui.G;
  if (!st.swingG || st.swingG.parentNode !== G.items) {
    st.swingG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    st.swingG.setAttribute('class', 'yd-swing');
    st.swingG.innerHTML = `<path d="M${SW.x - 26} ${SW.y + 2} V${SW.seat} M${SW.x + 26} ${SW.y + 2} V${SW.seat}" stroke="#8a6a4a" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="${SW.x}" cy="${SW.seat + 12}" rx="30" ry="4" fill="#000" opacity=".1"/>
      <rect x="${SW.x - 34}" y="${SW.seat - 4}" width="68" height="10" rx="4" fill="#ff8fa8" stroke="#e86f8f" stroke-width="2"/>
      <path d="M${SW.x - 26} ${SW.seat - 2} h52" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>
      <circle cx="${SW.x - 26}" cy="${SW.y + 3}" r="3" fill="#8a6a4a"/><circle cx="${SW.x + 26}" cy="${SW.y + 3}" r="3" fill="#8a6a4a"/>`;
    G.items.insertBefore(st.swingG, G.items.firstChild);
    st.swingG.style.display = 'none';
  }
  if (!st.front || st.front.parentNode !== G.fx) {
    st.front = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    G.fx.insertBefore(st.front, G.fx.firstChild);
    st.frontKey = '';
  }
}
function setFront(kind) {
  const key = kind || '';
  if (key === st.frontKey || !st.front) return;
  st.frontKey = key;
  const A = st.ui.A;
  st.front.innerHTML = kind === 'pool' ? `<g transform="translate(${POOL.x} ${POOL.y})">${A.poolFrontMarkup()}</g>`
    : kind === 'sand' ? `<g transform="translate(${SAND.x} ${SAND.y})">${A.sandFrontMarkup()}</g>` : '';
}

// ---------- da un posto all'altro ----------
async function go(ui, to, then) {
  const s = ui.s;
  if (!petHere(ui)) { ui.say(s && s.pet && s.pet.away ? 'È fuori: aspettate che torni.' : 'Prima deve nascere.'); return; }
  if (ui.place === to && !st.move) { if (then) then(); return; }
  if (to === 'yard' && s.pet.asleep) { ui.say('Zzz… sta dormendo: usciamo quando si sveglia.'); ui.sfx.no(); return; }
  if (to === 'yard' && ui.lockGate && ui.lockGate('cortile')) return; // livelli (js/ui/levels.js): il cortile si apre al livello 5 del nido
  st.then = then ? { to, fn: then } : null;
  if (st.btn) st.btn.disabled = true;
  const r = await ui.act('yard.go', { to });
  if (st.btn) st.btn.disabled = false;
  if (!r) { st.then = null; return; }
  if (!r.ok) { st.then = null; ui.react(r); return; }
  ui.wake(400);
}
function startMove(ui, to) {
  const v = ui.view, s = ui.s;
  stopAll(ui);
  if (v.capture) ui.release(); // sistemare la stanza, un gioco: si chiude (si cambia posto)
  const then = st.then && st.then.to === to ? st.then.fn : null;
  st.then = null;
  const prev = v.place;
  const walk = petHere(ui) && !s.pet.asleep && !document.hidden && prev;
  if (!walk) {
    swap(ui, to);
    if (prev === 'yard' && to === 'casa' && s.pet && s.pet.asleep && st.lastPlace === 'yard') ui.toast(`${ui.esc(s.pet.name)} aveva sonno ed è rientrato a dormire in casa`, '#8a5cf6');
    if (then) setTimeout(then, 300);
    return;
  }
  st.move = v.placeMove = { to, phase: 'out', t0: performance.now(), then };
  v.onArrive = null;
  v.look = null;
  v.tx = prev === 'yard' ? -70 : 450; // in cortile la porta di casa è a sinistra; in casa si esce a destra
  v.speed = 210;
}
function swap(ui, to) {
  const v = ui.view;
  v.place = to;
  v.homeNudge = {}; v.homeNudgeKey = '';
  v.yardLift = 0; st.lift = 0;
  ui.redrawRoom();
  const g = ui.G.room;
  g.classList.remove('yd-swap'); void g.getBoundingClientRect(); g.classList.add('yd-swap');
  setTimeout(() => g.classList.remove('yd-swap'), 600);
  st.gone = {}; st.tapped = {};
}
function stepMove(ui) {
  const m = st.move, v = ui.view, r = performance.now();
  if (!petHere(ui) || ui.s.pet.asleep) { // si è addormentato o è uscito a metà: si arriva subito
    if (v.place !== m.to) swap(ui, m.to);
    st.move = v.placeMove = null;
    if (m.then) m.then();
    return;
  }
  if (m.phase === 'out') {
    v.tx = v.place === 'yard' ? -70 : 450;
    if (Math.abs(v.x - v.tx) < 2 || r - m.t0 > 2600) {
      swap(ui, m.to);
      v.x = m.to === 'yard' ? -70 : 450;
      v.tx = m.to === 'yard' ? 132 : 262;
      v.speed = 150;
      m.phase = 'in'; m.t1 = r;
      ui.sfx.pop();
    }
    return;
  }
  if (Math.abs(v.x - v.tx) < 2 || r - m.t1 > 3200) {
    st.move = v.placeMove = null;
    ui.say(m.to === 'yard' ? pick(['Che bello, fuori!', 'Aria fresca!', 'Evviva, il cortile!']) : pick(['Casa dolce casa.', 'Si sta bene anche qui dentro.', 'Rientrati!']), 2000);
    ui.setAnim('happy', 1000);
    if (m.then) setTimeout(m.then, 200);
  }
}

// ---------- l'altalena ----------
function pushSwing(ui) {
  const s = ui.s;
  if (s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  ui.sfx.tap();
  ui.sparkle(SW.x + (Math.random() < 0.5 ? -30 : 30), SW.seat - 20, ui.player(ui.me.pid).color);
  ui.act('yard.push', {}, true).then(r => {
    if (!r) return;
    if (!r.ok) { if (!r.tooFast) ui.react(r); return; }
    const t = performance.now();
    if (r.duo) {
      const ids = Object.keys(ui.s.players);
      ids.forEach((id, i) => setTimeout(() => ui.hearts(2, ui.player(id).color), i * 200));
      ui.sfx.love();
      ui.say(r.say, 2200); st.lastSay = t;
    } else {
      ui.beep(520 + Math.random() * 200, 0.12, 'sine', 0.035);
      if (t - st.lastSay > 3200) { ui.say(r.say, 1500); st.lastSay = t; }
    }
    ui.setAnim(r.anim || 'happy', 900);
  });
}
function swingFrame(ui, t, dt) {
  const s = ui.s, v = ui.view;
  const free = petHere(ui) && !s.pet.asleep && !v.capture && !st.move && !st.act;
  const active = free && YD.swingActive(s, t);
  if (active && !st.onSwing) {
    if (!st.toSwing) { takeBusy(ui); st.toSwing = true; v.onArrive = null; }
    v.tx = SW.x; v.speed = 200;
    if (Math.abs(v.x - SW.x) < 2) { st.onSwing = true; st.toSwing = false; ui.setAnim('happy', 900); }
  } else if (!active && (st.onSwing || st.toSwing)) {
    const was = st.onSwing;
    st.onSwing = false; st.toSwing = false;
    clearPetTf(ui);
    freeBusy(ui);
    if (was && petHere(ui) && !s.pet.asleep) { ui.say(pick(['Che giro!', 'Mi gira la testa… che bello!', 'Ancora dopo?']), 1800); v.tx = SW.x + 50; v.speed = 90; }
  }
  st.lift = st.onSwing ? SEAT_LIFT : st.act ? st.act.lift || 0 : 0;
  // sotto un grado e mezzo si ferma del tutto (così il ciclo torna lento presto)
  const a = YD.swingAmp(s, t) < 1.5 ? 0 : YD.swingAngle(s, t);
  const tf = Math.abs(a) > 0.05 ? `rotate(${a.toFixed(2)} ${SW.x} ${SW.y})` : '';
  if (st.swingG && st.swingG.getAttribute('transform') !== tf) { if (tf) st.swingG.setAttribute('transform', tf); else st.swingG.removeAttribute('transform'); }
  if (st.onSwing && !v.capture && Math.abs(v.yardLift - SEAT_LIFT) < 2) {
    if (tf) { ui.G.pet.setAttribute('transform', tf); st.petTf = true; } else clearPetTf(ui);
  } else if (!st.onSwing) clearPetTf(ui);
  return st.onSwing || st.toSwing || Math.abs(a) > 0.05;
}

// ---------- piscinetta e sabbiera ----------
function startPool(ui, given) {
  const s = ui.s, v = ui.view;
  if (st.act || st.onSwing || v.busy) return;
  if (!given && s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  const state = YD.poolState(s, now(ui));
  if (!given && state === 'covered') {
    ui.say(pick(['È coperta: fa troppo freddo per il bagno!', 'Brr, la piscinetta ha il cappotto. Quando fa caldo!']), 2400);
    v.look = { x: POOL.x, y: POOL.y }; v.lookUntil = performance.now() + 1800;
    return;
  }
  takeBusy(ui);
  st.act = { kind: 'pool', phase: 'walk', state, given: given || null, t0: performance.now(), lift: 0 };
  v.onArrive = null;
  v.tx = POOL.x - (state === 'frozen' ? 24 : 0); v.speed = 160;
  ui.sfx.tap();
}
function startSand(ui, given) {
  const s = ui.s, v = ui.view;
  if (st.act || st.onSwing || v.busy) return;
  if (!given && s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  takeBusy(ui);
  st.act = { kind: 'sand', phase: 'walk', given: given || null, t0: performance.now(), lift: 0 };
  v.onArrive = null;
  v.tx = SAND.x; v.speed = 150;
  ui.sfx.tap();
}
function sandPuff(ui) {
  const x = ui.view.x, y = SAND.y + 4;
  for (let i = 0; i < 7; i++) {
    const dx = (Math.random() - 0.5) * 60, c = Math.random() < 0.5 ? '#e8c47c' : '#f3d89a';
    ui.fxAdd(`<circle class="fx-up" cx="${(x + dx).toFixed(0)}" cy="${(y - Math.random() * 12).toFixed(0)}" r="${(2 + Math.random() * 3).toFixed(1)}" fill="${c}"/>`, ui.G.fx2, 1100);
  }
  ui.beep(180 + Math.random() * 60, 0.06, 'triangle', 0.03);
}
function actFrame(ui) {
  const a = st.act, v = ui.view, r = performance.now();
  if (!petHere(ui)) { stopAll(ui); return; }
  if (a.phase === 'walk') {
    if (Math.abs(v.x - v.tx) < 2 || r - a.t0 > 4000) {
      a.phase = 'wait'; a.t1 = r;
      const done = (res) => {
        if (!st.act || st.act !== a) return;
        if (!res || !res.ok) { if (res) ui.react(res); a.phase = 'leave'; a.t2 = performance.now(); return; }
        a.res = res; a.phase = 'play'; a.t2 = performance.now();
        if (a.kind === 'pool') {
          if (res.shy) { ui.setAnim('sulk', 1400); ui.say(res.say, 2400); a.lift = 0; a.until = a.t2 + 1600; return; }
          if (res.pool === 'frozen') { a.lift = -14; a.slide = 0; ui.setAnim('happy', 2600); ui.say(res.say, 2200); a.until = a.t2 + 2600; return; }
          a.lift = -36; ui.setAnim(res.anim || 'happy', 2400);
          setTimeout(() => { if (st.act === a) { ui.splash(); ui.say(res.say, 2200); } }, 380);
          a.until = a.t2 + 2900;
        } else {
          a.lift = -56; a.until = a.t2 + 2800;
          ui.setAnim('happy', 2600);
          setTimeout(() => { if (st.act === a) sandPuff(ui); }, 350);
          setTimeout(() => { if (st.act === a) sandPuff(ui); }, 900);
          setTimeout(() => { if (st.act === a) { sandPuff(ui); reveal(ui, res); } }, 1500);
        }
      };
      if (a.given) done(a.given);
      else ui.act(a.kind === 'pool' ? 'yard.splash' : 'yard.dig', {}, true).then(done);
    }
    return;
  }
  if (a.phase === 'play') {
    if (a.kind === 'pool' && a.res && a.res.pool === 'frozen') { // scivola avanti e indietro sul ghiaccio
      const k = Math.floor((r - a.t2) / 650);
      v.tx = POOL.x + (k % 2 ? 26 : -26); v.speed = 130;
    }
    if (r > a.until) { a.phase = 'leave'; a.t2 = r; a.lift = 0; }
    return;
  }
  if (a.phase === 'leave' && (Math.abs(v.yardLift) < 1 || r - a.t2 > 1500)) {
    st.act = null; freeBusy(ui);
    v.tx = ui.clampN(v.x + (a.kind === 'pool' ? -70 : 60), 60, 320); v.speed = 90;
  }
}
function reveal(ui, res) {
  if (!res.find) { ui.say(res.say, 2000); return; }
  const x = YD.SAND_BY[res.find], k = ui.petScale(now(ui)), base = ui.petBase();
  ui.fxAdd(`<g transform="translate(${ui.view.x.toFixed(0)} ${(base - 110 * k).toFixed(0)})"><g class="yd-pop"><circle r="26" fill="#fff" opacity=".85"/><g transform="translate(-20 -20)">${SAND_ICONS[res.find] || ''}</g></g></g>`, ui.G.fx2, 2600);
  ui.say(res.say, 2600);
  ui.toast(`${R.badge(res.rarity)} Dalla sabbiera: <b>${ui.esc(x.label)}</b>${res.isNew ? ' (nuovo!)' : ''}`, '#ffc23d');
  if (R.rank(res.rarity) >= 2) { ui.sfx.love(); ui.hearts(2); } else ui.sfx.happy();
}

// ---------- gli animaletti: toccarli ----------
function greet(ui, v) {
  st.tapped[v.kind] = performance.now();
  ui.sfx.pop();
  const p = ui.view;
  p.look = { x: v.x, y: v.y - 10 }; p.lookUntil = performance.now() + 2200;
  ui.act('yard.greet', { kind: v.kind }, true).then(r => {
    if (!r) return;
    if (!r.ok) { if (r.gone) { st.gone[v.kind] = v.slot; ui.say('È già andato via!', 1600); } return; }
    if (r.say) { ui.say(r.say, 2200); ui.setAnim('happy', 1000); }
    if (r.isNew) ui.toast(`Nuovo amico del cortile: <b>${ui.esc(YD.VISITORS[v.kind].name)}</b>`, '#5fb84a');
    // gli uccellini e la farfalla poi volano via
    if (['farfalla', 'passerotto', 'pettirosso', 'gufo'].includes(v.kind)) setTimeout(() => { st.gone[v.kind] = v.slot; ui.wake(); }, 900);
  });
}
function visitorAt(ui, pt) {
  for (const v of YD.visitorsAt(ui.s, now(ui))) {
    if (st.gone[v.kind] === v.slot) continue;
    const [r, dy] = VHIT[v.kind] || [24, 0];
    if (Math.hypot(pt.x - v.x, pt.y - (v.y + dy)) < r) return v;
  }
  return null;
}

function onDown(e) {
  const ui = st.ui;
  if (!ui || !ui.s || !ui.me || !ui.inYard()) return;
  if (!e.target || !e.target.closest || !e.target.closest('#stage') || e.target.closest('button') || sheetOpen()) return;
  const v = ui.view, s = ui.s;
  if (v.capture || v.mode !== 'idle' || !petHere(ui) || st.move) return;
  let pt;
  try { pt = ui.svgPoint(e); } catch { return; }
  // le cacche e le coccole restano alla stanza (js/app.js)
  if ((s.pet.poops || []).some(pp => Math.hypot(pt.x - (40 + pp.x * 300), pt.y - (ui.FLOOR + 4)) < 30)) return;
  const b = ui.petBox(now(ui));
  const onPet = pt.x > b.x0 && pt.x < b.x1 && pt.y > b.y0 && pt.y < b.y1;
  const stop = () => { e.stopPropagation(); ui.wake(600); };
  const vis = visitorAt(ui, pt);
  if (vis) { stop(); greet(ui, vis); return; }
  if (st.onSwing || (Math.abs(pt.x - SW.x) < 46 && pt.y > SW.y + 40 && pt.y < SW.seat + 20 && !onPet)) { stop(); pushSwing(ui); return; }
  if (onPet) return;
  if (Math.abs(pt.x - POOL.x) < 70 && Math.abs(pt.y - POOL.y) < 28) { stop(); startPool(ui); return; }
  if (Math.abs(pt.x - SAND.x) < 68 && pt.y > SAND.y - 32 && pt.y < SAND.y + 30) { stop(); startSand(ui); return; }
  // il cielo e gli alberi: niente da toccare delle cose di casa (vasi del davanzale, stelle alla finestra…)
  if (pt.y < 330) { stop(); v.look = pt; v.lookUntil = performance.now() + 1600; }
}

// ---------- la porticina ----------
function buttonFrame(ui) {
  const b = st.btn;
  if (!b) return;
  const s = ui.s, v = ui.view;
  const show = petHere(ui) && !v.capture;
  if (b.hidden === show) b.hidden = !show;
  if (!show) return;
  const out = ui.inYard();
  const key = out ? 'in' : 'out';
  if (b.dataset.k !== key) {
    b.dataset.k = key;
    b.innerHTML = out ? HOUSE_ICON : DOOR_ICON;
    b.classList.toggle('out', out);
    b.setAttribute('aria-label', out ? 'Torna in casa' : 'Esci in cortile');
    b.title = out ? 'Torna in casa' : 'Esci in cortile';
  }
  const dis = !!st.move;
  if (b.disabled !== dis) b.disabled = dis;
}

// ---------- il cucciolo in cortile: ogni tanto guarda chi passa ----------
function lookAround(ui) {
  const r = performance.now(), v = ui.view, s = ui.s;
  if (r < st.nextLook) return;
  st.nextLook = r + 35000 + Math.random() * 40000;
  if (v.busy || v.mode !== 'idle' || st.act || st.onSwing || s.pet.asleep || sheetOpen()) return;
  const list = YD.visitorsAt(s, now(ui)).filter(x => st.gone[x.kind] !== x.slot);
  if (!list.length || Math.random() < 0.4) return;
  const x = list[Math.floor(Math.random() * list.length)];
  v.look = { x: x.x, y: x.y - 10 }; v.lookUntil = r + 2400;
  const name = YD.VISITORS[x.kind].name.toLowerCase();
  ui.say(x.kind === 'lucciole' ? 'Guarda, le lucciole!' : `Guarda, ${x.kind === 'scoiattolo' ? 'uno' : 'un'} ${name}!`, 2200);
}

export default {
  id: 'yard',
  games: [],
  install(ui) {
    st.ui = ui;
    ui.yardGo = (to, then) => go(ui, to, then);
    const stage = $('stage');
    if (stage) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'yd-btn'; b.id = 'yardBtn'; b.hidden = true;
      b.addEventListener('click', () => {
        if (!ui.s) return;
        ui.sfx.tap();
        go(ui, ui.inYard() ? 'casa' : 'yard');
      });
      stage.appendChild(b);
      st.btn = b;
    }
    // prima di tutti gli altri tocchi della scena (vasi del davanzale, stelle della finestra…): vedi onDown
    const app = $('app') || document.body;
    app.addEventListener('pointerdown', (e) => { try { onDown(e); } catch (err) { console.error(err); } }, true);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    ui.wake(300);
    if (mine) return;
    const s = ui.s, pet = s && s.pet ? ui.esc(s.pet.name) : 'il cucciolo';
    if (ev.type === 'yard.go' && !r.same) ui.toastBy(ev.by, r.place === 'yard' ? 'l\'ha portato in cortile' : 'l\'ha riportato in casa');
    else if (ev.type === 'yard.push') {
      ui.hearts(1, ui.player(ev.by).color);
      if (r.duo) { ui.hearts(2, ui.player(ui.me.pid).color); ui.sfx.love(); if (r.say) ui.say(r.say, 2200); }
      else if (performance.now() - st.lastSay > 6000) { ui.toastBy(ev.by, `sta spingendo ${pet} sull'altalena: spingi anche tu!`); st.lastSay = performance.now(); }
    } else if (ev.type === 'yard.splash') {
      if (ui.inYard()) startPool(ui, r);
      ui.toastBy(ev.by, r.pool === 'frozen' ? `fa pattinare ${pet} sul ghiaccio` : `fa fare il bagno a ${pet} nella piscinetta`);
    } else if (ev.type === 'yard.dig') {
      if (ui.inYard()) startSand(ui, r);
      if (r.find) ui.toastBy(ev.by, `ha scavato con ${pet}: ${YD.SAND_BY[r.find].label.toLowerCase()}!`);
    } else if (ev.type === 'yard.greet') {
      st.tapped[r.kind] = performance.now();
      if (r.isNew) ui.toastBy(ev.by, `ha visto ${YD.VISITORS[r.kind].un} in cortile`);
    }
  },
  drawItems(ui) {
    if (!ui.inYard()) return '';
    const s = ui.s, t = now(ui), r = performance.now();
    let out = '';
    for (const v of YD.visitorsAt(s, t)) {
      if (st.gone[v.kind] === v.slot && r - (st.tapped[v.kind] || 0) > 1400) continue;
      const tap = r - (st.tapped[v.kind] || 0) < 1300;
      const cls = st.gone[v.kind] === v.slot ? 'yd-gone' : tap ? 'yd-tap' : '';
      out += `<g class="yd-v" data-k="${v.kind}"><g class="${cls}" style="transform-box:fill-box;transform-origin:50% 100%">${visitorArt(v)}</g></g>`;
    }
    return out;
  },
  frame(ui, t, dt) {
    const s = ui.s, v = ui.view;
    if (!s) return false;
    ensureLayers(ui);
    buttonFrame(ui);
    const target = YD.placeOf(s);
    if (v.place == null) { v.place = target; st.lastPlace = target; ui.redrawRoom(); }
    if (!st.move && v.place !== target) startMove(ui, target);
    let busy = false;
    if (st.move) { stepMove(ui); busy = true; }
    const yard = ui.inYard();
    if (st.swingG) { const d = yard ? '' : 'none'; if (st.swingG.style.display !== d) st.swingG.style.display = d; }
    if (!yard) {
      if (st.act || st.onSwing || st.toSwing) stopAll(ui);
      setFront(null);
      if (v.yardLift) v.yardLift = 0;
      st.lastPlace = v.place;
      return busy;
    }
    st.lastPlace = 'yard';
    if (!petHere(ui) || s.pet.asleep) { if (st.act || st.onSwing || st.toSwing) stopAll(ui); }
    if (st.act) { actFrame(ui); busy = true; }
    if (swingFrame(ui, t, dt)) busy = true;
    // salire sull'altalena, entrare in acqua o nella sabbia: morbido
    const cur = v.yardLift || 0, goal = st.lift;
    if (cur !== goal) {
      const step = Math.max(0.5, dt * 0.14);
      v.yardLift = Math.abs(goal - cur) <= step ? goal : cur + Math.sign(goal - cur) * step;
      busy = true;
    }
    setFront(st.act && st.act.kind === 'pool' && v.yardLift < -6 ? 'pool' : st.act && st.act.kind === 'sand' && v.yardLift < -20 ? 'sand' : null);
    if (petHere(ui) && !busy) lookAround(ui);
    // gli animaletti toccati fanno la loro scenetta: qualche fotogramma in più
    const r = performance.now();
    if (Object.values(st.tapped).some(x => r - x < 1500)) busy = true;
    return busy;
  },
  diary(ui) {
    const s = ui.s, esc = ui.esc;
    if (!s || !s.pet) return '';
    const y = (s.yard && typeof s.yard === 'object') ? s.yard : {};
    const met = y.met || {}, found = y.found || {};
    const nMet = YD.VISITOR_IDS.filter(k => met[k] && met[k].n).length;
    const visits = y.visits || 0;
    const chips = YD.VISITOR_IDS.map(k => met[k] && met[k].n ? `<span>${esc(YD.VISITORS[k].name)} ×${met[k].n}</span>` : '<span style="opacity:.45">?</span>').join('');
    const sand = YD.SAND.map(x => {
      const f = found[x.id];
      return f ? `<div>${sandSvg(x.id)}<b>${esc(x.label)}</b>${R.badge(YD.sandRarity(x))}${f.n > 1 ? `<small class="muted">×${f.n}</small>` : ''}</div>`
        : `<div class="no"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="11" fill="#f3d89a"/><text x="20" y="27" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="700" fill="#c9a46a">?</text></svg><b>Ancora sepolto</b></div>`;
    }).join('');
    const fontana = H.lockedWhy(s, 'fontana');
    return `<p class="muted">${visits ? `Siete usciti in cortile ${visits} ${visits === 1 ? 'volta' : 'volte'}.` : `${esc(s.pet.name)} non è ancora uscito: toccate la porticina a destra.`} Gli animaletti passano a seconda dell'ora, della stagione e del tempo: toccateli per salutarli.</p>
      <h3>Gli amici del cortile <small class="muted">${nMet}/${YD.VISITOR_IDS.length}</small></h3><div class="chips">${chips}</div>
      <p class="muted">${fontana ? esc(fontana).replace('Si sblocca', 'La fontana delle fate (leggendaria) si sblocca') : 'La fontana delle fate è sbloccata: la trovate nel negozio del cortile.'}</p>
      <h3>I tesori della sabbiera <small class="muted">${Object.keys(found).filter(id => YD.SAND_BY[id]).length}/${YD.SAND.length}</small></h3><div class="yd-found">${sand}</div>`;
  },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const met = (s.yard && s.yard.met) || {};
    const n = YD.VISITOR_IDS.filter(k => met[k] && met[k].n).length;
    return [{ id: 'cortile', label: 'Cortile', count: `${n}/${YD.VISITOR_IDS.length} amici`, icon: TILE_ICON, section: 'yard', open: 'cortile', openLabel: 'Vai in cortile' }];
  },
};
