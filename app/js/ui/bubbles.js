// Modulo "bubbles": interfaccia di Acchiappa le bolle.
// Le bolle vivono solo su questo telefono (fisica semplice, Math.random va bene qui);
// a "Fatto" si manda una sola azione bubbles.play { popped }.
import { bubblesReady } from '../features/bubbles.js';

const ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="15" cy="23" r="10" fill="#dff3ff" stroke="#6fb8e8" stroke-width="2.4"/><circle cx="28" cy="12" r="6" fill="#dff3ff" stroke="#6fb8e8" stroke-width="2.4"/><circle cx="31" cy="28" r="4" fill="#dff3ff" stroke="#6fb8e8" stroke-width="2.4"/><path d="M10 19 q2 -4 6 -4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><path transform="translate(15 24) scale(.7)" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="#ff8fa8"/></svg>';
const HEART = 'M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z';
const GRAV = 1500;        // gravità del salto (px/s²)
const MAX_BUBBLES = 36;

let game = null;  // { list, popped, blown, el, jy, jv, last, held, nextBlow, nextSay }
let held = false;

function blow(ui, x, y, n = 1) {
  if (!game) return;
  for (let i = 0; i < n && game.list.length < MAX_BUBBLES; i++) {
    const big = Math.random() < 0.16;
    game.list.push({
      x: x + ui.rand(-10, 10), y: y + ui.rand(-8, 8),
      r: big ? ui.rand(22, 28) : ui.rand(8, 17),
      vy: -ui.rand(28, 60) * (big ? 0.7 : 1), vx: ui.rand(-18, 18),
      ph: Math.random() * 6.3, heart: big, born: performance.now(),
    });
    game.blown++;
  }
  ui.beep(ui.rand(600, 760), 0.05, 'sine', 0.015);
}

function pop(ui, b) {
  game.popped++;
  ui.sparkle(b.x, b.y, b.heart ? '#ff8fa8' : '#9fd3ff');
  ui.beep(ui.rand(1100, 1700), 0.04, 'sine', 0.05);
  ui.beep(ui.rand(500, 700), 0.03, 'triangle', 0.02, 0.03);
  if (b.heart) {
    ui.hearts(2);
    ui.sfx.love();
    ui.fxAdd(`<g transform="translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) scale(1.6)"><path class="fx-up" d="${HEART}" fill="#ff4d7a"/></g>`, ui.G.fx2, 1200);
  }
  const r = performance.now();
  if (r > game.nextSay && Math.random() < 0.35) {
    game.nextSay = r + 2500;
    ui.say(b.heart ? 'Un cuore!' : ['Pop!', 'Presa!', 'Ancora!', 'Hihi!'][Math.floor(Math.random() * 4)], 900);
    ui.setAnim('happy', 700);
  }
  ui.setHint(`Bolle scoppiate: ${game.popped}`);
}

// Ogni bolla è un nodo creato una volta sola: a ogni fotogramma cambia solo la sua posizione (transform).
function bubbleNode(b) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const r = b.r.toFixed(1);
  g.innerHTML = `<circle r="${r}" fill="#e6f6ff" fill-opacity=".35" stroke="#7cc4f0" stroke-width="1.8" stroke-opacity=".9"/>`
    + `<path d="M${(-b.r * 0.55).toFixed(1)} ${(-b.r * 0.2).toFixed(1)} q${(b.r * 0.15).toFixed(1)} ${(-b.r * 0.4).toFixed(1)} ${(b.r * 0.5).toFixed(1)} ${(-b.r * 0.45).toFixed(1)}" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/>`
    + (b.heart ? `<path transform="translate(0 1) scale(${(b.r / 16).toFixed(2)})" d="${HEART}" fill="#ff8fa8" opacity=".85"/>` : '');
  return g;
}
function drawBubbles(el, list) {
  for (const b of list) {
    if (!b.node) { b.node = bubbleNode(b); el.appendChild(b.node); }
    b.node.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`);
  }
}
function dropGone(list, keep) {
  const out = [];
  for (const b of list) { if (keep(b)) out.push(b); else if (b.node) b.node.remove(); }
  return out;
}

function stop(ui, send) {
  if (!game) return;
  const g = game;
  game = null;
  g.el.remove();
  ui.G.pet.removeAttribute('transform');
  if (held) { ui.view.busy = false; held = false; }
  ui.setHint('');
  if (!send) return;
  if (!g.blown) { ui.say('Niente bolle oggi?', 1500); return; }
  ui.act('bubbles.play', { popped: g.popped }).then(r => { if (r) ui.react(r); });
}

function start(ui) {
  const s = ui.s;
  if (!s || !s.pet) return;
  const e = bubblesReady(s);
  if (e) { ui.react(e); return; }
  if (game) stop(ui, false);
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  el.setAttribute('pointer-events', 'none');
  ui.G.fx.appendChild(el);
  game = { list: [], popped: 0, blown: 0, el, jy: 0, jv: 0, last: null, held: false, nextSay: 0 };
  if (!ui.view.busy) { ui.view.busy = true; held = true; }
  ui.say('Bolle! Bolle!', 1400);
  ui.capture({
    hint: 'Tocca e trascina per soffiare le bolle',
    down(pt) { if (!game) return; game.held = true; game.last = pt; blow(ui, pt.x, pt.y, 3); },
    move(pt) {
      if (!game || !game.held) return;
      if (Math.hypot(pt.x - game.last.x, pt.y - game.last.y) > 22) { game.last = pt; blow(ui, pt.x, pt.y, 1); }
    },
    up() { if (game) game.held = false; },
    end() { stop(ui, true); },
  });
}

export default {
  id: 'bubbles',
  games: [{ id: 'bubbles', label: 'Acchiappa le bolle', desc: 'Soffia bolle di sapone e lui salta per scoppiarle. Rilassante, soprattutto la sera.', icon: ICON, start }],

  install() {},

  onEvent(ev, ui, mine) {
    if (!mine && ev.type === 'bubbles.play' && ev.result && ev.result.ok) {
      ui.toastBy(ev.by, `ha giocato con le bolle: ${ev.result.popped || 0} scoppiate!`);
    }
  },

  frame(ui, t, dt) {
    if (!game) return;
    const s = ui.s;
    if (!s || !s.pet || s.pet.away) { stop(ui, false); return; }
    if (s.pet.asleep) { ui.say('Zzz… si è addormentato.', 1500); ui.release(); stop(ui, false); return; }
    const sec = Math.min(0.05, dt / 1000), r = performance.now();
    const F = ui.FLOOR, k = ui.petScale(t), v = ui.view;

    // le bolle salgono ondeggiando
    for (const b of game.list) {
      b.y += b.vy * sec;
      b.x += (b.vx + Math.sin(r / 600 + b.ph) * 22) * sec;
      b.vx *= 0.995;
      if (b.x < b.r) b.x = b.r;
      if (b.x > 390 - b.r) b.x = 390 - b.r;
    }
    game.list = dropGone(game.list, b => b.y > -40 && r - b.born < 14000);

    // il cucciolo insegue la bolla più bassa raggiungibile e salta
    const onGround = game.jy >= 0 && game.jv === 0;
    const reach = F - 100 * k - 150;
    let target = null;
    for (const b of game.list) if (b.y > reach - 40 && (!target || b.y > target.y)) target = b;
    if (target) {
      v.tx = Math.max(50, Math.min(330, target.x));
      v.speed = 170;
      const head = F - 92 * k;
      if (onGround && Math.abs(target.x - v.x) < 34 * k + target.r && target.y < head + 20 && target.y > reach - 40) {
        const h = Math.max(25, Math.min(150, head - target.y + 10));
        game.jv = -Math.sqrt(2 * GRAV * h);
        game.jy = -0.01;
        ui.beep(420, 0.08, 'triangle', 0.02);
      }
    }
    if (game.jy < 0 || game.jv < 0) {
      game.jv += GRAV * sec;
      game.jy += game.jv * sec;
      if (game.jy >= 0) { game.jy = 0; game.jv = 0; }
    }
    // scoppia quello che tocca con la testa
    const hx = v.x, hy = F - 80 * k + game.jy;
    for (const b of game.list) {
      if (b.gone) continue;
      if (Math.hypot(b.x - hx, b.y - hy) < b.r + 34 * k) { b.gone = true; pop(ui, b); }
    }
    game.list = dropGone(game.list, b => !b.gone);

    const squash = game.jy === 0 ? '' : ` translate(${hx.toFixed(1)} ${F}) scale(${(1 - Math.min(0.08, -game.jv / 9000)).toFixed(3)} ${(1 + Math.min(0.08, -game.jv / 9000)).toFixed(3)}) translate(${(-hx).toFixed(1)} ${-F})`;
    ui.G.pet.setAttribute('transform', `translate(0 ${game.jy.toFixed(1)})${squash}`);
    drawBubbles(game.el, game.list);
    return true; // le bolle si muovono a ogni fotogramma
  },

  drawItems() { return ''; },
  diary() { return ''; },
};
