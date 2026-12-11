// Modulo "tug": interfaccia di Tira la corda.
// Il telefono raccoglie le tirate (trascinando verso di sé) e le manda ogni ~250 ms;
// la corda si disegna a ogni fotogramma dallo stato s.tug, con la stessa formula del server.
import { tugReady, ropeAt, petForce, MARK, RATE, BURST } from '../features/tug.js';

const PET_X = 288;          // dove si mette il cucciolo durante la sfida
const MID = 165;            // il centro della corda
const PX = 1.6;             // pixel per unità di corda
const SEND_MS = 250;
const UNIT_PX = 30;         // trascinare di 30 px = una tirata

const ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M3 24 Q12 18 20 22 T37 18" fill="none" stroke="#d9a05b" stroke-width="5" stroke-linecap="round"/><path d="M3 24 Q12 18 20 22 T37 18" fill="none" stroke="#a86b32" stroke-width="5" stroke-dasharray="2 4" stroke-linecap="round"/><path d="M20 22 l-6 -6 v10z M20 22 l6 -6 v10z" fill="#ff5a7a" stroke="#2b1838" stroke-width="1.6" stroke-linejoin="round"/><circle cx="20" cy="22" r="2.6" fill="#ff5a7a" stroke="#2b1838" stroke-width="1.6"/></svg>';

const CSS = `
.tug-invite { position: absolute; left: 14px; right: 14px; top: 96px; z-index: 5; background: #fff; border-radius: 20px;
  padding: 12px 14px; box-shadow: 0 6px 0 rgba(43,24,56,.12); display: flex; align-items: center; gap: 10px; animation: pop .25s ease-out; }
.tug-invite[hidden] { display: none; }
.tug-invite .dot { width: 14px; height: 14px; border-radius: 50%; background: var(--c, #ff8fa8); flex: none; }
.tug-invite span { flex: 1; font-weight: 700; font-size: 15px; line-height: 1.25; }
.tug-invite b { font-family: Fredoka, sans-serif; }
.tug-invite button { border: 0; border-radius: 99px; font-weight: 800; font-size: 15px; min-height: 40px; padding: 0 14px; }
.tug-invite .yes { background: #2b1838; color: #fff; }
.tug-invite .no { background: #ffe1e8; color: #2b1838; padding: 0 12px; }
.tug-choice { display: grid; gap: 10px; margin-top: 8px; }
.tug-choice button { border: 0; border-radius: 18px; background: #ffe1e8; color: #2b1838; text-align: left; padding: 12px 14px; font: inherit; }
.tug-choice button b { display: block; font-family: Fredoka, sans-serif; font-size: 18px; }
.tug-choice button small { font-weight: 700; opacity: .75; }
.tug-choice button.duo { background: #2b1838; color: #fff; }
`;

let cur = null;        // la mia sfida: { id, captured, pending, inflight, sentAt, last, hand, done, finalAt, resultUntil }
let held = false;      // ho preso io view.busy?
let posed = false;     // ho messo io la posa al cucciolo?
let invite = null;     // l'elemento dell'invito
let inviteId = null;
let nextGrr = 0, nextAnim = 0, lastPhase = '', lastCount = -1;

const me = (ui) => ui.me && ui.me.pid;
const live = (g) => g && g.active;

function hold(ui) { if (!held && !ui.view.busy) { ui.view.busy = true; held = true; } }
function letGo(ui) { if (held) { ui.view.busy = false; held = false; } }
function unpose(ui) { if (posed) { ui.G.pet.removeAttribute('transform'); posed = false; } }

function hideInvite() { if (invite) invite.hidden = true; inviteId = null; }

function showInvite(ui, by, id) {
  if (!invite) return;
  const p = ui.player(by);
  invite.style.setProperty('--c', p.color);
  invite.innerHTML = `<i class="dot"></i><span><b>${ui.esc(p.name)}</b> ti chiama a tirare la corda in due!</span><button type="button" class="yes">Tira anche tu!</button><button type="button" class="no" aria-label="No, grazie">×</button>`;
  invite.hidden = false;
  inviteId = id;
  invite.querySelector('.yes').addEventListener('click', () => { hideInvite(); join(ui); });
  invite.querySelector('.no').addEventListener('click', hideInvite);
  ui.sfx.ding();
}

function enter(ui, match) {
  cur = { id: match.id, captured: true, pending: 0, inflight: false, sentAt: 0, last: null, hand: null, done: false, finalAt: 0, resultUntil: 0 };
  hold(ui);
  ui.walkTo(PET_X, 160);
  ui.capture({
    hint: 'Trascina verso di te per tirare!',
    down(pt) { if (cur) { cur.last = pt; cur.hand = pt; } },
    move(pt) {
      if (!cur || !cur.last) return;
      const dx = pt.x - cur.last.x, dy = pt.y - cur.last.y;
      cur.last = pt; cur.hand = pt;
      const g = ui.s && ui.s.tug, t = ui.now();
      if (!live(g) || g.phase !== 'go' || t < g.startedAt || t >= g.until) return;
      const u = Math.max(0, -dx, dy * 0.8) / UNIT_PX;
      cur.pending = Math.min(RATE * BURST, cur.pending + u);
      // un "tic" a ogni tirata: si sente subito che conta, anche prima che risponda il server
      cur.feel = (cur.feel || 0) + u;
      if (cur.feel >= 1) { cur.feel %= 1; ui.beep(200 + Math.random() * 60, 0.04, 'triangle', 0.025); }
    },
    up() { if (cur) { cur.last = null; cur.hand = null; } },
    end() {
      if (!cur) return;
      cur.captured = false; cur.hand = null;
      const g = ui.s && ui.s.tug;
      if (live(g) && g.phase === 'wait' && g.by === me(ui)) ui.act('tug.cancel', {}, true).then(r => { if (r && r.say) ui.say(r.say); });
    },
  });
}

function begin(ui, coop) {
  ui.act('tug.start', { coop }).then(r => {
    if (!r) return;
    if (!r.ok) { ui.react(r); return; }
    enter(ui, r.match);
    if (r.match.phase === 'wait') {
      const pid = ui.partnerId();
      ui.say(`Aspettiamo ${ui.player(pid).name}…`, 3000);
    } else ui.react(r);
  });
}

function join(ui) {
  const e = tugReady(ui.s);
  if (e) { ui.react(e); return; }
  ui.act('tug.join').then(r => {
    if (!r) return;
    if (!r.ok) { ui.react(r); return; }
    enter(ui, r.match);
    ui.react(r);
  });
}

function start(ui) {
  const s = ui.s;
  if (!s || !s.pet) return;
  const e = tugReady(s);
  if (e) { ui.react(e); return; }
  const g = s.tug, pid = me(ui);
  if (live(g)) {
    if (g.phase === 'wait' && !g.players.includes(pid)) { hideInvite(); join(ui); return; }
    if (g.players.includes(pid)) { enter(ui, g); return; }
    ui.say('C\'è già una sfida in corso.'); return;
  }
  const partner = ui.partnerId();
  if (partner && ui.presence.includes(partner)) {
    const name = ui.esc(ui.player(partner).name);
    ui.openSheet(`<h2>Tira la corda</h2><div class="tug-choice">
      <button type="button" class="duo" data-tug="coop"><b>In due con ${name}</b><small>Lui è fortissimo: serve tirare insieme.</small></button>
      <button type="button" data-tug="solo"><b>Tu contro di lui</b><small>Una sfida veloce, solo tu e lui.</small></button></div>`, 'tug');
    document.querySelectorAll('[data-tug]').forEach(b => b.addEventListener('click', () => {
      ui.closeSheet();
      begin(ui, b.dataset.tug === 'coop');
    }));
    return;
  }
  begin(ui, false);
}

// Fine sfida: risultato deciso dal server.
function showResult(ui, m, coins) {
  if (!cur || cur.done || !m || m.id !== cur.id) return;
  cur.done = true;
  cur.resultUntil = performance.now() + 2800;
  if (cur.captured) { cur.captured = false; ui.release(); }
  ui.setHint('');
  if (m.cancelled) { if (m.say) ui.say(m.say); return; }
  ui.say(m.say, 3200);
  if (m.winner === 'us') {
    ui.setAnim(m.anim || 'love', 2400); ui.hearts(3); ui.sfx.love();
    for (let i = 0; i < 5; i++) setTimeout(() => ui.star(ui.rand(40, 200), ui.rand(250, 420), '#ffc23d'), i * 120);
  } else {
    ui.setAnim('happy', 2400); ui.sfx.happy();
    for (let i = 0; i < 4; i++) setTimeout(() => ui.sparkle(ui.view.x + ui.rand(-40, 40), ui.FLOOR - ui.rand(60, 140), '#ffc23d'), i * 150);
  }
  if (coins) ui.coinFx(coins);
}

function handle(ui, r) {
  if (!r || !cur) return;
  if ((r.finished || r.ended) && r.match) showResult(ui, r.match, 0); // le zampette le mostra già ui.act
}

function send(ui, final) {
  if (!cur || cur.inflight) return;
  const n = Math.round(cur.pending * 100) / 100;
  cur.pending = 0;
  cur.inflight = true;
  cur.sentAt = performance.now();
  ui.act('tug.pull', { n }, true).then(r => {
    if (!cur) return;
    cur.inflight = false;
    handle(ui, r);
    if (final && !cur.done) cur.finalAt = 0; // riprova
  });
}

function draw(ui, g, t) {
  const F = ui.FLOOR, k = ui.petScale(t);
  const extra = cur && cur.id === g.id ? cur.pending : 0;
  const rope = live(g) ? ropeAt(g, t, extra) : (g.last ? g.last.rope : 0);
  const lean = -rope * 0.55;
  const y = F - 22;
  const mouthX = ui.view.x + lean - 32 * k, mouthY = F - 20 * k;
  const knotX = MID - rope * PX;
  const hand = cur && cur.hand && cur.captured ? { x: Math.min(cur.hand.x, knotX - 20), y: Math.max(F - 160, Math.min(F + 40, cur.hand.y)) } : { x: -12, y: y + 4 };
  const strain = g.phase === 'go' && t >= g.startedAt ? Math.min(1, petForce(g, t) / (g.base * 1.6)) : 0.2;
  const sag = 16 * (1 - strain);
  const path = `M${hand.x.toFixed(1)} ${hand.y.toFixed(1)} Q${((hand.x + knotX) / 2).toFixed(1)} ${(y + sag).toFixed(1)} ${knotX.toFixed(1)} ${y.toFixed(1)} T${mouthX.toFixed(1)} ${mouthY.toFixed(1)}`;
  const flag = (x, color) => `<g transform="translate(${x} ${F + 10})"><path d="M0 0 V-34" stroke="#2b1838" stroke-width="3" stroke-linecap="round"/><path d="M0 -34 L16 -28 L0 -22Z" fill="${color}" stroke="#2b1838" stroke-width="2" stroke-linejoin="round"/><ellipse cx="0" cy="1" rx="7" ry="2.5" fill="#000" opacity=".14"/></g>`;
  const ids = (g.players || []);
  const usColor = ids.length ? ui.player(ids[0]).color : '#3d7bff';
  let out = `<g class="tug" pointer-events="none">`;
  out += `<path d="M${MID} ${F - 6} V${F + 16}" stroke="#2b1838" stroke-width="2" stroke-dasharray="3 4" opacity=".35"/>`;
  out += flag(MID - MARK * PX, usColor) + flag(MID + MARK * PX, '#ff8fa8');
  out += `<path d="${path}" fill="none" stroke="#a86b32" stroke-width="8" stroke-linecap="round"/>`;
  out += `<path d="${path}" fill="none" stroke="#e8b878" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 5"/>`;
  out += `<g transform="translate(${knotX.toFixed(1)} ${y})"><path d="M0 0 l-9 -8 v16z M0 0 l9 -8 v16z" fill="#ff5a7a" stroke="#2b1838" stroke-width="2" stroke-linejoin="round"/><circle r="4" fill="#ff5a7a" stroke="#2b1838" stroke-width="2"/></g>`;
  // le mani di chi tira
  ids.forEach((id, i) => {
    const hx = i === 0 && hand.x > 0 ? hand.x : 14 + i * 26, hy = i === 0 && hand.x > 0 ? hand.y : y + 3 - i * 1;
    out += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="9" fill="${ui.player(id).color}" stroke="#2b1838" stroke-width="2.4"/>`;
  });
  // tempo che resta
  if (live(g) && g.phase === 'go') {
    const left = Math.max(0, Math.min(1, (g.until - t) / (g.until - g.startedAt)));
    out += `<g transform="translate(115 92)"><rect width="160" height="12" rx="6" fill="#fff" opacity=".85"/><rect x="2" y="2" width="${(156 * left).toFixed(1)}" height="8" rx="4" fill="#ffc23d"/></g>`;
    if (t < g.startedAt) {
      const c = Math.ceil((g.startedAt - t) / 1000);
      out += `<text x="195" y="200" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="64" fill="#2b1838">${c}</text>`;
    }
  } else if (live(g) && g.phase === 'wait') {
    out += `<text x="195" y="200" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="22" fill="#2b1838" opacity=".8">Si aspetta l'altro…</text>`;
  }
  return out + '</g>';
}

export default {
  id: 'tug',
  games: [{ id: 'tug', label: 'Tira la corda', desc: 'Tira più forte di lui! Se l\'altro è online, potete tirare in due.', icon: ICON, start }],

  install(ui) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    const stage = document.getElementById('stage');
    if (stage) {
      invite = document.createElement('div');
      invite.className = 'tug-invite';
      invite.hidden = true;
      stage.appendChild(invite);
    }
  },

  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (mine) return;
    if (ev.type === 'tug.start' && r.ok && r.match) {
      if (r.match.phase === 'wait') showInvite(ui, ev.by, r.match.id);
      else ui.toastBy(ev.by, 'gioca a tira la corda!');
    } else if (ev.type === 'tug.join' && r.ok) {
      hideInvite();
      if (cur && !cur.done) { ui.toastBy(ev.by, 'è alla corda con te! Tirate!'); ui.sfx.happy(); }
    } else if (ev.type === 'tug.cancel' && r.ok) {
      hideInvite();
    } else if (ev.type === 'tug.pull' && r.match) {
      showResult(ui, r.match, cur && cur.id === r.match.id ? r.match.coins : 0);
    }
  },

  frame(ui, t) {
    const s = ui.s;
    const g = s && s.tug;
    const r = performance.now();
    if (inviteId !== null && !(live(g) && g.phase === 'wait' && g.id === inviteId)) hideInvite();

    if (cur && !cur.done) {
      const same = g && g.id === cur.id;
      const over = !same || !g.active || (g.phase === 'go' && t >= g.until);
      if (over) {
        // la fine la decide il server: gli mando le ultime tirate e aspetto il risultato
        if (!cur.finalAt) { cur.finalAt = r; send(ui, true); }
        else if (r - cur.finalAt > 5000) {
          if (g && g.last && g.last.id === cur.id) showResult(ui, g.last, 0);
          else { cur.done = true; cur.resultUntil = r; if (cur.captured) { cur.captured = false; ui.release(); } }
        }
      } else if (g.phase === 'go' && t >= g.startedAt && cur.pending > 0.05 && r - cur.sentAt >= SEND_MS) {
        send(ui, false);
      }
      if (same && g.phase !== lastPhase) {
        if (g.phase === 'go' && lastPhase === 'wait') ui.say('Tutti e due alla corda!', 1600);
        lastPhase = g.phase;
      }
      if (same && g.phase === 'go' && cur.captured) {
        const c = t < g.startedAt ? Math.ceil((g.startedAt - t) / 1000) : 0;
        if (c !== lastCount) {
          lastCount = c;
          if (c > 0) ui.beep(520, 0.09, 'triangle', 0.05);
          else { ui.beep(880, 0.16, 'triangle', 0.06); ui.say('Via!', 900); }
        }
      }
    }
    if (cur && cur.done && r > cur.resultUntil) { cur = null; lastPhase = ''; lastCount = -1; }

    // la posa del cucciolo: tira, scuote la testa, ringhia per gioco
    const playing = live(g) && s.pet && !s.pet.asleep && !s.pet.away;
    const showing = playing || (cur && cur.done);
    if (showing) {
      hold(ui);
      if (playing && Math.abs(ui.view.tx - PET_X) > 1) ui.walkTo(PET_X, 160);
      const k = ui.petScale(t);
      const rope = playing ? ropeAt(g, t, cur && cur.id === g.id ? cur.pending : 0) : (g && g.last ? g.last.rope : 0);
      const go = playing && g.phase === 'go' && t >= g.startedAt && t < g.until;
      const f = go ? petForce(g, t) / g.base : 1; // 0.4 … 1.6
      const strain = go ? Math.max(0, (f - 0.9) / 0.7) : 0;
      const ang = go ? Math.sin(r / 55) * (2 + 7 * strain) : 0;
      const lean = -rope * 0.55 + (go ? 3 * strain : 0);
      ui.G.pet.setAttribute('transform', `translate(${lean.toFixed(1)} 0) rotate(${ang.toFixed(1)} ${ui.view.x.toFixed(1)} ${(ui.FLOOR - 30 * k).toFixed(1)})`);
      posed = true;
      if (go && strain > 0.6 && r > nextGrr) {
        nextGrr = r + ui.rand(1800, 3200);
        ui.say(['Grrr!', 'Grrrr!', 'Mmmgrr!', 'Grr grr!'][Math.floor(Math.random() * 4)], 800);
        ui.beep(110, 0.18, 'sawtooth', 0.025);
      }
      if (go && r > nextAnim) {
        nextAnim = r + 350;
        if (rope < -12) ui.setAnim('happy', 420); else if (rope > 18) ui.setAnim('tired', 420);
      }
    } else {
      unpose(ui);
      letGo(ui);
    }
    return !!(showing || cur); // piena velocità durante la sfida
  },

  drawItems(ui) {
    const s = ui.s, g = s && s.tug;
    if (!g || !s.pet || s.pet.away) return '';
    const t = ui.now();
    if (live(g)) return draw(ui, g, t);
    if (cur && cur.done && g.last && g.last.id === cur.id && !g.last.cancelled) return draw(ui, g, t);
    return '';
  },

  diary(ui) {
    const s = ui.s, g = s && s.tug;
    if (!g || !g.last || !s.pet) return '';
    const c = (s.pet.counts && s.pet.counts.tug) || 0;
    if (!c) return '';
    return `<p class="tug-diary"><b>Tira la corda</b>: ${c} ${c === 1 ? 'sfida' : 'sfide'}. L'ultima l'ha vinta ${g.last.winner === 'pet' ? 'lui' : (g.last.players.length > 1 ? 'la squadra' : ui.esc(ui.player(g.last.players[0]).name))}.</p>`;
  },
};
