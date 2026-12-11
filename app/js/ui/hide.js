// Modulo "hide": Nascondino. Interfaccia sul telefono.
// a) "Nascondi un biscotto": tocchi un nascondiglio, lui annusa in giro ("Acqua…", "Fuochino…", "Fuoco!").
// b) "Cercalo tu": si nasconde lui, si vede solo un pezzetto; tocchi i nascondigli per trovarlo.

const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="6" y="18" width="28" height="16" rx="6" fill="#9b6bd6"/><ellipse cx="20" cy="18" rx="12" ry="4" fill="#b48ae6"/><circle cx="29" cy="12" r="4" fill="#ff8fa8"/><path d="M27 15 q-3 3 -4 6" stroke="#e0832f" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="14" cy="27" r="1.8" fill="#2b1838"/><circle cx="22" cy="27" r="1.8" fill="#2b1838"/></svg>`;

const COOKIE = `<circle r="11" fill="#e0a35a"/><circle r="11" fill="none" stroke="#b9773a" stroke-width="2"/><circle cx="-4" cy="-3" r="2" fill="#6b3d1f"/><circle cx="4" cy="-1" r="1.8" fill="#6b3d1f"/><circle cx="-1" cy="5" r="1.7" fill="#6b3d1f"/>`;

// La stanza di oggi, se ui.homeSpots() non c'è.
const FALLBACK_SPOTS = [
  { x: 320, y: 432, label: 'la cuccia' },
  { x: 180, y: 482, label: 'il tappeto' },
  { x: 321, y: 380, label: 'la lampada' },
  { x: 261, y: 80, label: 'la pianta' },
  { x: 110, y: 220, label: 'il davanzale' },
  { x: 280, y: 200, label: 'la bacheca' },
];

let game = null;     // la partita in corso su questo telefono

function spots(ui) {
  let list = null;
  try { if (typeof ui.homeSpots === 'function') list = ui.homeSpots(); } catch (err) { console.error(err); }
  list = Array.isArray(list) ? list.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)) : [];
  if (list.length < 3) list = FALLBACK_SPOTS;
  return list.slice(0, 8).map((p, i) => ({ x: p.x, y: p.y, label: p.label || 'lì', i }));
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function nearest(list, pt, max = 48) {
  let best = null, bd = max;
  for (const p of list) { const d = dist(p, pt); if (d < bd) { bd = d; best = p; } }
  return best;
}

function hidePet(ui, hidden) {
  if (!ui.G || !ui.G.pet) return;
  ui.G.pet.style.visibility = hidden ? 'hidden' : '';
}
function hop(ui, cls = 'hd-hop') {
  const el = ui.G && ui.G.pet;
  if (!el) return;
  el.classList.remove('hd-hop', 'hd-sniff');
  void el.getBoundingClientRect();
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 900);
}

// Cammina verso x; robusto se qualcos'altro sposta il cucciolo nel frattempo (vedi frame).
function goTo(ui, x, speed, then) {
  if (!game) return;
  game.walk = { x: ui.clampN(x, 50, 330), then };
  ui.view.onArrive = null;
  ui.view.tx = game.walk.x;
  ui.view.speed = speed;
}
const later = (g, ms, f) => setTimeout(() => { if (game === g) f(); }, ms);

function cleanup(ui) {
  if (!game) return;
  game = null;
  hidePet(ui, false);
  ui.view.busy = false;
  ui.view.onArrive = null;
  ui.view.tx = ui.view.x;
}
// Chiude la partita g (se è ancora quella in corso) e rilascia i tocchi, se non l'ha già fatto "Fatto".
function finish(ui, g) {
  if (!g || game !== g) return;
  cleanup(ui);
  if (!g.released) ui.release();
}

function canStart(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || s.pet.away) return false;
  if (s.pet.asleep) { ui.say('Zzz… sta dormendo.'); return false; }
  if (ui.view.busy) { ui.say('Un attimo, è occupato!'); return false; }
  return true;
}

function choose(ui) {
  if (!canStart(ui)) return;
  ui.openSheet(`<h2>Nascondino</h2>
    <div class="games">
      <button type="button" class="game" data-hd="treat">${ICON}<b>Nascondi un biscotto</b><small>Lo nascondi tu, lui lo cerca annusando. Più è in forma e più ti vuole bene, prima lo trova.</small></button>
      <button type="button" class="game" data-hd="seek">${ICON}<b>Cercalo tu</b><small>Si nasconde lui: guarda bene, spunta sempre qualcosa…</small></button>
    </div>`, 'hide');
  const body = document.getElementById('sheetBody');
  body.querySelectorAll('[data-hd]').forEach(b => b.addEventListener('click', () => {
    ui.closeSheet();
    if (!canStart(ui)) return;
    if (b.dataset.hd === 'treat') startTreat(ui); else startSeek(ui);
  }));
}

// ---------- a) nascondi un biscotto ----------
function startTreat(ui) {
  const g = game = { mode: 'treat', phase: 'pick', spots: spots(ui), treat: null, visited: [], tries: 0, walk: null };
  ui.view.busy = true;
  ui.capture({
    hint: 'Tocca un nascondiglio per il biscotto',
    down(pt) {
      if (game !== g || g.phase !== 'pick') return;
      const sp = nearest(g.spots, pt, 56);
      if (!sp) { ui.beep(300, 0.05, 'triangle', 0.02); return; }
      g.treat = sp;
      g.phase = 'hiding';
      ui.setHint('');
      ui.sfx.pop();
      ui.fxAdd(`<g transform="translate(${sp.x} ${sp.y})"><g class="hd-tuck">${COOKIE}</g></g>`, ui.G.fx2, 900);
      later(g, 500, () => ui.sparkle(sp.x, sp.y, '#ffc23d'));
      later(g, 900, () => { ui.say('Lo trovo io! *snif snif*', 1600); ui.setAnim('happy', 900); hop(ui); });
      later(g, 2000, () => { g.phase = 'search'; ui.setHint('Sta cercando…'); searchNext(ui, g, null); });
    },
    end() { g.released = true; cleanup(ui); },
  });
  ui.say('Nascondi il biscotto, non guardo!', 2400);
  ui.setAnim('sleep', 1800); // occhi chiusi, per non sbirciare
}

// Più energia e più legame = va più spesso dritto al punto giusto.
function skill(ui) {
  const p = ui.s.pet;
  const bond = (p.bond && ui.me && p.bond[ui.me.pid]) || 0;
  return ui.clampN((p.energy * 0.5 + bond * 0.5) / 100, 0, 1);
}
function pickNext(ui, g, last) {
  const left = g.spots.filter(p => !g.visited.includes(p));
  if (left.length <= 1) return left[0];
  const k = skill(ui), r = Math.random();
  // annusa la pista giusta
  if (r < 0.15 + 0.55 * k) return left.reduce((a, b) => (dist(a, g.treat) < dist(b, g.treat) ? a : b));
  // "fuochino": prova vicino a dove era
  if (last && last.hot && Math.random() < 0.5 + 0.4 * k) return left.reduce((a, b) => (dist(a, last.sp) < dist(b, last.sp) ? a : b));
  return left[Math.floor(Math.random() * left.length)];
}
function searchNext(ui, g, last) {
  if (game !== g) return;
  const sp = pickNext(ui, g, last);
  if (!sp) { finish(ui, g); return; }
  g.visited.push(sp);
  g.tries++;
  goTo(ui, sp.x, 95 + skill(ui) * 70, () => {
    ui.view.look = { x: sp.x, y: sp.y }; ui.view.lookUntil = performance.now() + 1500;
    hop(ui, 'hd-sniff');
    ui.say('*snif snif*', 800);
    later(g, 850, () => {
      if (sp === g.treat) { foundTreat(ui, g, sp); return; }
      const d = dist(sp, g.treat);
      const hot = d < 130;
      ui.say(hot ? 'Fuochino…' : 'Acqua…', 1100);
      if (hot) ui.sfx.tap();
      later(g, 1000, () => searchNext(ui, g, { sp, hot }));
    });
  });
}
function foundTreat(ui, g, sp) {
  g.phase = 'done';
  ui.say('Fuoco!', 1000);
  ui.sfx.ding();
  ui.fxAdd(`<g transform="translate(${sp.x} ${sp.y})"><g class="hd-pop">${COOKIE}</g></g>`, ui.G.fx2, 800);
  later(g, 900, () => { ui.setAnim('eat', 1600); ui.sfx.eat(); });
  later(g, 2500, async () => {
    const tries = g.tries;
    const r = await ui.act('hide.result', { mode: 'treat', found: true, tries });
    finish(ui, g);
    if (r) { ui.react(r); if (r.ok) ui.hearts(2); }
  });
}

// ---------- b) cercalo tu ----------
function startSeek(ui) {
  const list = spots(ui);
  const g = game = { mode: 'seek', phase: 'hiding', spots: list, where: list[Math.floor(Math.random() * list.length)], checked: [], tries: 0, walk: null };
  ui.view.busy = true;
  ui.capture({
    hint: 'Chiudi gli occhi e conta fino a tre…',
    down(pt) {
      if (game !== g || g.phase !== 'seek') return;
      const sp = nearest(g.spots, pt, 56);
      // un tocco a vuoto (o su un posto già guardato) risponde comunque, piano
      if (!sp || g.checked.includes(sp)) { ui.beep(300, 0.05, 'triangle', 0.02); if (sp) ui.sparkle(sp.x, sp.y, '#d9cbe2'); return; }
      g.tries++;
      if (sp === g.where) { foundPet(ui, g, true); return; }
      g.checked.push(sp);
      ui.sparkle(sp.x, sp.y, '#b9a6c9');
      giggle(ui, g);
    },
    end() {
      g.released = true;
      // "Fatto" prima di trovarlo: salta fuori da solo
      if (game === g && g.phase === 'seek') { foundPet(ui, g, false); return; }
      cleanup(ui);
    },
  });
  ui.say('Conta fino a tre!', 1400);
  for (let i = 0; i < 6; i++) later(g, 900 + i * 60, () => ui.sparkle(ui.view.x + ui.rand(-40, 40), ui.FLOOR - ui.rand(10, 90), '#fff'));
  later(g, 1100, () => hidePet(ui, true));
  later(g, 2600, () => {
    g.phase = 'seek';
    ui.setHint('Dov\'è finito? Tocca dove si nasconde');
    giggle(ui, g);
  });
}
function giggle(ui, g) {
  const w = g.where;
  const x = ui.clampN(w.x + ui.rand(-70, 70), 40, 350), y = ui.clampN(w.y - ui.rand(20, 60), 70, 520);
  ui.fxAdd(`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><text class="fx-up hd-giggle" text-anchor="middle">ihihi</text></g>`, ui.G.fx2, 1200);
  [1320, 1480, 1320].forEach((f, i) => ui.beep(f, 0.06, 'sine', 0.03, i * 0.09));
  g.wiggle = (g.wiggle || 0) + 1; // il pezzetto che spunta si muove
}
function foundPet(ui, g, found) {
  g.phase = 'done';
  ui.setHint('');
  const w = g.where;
  ui.view.x = ui.view.tx = ui.clampN(w.x, 50, 330);
  hidePet(ui, false);
  hop(ui);
  ui.setAnim('happy', 1600);
  ui.say(found ? 'Bu! Mi hai trovato!' : 'Ero qui! Ihihi!', 1800);
  ui.sfx.love();
  ui.hearts(found ? 3 : 1);
  const tries = Math.max(1, g.tries);
  later(g, 1400, async () => {
    const r = await ui.act('hide.result', { mode: 'seek', found, tries });
    finish(ui, g);
    if (r && !r.ok) ui.react(r);
  });
}

// Il pezzetto che spunta da dietro il nascondiglio, con i colori della specie.
function peekMarkup(ui, sp) {
  const s = ui.s, species = s.pet.species;
  const SP = ui.S.SPECIES[species] || ui.S.SPECIES.briciola;
  const c = SP.colors;
  let bit;
  switch (species) {
    case 'muschio':
      bit = `<path d="M0 10 C0 4 0 0 2 -4" stroke="${c.b2}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M2 -3 C8 -12 20 -10 23 -6 C16 0 8 1 2 -3Z" fill="#5fb84a"/>`;
      break;
    case 'nuvola':
      bit = `<circle cx="-6" cy="4" r="7" fill="#e2e7ff"/><circle cx="4" cy="-1" r="9" fill="#eef1ff"/><circle cx="13" cy="5" r="6" fill="#e2e7ff"/>`;
      break;
    case 'brace':
      bit = `<path d="M0 10 C-10 5 -6 -4 -1 -12 C1 -4 7 -6 6 -13 C15 -4 12 6 0 10Z" fill="#ffc23d"/><path d="M0 9 C-5 6 -3 1 0 -3 C1 1 5 1 4 -3 C7 3 6 7 0 9Z" fill="#ff8a3d"/>`;
      break;
    case 'perla':
      bit = `<circle cx="0" cy="0" r="9" fill="#f3cbdd"/><circle cx="0" cy="0" r="4" fill="#ffb0cc"/>`;
      break;
    case 'stellino':
      bit = `<path d="M0 12 Q-2 6 0 2" stroke="${c.b2}" stroke-width="3" fill="none" stroke-linecap="round"/><path transform="translate(0 -4) scale(.8)" d="M0 -11 L3.2 -3.5 11 -3.4 4.8 1.6 7 9.5 0 5 -7 9.5 -4.8 1.6 -11 -3.4 -3.2 -3.5Z" fill="#ffd34d"/>`;
      break;
    case 'tartufo': // la punta bianca della coda
      bit = `<path d="M-2 14 Q-4 4 2 -6" stroke="${c.b1}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M0 -1 Q1 -6 3 -9" stroke="#fff6ea" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
      break;
    case 'pigiamino': // un angolo del cappuccio morbido
      bit = `<path d="M-10 14 C-10 0 -2 -8 8 -8 C16 -8 20 0 20 14Z" fill="${c.b1}"/><path d="M-4 14 C-4 4 2 -2 8 -2 C14 -2 15 6 15 14Z" fill="${c.bl}" opacity=".7"/>`;
      break;
    case 'dino': // la coda verde a punta
      bit = `<path d="M-6 16 C-6 4 0 -6 8 -14 C6 -4 8 6 10 16Z" fill="${c.b1}"/><g fill="${c.b2}" opacity=".6"><circle cx="2" cy="4" r="1.6"/><circle cx="5" cy="-4" r="1.2"/></g>`;
      break;
    case 'lillo': // la punta di un'aletta color menta
      bit = `<path d="M0 14 C-2 2 4 -8 16 -12 C12 -6 14 -2 12 2 C16 0 18 4 16 8 C10 8 4 10 0 14Z" fill="${c.spot}"/><path d="M2 10 L13 -8 M4 11 L14 4" stroke="#5fae8e" stroke-width="1.2" fill="none" opacity=".6"/>`;
      break;
    case 'tic': // la chiavetta per la carica
      bit = `<path d="M0 14 V2" stroke="#8c7154" stroke-width="3.4" stroke-linecap="round"/><path d="M0 3 C-9 0 -10 -10 -2 -8 C0 -8 0 -5 0 -4 C0 -5 0 -8 2 -8 C10 -10 9 0 0 3Z" fill="${c.spot}"/>`;
      break;
    case 'lupetto': // la coda folta grigia con la punta chiara
      bit = `<path d="M-6 16 C-10 4 -4 -8 6 -12 C4 -4 8 4 8 16Z" fill="${c.b1}"/><path d="M6 -12 C2 -8 1 -4 2 0 C5 -3 7 -7 6 -12Z" fill="${c.bl}"/>`;
      break;
    case 'pinna': // la pinna da squalo che fende… il divano
      bit = `<path d="M-8 14 C-2 6 4 -6 4 -14 C10 -6 14 4 14 14Z" fill="${c.b1}"/><path d="M4 -14 C6 -6 9 2 10 14" stroke="${c.b2}" stroke-width="1.5" fill="none" opacity=".5"/>`;
      break;
    case 'volt': // l'antenna con la luce azzurra
      bit = `<path d="M0 14 V-2" stroke="${c.b2}" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-5" r="5" fill="${c.spot}"/><circle cx="-1.5" cy="-6.5" r="1.6" fill="#fff" opacity=".9"/>`;
      break;
    case 'bongo': // la coda a ricciolo della scimmietta
      bit = `<path d="M-2 16 C-4 4 4 -4 10 -8 C16 -12 18 -4 12 -2 C8 0 8 -6 12 -6" stroke="${c.b1}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      break;
    case 'zigzag': // la punta della coda del serpentello, con un anello d'oro
      bit = `<path d="M-6 16 C-6 6 6 6 4 -4 C3 -10 8 -12 10 -10" stroke="${c.b1}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M1 3 l6 -2" stroke="${c.spot}" stroke-width="2.4" stroke-linecap="round"/>`;
      break;
    case 'rocco': // la coda seghettata del coccodrillino
      bit = `<path d="M-10 16 C-6 4 2 -6 14 -10 C10 -2 8 8 6 16Z" fill="${c.b1}"/><path d="M-4 6 l3 -4 2 3 3 -5 2 3 3 -5" stroke="${c.b2}" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`;
      break;
    default: // briciola: la punta di un'antenna
      bit = `<path d="M-4 14 Q-2 4 2 -2" stroke="${c.b2}" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="2" cy="-4" r="5" fill="#ff8fa8"/><circle cx="0.5" cy="-5.5" r="1.6" fill="#fff" opacity=".8"/>`;
  }
  // e un bordino di pancia che sbuca di lato
  const body = `<path d="M10 16 q8 -10 16 0 z" fill="${c.b1}"/><path d="M16 16 q4 -5 8 0z" fill="${c.b2}" opacity=".45"/>`;
  const side = sp.x > 195 ? -1 : 1;
  return `<g transform="translate(${sp.x + side * 18} ${sp.y - 14}) scale(${side} 1)"><g class="hd-peek${(game.wiggle || 0) % 2 ? ' b' : ''}">${body}${bit}</g></g>`;
}

function spotMarker(sp, cls) {
  return `<g transform="translate(${sp.x} ${sp.y})"><circle class="${cls}" r="24" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-width="3" stroke-dasharray="6 6"/></g>`;
}

export default {
  id: 'hide',
  games: [{
    id: 'hide', label: 'Nascondino', icon: ICON,
    desc: 'Nascondi un biscotto e lui lo cerca, oppure si nasconde lui e lo cerchi tu.',
    start(ui) { choose(ui); },
  }],
  install(ui) {
    if (document.getElementById('hd-style')) return;
    const st = document.createElement('style');
    st.id = 'hd-style';
    st.textContent = `
      .hd-spot { transform-box: fill-box; transform-origin: center; animation: hdpulse 1.4s ease-in-out infinite; }
      .hd-checked { opacity: .35; }
      .hd-tuck { transform-box: fill-box; transform-origin: center; animation: hdtuck .8s ease-in forwards; }
      .hd-pop { transform-box: fill-box; transform-origin: center; animation: hdpop .7s ease-out forwards; }
      .hd-peek { transform-box: fill-box; transform-origin: 50% 100%; animation: hdpeek 2.2s ease-in-out infinite; }
      .hd-peek.b { animation-name: hdpeek2; }
      .hd-giggle { font-family: Fredoka, sans-serif; font-weight: 700; font-size: 17px; fill: #2b1838; paint-order: stroke; stroke: #fff; stroke-width: 4px; }
      #petG.hd-hop { animation: hdhop .45s ease-out; }
      #petG.hd-sniff { animation: hdsniff .7s ease-in-out; }
      @keyframes hdpulse { 0%, 100% { transform: scale(1); opacity: .9; } 50% { transform: scale(1.12); opacity: .55; } }
      @keyframes hdtuck { 0% { transform: translateY(-40px) scale(1.2); opacity: 1; } 50% { transform: translateY(0) scale(1); } 100% { transform: scale(.1) rotate(160deg); opacity: 0; } }
      @keyframes hdpop { 0% { transform: scale(.2); opacity: 0; } 40% { transform: translateY(-18px) scale(1.2); opacity: 1; } 100% { transform: translateY(-6px) scale(1); opacity: 0; } }
      @keyframes hdpeek { 0%, 70%, 100% { transform: rotate(0); } 80% { transform: rotate(-10deg); } 90% { transform: rotate(8deg); } }
      @keyframes hdpeek2 { 0%, 70%, 100% { transform: rotate(0); } 80% { transform: rotate(10deg); } 90% { transform: rotate(-8deg); } }
      @keyframes hdhop { 0% { transform: translateY(0); } 40% { transform: translateY(-26px); } 70% { transform: translateY(0); } 85% { transform: translateY(-6px); } 100% { transform: translateY(0); } }
      @keyframes hdsniff { 0%, 100% { transform: translateY(0); } 25%, 75% { transform: translateY(4px); } 50% { transform: translateY(-2px); } }
    `;
    document.head.appendChild(st);
  },
  onEvent(ev, ui, mine) {
    if (mine || ev.type !== 'hide.result') return;
    const r = ev.result || {};
    if (!r.ok) return;
    const pid = ev.by;
    ui.toastBy(pid, r.mode === 'treat' ? 'gli ha nascosto un biscotto: l\'ha trovato!' : 'ha giocato a nascondino con lui');
    if (!game && ui.s && ui.s.pet && !ui.s.pet.asleep) { ui.hearts(1, ui.player(pid).color); ui.setAnim('happy', 1200); }
  },
  drawItems(ui) {
    if (!game || !ui.s || !ui.s.pet) return '';
    if (game.mode === 'treat') return game.phase === 'pick' ? game.spots.map(p => spotMarker(p, 'hd-spot')).join('') : '';
    if (game.phase === 'hiding') return '';
    let out = '';
    if (game.phase === 'seek') out += game.spots.map(p => spotMarker(p, game.checked.includes(p) ? 'hd-checked' : 'hd-spot')).join('');
    if (game.phase === 'seek') out += peekMarkup(ui, game.where);
    return out;
  },
  frame(ui) {
    if (!game) return;
    const s = ui.s;
    // se si addormenta o parte, si smette di giocare
    if (!s || s.phase !== 'pet' || s.pet.away || s.pet.asleep) { finish(ui, game); return; }
    if (game.mode === 'seek' && game.phase !== 'done' && game.phase !== 'hiding') hidePet(ui, true);
    const w = game.walk;
    if (w) {
      ui.view.tx = w.x;
      ui.view.onArrive = null;
      if (Math.abs(ui.view.x - w.x) <= 1.5) { game.walk = null; w.then(); }
    }
    return !!game;
  },
  diary() { return ''; },
};
