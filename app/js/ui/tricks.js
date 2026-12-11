// Modulo "tricks": interfaccia. Si sceglie un trucco, si fa il gesto sulla scena,
// il server decide se gli riesce. Le animazioni muovono il gruppo del cucciolo per qualche istante.
import { TRICKS, RULES, trickState, unlocked, attemptsLeft, trainerOf, practiceBy } from '../features/tricks.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const LOCK = '<svg viewBox="0 0 16 16" width="14" height="14" aria-label="bloccato"><rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
const byId = Object.fromEntries(TRICKS.map(x => [x.id, x]));
const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="23" r="13" fill="#ffc23d"/><path d="M8 13 Q20 3 32 13" stroke="#ff8fa8" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M29 6 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2Z" fill="#ff8fa8"/><circle cx="15" cy="22" r="2.2" fill="#2b1838"/><circle cx="25" cy="22" r="2.2" fill="#2b1838"/><path d="M16 28 Q20 31 24 28" stroke="#2b1838" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;

const CSS = `
.trk-list { display: grid; gap: 8px; }
.trk-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; text-align: left;
  border: 1px solid var(--line, #eadde6); background: var(--card, #fff); border-radius: 16px; padding: 10px 12px; font: inherit; color: inherit; }
.trk-row b { font-family: Fredoka, Nunito, sans-serif; font-size: 18px; }
.trk-row small { grid-column: 1 / -1; color: var(--soft, #7a6a80); font-size: 13px; line-height: 1.3; }
.trk-row .trk-bar { grid-column: 1 / -1; height: 10px; border-radius: 99px; background: var(--line, #eadde6); overflow: hidden; }
.trk-row .trk-bar span { display: block; height: 100%; border-radius: 99px; background: #ff8fa8; transition: width .4s; }
.trk-row .trk-bar span.done { background: #ffc23d; }
.trk-row .trk-bar span.rusty { background: #c9a27a; }
.trk-row em { font-style: normal; font-weight: 800; font-size: 14px; font-variant-numeric: tabular-nums; }
.trk-row[disabled] { opacity: .5; }
.trk-tag { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 99px; font-size: 12px; font-weight: 800; vertical-align: 2px; background: #fff3cf; color: #8a5a00; }
.trk-tag.rusty { background: #f3e4d6; color: #7a4a24; }
.trk-hint path.trk-line { fill: none; stroke: #2b1838; stroke-opacity: .35; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 2 10; animation: trkDash 1s linear infinite; }
.trk-hint .trk-ring { fill: none; stroke: #ff8fa8; stroke-width: 4; transform-box: fill-box; transform-origin: center; animation: trkRing 1.2s ease-out infinite; }
.trk-hint .trk-finger { fill: #ff8fa8; stroke: #fff; stroke-width: 3; }
@keyframes trkDash { to { stroke-dashoffset: -24; } }
@keyframes trkRing { 0% { transform: scale(.4); opacity: 1; } 100% { transform: scale(1.6); opacity: 0; } }
`;

// ---------- stato dell'interfaccia (solo grafica) ----------
const st = {
  trick: null,       // trucco scelto durante la lezione
  stroke: null,      // il gesto in corso
  lastTap: null,     // per il "tocca due volte e tieni premuto"
  pending: false,    // aspettiamo il server
  anim: null,        // { id, t0, dur, fail, then }
  wrote: null, base: null,
  hintEl: null, hintKey: '',
  nextShow: 0,
  lastToast: 0,
};

const now = () => performance.now();
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x));
const hold = (q, a = 0.25) => (q < a ? ease(q / a) : q > 1 - a ? ease((1 - q) / a) : 1);
const f1 = (v) => v.toFixed(1), f3 = (v) => v.toFixed(3);

// ---------- animazioni dei trucchi ----------
const DUR = { seduto: 1500, zampa: 1600, giravolta: 1200, saluta: 1600, rotola: 1500, morto: 2600 };

function bodyColors(ui) {
  const p = ui.s && ui.s.pet;
  return (p && ui.S.SPECIES[p.species] && ui.S.SPECIES[p.species].colors) || { b1: '#ffc062', b2: '#e0832f' };
}

// Ritorna [trasformazione in coordinate del cucciolo (0..120, piedi a y=110), disegno sovrapposto]
function pose(ui, id, q, fail) {
  const c = bodyColors(ui);
  const paw = (x, y, r) => `<g transform="rotate(${f1(r)} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="9" ry="6.5" fill="${c.b2}"/><ellipse cx="${x}" cy="${y - 1}" rx="5" ry="3" fill="#fff" opacity=".35"/></g>`;
  switch (id) {
    case 'seduto': {
      const h = hold(q);
      return [`translate(60 110) scale(${f3(1 + 0.14 * h)} ${f3(1 - 0.24 * h)}) translate(-60 -110)`, ''];
    }
    case 'zampa': {
      const h = hold(q, 0.2);
      const wig = Math.sin(q * Math.PI * 6) * 8 * h;
      return [`rotate(${f1(-12 * h)} 40 110)`, h > 0.05 ? `<g opacity="${f3(h)}">${paw(90, 100 - 16 * h, -30 + wig)}</g>` : ''];
    }
    case 'giravolta': {
      let sx = Math.cos(2 * Math.PI * q);
      if (Math.abs(sx) < 0.05) sx = sx < 0 ? -0.05 : 0.05;
      return [`translate(0 ${f1(-Math.sin(Math.PI * q) * 16)}) translate(60 0) scale(${f3(sx)} 1) translate(-60 0)`, ''];
    }
    case 'saluta': {
      const h = hold(q, 0.15);
      const y = Math.abs(Math.sin(2 * Math.PI * q)) * 10;
      const r = Math.sin(6 * Math.PI * q) * 9 * h;
      return [`translate(0 ${f1(-y)}) rotate(${f1(r)} 60 110)`, h > 0.05 ? `<g opacity="${f3(h)}">${paw(100, 62, -60 + Math.sin(q * Math.PI * 10) * 25)}</g>` : ''];
    }
    case 'rotola': {
      const a = 360 * ease(q);
      return [`translate(0 ${f1(-Math.sin(Math.PI * q) * 30)}) rotate(${f1(a)} 60 70)`, ''];
    }
    case 'morto': {
      let e, hop = 0;
      if (q < 0.2) e = ease(q / 0.2);
      else if (q < 0.8) e = 1;
      else { e = 1 - ease((q - 0.8) / 0.2); hop = Math.sin(Math.PI * (q - 0.8) / 0.2) * 18; }
      const twitch = q > 0.3 && q < 0.75 ? Math.sin(q * 60) * 2 : 0;
      const xs = !fail && e > 0.9 ? `<g stroke="#2b1838" stroke-width="3.4" stroke-linecap="round">
        <circle cx="45" cy="66" r="12.5" fill="${c.b1}" stroke="none"/><circle cx="75" cy="66" r="12.5" fill="${c.b1}" stroke="none"/>
        <path d="M39 60 L51 72 M51 60 L39 72 M69 60 L81 72 M81 60 L69 72"/></g>` : '';
      return [`translate(0 ${f1(-30 * e - hop)}) rotate(${f1(180 * e + twitch)} 60 75)`, xs];
    }
  }
  return ['', ''];
}

function play(ui, id, fail, then) {
  if (!ui.view.busy) { ui.view.busy = true; st.ownBusy = true; }
  st.anim = { id, t0: now(), dur: (DUR[id] || 1400) * (fail ? 0.8 : 1), fail, then };
  if (ui.wake) ui.wake(); // il ciclo può essere a riposo: il primo passo subito
  if (!fail) ui.sfx.tap && ui.sfx.tap();
}

function stopAnim(ui) {
  const a = st.anim;
  st.anim = null;
  const inner = document.getElementById('petInner');
  if (inner) {
    const ov = inner.querySelector(':scope > .trk-ov');
    if (ov) ov.remove();
    if (st.base && inner.getAttribute('transform') === st.wrote) inner.setAttribute('transform', st.base);
  }
  st.wrote = st.base = null;
  if (st.ownBusy) { ui.view.busy = false; st.ownBusy = false; }
  if (a && a.then) { try { a.then(); } catch (err) { console.error(err); } }
}

function animFrame(ui) {
  const a = st.anim;
  if (!a) return;
  const inner = document.getElementById('petInner');
  const q = Math.min(1, (now() - a.t0) / a.dur);
  if (!inner || !ui.s || !ui.s.pet || ui.s.pet.away) { stopAnim(ui); return; }
  // drawPet riscrive la posizione a ogni fotogramma: noi aggiungiamo la mossa in coda
  const cur = inner.getAttribute('transform') || '';
  const base = cur === st.wrote && st.base !== null ? st.base : cur;
  const qq = a.fail ? 0.45 * Math.sin(Math.PI * q) : q;
  const [tf, over] = pose(ui, a.id, qq, a.fail);
  st.base = base;
  st.wrote = tf ? `${base} ${tf}` : base;
  inner.setAttribute('transform', st.wrote);
  let ov = inner.querySelector(':scope > .trk-ov');
  if (!ov) { ov = document.createElementNS(SVGNS, 'g'); ov.setAttribute('class', 'trk-ov'); inner.appendChild(ov); }
  if (ov.dataset.k !== over) { ov.innerHTML = over; ov.dataset.k = over; }
  if (q >= 1) stopAnim(ui);
}

// ---------- disegno del gesto da fare ----------
function hintMarkup(ui, id) {
  const t = ui.now(), k = ui.petScale(t), base = ui.petBase(), x = ui.view.x;
  const cy = base - 55 * k, R = 66 * k;
  const finger = (path, dur) => `<circle class="trk-finger" r="9"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${path}"/></circle>`;
  const ring = (px, py) => `<circle class="trk-ring" cx="${f1(px)}" cy="${f1(py)}" r="14"/>`;
  const circ = (r) => `M${f1(x)} ${f1(cy - r)} a${f1(r)} ${f1(r)} 0 1 1 -0.1 0`;
  switch (byId[id].gesture) {
    case 'down': {
      const d = `M${f1(x)} ${f1(cy - 70 * k)} L${f1(x)} ${f1(cy + 30 * k)}`;
      return `<path class="trk-line" d="${d}"/><path d="M${f1(x - 12)} ${f1(cy + 18 * k)} l12 14 12 -14" fill="none" stroke="#2b1838" stroke-opacity=".35" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${finger(d, 1.3)}`;
    }
    case 'tap': return ring(x + 18 * k, base - 8 * k) + `<circle class="trk-finger" cx="${f1(x + 18 * k)}" cy="${f1(base - 8 * k)}" r="7" opacity=".85"/>`;
    case 'circle': { const d = circ(R); return `<path class="trk-line" d="${d}"/>${finger(d, 1.6)}`; }
    case 'circle2': {
      const d = circ(R), d2 = `${circ(R)} ${circ(R * 0.8)}`;
      return `<path class="trk-line" d="${d}"/><path class="trk-line" d="${circ(R * 0.8)}"/>${finger(d2, 2.6)}`;
    }
    case 'wave': {
      const y = cy - 70 * k, w = 70 * k;
      const d = `M${f1(x - w)} ${f1(y)} L${f1(x + w)} ${f1(y)} L${f1(x - w)} ${f1(y)} L${f1(x + w)} ${f1(y)}`;
      return `<path class="trk-line" d="M${f1(x - w)} ${f1(y)} L${f1(x + w)} ${f1(y)}"/>${finger(d, 1.8)}`;
    }
    case 'tapHold': return ring(x, cy) + `<circle cx="${f1(x)}" cy="${f1(cy)}" r="7" class="trk-finger" opacity=".85"/><text x="${f1(x)}" y="${f1(cy - 26)}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="15" fill="#2b1838" opacity=".55">2× + tieni</text>`;
  }
  return '';
}
function drawHint(ui) {
  if (!st.trick || !ui.view.capture) { removeHint(); return; }
  const key = st.trick + ':' + Math.round(ui.view.x) + ':' + ui.petScale(ui.now()).toFixed(2);
  if (key === st.hintKey && st.hintEl && st.hintEl.isConnected) return;
  st.hintKey = key;
  if (!st.hintEl || !st.hintEl.isConnected) {
    st.hintEl = document.createElementNS(SVGNS, 'g');
    st.hintEl.setAttribute('class', 'trk-hint');
    st.hintEl.setAttribute('pointer-events', 'none');
    ui.G.fx2.appendChild(st.hintEl);
  }
  st.hintEl.innerHTML = hintMarkup(ui, st.trick);
}
function removeHint() {
  if (st.hintEl) st.hintEl.remove();
  st.hintEl = null; st.hintKey = '';
}

// ---------- riconoscere il gesto ----------
export function classify(pts) {
  if (!pts || !pts.length) return 'none';
  const a = pts[0], z = pts[pts.length - 1];
  const dur = z.t - a.t;
  let len = 0, minX = a.x, maxX = a.x, minY = a.y, maxY = a.y, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    cx += p.x; cy += p.y;
  }
  cx /= pts.length; cy /= pts.length;
  const w = maxX - minX, h = maxY - minY, dx = z.x - a.x, dy = z.y - a.y;
  if (len < 16) return dur >= 600 ? 'hold' : dur < 400 ? 'tap' : 'none';
  // giri intorno al centro
  if (w > 45 && h > 45) {
    let sweep = 0, prev = null;
    for (const p of pts) {
      if (Math.hypot(p.x - cx, p.y - cy) < 12) continue;
      const ang = Math.atan2(p.y - cy, p.x - cx);
      if (prev !== null) { let d = ang - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; sweep += d; }
      prev = ang;
    }
    const turns = Math.abs(sweep) / (2 * Math.PI);
    if (turns >= 1.6) return 'circle2';
    if (turns >= 0.75) return 'circle';
  }
  // avanti e indietro in orizzontale
  let rev = 0, dir = 0, ext = a.x;
  for (const p of pts) {
    if (!dir) { if (Math.abs(p.x - a.x) > 22) { dir = Math.sign(p.x - a.x); ext = p.x; } continue; }
    if ((p.x - ext) * dir > 0) ext = p.x;
    else if (Math.abs(p.x - ext) > 22) { rev++; dir = -dir; ext = p.x; }
  }
  if (rev >= 2 && w > 60 && h < w * 0.8) return 'wave';
  if (dy > 50 && Math.abs(dx) < dy * 0.7) return 'down';
  return 'none';
}

function onPaw(ui, pt) {
  const b = ui.petBox(ui.now());
  const hgt = b.y1 - b.y0;
  return pt.x > b.x0 - 12 && pt.x < b.x1 + 12 && pt.y > b.y1 - hgt * 0.4 && pt.y < b.y1 + 24;
}

function hintText(ui) {
  const def = byId[st.trick];
  const tr = trickState(ui.s, def.id);
  const { left } = attemptsLeft(ui.s, def.id, ui.now());
  const pct = Math.floor(tr.p);
  return `${def.label} (${pct}%): ${def.how.toLowerCase()} · ${left} ${left === 1 ? 'prova' : 'prove'}`;
}

function gesture(ui, g, pt) {
  if (st.pending || st.anim || !st.trick) return;
  const def = byId[st.trick];
  if (g === 'tap' && def.gesture === 'tapHold') return; // primo dei due tocchi
  if (g === 'tap' && def.gesture === 'tap' && !onPaw(ui, pt)) { ui.say('Tocca la zampa!', 1400); return; }
  if (g === 'none' || g === 'hold') return;
  if (g !== def.gesture) { ui.say('?', 1200); ui.setHint(`Per ${def.label}: ${def.how.toLowerCase()}`); return; }
  st.pending = true;
  ui.act('tricks.try', { trick: def.id, gesture: g }).then((r) => {
    st.pending = false;
    if (!r) return;
    if (!r.ok) {
      ui.react(r);
      if (r.tired || r.anim === 'sleep' || r.anim === 'sick') setTimeout(() => { if (ui.view.capture && st.trick) ui.release(); }, 1600);
      return;
    }
    showResult(ui, r, true);
    if (ui.view.capture && st.trick) ui.setHint(hintText(ui));
  });
}

function showResult(ui, r, mine) {
  const def = byId[r.trick];
  if (!def) return;
  if (r.success) {
    play(ui, def.id, false, () => {
      ui.setAnim('happy', 1400);
      ui.hearts(r.newly ? 3 : 1);
      if (mine) ui.say(r.say, 2400);
      if (r.newly) celebrate(ui, def, mine);
      else if (mine && r.unlockedNext) ui.toast(`Nuovo trucco da insegnare: <b>${ui.esc(byId[r.unlockedNext].label)}</b>`, '#ffc23d');
      if (ui.sfx.happy) ui.sfx.happy();
    });
  } else {
    play(ui, def.id, true, () => {
      ui.say('?', 1100);
      if (mine) setTimeout(() => ui.say(r.say, 2200), 1000);
    });
  }
}

function celebrate(ui, def, mine) {
  const cols = ['#ff8fa8', '#ffc23d', '#3d7bff', '#2fa36b'];
  for (let i = 0; i < 16; i++) setTimeout(() => ui.star(ui.rand(40, 350), ui.rand(80, 320), cols[i % cols.length]), i * 70);
  if (ui.sfx.hatch) ui.sfx.hatch();
  if (mine) ui.toast(`Ha imparato: <b>${ui.esc(def.label)}</b>!`, '#ffc23d');
}

// ---------- il menu dei trucchi ----------
function rowStatus(ui, def, t) {
  const tr = trickState(ui.s, def.id);
  if (!unlocked(ui.s, def.id)) {
    const prev = TRICKS[TRICKS.indexOf(def) - 1];
    return { locked: true, text: `Si sblocca quando ${prev.label} arriva al ${RULES.unlockAt}%.` };
  }
  const { left, freshAt } = attemptsLeft(ui.s, def.id, t);
  const hh = new Date(freshAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const tired = left ? `${left} ${left === 1 ? 'prova utile' : 'prove utili'} adesso.` : `È stanco di questo trucco: riprova verso le ${hh}.`;
  let tag = '', text = '';
  if (tr.learnedAt && tr.rusty) { tag = '<span class="trk-tag rusty">Arrugginito</span>'; text = `Non lo ripassa da un po': serve un ripasso. ${tired}`; }
  else if (tr.learnedAt) { tag = '<span class="trk-tag">Imparato</span>'; text = `Ripassatelo ogni tanto, se no se lo dimentica. ${tired}`; }
  else text = `${def.how}. ${tr.tries ? tired : 'Non ci avete ancora provato.'}`;
  return { locked: false, tag, text, tired: !left, tr };
}

function openMenu(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || s.pet.away) return;
  const t = ui.now(), p = s.pet;
  const note = p.asleep ? '<p class="muted">Sta dormendo: le lezioni quando si sveglia.</p>'
    : p.sick ? '<p class="muted">Non sta bene: prima curatelo.</p>'
      : '<p class="muted">Pochi minuti al giorno, tutti i giorni: impara piano piano. Se insistete troppo si stanca.</p>';
  const off = p.asleep || p.sick;
  const rows = TRICKS.map((def) => {
    const r = rowStatus(ui, def, t);
    if (r.locked) return `<button type="button" class="trk-row" disabled><b>???</b><em>${LOCK}</em><small>${r.text}</small></button>`;
    const pct = Math.floor(r.tr.p);
    const cls = r.tr.learnedAt ? (r.tr.rusty ? 'rusty' : 'done') : '';
    return `<button type="button" class="trk-row" data-trick="${def.id}" ${off || r.tired ? 'disabled' : ''}>
      <b>${def.label}${r.tag}</b><em>${pct}%</em>
      <span class="trk-bar"><span class="${cls}" style="width:${pct}%"></span></span><small>${r.text}</small></button>`;
  }).join('');
  ui.openSheet(`<h2>Insegnagli un trucco</h2>${note}<div class="trk-list">${rows}</div>`, 'tricks');
  const body = document.getElementById('sheetBody');
  body.querySelectorAll('[data-trick]').forEach(b => b.addEventListener('click', () => {
    ui.closeSheet();
    lesson(ui, b.dataset.trick);
  }));
}

function lesson(ui, id) {
  st.trick = id; st.stroke = null; st.lastTap = null; st.pending = false;
  ui.capture({
    hint: '',
    down(pt) {
      const r = now();
      const after = st.lastTap && r - st.lastTap.t < 450 && Math.hypot(pt.x - st.lastTap.x, pt.y - st.lastTap.y) < 50;
      st.stroke = { pts: [{ x: pt.x, y: pt.y, t: r }], afterTap: after, fired: false };
    },
    move(pt) {
      if (st.stroke && !st.stroke.fired) st.stroke.pts.push({ x: pt.x, y: pt.y, t: now() });
    },
    up(pt) {
      const sk = st.stroke;
      st.stroke = null;
      if (!sk || sk.fired) return;
      sk.pts.push({ x: pt.x, y: pt.y, t: now() });
      let g = classify(sk.pts);
      if (g === 'tap') st.lastTap = { x: pt.x, y: pt.y, t: now() };
      if (g === 'hold' && sk.afterTap) g = 'tapHold';
      gesture(ui, g, sk.pts[0]);
    },
    end() { st.trick = null; st.stroke = null; removeHint(); },
  });
  ui.setHint(hintText(ui));
  if (Math.abs(ui.view.x - 195) > 20 && !ui.s.pet.asleep) ui.walkTo(195, 120);
}

// "Tocca due volte e tieni premuto": scatta mentre si tiene premuto, senza aspettare che si stacchi il dito.
function holdCheck(ui) {
  const sk = st.stroke;
  if (!sk || !sk.afterTap || sk.fired || !ui.view.capture) return;
  if (now() - sk.pts[0].t < 700) return;
  const a = sk.pts[0];
  if (sk.pts.some(p => Math.hypot(p.x - a.x, p.y - a.y) > 16)) return;
  sk.fired = true;
  st.lastTap = null;
  gesture(ui, 'tapHold', a);
}

// ---------- il Diario ----------
function diary(ui) {
  const s = ui.s;
  if (!s || !s.pet) return '';
  const p = s.pet, esc = ui.esc;
  const tried = TRICKS.filter(d => trickState(s, d.id).tries > 0);
  let rows = '';
  for (const def of TRICKS) {
    if (!unlocked(s, def.id)) { rows += `<div class="m"><span>???</span><i><span style="width:0"></span></i><em>${LOCK}</em></div>`; break; }
    const tr = trickState(s, def.id);
    const c = tr.learnedAt ? (tr.rusty ? '#c9a27a' : '#ffc23d') : '';
    rows += `<div class="m"><span>${def.label}</span><i><span style="width:${Math.floor(tr.p)}%;${c ? `background:${c}` : ''}"></span></i><em>${Math.floor(tr.p)}</em></div>`;
  }
  const notes = [];
  const learned = TRICKS.filter(d => trickState(s, d.id).learnedAt);
  const rusty = learned.filter(d => trickState(s, d.id).rusty);
  if (learned.length) notes.push(`Sa fare: ${learned.map(d => d.label).join(', ')}.`);
  if (rusty.length) notes.push(`${rusty.map(d => d.label).join(', ')}: ${rusty.length === 1 ? 'è arrugginito' : 'sono arrugginiti'}, serve un ripasso.`);
  const top = trainerOf(s), tot = practiceBy(s);
  if (top) {
    const other = Object.keys(tot).find(id => id !== top);
    notes.push(`Obbedisce meglio a ${esc(ui.player(top).name)}, che l'ha allenato di più (${tot[top]} prove${other ? ` contro ${tot[other] || 0}` : ''}).`);
  } else if (tried.length) notes.push('Vi ascolta allo stesso modo: lo state allenando tutti e due.');
  const intro = tried.length ? '' : `<p class="muted">${esc(p.name)} non conosce ancora nessun trucco. Provate da Gioca → Trucchi: ci vuole pazienza, un po' ogni giorno.</p>`;
  return `<h3>I trucchi</h3>${intro}<div class="meters">${rows}</div>${notes.length ? `<p style="margin-top:10px">${notes.join(' ')}</p>` : ''}`;
}

// ---------- si mette in mostra da solo ----------
function showOff(ui) {
  const r = now();
  if (!st.nextShow) { st.nextShow = r + ui.rand(3, 6) * 60e3; return; }
  if (r < st.nextShow) return;
  const s = ui.s, v = ui.view;
  const sheet = document.getElementById('sheet');
  if (!s || s.phase !== 'pet' || !s.pet || s.pet.away || s.pet.asleep || s.pet.sick || s.pet.mood < 40) return;
  if (v.mode !== 'idle' || v.busy || v.capture || st.anim || document.hidden || (sheet && !sheet.hidden)) return;
  st.nextShow = r + ui.rand(4, 9) * 60e3;
  const known = TRICKS.filter(d => trickState(s, d.id).learnedAt);
  if (!known.length) return;
  const def = known[Math.floor(Math.random() * known.length)];
  const rusty = trickState(s, def.id).rusty;
  v.tx = v.x;
  ui.say('Guarda cosa so fare!', 1800);
  setTimeout(() => {
    if (ui.view.busy || st.anim || !ui.s || !ui.s.pet || ui.s.pet.asleep) return;
    play(ui, def.id, rusty, () => {
      if (rusty) ui.say('Ehm… come si faceva?', 2000);
      else { ui.setAnim('happy', 1200); ui.hearts(1); }
    });
  }, 1300);
}

export default {
  id: 'tricks',
  games: [{
    id: 'tricks', label: 'Trucchi', icon: ICON,
    desc: 'Insegnagli Seduto, Zampa e altri trucchi. Ci vuole pazienza: un po\' ogni giorno.',
    start(ui) { openMenu(ui); },
  }],
  install(ui) {
    const el = document.createElement('style');
    el.id = 'trk-style';
    el.textContent = CSS;
    document.head.appendChild(el);
  },
  onEvent(ev, ui, mine) {
    if (mine || ev.type !== 'tricks.try' || !ev.result || !ev.result.ok) return;
    const r = ev.result, def = byId[r.trick];
    if (!def) return;
    if (r.newly) { ui.toastBy(ev.by, `gli ha insegnato ${def.label}!`); }
    else if (now() - st.lastToast > 120e3) { st.lastToast = now(); ui.toastBy(ev.by, `gli sta insegnando ${def.label}`); }
    if (!st.anim && !ui.view.busy && !ui.view.capture && ui.s && ui.s.pet && !ui.s.pet.asleep) showResult(ui, r, false);
  },
  drawItems() { return ''; },
  frame(ui) {
    holdCheck(ui);
    animFrame(ui);
    drawHint(ui);
    showOff(ui);
    return !!st.anim; // piena velocità finché dura la mossa
  },
  diary,
};
