// Modulo "xylo": il piccolo xilofono. Interfaccia sul telefono.
// Otto barre colorate (Do maggiore). Lui balla a ogni nota; su "Fra Martino" fa il ballo speciale.
// Se l'altro è online, sente le note anche lui (a pacchetti, con xylo.notes).
import * as SE from '../features/secret.js';
import { TUNE, MAX_BATCH, hasMelody } from '../features/xylo.js';

const NOTES = [
  { n: 'Do', f: 523.25, c: '#ff5a7a' },
  { n: 'Re', f: 587.33, c: '#ff8a3d' },
  { n: 'Mi', f: 659.25, c: '#ffc23d' },
  { n: 'Fa', f: 698.46, c: '#5fb84a' },
  { n: 'Sol', f: 783.99, c: '#3dbbc9' },
  { n: 'La', f: 880.0, c: '#3d7bff' },
  { n: 'Si', f: 987.77, c: '#8a5cf6' },
  { n: 'Do', f: 1046.5, c: '#e23d78' },
];

const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="10" width="5" height="22" rx="2" fill="#ff5a7a"/><rect x="11" y="12" width="5" height="18" rx="2" fill="#ffc23d"/><rect x="18" y="13" width="5" height="16" rx="2" fill="#5fb84a"/><rect x="25" y="14" width="5" height="14" rx="2" fill="#3d7bff"/><rect x="32" y="15" width="5" height="12" rx="2" fill="#8a5cf6"/><path d="M8 36 L30 4" stroke="#2b1838" stroke-width="2.4" stroke-linecap="round"/><circle cx="30" cy="4" r="3" fill="#2b1838"/></svg>`;

let game = null;            // { seq, count, melodyAt, batch, batchT0, timer, el }
let lastPartnerToast = 0;

// ---------- suono: un colpo di martelletto ----------
let ac = null;
function soundOn(ui) {
  const p = ui.store && ui.store.get('nido.prefs.v1');
  return !p || p.sound !== false;
}
function mallet(ui, i, vol = 0.14) {
  const note = NOTES[i];
  if (!note || !soundOn(ui)) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.005, f = note.f;
    const out = ac.createGain();
    out.gain.value = vol * (ui.sfxGain ? ui.sfxGain() : 1);
    out.connect(ac.destination);
    const partial = (mult, amp, decay, type = 'sine') => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f * mult, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
      o.connect(g).connect(out);
      o.start(t0);
      o.stop(t0 + decay + 0.05);
    };
    partial(1, 1, 0.9);           // la nota
    partial(3.93, 0.32, 0.16);    // il "tic" del legno
    partial(10.2, 0.1, 0.05, 'triangle');
  } catch {
    ui.beep(note.f, 0.3, 'triangle', 0.06);
  }
}

// ---------- lui che balla ----------
function bounce(ui, i) {
  const s = ui.s;
  if (!s || !s.pet || s.pet.asleep || s.pet.away || s.phase !== 'pet') return;
  const el = ui.G && ui.G.pet;
  if (el && !el.classList.contains('xy-dance')) {
    el.classList.remove('xy-hop', 'xy-hop2');
    void el.getBoundingClientRect();
    el.classList.add(i % 2 ? 'xy-hop2' : 'xy-hop');
  }
  ui.setAnim('happy', 380);
  const k = ui.petScale(ui.now());
  const x = ui.view.x + ui.rand(-40, 40) * k, y = ui.petBase() - ui.rand(80, 110) * k;
  ui.fxAdd(`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><text class="fx-up xy-note" fill="${NOTES[i].c}" text-anchor="middle">${i % 3 === 0 ? '♫' : '♪'}</text></g>`, ui.G.fx2, 1150);
}
function dance(ui) {
  const el = ui.G && ui.G.pet;
  if (el) {
    el.classList.remove('xy-hop', 'xy-hop2', 'xy-dance');
    void el.getBoundingClientRect();
    el.classList.add('xy-dance');
    setTimeout(() => el.classList.remove('xy-dance'), 2600);
  }
  ui.setAnim('love', 2600);
  ui.say('Fra Martino! Din don dan!', 2600);
  ui.hearts(4);
  const k = ui.petScale(ui.now());
  for (let j = 0; j < 8; j++) {
    setTimeout(() => ui.star(ui.view.x + ui.rand(-70, 70) * k, ui.petBase() - ui.rand(30, 130) * k, NOTES[j].c), j * 140);
  }
}

// ---------- invio delle note all'altro ----------
function partnerOnline(ui) {
  const pid = ui.partnerId();
  return !!(pid && ui.presence && ui.presence.includes(pid));
}
function flush(ui) {
  if (!game || !game.batch.length) return;
  const notes = game.batch;
  game.batch = [];
  clearTimeout(game.timer);
  game.timer = null;
  ui.act('xylo.notes', { notes }, true);
}
function queue(ui, i) {
  if (!partnerOnline(ui)) return;
  const r = performance.now();
  if (!game.batch.length) {
    game.batchT0 = r;
    game.timer = setTimeout(() => flush(ui), 700);
  }
  game.batch.push([i, Math.round(r - game.batchT0)]);
  if (game.batch.length >= MAX_BATCH) flush(ui);
}

// ---------- la tastiera ----------
function hit(ui, i, btn) {
  if (!game) return;
  mallet(ui, i);
  bounce(ui, i);
  if (btn) {
    btn.classList.remove('hit');
    void btn.offsetWidth;
    btn.classList.add('hit');
  }
  game.seq.push(i);
  if (game.seq.length > 64) game.seq.splice(0, game.seq.length - 64);
  game.count++;
  queue(ui, i);
  // la canzone di Carmela (js/features/secret.js): il cucciolo riconosce il nome e smette di ascoltare per festeggiare
  if (!game.carmela && SE.hasTune(game.seq.slice(-SE.CARMELA_TUNE.length))) {
    const g = game; g.carmela = true;
    setTimeout(() => stop(ui, g, true), 700);
  }
  if (!game.melody && hasMelody(game.seq.slice(-TUNE.length))) {
    game.melody = true;
    setTimeout(() => { if (game) dance(ui); }, 250);
  }
}

function overlay(ui) {
  const el = document.createElement('div');
  el.className = 'xy-wrap';
  el.innerHTML = `<div class="xy-board">${NOTES.map((n, i) =>
    `<button type="button" class="xy-bar" data-i="${i}" style="--c:${n.c};--h:${100 - i * 6}%" aria-label="${n.n}"><i></i><span>${n.n}</span><i></i></button>`).join('')}</div>`;
  // Si suona anche strisciando il dito sulle barre (glissando): ogni dito ricorda l'ultima barra toccata.
  const fingers = new Map();
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.xy-bar');
    if (!b) return;
    e.preventDefault();
    fingers.set(e.pointerId, +b.dataset.i);
    hit(ui, +b.dataset.i, b);
  });
  el.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    if (!e.buttons) { fingers.delete(e.pointerId); return; } // lasciato fuori dalla tastiera
    const over = document.elementFromPoint(e.clientX, e.clientY);
    const b = over && over.closest ? over.closest('.xy-bar') : null;
    if (!b || !el.contains(b)) return;
    const i = +b.dataset.i;
    if (i === fingers.get(e.pointerId)) return;
    fingers.set(e.pointerId, i);
    hit(ui, i, b);
  });
  const lift = (e) => fingers.delete(e.pointerId);
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);
  // niente doppio tocco per lo zoom né menu del tasto lungo
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  document.getElementById('stage').appendChild(el);
  return el;
}

// Fine della suonata: manda il conto (una volta sola) e toglie la tastiera.
function stop(ui, g, release) {
  if (!g || game !== g) return;
  flush(ui);
  g.el.remove();
  game = null;
  if (ui.holdMusic) ui.holdMusic('xilofono', false);
  if (release) ui.release();
  if (g.count > 0) {
    const last = g.seq.slice(-64);
    const seq = g.melody && !hasMelody(last) ? [...TUNE, ...last.slice(-(64 - TUNE.length))] : last;
    ui.act('xylo.play', { count: g.count, melody: g.melody, seq }, release).then(r => { if (r && !release) ui.react(r); });
  }
}

function start(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || s.pet.away) return;
  if (s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return; }
  if (ui.holdMusic) ui.holdMusic('xilofono', true); // si suona noi: la musica di sottofondo aspetta
  const g = game = { seq: [], count: 0, melody: false, batch: [], batchT0: 0, timer: null, el: null };
  g.el = overlay(ui);
  ui.capture({
    hint: '',
    end() { stop(ui, g, false); },
  });
  if (!ui.view.busy) ui.walkTo(195, 90);
  ui.say('Suona! Io ballo!', 1800);
}

export default {
  id: 'xylo',
  games: [{
    id: 'xylo', label: 'Piccolo xilofono', icon: ICON,
    desc: 'Suona e lui balla. Conosci "Fra Martino"? Se l\'altro è online, sente anche lui.',
    start,
  }],
  install() {
    if (document.getElementById('xy-style')) return;
    const st = document.createElement('style');
    st.id = 'xy-style';
    st.textContent = `
      .xy-wrap { position: absolute; left: 10px; right: 10px; top: 56px; z-index: 3; pointer-events: none; }
      .xy-board { pointer-events: auto; display: flex; align-items: center; gap: 5px; height: 168px; padding: 12px 10px;
        background: #c98a5a; border-radius: 22px; box-shadow: inset 0 -6px 0 #a86c40, 0 3px 0 rgba(43,24,56,.15);
        touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
      .xy-bar { flex: 1; height: var(--h); min-width: 0; border: 0; padding: 6px 0; border-radius: 12px; background: var(--c);
        color: #fff; font-family: Fredoka, Nunito, sans-serif; font-weight: 700; font-size: 14px;
        display: flex; flex-direction: column; justify-content: space-between; align-items: center;
        box-shadow: inset 0 -5px 0 rgba(0,0,0,.18), inset 0 4px 0 rgba(255,255,255,.35);
        touch-action: none; -webkit-tap-highlight-color: transparent; }
      .xy-bar i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.75); }
      .xy-bar span { text-shadow: 0 1px 0 rgba(0,0,0,.2); }
      .xy-bar.hit { animation: xyhit .22s ease-out; }
      .xy-note { font-family: Fredoka, sans-serif; font-weight: 700; font-size: 24px; paint-order: stroke; stroke: #fff; stroke-width: 3px; }
      #petG.xy-hop { animation: xyhop .26s ease-out; }
      #petG.xy-hop2 { animation: xyhop2 .26s ease-out; }
      #petG.xy-dance { animation: xydance 2.5s ease-in-out; }
      @keyframes xyhit { 0% { transform: scale(.92) translateY(3px); filter: brightness(1.25); } 100% { transform: none; filter: none; } }
      @keyframes xyhop { 0%, 100% { transform: translateY(0); } 45% { transform: translateY(-14px); } }
      @keyframes xyhop2 { 0%, 100% { transform: translateY(0); } 45% { transform: translateY(-11px) translateX(3px); } }
      @keyframes xydance {
        0%, 100% { transform: translate(0, 0); }
        10% { transform: translate(-14px, -18px); } 20% { transform: translate(0, 0); }
        30% { transform: translate(14px, -18px); } 40% { transform: translate(0, 0); }
        50% { transform: translate(0, -34px); } 60% { transform: translate(0, 0); }
        70% { transform: translate(-10px, -12px); } 80% { transform: translate(10px, -12px); } 90% { transform: translate(0, -20px); } }
    `;
    document.head.appendChild(st);
  },
  onEvent(ev, ui, mine) {
    if (mine) return;
    const r = ev.result || {};
    if (ev.type === 'xylo.notes' && r.ok && Array.isArray(r.notes)) {
      for (const [i, dt] of r.notes) {
        setTimeout(() => { mallet(ui, i, game ? 0.08 : 0.12); bounce(ui, i); }, Math.min(8000, dt));
      }
      if (Date.now() - lastPartnerToast > 30000) {
        lastPartnerToast = Date.now();
        ui.toastBy(ev.by, 'sta suonando lo xilofono ♪');
      }
    } else if (ev.type === 'xylo.play' && r.ok) {
      if (r.melody) { ui.toastBy(ev.by, 'ha suonato Fra Martino e lui ha ballato!'); if (ui.s && ui.s.pet && !ui.s.pet.asleep) dance(ui); }
      else if (r.coins || r.count >= 12) ui.toastBy(ev.by, 'ha fatto un concerto allo xilofono');
    }
  },
  drawItems() { return ''; },
  frame(ui) {
    if (!game) return;
    const s = ui.s;
    // si è addormentato o è partito: si chiude come con "Fatto"
    if (!s || s.phase !== 'pet' || s.pet.away || s.pet.asleep) stop(ui, game, true);
    return !!game;
  },
  diary() { return ''; },
};

